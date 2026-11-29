import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import goals
import memory_db


class GoalEvaluationTests(unittest.TestCase):
    def test_skill_aliases_and_partial_progress(self):
        for raw, canonical in [('Rune_Crafting', 'Runecraft'), ('Defense', 'Defence'),
                               ('sLaYeR', 'Slayer'), ('unknown', None), (True, None)]:
            self.assertEqual(goals.normalize_skill_name(raw), canonical)
        saved = [{'id': 1, 'kind': 'skill', 'skill_name': 'Runecraft', 'target_level': 80}]
        result = goals.evaluate_goals(saved, {'ok': True, 'data': {'skills': {'RUNECRAFTING': {'level': 60}}}})
        self.assertEqual(result['goals'][0]['progress_pct'], 75)
        self.assertEqual(result['goals'][0]['requirements'][0]['missing'], 20)

    def test_full_quest_list_aliases_and_diary_without_disk_reads(self):
        saved = [{'id': 1, 'kind': 'preset', 'preset_key': 'barrows_gloves'},
                 {'id': 2, 'kind': 'preset', 'preset_key': 'lumbridge_elite'}]
        quests = [{'name': f'Example quest {i}', 'state': 'NOT_STARTED'} for i in range(150)]
        quests[120] = {'displayName': 'Desert Treasure', 'state': 'FINISHED'}
        quests[149] = {'name': 'MONKEY-MADNESS', 'state': 'COMPLETED'}
        snapshot = {'ok': True, 'data': {'quests': quests, 'questPoints': 175,
                                        'achievementDiaries': {'lumbridge': {'ELITE': True}}}}
        with patch.object(Path, 'open', side_effect=AssertionError('Disk read')), \
             patch('builtins.open', side_effect=AssertionError('Disk read')):
            result = goals.evaluate_goals(saved, snapshot)
        barrows, lumbridge = result['goals']
        self.assertEqual(barrows['met_count'], 3)
        self.assertTrue(lumbridge['requirements'][-1]['met'])
        self.assertEqual(len(result['presets']), 8)

    def test_quest_map_and_unavailable_character(self):
        saved = [{'id': 1, 'kind': 'preset', 'preset_key': 'varrock_hard'}]
        snapshot = {'ok': True, 'data': {'quests': {'Lunar-Diplomacy': 'FINISHED',
                                                   'Desert Treasure': {'state': 'completed'}}}}
        self.assertEqual(goals.evaluate_goals(saved, snapshot)['goals'][0]['met_count'], 2)
        snapshot['ok'] = False
        result = goals.evaluate_goals(saved, snapshot)
        self.assertFalse(result['available'])
        self.assertEqual(result['goals'][0]['progress_pct'], 0)
        first = result['goals'][0]['requirements'][0]
        self.assertIsNone(first['current'])
        self.assertFalse(first['met'])


class GoalStorageTests(unittest.TestCase):
    def test_duplicates_capacity_and_deletion(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(memory_db, 'DB_PATH', Path(folder) / 'test.db'):
            preset = memory_db.save_goal('preset', preset_key='barrows_gloves')
            duplicate = memory_db.save_goal('preset', preset_key='barrows_gloves')
            self.assertEqual(duplicate, {'saved': False, 'duplicate': True, 'id': preset['id']})
            for level in range(2, 51):
                memory_db.save_goal('skill', skill_name='Slayer', target_level=level)
            duplicate = memory_db.save_goal('skill', skill_name='Slayer', target_level=50)
            self.assertEqual(duplicate['id'], memory_db.list_goals(1)[0]['id'])
            self.assertTrue(duplicate['duplicate'])
            with self.assertRaises(ValueError):
                memory_db.save_goal('skill', skill_name='Slayer', target_level=51)
            self.assertEqual(len(memory_db.list_goals()), 50)
            self.assertTrue(memory_db.delete_goal(preset['id'])['deleted'])
            self.assertFalse(memory_db.delete_goal(preset['id'])['deleted'])
            self.assertTrue(memory_db.save_goal('skill', skill_name='Slayer', target_level=51)['saved'])
