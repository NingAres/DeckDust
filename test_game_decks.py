import json
import tempfile
import threading
import unittest
import urllib.request
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace

from game_decks import GameDeckLog, parse_decks_log
from local_server import AppHandler, CardArtCache


def log_line(message, level='I'):
    return f'{level} 13:26:03.1234567 {message}'


def deck_block(name, deck_id, code):
    return [log_line(f'### {name}'), log_line(f'# Deck ID: {deck_id}'), log_line(code)]


def deck_code(suffix):
    return 'AAECAf0E' + 'A' * 12 + suffix


class ParseDecksLogTest(unittest.TestCase):
    def test_latest_complete_list_then_named_single_deck_updates(self):
        lines = [log_line('Deck Contents Received:')] * 3
        lines += [log_line('Deck Contents Received:')]
        lines += deck_block('套牌甲', '101', deck_code('A'))
        lines += deck_block('套牌乙', '102', deck_code('B'))
        lines += deck_block('套牌甲-新', '101', deck_code('C'))
        lines += [log_line('Finding Game With Deck:')] + deck_block('套牌甲-更新', '101', deck_code('D'))
        lines += [log_line('Starting Arena Game With Deck:')] + deck_block('', '999', deck_code('E'))
        lines += [log_line('Finished Editing Deck:')] + deck_block('', '102', deck_code('F'))
        lines += [log_line('Starting Arena Game With Deck:')] + deck_block('套牌乙-更新', '102', deck_code('G'))
        lines += [log_line('Finding Game With Deck:')] + deck_block('未列入列表的新套牌', '103', deck_code('H'))

        decks, skipped = parse_decks_log('\n'.join(lines) + '\n')

        self.assertEqual(skipped, 0)
        self.assertEqual([deck['deckId'] for deck in decks], ['101', '102'])
        self.assertEqual(decks[0], {'deckId': '101', 'name': '套牌甲-更新', 'code': deck_code('D')})
        self.assertEqual(decks[1], {'deckId': '102', 'name': '套牌乙-更新', 'code': deck_code('G')})

    def test_latest_empty_contents_clears_older_list(self):
        lines = [log_line('Deck Contents Received:')] + deck_block('套牌甲', '101', deck_code('A'))
        lines += [log_line('Deck Contents Received:')]
        decks, skipped = parse_decks_log('\n'.join(lines) + '\n')
        self.assertEqual(decks, [])
        self.assertEqual(skipped, 0)

    def test_malformed_blocks_are_counted_and_do_not_discard_valid_decks(self):
        lines = [log_line('Deck Contents Received:')]
        lines += deck_block('有效套牌', '101', deck_code('A'))
        lines += [log_line('### 缺少编号'), log_line('# Deck ID:'), log_line('not-a-code')]
        decks, skipped = parse_decks_log('\n'.join(lines) + '\n')
        self.assertEqual([deck['deckId'] for deck in decks], ['101'])
        self.assertEqual(skipped, 1)


class GameDeckLogTest(unittest.TestCase):
    def test_reads_only_latest_session_and_waits_when_it_has_no_decks_log(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            old = root / 'Hearthstone_2026_12_18_10_00_00'
            latest = root / 'Hearthstone_2026_12_19_13_26_03'
            old.mkdir()
            latest.mkdir()
            (old / 'Decks.log').write_text(
                '\n'.join([log_line('Deck Contents Received:')] + deck_block('旧会话套牌', '101', deck_code('A'))),
                encoding='utf-8',
            )

            log = GameDeckLog(packs=SimpleNamespace(settings=lambda: {'path': str(root)}))
            waiting = log.read()
            self.assertEqual(waiting['status'], 'waiting')
            self.assertEqual(waiting['source'], latest.name)
            self.assertEqual(waiting['decks'], [])

            (latest / 'Decks.log').write_text(
                '\n'.join([log_line('Deck Contents Received:')] + deck_block('当前会话套牌', '202', deck_code('B'))),
                encoding='utf-8',
            )
            current = log.read()
            self.assertTrue(current['found'])
            self.assertEqual(current['status'], 'ready')
            self.assertEqual(current['source'], latest.name)
            self.assertIsNotNone(current['modifiedAt'])
            self.assertEqual([deck['name'] for deck in current['decks']], ['当前会话套牌'])

    def test_missing_log_root_reports_not_found(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = GameDeckLog(root=Path(tmp) / 'missing').read()
            self.assertFalse(result['found'])
            self.assertEqual(result['status'], 'not-found')
            self.assertEqual(result['decks'], [])

    def test_api_route_returns_parsed_game_decks(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            session = root / 'Hearthstone_2026_12_19_13_26_03'
            session.mkdir()
            (session / 'Decks.log').write_text(
                '\n'.join([log_line('Deck Contents Received:')] + deck_block('当前会话套牌', '202', deck_code('B'))),
                encoding='utf-8',
            )
            packs = SimpleNamespace(settings=lambda: {'path': str(root)}, db_path=root / 'packs.sqlite3')
            handler = partial(AppHandler, store=SimpleNamespace(root=root, data_dir=root), art=CardArtCache(root),
                              auth=None, packs=packs, monitor=None, cloud_backup=None, export_dir=root)
            server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}/api/game-decks') as response:
                    payload = json.loads(response.read().decode('utf-8'))
                self.assertEqual(payload['status'], 'ready')
                self.assertEqual(payload['decks'][0]['deckId'], '202')
                self.assertEqual(payload['decks'][0]['name'], '当前会话套牌')
            finally:
                server.shutdown()
                server.server_close()
                thread.join()


if __name__ == '__main__':
    unittest.main()
