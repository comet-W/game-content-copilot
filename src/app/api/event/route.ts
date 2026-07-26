import { NextRequest, NextResponse } from "next/server";
import { recordEvent } from "@/lib/telemetry";

// 数据回收 - 被动信号：复制 / 导出事件（不含用户输入或生成内容）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const type = body?.type;
    if (type !== "copy" && type !== "export") {
      return NextResponse.json({ ok: false, error: "invalid event type" }, { status: 400 });
    }
    recordEvent(type, { platform: body?.platform, ts: body?.ts });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
