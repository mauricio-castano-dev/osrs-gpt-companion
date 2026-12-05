"""Memoria local FTS5 por tokens: AND primero, OR como alternativa."""
import json
import re
from datetime import datetime, timezone
import sqlite3
from contextlib import closing
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / 'memories.sqlite3'


def _connect():
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute('''CREATE VIRTUAL TABLE IF NOT EXISTS memories USING fts5(
            tema, contenido, created_at UNINDEXED, tokenize='unicode61'
        )''')
        connection.executescript('''
            PRAGMA foreign_keys = ON;
            CREATE TABLE IF NOT EXISTS chat_threads (
                id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')), content TEXT NOT NULL,
                tools_json TEXT, metrics_json TEXT, last_updated TEXT, created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(thread_id, id);
            CREATE TABLE IF NOT EXISTS goals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kind TEXT NOT NULL CHECK(kind IN ('preset', 'skill')),
                preset_key TEXT,
                skill_name TEXT,
                target_level INTEGER,
                created_at TEXT NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_goals_preset ON goals(preset_key) WHERE kind = 'preset';
            CREATE UNIQUE INDEX IF NOT EXISTS idx_goals_skill ON goals(skill_name, target_level) WHERE kind = 'skill';
            CREATE TABLE IF NOT EXISTS ge_watchlist (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_name TEXT NOT NULL,
                target_buy INTEGER,
                target_sell INTEGER,
                created_at TEXT NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_ge_watchlist_name ON ge_watchlist(lower(item_name));
        ''')
        connection.execute('BEGIN IMMEDIATE')
        if 'pinned' not in {row['name'] for row in connection.execute('PRAGMA table_info(chat_threads)')}:
            connection.execute('ALTER TABLE chat_threads ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0')
        connection.commit()
        return connection
    except BaseException:
        connection.close()
        raise


def _text(value, maximum):
    if not isinstance(value, str) or not value.strip() or len(value) > maximum or '\x00' in value:
        raise ValueError(f'Se requiere texto no vacio de hasta {maximum} caracteres.')
    return value.strip()


def save_memory(tema, contenido):
    tema, contenido = _text(tema, 200), _text(contenido, 8000)
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        existing = connection.execute(
            'SELECT rowid FROM memories WHERE tema = ? AND contenido = ?', (tema, contenido)
        ).fetchone()
        if existing:
            return {'saved': False, 'duplicate': True, 'id': existing['rowid']}
        cursor = connection.execute(
            "INSERT INTO memories(tema, contenido, created_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
            (tema, contenido),
        )
        return {'saved': True, 'id': cursor.lastrowid}


def search_memory(query):
    query = _text(query, 300)
    tokens = re.findall(r'\w+', query, flags=re.UNICODE)
    if not tokens:
        return []
    quoted = ['"' + token.replace('"', '""') + '"' for token in tokens]
    with closing(_connect()) as connection:
        sql = '''SELECT rowid AS id, tema, contenido, created_at FROM memories
                 WHERE memories MATCH ? ORDER BY bm25(memories), rowid DESC LIMIT 8'''
        rows = connection.execute(sql, (' AND '.join(quoted),)).fetchall()
        if not rows and len(quoted) > 1:
            rows = connection.execute(sql, (' OR '.join(quoted),)).fetchall()
        return [dict(row) for row in rows]


def list_memories(limit=20):
    if not isinstance(limit, int) or isinstance(limit, bool) or not 1 <= limit <= 100:
        raise ValueError('limit debe ser un entero entre 1 y 100.')
    with closing(_connect()) as connection:
        rows = connection.execute(
            'SELECT rowid AS id, tema, contenido, created_at FROM memories ORDER BY rowid DESC LIMIT ?',
            (limit,),
        ).fetchall()
        return [dict(row) for row in rows]


def delete_memory(memory_id):
    if not isinstance(memory_id, int) or isinstance(memory_id, bool) or memory_id <= 0:
        raise ValueError('memory_id debe ser un entero mayor que cero.')
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        cursor = connection.execute('DELETE FROM memories WHERE rowid = ?', (memory_id,))
        return {'deleted': cursor.rowcount > 0, 'id': memory_id}



def _integer(value, maximum=2**63 - 1):
    if not isinstance(value, int) or isinstance(value, bool) or not 1 <= value <= maximum:
        raise ValueError('Entero fuera del rango permitido.')
    return value


def update_memory(memory_id, tema, contenido):
    _integer(memory_id)
    tema, contenido = _text(tema, 200), _text(contenido, 8000)
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        result = {'updated': False, 'id': memory_id}
        if not connection.execute('SELECT 1 FROM memories WHERE rowid = ?', (memory_id,)).fetchone():
            return result
        if connection.execute(
            'SELECT 1 FROM memories WHERE rowid != ? AND tema = ? AND contenido = ?',
            (memory_id, tema, contenido),
        ).fetchone():
            return {**result, 'duplicate': True}
        connection.execute('UPDATE memories SET tema = ?, contenido = ? WHERE rowid = ?',
                           (tema, contenido, memory_id))
        return {**result, 'updated': True, 'tema': tema, 'contenido': contenido}


DEFAULT_TITLE = 'Nueva conversación'
THREAD_SELECT = '''
    SELECT t.*, (SELECT count(*) FROM chat_messages WHERE thread_id = t.id) AS message_count,
           COALESCE((SELECT content FROM chat_messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1), '') AS last_message
    FROM chat_threads AS t
'''


def _now():
    return datetime.now(timezone.utc).isoformat(timespec='microseconds')


def _serialize_thread(row):
    return {**dict(row), 'pinned': bool(row['pinned']),
            'last_message': ' '.join(str(row['last_message'] or '').split())[:90]}


def _thread(connection, thread_id):
    row = connection.execute(THREAD_SELECT + ' WHERE t.id = ?', (thread_id,)).fetchone()
    return _serialize_thread(row) if row else None


def list_threads(limit=30, query=''):
    _integer(limit, 100)
    if not isinstance(query, str):
        raise ValueError('Busqueda invalida.')
    query = query.strip()
    if len(query) > 120 or '\x00' in query:
        raise ValueError('Busqueda invalida.')
    where, params = '', []
    if query:
        escaped = query.lower().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        pattern = '%' + escaped + '%'
        where = " WHERE lower(t.title) LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM chat_messages m WHERE m.thread_id = t.id AND lower(m.content) LIKE ? ESCAPE '\\')"
        params.extend((pattern, pattern))
    params.append(limit)
    with closing(_connect()) as connection:
        return [_serialize_thread(row) for row in connection.execute(
            THREAD_SELECT + where + ' ORDER BY t.pinned DESC, t.updated_at DESC, t.id DESC LIMIT ?', params)]


def rename_thread(thread_id, title):
    _integer(thread_id)
    title = _text(title, 120)
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        cursor = connection.execute('UPDATE chat_threads SET title = ? WHERE id = ?', (title, thread_id))
        return _thread(connection, thread_id) if cursor.rowcount else None


def pin_thread(thread_id, pinned):
    _integer(thread_id)
    if type(pinned) is not bool:
        raise ValueError('Pinned invalido.')
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        cursor = connection.execute('UPDATE chat_threads SET pinned = ? WHERE id = ?', (int(pinned), thread_id))
        return _thread(connection, thread_id) if cursor.rowcount else None


def _short_title(text):
    if len(text) <= 48:
        return text
    prefix = text[:47]
    if len(text) > 47 and not text[47].isspace() and ' ' in prefix:
        prefix = prefix.rsplit(' ', 1)[0]
    return prefix.rstrip() + '…'


def derive_thread_title(user_content):
    raw = ' '.join(user_content.split())
    text = ' '.join(user_content.strip().splitlines()[0].split()) if raw else ''
    prefixes = ('me puedes ayudar a', 'me puedes decir', 'can you tell me', 'help me with',
                'ayúdame con', 'ayudame con', 'me ajude com', 'pode me dizer', 'quiero saber',
                'por favor', 'explícame', 'explicame', 'could you', 'can you', 'help me',
                'tell me', 'me diga', 'podrías', 'podrias', 'puedes', 'please', 'buenas',
                'hello', 'hola', 'dime', 'hey', 'oye', 'olá', 'hi', 'oi')
    pattern = r'^(?:' + '|'.join(re.escape(value) for value in prefixes) + r')(?!\w)[\s,!:;¿¡?.-]*'
    while True:
        text = text.lstrip('¿¡ ,:;!?.-')
        stripped = re.sub(pattern, '', text, count=1, flags=re.IGNORECASE)
        if stripped == text:
            break
        text = stripped
    text = text.rstrip('?!., ').strip()
    if len(text) < 3:
        text = raw
    for index, char in enumerate(text):
        if char.isalpha():
            text = text[:index] + char.upper() + text[index+1:]
            break
    return _short_title(text)


def create_thread(title=DEFAULT_TITLE):
    title = _text(title, 120)
    now = _now()
    with closing(_connect()) as connection, connection:
        cursor = connection.execute(
            'INSERT INTO chat_threads(title, created_at, updated_at) VALUES (?, ?, ?)',
            (title, now, now),
        )
        return _thread(connection, cursor.lastrowid)


def get_thread(thread_id):
    _integer(thread_id)
    with closing(_connect()) as connection:
        return _thread(connection, thread_id)


def delete_thread(thread_id):
    _integer(thread_id)
    with closing(_connect()) as connection, connection:
        cursor = connection.execute('DELETE FROM chat_threads WHERE id = ?', (thread_id,))
        return {'deleted': cursor.rowcount > 0, 'id': thread_id}


def load_thread_messages(thread_id, limit=60):
    _integer(thread_id)
    _integer(limit, 200)
    with closing(_connect()) as connection:
        rows = connection.execute(
            'SELECT * FROM chat_messages WHERE thread_id = ? ORDER BY id DESC LIMIT ?', (thread_id, limit)
        ).fetchall()
        return [
            {'id': row['id'], 'role': row['role'], 'content': row['content'],
             'tools_used': json.loads(row['tools_json']) if row['tools_json'] else [],
             'metrics': json.loads(row['metrics_json']) if row['metrics_json'] else None,
             'lastUpdated': row['last_updated'], 'created_at': row['created_at']}
            for row in reversed(rows)
        ]


def _validate_message_metadata(tools_used, metrics, last_updated):
    if tools_used is not None and (not isinstance(tools_used, list) or any(
        not isinstance(tool, dict) or set(tool) != {'name', 'ok'}
        or not isinstance(tool['name'], str) or not isinstance(tool['ok'], bool)
        for tool in tools_used
    )):
        raise ValueError('Consultas inválidas.')
    if metrics is not None and (not isinstance(metrics, dict) or any(
        key not in {'duration_ms', 'rounds', 'tools_count', 'input_tokens', 'output_tokens', 'total_tokens'}
        or (value is not None and (type(value) is not int or value < 0))
        for key, value in metrics.items()
    )):
        raise ValueError('Métricas inválidas.')
    if last_updated is not None:
        _text(last_updated, 128)


def append_chat_exchange(thread_id, user_content, assistant_content, tools_used=None,
                         metrics=None, last_updated=None):
    _integer(thread_id)
    user_content = _text(user_content, 8000)
    if not isinstance(assistant_content, str) or not assistant_content.strip() or chr(0) in assistant_content:
        raise ValueError('Respuesta inválida.')
    _validate_message_metadata(tools_used, metrics, last_updated)
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        thread = _thread(connection, thread_id)
        if thread is None:
            raise ValueError('Conversación no disponible.')
        now = _now()
        user = connection.execute(
            "INSERT INTO chat_messages(thread_id, role, content, created_at) VALUES (?, 'user', ?, ?)",
            (thread_id, user_content, now),
        )
        assistant = connection.execute(
            "INSERT INTO chat_messages(thread_id, role, content, tools_json, metrics_json, last_updated, created_at) "
            "VALUES (?, 'assistant', ?, ?, ?, ?, ?)",
            (thread_id, assistant_content, json.dumps(tools_used or []), json.dumps(metrics), last_updated, now),
        )
        connection.execute(
            'DELETE FROM chat_messages WHERE id IN (SELECT id FROM chat_messages '
            'WHERE thread_id = ? ORDER BY id DESC LIMIT -1 OFFSET 60)', (thread_id,)
        )
        title = thread['title']
        if title == DEFAULT_TITLE:
            title = derive_thread_title(user_content)
        connection.execute('UPDATE chat_threads SET title = ?, updated_at = ? WHERE id = ?',
                           (title, now, thread_id))
        return {'thread': _thread(connection, thread_id),
                'user_id': user.lastrowid, 'assistant_id': assistant.lastrowid}


def clear_thread_messages(thread_id):
    _integer(thread_id)
    with closing(_connect()) as connection, connection:
        connection.execute('DELETE FROM chat_messages WHERE thread_id = ?', (thread_id,))
        connection.execute('UPDATE chat_threads SET updated_at = ? WHERE id = ?', (_now(), thread_id))
        return {'cleared': True, 'id': thread_id}



def list_goals(limit=50):
    _integer(limit, 100)
    with closing(_connect()) as connection:
        rows = connection.execute('SELECT * FROM goals ORDER BY id DESC LIMIT ?', (limit,))
        return [dict(row) for row in rows]


def save_goal(kind, preset_key=None, skill_name=None, target_level=None):
    if kind == 'preset':
        if skill_name is not None or target_level is not None:
            raise ValueError('Una meta predefinida solo admite preset_key.')
        preset_key = _text(preset_key, 80)
        if not re.fullmatch(r'[a-z0-9_-]+', preset_key):
            raise ValueError('Clave de meta invalida.')
        lookup = "SELECT id FROM goals WHERE kind = 'preset' AND preset_key = ?"
        params = (preset_key,)
    elif kind == 'skill':
        if preset_key is not None:
            raise ValueError('Una meta de habilidad no admite preset_key.')
        skill_name = _text(skill_name, 40)
        if type(target_level) is not int or not 2 <= target_level <= 99:
            raise ValueError('Nivel objetivo invalido.')
        lookup = "SELECT id FROM goals WHERE kind = 'skill' AND skill_name = ? AND target_level = ?"
        params = (skill_name, target_level)
    else:
        raise ValueError('Tipo de meta invalido.')
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        duplicate = connection.execute(lookup, params).fetchone()
        if duplicate:
            return {'saved': False, 'duplicate': True, 'id': duplicate['id']}
        if connection.execute('SELECT count(*) FROM goals').fetchone()[0] >= 50:
            raise ValueError('Limite de 50 metas alcanzado.')
        cursor = connection.execute(
            'INSERT INTO goals(kind, preset_key, skill_name, target_level, created_at) VALUES (?, ?, ?, ?, ?)',
            (kind, preset_key, skill_name, target_level, _now()),
        )
        return {'saved': True, 'id': cursor.lastrowid}


def delete_goal(goal_id):
    _integer(goal_id)
    with closing(_connect()) as connection, connection:
        cursor = connection.execute('DELETE FROM goals WHERE id = ?', (goal_id,))
        return {'deleted': cursor.rowcount > 0, 'id': goal_id}



def list_watchlist(limit=25):
    _integer(limit, 50)
    with closing(_connect()) as connection:
        rows = connection.execute('SELECT * FROM ge_watchlist ORDER BY id DESC LIMIT ?', (limit,))
        return [dict(row) for row in rows]


def save_watchlist_item(item_name, target_buy=None, target_sell=None):
    item_name = _text(item_name, 100)
    for target in (target_buy, target_sell):
        if target is not None:
            _integer(target, 2_147_483_647)
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        existing = connection.execute(
            'SELECT id FROM ge_watchlist WHERE lower(item_name) = lower(?)', (item_name,)
        ).fetchone()
        if existing:
            return {'saved': False, 'duplicate': True, 'id': existing['id']}
        if connection.execute('SELECT count(*) FROM ge_watchlist').fetchone()[0] >= 20:
            raise ValueError('Limite de 20 objetos en seguimiento alcanzado.')
        cursor = connection.execute(
            'INSERT INTO ge_watchlist(item_name, target_buy, target_sell, created_at) VALUES (?, ?, ?, ?)',
            (item_name, target_buy, target_sell, _now()),
        )
        return {'saved': True, 'id': cursor.lastrowid}


def delete_watchlist_item(item_id):
    _integer(item_id)
    with closing(_connect()) as connection, connection:
        cursor = connection.execute('DELETE FROM ge_watchlist WHERE id = ?', (item_id,))
        return {'deleted': cursor.rowcount > 0, 'id': item_id}


def export_backup():
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN')
        threads = connection.execute(
            'SELECT id, title, pinned, created_at, updated_at FROM chat_threads ORDER BY updated_at DESC, id DESC LIMIT 30'
        )
        conversations = []
        for row in threads:
            thread = dict(row)
            thread['pinned'] = bool(row['pinned'])
            thread_id = thread.pop('id')
            messages = connection.execute(
                'SELECT role, content, tools_json, metrics_json, last_updated, created_at '
                'FROM chat_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 60', (thread_id,)
            ).fetchall()
            thread['messages'] = [
                {'role': msg['role'], 'content': msg['content'], 'created_at': msg['created_at'],
                 'lastUpdated': msg['last_updated'], 'tools_used': json.loads(msg['tools_json'] or '[]'),
                 'metrics': json.loads(msg['metrics_json'] or 'null')}
                for msg in reversed(messages)
            ]
            conversations.append(thread)
        return {
            'schema_version': 1, 'exported_at': _now(), 'conversations': conversations,
            'memories': [dict(row) for row in connection.execute(
                'SELECT tema, contenido, created_at FROM memories ORDER BY rowid LIMIT 200')],
            'goals': [dict(row) for row in connection.execute(
                'SELECT kind, preset_key, skill_name, target_level, created_at FROM goals ORDER BY id LIMIT 50')],
            'watchlist': [dict(row) for row in connection.execute(
                'SELECT item_name, target_buy, target_sell, created_at FROM ge_watchlist ORDER BY id LIMIT 20')],
        }


def _backup_fields(item, allowed):
    if not isinstance(item, dict) or set(item) - allowed:
        raise ValueError('Campos de copia de seguridad invalidos.')


def _backup_list(items, limit):
    if not isinstance(items, list) or len(items) > limit:
        raise ValueError('Seccion de copia de seguridad invalida.')
    return items


def _backup_timestamp(value, default=None):
    if value is None:
        return default
    if not isinstance(value, str) or len(value) > 64 or chr(0) in value:
        raise ValueError('Fecha de copia de seguridad invalida.')
    return value


def _validate_backup(payload):
    from goals import PRESETS_BY_KEY, normalize_skill_name

    caps = {'memories': 200, 'conversations': 30, 'goals': 50, 'watchlist': 20}
    _backup_fields(payload, {*caps, 'schema_version', 'exported_at'})
    if type(payload.get('schema_version')) is not int or payload['schema_version'] != 1:
        raise ValueError('Version de copia de seguridad invalida.')
    _backup_timestamp(payload.get('exported_at'))
    sections = {key: [] for key in caps}
    now = _now()
    for key, limit in caps.items():
        for item in _backup_list(payload.get(key, []), limit):
            if key == 'memories':
                _backup_fields(item, {'tema', 'contenido', 'created_at'})
                fields = (_text(item.get('tema'), 200), _text(item.get('contenido'), 8000))
            elif key == 'conversations':
                _backup_fields(item, {'title', 'messages', 'created_at', 'updated_at', 'pinned'})
                title = _text(item.get('title'), 120)
                messages = []
                for msg in _backup_list(item.get('messages'), 60):
                    _backup_fields(msg, {'role', 'content', 'tools_used', 'metrics', 'lastUpdated', 'created_at'})
                    role = msg.get('role')
                    if role not in ('user', 'assistant'):
                        raise ValueError('Rol de mensaje invalido.')
                    tools, metrics, updated = msg.get('tools_used'), msg.get('metrics'), msg.get('lastUpdated')
                    _validate_message_metadata(tools, metrics, updated)
                    messages.append((role, _text(msg.get('content'), 8000), json.dumps(tools or []),
                                     json.dumps(metrics), updated, _backup_timestamp(msg.get('created_at'), now)))
                pinned = item.get('pinned', False)
                if type(pinned) is not bool:
                    raise ValueError('Pinned invalido.')
                fields = (title, messages, _backup_timestamp(item.get('updated_at'), now), pinned)
            elif key == 'goals':
                _backup_fields(item, {'kind', 'preset_key', 'skill_name', 'target_level', 'created_at'})
                kind, preset = item.get('kind'), item.get('preset_key')
                skill, level = item.get('skill_name'), item.get('target_level')
                if kind == 'preset' and isinstance(preset, str) and preset in PRESETS_BY_KEY:
                    if skill is not None or level is not None:
                        raise ValueError('Meta predefinida invalida.')
                elif kind == 'skill' and preset is None:
                    skill = normalize_skill_name(skill)
                    if skill is None or type(level) is not int or not 2 <= level <= 99:
                        raise ValueError('Meta de habilidad invalida.')
                else:
                    raise ValueError('Meta invalida.')
                fields = (kind, preset, skill, level)
            else:
                _backup_fields(item, {'item_name', 'target_buy', 'target_sell', 'created_at'})
                buy, sell = item.get('target_buy'), item.get('target_sell')
                for target in (buy, sell):
                    if target is not None:
                        _integer(target, 2_147_483_647)
                fields = (_text(item.get('item_name'), 100), buy, sell)
            sections[key].append((*fields, _backup_timestamp(item.get('created_at'), now)))
    # JSON can carry escaped lone surrogates, which SQLite cannot store as UTF-8.
    json.dumps(sections, ensure_ascii=False).encode('utf-8')
    return sections


def _conversation_signatures(connection):
    threads = {}
    rows = connection.execute(
        'SELECT t.id, t.title, m.role, m.content FROM chat_threads t '
        'LEFT JOIN chat_messages m ON m.thread_id = t.id ORDER BY t.id, m.id'
    )
    for row in rows:
        _, messages = threads.setdefault(row['id'], (row['title'].strip(), []))
        if row['role'] is not None:
            messages.append((row['role'], row['content'].strip()))
    return {(title, tuple(messages)) for title, messages in threads.values()}


def import_backup(payload):
    sections = _validate_backup(payload)
    imported = dict.fromkeys(sections, 0)
    with closing(_connect()) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        for record in sections['memories']:
            if connection.execute('SELECT 1 FROM memories WHERE tema = ? AND contenido = ?', record[:2]).fetchone():
                continue
            connection.execute('INSERT INTO memories(tema, contenido, created_at) VALUES (?, ?, ?)', record)
            imported['memories'] += 1
        signatures = _conversation_signatures(connection) if sections['conversations'] else set()
        for title, messages, updated, pinned, created in sections['conversations']:
            signature = (title, tuple(message[:2] for message in messages))
            if signature in signatures:
                continue
            cursor = connection.execute(
                'INSERT INTO chat_threads(title, created_at, updated_at, pinned) VALUES (?, ?, ?, ?)', (title, created, updated, int(pinned)))
            connection.executemany(
                'INSERT INTO chat_messages(thread_id, role, content, tools_json, metrics_json, last_updated, created_at) '
                'VALUES (?, ?, ?, ?, ?, ?, ?)', ((cursor.lastrowid, *msg) for msg in messages))
            signatures.add(signature)
            imported['conversations'] += 1
        count = connection.execute('SELECT count(*) FROM goals').fetchone()[0]
        for record in sections['goals']:
            if count + imported['goals'] >= 50:
                break
            cursor = connection.execute(
                'INSERT INTO goals(kind, preset_key, skill_name, target_level, created_at) '
                'VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING', record)
            imported['goals'] += cursor.rowcount
        count = connection.execute('SELECT count(*) FROM ge_watchlist').fetchone()[0]
        for record in sections['watchlist']:
            if count + imported['watchlist'] >= 20:
                break
            cursor = connection.execute(
                'INSERT INTO ge_watchlist(item_name, target_buy, target_sell, created_at) '
                'VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING', record)
            imported['watchlist'] += cursor.rowcount
    return {'ok': True, 'imported': imported,
            'skipped': {key: len(rows) - imported[key] for key, rows in sections.items()}}
