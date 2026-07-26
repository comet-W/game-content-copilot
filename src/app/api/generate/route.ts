import { NextRequest, NextResponse } from "next/server";
import { callLLM, getLLMConfig } from "@/lib/llm";
import { buildSystemPrompt } from "@/lib/prompt-templates";
import { recordGeneration, recordError } from "@/lib/metrics";
import type {
  GenerateRequest,
  PlatformContent,
  GenerateResult,
  Platform,
  InputAnalysis,
  HashtagStrategy,
  PublishTimeSlot,
  PublishTip,
  ContentType,
} from "@/lib/types";

// 生成唯一 ID：优先用 Web Crypto 全局（Cloudflare Workers / 现代 Node 均支持），
// 避免引入 Node 专属的 "crypto" 模块（Workers 无该模块会在模块加载时崩溃）。
function uuid(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Vercel serverless 超时前置修复：生成约 35-40s，默认 10s 必超时，须显式放宽到 60s
export const maxDuration = 60;

// 输入长度护栏：直接保护成本监测的意义，防止超长文本 token 爆炸/超时
const MAX_INPUT = 6000;

// ===== 可靠性硬门槛（v0.4 达标 B 级灰度门禁）=====
// 速率限制：单 IP 每分钟上限，防止 LLM 按量计费被刷爆成本
const RATE_WINDOW = 60_000;
const RATE_MAX = 8;
const rateStore = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "local";
}

function rateLimit(ip: string): boolean {
  const now = Date.now();
  const hits = (rateStore.get(ip) || []).filter((t) => now - t < RATE_WINDOW);
  if (hits.length >= RATE_MAX) {
    rateStore.set(ip, hits);
    return false;
  }
  hits.push(now);
  rateStore.set(ip, hits);
  return true;
}

// 降级重试：LLM 非超时类错误重试 1 次（超时重试无意义，直接失败）
async function callLLMWithRetry(
  system: string,
  user: string,
  config: any,
  retries = 1
): Promise<{ text: string; usage: any }> {
  try {
    return await callLLM(system, user, config);
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === "AbortError" || err.message === "LLM_TIMEOUT");
    if (retries > 0 && !isTimeout) {
      return callLLMWithRetry(system, user, config, retries - 1);
    }
    throw err;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateRequest = await request.json();
    const { input, platforms, category, contentType } = body;

    // 速率限制：单 IP 每分钟上限，防止成本被刷爆
    const clientIp = getClientIp(request);
    if (!rateLimit(clientIp)) {
      return NextResponse.json(
        { error: `请求过于频繁，请 ${Math.ceil(RATE_WINDOW / 1000)} 秒后再试` },
        { status: 429 }
      );
    }

    if (!input || !platforms || !category || !contentType) {
      return NextResponse.json(
        { error: "Missing required fields: input, platforms, category, contentType" },
        { status: 400 }
      );
    }

    if (input.length > MAX_INPUT) {
      return NextResponse.json(
        { error: `输入过长（${input.length} 字），请控制在 ${MAX_INPUT} 字以内以控制成本` },
        { status: 400 }
      );
    }

    const llmConfig = getLLMConfig();
    const systemPrompt = buildSystemPrompt(category, platforms, contentType as ContentType);
    const contentTypeHint = contentType === "version" ? "版本公告/卖点文档" : "游戏内容素材";
    const userPrompt = `请分析以下游戏${contentTypeHint}，生成完整内容包：\n\n${input}`;

    try {
      const { text: rawResponse, usage } = await callLLMWithRetry(systemPrompt, userPrompt, llmConfig);

      // 健壮的 JSON 解析：LLM 可能把 JSON 包在 markdown 代码块里
      let jsonStr = rawResponse.trim();
      if (jsonStr.startsWith("```")) {
        jsonStr = jsonStr.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      }
      const firstBrace = jsonStr.indexOf("{");
      const lastBrace = jsonStr.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
      }

      let parsed: any;
      try {
        parsed = JSON.parse(jsonStr);
      } catch (parseErr) {
        console.error("JSON parse failed. Raw response length:", rawResponse.length);
        console.error("Raw response tail:", rawResponse.slice(-200));
        throw new Error(
          `LLM 返回的 JSON 格式错误（可能因输出过长被截断）。请重试，或减少选择平台数量。`
        );
      }

      // 解析 AI 提取分析（兼容 LLM 可能省略 version 前缀的字段名）
      const a = parsed.analysis || {};
      const analysis: InputAnalysis = {
        sellingPoints: a.versionSellingPoints || a.sellingPoints || [],
        playerBenefits: a.playerBenefits || [],
        emotionalHooks: a.emotionalHooks || [],
      };

      // 解析三平台内容（只保留用户选择的平台）
      const allContents: PlatformContent[] = (parsed.contents || []).map(
        (c: any, i: number) => ({
          platform: c.platform as Platform,
          copy: c.copy || "",
          titles: (c.titles || []).map((t: any, j: number) => {
            const rawName = t.formulaName || "";
            const formulaName = /^F\d+$/.test(rawName.trim()) ? "" : rawName;
            return {
              text: t.text || "",
              formulaId: `F${String(j + 1).padStart(3, "0")}`,
              formulaName,
              clickScore: t.clickScore || 3,
            };
          }),
          imagePrompts: (c.imagePrompts || []).map((p: any) => ({
            prompt: p.prompt || "",
            platform: c.platform as Platform,
            description: p.description || "",
          })),
        })
      );
      const contents = allContents.filter((c) => platforms.includes(c.platform));

      // 解析三层标签
      const hashtags: HashtagStrategy = {
        bigTraffic: parsed.hashtags?.bigTraffic || [],
        precise: parsed.hashtags?.precise || [],
        longTail: parsed.hashtags?.longTail || [],
      };

      // 解析发布时间
      const publishTimes: PublishTimeSlot[] = parsed.publishTimes || [];

      // 解析发布建议
      const publishTips: PublishTip[] = (parsed.publishTips || []).map(
        (t: any) => ({
          icon: t.icon || "💡",
          text: t.text || "",
        })
      );

      // 记录监测（成本 + 计数）；usage 为 null 时不计成本
      const cost = usage ? recordGeneration(usage, llmConfig.model) : 0;
      const resultId = uuid();

      const result: GenerateResult = {
        analysis,
        contents,
        hashtags,
        publishTimes,
        publishTips,
        metadata: {
          id: resultId,
          category,
          contentType: contentType as ContentType,
          inputLength: input.length,
          generatedAt: new Date().toISOString(),
          model: llmConfig.model,
          usage: usage
            ? { promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens }
            : undefined,
          cost,
        },
      };

      return NextResponse.json(result);
    } catch (err) {
      const type = classifyError(err);
      recordError(type);
      console.error(`[generation] failed type=${type}`, err);
      const msg =
        type === "timeout"
          ? "生成超时，请稍后重试或减少平台数量"
          : type === "json_parse_error"
            ? "LLM 返回格式异常（可能输出被截断），请重试或减少平台数量"
            : err instanceof Error
              ? err.message
              : "生成失败";
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  } catch (error) {
    console.error("Generate API error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

function classifyError(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === "AbortError" || err.message === "LLM_TIMEOUT") return "timeout";
    if (err.message.includes("JSON")) return "json_parse_error";
    if (err.message.includes("LLM API error")) return "llm_api_error";
  }
  return "unknown";
}
