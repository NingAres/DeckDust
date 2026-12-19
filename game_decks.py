"""Read-only access to the account deck list written by Hearthstone's Decks.log."""
from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path

from pack_monitor import detect_log_path

LOG_PREFIX = re.compile(r'^\s*[A-Z]\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?\s*')
DECK_ID = re.compile(r'^#\s*Deck ID\s*:\s*(\d{1,20})\s*$')
DECK_CODE = re.compile(r'^[A-Za-z0-9+/]{12,16000}={0,2}$')
CONTENTS_EVENT = 'Deck Contents Received:'
SINGLE_DECK_EVENTS = {
    'Finding Game With Deck:',
    'Finished Editing Deck:',
    'Starting Arena Game With Deck:',
}
MAX_LOG_BYTES = 8 * 1024 * 1024


def _line_text(raw):
    return LOG_PREFIX.sub('', raw).strip()


def _is_event(line):
    return line in {CONTENTS_EVENT, *SINGLE_DECK_EVENTS} or (
        line.endswith(':') and 1 < len(line) <= 120 and not line.startswith('#')
    )


def parse_decks_log(text):
    """Return the latest named account decks keyed by the game's Deck ID."""
    lines = text.splitlines()
    decks = {}
    pending_contents = None
    event = None
    skipped = 0

    def commit_contents():
        nonlocal decks, pending_contents
        if pending_contents is not None:
            latest = {}
            for block in pending_contents:
                latest[block['deckId']] = block
            decks = latest
            pending_contents = None

    i = 0
    while i < len(lines):
        line = _line_text(lines[i])
        if line == CONTENTS_EVENT:
            commit_contents()
            pending_contents = []
            event = 'contents'
            i += 1
            continue
        if line in SINGLE_DECK_EVENTS:
            commit_contents()
            event = 'single'
            i += 1
            continue
        if line.startswith('###'):
            name = line[3:].strip()[:80]
            deck_id = code = None
            j = i + 1
            while j < min(len(lines), i + 12):
                candidate = _line_text(lines[j])
                if candidate.startswith('###') or _is_event(candidate):
                    break
                if deck_id is None:
                    match = DECK_ID.match(candidate)
                    if match:
                        deck_id = match.group(1)
                elif code is None and DECK_CODE.fullmatch(candidate):
                    code = candidate
                    j += 1
                    break
                j += 1
            if not name:
                # Empty names belong to temporary arena/deck-edit events, not the saved deck list.
                pass
            elif deck_id and code:
                block = {'deckId': deck_id, 'name': name, 'code': code}
                if event == 'contents':
                    pending_contents.append(block)
                elif event == 'single' and deck_id in decks:
                    decks[deck_id] = block
            else:
                skipped += 1
            i = j
            continue
        if _is_event(line):
            commit_contents()
            event = 'unknown'
        i += 1

    commit_contents()
    return list(decks.values()), skipped


def _latest_session_log(root: Path):
    direct = root / 'Decks.log'
    if direct.is_file():
        return direct, root.name
    sessions = [entry for entry in root.iterdir() if entry.is_dir() and entry.name.startswith('Hearthstone_')]
    if not sessions:
        return None, ''
    latest = max(sessions, key=lambda entry: (entry.name, entry.stat().st_mtime_ns))
    log = latest / 'Decks.log'
    return (log if log.is_file() else None), latest.name


def _read_tail(file: Path):
    size = file.stat().st_size
    with file.open('rb') as stream:
        if size > MAX_LOG_BYTES:
            stream.seek(size - MAX_LOG_BYTES)
            content = stream.read(MAX_LOG_BYTES)
            newline = content.find(b'\n')
            return (content[newline + 1:] if newline >= 0 else b'').decode('utf-8', errors='replace')
        return stream.read().decode('utf-8-sig', errors='replace')


class GameDeckLog:
    """Read Decks.log on demand; no background polling or durable deck copy."""

    def __init__(self, packs=None, root: Path | None = None):
        self.packs = packs
        self.root = Path(root) if root is not None else None

    def log_root(self):
        if self.root is not None:
            return self.root if self.root.is_dir() else None
        saved = ''
        if self.packs is not None:
            try:
                saved = str(self.packs.settings().get('path', '')).strip()
            except Exception:
                saved = ''
        if saved and Path(saved).is_dir():
            return Path(saved)
        detection = detect_log_path()
        return Path(detection['path']) if detection.get('found') else None

    def read(self):
        root = self.log_root()
        if root is None:
            return {
                'found': False, 'status': 'not-found', 'message': '未找到炉石日志目录，请先在开包记录的日志识别设置中指定 Logs 文件夹。',
                'source': '', 'modifiedAt': None, 'decks': [], 'skipped': 0,
            }
        try:
            file, source = _latest_session_log(root)
        except OSError:
            return {
                'found': True, 'status': 'error', 'message': '无法读取炉石日志目录，请检查路径权限。',
                'source': '', 'modifiedAt': None, 'decks': [], 'skipped': 0,
            }
        if not source:
            return {
                'found': True, 'status': 'waiting', 'message': '尚未找到炉石游戏日志会话，请启动游戏后再刷新。',
                'source': '', 'modifiedAt': None, 'decks': [], 'skipped': 0,
            }
        if file is None:
            return {
                'found': True, 'status': 'waiting', 'message': '最近的游戏会话尚未生成 Decks.log，请启动游戏并进入套牌界面后再刷新。',
                'source': source, 'modifiedAt': None, 'decks': [], 'skipped': 0,
            }
        try:
            modified_at = datetime.fromtimestamp(file.stat().st_mtime).isoformat(timespec='seconds')
            blocks, skipped = parse_decks_log(_read_tail(file))
        except OSError:
            return {
                'found': True, 'status': 'error', 'message': '无法读取 Decks.log，请稍后重试。',
                'source': source, 'modifiedAt': None, 'decks': [], 'skipped': 0,
            }
        if not blocks:
            return {
                'found': True, 'status': 'empty', 'message': '最近游戏会话的 Decks.log 中还没有读取到套牌。',
                'source': source, 'modifiedAt': modified_at, 'decks': [], 'skipped': skipped,
            }
        return {
            'found': True, 'status': 'ready', 'message': '',
            'source': source, 'modifiedAt': modified_at, 'decks': blocks, 'skipped': skipped,
        }
