import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from clipboard_service import write_clipboard_text
from local_server import AppHandler


class ClipboardServiceTests(unittest.TestCase):
    def test_clipboard_text_is_validated(self):
        with self.assertRaises(ValueError):
            write_clipboard_text('')
        with self.assertRaises(ValueError):
            write_clipboard_text(123)
        with self.assertRaises(ValueError):
            write_clipboard_text('x' * 20001)

    def test_clipboard_route_writes_loopback_text(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            packs = SimpleNamespace(settings=lambda: {'path': str(root)}, db_path=root / 'packs.sqlite3')
            handler = partial(AppHandler, store=SimpleNamespace(root=root, data_dir=root), art=None,
                              auth=None, packs=packs, monitor=None, cloud_backup=None, export_dir=root)
            server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                copied = []
                with patch('local_server.write_clipboard_text', side_effect=lambda value: copied.append(value)):
                    request = urllib.request.Request(
                        f'http://127.0.0.1:{server.server_port}/api/clipboard',
                        data=json.dumps({'text': '### 测试\nAAECAf0EAAAAAAAA'}).encode('utf-8'),
                        headers={'Content-Type': 'application/json'},
                        method='POST',
                    )
                    with urllib.request.urlopen(request) as response:
                        payload = json.loads(response.read().decode('utf-8'))
                self.assertEqual(payload, {'copied': True})
                self.assertEqual(copied, ['### 测试\nAAECAf0EAAAAAAAA'])

                invalid = urllib.request.Request(
                    f'http://127.0.0.1:{server.server_port}/api/clipboard',
                    data=json.dumps({'text': ''}).encode('utf-8'),
                    headers={'Content-Type': 'application/json'},
                    method='POST',
                )
                with self.assertRaises(urllib.error.HTTPError) as raised:
                    urllib.request.urlopen(invalid)
                self.assertEqual(raised.exception.code, 400)
            finally:
                server.shutdown()
                server.server_close()
                thread.join()


if __name__ == '__main__':
    unittest.main()
