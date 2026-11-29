"""Evaluate saved goals against the current in-memory character snapshot."""

import re

from state_monitor import quest_status

CANONICAL_SKILLS = (
    'Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Prayer', 'Magic',
    'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting',
    'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming',
    'Runecraft', 'Hunter', 'Construction',
)

PRESETS = [
    {'key': 'barrows_gloves', 'title': 'Recipe for Disaster (Barrows Gloves)', 'category': 'quest',
     'quest_points': 175,
     'skills': {'Cooking': 70, 'Agility': 48, 'Mining': 50, 'Fishing': 53, 'Thieving': 53,
                'Herblore': 25, 'Magic': 59, 'Smithing': 40, 'Firemaking': 50, 'Ranged': 40,
                'Crafting': 40, 'Fletching': 10, 'Slayer': 10, 'Woodcutting': 36},
     'quests': ['Recipe for Disaster', 'Desert Treasure I', 'Horror from the Deep',
                "Legends' Quest", 'Monkey Madness I']},
    {'key': 'fire_cape_prep', 'title': 'Fight Caves (Fire Cape)', 'category': 'combat',
     'skills': {'Ranged': 75, 'Prayer': 43, 'Defence': 70, 'Hitpoints': 70}},
    {'key': 'monkey_madness_ii', 'title': 'Monkey Madness II', 'category': 'quest',
     'skills': {'Slayer': 69, 'Crafting': 70, 'Hunter': 60, 'Agility': 55, 'Thieving': 55,
                'Firemaking': 60},
     'quests': ['Monkey Madness I', 'Enlightened Journey', 'The Eyes of Glouphrie',
                'Recipe for Disaster', 'Troll Stronghold', 'Watchtower']},
    {'key': 'dragon_slayer_ii', 'title': 'Dragon Slayer II', 'category': 'quest',
     'quest_points': 200,
     'skills': {'Magic': 75, 'Smithing': 70, 'Mining': 68, 'Crafting': 62, 'Agility': 60,
                'Thieving': 60, 'Construction': 50, 'Hitpoints': 50},
     'quests': ["Legends' Quest", 'Dream Mentor', 'A Tail of Two Cats', 'Animal Magnetism',
                'Ghosts Ahoy', 'Bone Voyage', 'Client of Kourend']},
    {'key': 'song_of_the_elves', 'title': 'Song of the Elves', 'category': 'quest',
     'skills': {'Agility': 70, 'Construction': 70, 'Farming': 70, 'Herblore': 70, 'Hunter': 70,
                'Mining': 70, 'Smithing': 70, 'Woodcutting': 70},
     'quests': ["Mourning's End Part II", 'Making History']},
    {'key': 'desert_treasure_ii', 'title': 'Desert Treasure II', 'category': 'quest',
     'skills': {'Firemaking': 75, 'Magic': 75, 'Thieving': 70, 'Herblore': 62,
                'Runecraft': 60, 'Construction': 60},
     'quests': ['Desert Treasure I', 'Secrets of the North', "Enakhra's Lament",
                'Temple of the Eye', 'The Garden of Death', 'Below Ice Mountain',
                'His Faithful Servants']},
    {'key': 'lumbridge_elite', 'title': 'Lumbridge & Draynor Elite Diary', 'category': 'diary',
     'skills': {'Agility': 70, 'Defence': 70, 'Farming': 63, 'Mining': 68, 'Prayer': 70,
                'Runecraft': 76, 'Smithing': 88, 'Strength': 70, 'Thieving': 78, 'Woodcutting': 75},
     'diary': {'region': 'LUMBRIDGE', 'tier': 'elite'}},
    {'key': 'varrock_hard', 'title': 'Varrock Hard Diary', 'category': 'diary',
     'skills': {'Agility': 51, 'Construction': 50, 'Farming': 68, 'Firemaking': 60, 'Hunter': 66,
                'Magic': 54, 'Prayer': 52, 'Ranged': 40, 'Thieving': 53, 'Woodcutting': 60},
     'quests': ['Desert Treasure I', 'Lunar Diplomacy'],
     'diary': {'region': 'VARROCK', 'tier': 'hard'}},
]
PRESETS_BY_KEY = {preset['key']: preset for preset in PRESETS}
_SKILL_NAMES = {name.casefold(): name for name in CANONICAL_SKILLS}
_SKILL_NAMES.update({'runecrafting': 'Runecraft', 'defense': 'Defence'})
_QUEST_ALIASES = {'deserttreasure': 'deserttreasurei', 'monkeymadness': 'monkeymadnessi'}


def normalize_skill_name(raw):
    return _SKILL_NAMES.get(re.sub(r'[\s_]+', '', raw.casefold())) if isinstance(raw, str) else None


def _key(value):
    return ''.join(char for char in value.casefold() if char.isalnum()) if isinstance(value, str) else ''


def _quest_key(value):
    key = _key(value)
    return _QUEST_ALIASES.get(key, key)


def _object(value):
    return value if isinstance(value, dict) else {}


def _quest_states(raw):
    if isinstance(raw, list):
        entries = ((name, quest.get('state')) for quest in raw if isinstance(quest, dict)
                   for name in (quest.get('name'), quest.get('displayName')) if isinstance(name, str))
    else:
        entries = _object(raw).items()
    states = {}
    for name, value in entries:
        state = quest_status(value.get('state') if isinstance(value, dict) else value)
        key = _quest_key(name)
        if states.get(key) != 'completed':
            states[key] = state
    return states


def _numeric(kind, target, current, **label):
    current = current if type(current) is int and current >= 0 else None
    missing = target if current is None else max(0, target - current)
    return {'type': kind, **label, 'target': target, 'current': current,
            'missing': missing, 'met': missing == 0 and current is not None}


def preset_catalog():
    return [{'key': preset['key'], 'title': preset['title'], 'category': preset['category'],
             'summary_counts': {'skills': len(preset.get('skills', {})),
                                'quests': len(preset.get('quests', [])),
                                'qp': preset.get('quest_points'), 'diary': 'diary' in preset}}
            for preset in PRESETS]


def evaluate_goals(saved_goals, snapshot):
    available = bool(snapshot.get('ok') and isinstance(snapshot.get('data'), dict))
    data = snapshot['data'] if available else {}
    skills = {}
    for name, value in _object(data.get('skills')).items():
        canonical = normalize_skill_name(name)
        if canonical:
            skills[canonical] = value.get('level') if isinstance(value, dict) else value
    quests = _quest_states(data.get('quests'))
    diaries = {_key(region): {_key(tier): done for tier, done in _object(value).items()}
               for region, value in _object(data.get('achievementDiaries')).items()}
    evaluated = []
    for goal in saved_goals:
        kind = goal['kind']
        preset_key = goal.get('preset_key')
        skill, target = goal.get('skill_name'), goal.get('target_level')
        if kind == 'skill':
            title, category = f'{skill} {target}', 'skill'
            requirement = _numeric('skill', target, skills.get(skill), skill=skill)
            requirements = [requirement]
            current = requirement['current']
            progress = 100 if requirement['met'] else min(99, 100 * (current or 0) // target)
        else:
            preset = PRESETS_BY_KEY.get(preset_key)
            if preset is None:
                continue
            title, category = preset['title'], preset['category']
            requirements = []
            if 'quest_points' in preset:
                requirements.append(_numeric('qp', preset['quest_points'], data.get('questPoints'),
                                             label='Quest Points'))
            requirements.extend(_numeric('skill', level, skills.get(name), skill=name)
                                for name, level in preset.get('skills', {}).items())
            for name in preset.get('quests', []):
                state = quests.get(_quest_key(name), 'unknown')
                requirements.append({'type': 'quest', 'quest': name, 'state': state,
                                     'met': state == 'completed'})
            if 'diary' in preset:
                diary = preset['diary']
                done = diaries.get(_key(diary['region']), {}).get(_key(diary['tier'])) is True
                requirements.append({'type': 'diary', **diary, 'met': done})
            progress = round(100 * sum(req['met'] for req in requirements) / len(requirements)) if requirements else 0
        met = sum(req['met'] for req in requirements)
        total = len(requirements)
        evaluated.append({'id': goal['id'], 'kind': kind, 'preset_key': preset_key,
                          'category': category, 'title': title, 'skill_name': skill,
                          'target_level': target, 'completed': total > 0 and met == total,
                          'progress_pct': progress, 'met_count': met, 'total_count': total,
                          'requirements': requirements})
    return {'available': available, 'goals': evaluated, 'presets': preset_catalog(),
            'skills': list(CANONICAL_SKILLS)}
