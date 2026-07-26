// 数据回收（飞轮）后端（v0.3，Cloudflare 兼容版 v0.7）
// 被动信号：复制/导出事件；主动信号：👍👎 反馈
// 状态以文件持久化（data/telemetry-state.json）确保跨路由共享；
// 仅存事件类型/聚合，严禁写入用户输入原文或生成内容。
// 在无持久文件系统环境（Cloudflare Pages / Workers）自动静默降级。

import { readJson, writeJson, appendText, dataDir } from "./fs-safe";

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

const STATE_FILE = dataDir() + "/telemetry-state.json";
const LOG_FILE = dataDir() + "/telemetry.log";

function newState(): TelemetryState {
  return { events: {}, feedbacks: [] };
}

async function readState(): Promise<TelemetryState> {
  const s = (await readJson(STATE_FILE)) as TelemetryState | null;
  return s && typeof s === "object" && s.events && Array.isArray(s.feedbacks) ? s : newState();
}

async function writeState(s: TelemetryState): Promise<void> {
  await writeJson(STATE_FILE, s);
}

function appendLog(obj: unknown) {
  if (process.env.NODE_ENV === "production") return;
  void appendText(LOG_FILE, JSON.stringify(obj) + "\n");
}

export function recordEvent(type: string, meta: { platform?: string; ts?: number } = {}): void {
  void (async () => {
    try {
      const s = await readState();
      s.events[type] = (s.events[type] || 0) + 1;
      await writeState(s);
      appendLog({ kind: "event", type, platform: meta.platform, ts: meta.ts || Date.now() });
    } catch {
      /* 忽略 */
    }
  })();
}

export function recordFeedback(fb: FeedbackRecord): void {
  void (async () => {
    try {
      const s = await readState();
      s.feedbacks.push(fb);
      await writeState(s);
      appendLog({ kind: "feedback", ...fb });
    } catch {
      /* 忽略 */
    }
  })();
}

export async function getTelemetrySnapshot() {
  const s = await readState();
  return {
    events: { ...s.events },
    feedbackCount: s.feedbacks.length,
    recentFeedback: s.feedbacks.slice(-50),
  };
}
