# Deck Dust Code Map

维护者：OpenCode（deepseek-v4.1-flash） · 2026-12-19

从问题进入： [启动与版本](#启动与版本) · [同步与数据](#同步与数据) · [收藏](#收藏) · [统计与成就](#统计与成就) · [套牌](#套牌) · [开包](#开包) · [样式与资源](#样式与资源) · [回归测试](#回归测试)

路径相对仓库根；各功能表中的短文件名相对该节链接目录。按符号搜索可避开行号漂移。行为以 [需求](../PROJECT_REQUIREMENTS.md) 为准，交付先读 [项目约定](../AGENTS.md) 与 [开发说明](../DEVELOPMENT.md)。

## 启动与版本

| 场景 | 顺序与职责 |
|---|---|
| Windows 桌面 | [desktop_app.py](../desktop_app.py) 的 `main`、`_run_application` 管单实例、`serve`、WebView2 和退出。`DesktopApi` 提供文件选择。`--hsreplay-login` 单独进入登录子进程。 |
| 本地服务 | [local_server.py](../local_server.py) 的 `create_server` 组装存储、图片缓存、认证、监控和备份；`AppHandler.do_GET/do_POST` 是路由总表；`LocalServer.server_close` 关闭监控并处理待备份任务。 |
| 开发与预览 | [package.json](../package.json) 的 `dev` 启动 Vite，[vite.config.js](../vite.config.js) 把 `/api` 转给 18765（桌面服务）。`dev:server` 通过 [collection_proxy.py](../collection_proxy.py) 在 8766 提供编译后页面及 API；它不是 Vite 默认代理目标。 |
| 页面 | [index.html](../index.html) → [main.jsx](../src/main.jsx) → [App.jsx](../src/App.jsx)。`App` 从 URL hash 选择初始视图，维护收藏快照、筛选、组牌和弹窗；[useViewTransition.js](../src/useViewTransition.js) 管页面过渡。成就页懒加载。 |
| 版本与发布 | `package.json` 的 `version` → `SyncDialog.jsx` 设置标题、Vite 写入 `deck-dust-version` → 桌面 `_frontend_url`。入口脚本保持单一 URL，避免重复 React 实例。[DeckDust.spec](../DeckDust.spec) 收集 `web-dist/`、最新卡库和 Python 依赖；依赖清单见 [desktop-requirements.txt](../desktop-requirements.txt)。 |

## 同步与数据

**从按钮追到网络**：`App.jsx` 的启动同步或 `syncDefault` → [collection/api.js](../src/collection/api.js) 的 `request` → `POST /api/collection/sync` → [HSReplayAuth.sync](../hsreplay_auth.py) → [CollectionStore.sync_hsreplay → read_remote_collection](../collection_service.py)。后端用 `ProxyHandler({})` 从首次请求就直连，超时参数 30 秒，读取上限 20 MB 加一个检测字节。登录窗口与卡图下载是独立路径。

| 排查点 | 文件、符号和边界 |
|---|---|
| 登录、断开、过期 | [SyncDialog.jsx](../src/collection/SyncDialog.jsx) 和 [syncPreferences.js](../src/collection/syncPreferences.js) 管设置与偏好；`GET /api/hsreplay/status`、`POST /api/hsreplay/{login,disconnect}` → `HSReplayAuth`。 [hsreplay_login.py](../hsreplay_login.py) 的 `run_login` 观察官方页面；`hsreplay_auth.py` 的 `collection_identity`、`SessionVault` 管账号识别和会话。 |
| 同步成功与离线回退 | 成功保存 HSReplay 快照并调用 `replace`。会话过期或同步异常时，`_use_collection_snapshot` 可能以原保存时间重新载入本地快照；前端 `syncResultMessage` 通过 `syncFallback` 区分结果。 |
| 收藏与卡库 | `GET /api/{catalog,cards/lookup,collection,collection/export}`；`POST /api/collection/{import,reload,restore}`。`collection_service.py` 的 `normalize_collection` 校验品质槽，`CollectionStore` 管 `collection.sqlite3`、替换、备份和恢复。卡库文件 `hearthstone_cards_latest.json`、`hearthstone_cards_cache.json` 与个人持有量分开。 |
| 本地路径 | [data_directory.py](../data_directory.py) 的 `prepare_data_directory` 处理 `DECK_DUST_DATA_DIR` 和 Windows 重定向；`collection_record_directory` 管收藏快照，[deck_export_directory.py](../deck_export_directory.py) 管套牌导出，[persistent_files.py](../persistent_files.py) 迁移旧文件并处理重名。 |
| 云备份 | [cloud_backup.py](../cloud_backup.py) 的 `CloudBackup.schedule` 接收服务启动、保存及监控事件，`sync_now` 上传三库快照，`close` 处理待同步项。`GET /api/cloud-backup/status` 看调度状态；`--verify` 只验证云端摘要和完整性，比对本地还需 `snapshot_databases` 生成一致快照。见 [备份规则](../CLOUD_BACKUP.md)、[运维](../CLOUD_OPERATIONS.md)。 |

## 收藏

- 关联卡牌：[更新脚本](../scripts/update_related_cards.py) 合并 Firestone 关系与本地中文卡名，生成 [离线索引](../src/collection/related-cards.json)。`CardDetails` 按 DBF ID 选择 [RelatedCardArt](../src/collection/RelatedCardArt.jsx) 的弹窗内常驻横排或普通单卡；主图下方的缩略图可横滚。两者共用 [PackCardArt.jsx](../src/packs/PackCardArt.jsx) 的 `Lightbox`，多图可滚轮、方向键或点击切换，右侧缩略图跟随选中项，Esc 退出。`main.jsx` 载入 [关联样式](../src/collection/related-cards.css)，基础大图样式在 [packs-refinements.css](../src/packs/packs-refinements.css)。[关系测试](../tests/related-cards.test.js) 覆盖奇闻、共享衍生牌、重印与 ID 完整性。

[src/collection/](../src/collection) · `App` 并行读取卡库、持有量和特殊套牌引用卡，再由 [model.js](../src/collection/model.js) 的 `attachCollection` 关联 DBF ID。

| 修改目标 | 文件与关键符号 |
|---|---|
| 范围、品质、缺卡 | `model.js`：`loadFilters`、`scopeCards`、`expandQualityCards`、`filterAndSort`、`requiredCopies`、`progress`；`Filters.jsx`、`MoreFilters.jsx`、`ProgressDialog.jsx` 展示条件和结果。 |
| 收藏搜索 | `Filters.jsx` → `model.js` 的 `scopeCards` → `searchTerm`，先查 `attachCollection` 生成的文本，再用 `pinyin-pro` 匹配卡名；回归见 `tests/collection-model.test.js`。 |
| 版本选择 | `set-order.js` 定义 `STANDARD_SET_IDS`、发行顺序；`set-options.js` 管分组、图标及选择；共用 [SetPicker.jsx](../src/components/SetPicker.jsx) 的 `resetIcon`：收藏 `space`，统计与成就 `none`。 |
| 收藏背景右键 | `App.jsx` 的 `openBackgroundMenu` → `packs/RecordContextMenu.jsx`，具体系列保留当前筛选 → `showMissingCollection` 打开构筑缺卡，`cancelMissing` 退出；`toggleRefundPanel` 切换全额预分解侧栏。`filteredCards` 和品质传入 `refundPreview`，仅清空命中项（`tests/refund.test.js`）。 |
| 可用品质 | [update-card-finishes.py](../scripts/update-card-finishes.py) 从 CardDefs 生成 [card-finishes.js](../src/collection/card-finishes.js) 的 DBF ID 集合 → `model.js` 的 `supportsQuality` → `scopeCards`、`expandQualityCards`、`CardDetails.jsx`；见 `tests/collection-model.test.js` 与 [赛季指南](season-update.md)。 |
| 共用横条 | `DeckEditor.jsx`、`MissingPanel.jsx` → [DeckCardRow.jsx](../src/decks/DeckCardRow.jsx) → `DeckStripArt.jsx`。预分解、对比和备选也传入品质 → `collection/api.js` 的 `loadStripArt` → `decks/artwork.js` 裁取异画；回归见 `tests/art-queue.test.js`。缺卡栏用正常亮度与 `PackSymbol`，套牌缺卡仍用 `decks.css` 的 `.deck-missing`。 |
| 收藏侧栏过渡 | `App.jsx` 背景菜单、首次加卡、顶部重开和关闭侧栏、`RefundPanel.jsx` 清空清单或移除最后一行 → [panelMotion.js](../src/collection/panelMotion.js) 的 `transitionPanel` → [motion.css](../src/motion.css) 的收藏区宽度与侧栏双向过渡。 |
| 卡图、详情、翻页 | `CollectionGrid.jsx` → `CardArt.jsx`、`CardDetails.jsx`；`api.js` 的 `loadArt/prefetchArt` 排队 → `/api/art/…` → `local_server.py` 的 `CardArtCache`。`usePageTurn.js`、`pageTurnLogic.js`、`page-turn.css` 处理翻页及滚轮归属。 |
| 卡图回退 | `CardArtCache.get` 普通卡面备用源（`test_art_cache.py`）；`CardArt.jsx` 缺完整卡面时展示插画，`DeckStripArt.jsx` 缺横图时由 `artwork.js` 的 `prepareDeckArtwork({…})` 按 `cardFace` 裁图。详见 [横图处理](deck-strip-art.md)。 |
| 品质联动 | `collection-stats/model.js` 的 `qualityMetrics` → 首页和系列详情共用的 `CollectionBreakdown.jsx`；`missingFilters` → `collection/model.js` 的 `countQuality` 统一查缺与进度的金卡口径。回归见 `tests/collection-stats.test.js`。 |
| 全额预分解 | `CollectionGrid.jsx` 右键或拖入 → `App` 会话清单 → [refund.js](../src/collection/refund.js) 的 `refundDropCard`、`refundPreview` → `RefundPanel.jsx`、`refund.css`。按 DBF ID + 品质去重，复用 `DeckStripArt`，不写收藏库。`removeRow` 在移除前记录行位置，布局更新后播放补位动画。 |
| 统计查缺 | `App.jsx` 的 `statsPreferences` 在内存中保存统计选择。`CollectionStats.jsx` 或 `CollectionSetDialog.jsx` → 统计模型 `missingFilters` → `showMissingCollection`。指定系列时，[MissingPanel.jsx](../src/collection/MissingPanel.jsx) 和 [missing.css](../src/collection/missing.css) 复用预分解侧栏、横版卡图；`collection/model.js` 的 `missingCopies`、`missingGroups` 按全页筛选结果计算构筑差额。回归见 `tests/collection-stats.test.js`。 |

## 统计与成就

- [src/collection-stats/](../src/collection-stats)：`CollectionStats.jsx` 选择范围；`model.js` 的 `buildCollectionSets`、`setsForMode`、`raritySegments` 算汇总和分段。`CollectionBreakdown.jsx` 展示稀有度，`CollectionColumnBar.jsx` 绘柱，`CollectionSetDialog.jsx` 显示详情，`Changing.jsx` 处理数值切换；样式 `collection-stats.css`。
- [src/achievements/](../src/achievements)：`catalog.json` 是奖励目录；`model.js` 的 `requiredCards`、`achievementProgress`、`collectionDustBudget` 计算范围、进度及预算；`groupAchievementRewards`、`layoutExpansionGroups` 排列版本。`Achievements.jsx` 的 `RewardRow`、`RecordDialog` 与 `achievements.css` 管展示和手动记录，`App` 接收收藏跳转。`readCounters/saveCounter` 的本机计数不进三库备份。

## 套牌

[src/decks/](../src/decks) · `App` → [useDecks.js](../src/decks/useDecks.js) → `GET /api/decks`、`POST /api/decks/{save,import,delete,game-order}` → [deck_service.py](../deck_service.py) 的 `DeckStore` → `decks.sqlite3`（`deck_game_order` 表保存转发顺序）。游戏内套牌由 `useDecks.js` 启动时请求一次 `GET /api/game-decks`，手动刷新再读 → [game_decks.py](../game_decks.py) 的 `GameDeckLog` 只读最新 `Hearthstone_*` 会话的 `Decks.log`，经 [gameDecks.js](../src/decks/gameDecks.js) 的 `normalizeGameDecks` 解码；`gameDeckToImported` 带 `gameOrder` 以稳定 ID 转发保存到本地套牌，`gameDeckOrderUpdates` 校正旧副本顺序。

| 修改目标 | 文件与关键符号 |
|---|---|
| 列表、导入、复制 | `Decks.jsx` 在标题行用 `deck-view-switch` 与 `deck-view-option` 两个可点击标题区切换“导入的套牌”和“游戏内套牌”，各自展示英文眉题、标题、说明和数量，右侧 `deck-library-actions` 保持文件夹、刷新、导入套牌、新建套牌；`deck-tab-panel` 只展示当前列表并复用 `DeckCard`。标题切换经 `useComparisonMotion.js` 的可中断淡出／上移动画；刷新时 `refreshActive` 调用 `replayRefresh`（`useComparisonMotion` 的 `replay`）经 `deck-refresh-surface` 复用同一淡出／淡入过渡，图标用 `is-refreshing` 高亮旋转并至少持续 700ms。游戏内卡片仅保留复制、导出、转发操作。复制经 `clipboard.js` 的 `writeClipboardText` 依次尝试选区复制、Clipboard API 与 `POST /api/clipboard` → [clipboard_service.py](../clipboard_service.py) 的 `write_clipboard_text` 写入本机系统剪贴板。`DeckDialogs.jsx`；[model.js](../src/decks/model.js) 的 `parseDeckFile`、`decodeDeck`、`encodeDeck`、`deckClipboardText`。代码不携带品质，JSON 保留分品质数量。 |
| 游戏日志解析 | `game_decks.py` 的 `parse_decks_log` 取最新完整 `Deck Contents Received:` 列表，按 `Deck ID` 去重，后续带名称的单套牌事件更新已有编号，忽略空名称临时套牌；`GameDeckLog.read` 返回 `found/status/message/source/modifiedAt/decks/skipped`。不轮询、不持久化日志套牌。转发顺序由 `deck_game_order` 表保存，旧副本通过 `POST /api/decks/game-order` 校正；回归见 `test_deck_service.py`、`tests/game-decks.test.js`、`test_clipboard_service.py`、`tests/clipboard.test.js`。 |
| 组牌、备选牌 | `DeckEditor.jsx`、`DeckSideboardPopover.jsx` 复用收藏网格；`model.js` 的 `DECK_RULES`、`allocateDeckVariants`、`addDeckCard`、`addSideboardCard`、`deckStats` 管限制、分配与缺卡。 |
| 插画、导出 | `DeckClassArt.jsx`、`DeckStripArt.jsx` → `artwork.js` 裁切；`artPreferences.js` 保存模式。`deckPngExport.js` 的 `exportDeckPng` 绘图；`collection/api.js` 的 `saveDeckExport` 与服务端 `/api/deck-exports` 处理落盘。样式 `decks.css`。 |
| 对比 | `CompareTools.jsx` 切换 `Compare.jsx` 和 `packs/PackCompare.jsx`；`useComparisonMotion.js`（含列表刷新 `replay`）也供成就页与套牌刷新使用。样式 `compare-tools.css`、`compare.css`。 |

## 开包

[src/packs/](../src/packs) · [pack_monitor.py](../pack_monitor.py) 的 `PackMonitor.scan_once` 读取日志 → [pack_service.py](../pack_service.py) 的 `PackStore` 管 `packs.sqlite3` → [usePacks.js](../src/packs/usePacks.js) 每两秒轮询 `/api/packs/status`，版本变化再取 `/api/packs` → `Packs.jsx`。

| 修改目标 | 文件与关键符号 |
|---|---|
| 监控、归属、确认 | `LogSettings.jsx` 对应 `packs/detect`、`settings` 和监控配置。`PendingPacks.jsx` → [infer-expansion.js](../src/packs/infer-expansion.js) 先判品质、再判扩展/职业/模式 → `POST /api/packs/confirm` → `PackStore.confirm` 逐包映射、事务保存。`_event_groups` 分段，`_split_confirmed_batches` 修复可重建旧批次。 |
| 卡包管理 | `ExpansionManager.jsx`、`PackExpansionOptions.jsx` 管类型与选择；`expansion-order.js` 排序，`pack-assets.js` 映射插画，`PackArt.jsx`、`PackSymbol.jsx` 渲染。卡包 ID 与收藏版本 ID 分开。 |
| 记录与检索 | `Packs.jsx` 的 `RecordForm` → `packs/record/save` 或 `delete`；`HistoryTable.jsx`、`RecentPacks.jsx`、`RecordedDatePicker.jsx`、`record-search.js` 管列表、日期和搜索。`RecordContextMenu.jsx` 也用于收藏、套牌。 |
| 预览与详情 | `recorded-cards.js` 整理卡牌；`SelectedRecord.jsx`、`RecordCardDetails.jsx`、`QualityCardPreview.jsx`、`PackCardArt.jsx` 展示所选记录及大图；`pack-motion.js` 管过渡参数。 |
| 开包分析排序 | `PackAnalysis.jsx` 筛选日期后调用 `demo.js` 的 `orderAnalysisCycles`。每个扩展包和类型的最新区间在前，历史区间在后，两组各按最后开包时间倒序。回归见 `tests/packs-model.test.js`。 |
| 保底、图表、比较 | [demo.js](../src/packs/demo.js) 含正式使用的 `summarize`、`groupCycles`、`overviewRows`、`pityPreview`，改保底还要查后端 `event_order`、`legendary` 和 `PackStore.read`。`PackPityPreview.jsx`、`PackAnalysis.jsx`、`PackOverview.jsx`、`PackCharts.jsx` 展示；`PackCompare.jsx` 用 `pack-comparison-ranking.js` 排名。 |
| 样式 | `packs.css` 基础、`packs-refinements.css` 细化覆盖、`pack-charts.css` 图表。 |

## 样式与资源

- [src/main.jsx](../src/main.jsx) 的全局样式导入顺序：`prototype.css` → `collection.css` → `collection-footer.css` → `collection/page-turn.css` → `ui-skin.css` → `motion.css` → `components/set-picker.css` → `collection/related-cards.css`。`ui-skin.css` 统一隐藏页面和弹窗滚动条，保留原生滚动。侧栏挤压先查页脚容器宽度。
- [src/components/](../src/components)：`Icon.jsx`、`ClassEmblem.jsx` 图标；`Modal.jsx` 弹窗；`WheelSelect.jsx` 滚轮选项；`UnavailableState.jsx` 异常态；`SetPicker.jsx` 版本菜单。
- [assets/](../assets) 是交付素材源。[scripts/runtime-assets.js](../scripts/runtime-assets.js) 在 Vite 构建前后检查资源，`web-dist/` 是生成目录。新增扩展包按 [赛季更新指南](season-update.md) 同查卡池、插画、成就和保底。

## 回归测试

`python -B -m unittest discover` 运行根目录 Python 测试；`npm test` 运行 [tests/](../tests) 下的 Node 测试。下表两列分别省略 `test_… .py` 和 `… .test.js` 的固定部分。`npm run build` 检查生产入口与资源；桌面实测另用隔离数据目录。

| 变动 | Python | Node |
|---|---|---|
| 登录、收藏、筛选 | `hsreplay_auth`、`collection_service` | `collection-model`、`set-options`、`page-turn`、`refund` |
| 统计与成就 | — | `collection-stats`、`achievements-model` |
| 套牌、卡图 | `deck_service`、`game_decks`、`clipboard_service`、`art_cache`、`local_server_art` | `deck-model`、`game-decks`、`clipboard`、`deck-artwork`、`art-queue` |
| 监控、开包、保底 | `pack_service` | `pack-inference`、`pack-pity-regression`、`packs-model`、`pack-record-search`、`pack-comparison-ranking` |
| 存储、构建 | `data_directory`、`desktop_frontend` | `build-entry`、`runtime-assets` |
