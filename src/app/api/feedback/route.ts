import { NextRequest, NextResponse } from "next/server";
import { recordFeedback, type FeedbackSentiment } from "@/lib/telemetry";

// 数据回收 - 主动信号：👍👎 反馈（仅存 resultId + 情感 + 平台，不含内容）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { resultId, sentiment, platform, ts } = body || {};
    if (!resultId || (sentiment !== "up" && sentiment !== "down")) {
      return NextResponse.json({ ok: false, error: "invalid feedback" }, { status: 400 });
    }
    recordFeedback({
      resultId,
      sentiment: sentiment as FeedbackSentiment,
      platform,
      ts: ts || Date.now(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
