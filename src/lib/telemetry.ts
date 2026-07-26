// 数据回收（飞轮）后端（v0.3）
// 被动信号：复制/导出事件；主动信号：👍👎 反馈
// 状态以文件持久化（data/telemetry-state.json）确保跨路由共享；
// 仅存事件类型/聚合，严禁写入用户输入原文或生成内容。

import fs from "fs";
import path from "path";

export type FeedbackSentiment = "up" | "down";

export interface FeedbackRecord {
  resultId: string;
  sentiment: FeedbackSentiment;
  platform?: string;
  ts: number;
}

interface TelemetryState {
  events: Record<string, number>;
  feedbacks: FeedbackRecord[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "telemetry-state.json");
const LOG_FILE = path.join(DATA_DIR, "telemetry.log");

function newState(): TelemetryState {
  return { events: {}, feedbacks: [] };
}

function readState(): TelemetryState {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const s = JSON.parse(raw) as TelemetryState;
    return s && typeof s === "object" && s.events && Array.isArray(s.feedbacks) ? s : newState();
  } catch {
    return newState();
  }
}

function writeState(s: TelemetryState) {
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

export function recordEvent(type: string, meta: { platform?: string; ts?: number } = {}): void {
  const s = readState();
  s.events[type] = (s.events[type] || 0) + 1;
  writeState(s);
  appendLog({ kind: "event", type, platform: meta.platform, ts: meta.ts || Date.now() });
}

export function recordFeedback(fb: FeedbackRecord): void {
  const s = readState();
  s.feedbacks.push(fb);
  writeState(s);
  appendLog({ kind: "feedback", ...fb });
}

export function getTelemetrySnapshot() {
  const s = readState();
  return {
    events: { ...s.events },
    feedbackCount: s.feedbacks.length,
    recentFeedback: s.feedbacks.slice(-50),
  };
}
