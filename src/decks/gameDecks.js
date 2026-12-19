import { decodeDeck, encodeDeck } from './model.js';

/** Decode raw Decks.log blocks once and attach their game deck identity. */
export function normalizeGameDecks(response) {
  const seen = new Set();
  const decks = [];
  let skipped = Number.isInteger(response?.skipped) ? response.skipped : 0;
  for (const item of Array.isArray(response?.decks) ? response.decks : []) {
    const deckId = String(item?.deckId ?? '').trim();
    if (!/^\d{1,20}$/.test(deckId) || seen.has(deckId)) continue;
    const rawName = String(item?.name ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
    try {
      const decoded = decodeDeck(`${rawName ? `### ${rawName}\n` : ''}${item?.code || ''}`);
      seen.add(deckId);
      decks.push({
        ...decoded,
        name: rawName || '未命名套牌',
        deckId,
        code: String(item.code),
      });
    } catch {
      skipped++;
    }
  }
  return {
    decks,
    skipped,
    found: response?.found === true,
    status: typeof response?.status === 'string' ? response.status : '',
    message: typeof response?.message === 'string' ? response.message : '',
    source: typeof response?.source === 'string' ? response.source : '',
    modifiedAt: response?.modifiedAt || null,
  };
}

/** Give a log deck a stable local ID so repeated forwarding updates its copy. */
export function gameDeckToImported(deck) {
  return {
    id: `game-${deck.deckId}`,
    name: deck.name,
    hero: deck.hero,
    format: deck.format,
    entries: deck.entries,
    ...(deck.sideboards?.length ? { sideboards: deck.sideboards } : {}),
    code: deck.code || encodeDeck(deck),
  };
}
