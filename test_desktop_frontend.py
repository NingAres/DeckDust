import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from desktop_app import _frontend_url


class FrontendUrlTests(unittest.TestCase):
    def test_build_version_comes_from_html_metadata(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'web-dist').mkdir()
            (root / 'web-dist' / 'index.html').write_text(
                '<meta name="deck-dust-version" content="1.2.3"><script src="/assets/index-hash.js"></script>',
                encoding='utf-8',
            )
            with patch('desktop_app.ROOT', root):
                self.assertEqual(_frontend_url(), 'http://127.0.0.1:18765/index.html?build=1.2.3')


if __name__ == '__main__':
    unittest.main()
