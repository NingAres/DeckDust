# Changelog

## 2026-12-27

维护者：OpenCode（GPT-6.3 Astra Fast）。

- [Added] 收藏卡名支持全拼、首字母、不完整拼音、中文跳字和中拼混搜（`src/collection/model.js:102`、`tests/collection-model.test.js:6`）。
- [Changed] 页面与弹窗统一隐藏滚动条，保留滚动操作（`src/ui-skin.css:2`、`src/collection/related-cards.css:10`）。

- [Added] 大图相册支持滚轮切换，右侧缩略图跟随当前卡，首尾停住，保留点击与方向键（`src/packs/PackCardArt.jsx:25`、`package.json:3`）。

- [Changed] 关联牌缩略图常驻详情弹窗左栏主图下方，多张横滚，点击直接放大（`src/collection/RelatedCardArt.jsx:5`、`src/collection/related-cards.css:1`、`package.json:3`）。

- [Added] 收藏详情悬浮显示同品质关联卡牌，点击进入带缩略图的相册；支持键盘切换、缺图回退和高像素密度下的放大限制（`src/collection/CardDetails.jsx:30`、`RelatedCardArt.jsx:1`、`related-cards.css:1`、`src/main.jsx:11`、`src/packs/PackCardArt.jsx:5`、`packs-refinements.css:355`）。
- [Added] 离线关联索引与更新、验证入口（`scripts/update_related_cards.py:1`、`src/collection/related-cards.json:1`、`tests/related-cards.test.js:1`，见 Code Map 与赛季更新指南）。`src/App.jsx:18` 按需加载详情和索引，版本与锁文件同步。

## 2026-12-20

维护者：OpenCode（GPT-6.3 Astra）。

- [Changed] 收藏底栏宽屏限制控件组宽度并居中，双行上下对齐（`src/collection-footer.css:3–39`，`package.json:3`）。

- [Changed] 我的套牌：游戏内和导入的套牌列表隐藏滚动条，保留原生滚动（`src/decks/decks.css:1–7`，`package.json:3`）。

## 2026-12-19

维护者：OpenCode（deepseek-v4.1-flash）。历史维护者：Codex、TRAE。

- [Added] “我的套牌”顶栏新增“导入的套牌”与“游戏内套牌”可点击页签，下方仅展示当前页签的卡组列表，切换时复用可中断的柔和淡出／上移动画；保留文件夹、刷新、导入套牌、新建套牌的原有位置（`src/decks/Decks.jsx`、`src/decks/decks.css`、`package.json:3`）。
- [Added] 新增 `GET /api/game-decks`：读取最新炉石会话的 `Decks.log`，解析最新完整套牌列表并按 Deck ID 去重更新，忽略空名称临时套牌；启动只读一次，在“游戏内套牌”页签点击刷新时重读（`game_decks.py`、`local_server.py`、`src/decks/useDecks.js`）。游戏内套牌不显示日志来源、更新时间及读取位置说明。
- [Added] 游戏内套牌卡片保留复制、导出与转发操作；转发以 `game-{deckId}` 保存到导入的套牌，再次转发更新同一份本地副本（`src/decks/gameDecks.js`、`src/components/Icon.jsx`）。
- [Fixed] 刷新按钮在重读期间显示旋转动画，即使本地请求瞬间完成也保持至少 700ms 可见反馈（`src/decks/useDecks.js`、`src/decks/decks.css`）。
- [Added] 补充日志解析、API 路由与前端归一化/转发测试（`test_game_decks.py`、`tests/game-decks.test.js`）。
- [Fixed] “我的套牌”顶栏改为不换行单行网格，两个页签均分标题与右侧操作区之间的剩余空间；窄屏收起标题说明区，保持文件夹、刷新、导入套牌、新建套牌原位。导入的套牌与游戏内套牌刷新均保留至少 700ms 高亮旋转反馈（`src/decks/Decks.jsx`、`src/decks/decks.css`、`src/decks/useDecks.js`、`package.json:3`）。
- [Fixed] 转发游戏内套牌时保存游戏列表顺序，导入的套牌按该顺序置前；已转发的旧副本读取后自动校正顺序（`deck_service.py`、`local_server.py`、`src/decks/gameDecks.js`、`src/decks/useDecks.js`、`test_deck_service.py`、`tests/game-decks.test.js`）。
- [Fixed] 网页端复制卡组代码依次尝试选区复制、Clipboard API 和本机回环 `/api/clipboard`，浏览器拒绝剪贴板权限时也能写入系统剪贴板（`src/decks/clipboard.js`、`src/decks/Decks.jsx`、`clipboard_service.py`、`local_server.py`、`tests/clipboard.test.js`、`test_clipboard_service.py`、`package.json:3`）。
- [Fixed] “我的套牌”顶栏按确认稿改为两个可点击标题区，各自保留英文眉题、标题、说明与套牌数，以弱化竖线分隔并移除页签条样式；文件夹、刷新、导入套牌与新建套牌全部固定在右侧原位，窄屏隐藏说明与数量但保持单行（`src/decks/Decks.jsx`、`src/decks/decks.css`、`package.json:3`）。
- [Fixed] 刷新套牌时除图标旋转外，下方当前套牌列表也复用统一列表过渡先淡出上移、再自下淡入，至少 700ms 的刷新反馈保持不变（`src/decks/useComparisonMotion.js`、`src/decks/Decks.jsx`、`src/decks/decks.css`、`package.json:3`）。
- [Changed] 已用 `DeckDust.spec` 重新打包 Windows 正式包（0.7.5），核对内置 168 个网页文件及 `hearthstone_cards_latest.json` 与构建输入摘要全部一致（`DeckDust.spec`、`package.json:3`）。

## 2026-12-15

维护者：OpenCode（GPT-6.3 Astra）。历史维护者：Codex、TRAE。

- [Fixed] 异画横条优先取真实异画，普通插画回退加注说明（`src/collection/api.js:87`、`src/decks/DeckStripArt.jsx:14`、`artwork.js:91`、`Compare.jsx:90`、`DeckSideboardPopover.jsx:32`、`src/collection/refund.css:24`、`tests/art-queue.test.js:4`）。
- [Fixed] 恢复收藏数量标签原色与普通缺卡横条亮度，右键菜单打开时不预选操作（`src/collection.css:127`、`src/collection/MissingPanel.jsx:30`、`src/packs/RecordContextMenu.jsx:13`、`packs-refinements.css:572`）。
- [Fixed] 展开预分解与缺卡侧栏时，收藏区同步平滑收窄；首次右键加入和顶部重开也使用该过渡（`src/App.jsx:69`、`src/collection/panelMotion.js:5`、`src/motion.css:13`）。
- [Fixed] 缺卡与构筑共用横条，默认灰显，边框仅表示品质；分组图标、名称、卡面与预分解清单和收益随筛选更新（`src/decks/DeckCardRow.jsx:4`、`DeckEditor.jsx:90`、`DeckStripArt.jsx:5`、`src/App.jsx:150`、`src/collection/MissingPanel.jsx:8`、`missing.css:9`、`RefundPanel.jsx:38`、`refund.js:40`、`refund.css:19`、`tests/refund.test.js:8`）。
- [Fixed] 钻石按传说子集、异画按逐卡标记筛选，详情只展示可用品质（`scripts/update-card-finishes.py:1`、`src/collection/card-finishes.js:1`、`model.js:58`、`CardDetails.jsx:31`、`src/collection.css`、`tests/collection-model.test.js:62`、`package.json:3`）。
- [Changed] 收藏背景菜单置顶全额预分解；移除卡牌时其余行平滑补位，清空清单、取消预览、取消展示缺卡及关闭侧栏时衔接过渡（`src/App.jsx:199`、`src/collection/RefundPanel.jsx:13`、`src/collection/panelMotion.js:5`、`src/motion.css:2`）。
- [Fixed] 收藏背景菜单改为展示或取消缺卡、打开或收起全额预分解，移除误加的全屏功能。预分解卡名左侧显示稀有度及品质，金卡使用构筑金边（`src/App.jsx:188`、`src/collection/RefundPanel.jsx:39`、`src/collection/refund.css:18`、`package.json:3`）。
- [Fixed] 收藏统计与系列详情四项指标、缺卡查询和进度随品质切换，缺卡栏放大分组文字并按稀有度描边（`src/collection-stats/CollectionBreakdown.jsx:94`、`CollectionStats.jsx:48`、`model.js:13`、`src/App.jsx:149`、`src/collection/model.js:45`、`MissingPanel.jsx:24`、`missing.css:7`、`tests/collection-stats.test.js:12`）。
- [Fixed] 普通卡面增加备用图源，收藏格与横版卡条在请求失败时互用插画（`local_server.py:110`、`src/collection/CardArt.jsx:35`、`src/decks/DeckStripArt.jsx:14`、`artwork.js:78`、`test_art_cache.py:12`、`docs/deck-strip-art.md:25`、`package.json:3`）。
- [Fixed] 横版卡图可沿已识别的宽白带继续裁切，完整插画同步去除纯白边距内侧的压缩残边（`src/decks/artwork.js:33`、`tests/deck-artwork.test.js:24`、`docs/deck-strip-art.md:31`、`package.json:3`）。
- [Fixed] 收藏统计查缺改用构筑数量，区分未拥有种类与构筑缺张。统计选择在本次运行内保留，从详情查缺后返回选中对应系列（`src/App.jsx:42`、`src/collection-stats/CollectionStats.jsx:14`、`CollectionSetDialog.jsx:12`、`CollectionBreakdown.jsx:101`、`model.js:13`）。
- [Added] 指定系列查缺时显示分稀有度的缺卡侧栏、横版卡条与缺张数（`src/collection/MissingPanel.jsx:1`、`src/collection/missing.css:1`、`src/collection/model.js:59`、`tests/collection-stats.test.js:14`、`package.json:3`）。

- [Changed] 开包分析优先展示各扩展包、各类型的最新区间，已结束也按最后开包时间参与排序；再开包后旧区间移入历史。已更新 Windows 正式包并核对包内排序逻辑（`src/packs/PackAnalysis.jsx:11`、`src/packs/demo.js:68`、`tests/packs-model.test.js:18`、`package.json:3`）。

- [Fixed] HSReplay 收藏同步首次请求即直连，跳过环境与系统代理；连接失败不再重复请求。补充目标主机和失败次数回归检查（`collection_service.py:28`、`test_collection_service.py:76`、`PROJECT_REQUIREMENTS.md:9`）。
- [Changed] 更新应用版本（`package.json:3`）。
- [Added] 新增 [Code Map](docs/code-map.md)，按功能、调用链和测试定位源码（`docs/code-map.md:1`、`README.md:7`）。
- [Changed] 已用 `DeckDust.spec:4` 更新 Windows 正式包，核对内置收藏同步直连逻辑、卡库及 168 个网页文件。桌面程序随本地发布目录交付。

## 2026-12-07

- 待确认开包先判普通／金色类型，再判扩展、职业及标准／狂野；五张全为金色（允许其中出现异画）时优先金包，含普通品质则选择普通包。缺少对应类型时保留待选，避免全金包误归普通包。

## 2026-12-06

- 版本按逢十进位规则从 0.4.9 更新为 0.5.0，纠正误写的 0.4.10；同步应用设置、网页构建与桌面打包资源。
- 日志待确认卡包按每包五张卡自动预选：扩展包优先，其次共同职业，最后标准／狂野；保留逐包手动更改，资料不足或缺少匹配选项时留待选择。
- 混合卡包批量确认按各自归属在同一事务中保存，分别保留传说分段和保底统计；任一选择无效时整批保留待确认。

## 2026-12-03

- 收藏工具的四个页面统一显示最近同步时间与同步／导入按钮，收藏统计、成就进度沿用既有同步偏好、忙碌反馈和收藏更新逻辑。

- 成就页分类页签、版本筛选、拥有状态及清除筛选复用现有柔和淡出／上移动画；连续快速切换会取消旧动画并显示最后一次选择。

- 成就奖励改为最新版本优先，删除已移除的奖励；相邻单奖励版本可并排展示。拥有状态改为右上角半透明印章，品质移至卡名后，移除重复版本行，并按完整卡框对齐图文。

- 成就页“全部”移到首位并默认选中，移除核心金卡；奖励按版本分段、段内未拥有优先，仅保留版本和拥有状态筛选。放大卡名与来源版本，已拥有改为醒目标签，并对齐整卡、信息与进度区域。

- 收藏工具新增“成就进度”：两列连续浏览奖励卡牌、所属版本、成就和进度，完整卡图按奖励品质展示，沿用纯色底与铜金边框。
- 整理经典至黑暗帝国的统治的卡牌奖励，包含钻石、异画、对局挑战、当前核心金卡和早期历史奖励，保留资料核对日期与来源。
- 收藏类成就可直接跳转对应条件的缺卡清单，返回保留筛选和滚动位置；对局、荣誉与职业胜场支持本机手动记录，并明确区分奖励持有与成就进度。

## 2026-11-03

- 按用户反馈撤销金色分段新增的细金边与光晕，保留金色百分比、柱顶位置和防重叠处理。

- 扩展包柱状图补充金色分段百分比，统一显示在金柱顶上方；按实际柱高避让相近、相同及极小数值，避免和总完成度数字重叠。
- 环图与柱状图的金色段增加细金边和轻微光晕，边框保持在原图形尺寸内，不改变柱高、柱宽或色环粗细。

- 收藏统计整体接入与“我的收藏”相同的真实卡库和持有数据，删除演示数量及固定分母；主页面、稀有度图表、扩展包明细和详情弹窗使用同一聚合结果。
- 按 DBF ID 统计种类，合并前四个品质槽、忽略重复副本及扩展导入槽；普通与金卡独立计数，金卡传说按既定规则纳入钻石和异画并去重。免费卡纳入真实分母，补齐加载、失败和空卡库状态。

- 收藏统计为图例第二行和不同品质说明保留稳定空间，消除金卡分段开关导致的主页面位移与弹窗高度变化；金卡收藏数字改为偏黄色的金色与浅金高光。

- 收藏统计改为数量大字、比例小字；品质切换移至详情顶部右侧，动画收缩到实际改变的数字与图表，保持页面和控件静止。
- “全部品质”新增独立的“显示金卡分段”开关，保留三个品质页签；开启后同步拆分环图、稀有度条形、扩展包柱形和明细完成度，金色优先、按种类去重，保留原全部收藏分母。
- 环图增加细小色块间隙，悬浮色块或图例即可向外带出对应分段，移开复位；独立命中层避免外移造成悬浮抖动。
- 校准单个色块与整组稀有度的外移中线，统一四项总览指标内部的标题、数字、说明与图标对齐。
- “尚未拥有”放大镜可直接跳到真实收藏的缺卡筛选，支持全部、单个扩展包、标准／狂野范围及详情弹窗；清除无关筛选并排除已拥有的特殊品质卡牌。

- 收藏统计移除顶部介绍区，完成度改为比例优先；细环图支持悬浮与聚焦查看具体比例，稀有度完成度按统一基准对齐。
- 金卡标签联动金色品质图标与名称，传说分组按种类合并金色、钻石及异画传说；模式、扩展包、品质和排序切换复用现有过渡动画。
- 点击扩展包名称或柱状图改为打开收藏详情弹窗，支持独立品质切换，关闭后保留背景页面的筛选和滚动位置。

- 收藏统计复用其他页面的羊皮纸背景与边框，固定保留下边框，隐藏右侧滚动条。
- 收藏统计补齐项目全部 46 个卡牌系列；标准包含六个当前轮换扩展包与核心，狂野包含标准和历年系列，修正原先互斥的三包演示分组。完整柱状图支持横向浏览，收藏数量仍为示例。

- 在“我的套牌”下方新增“收藏统计”界面预览，沿用木纹、羊皮纸与铜金边框风格。
- 增加收藏总览、普通卡与金卡指标、稀有度环图和完成度条形图、扩展包柱状图及明细表；支持示例模式、扩展包、品质筛选与排序。
- 所有统计明确标为示例数据，本次仅交付界面与预览交互，尚未接入真实收藏统计。

## 2026-10-26

- 开包历史移除普通品质/金色品质分组表头，九种品质直接作为单行列名展示，减少表头占用。

- 开包明细改为按比例分配列宽，紧凑窗口表头图标与文字上下排；1116px 窗口完整展示九种品质、来源和操作，无需横向滚动。更窄桌面窗口将辅助栏移到下方，保证主表宽度。

- 移除开包品质数字下划线，保留悬浮与键盘预览；详情、悬浮和最近实包统一使用同一份卡牌明细，手动/无明细记录不再展示独立生成的示例卡。
- 单次开包列表取消日期分组标题，日期与时分直接显示在系列名下方；按可用高度自动分批，并支持每批 5/10/20 条。
- 压缩指标区与底部选中摘要，翻批同步选择对应记录；筛选合计仍覆盖全部筛选结果，不随当前批次改变。

- 开包详情按普通四品质、金色四品质两行排列，异画传说独占右列；历史表改为统一纸色和中性色数字，减少分组与选中态的色块反差。
- 开包总览十个数据列均支持表头点击降序/升序、方向箭头和键盘操作，保留排序选择器。
- 最近实包记录改用仅允许有卡牌明细日期的日历，无记录日期置灰禁用；日历支持月份跳转和 Escape 单独关闭。
- 累计开包、历史系列名、分析与总览加入对应系列的真实卡包图；普通/金色素材本地保存，来源为 Firestone 卡包图及公开 BoosterType 映射。
- 有卡牌明细的品质数字支持悬浮/聚焦/点击查看对应卡面，按真实明细张数展示；手动记录和无明细日志记录不生成预览，横向多卡按可见区加载。

- 根据旧开包系统的七处批注重新对应页面：记录展示每次录入，分析展示按传说结束合并的区间，总览按系列和卡包类型完整统计。
- 补齐九种品质、合计、扩展包新增与编辑、最近实包卡面预览及日期筛选、按类型独立的完整保底展示。
- 史诗与传说卡概率均使用总卡数作分母，修正旧系统史诗概率的分母；粉尘暂保留旧项目估值口径。
- 使用随包保存的炉石品质与粉尘图标，增加按钮按压、悬停、开关和弹窗动效，沿用减少动态效果偏好。
- 日志设置增加自动获取流程预览、找不到时手动填写、目录帮助提示及本机路径记忆；实际目录检测与日志监控尚未接入。

- 基于现有炉石原型加入开包记录、开包分析、开包总览三个交互预览页；支持演示记录新增/编辑/删除、筛选、趋势图和系列对比。
- 增加待确认卡包、记录详情、日志设置弹窗及监控/保底状态预览；仅使用内存演示数据，不接入真实日志或旧开包数据库。
- 添加开包页面设计说明与浏览器截图，核对桌面、紧凑和窄屏布局。

- 按用户明确的参考图位置提取死亡骑士（第 1 个）、德鲁伊（第 3 个）、牧师（第 7 个）、中立（最后一个）的原主体，替换对应圆形剪影。
- 扩展包改为发布时间倒序，更新公共卡牌资料以包含黑暗帝国的统治；原始缓存保留。
- 收藏支持书页翻动动画、滚轮翻页、连续滚动节流和减少动态效果设置。

- 按浏览器批注统一数字为齐线等宽字形，卡牌 ID 使用等宽字体，恢复原型的单行底部筛选布局。
- 品质、缺卡数量和排序等额外选项收进“更多筛选”；同步按钮下显示最近一次成功更新时间。
- HSReplay 改用独立官方登录窗口，自动识别收藏账号与地区；登录会话由 Windows DPAPI 加密保存，下次启动自动同步。

- 根据保留的交互原型完成 React 收藏页面，接入真实收藏与本地卡牌资料。
- 增加职业、扩展包、费用、品质、稀有度、持有数量和类型组合筛选，以及搜索、排序、分页和卡牌详情。
- 增加构筑收藏进度、扩展包进度及普通卡合成粉尘估算。
- 增加收藏文件预览、校验、SQLite 持久化、导出、自动备份、恢复与 HSReplay 同步。
- 增加卡面磁盘缓存、并发限制、特殊品质缺图回退和窄窗口布局。
- 更新前端构建与 Windows 桌面打包，增加数据保护和收藏规则测试。

## [工作区迁移与图片/收藏/对比改进] - 2026-10-25

- 将当前工作主目录确认为 `<project-root>`，旧目录仅保留为迁移来源。
- 收藏视图加载 Firestone 完整卡面；卡组视图使用横向卡条。金色、钻石和异画/签名卡分别使用品质框与标签，特殊版本图缺失时回退基础卡面。
- 图片加载添加懒加载、解码提示、有限并发预热与品质图回退。
- 收藏导入增加结构/数量校验和最近一次有效收藏备份；缺卡查询遍历可收藏卡牌元数据，支持按版本筛选与 1/2 张数量门槛。
- 增加卡组对比入口，可比较当前卡组、已保存卡组和粘贴代码，列出双方数量差异及粉尘估算。
- 清除新主目录中旧的 HSReplay 会话 Cookie 访问方式，保留收藏文件导入为主要流程。
- 增加 `DEVELOPMENT.md` 记录当前实际技术结构、开发流程、图片处理约定和打包路线。
- 增加 `desktop_app.py` 与 PyInstaller `onedir` 配置；桌面程序会自启 loopback 页面服务，WebView2 用户资料放入 `%LOCALAPPDATA%\Deck Dust\WebView`，不再要求手动启动服务器。
- 生成并启动验证 `dist/DeckDust/DeckDust.exe`；端口 `18765` 页面返回 HTTP 200。添加 WebView2 初始化失败提示。
- 按原始项目恢复卡组行图片源：使用 HearthstoneJSON `256x/{CARD_ID}.jpg` 原图作为横向满幅背景，保持炉石卡组列表式费用、稀有度、卡名、品质框和红色移除键结构；特殊品质只改变框色/标记。
- 卡组行改为单列全宽，隐藏低频品质状态按钮至悬停/键盘聚焦；移除单卡后同步重算卡组数量、费用统计和曲线。
- 按游戏内套牌编辑器的操作方式增加法力值按钮条，支持全部、0–6 费与 7+ 快速筛选；选中状态会同步到原费用筛选逻辑。
- 收藏视图统一为羊皮纸卡牌册风格，保留完整品质卡面和右侧原插画卡组横条，加入法力值快捷筛选。
- 尚未完成：React/Vite 迁移、本地图片磁盘缓存、离线卡牌资料、不同 Windows 环境与缺少 WebView2 环境的实机验证。

## [未发布] - 2026-07-18

### 新增功能

1. **收藏管理功能重构**
   - 实现定向卡包系列筛选
   - 实现卡牌品质筛选（普通/稀有/史诗/传说）
   - 实现卡牌费用筛选（0-10+）
   - 实现职业筛选
   - 多条件组合筛选支持

2. **卡牌点击查看功能**
   - 收藏列表中点击卡牌弹出单卡查询框
   - 卡组列表中点击卡牌弹出单卡查询框
   - 显示卡牌详细信息（名称、稀有度、费用、职业、ID信息）
   - 显示收藏数量（普通/金色/钻石/异画）

3. **复制卡组代码按钮**
   - 在保存的投影卡组左侧添加复制按钮
   - 支持已有代码直接复制
   - 支持无代码时根据卡组反编生成

4. **收藏同步更新所有卡组**
   - 获取收藏数据时，自动更新所有保存的卡组状态
   - 导入收藏文件时，自动更新所有保存的卡组状态
   - 根据收藏数据自动填入每张卡牌的状态（金色/普通/未拥有）
   - 自动更新每张卡组的粉尘消耗计算

### 优化改进

1. **品质排序修正**
   - 修正品质优先级为：钻石 > 异画 > 金色 > 普通
   - 已拥有卡牌优先展示

2. **UI展示优化**
   - 收藏列表采用Tag风格展示（稀有度/类型/职业/品质）
   - 品质数量分开显示（每个品质独立Tag）
   - 修复图片白边问题（使用object-cover + object-center）

3. **颜色统一**
   - 单卡查询框品质颜色与外部一致
   - 普通：灰色（text-gray-300）
   - 金色：黄色（text-yellow-400）
   - 钻石：青色（text-cyan-400）
   - 异画：粉色（text-pink-400）

4. **扩展包中文名称**
   - 添加约60个扩展包的中文名称映射

5. **异步处理优化**
   - 确保卡牌数据加载完成后再显示筛选控件
   - 筛选按钮添加加载状态

### 修复

1. 修复图片加载格式错误（.png改为.jpg）
2. 修复setNames对象重复键问题
3. 修复卡组投影后deckstring stale问题

### 界面风格

- 收藏管理区域采用极简风格
- 移除emoji和图标
- 简洁灰色系按钮和白色背景

