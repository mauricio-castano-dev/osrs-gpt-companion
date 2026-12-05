import struct
import tempfile
import unittest
import zlib
from pathlib import Path
from unittest.mock import Mock, patch

import requests
import item_icons as icons
import market

PNG = icons.PNG_MAGIC + b'example'


class ItemIconTests(unittest.TestCase):
    def test_ram_disk_lru_and_disk_cap(self):
        with tempfile.TemporaryDirectory() as directory:
            fetch = Mock(return_value=PNG)
            cache = icons.ItemIconCache(directory, fetch)
            with patch.object(icons, 'MAX_RAM_ENTRIES', 2), patch.object(icons, 'MAX_DISK_ENTRIES', 2):
                self.assertEqual(cache.get_icon(1), PNG)
                self.assertEqual(cache.get_icon(1), PNG)
                fetch.assert_called_once_with(1)
                cache.get_icon(2)
                cache.get_icon(1)
                cache.get_icon(3)
                self.assertEqual(list(cache.ram), [1, 3])
                self.assertEqual(len(list(Path(directory).glob('*.png'))), 2)
            other_fetch = Mock()
            self.assertEqual(icons.ItemIconCache(directory, other_fetch).get_icon(1), PNG)
            other_fetch.assert_not_called()

    def test_invalid_ids_and_negative_ttl(self):
        with tempfile.TemporaryDirectory() as directory:
            fetch = Mock(return_value=None)
            cache = icons.ItemIconCache(directory, fetch, negative_ttl=5)
            for value in (True, None, '1', 1.5, 0, -1, 100000):
                with self.assertRaises(ValueError): cache.get_icon(value)
            fetch.assert_not_called()
            with patch.object(icons.time, 'monotonic', return_value=10):
                self.assertIsNone(cache.get_icon(1))
                self.assertIsNone(cache.get_icon(1))
                fetch.assert_called_once_with(1)
            with patch.object(icons.time, 'monotonic', return_value=16):
                cache.get_icon(1)
            self.assertEqual(fetch.call_count, 2)

    def test_invalid_payload_network_and_disk_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            for data in (b'html', icons.PNG_MAGIC, PNG + b'x' * icons.MAX_ICON_BYTES):
                cache = icons.ItemIconCache(directory, lambda _: data)
                self.assertIsNone(cache.get_icon(1))
            cache = icons.ItemIconCache(directory, Mock(side_effect=requests.Timeout))
            self.assertIsNone(cache.get_icon(2))
            cache = icons.ItemIconCache(Path(directory) / 'file', lambda _: PNG)
            cache.cache_dir.write_text('not a directory')
            self.assertEqual(cache.get_icon(3), PNG)

    def test_fetch_is_isolated_and_bounded(self):
        with patch.object(icons.requests, 'Session') as factory:
            session = factory.return_value.__enter__.return_value
            response = session.get.return_value.__enter__.return_value
            response.status_code = 200
            response.iter_content.return_value = [PNG]
            self.assertEqual(icons._fetch(1333), PNG)
            self.assertFalse(session.trust_env)
            session.get.assert_called_once_with(icons.ICON_BASE_URL.format(item_id=1333),
                                               timeout=(3, 8), allow_redirects=False, stream=True)
            response.iter_content.return_value = [PNG, b'x' * icons.MAX_ICON_BYTES]
            self.assertIsNone(icons._fetch(1333))
            response.status_code = 302
            self.assertIsNone(icons._fetch(1333))

    def test_app_icon_frames_and_svg(self):
        root = Path(__file__).resolve().parent / 'ui'
        data = (root / 'runescribe.ico').read_bytes()
        self.assertEqual(struct.unpack_from('<HHH', data), (0, 1, 4))
        for index, size in enumerate((16, 32, 48, 64)):
            w, h, _, _, planes, bits, length, offset = struct.unpack_from('<BBBBHHII', data, 6+16*index)
            self.assertEqual((w,h,planes,bits), (size,size,1,32))
            png = data[offset:offset+length]
            self.assertTrue(icons.is_valid_png(png))
            self.assertEqual(struct.unpack_from('>IIBB', png, 16), (size,size,8,6))
            pos=8; compressed=b''
            while pos < len(png):
                n=struct.unpack_from('>I',png,pos)[0]; kind=png[pos+4:pos+8]; payload=png[pos+8:pos+8+n]
                self.assertEqual(zlib.crc32(kind+payload),struct.unpack_from('>I',png,pos+8+n)[0])
                if kind==b'IDAT': compressed+=payload
                pos+=12+n
            self.assertEqual(len(zlib.decompress(compressed)), size*(1+size*4))
        svg=(root / 'runescribe.svg').read_text()
        self.assertIn('viewBox="0 0 64 64"',svg)
        self.assertNotIn('<script',svg)

    def test_market_ids(self):
        for value, expected in ((1333,1333),(True,None),('1333',None),(100000,None),(None,None)):
            ge = lambda _: {'matches': [{'id': value, 'name': 'Example', 'high': 10}]}
            self.assertEqual(market.calculate_high_alch(ge,'Example',1)['matches'][0]['id'], expected)
            saved = [{'id': 7, 'item_name':'Example', 'target_buy':None, 'target_sell':None}]
            refreshed = market.evaluate_watchlist(saved,ge,True)['items'][0]
            self.assertEqual(refreshed['id'], 7)
            self.assertEqual(refreshed['item_id'], expected)
            unrefreshed = market.evaluate_watchlist(saved)['items'][0]
            self.assertEqual(unrefreshed['id'], 7)
            self.assertIsNone(unrefreshed['item_id'])
