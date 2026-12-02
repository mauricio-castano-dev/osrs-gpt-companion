import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import market
import memory_db
from session_tracker import SessionTracker


class MarketTests(unittest.TestCase):
    def test_tax_threshold_rate_and_cap(self):
        for price, tax in [(False, 0), (None, 0), (49, 0), (50, 1), (199, 3),
                           (1_000, 20), (1_000_000_000, 5_000_000)]:
            self.assertEqual(market.estimate_ge_tax(price), tax)

    def test_alchemy_uses_exact_nature_match_or_override(self):
        item = {'name': 'Example', 'high': 1000, 'low': 950, 'limit': 70, 'highalch': 1500}
        ge = Mock(side_effect=[
            {'matches': [item]},
            {'matches': [{'name': 'Other', 'high': 1}, {'name': 'Nature Rune', 'high': True, 'low': 200}]},
        ])
        observed = market.calculate_high_alch(ge, 'Example')
        self.assertEqual((observed['nature_rune_cost'], observed['nature_rune_source']), (200, 'observed'))
        self.assertEqual({key: observed['matches'][0][key] for key in
                          ('profit_per_cast', 'roi_pct', 'profit_per_limit', 'profit_per_hour')},
                         {'profit_per_cast': 300, 'roi_pct': 25.0, 'profit_per_limit': 21_000,
                          'profit_per_hour': 360_000})
        ge = Mock(return_value={'matches': [item]})
        custom = market.calculate_high_alch(ge, 'Example', 600)
        ge.assert_called_once_with('Example')
        self.assertEqual(custom['nature_rune_source'], 'override')
        self.assertEqual(custom['matches'][0]['profit_per_cast'], -100)
        self.assertFalse(custom['matches'][0]['profitable'])

    def test_watchlist_only_looks_up_prices_on_refresh(self):
        row = {'id': 1, 'item_name': 'Example', 'target_buy': 110, 'target_sell': 120,
               'created_at': 'example timestamp'}
        ge = Mock(side_effect=[{'matches': [{'name': 'Nature rune', 'high': 10}]},
                               {'matches': [{'name': 'Example', 'high': 125, 'low': 105, 'highalch': 150}]}])
        cold = market.evaluate_watchlist([row], ge)
        ge.assert_not_called()
        self.assertIsNone(cold['items'][0]['high'])
        self.assertFalse(cold['items'][0]['buy_alert'])
        refreshed = market.evaluate_watchlist([row], ge, refresh=True)
        item = refreshed['items'][0]
        self.assertEqual(ge.call_count, 2)
        self.assertEqual((item['ge_tax'], item['net_margin'], item['alch_profit']), (2, 18, 15))
        self.assertTrue(item['buy_alert'] and item['sell_alert'])

    def test_watchlist_storage_capacity_and_duplicate(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(memory_db, 'DB_PATH', Path(folder) / 'test.db'):
            saved = memory_db.save_watchlist_item('Example', target_buy=100)
            self.assertEqual(memory_db.save_watchlist_item('eXaMpLe'),
                             {'saved': False, 'duplicate': True, 'id': saved['id']})
            for index in range(19):
                memory_db.save_watchlist_item(f'Example {index}')
            with self.assertRaises(ValueError):
                memory_db.save_watchlist_item('Overflow')
            self.assertEqual(len(memory_db.list_watchlist()), 20)
            self.assertTrue(memory_db.delete_watchlist_item(saved['id'])['deleted'])
            self.assertFalse(memory_db.delete_watchlist_item(saved['id'])['deleted'])
            self.assertTrue(memory_db.save_watchlist_item('Overflow')['saved'])


class SessionTests(unittest.TestCase):
    def test_session_deltas_reset_and_unavailable_without_disk_reads(self):
        def snapshot(level, xp, coins, qp, kc):
            return {'ok': True, 'data': {
                'player': {'username': 'Example'}, 'skills': {'ATTACK': {'level': level, 'xp': xp}},
                'bank': {'items': [{'itemId': 13204, 'quantity': 1}]},
                'inventory': [{'itemId': 995, 'quantity': coins}],
                'questPoints': qp, 'killCounts': {'Example boss': kc},
            }}

        start = snapshot(5, 400, 100, 10, 2)
        improved = snapshot(6, 500, 150, 12, 4)
        tracker = SessionTracker()
        with patch.object(Path, 'open', side_effect=AssertionError('Disk read')), \
             patch('builtins.open', side_effect=AssertionError('Disk read')):
            self.assertEqual(tracker.summary('A', start, now=0)['gp_delta'], 0)
            self.assertEqual(tracker.summary('A', improved, now=9)['xp_per_hour'], 0)
            delta = tracker.summary('A', improved, now=20)
            self.assertEqual((delta['total_xp_gained'], delta['xp_per_hour'], delta['levels_gained']),
                             (100, 18_000, 1))
            self.assertEqual((delta['gp_delta'], delta['quest_points_gained']), (50, 2))
            self.assertEqual(delta['kill_deltas'], [{'boss': 'Example boss', 'gained': 2, 'current': 4}])
            self.assertEqual(delta['skill_deltas'][0]['skill'], 'Attack')
            self.assertEqual(tracker.summary('A', snapshot(6, 500, 25, 12, 4), now=25)['gp_delta'], -75)
            self.assertFalse(tracker.summary('A', {'ok': False, 'data': improved}, now=26)['available'])
            self.assertEqual(tracker.summary('A', improved, now=27)['total_xp_gained'], 100)
            self.assertEqual(tracker.summary('B', improved, now=30)['total_xp_gained'], 0)
            self.assertEqual(tracker.reset('B', improved, now=45)['elapsed_seconds'], 0)
