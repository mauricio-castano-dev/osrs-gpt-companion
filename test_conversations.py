from contextlib import closing
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import memory_db as db


class ConversationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.patch = patch.object(db, 'DB_PATH', Path(self.temp.name) / 'test.sqlite3')
        self.patch.start()
        self.addCleanup(self.patch.stop)

    def test_titles(self):
        for source, expected in (
            ('Hola, me puedes decir ¿Dragon Slayer II?', 'Dragon Slayer II'),
            ('Hello! can you tell me Barrows gloves?', 'Barrows gloves'),
            ('Olá, pode me dizer Prayer!', 'Prayer'),
            ('  quiero saber farming\nsecond line', 'Farming'),
            ('hi', 'Hi'), ('High Alchemy', 'High Alchemy'),
        ):
            with self.subTest(source=source):
                self.assertEqual(db.derive_thread_title(source), expected)
        title = db.derive_thread_title('Dragon Slayer II ' * 6)
        self.assertLessEqual(len(title), 48)
        self.assertTrue(title.endswith('…'))
        self.assertFalse(title.endswith('Slay…'))
        thread = db.create_thread()
        result = db.append_chat_exchange(thread['id'], 'Hey, tell me Fire Cape?', 'Example')
        self.assertEqual(result['thread']['title'], 'Fire Cape')

    def test_migration_idempotence_preserves_old_threads(self):
        with closing(sqlite3.connect(db.DB_PATH)) as connection, connection:
            connection.execute('CREATE TABLE chat_threads (id INTEGER PRIMARY KEY, title TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)')
            connection.execute("INSERT INTO chat_threads VALUES (1, 'Example', 'now', 'now')")
        for _ in range(2):
            self.assertFalse(db.get_thread(1)['pinned'])
        with closing(sqlite3.connect(db.DB_PATH)) as connection, connection:
            self.assertEqual([r[1] for r in connection.execute('PRAGMA table_info(chat_threads)')].count('pinned'), 1)

    def test_pin_rename_search_and_preview(self):
        first = db.create_thread('Example 100%_')
        second = db.create_thread('Recent')
        db.append_chat_exchange(first['id'], 'Example', 'Bank\\value\n' + 'word ' * 30)
        db.pin_thread(first['id'], True)
        self.assertEqual(db.list_threads()[0]['id'], first['id'])
        self.assertIs(db.list_threads()[0]['pinned'], True)
        self.assertLessEqual(len(db.get_thread(first['id'])['last_message']), 90)
        self.assertNotIn('\n', db.get_thread(first['id'])['last_message'])
        for query in ('%', '_', '100%_', 'bank\\value'):
            self.assertEqual([row['id'] for row in db.list_threads(query=query)], [first['id']])
        self.assertEqual(db.rename_thread(second['id'], '  Dragon Slayer II  ')['title'], 'Dragon Slayer II')
        self.assertEqual(db.list_threads(query='dragon')[0]['id'], second['id'])
        self.assertIsNone(db.rename_thread(999, 'Example'))
        self.assertIsNone(db.pin_thread(999, False))
        for value in (1, 'true', None):
            with self.assertRaises(ValueError): db.pin_thread(first['id'], value)
        for query in ('x' * 121, '\x00', None):
            with self.assertRaises(ValueError): db.list_threads(query=query)
        for title in ('', 'x' * 121, None):
            with self.assertRaises(ValueError): db.rename_thread(first['id'], title)

    def test_backup_pin_roundtrip_and_legacy(self):
        thread = db.create_thread('Example')
        db.pin_thread(thread['id'], True)
        backup = db.export_backup()
        self.assertIs(backup['conversations'][0]['pinned'], True)
        db.delete_thread(thread['id'])
        db.import_backup(backup)
        self.assertTrue(db.list_threads()[0]['pinned'])
        db.delete_thread(db.list_threads()[0]['id'])
        del backup['conversations'][0]['pinned']
        db.import_backup(backup)
        self.assertFalse(db.list_threads()[0]['pinned'])
        backup['conversations'][0]['pinned'] = 1
        with self.assertRaises(ValueError): db.import_backup(backup)
