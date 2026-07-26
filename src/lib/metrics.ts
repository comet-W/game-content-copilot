// 最小数据监测（v0.3，Cloudflare 兼容版 v0.7）
// 只做三件事：①成本（token 消耗→估算¥）②错误计数（结构化）③生成计数
// 状态以文件持久化（data/metrics-state.json），确保跨路由共享；
// 在无持久文件系统环境（Cloudflare Pages / Workers）自动静默降级，不影响主流程。

import { readJson, writeJson, appendText, dataDir } from "./fs-safe";
import type { LLMUsage } from "./llm";

export interface MetricsState {
  date: string; // UTC+8 自然日 YYYY-MM-DD
  totalGenerations: number;
  promptTokens: number;
  completionTokens: number;
  estCost: number; // 元
  errors: Record<string, number>;
}

// 各模型单价（元 / 1K tokens），公开价格近似值
const PRICE_PER_1K: Record<string, { in: number; out: number }> = {
  "qwen-plus": { in: 0.004, out: 0.012 },
  "qwen-max": { in: 0.02, out: 0.06 },
  "qwen-turbo": { in: 0.002, out: 0.006 },
  "deepseek-chat": { in: 0.001, out: 0.002 },
  "gpt-4o-mini": { in: 0.005, out: 0.015 },
};

const STATE_FILE = dataDir() + "/metrics-state.json";
const LOG_FILE = dataDir() + "/metrics.log";

function utc8DateKey(d = new Date()): string {
  return new Date(d.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function newState(): MetricsState {
  return {
    date: utc8DateKey(),
    totalGenerations: 0,
    promptTokens: 0,
    completionTokens: 0,
    estCost: 0,
    errors: {},
  };
}

async function readState(): Promise<MetricsState> {
  const s = (await readJson(STATE_FILE)) as MetricsState | null;
  if (!s || typeof s !== "object" || s.date !== utc8DateKey()) return newState();
  return s;
}

async function writeState(s: MetricsState): Promise<void> {
  await writeJson(STATE_FILE, s);
}

function appendLog(obj: unknown) {
  if (process.env.NODE_ENV === "production") return;
  void appendText(LOG_FILE, JSON.stringify(obj) + "\n");
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function computeCost(usage: LLMUsage, model: string): number {
  const p = PRICE_PER_1K[model] || PRICE_PER_1K["qwen-plus"];
  return (usage.prompt_tokens / 1000) * p.in + (usage.completion_tokens / 1000) * p.out;
}

export async function getMetricsSnapshot(): Promise<MetricsState> {
  return await readState();
}

// 返回本次生成的估算成本（元），供接口回传前端展示；持久化尽力而为，不阻塞主流程。
export function recordGeneration(usage: LLMUsage, model: string): number {
  const cost = round4(computeCost(usage, model));
  void (async () => {
    try {
      const s = await readState();
      s.totalGenerations += 1;
      s.promptTokens += usage.prompt_tokens;
      s.completionTokens += usage.completion_tokens;
      s.estCost = round4(s.estCost + cost);
      await writeState(s);
      appendLog({ kind: "gen", model, ...usage, cost, ts: Date.now() });
    } catch {
      /* 忽略持久化失败 */
    }
  })();
  return cost;
}

export function recordError(type: string): void {
  void (async () => {
    try {
      const s = await readState();
      s.errors[type] = (s.errors[type] || 0) + 1;
      await writeState(s);
      appendLog({ kind: "err", type, ts: Date.now() });
    } catch {
      /* 忽略 */
    }
  })();
}
