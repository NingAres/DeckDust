"""Shared destination for deck exports in the packaged app and local preview."""
from __future__ import annotations

import sys
from pathlib import Path

from data_directory import prepare_data_directory
from persistent_files import migrate_directory_contents


EXPORT_FOLDER_NAME = 'exports'


def deck_export_directory() -> Path:
    data_root = prepare_data_directory()
    if getattr(sys, 'frozen', False):
        legacy_directory = Path(sys.executable).resolve().parent / '套牌导出'
    else:
        legacy_directory = Path(__file__).resolve().parent / 'dist' / 'DeckDust' / '套牌导出'
    directory = data_root.parent / EXPORT_FOLDER_NAME
    directory.mkdir(parents=True, exist_ok=True)
    migrate_directory_contents(legacy_directory, directory)
    migrate_directory_contents(data_root.parent / 'Exports' / '套牌导出', directory)
    return directory
