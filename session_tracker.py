"""Track character progress from snapshots without reading or writing disk."""

import threading
import time
from datetime import datetime, timezone

from goals import normalize_skill_name


def _object(value):
    return value if isinstance(value, dict) else {}


def _integer(value):
    return value if type(value) is int else None


def _gp_total(bank, inventory):
    containers = [items for items in (bank, inventory) if isinstance(items, list)]
    if not containers:
        return None
    values = {995: 1, 13204: 1000}
    return sum(values.get(_integer(item.get('itemId')), 0) * (_integer(item.get('quantity')) or 0)
               for items in containers for item in items if isinstance(item, dict))


def _gain(current, baseline):
    return max(0, current - baseline) if None not in (current, baseline) else 0


def _rate(xp, elapsed):
    return round(xp * 3600 / elapsed) if elapsed >= 10 and xp > 0 else 0


class SessionTracker:
    def __init__(self):
        self._lock = threading.Lock()
        self._baseline = None

    def _extract_metrics(self, state_file, snapshot):
        if not isinstance(snapshot, dict) or not snapshot.get('ok') or not isinstance(snapshot.get('data'), dict):
            return None
        data = snapshot['data']
        username = _object(data.get('player')).get('username')
        skills = {}
        for name, value in _object(data.get('skills')).items():
            if not isinstance(name, str) or not name.strip():
                continue
            name = normalize_skill_name(name) or name.strip().replace('_', ' ').title()
            level = value.get('level') if isinstance(value, dict) else value
            skills[name] = {'level': _integer(level), 'xp': _integer(_object(value).get('xp'))}
        return {
            'state_file': str(state_file), 'username': username if isinstance(username, str) else None,
            'skills': skills, 'total_xp': sum(value['xp'] or 0 for value in skills.values()),
            'total_level': sum(value['level'] or 0 for value in skills.values()),
            'gp_total': _gp_total(_object(data.get('bank')).get('items'), data.get('inventory')),
            'quest_points': _integer(data.get('questPoints')),
            'kill_counts': {name: count for name, count in _object(data.get('killCounts')).items()
                            if isinstance(name, str) and type(count) is int},
        }

    def summary(self, state_file, snapshot, now=None):
        with self._lock:
            return self._summary(state_file, snapshot, now)

    def reset(self, state_file, snapshot, now=None):
        with self._lock:
            self._baseline = None
            return self._summary(state_file, snapshot, now)

    def _summary(self, state_file, snapshot, now):
        now = time.monotonic() if now is None else now
        state_file = str(state_file)
        if self._baseline is not None and self._baseline['state_file'] != state_file:
            self._baseline = None
        current = self._extract_metrics(state_file, snapshot)
        if current is None:
            return {'available': False, 'state_file': state_file, 'username': None,
                    'started_at': None, 'elapsed_seconds': 0, 'total_xp_gained': 0,
                    'xp_per_hour': 0, 'levels_gained': 0, 'gp_delta': None,
                    'quest_points_gained': 0, 'skill_deltas': [], 'kill_deltas': []}
        if self._baseline is None:
            self._baseline = {**current, 'started_mono': now,
                              'started_at': datetime.now(timezone.utc).isoformat(timespec='seconds')}
        baseline = self._baseline
        elapsed = max(0, int(now - baseline['started_mono']))
        skills = []
        for name, value in current['skills'].items():
            before = baseline['skills'].get(name, {})
            xp = _gain(value['xp'], before.get('xp'))
            levels = _gain(value['level'], before.get('level'))
            if xp or levels:
                skills.append({'skill': name, 'xp_gained': xp, 'level_delta': levels,
                               'xp_per_hour': _rate(xp, elapsed)})
        skills.sort(key=lambda entry: (entry['xp_gained'], entry['level_delta']), reverse=True)
        kills = []
        for boss, count in current['kill_counts'].items():
            gained = count - baseline['kill_counts'].get(boss, 0)
            if gained > 0:
                kills.append({'boss': boss, 'gained': gained, 'current': count})
        kills.sort(key=lambda entry: entry['gained'], reverse=True)
        xp = sum(entry['xp_gained'] for entry in skills)
        gp, starting_gp = current['gp_total'], baseline['gp_total']
        return {'available': True, 'state_file': state_file, 'username': current['username'],
                'started_at': baseline['started_at'], 'elapsed_seconds': elapsed,
                'total_xp_gained': xp, 'xp_per_hour': _rate(xp, elapsed),
                'levels_gained': sum(entry['level_delta'] for entry in skills),
                'gp_delta': gp - starting_gp if None not in (gp, starting_gp) else None,
                'quest_points_gained': _gain(current['quest_points'], baseline['quest_points']),
                'skill_deltas': skills, 'kill_deltas': kills[:12]}
