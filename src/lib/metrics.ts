// 最小数据监测（v0.3）
// 只做三件事：①成本（token 消耗→估算¥）②错误计数（结构化）③生成计数
// 状态以文件持久化（data/metrics-state.json），确保跨路由共享；
// 生产环境（Vercel）FS 只读/临时 → 读写静默失败，依赖 Function Logs 兜底。

import fs from "fs";
import path from "path";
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

const DATA_DIR = path.join(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "metrics-state.json");
const LOG_FILE = path.join(DATA_DIR, "metrics.log");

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

function readState(): MetricsState {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const s = JSON.parse(raw) as MetricsState;
    if (s.date !== utc8DateKey()) return newState();
    return s;
  } catch {
    return newState();
  }
}

function writeState(s: MetricsState) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(s));
  } catch {
    // 生产环境 FS 只读，静默跳过
  }
}

function appendLog(obj: unknown) {
  if (process.env.NODE_ENV === "production") return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, JSON.stringify(obj) + "\n");
  } catch {
    // 忽略
  }
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function computeCost(usage: LLMUsage, model: string): number {
  const p = PRICE_PER_1K[model] || PRICE_PER_1K["qwen-plus"];
  return (usage.prompt_tokens / 1000) * p.in + (usage.completion_tokens / 1000) * p.out;
}

export function getMetricsSnapshot(): MetricsState {
  return readState();
}

// 返回本次生成的估算成本（元），供接口回传前端展示
export function recordGeneration(usage: LLMUsage, model: string): number {
  const cost = round4(computeCost(usage, model));
  const s = readState();
  s.totalGenerations += 1;
  s.promptTokens += usage.prompt_tokens;
  s.completionTokens += usage.completion_tokens;
  s.estCost = round4(s.estCost + cost);
  writeState(s);
  appendLog({ kind: "gen", model, ...usage, cost, ts: Date.now() });
  return cost;
}

export function recordError(type: string): void {
  const s = readState();
  s.errors[type] = (s.errors[type] || 0) + 1;
  writeState(s);
  appendLog({ kind: "err", type, ts: Date.now() });
}
