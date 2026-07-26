"use client";

import { useState, useEffect } from "react";
import type { GenerateRequest, GenerateResult, Platform, GameCategory, ContentType } from "@/lib/types";
import { PLATFORM_LABELS, CATEGORY_LABELS, PLATFORM_BRAND, CONTENT_TYPE_LABELS } from "@/lib/types";
import { IDEA_LIBRARY, ideaContentTypeLabel, type IdeaTemplate } from "@/lib/idea-library";

// 品类品牌色（用于品类按钮和结果区点缀）
const CATEGORY_COLORS: Record<GameCategory, { bg: string; text: string; border: string; light: string }> = {
  moba:     { bg: "bg-amber-600", text: "text-amber-600", border: "border-amber-600", light: "bg-amber-50" },
  erciyuan: { bg: "bg-pink-500", text: "text-pink-500", border: "border-pink-500", light: "bg-pink-50" },
  indie:    { bg: "bg-blue-600", text: "text-blue-600", border: "border-blue-600", light: "bg-blue-50" },
  fps:      { bg: "bg-orange-600", text: "text-orange-600", border: "border-orange-600", light: "bg-orange-50" },
  rpg:      { bg: "bg-purple-600", text: "text-purple-600", border: "border-purple-600", light: "bg-purple-50" },
};

// 平台品牌色完整版（含文字色、边框色、浅底色）
const PLATFORM_COLORS: Record<Platform, { bg: string; text: string; border: string; light: string }> = {
  xiaohongshu: { bg: "bg-xhs",       text: "text-xhs",       border: "border-xhs",       light: "bg-red-50" },
  weibo:       { bg: "bg-weibo",      text: "text-weibo",      border: "border-weibo",      light: "bg-red-50" },
  bilibili:    { bg: "bg-bili",       text: "text-bili",       border: "border-bili",       light: "bg-sky-50" },
  douyin:      { bg: "bg-douyin",     text: "text-douyin",     border: "border-douyin",     light: "bg-gray-100" },
  shipinhao:   { bg: "bg-shipinhao",  text: "text-shipinhao",  border: "border-shipinhao",  light: "bg-green-50" },
};

const ALL_PLATFORMS: Platform[] = Object.keys(PLATFORM_LABELS) as Platform[];
const ALL_CATEGORIES: GameCategory[] = Object.keys(CATEGORY_LABELS) as GameCategory[];
const ALL_CONTENT_TYPES: ContentType[] = Object.keys(CONTENT_TYPE_LABELS) as ContentType[];

// 内容场景色（用于结果区标签）
const CONTENT_TYPE_COLORS: Record<ContentType, string> = {
  version: "bg-blue-100 text-blue-700",
  daily: "bg-green-100 text-green-700",
  limited: "bg-orange-100 text-orange-700",
  collab: "bg-purple-100 text-purple-700",
};

const HISTORY_KEY = "gcc:history";
const MAX_HISTORY = 50;

interface HistoryItem {
  id: string;
  input: string;
  category: GameCategory;
  contentType: ContentType;
  result: GenerateResult;
  createdAt: string;
}

function loadHistory(): HistoryItem[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)));
  } catch {
    // 忽略写入失败（如隐私模式）
  }
}

export default function Home() {
  const [input, setInput] = useState("");
  const [platforms, setPlatforms] = useState<Platform[]>(["xiaohongshu", "weibo", "bilibili"]);
  const [category, setCategory] = useState<GameCategory>("indie");
  const [contentType, setContentType] = useState<ContentType>("version");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Platform>("xiaohongshu");

  // 历史记录
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // 运行监测
  const [showMetrics, setShowMetrics] = useState(false);
  const [metricsData, setMetricsData] = useState<any>(null);

  // 反馈
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackPlatform, setFeedbackPlatform] = useState<Platform | "">("");

  // 灵感库
  const [showIdeas, setShowIdeas] = useState(false);
  const [ideaFilter, setIdeaFilter] = useState<ContentType | "all">("all");

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const togglePlatform = (p: Platform) => {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  // 数据回收 - 被动信号埋点（fire-and-forget，失败静默）
  const trackEvent = (type: "copy" | "export", platform?: Platform) => {
    fetch("/api/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, platform, ts: Date.now() }),
      keepalive: true,
    }).catch(() => {});
  };

  // 核心生成逻辑（可被「生成」按钮与「一键演示」复用，避免闭包取到旧 state）
  const doGenerate = async (
    inputVal: string,
    platformsVal: Platform[],
    categoryVal: GameCategory,
    contentTypeVal: ContentType
  ) => {
    if (!inputVal.trim()) {
      setError("请粘贴版本公告或卖点文档");
      return;
    }
    if (platformsVal.length === 0) {
      setError("请至少选择一个平台");
      return;
    }

    setLoading(true);
    setError("");
    setFeedbackSent(false);

    try {
      const req: GenerateRequest = { input: inputVal, platforms: platformsVal, category: categoryVal, contentType: contentTypeVal };
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "生成失败");
      }

      const data: GenerateResult = await res.json();
      setResult(data);
      setActiveTab(platformsVal[0]);

      // 写入历史（本地持久化，刷新不丢）
      const item: HistoryItem = {
        id: data.metadata.id,
        input: inputVal,
        category: categoryVal,
        contentType: contentTypeVal,
        result: data,
        createdAt: new Date().toISOString(),
      };
      const next = [item, ...history.filter((h) => h.id !== item.id)].slice(0, MAX_HISTORY);
      setHistory(next);
      saveHistory(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成失败，请检查API配置");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = () => doGenerate(input, platforms, category, contentType);

  // 一键体验演示：预填独立游戏公告 + 默认平台/品类/场景，直接生成
  const runDemo = () => {
    const demoInput =
      "《星轨旅人》EA 抢先体验今日上线\n\n" +
      "- 手绘风格太空探索独立游戏，Steam 开启抢先体验，首发 6 折 ¥36。\n" +
      "- 核心玩法：驾驶自制飞船在程序生成的星系间穿梭，采集资源、结识外星伙伴、重建失落文明。\n" +
      "- 内容量：3 个星域、12 个主线任务、40+ 可解锁飞船部件、动态天气与昼夜系统。\n" +
      "- 特色：全程无战斗，强调治愈与探索；支持简体中文与手柄；BGM 由独立音乐人操刀。\n" +
      "- 开发者寄语：两个人做了两年，希望它能在你累的时候陪你静静看会儿星星。\n" +
      "- 限时：首发两周内购买送原声集 + 专属飞船涂装「极光」。";
    const demoPlatforms: Platform[] = ["xiaohongshu", "douyin", "bilibili"];
    const demoCategory: GameCategory = "indie";
    const demoContentType: ContentType = "version";
    setInput(demoInput);
    setPlatforms(demoPlatforms);
    setCategory(demoCategory);
    setContentType(demoContentType);
    setShowIdeas(false);
    setShowHistory(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    doGenerate(demoInput, demoPlatforms, demoCategory, demoContentType);
  };

  const copyToClipboard = (text: string, platform?: Platform) => {
    navigator.clipboard.writeText(text);
    if (platform) trackEvent("copy", platform);
  };

  // 把完整内容包编译为 Markdown（复制 / 导出复用）
  const buildMarkdown = () => {
    if (!result) return "";
    let md = `# ${CATEGORY_LABELS[category]} 内容包\n\n`;
    md += `> 生成时间：${new Date(result.metadata.generatedAt).toLocaleString("zh-CN")}\n\n`;

    md += `## AI 提取分析\n\n`;
    md += `### 版本卖点\n${result.analysis.sellingPoints.map((s) => `- ${s}`).join("\n")}\n\n`;
    md += `### 玩家利益点\n${result.analysis.playerBenefits.map((s) => `- ${s}`).join("\n")}\n\n`;
    md += `### 情感钩子\n${result.analysis.emotionalHooks.map((s) => `- ${s}`).join("\n")}\n\n`;

    md += `## 多平台文案\n\n`;
    result.contents.forEach((c) => {
      md += `### ${PLATFORM_LABELS[c.platform]}\n\n${c.copy}\n\n`;
      md += `**备选标题：**\n${c.titles.map((t) => `- [${t.clickScore}/5] ${t.text} _(${t.formulaName})_`).join("\n")}\n\n`;
      md += `**配图 Prompt：**\n${c.imagePrompts.map((p) => `- ${p.description}\n  \`${p.prompt}\``).join("\n")}\n\n`;
    });

    md += `## 话题标签\n\n`;
    md += `**大流量标签：** ${result.hashtags.bigTraffic.join(" ")}\n\n`;
    md += `**精准标签：** ${result.hashtags.precise.join(" ")}\n\n`;
    md += `**长尾标签：** ${result.hashtags.longTail.join(" ")}\n\n`;

    md += `## 推荐发布时段\n\n`;
    md += result.publishTimes.map((t) => `- **${t.time}**：${t.reason}`).join("\n") + "\n\n";

    md += `## 发布建议\n\n`;
    md += result.publishTips.map((t) => `- ${t.icon} ${t.text}`).join("\n") + "\n";
    return md;
  };

  const copyAllMarkdown = () => {
    const md = buildMarkdown();
    if (!md) return;
    navigator.clipboard.writeText(md);
    trackEvent("copy");
  };

  const exportMarkdown = () => {
    const md = buildMarkdown();
    if (!md) return;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `内容包-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    trackEvent("export");
  };

  const loadHistoryItem = (item: HistoryItem) => {
    setInput(item.input);
    setCategory(item.category);
    setContentType(item.contentType);
    setResult(item.result);
    setActiveTab(item.result.contents[0]?.platform || platforms[0]);
    setFeedbackSent(false);
    setShowHistory(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteHistoryItem = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    saveHistory(next);
  };

  // 灵感库：一键填入模板
  const useIdea = (idea: IdeaTemplate) => {
    setInput(idea.text);
    setContentType(idea.contentType);
    if (idea.category) setCategory(idea.category);
    setShowIdeas(false);
    setShowHistory(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => {
      const ta = document.querySelector("textarea");
      if (ta) (ta as HTMLTextAreaElement).focus();
    }, 100);
  };

  const submitFeedback = (sentiment: "up" | "down") => {
    if (!result) return;
    fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resultId: result.metadata.id,
        sentiment,
        platform: feedbackPlatform || undefined,
        ts: Date.now(),
      }),
      keepalive: true,
    }).catch(() => {});
    setFeedbackSent(true);
  };

  const fetchMetrics = async () => {
    try {
      const res = await fetch("/api/metrics");
      if (res.ok) setMetricsData(await res.json());
    } catch {
      // 忽略
    }
  };

  const activeContent = result?.contents.find((c) => c.platform === activeTab);

  const meta = result?.metadata;
  const totalTokens = meta?.usage ? meta.usage.promptTokens + meta.usage.completionTokens : 0;

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      {/* Hero 落地页 */}
      <section className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 rounded-2xl p-8 mb-6 text-white shadow-lg">
        <h1 className="text-3xl md:text-4xl font-bold leading-tight">
          把游戏公告，一键变成 5 大平台的爆款内容
        </h1>
        <p className="mt-3 text-indigo-100 max-w-2xl leading-relaxed">
          GameContent Copilot · 游戏社区 AI 内容助手：输入一段版本公告 / 日常活动 / 限时活动 / 联动赛事，
          自动生成多平台原生文案、标题、配图 Prompt、话题标签与发布策略。
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <span className="px-3 py-1.5 bg-white/15 rounded-full text-sm backdrop-blur">⚡ 40 秒出稿（人工 2 小时）</span>
          <span className="px-3 py-1.5 bg-white/15 rounded-full text-sm backdrop-blur">🌐 5 大平台原生改写</span>
          <span className="px-3 py-1.5 bg-white/15 rounded-full text-sm backdrop-blur">💰 单次 ≈ ¥0.06</span>
          <span className="px-3 py-1.5 bg-white/15 rounded-full text-sm backdrop-blur">🎮 5 大游戏品类</span>
        </div>
        <button
          onClick={runDemo}
          disabled={loading}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-white text-indigo-700 rounded-xl font-semibold hover:bg-indigo-50 transition disabled:opacity-60"
        >
          🚀 一键体验演示
        </button>
        <p className="mt-2 text-xs text-indigo-200">无需登录 · 零部署成本 · 内置示例一键跑通</p>
      </section>

      {/* Header（工具按钮） */}
      <header className="mb-6 flex items-center justify-end gap-2 flex-wrap">
        <button
          onClick={() => {
            setShowMetrics((v) => !v);
            if (!showMetrics) fetchMetrics();
          }}
          className="text-sm px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          📊 运行监测
        </button>
        <button
          onClick={() => setShowIdeas((v) => !v)}
          className="text-sm px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          💡 灵感库
        </button>
        <button
          onClick={() => setShowHistory((v) => !v)}
          className="text-sm px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          📜 历史 ({history.length})
        </button>
      </header>

      {/* 运行监测面板 */}
      {showMetrics && metricsData && (
        <section className="bg-gray-900 text-gray-100 rounded-xl p-5 mb-6 text-sm font-mono">
          <h2 className="text-base font-bold mb-3 text-white">📊 运行监测（今日 · UTC+8）</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <div className="text-gray-400">生成次数</div>
              <div className="text-xl font-bold">{metricsData.metrics.totalGenerations}</div>
            </div>
            <div>
              <div className="text-gray-400">总 tokens</div>
              <div className="text-xl font-bold">
                {metricsData.metrics.promptTokens + metricsData.metrics.completionTokens}
              </div>
            </div>
            <div>
              <div className="text-gray-400">估算成本</div>
              <div className="text-xl font-bold text-green-400">¥{metricsData.metrics.estCost.toFixed(4)}</div>
            </div>
            <div>
              <div className="text-gray-400">反馈数</div>
              <div className="text-xl font-bold">{metricsData.telemetry.feedbackCount}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-300">
            <span>复制 {metricsData.telemetry.events.copy || 0}</span>
            <span>导出 {metricsData.telemetry.events.export || 0}</span>
            <span>
              错误：
              {Object.entries(metricsData.metrics.errors).length === 0
                ? "无"
                : Object.entries(metricsData.metrics.errors)
                    .map(([k, v]) => `${k}:${v}`)
                    .join(" / ")}
            </span>
          </div>
        </section>
      )}

      {/* 历史记录面板 */}
      {showHistory && (
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 mb-6">
          <h2 className="text-base font-bold text-gray-900 mb-3">📜 历史记录（本地保存，最多 {MAX_HISTORY} 条）</h2>
          {history.length === 0 ? (
            <p className="text-sm text-gray-400">还没有生成记录。生成后会自动保存在此设备。</p>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                  <button
                    onClick={() => loadHistoryItem(h)}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="text-sm text-gray-800 truncate">{h.input.slice(0, 48) || "(空输入)"}</div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {CONTENT_TYPE_LABELS[h.contentType]} · {CATEGORY_LABELS[h.category]} · {new Date(h.createdAt).toLocaleString("zh-CN")}
                    </div>
                  </button>
                  <button
                    onClick={() => deleteHistoryItem(h.id)}
                    className="ml-3 text-xs text-red-500 hover:underline shrink-0"
                  >
                    删除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 灵感库面板 */}
      {showIdeas && (
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 mb-6">
          <h2 className="text-base font-bold text-gray-900 mb-1">💡 灵感库</h2>
          <p className="text-xs text-gray-400 mb-3">没灵感？挑一个场景模板，一键填入输入框直接生成。</p>
          <div className="flex gap-2 mb-3 flex-wrap">
            <button
              onClick={() => setIdeaFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                ideaFilter === "all" ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              全部
            </button>
            {ALL_CONTENT_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setIdeaFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                  ideaFilter === t ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {CONTENT_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
            {IDEA_LIBRARY.filter((i) => ideaFilter === "all" || i.contentType === ideaFilter).map((idea) => (
              <div key={idea.id} className="border border-gray-200 rounded-lg p-3 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-gray-800">{idea.title}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${CONTENT_TYPE_COLORS[idea.contentType]}`}>
                    {ideaContentTypeLabel(idea)}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-1.5">💡 {idea.hint}</p>
                <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                  {idea.text.length > 70 ? idea.text.slice(0, 70) + "…" : idea.text}
                </p>
                <button
                  onClick={() => useIdea(idea)}
                  className="mt-2 self-start text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                >
                  用这个 →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Input Section */}
      <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          粘贴游戏版本公告 / 卖点文档
        </label>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="在此粘贴版本更新公告、日常活动说明、限时活动规则、联动/赛事信息，或任何游戏相关文本..."
          className="w-full h-40 px-4 py-3 border border-gray-300 rounded-lg resize-y focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        />

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">内容场景</label>
          <div className="flex gap-2 flex-wrap">
            {ALL_CONTENT_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setContentType(t)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  contentType === t ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {CONTENT_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">游戏品类</label>
          <div className="flex gap-2">
            {ALL_CATEGORIES.map((c) => {
              const cc = CATEGORY_COLORS[c];
              return (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  category === c ? `${cc.bg} text-white` : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {CATEGORY_LABELS[c]}
              </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">目标平台</label>
          <div className="flex gap-2">
            {ALL_PLATFORMS.map((p) => (
              <button
                key={p}
                onClick={() => togglePlatform(p)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  platforms.includes(p)
                    ? `${PLATFORM_BRAND[p]} text-white`
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {PLATFORM_LABELS[p]}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          onClick={handleGenerate}
          disabled={loading || !input.trim()}
          className="mt-4 w-full py-3 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          {loading ? "生成中...（约30-90秒）" : "生成完整内容包"}
        </button>
      </section>

      {/* Results Section */}
      {result && (
        <>
          {/* 1. AI 提取分析 */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">
                <span className="mr-2">✨</span>AI 提取分析
                <span className={`ml-2 text-xs font-medium px-2 py-0.5 rounded-full ${CONTENT_TYPE_COLORS[result.metadata.contentType]}`}>
                  {CONTENT_TYPE_LABELS[result.metadata.contentType]}
                </span>
                <span className="ml-2 text-sm font-normal text-gray-400">
                  {CATEGORY_LABELS[result.metadata.category]} · {result.metadata.model}
                </span>
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={copyAllMarkdown}
                  className="text-sm px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                >
                  📋 复制全部
                </button>
                <button
                  onClick={exportMarkdown}
                  className="text-sm px-3 py-1.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition"
                >
                  📥 导出
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-blue-900 mb-3">版本卖点</h3>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.sellingPoints.map((s, i) => (
                    <span key={i} className="px-2.5 py-1 bg-white border border-blue-200 text-blue-800 rounded text-xs">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-green-900 mb-3">玩家利益点</h3>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.playerBenefits.map((s, i) => (
                    <span key={i} className="px-2.5 py-1 bg-white border border-green-200 text-green-800 rounded text-xs">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="bg-pink-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-pink-900 mb-3">情感钩子</h3>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.emotionalHooks.map((s, i) => (
                    <span key={i} className="px-2.5 py-1 bg-white border border-pink-200 text-pink-800 rounded text-xs">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 2. 多平台文案 */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              <span className="mr-2">💎</span>多平台文案
            </h2>

            <div className="flex gap-1 border-b border-gray-200 mb-4">
              {result.contents.map((c) => {
                const pc = PLATFORM_COLORS[c.platform];
                const isActive = activeTab === c.platform;
                return (
                <button
                  key={c.platform}
                  onClick={() => setActiveTab(c.platform)}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
                    isActive
                      ? `${pc.border} ${pc.text}`
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {PLATFORM_LABELS[c.platform]}
                </button>
                );
              })}
            </div>

            {activeContent && (
              <div className="space-y-6">
                {/* 平台品牌色头部 */}
                <div className={`flex items-center gap-2 pb-3 border-b-2 ${PLATFORM_COLORS[activeTab].border}`}>
                  <span className={`w-2.5 h-2.5 rounded-full ${PLATFORM_BRAND[activeTab]}`}></span>
                  <span className={`text-sm font-bold ${PLATFORM_COLORS[activeTab].text}`}>
                    {PLATFORM_LABELS[activeTab]}
                  </span>
                  <span className="text-xs text-gray-400">· {activeContent.copy.length} 字</span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-gray-700">文案正文</h3>
                    <button
                      onClick={() => copyToClipboard(activeContent.copy, activeContent.platform)}
                      className={`text-xs ${PLATFORM_COLORS[activeTab].text} hover:underline font-medium`}
                    >
                      复制
                    </button>
                  </div>
                  <div className={`bg-gray-50 rounded-lg p-4 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed border-l-4 ${PLATFORM_COLORS[activeTab].border}`}>
                    {activeContent.copy}
                  </div>
                </div>

                {activeContent.titles.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">备选标题（3个）</h3>
                    <div className="space-y-2">
                      {activeContent.titles.map((t, i) => (
                        <div key={i} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                          <div>
                            <span className="text-sm font-medium text-gray-800">{t.text}</span>
                            <span className="ml-2 text-xs text-gray-400">[{t.formulaName}]</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400">点击预估</span>
                            <span className="text-sm font-bold text-orange-500">{t.clickScore}/5</span>
                            <button
                              onClick={() => copyToClipboard(t.text, activeContent.platform)}
                              className={`text-xs ${PLATFORM_COLORS[activeTab].text} hover:underline`}
                            >
                              复制
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeContent.imagePrompts.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">配图 Prompt（Midjourney / 可灵）</h3>
                    <div className="space-y-2">
                      {activeContent.imagePrompts.map((p, i) => (
                        <div key={i} className="bg-gray-50 rounded-lg p-3">
                          <p className="text-xs text-gray-400 mb-1">{p.description}</p>
                          <p className="text-sm font-mono text-gray-700">{p.prompt}</p>
                          <button
                            onClick={() => copyToClipboard(p.prompt, activeContent.platform)}
                            className={`mt-1 text-xs ${PLATFORM_COLORS[activeTab].text} hover:underline`}
                          >
                            复制Prompt
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. 话题标签 - 三层结构 */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              <span className="mr-2">#️⃣</span>话题标签
            </h2>
            <div className="space-y-3">
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-blue-900 mb-2">大流量标签</h3>
                <div className="flex flex-wrap gap-2">
                  {result.hashtags.bigTraffic.map((s, i) => (
                    <span key={i} className="px-3 py-1.5 bg-white border border-blue-200 text-blue-800 rounded text-sm font-medium">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-green-900 mb-2">精准标签</h3>
                <div className="flex flex-wrap gap-2">
                  {result.hashtags.precise.map((s, i) => (
                    <span key={i} className="px-3 py-1.5 bg-white border border-green-200 text-green-800 rounded text-sm font-medium">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="bg-amber-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-amber-900 mb-2">长尾标签</h3>
                <div className="flex flex-wrap gap-2">
                  {result.hashtags.longTail.map((s, i) => (
                    <span key={i} className="px-3 py-1.5 bg-white border border-amber-200 text-amber-800 rounded text-sm font-medium">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 4. 推荐发布时段 */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              <span className="mr-2">⏰</span>推荐发布时段
            </h2>
            <div className="space-y-2">
              {result.publishTimes.map((t, i) => (
                <div key={i} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                  <span className="text-sm font-semibold text-gray-800">{t.time}</span>
                  <span className="text-sm text-gray-500">{t.reason}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 5. 发布建议 */}
          <section className="bg-yellow-50 rounded-xl border border-yellow-200 p-6">
            <h2 className="text-lg font-bold text-yellow-900 mb-4">
              <span className="mr-2">💡</span>发布建议
            </h2>
            <ul className="space-y-2">
              {result.publishTips.map((t, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                  <span className="text-base">{t.icon}</span>
                  <span>{t.text}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 数据回收 - 主动反馈 */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 mt-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <span className="text-sm font-medium text-gray-700">
                {feedbackSent ? "✅ 已收到反馈，谢谢！" : "这篇内容对你有帮助吗？"}
              </span>
              {!feedbackSent && (
                <div className="flex items-center gap-2">
                  <select
                    value={feedbackPlatform}
                    onChange={(e) => setFeedbackPlatform(e.target.value as Platform | "")}
                    className="text-sm border border-gray-300 rounded-lg px-2 py-1.5"
                  >
                    <option value="">选平台</option>
                    {result.contents.map((c) => (
                      <option key={c.platform} value={c.platform}>
                        {PLATFORM_LABELS[c.platform]}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => submitFeedback("up")}
                    className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition"
                  >
                    👍 有用
                  </button>
                  <button
                    onClick={() => submitFeedback("down")}
                    className="px-3 py-1.5 bg-gray-300 text-gray-800 rounded-lg text-sm hover:bg-gray-400 transition"
                  >
                    👎 没用
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Footer */}
      <footer className="mt-8 text-center text-xs text-gray-400">
        GameContent Copilot · v0.6 · 落地页 / 一键演示 / 多场景 / 灵感库 / 导出 / 监测 / 品牌色
        {meta?.cost != null && (
          <span className="ml-2 text-gray-500">
            · 本次 {totalTokens} tokens ≈ ¥{meta.cost.toFixed(4)}
          </span>
        )}
      </footer>
    </main>
  );
}
