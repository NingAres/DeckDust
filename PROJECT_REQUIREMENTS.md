# Deck Dust project requirements

## Product

Deck Dust is a Windows-first Hearthstone collection, deck and pack tracking utility. User data belongs in a per-user local data directory; migration and import must preserve a recoverable backup.

## Collection

- All whitespace-separated search terms must match. Keep case-insensitive substring search across name, description, card ID and DBF ID. Card names also accept ordered non-contiguous Chinese characters, continuous full or partial pinyin, initials and mixed Chinese/pinyin.

- A successful live HSReplay response is authoritative for current card ownership. Local snapshots and cloud backups are for offline access or recovery; a backup mismatch alone does not establish which collection is current.
- `POST /api/collection/sync` uses the saved HSReplay session. The backend requests the collection directly, ignoring system and environment proxies from the first request, without a proxy retry. Existing local snapshot fallback is reported as `syncFallback`, not a fresh remote sync.

- Collection ownership is keyed by DBF ID. The first four quantity slots represent normal, golden, diamond and signature cards; preserve additional imported slots.
- By default, missing-card checks combine the first four variants. When a quality is selected, compare only that quality.
- Distinguish thresholds for fewer than one copy, fewer than two copies and incomplete deck construction.
- From collection statistics, the missing-card search opens My Collection with incomplete construction (one legendary, two otherwise). Use the selected finish for summary metrics, series details, missing kinds, construction deficits and search. All finishes combine the first four slots; gold includes diamond and signature legendaries. For one finish show exclusive and shared kinds within the owned pool. Preserve statistics mode, expansion, quality, gold segments and sort in memory only. Searching from a series dialog selects that series and its display settings on return.
- For a specific expansion, this search opens a closable missing-card sidebar. Show total and per-rarity missing copies, then horizontal card rows with each deficit, across all filtered pages. Mode-only searches have no sidebar.
- Deficit rows reuse the deck editor row at normal brightness, with borders by finish only. Summary icons and group labels reflect the selected finish. Collection quantity plaques keep their original colors. Context menus open without a preselected action. Diamond prints are a subset of legendaries, independent of owning a base copy. Signature eligibility is per card across rarities. Filter unavailable prints before calculating progress, deficits, card previews or pagination.
- Right-clicking the My Collection paper background toggles a construction deficit search within current filters only for a specific expansion (disabled for all, standard and wild). Cancelling exits the incomplete-only filter and restores the previous series view with the chosen finish. The refund action opens or hides the full-refund sidebar in every scope, without adding cards or clearing selections.
- Dust estimates use ordinary card crafting prices and exclude core and free cards. Explain that the estimate does not imply every event card is craftable.
- Validate imports fully before writing. Back up first and replace data transactionally. Invalid or empty data must not overwrite a valid collection.
- All four collection-tool pages (collection, decks, collection statistics and achievement progress) show the shared most-recent collection sync time and sync/import button, using the same preferences, busy state and handlers.
- The collection footer adapts to the collection panel's available width, including either sidebar. Use a single aligned row when wide, two rows at intermediate widths and stacked control groups when narrow; keep all controls inside the footer without overlaps or sidebar-specific positioning rules.

## Achievement rewards

- The collection tools include an achievement-progress view: two columns of reward-card rows, continuous scrolling without pagination. Each row identifies the card, finish, quantity, expansion, achievement requirement and progress, with a jump into the relevant collection.
- Use a solid background consistent with the other collection tools. The full requested-quality card occupies the left side of each row; supporting information sits on the right. Keep methodology and catalogue-scope explanations in collapsed help, tooltips or technical documentation.
- Collection requirements count distinct original DBF IDs across the first four quality slots. Core reprints do not satisfy original-set requirements. The jump shows only the exact eligible card pool and its missing cards; completed requirements can open the full eligible pool.
- Collection reward rows show an estimated dust budget below the requirement only while the target-quality reward is not owned: one ordinary copy per missing kind, only enough kinds to reach the threshold, choosing the cheapest eligible kinds when alternatives exist. Place the dust icon beside the right-aligned number. Reuse the collection crafting prices; exclude Core/free cards, show zero for completed requirements and unknown for unavailable progress. Keep estimate limitations in the tooltip.
- Current collection is an estimate of historical collection achievements. Keep requirement progress, reward ownership and in-game claim status distinct. Missing imports or incomplete requirement data must display unknown progress.
- Collection exports contain no gameplay, Honor or class-win counters. Optional manual counters are stored on this device, can be cleared to unknown and are excluded from the SQLite cloud-backup scope. Shared gameplay/class counters update all related rewards.
- The reward catalogue records its verification date and sources and excludes Core golden-card rewards and removed historical reward paths. Card backs, hero skins, coins, card packs, purchases and rewards tracks are outside this target-card list.
- Keep All as the first category, but default to Collection Unlocks with ownership set to Unowned. Group rewards by expansion from newest to oldest, with a version label at each section's upper left and unowned target-quality cards first within the section. Pair two consecutive single-reward expansion sections side by side; do not pair singletons with multi-reward sections. Only version and owned/unowned filters are exposed; possession of one target-quality copy counts as owned. Unknown ownership is not treated as missing.
- Show translucent outline ownership stamps at each row's upper right: green Owned and gray Unowned, with unknown ownership shown separately. Keep quality after the card title, omit repeated expansion text inside rows, and optically align full card frames with the information using transparent-padding trimming only.
- Category, expansion and ownership changes reuse the app's interruptible fade/slide transition on the results, including empty states and clearing filters. Controls stay stationary; rapid consecutive changes resolve to the latest combined selection.

## Full-refund preview

- Precede each selected card name with its rarity symbol and finish indicator. Golden rows use the deck editor's golden border.

- In ordinary collection browsing, card context menus offer details and adding the displayed finish to a full-refund preview. Building-mode right-click behavior remains details-only.
- While the full-refund sidebar is open, collection cards can be dragged into it with a highlighted drop target. Add the displayed finish using current collection counts, reject duplicate/unowned/excluded versions with feedback, and keep the deck-building drag channel separate.
- The right sidebar retains unique DBF ID/finish selections and uses current owned quantities. Filter rows, totals and clearing by collection scope and exact finish across all pages; preserve hidden selections. Mark selected versions as pending preview; support removal, clearing, closing and reopening. The list is session-only and never writes collection data or performs disenchanting.
- Preview rows reuse the deck list's layered horizontal artwork: a clear right-hand image blends gradually into the left text area. Signature rows prefer the actual signature illustration and label ordinary fallback art.
- Show two simultaneous dust estimates: keep the playable quantity separately for every finish (one legendary, two other cards), or disenchant every owned copy of the selected finishes. Use full ordinary/golden crafting prices, with signature valued like golden; exclude Core/free and diamond. Explain refund-window eligibility and unverified special-card disenchantability in collapsed help; the catalogue has no reliable per-card disenchantability flag.

## Decks

- The decks page heading row shows the approved two-block form: Imported Decks and In-Game Decks sit side by side as clickable heading blocks separated by a faint vertical divider, each with its own English kicker, title, description and deck-count pill (not a tab-bar style), and the card list below shows only the active list. All folder, refresh, Import Deck and New Deck controls stay together at the far right in their original order and alignment; the two heading blocks share the remaining single-row space without wrapping or pushing controls downward. On narrow widths hide descriptions and counts while both headings and all controls stay on one row. Clicking either heading switches the list using the app's interruptible fade/slide transition while the headings stay stationary. Reuse the existing card, statistics, class-art and action patterns.
- In-Game Decks come only from the latest game session's `Decks.log`. Read it once when the app opens, then reread only when the user clicks the refresh button in the heading row while the In-Game list is active; do not poll. Clicking refresh on either decks list must show a visible, full-opacity spinning animation for at least 700ms even when the local request finishes instantly, and must fade the active deck list out then back in using the shared list transition. Use only the approved fixed heading copy for the description; do not display log update times or file paths.
- Parse the latest complete `Deck Contents Received:` list, update existing Deck IDs from later named single-deck events, ignore empty-name temporary arena decks, and deduplicate by Deck ID. Decode construction with the existing `decodeDeck` parser.
- In-Game deck cards expose only copy, export and forward actions. Forward saves the deck into Imported Decks using the stable local ID `game-{deckId}`, so forwarding again updates that local copy; the game log itself is never modified and game decks are not stored separately. Forwarded copies keep the top-to-bottom order of the game deck list at the front of Imported Decks, including copies forwarded before order metadata existed.
- Copying a deck code works in both desktop and browser previews: try synchronous selection copy, then the Clipboard API, then a loopback-only local service that writes the system clipboard when the browser profile denies clipboard access.
- Summarize entries by DBF ID and preserve per-quality counts in JSON exports. Deck codes do not encode quality.
- For deck progress, count one copy for legendary cards and two for other cards. Exclude hero skins, mercenaries and Classic duplicates from the denominator; reprints with different DBF IDs remain separate.
- New or imported decks use the collection view for adding cards. Assign owned variants using current collection counts and show missing quantities clearly.

## Images and data

- Keep shipped static assets under the root `assets/` directory and document their source and license.
- Treat third-party card image sources as optional. Handle missing images without corrupting collection data.
- Keep runtime caches and personal databases in the user's data directory, outside the source tree and distribution assets.

## Pack records and pity counters

- Pack analysis shows the latest visible cycle per expansion and pack type first, regardless of closure. Sort these latest cycles by last opening time descending, then all older cycles by the same rule. For splits within one second, the later opening wins. Keep all cycles available for details.

- Pending log packs first determine pack type from all five cards: all golden/signature cards select golden, while any ordinary-quality card selects ordinary. Within that type, select a single expansion first (mini-set cards use their parent set), then a unique common non-neutral class (intersect multi-class cards), then Standard if every card belongs to the current shared Standard set list, otherwise Wild. Known pack-name aliases are accepted. Missing metadata or a missing matching pack leaves the choice empty instead of choosing an unrelated pack or falling back to the other type. Contents are a heuristic; each pack remains manually editable. Signature-golden pack types require manual selection.
- Mixed pending batches retain per-pack selections and confirm in one transaction, grouping records by pack identity and preserving chronological legendary boundaries within each group. Invalid selections leave the entire batch pending.
- `POST /api/packs/confirm` accepts `{ ids, expansionIds }`, where `expansionIds` maps every selected pending event ID to an existing expansion ID, with no extra keys. The previous `{ ids, expansionId }` input remains supported; the per-event map takes precedence when provided. Both forms return the updated pack snapshot and keep the existing loopback API authentication/access model. Pending card metadata includes `cardClass` and `classes` for inference. Atomicity, legacy input compatibility and the per-event HTTP path are verified with isolated test data.
- The normal-pack legendary counter resets on ordinary, golden or signature legendary cards. Golden-legendary and signature counters retain their own quality-specific resets.
- Count actual log packs in chronological order, using numeric collection-version and pack indices when timestamps match. Random record IDs must not determine pack order.
- Confirmed log batches end a record at each pack containing a legendary of any quality. Five packs with a legendary in pack 3 become records of 3 and 2 packs. Hits in packs 2 and 4 become records of 2, 2 and 1 packs. Multiple legendaries within one pack produce one boundary.
- Existing modern batches may be reconstructed only when all linked real packs and quality totals agree. Back up the SQLite database before splitting and retain every event link, total, original record ID and edit history. Legacy aggregates and manually corrected totals require their existing provenance.
- The 2026-11-04 regression audit traced the omitted legendary variants, unsplit batches and ignored runtime icons to the earliest available source commit `abdf958`. The `5ff1836` EXE build also omitted mana and class assets from its clean checkout. Runtime asset completeness must be checked before and after frontend builds.

## Privacy

Do not commit collection exports, SQLite databases, account sessions, cloud credentials, local filesystem paths, or screenshots with user data.
