import { useEffect, useRef, useState } from 'react';
import { request } from '../collection/api.js';
import { addDeckCard, addSideboardCard, allocateDeckVariants, deckClass, deckEntryVariants, effectiveDeckTotal, encodeDeck, HEROES, removeDeckCard, removeSideboardCard } from './model.js';
import { gameDeckOrderUpdates, gameDeckToImported, normalizeGameDecks } from './gameDecks.js';

function sameDeckContents(left, right) {
  if (!left || !right || left.name !== right.name || left.hero !== right.hero || left.format !== right.format) return false;
  const entries = deck => deck.entries.map(({ id, count, variants }) => [id, count, variants || null]).sort((a, b) => a[0] - b[0]);
  return JSON.stringify(entries(left)) === JSON.stringify(entries(right))
    && JSON.stringify(left.sideboards || []) === JSON.stringify(right.sideboards || []);
}

export default function useDecks({ cards, cardReferences = [], onBegin, onNotice }) {
  const [decks, setDecks] = useState([]), [draft, setDraft] = useState(null);
  const [heroReferences, setHeroReferences] = useState([]);
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [refreshing, setRefreshing] = useState(false);
  const [gameDecks, setGameDecks] = useState([]), [gameMeta, setGameMeta] = useState({});
  const [gameLoading, setGameLoading] = useState(true), [gameRefreshing, setGameRefreshing] = useState(false), [gameError, setGameError] = useState('');
  const [error, setError] = useState(''), [dialog, setDialog] = useState(null);
  const [deckOnly, setDeckOnly] = useState(false), [deckOnlyRetainedIds, setDeckOnlyRetainedIds] = useState([]);
  const gameStarted = useRef(false), gameOrders = useRef({}), orderSyncing = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    request('decks', undefined, controller.signal).then(data => {
      gameOrders.current = data.gameOrders || {};
      setDecks(data.decks); setReady(true);
    })
      .catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    // Read the game log once per app launch; further reads happen only from the refresh button.
    if (gameStarted.current) return;
    gameStarted.current = true;
    request('game-decks').then(data => {
      const { decks: nextDecks, ...meta } = normalizeGameDecks(data);
      setGameDecks(nextDecks); setGameMeta(meta); setGameError('');
    }).catch(e => setGameError(e.message)).finally(() => setGameLoading(false));
  }, []);
  useEffect(() => {
    // Repair ordering for copies forwarded before game order metadata was stored.
    if (orderSyncing.current || !ready || gameLoading) return;
    const orders = gameDeckOrderUpdates(decks, gameDecks, gameOrders.current);
    if (!Object.keys(orders).length) return;
    orderSyncing.current = true;
    request('decks/game-order', { orders }).then(data => {
      gameOrders.current = data.gameOrders || {};
      setDecks(data.decks);
    }).catch(() => {}).finally(() => { orderSyncing.current = false; });
  }, [ready, gameLoading, decks, gameDecks]);
  useEffect(() => {
    const allDecks = [...decks, ...gameDecks];
    if (!allDecks.length || !cards.length) return;
    const baseHeroes = new Set(Object.values(HEROES));
    const ids = [...new Set(allDecks.map(deck => deck.hero).filter(id => !baseHeroes.has(id)
      && !cards.some(card => card.dbfId === id) && !cardReferences.some(card => card.dbfId === id)))];
    if (!ids.length) { setHeroReferences([]); return; }
    const controller = new AbortController();
    request(`cards/lookup?ids=${ids.slice(0, 100).join(',')}`, undefined, controller.signal)
      .then(data => setHeroReferences(data.cards)).catch(error => { if (error.name !== 'AbortError') setHeroReferences([]); });
    return () => controller.abort();
  }, [decks, gameDecks, cards, cardReferences]);
  useEffect(() => {
    if (!cards.length) return;
    setDraft(current => {
      if (!current) return current;
      const synchronized = allocateDeckVariants(current, cards);
      const qualityAssignmentsUnchanged = current.entries.every((entry, index) =>
        JSON.stringify(entry.variants || {}) === JSON.stringify(synchronized.entries[index].variants || {}));
      return qualityAssignmentsUnchanged ? current : synchronized;
    });
  }, [cards]);
  const allReferences = [...cardReferences, ...heroReferences];
  const heroClass = deckClass(draft, [...cards, ...allReferences]);
  const dirty = !!draft && !sameDeckContents(draft, decks.find(d => d.id === draft.id));
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ''; } }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function activate(next) {
    const loaded = allocateDeckVariants(next, cards);
    const only = !!loaded.id && effectiveDeckTotal(loaded) >= 30;
    setDeckOnlyRetainedIds(loaded.entries.map(entry => entry.id));
    setDraft(loaded); setDeckOnly(only); setDialog(null); setError(''); onBegin(deckClass(loaded, [...cards, ...allReferences]), only);
  }
  function start(next) {
    if (dirty && !sameDeckContents(next, draft)) setDialog({ type: 'switch', next });
    else activate(next);
  }
  async function mutate(path, body, done) {
    setBusy(true); setError('');
    try {
      const data = await request(path, body);
      gameOrders.current = data.gameOrders || {};
      setDecks(data.decks); done(data); return data;
    }
    catch (e) { setError(e.message); onNotice(e.message); return null; }
    finally { setBusy(false); }
  }
  async function refreshDecks() {
    if (busy || refreshing) return;
    setRefreshing(true); setError('');
    const started = Date.now();
    let message = '';
    try {
      const data = await request('decks');
      gameOrders.current = data.gameOrders || {};
      setDecks(data.decks);
      setReady(true);
      // Refresh a clean active deck too, while never overwriting local edits.
      setDraft(current => {
        if (!current || !sameDeckContents(current, decks.find(deck => deck.id === current.id))) return current;
        const latest = data.decks.find(deck => deck.id === current.id);
        return latest ? allocateDeckVariants(latest, cards) : current;
      });
      message = '已刷新本机套牌列表。';
    } catch (e) {
      setError(e.message); message = `刷新失败：${e.message}`;
    } finally {
      // Keep the refresh icon visibly spinning even if the local request finishes instantly.
      const remaining = 700 - (Date.now() - started);
      if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
      setRefreshing(false);
      if (message) onNotice(message);
    }
  }
  async function refreshGameDecks() {
    if (gameRefreshing || gameLoading) return;
    setGameRefreshing(true); setGameError('');
    const started = Date.now();
    let message = '';
    try {
      const data = await request('game-decks');
      const { decks: nextDecks, ...meta } = normalizeGameDecks(data);
      setGameDecks(nextDecks); setGameMeta(meta); setGameLoading(false);
      message = nextDecks.length ? `已从游戏日志读取 ${nextDecks.length} 套游戏内套牌。` : data.message || '刷新完成，游戏日志中没有套牌。';
    } catch (e) {
      setGameError(e.message); message = `刷新失败：${e.message}`;
    } finally {
      // Keep at least one visible spin even when the local log request returns instantly.
      const remaining = 700 - (Date.now() - started);
      if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
      setGameRefreshing(false);
      if (message) onNotice(message);
    }
  }
  return {
    decks, draft, setDraft, ready, busy, refreshing, refreshDecks, error, dialog, setDialog, dirty, heroClass, start, activate, deckOnly, setDeckOnly, deckOnlyRetainedIds, cardReferences: allReferences,
    gameDecks, gameMeta, gameLoading, gameRefreshing, gameError, refreshGameDecks,
    forwardGameDeck(deck) {
      const order = gameDecks.findIndex(item => item.deckId === deck.deckId);
      const target = gameDeckToImported(deck, order >= 0 ? order : undefined);
      return mutate('decks/save', { deck: target }, () => onNotice(`已将「${target.name}」保存到导入的套牌。`));
    },
    addCard(card) {
      if (!draft || busy) return;
      try {
        const next = addDeckCard(draft, card, heroClass);
        setDeckOnlyRetainedIds(current => [...new Set([...current, ...next.entries.map(item => item.id)])]);
        const entry = next.entries.find(item => item.id === card.dbfId);
        const selected = deckEntryVariants(entry, card).find(row => row.quality === (card.displayQuality || 'normal'));
        setDraft(next);
        if (selected?.missing) {
          const qualityName = { normal: '普通', golden: '金色', diamond: '钻石', signature: '异画' }[card.displayQuality] || '普通';
          onNotice(`${card.name}的${qualityName}品质收藏不足 ${selected.missing} 张，已在套牌中标出缺口。`);
        } else onNotice(`${card.name}已加入套牌。`);
      } catch (e) { onNotice(e.message); }
    },
    addSideboard(ownerId, card) {
      if (!draft || busy) return;
      try { setDraft(current => addSideboardCard(current, ownerId, card)); onNotice(`${card.name}已加入备选牌。`); }
      catch (e) { onNotice(e.message); }
    },
    removeSideboard(id, ownerId) { setDraft(current => removeSideboardCard(current, id, ownerId)); },
    removeCard(id, quality) {
      setDraft(d => removeDeckCard(d, id, quality, cards.find(c => c.dbfId === id)));
    },
    save() {
      const deck = { ...draft, code: encodeDeck(draft) };
      return mutate('decks/save', { deck }, data => {
        setDraft(data.decks.find(d => d.id === draft.id) || data.decks[0]); onNotice('套牌已保存到本机。');
      });
    },
    saveCode(deck, code) {
      return mutate('decks/save', { deck: { ...deck, code } }, () => {});
    },
    renameDeck(deck, name) {
      return mutate('decks/save', { deck: { ...deck, name } }, () => {
        setDraft(current => current?.id === deck.id ? { ...current, name } : current);
        onNotice('套牌名称已保存。');
      });
    },
    importDecks(values) {
      return mutate('decks/import', { decks: values.map(deck => ({ ...deck, code: encodeDeck(deck) })) }, data => {
        setDialog(null);
        onNotice(`已导入 ${values.length} 套套牌，原有套牌已保留。`);
      });
    },
    deleteDeck(deck) {
      return mutate('decks/delete', { id: deck.id }, () => {
        if (draft?.id === deck.id) setDraft(null); setDialog(null); onNotice('套牌已删除。');
      });
    },
  };
}

