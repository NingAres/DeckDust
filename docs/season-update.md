# Deck Dust 赛季与扩展包更新指南

供接手炉石版本更新的 Agent 使用。按 2026-12-12 的 [代码基线 1302405](https://github.com/NingAres/DeckDust/tree/1302405b2a1be27812729ab540beaa14b0ae33bd) 核对。执行时先看当前分支与最新公告。下文的黑暗帝国、死亡骑士仅作查代码的例子。

**新主扩展的最短路径**　确认上线时间与卡池 → 更新简体中文全卡库 → 登记版本名称、顺序和标准范围 → 补系列徽记与各类包图 → 核实本机可选卡包 → 检查成就和构筑规则 → 用隔离数据验证并交付。只做排位月度换季时，先看下表。

## 1. 先判定本次发生了什么

更新卡库后同时更新钻石与异画索引：从 [HearthSim/hsdata](https://github.com/HearthSim/hsdata/blob/22e9205de8998008bb479cf92e62b2c6d393b333/CardDefs.xml) 取对应游戏版本的 `CardDefs.xml`（本次基线 37.2.2.260263），在项目根运行 `python scripts/update-card-finishes.py <CardDefs.xml路径>`。只提交生成的 DBF ID 索引，不分发 XML。按 `HAS_DIAMOND_QUALITY`、`HAS_SIGNATURE_QUALITY` 与本地可收藏卡交集核对，检查新增及消失的版本；钻石另限传说，异画不限稀有度，均不要求先持有普通卡。运行 `node --test tests/collection-model.test.js`。

同一个补丁可能同时命中多行。逐行记下适用项及依据，未公布的职业、卡包、奖励和保底数值留待核实。

| 变化 | 本次处理 | 需要保留的内容 |
| --- | --- | --- |
| 只重置月度天梯 | 确认没有卡池、奖励卡、卡包或规则变化即可结束。当前没有按赛季重置的排位表 | 收藏、套牌、成就计数、开包历史和保底全部延续 |
| 新主扩展 | 执行第 2–5 节和第 7 节。若有新职业，加做第 6 节 | 保留仍在标准的旧系列。新扩展上线不一定伴随退环境 |
| 迷你系列、补发卡、活动 | 比对新卡实际 `set`、获取方式及所属卡包。沿用主系列 ID 时刷新卡库、卡数及成就条件，验证主包推断 | 不按营销名拆出虚构卡包。若确有独立 ID，登记该系列，另核实开包归属 |
| 年度轮换、核心更替 | 按官方清单逐项增删标准成员，重查核心重印、退环境前保存的筛选和套牌。新年度包另查实物与图 | 保留旧系列的中文名、发行顺序、图、历史和原版 DBF ID |
| 平衡补丁、返尘或新机制 | 比对卡牌文本、费用、稀有度、卡牌类型、特殊构筑、卡图与返尘公告。仅改动受影响部分 | 保留原持有量。全额预分解只做预览，无法自动证明可分解或处于返尘期 |
| 只新增销售包、职业包或包型 | 先确认能否按现有五张一包的规则记录，再做第 4、5、7 节 | 商店礼包、预购组合不直接当成可开出的独立系列 |

### 开工记录

1. 阅读根目录 [AGENTS.md](../AGENTS.md)、[DEVELOPMENT.md](../DEVELOPMENT.md)、[PROJECT_REQUIREMENTS.md](../PROJECT_REQUIREMENTS.md) 和 [云备份约定](../CLOUD_BACKUP.md)。用 `git status -sb`、`git fetch origin`、`git log --left-right --oneline HEAD...origin/main` 区分远端更新、本地提交和未提交工作。
2. 更新前后按 [云端操作说明](../CLOUD_OPERATIONS.md) 核对正式环境。运行中只读 `GET /api/cloud-backup/status`，桌面默认端口 18765。未运行时按配置用 `python cloud_backup.py --verify`，它验证远端快照完整性，不能单独证明本地最新写入已上传。未启用、待同步、失败或无法确认时如实记录，保留本地数据，不借更新执行同步、恢复或清库。
3. 查 [国服公告](https://hs.blizzard.cn/news/)、[官方补丁说明](https://hearthstone.blizzard.com/en-us/news/patchnotes)、[官方卡牌库](https://hearthstone.blizzard.com/en-us/cards) 与游戏内商店、成就。中文名以国服和 zhCN 数据为准。分别记录预下载、正式解锁、轮换生效时间和时区。预览卡已入库时，提前替换全量文件可能让未上线卡进入收藏分母。

每次可复制这份记录到任务说明，附上具体公告链接和核对日期。

```text
游戏补丁 / 地区 / 生效时间 / 公告：
卡库构建号 / 来源 / SHA-256 / 新增、移除、变化的卡牌：
系列 set / 简中全名、简称、旧名 / 发行位置 / 标准新增、退出 / 迷你系列归属：
各可开包名称 / 类型 / boosterId / 包图 / 本机已有或缺少的组合：
新职业 key / 中文名 / 徽章文件名 / 基础英雄 dbfId 和 id：
新增或移除的成就奖励 / 特殊构筑规则 / 未验证项：
```

## 2. 更新卡库，先确认卡能被应用读到

1. 从 [HearthstoneJSON 构建目录](https://api.hearthstonejson.com/v1/) 选与补丁匹配的构建，取 `/v1/{build}/zhCN/cards.json`。可用 [最新简中全量文件](https://api.hearthstonejson.com/v1/latest/zhCN/cards.json) 查新。先下载到项目内忽略的临时目录，核实构建、JSON 数组、简中卡名和样本后再替换根目录 `hearthstone_cards_latest.json`。保留 `hearthstone_cards_cache.json` 作为缺文件回退。只下载可收藏子集会丢失英雄和套牌附带牌。
2. 比较新旧文件的 `id`（字符串卡图标识）、`dbfId`（数值持有及套牌标识）、`set`、`collectible`、`type`、`rarity`、`cardClass`、`classes`、费用、文本和种族。列出新增、移除和换系列的 ID，核实异常减少、重复、缺中文名、缺稀有度。多职业卡可能只有 `classes`。遇到新类型还要检查 `collection_service.py` 的字段白名单、`PLAYABLE_TYPES`、`EXCLUDED_SETS` 和前端 `TYPES`、`RARITIES`、详情及筛选。
3. 以 `CollectionStore.catalog` 过滤后的可玩卡为收藏口径。以下只读检查可在替换前后各跑一次，打印各系列数量并核对两个 ID 的唯一性。对照官方实际可收藏清单解释差异，不把公告宣传总量硬编码为分母。

```powershell
@'
from collections import Counter
from pathlib import Path
from types import SimpleNamespace
from collection_service import CollectionStore

cards = CollectionStore.catalog.func(SimpleNamespace(root=Path.cwd()))
assert cards
for key in ("id", "dbfId"):
    values = [card[key] for card in cards]
    assert all(values) and len(set(values)) == len(values), key
print(len(cards), Counter(c["set"] for c in cards))
print(sorted({k for c in cards for k in (c.get("classes") or [c.get("cardClass")]) if k}))
'@ | python -X utf8 -
```

4. 重启**隔离后端**并重新加载页面。卡库与 `card_reference_map` 有进程缓存，`PackStore` 也在启动时建立索引。查 `GET /api/catalog` 是否有新卡，再用 `GET /api/cards/lookup?ids=78065` 一类请求查非收藏英雄或附带牌。HSReplay 同步只更新持有量。网页构建也不会替换已安装 EXE 内的 JSON，打包清单见 `DeckDust.spec`。

## 3. 版本选择、轮换和收藏

| 入口 | 修改或核对方式 |
| --- | --- |
| `src/collection/model.js` | 在 `SET_NAMES` 加真实 `set` → 简中全名。保留旧 ID。例为 `BE` → 黑暗帝国的统治。不要用卡牌 ID 前缀猜系列 |
| `src/collection/set-order.js` | 将新系列按发行时间倒序放入 `SET_RELEASE_ORDER`，保留常驻系列位置。按实际生效名单更新 `STANDARD_SET_IDS`。退环境只移出标准集合。当前 `@wild` 包含标准与已登记旧系列，排除 `EVENT`。若官方例外细化到单卡，系列集合无法表达，需要单独处理并测试 |
| `src/collection/set-options.js`、`src/components/SetPicker.jsx` | 共用 `setOptions`、`setGroup`、`collectionSelection`、`SetIcon`。超长名称按需补 `shortNames`，保留完整标题。标准、狂野、其他各一组，组内沿用发行顺序。标准系列只列一次。每个新 ID 同步补第 5 节 SVG |
| `src/App.jsx`、`src/collection/Filters.jsx`、`MoreFilters.jsx` | 收藏版本来自实际 `catalog` 去重排序。检查所有扩展包、标准、狂野、具体系列双向切换，清除互斥筛选并回第一页。模拟旧 `loadFilters` 保存了“标准 + 本次退环境系列”后重启，若空交集仍在，修正恢复逻辑并补测，保留其他偏好 |
| `src/collection/ProgressDialog.jsx`、`CardDetails.jsx` | 检查分系列进度、详情包图、完整卡面和所属系列。点击进度进入该系列缺卡，搜索中文名、卡牌 ID 和 DBF ID。构筑模式也要检查版本菜单 |
| `src/collection-stats/model.js`、`CollectionStats.jsx`、`CollectionSetDialog.jsx` | 验证全部、标准、狂野的分母、稀有度、品质、排序、明细和查缺跳转。统计按 DBF ID 计种，构筑进度按所需张数。新版本增加分母时，旧卡持有量应不变 |
| `src/achievements/Achievements.jsx` | 版本筛选跟随奖励分类。按下方规则核实目录、顺序和收藏跳转 |

**持有与粉尘。** 保留导入的额外数量槽。默认合计普通、金色、钻石、异画前四槽，指定品质只看对应槽。查缺分别试少于一张、少于两张、构筑未齐。构筑通常传说一张、其余两张，核心和免费卡不计合成粉尘。核心重印与原版分开。检验 `src/collection/refund.js` 和 `RefundPanel.jsx` 的预览排除项、两套估算和拖入行为，不写回收藏。

**成就版本只来自当前分类的奖励目录。** 在 `src/achievements/catalog.json` 对照游戏成就、补丁说明和 [奖励资料](https://hearthstone.wiki.gg/wiki/Reward) 逐项更新 `checkedAt`、`through`、`sources` 和条目来源。核实 `cardId`、`set`、分类、目标品质、数量、阶段、`target`、`criterion` 与 `counterKey`。按系列和稀有度计数的池会随迷你系列扩大，固定名单用 `criterion.ids` 指明原版字符串 ID。保留有效旧键和共享职业计数，排除已移除途径、核心金卡、购买及奖励路线。无适用奖励时不造占位条目。

在 `src/achievements/model.js` 和 `Achievements.jsx` 验证新旧分段、未拥有优先、精确卡池跳转、缺几种只算几张最便宜普通卡。缺数据时显示未知。目标品质持有、完成条件与已领取分别判断，手动计数只在本机保存。

## 4. 卡包管理、日志和保底

### 4.1 先分清三个标识

| 黑暗帝国示例 | 用途 | 来源 |
| --- | --- | --- |
| `BE` | 卡牌所属系列、发行顺序、轮换、选择器徽记 | HearthstoneJSON 的 `set` |
| 普通 `1057`、金色 `1058` | 下载和选择卡包 PNG | Firestone 的 `boosterId` |
| 同名普通、金色各一个 `expansionId` | 待确认选择、记录归属、保底周期 | 本机 `packs.sqlite3` 的 `expansions.id`，由后端生成或从旧库导入 |

**收藏能选新系列，开包却找不到时，先查 `GET /api/packs` 的 `expansions`。** 当前空库不会从卡库、`PACK_ASSETS` 或 `src/packs/demo.js` 的 `PACK_SETS` 自动建包。具体操作按交付范围区分。

1. **发布代码支持**　编辑 `src/packs/pack-assets.js` 的 `PACK_ASSETS`，键用正式中文名。参照 `'黑暗帝国的统治': { set: 'BE', normal: 1057, gold: 1058 }`，仅填核实的包型。补已存在的别名映射，沿用同一套图片。检查 `expansion-order.js`、`PackArt.jsx` 和 `infer-expansion.js`。推断会处理“包”等后缀，包图按名称直接查表，要分别验证。年度、职业、标准、狂野包不强绑某个主扩展。
2. **本机实际建包**　先在隔离库走通。只有任务包含维护正式目录时才对正式数据操作。打开「开包记录 → 扩展包管理 → ＋ 新增扩展包」，输入统一名称，选普通卡包，点「添加扩展包」。再次点「＋ 新增扩展包」，按实际发行情况分别选金色、异画金色。重开列表核对同名每种仅一条、ID 不同。已有别名先核对，避免一个实物拆成两份保底。不要把旧普通包编辑为金包或把旧系列改名成新系列。
3. **要求所有用户升级后自动可选时**　需要额外实现初始化和旧库补齐。沿 `ExpansionManager.jsx` → `Packs.jsx` → `POST /api/packs/expansion/save` → `PackStore.save_expansion` 核对现有校验。新增用 `{ "name": "系列全名", "defaultType": "normal" }`，编辑才带已有 `id`。自动补齐要先备份，在事务内核对已有名称、别名与类型，仅补明确缺项。处理空库、旧库、先导入后升级、先初始化再导入、重复启动和用户改名冲突。无法确定归属时保留原项并报告。不要扩大 `_repair_legacy_pack_types` 里针对威兹班和暴风城的特定修复。

沿 `Packs.jsx` 的筛选与 `PendingPacks.jsx` 的实际导入找到卡包选项组件（卡包网格用 `PackExpansionOptions.jsx`，共用菜单实现用 `pack-options.js`）。确认同名不同类型可分别选中，待确认按独立 ID 保存。新增或编辑记录时先选去重后的名称再选类型。验证历史、最近开包、详情、保底预览、统计、分析和 `PackCompare.jsx`。对比数据来自 `statsRecords`，新建空包要有测试记录后才会出现在统计对比中。

### 4.2 用五张卡验证预选与入库

沿 `pack_monitor.py` 的 `Net.log` 解析 → `pack_service.py` 的 `card_entry` → `src/packs/infer-expansion.js` → 待确认页 → `PackStore.confirm` 检查。用合成事件或脱敏样本验证，日志里的 collection version 用于排序，与发行版本无关。

- 五张全为金色或异画时只找 `gold`，含普通时只找 `normal`。异画金色包 `variant_gold` 手选。卡牌品质 `golden` 和卡包类型 `gold` 分开。
- 同一已知扩展优先，核心、怀旧不走同扩展分支。不同扩展先取五张非中立职业集合的交集，唯一共同职业才找职业包。否则全部属于当前标准就找标准包，其余已知系列找狂野包。卡数不足、系列未知或对应包型不存在时留空，允许逐包修正。
- 迷你系列沿用主 `set` 时自然归主包。若上游给独立 `set` 但仍从主包开出，显式维护推断用父系列映射，覆盖主卡混迷你卡的样例，保留收藏原系列。跨轮换遗留待确认包按当前卡池推断，逐包复核，已确认历史不重算归属。
- 混合批次通过 `POST /api/packs/confirm` 提交 `{ ids, expansionIds }`，每个所选事件恰有一个现存包 ID，错误整批仍待确认。测手选在后台刷新后保留、重启无重复、不同包分组入库。同秒按版本和包序号数值排列。五包第 2、4 包出传说应分成 2、2、1，同包多传说只断一次。
- 复核 `src/packs/demo.js` 中实际使用的 `PACK_TYPES`、`QUALITY_FIELDS`、`PREVIEW_PITY_RULES` 与 `pityPreview`。普通包出普通、金色或异画传说均重置通用传说计数，金色传说和异画各自计。切换版本不清零旧保底。新系列沿用已核实的同类型规则，不按猜测改阈值。

**遇到非五张包、新品质或特殊保底**，另核对 `pack_monitor.py` 分组与游标、`pack_service.py` 的 `TYPES`、`QUALITY_MAP`、`validate_record`、`event_counts`、确认和拆批，以及前端录入校验、品质图标、搜索、概率分母、尘值、图表和保底。先用真实规则构造测试，尚不支持的包明确标出，不能硬套五张包或改写旧记录。

## 5. 插图从哪取，放在哪里

先查根目录 `assets/` 和对应 README。随应用交付的图只维护一份，前端用 `/assets/...`。逐项记录来源 URL、资源编号、获取日期、处理方式和许可，遵守 [第三方声明](../THIRD_PARTY_NOTICES.md)。核实下载内容能解码、主体和包型正确，排除返回 HTML、空图或错误占位图。

| 素材 | 获取与接入 |
| --- | --- |
| 版本选择器的系列水印 | 打开 [暴雪官方卡牌库](https://hearthstone.blizzard.com/en-us/cards)，在页面配置或网络响应的 `config.sets[]` 中按系列名和 ID 对照，取 `cards_theming.card_set_icon.url`。检查 SVG 的可视范围和外部引用，存 `assets/native-ui/set-icons/{set}.svg`，文件名大小写跟本项目一致。参见 [来源说明](../assets/native-ui/README.md)。`STANDARD`、`WILD` 是模式图标 |
| 卡包实物图 | 在 [Firestone reference-data](https://www.npmjs.com/package/@firestone-hs/reference-data) 查对应版本的 `dist/enums/booster-type.js` 中的 `BoosterType`，按普通、金色分别查 ID。取 `https://static.firestoneapp.com/cardPacks/256/{boosterId}.png`，存 `assets/pack-art/{boosterId}.png`。按 [包图规范](../assets/pack-art/README.md) 只对齐透明画布至 256×327，可见左边界 x=5，保留主体像素。替换同名图检查 `ART_VERSION` 缓存 |
| 职业彩色徽章 | 优先使用用户提供且可分发的同系列原图，参照 [职业图标来源](../assets/native-ui/class-emblems/README.md) 与 [中文维基职业页](https://hearthstone.huijiwiki.com/wiki/职业)。存 `assets/native-ui/class-emblems/{slug}.png`，128×128 透明背景。核对 `ClassEmblem.jsx` 和 PNG 导出使用同一文件 |
| 稀有度、粉尘或备用符号 | 按需查 [现有品质图来源](../assets/pack-icons/README.md) 和 [HearthSim/hs-icons](https://github.com/HearthSim/hs-icons)，保留对应许可。不要将未获分发许可的截图裁片入库 |
| 完整卡面、横版插画、英雄头像 | 由 `src/collection/api.js` 的 `loadArt` 请求 `GET /api/art/{cardId}/{quality}`。完整卡面来自 Firestone 简中 512 PNG，横条取 HearthstoneJSON `tiles` WebP，备用图和头像取 `256x` JPEG。详见 [各品质 URL、裁切与缓存](deck-strip-art.md)。无需批量下载到静态目录 |

缺图时先查实际 ID、`X-Art-Quality` 和 `local_server.py` 的 `CardArtCache`，部分 404 标记会保留一天。试普通与特殊品质、横条回退、缺图和离线。未核实专属包图时保留 `pack-stack.png`，异画金色现用金包图加角标。不要填猜测的编号。已登记系列会进入 `SET_ICONS`，缺 SVG 会导致构建失败。若上游暂缺，选有权使用的备用图或显式接通书本回退并同步资源检查与测试，列明缺项。

## 6. 新职业与特殊构筑

即使没有新职业，每个扩展也要检查第 4 项。

1. **职业和收藏。** 从全量卡库核实职业键、中文名、基础英雄和多职业字段。以死亡骑士为例，`src/collection/model.js` 的 `CLASSES` 有 `['DEATHKNIGHT', '死亡骑士', 'DeathKnight']`，还须在 `src/collection/Filters.jsx` 的 `COLLECTION_CLASS_ORDER` 单独登记，中立保留在末尾。补第 5 节徽章。检查 `src/collection.css`、`src/prototype.css` 的按钮宽度、固定列和窄屏覆盖，以及新建套牌弹窗布局。
2. **英雄和套牌。** 在 `src/decks/model.js` 同步 `HEROES` 的基础英雄数字 DBF ID 和 `HERO_ART` 的字符串卡牌 ID，例如死亡骑士分别为 `78065`、`HERO_11`。从全量英雄记录和真实套牌代码核对，不能顺推编号。基础英雄可能在 `HERO_SKINS`，无需放宽收藏过滤。只加 `CLASSES` 会被 `DeckDialogs.jsx` 的英雄条件过滤掉。
3. **跨页验证。** 测单职业、双职业、中立和其他职业的筛选、详情、构筑可用范围。检查 `deckClass`、`eligibleForDeck`、`useDecks.js` 的自定义英雄查找，以及 `DeckEditor.jsx`、`Decks.jsx`、`Compare.jsx`、`DeckClassArt.jsx`、`deckPngExport.js` 的名称、头像与徽章。新增职业包须有发行依据，再检查职业包名称、别名、职业交集、胜场成就和计数键。
4. **特殊卡与模式。** 查是否有新容量、限带、实际占位、备选牌、附带牌或职业限制。按 DBF ID 核对 `DECK_RULES`、`DECK_REFERENCE_IDS`、`deckLimit`、`effectiveDeckTotal`、备选牌校验、代码编解码和 `deck_service.py`。现有标准筛选不能证明整副套牌合法。若新增模式，还要查 `FORMATS`、后端校验和 PNG 模式文字。用新旧代码和 JSON 往返，套牌代码不带品质，JSON 应保留品质数量。旧套牌能继续打开，不自动删退环境的卡。

## 7. 回归、交付与回退

### 先跑自动检查

在项目根目录使用 PowerShell 7。先查测试里依赖“最新版本”或“仍在标准”的样例，例如 `tests/set-options.test.js` 首项的 `BE` 和 `tests/pack-inference.test.js` 的混合标准包。用公告确认的名单补正反例，保留旧系列历史排序用例。

```powershell
rg -n 'SET_RELEASE_ORDER|STANDARD_SET_IDS|SET_NAMES|SET_ICONS|PACK_ASSETS|COLLECTION_CLASS_ORDER|HEROES|HERO_ART|DECK_RULES|PREVIEW_PITY_RULES' src scripts tests
npm test
python -X utf8 -m unittest discover -s . -p 'test_*.py'
npm run build
node --input-type=module -e "import {runtimeAssets} from './scripts/runtime-assets.js'; import {readFileSync as read} from 'node:fs'; for (const p of runtimeAssets()) if (!read(p).equals(read('web-dist/'+p))) throw Error(p)"
```

逐条看退出码。卡库和开包重点看 `test_collection_service.py`、`test_pack_service.py`，前端覆盖收藏、统计、成就、套牌、开包推断、保底和资源。新规则补对应测试。`scripts/runtime-assets.js` 从系列、职业、包图映射枚举动态引用，`vite.config.js` 构建前后检查文件存在，最后一条另比对字节。确认新增素材可被 Git 跟踪，勿手改 `web-dist/`。

### 在独立环境打开生产网页

只设置 `DECK_DUST_DATA_DIR` 仍可能读取正式 `LOCALAPPDATA` 下的云配置。启动服务会调度备份，源码版也可能导入根目录收藏或迁移历史文件。下面的脚本仅在子进程里隔离应用配置、数据目录、导出目录和资源根。构建后运行，用干净浏览器会话打开打印的地址，不登录真实账号。先确认该地址的 `/api/cloud-backup/status` 返回 `enabled: false`。结束用 Ctrl+C，临时库随之清理。

```powershell
@'
import os, shutil, tempfile
from pathlib import Path

Path("build").mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir="build", prefix="season-test-") as tmp:
    root = Path(tmp).resolve()
    os.environ["LOCALAPPDATA"] = str(root)
    os.environ["DECK_DUST_DATA_DIR"] = str(root / "Data")
    from local_server import create_server
    shutil.copy2("hearthstone_cards_latest.json", root)
    shutil.copytree("web-dist", root / "web-dist")
    (root / "exports").mkdir()
    with create_server(0, root=root, data_dir=root / "Data", export_dir=root / "exports") as server:
        assert not server.cloud_backup.status()["enabled"]
        print(f"http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
'@ | python -X utf8 -
```

### 最小验收清单

- [ ] 用合成收藏覆盖新旧系列、核心重印、多职业卡和各品质。收藏、套牌、统计、成就四页同步时间和导入入口一致。核对缺卡、进度、粉尘、奖励及其跳转。
- [ ] 用一个留在标准的系列、一个退出的系列、一张活动卡验证全部、标准、狂野及切换顺序。无轮换时用历史狂野系列作对照。长列表滚动到底、键盘切换、关闭重开、窄屏和侧栏开关都能选到首末项，标题无重复，名称和图不串位。
- [ ] 同名普通和金包分别手录、筛选、查看包图、推断、混合确认并对账。缺包时留空，补建后能选。核对旧库升级前后历史总包数、各品质数、事件关联、编辑记录及未结束保底；用独立持久测试副本重启两次，确认没有重复创建。
- [ ] 新职业可选、可构筑、可保存、可导入和导出。核对英雄头像、套牌对比、PNG、职业包及特殊卡。未推出时用现有职业回归。没有真实客户端验证时单列说明。
- [ ] 总结已生效的游戏版本和日期、资料与素材来源、标准进出清单、各类型卡包是否已在目标库创建、未确认项、测试结果、网页构建、备份前后状态和 EXE 状态。区分代码支持、本机数据变化和实际发布。

**交付与回退。** 交付新应用构建时按根目录约定递增 `package.json` 版本并同步锁文件，核对设置标题与网页版本元数据。审查差异，只提交本次相关文件，推送并核对 `origin/main`。EXE 需单独明确授权。上线异常时先保留现场，成组回退本次卡库、映射和素材并重建验证。数据迁移前用 SQLite `backup()` 留可验证副本，失败回滚事务。已经产生新记录时先核对增量，不用旧库覆盖当前数据，不删除用户记录或云端快照。

## 关联卡牌数据更新

更换中文卡库时，核对 [Firestone hs-reference-data](https://github.com/Zero-to-Heroes/hs-reference-data)（npm 包声明 MIT）对应版本，将 `scripts/update_related_cards.py` 的 `REVISION` 固定到核实过的提交。运行 `python scripts/update_related_cards.py`，检查 `src/collection/related-cards.json` 差异，再运行 `node --test tests/related-cards.test.js`。脚本只取 `cards_zhCN.json` 中的 `relatedCardDbfIds`，过滤自引用、重复、缺失及附魔；保留上游的间接关联。名称、卡图标识和费用来自本地卡库。无需在用户启动时访问上游。检查新增套组、普通与特殊卡面回退、悬浮居中、长列表滚动及放大切换。
