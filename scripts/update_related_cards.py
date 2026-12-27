"""Refresh the offline collection index from Firestone hs-reference-data (MIT).

Source: https://github.com/Zero-to-Heroes/hs-reference-data
Only relationships come from Firestone. Target names and art IDs use Deck Dust's
Chinese catalog. Run when refreshing that catalog; no download at app startup.
"""
import json
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
REVISION = 'bbad6dadb332c5ea7835fa90d0ca12ad5381196e'
SOURCE = f'https://raw.githubusercontent.com/Zero-to-Heroes/hs-reference-data/{REVISION}/src/cards/cards_zhCN.json'


def build_index(source, catalog):
    cards = {card['dbfId']: card for card in catalog}
    index = {}
    for row in source:
        key = row.get('dbfId')
        owner = cards.get(key, {})
        if not owner.get('collectible') or owner.get('id') != row.get('id'):
            continue
        targets = []
        for child in dict.fromkeys(row.get('relatedCardDbfIds') or []):
            card = cards.get(child)
            if not card or child == key or card['type'] == 'ENCHANTMENT':
                continue
            targets.append({field: card[field] for field in ('id', 'name', 'cost') if field in card})
        if targets:
            index[key] = targets
    return index


if __name__ == '__main__':
    with urlopen(SOURCE, timeout=60) as response:
        index = build_index(json.load(response), json.loads(
            (ROOT / 'hearthstone_cards_latest.json').read_text(encoding='utf-8-sig')))
    if len(index) < 1400 or len(index.get(119432, [])) != 9:
        raise ValueError('Incomplete related card data; keeping previous index')
    rows = [f'  "{key}":' + json.dumps(index[key], ensure_ascii=False, separators=(',', ':'))
            for key in sorted(index)]
    (ROOT / 'src/collection/related-cards.json').write_text(
        '{\n' + ',\n'.join(rows) + '\n}\n', encoding='utf-8')
    print(len(index), 'cards;', sum(map(len, index.values())), 'relationships')
