"""Credential-free, bounded local cache for RuneLite item icons."""
from collections import OrderedDict
import os
from pathlib import Path
import tempfile
import threading
import time

import requests

ICON_BASE_URL = 'https://static.runelite.net/cache/item/icon/{item_id}.png'
USER_AGENT = 'OSRS-GPT-Companion/1.0 (Local RuneLite Companion; contact: local-user)'
MIN_ITEM_ID = 1
MAX_ITEM_ID = 99999
MAX_ICON_BYTES = 65_536
MAX_RAM_ENTRIES = 512
MAX_DISK_ENTRIES = 1000
NEGATIVE_TTL = 300.0
PNG_MAGIC = b'\x89PNG\r\n\x1a\n'
DEFAULT_CACHE_DIR = Path(__file__).resolve().parent / '.auth' / 'icon-cache'


def validate_item_id(value):
    if type(value) is not int or not MIN_ITEM_ID <= value <= MAX_ITEM_ID:
        raise ValueError('ID de objeto invalido.')
    return value


def is_valid_png(data):
    return (isinstance(data, (bytes, bytearray)) and 8 < len(data) <= MAX_ICON_BYTES
            and bytes(data[:8]) == PNG_MAGIC)


def _fetch(item_id):
    with requests.Session() as session:
        session.trust_env = False
        session.headers.update({'User-Agent': USER_AGENT, 'Accept': 'image/png'})
        with session.get(ICON_BASE_URL.format(item_id=item_id), timeout=(3, 8),
                         allow_redirects=False, stream=True) as response:
            if response.status_code != 200:
                return None
            data = bytearray()
            for chunk in response.iter_content(chunk_size=4096):
                data.extend(chunk[:MAX_ICON_BYTES + 1 - len(data)])
                if len(data) > MAX_ICON_BYTES:
                    return None
            return bytes(data) if is_valid_png(data) else None


class ItemIconCache:
    def __init__(self, cache_dir=None, fetch_fn=None, negative_ttl=NEGATIVE_TTL):
        self.cache_dir = Path(cache_dir) if cache_dir is not None else DEFAULT_CACHE_DIR
        self.fetch_fn = fetch_fn if fetch_fn is not None else _fetch
        self.negative_ttl = negative_ttl
        self.lock = threading.Lock()
        self.ram = OrderedDict()
        self.negative = OrderedDict()

    def _remember(self, item_id, data):
        self.ram[item_id] = bytes(data)
        self.ram.move_to_end(item_id)
        while len(self.ram) > MAX_RAM_ENTRIES:
            self.ram.popitem(last=False)
        return self.ram[item_id]

    def _persist(self, item_id, data):
        temporary = None
        try:
            self.cache_dir.mkdir(parents=True, exist_ok=True)
            if sum(1 for _ in self.cache_dir.glob('*.png')) >= MAX_DISK_ENTRIES:
                return
            with tempfile.NamedTemporaryFile(dir=self.cache_dir, suffix='.tmp', delete=False) as out:
                temporary = out.name
                out.write(data)
            os.replace(temporary, self.cache_dir / f'{item_id}.png')
        except OSError:
            pass
        finally:
            if temporary is not None:
                try:
                    os.unlink(temporary)
                except OSError:
                    pass

    def get_icon(self, item_id):
        validate_item_id(item_id)
        with self.lock:
            if item_id in self.ram:
                self.ram.move_to_end(item_id)
                return self.ram[item_id]
            if time.monotonic() < self.negative.get(item_id, 0):
                return None
            self.negative.pop(item_id, None)
            try:
                with (self.cache_dir / f'{item_id}.png').open('rb') as source:
                    data = source.read(MAX_ICON_BYTES + 1)
                if is_valid_png(data):
                    return self._remember(item_id, data)
            except OSError:
                pass
            try:
                data = self.fetch_fn(item_id)
            except (requests.RequestException, OSError):
                data = None
            if is_valid_png(data):
                data = self._remember(item_id, data)
                self._persist(item_id, data)
                return data
            self.negative[item_id] = time.monotonic() + self.negative_ttl
            while len(self.negative) > MAX_RAM_ENTRIES:
                self.negative.popitem(last=False)
            return None
