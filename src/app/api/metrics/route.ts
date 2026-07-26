import { NextResponse } from "next/server";
import { getMetricsSnapshot } from "@/lib/metrics";
import { getTelemetrySnapshot } from "@/lib/telemetry";

// 运行监测面板数据源：成本/错误/计数（监测）+ 事件/反馈（回收）
export const dynamic = "force-dynamic";

export async function GET() {
  const [metrics, telemetry] = await Promise.all([
    getMetricsSnapshot(),
    getTelemetrySnapshot(),
  ]);
  return NextResponse.json({ metrics, telemetry });
}
