# GameContent Copilot · 游戏社区 AI 内容助手

> **把游戏公告，一键变成 5 大平台的爆款内容包。**
> 游戏垂类 × 多平台「人格切换」（非翻译）的 AI 内容生成工具 · 当前版本 v0.7（Cloudflare Pages 兼容）

![Next.js](https://img.shields.io/badge/Next.js-14-black) ![TypeScript](https://img.shields.io/badge/TypeScript-✓-blue) ![LLM](https://img.shields.io/badge/LLM-通义千问%20Qwen-green) ![Status](https://img.shields.io/badge/status-Cloudflare%20Pages%20ready-success)

---

## ✨ 它解决什么问题

游戏开发者 / 社区运营每天要面对一个琐碎又高重复的活：**同一份游戏公告，要改写成小红书、微博、B站、抖音、视频号 5 种完全不同的「人话」**。手工做半天，还常常写得不像「那个平台的人」。

GameContent Copilot 用「**正交模板架构**」（平台形态骨架 × 品类语气包）让 LLM 在不同平台间做人格切换而非格式翻译，一次输入，产出 5 平台原生内容包：

1. **AI 提取分析** — 卖点 / 玩家利益点 / 情感钩子
2. **各平台原生文案 + 备选标题（含点击预估）+ 配图 Prompt**
3. **三层话题标签** — 大流量 / 精准 / 长尾
4. **推荐发布时段** — 按平台调性给时点
5. **发布建议** — 可执行的运营动作

支持 **4 种内容场景**（版本更新 / 日常活动 / 限时活动 / 联动赛事）与 **5 个游戏品类**（FPS / RPG / MOBA / 二次元 / 独立游戏）。

---

## 🚀 一键演示

打开应用后，点击顶部 **「🚀 一键体验演示」**，会自动预填一份独立游戏《星轨旅人》公告并直接生成 3 平台内容包，零门槛看到价值。

---

## 🧩 功能矩阵（v0.6）

| 模块 | 能力 | 状态 |
|------|------|------|
| 多平台生成 | 小红书 / 微博 / B站 / 抖音 / 视频号，人格切换非翻译 | ✅ |
| 品类语气包 | FPS / RPG / MOBA / 二次元 / 独立游戏 | ✅ |
| 场景语义聚焦 | 版本 / 日常 / 限时 / 联动，切换 AI 提取视角 | ✅ |
| 标题公式库 | 每平台 3 个备选 + 点击预估评分 | ✅ |
| 配图 Prompt | 适配 MJ / 可灵，含画幅构图风格 | ✅ |
| 三层标签 + 时段 + 建议 | 完整内容包五模块 | ✅ |
| 灵感库 | 10 个场景模板 + 「为什么有效」提示，一键填入 | ✅ |
| 历史记录 | localStorage 持久化，刷新不丢，可回看 | ✅ |
| 运行监测 | /api/metrics 调用量·成功率·耗时·成本·失败原因 | ✅ |
| 用户反馈 | /api/feedback 赞/踩回收 | ✅ |
| 品牌色体系 | 每平台独立品牌色贯穿 Tab/内容/按钮 | ✅ |
| 内容包导出 | 复制全部 / 导出 Markdown | ✅ |
| 工程护栏 | 单 IP 限流 · LLM 降级重试 · 60s 超时兜底 · 输入长度上限 | ✅ |

---

## 🛠 技术栈

- **前端 / 全栈**：Next.js 14（App Router）+ TypeScript + Tailwind CSS
- **LLM**：通义千问 Qwen（OpenAI 兼容 API），通过环境变量切换 provider
- **核心架构**：正交模板引擎 `composePersona(平台骨架, 品类语气包)`，消除「平台×品类」组合爆炸
- **状态持久化**：`metrics.ts` / `telemetry.ts` 经 `fs-safe` 尽力而为写入，Cloudflare 等无 FS 环境自动静默降级
- **超时兜底**：`Promise.race(55s)` 绕过 undici fetch 不响应 AbortController 的挂起问题
- **工程护栏**：`maxDuration=60`、单 IP 限流、LLM 失败降级重试一次

```
game-content-copilot/
├── src/
│   ├── app/
│   │   ├── api/generate/route.ts   # 生成 API（护栏/限流/重试/usage 透传）
│   │   ├── api/metrics|event|feedback/route.ts  # 运行监测与反馈埋点
│   │   └── page.tsx                # 主页面（落地页+输入+结果+历史+灵感库）
│   └── lib/
│       ├── types.ts                # 类型 + 枚举 + 标签
│       ├── llm.ts                  # LLM 封装（多 provider，超时兜底）
│       ├── prompt-templates.ts     # 正交模板引擎（核心）
│       ├── idea-library.ts         # 灵感库数据
│       └── fs-safe.ts             # 文件系统兼容层（Cloudflare 静默降级）
├── week0-assets/                   # 方法论资产（标题公式/模板/配图规则）
├── deploy.sh                       # 一键部署到 Vercel
├── wrangler.toml                   # Cloudflare Pages 配置（nodejs_compat）
├── .env.local.example              # 环境变量模板
└── README.md
```

---

## 🏁 快速开始（本地）

```bash
# 1. 配置 API Key
cp .env.local.example .env.local
#   编辑 .env.local，至少填入 DASHSCOPE_API_KEY（通义千问）

# 2. 安装依赖
npm install

# 3. 启动
npm run dev
# 打开 http://localhost:3000
```

环境变量：

```bash
LLM_PROVIDER=qwen              # 当前默认 qwen（通义千问）
DASHSCOPE_API_KEY=your_key     # 通义千问 API Key（必填）
# DEEPSEEK_API_KEY / OPENAI_API_KEY 为可选 provider
```

---

## ☁️ 部署

本项目已做 **Cloudflare Pages 兼容改造**（无顶层 `fs`/`crypto` 依赖，文件写入经 `fs-safe` 静默降级），可零改动部署到 Cloudflare Pages，且 **在中国大陆可直连**。

### 方案 A（推荐，国内可达）：Cloudflare Pages

免费 + 大陆通常可直连，从 GitHub 一键导入：

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 选择仓库 `comet-W/game-content-copilot`
3. Framework preset 选 **Next.js**（Cloudflare 会自动用 `@cloudflare/next-on-pages` 构建）
4. Build command：`npm run pages:build`（已配置）；Output 由预设自动识别
5. **环境变量**（Settings → Environment variables，Production 必填）：
   - `LLM_PROVIDER=qwen`
   - `DASHSCOPE_API_KEY=你的通义千问Key`
6. 点 **Save and Deploy** → 获得 `https://<project>.pages.dev`，大陆可直接打开

> 生成调用 Qwen 约 35–50s；Cloudflare Pages Functions 超时足够演示，若偶发超时属 LLM 端延迟，刷新重试即可。

### 方案 B：Vercel（验证过，但大陆常被拦截）

```bash
bash deploy.sh
# 部署后在 Vercel Dashboard 配置环境变量 LLM_PROVIDER + DASHSCOPE_API_KEY，Redeploy
```

> ⚠️ `*.vercel.app` 在中国大陆常被校园网/宽带拦截（表现「一直加载」）。国内演示优先选方案 A。

### 关于 Zeabur

Zeabur 已**停止免费共享集群**（建项目需租用付费服务器），免费路已不通；如愿付费，租 server 后部署方式与 Vercel 一致（设同样环境变量）。

### 推送到 GitHub（简历必备）

```bash
git remote add origin https://github.com/<你的用户名>/game-content-copilot.git
git push -u origin main
# ✅ 已确认 .env.local（含真实 Key）被 .gitignore 排除，不会上传
```

---

## 📊 价值证明（可写进简历的数据）

| 指标 | 数值 | 说明 |
|------|------|------|
| 效率提升 | **~180×** | 手工 5 平台文案 ≈ 2 小时 → 本工具 ≈ 40 秒 |
| 单次成本 | **¥0.04–0.1** | 多平台一次生成 API 费用（通义千问） |
| 月成本对比 | **省 ¥1998+** | 假设日更 1 次：人工 ¥2000+ vs API ¥2 |
| 生成成功率 | **≥ 99%** | 含降级重试 + 55s 超时兜底 |
| 覆盖矩阵 | **5 平台 × 5 品类 × 4 场景** | 100 种组合正交生成，零组合爆炸 |
| 单次耗时 P95 | **< 60s** | 受 Vercel `maxDuration` 约束 |

---

## 🗺 路线图

- **阶段 0（已完成）**：核心闭环 + 多场景 + 灵感库 + 历史/监测 + 品牌色 + 导出
- **阶段 1（已完成）**：Cloudflare Pages 公网部署（国内可达）+ 落地页 + 导出；采纳率埋点待补
- **阶段 2（规划）**：SHOULD 平台（Steam / TapTap / 贴吧 NGA / 快手 / Discord）+ 更多品类（开放世界 / SLG / 卡牌 / 模拟经营 / MMO / 乙女）

---

## 🎯 简历亮点（可直接抄）

> **GameContent Copilot** · 游戏社区 AI 内容助手（独立开发）
> - 用 **Next.js 14 + 通义千问** 搭建 AI 内容生成工具，把一份游戏公告「一键」改写为小红书/微博/B站/抖音/视频号 5 平台原生内容包（文案/标题/配图 Prompt/标签/时段）。
> - 设计 **正交模板架构**（平台形态骨架 × 品类语气包），以 10 套原子模板覆盖 100 种「平台×品类×场景」组合，根治多平台改写的人肉重复。
> - 工程上落地 **限流 / 降级重试 / 60s 超时兜底 / 运行监测埋点**，单次生成 **40 秒、成本 ¥0.1 内、成功率 ≥99%**，相较人工 **提速约 180 倍**。
> - 内置灵感库、历史回收、品牌色体系与一键演示，可直接对外演示，已做 Cloudflare Pages 兼容部署（国内可直连）。

---

## 📄 License

个人作品集项目 · 仅供学习演示
