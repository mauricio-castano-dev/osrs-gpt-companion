from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

import main
import memory_db


class BackupWindowTests(TestCase):
    def test_window_settings_merge_and_ignore_invalid_values(self):
        with TemporaryDirectory() as folder, patch.object(main, 'AUTH_DIR', Path(folder)):
            main.save_settings(model='example', window_always_on_top=True, window_mode='wide')
            main.save_settings(language='en', window_always_on_top=False)
            self.assertEqual(main.load_settings(), {'model': 'example', 'language': 'en',
                                                   'window_always_on_top': False, 'window_mode': 'wide'})
            for kwargs in ({'window_always_on_top': 1}, {'window_mode': []}):
                with self.assertRaises(ValueError):
                    main.save_settings(**kwargs)
            (Path(folder) / 'settings.json').write_text(
                '{"window_mode":[],"window_always_on_top":1}', encoding='utf-8')
            self.assertEqual(main.load_settings(), {})

    def test_round_trip_all_sections_and_skip_duplicates(self):
        with TemporaryDirectory() as folder:
            with patch.object(memory_db, 'DB_PATH', Path(folder) / 'source.db'):
                memory_db.save_memory('Example note', 'Example content')
                thread = memory_db.create_thread()['id']
                memory_db.append_chat_exchange(thread, 'Question', 'Answer',
                                               [{'name': 'local', 'ok': True}], {'rounds': 1})
                memory_db.save_goal('skill', skill_name='Slayer', target_level=80)
                memory_db.save_watchlist_item('Example item', target_buy=100)
                backup = memory_db.export_backup()
            self.assertEqual(set(backup), {'schema_version', 'exported_at', 'memories',
                                           'conversations', 'goals', 'watchlist'})
            self.assertNotIn('id', backup['conversations'][0])
            with patch.object(memory_db, 'DB_PATH', Path(folder) / 'target.db'):
                imported = memory_db.import_backup(backup)
                self.assertEqual(list(imported['imported'].values()), [1, 1, 1, 1])
                self.assertEqual(list(memory_db.import_backup(backup)['skipped'].values()), [1, 1, 1, 1])
                exported = memory_db.export_backup()
                for key in imported['imported']:
                    self.assertEqual(exported[key], backup[key])

    def test_caps_and_strict_validation_without_partial_import(self):
        with TemporaryDirectory() as folder, patch.object(memory_db, 'DB_PATH', Path(folder) / 'test.db'):
            def skill(level):
                return {'kind': 'skill', 'skill_name': 'Slayer', 'target_level': level}

            memory_db.import_backup({'schema_version': 1, 'goals': [skill(level) for level in range(2, 52)],
                                     'watchlist': [{'item_name': f'Example {n}'} for n in range(20)]})
            excess = memory_db.import_backup({'schema_version': 1, 'goals': [skill(52)],
                                              'watchlist': [{'item_name': 'Overflow'}]})
            self.assertEqual(excess['skipped']['goals'], 1)
            self.assertEqual(excess['skipped']['watchlist'], 1)
            for invalid in ({'schema_version': True}, {'unexpected': 'text'},
                            {'goals': [{'kind': 'preset', 'preset_key': 'unknown'}]},
                            {'goals': [{**skill(80), 'skill_name': 'unknown'}]},
                            {'watchlist': [{'item_name': 'Bad', 'target_buy': True}]},
                            {'conversations': [{'title': 'Bad', 'messages': [
                                {'role': 'assistant', 'content': 'Example', 'metrics': {'rounds': True}}]}]}):
                with self.assertRaises(ValueError):
                    memory_db.import_backup({'schema_version': 1,
                                             'memories': [{'tema': 'Example', 'contenido': 'Valid first'}], **invalid})
                self.assertEqual(memory_db.list_memories(), [])
