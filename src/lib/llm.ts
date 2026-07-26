// LLM API 封装
// 支持 DeepSeek / 通义千问 / OpenAI 兼容接口
// MVP 阶段建议用国内模型（豆包/通义/DeepSeek），小红书/B站语气更准

export interface LLMConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface LLMUsage {
  prompt_tokens: number;
  completion_tokens: number;
}

export interface LLMResponse {
  text: string;
  usage: LLMUsage | null;
}

export function getLLMConfig(): LLMConfig {
  const provider = process.env.LLM_PROVIDER || "deepseek";

  const configs: Record<string, LLMConfig> = {
    deepseek: {
      apiKey: process.env.DEEPSEEK_API_KEY || "",
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
    },
    qwen: {
      apiKey: process.env.DASHSCOPE_API_KEY || process.env.LLM_API_KEY || "",
      baseUrl: process.env.LLM_BASE_URL || "https://dashscope.aliyuncs.com/compatible-mode/v1",
      model: process.env.LLM_MODEL || "qwen-plus",
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || "",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
  };

  return configs[provider] || configs.deepseek;
}

// 超时略小于 Vercel 的 maxDuration(60s)，确保超时能被捕获并归类为 "timeout"
const TIMEOUT_MS = 55_000;

export async function callLLM(
  systemPrompt: string,
  userPrompt: string,
  config?: LLMConfig
): Promise<LLMResponse> {
  const llmConfig = config || getLLMConfig();

  if (!llmConfig.apiKey) {
    throw new Error(
      `LLM API key not configured. Set ${llmConfig.baseUrl.includes("deepseek") ? "DEEPSEEK_API_KEY" : "API_KEY"} in .env.local`
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // 用 Promise.race 强制超时：部分环境下 undici 的 fetch 不响应 AbortController.signal，
    // 仅靠 signal 无法及时中断挂起的连接，会导致路由长时间挂起（实测可达 900s+）。
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("LLM_TIMEOUT")), TIMEOUT_MS)
    );
    const response = await Promise.race([
      fetch(`${llmConfig.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${llmConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: llmConfig.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 8000,
      }),
      signal: controller.signal,
      }),
      timeoutPromise,
    ]);

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`LLM API error (${response.status}): ${error}`);
    }

    const data = await response.json();
    const usage: LLMUsage | null = data.usage
      ? {
          prompt_tokens: data.usage.prompt_tokens ?? 0,
          completion_tokens: data.usage.completion_tokens ?? 0,
        }
      : null;

    return {
      text: data.choices?.[0]?.message?.content || "",
      usage,
    };
  } finally {
    clearTimeout(timer);
  }
}
