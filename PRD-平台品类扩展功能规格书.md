# game-content-copilot 平台矩阵 & 品类矩阵扩展功能规格书（目标 v0.4）

> 需求分析师：析客（Specky）。依据代码盘点（src/lib/types.ts、src/lib/prompt-templates.ts、src/app/api/generate/route.ts、src/app/page.tsx）+ 三份研究结论（竞析/瑞思/用研已收敛）。

## 0. 代码现状（已核对）
- `Platform` 枚举 = 3（xiaohongshu/weibo/bilibili）；`GameCategory` = 3（moba/erciyuan/indie）。
- `TEMPLATES` 为 9 套硬编码（`moba-xiaohongshu`… 键）；`getTemplate(cat,plat)` 查表，缺组合回退 `indie-xiaohongshu`。
- `buildSystemPrompt()`（prompt-templates.ts:296）`pName` 用硬编码三元，**未读**已有的 `PLATFORM_LABELS` → 新增平台会显示错误/空名称。
- 前端 `page.tsx:7-8` 硬编码 `ALL_PLATFORMS/ALL_CATEGORIES`；`page.tsx:353-355` 品牌色硬编码三元（xhs/weibo/bili）。

## 1. MoSCoW 扩展需求清单

### Must（并入 v0.4）
**① 新增平台：抖音(douyin)、视频号(shipinhao) + 模板**
- 验收：选抖音/视频号 → 生成原生短视频文案（口播节奏/字幕卡点/话题标签）；`PLATFORM_LABELS` 含"抖音/视频号"；不回退到 indie 人设。
- 人天：**1.5**（type+labels 0.5；短视频骨架 0.5；平台微调 0.5）

**② 新增品类：FPS(fps)、RPG(rpg) + 模板**
- 验收：选 FPS → 含黑话（压枪/爆头/落地成盒/吃鸡/段位）；选 RPG → 含（主线/支线/Build/开荒）；与 5 平台均可组合生成。
- 人天：**1**

**③ 前端 UI 动态化（平台/品类选项）**
- 验收：`ALL_PLATFORMS` 由 `Object.keys(PLATFORM_LABELS)` 派生；品牌色改为 `PLATFORM_BRAND: Record<Platform,string>`；新增平台/品类零改 UI 自动出现。
- 人天：**1**

**④（Must 机制）模板架构正交重构基础** — 见 §2
- 人天：**3**（含 ①②③ 直接落在新模型上，不手写补套）

### Should（v0.5）
**⑤ 剩余 SHOULD 平台：taptap/steam/贴吧/NGA/快手/discord**
- 验收：各平台生成对应形态内容；快手=短视频、TapTap/Steam=长文社区、贴吧/NGA=论坛、Discord=社群/论坛。
- 人天：**3**

**⑥ 剩余 SHOULD 品类：开放世界/SLG/卡牌/模拟经营/MMO/乙女**
- 验收：6 套品类语气包均可在 5+ 平台上组合生成。
- 人天：**2.5**

**⑦ 完整迁移 + 标题公式库扩标**（补齐 F004/F007，按 form×category 重标定 `getFormulasForPlatform`）
- 人天：**2**

### Won't（明确不做）
知乎、好游快爆、过多长尾平台。

## 2. 模板架构改造方案（关键）
**痛点**：`TEMPLATES` 3×3=9 手写；扩到 Must 5×5=25、全量 10×11=110 组合爆炸，不可维护；`getTemplate` 缺组合回退到 indie 人设 → 质量漂移。

**方向（正交组合，非逐套手写）**：
- 维度A【平台形态骨架 4 类】`FORM_SKELETONS` = 短视频 / 图文 / 长文社区 / 论坛，各一套通用结构模板（开头范式、内容结构、emoji/原生表达规则）。
- 维度B【品类语气包】`CATEGORY_TONE_PACKS[cat] = { blackWords黑话, playerEmotion玩家情绪, contentHooks内容钩子, terminology术语 }`。
- 组合：`composePersona(FORM_SKELETONS[PLATFORM_FORMS[plat]], CATEGORY_TONE_PACKS[cat])` → 最终人设。新增平台=加 1 条 form 映射或 1 个骨架；新增品类=加 1 个语气包。**零全组合。**

**对 `buildSystemPrompt` 影响**：去掉 `getTemplate(cat,plat)` 查表 + 硬编码 `pName`，改用已有的 `PLATFORM_LABELS[plat]`（line 296 只是没用）+ `composePersona(...)`；`getFormulasForPlatform` 改按 `form`+`category` 过滤。

**给开发的落地顺序建议（二选一 → 选【直接重构】）**：
理由——Must 集已 5×5=25 组合，手写补套需 16+ 新模板且无法持续到 SHOULD（110 组合）；正交模型下抖音/视频号共用"短视频"骨架（写 1 份），FPS/RPG 仅 2 个语气包。单人 vibecoder 唯有正交模型能扛 SHOULD。
落地顺序：
1. 定义 `FORM_SKELETONS`（先写 短视频/图文，覆盖 Must 5 平台；长文社区/论坛 留 v0.5）。
2. 定义 `CATEGORY_TONE_PACKS`，先写 FPS/RPG（moba/erciyuan/indie 渐进迁移）。
3. 新增 `PLATFORM_FORMS`（plat→formType），含 B站 映射决策（见 §5 开放问题）。
4. 改 `buildSystemPrompt` 用 `composePersona`；`getTemplate` 回退改为"默认 form + 默认语气包"。
5. 前端 `page.tsx` 按 §3 动态化。

## 3. 前端影响
- `page.tsx:7-8`：`ALL_PLATFORMS/ALL_CATEGORIES` 改为 `Object.keys(PLATFORM_LABELS/CATEGORY_LABELS)`，单一数据源。
- `page.tsx:353-355`：品牌色硬编码三元 → `PLATFORM_BRAND: Record<Platform,string>`（如 `douyin→"bg-douyin"`）。
- `activeTab`/`togglePlatform`/`useState` 类型驱动，逻辑无需改。

## 4. 归版本建议
- **v0.4 = Must 集**（抖音/视频号 + FPS/RPG + 正交重构基础 + 前端动态化）**并行** 限流/重试/输入上限硬门槛（三者正交、重构是前置，互不阻塞）。
- **v0.5 = SHOULD** 平台/品类填充 + 完整迁移 + 公式库扩。
- 不建议把扩展单独拆 v0.5：Must 是用户可见核心价值，与硬门槛同发一次性交付"覆盖率跃升"。

## 5. 开放问题（待主理人/相关角色决策）
- **B站 在 4 类骨架中无归属**：研究清单把 B站 列为现有平台，却未列入 短视频/图文/长文社区/论坛 任一。建议归入"长文社区"（中长视频+深度）或新增第 5 类"中长视频"。需定。
- 标题公式库现仅 F001/F002/F003/F005/F006/F008（缺 F004/F007），扩平台后按 form×category 重标定，由谁补？
- Discord / 乙女 等是否需平台/品类专属语气（而非纯品类叠加）？

## 6. 结论
扩完 Must 集后，对目标用户的平台覆盖率从约 **30%**（当前 3/10 个目标平台，微博游戏向偏弱致有效覆盖<30%）提升到约 **50%**（含游戏宣发必选的抖音/视频号双短视频阵地）。
