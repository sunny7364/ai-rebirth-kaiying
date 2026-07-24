// ============================================================
// ⚠️ 重点文件 2/3 — AI API 配置与客户端
// ============================================================
// 本文件封装了与 AI API 的通信逻辑。
// 当前为 DeepSeek API 接入预留，使用 OpenAI 兼容的 Chat Completions 格式。
//
// 接入 DeepSeek API 步骤：
//   1. 获取 API Key: https://platform.deepseek.com/
//   2. 设置环境变量 DEEPSEEK_API_KEY=<your-key>
//   3. 本文件中的 API_BASE_URL 默认指向 DeepSeek 官方 endpoint
//   4. 也可通过 DEEPSEEK_BASE_URL 覆盖（如有代理/自定义 endpoint）
//
// DeepSeek API 文档: https://platform.deepseek.com/api-docs
// DeepSeek 兼容 OpenAI SDK，可直接使用 fetch 调用
// ============================================================

// ============================================================
// 配置项 —— 请在此处修改 API 配置
// ============================================================

/**
 * DeepSeek API 配置
 *
 * 方式一（推荐）：设置环境变量
 *   DEEPSEEK_API_KEY=sk-xxxxxx
 *   DEEPSEEK_BASE_URL=https://api.deepseek.com  （可选，默认即为此值）
 *   DEEPSEEK_MODEL=deepseek-chat                  （可选）
 *
 * 方式二：直接修改以下常量（不推荐，会暴露密钥到代码仓库）
 */
const API_CONFIG = {
  /** API 地址 — 兼容 OpenAI 格式的 endpoint */
  baseUrl:
    process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",

  /** API Key — 优先读环境变量 */
  apiKey: process.env.DEEPSEEK_API_KEY || "",

  /** 模型名称 — DeepSeek 当前主力模型 */
  model: process.env.DEEPSEEK_MODEL || "deepseek-chat",

  /** 请求超时（毫秒） */
  timeout: 120_000,

  /** 最大重试次数 */
  maxRetries: 2,
};

// ============================================================
// 类型定义（兼容 OpenAI Chat Completions 格式）
// ============================================================

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stream?: boolean;
  stop?: string[];
}

export interface ChatCompletionChoice {
  index: number;
  message: { role: string; content: string };
  finish_reason: string;
}

export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// ============================================================
// 核心函数：非流式请求
// ============================================================

/**
 * 发送 Chat Completion 请求（非流式）
 *
 * @param messages   - 消息数组
 * @param options    - 生成参数覆盖
 * @returns          完整的 API 响应
 */
export async function chatCompletion(
  messages: ChatMessage[],
  options?: Partial<Pick<ChatCompletionRequest, "temperature" | "max_tokens" | "top_p">>,
): Promise<ChatCompletionResponse> {
  const body: ChatCompletionRequest = {
    model: API_CONFIG.model,
    messages,
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.max_tokens ?? 2048,
    top_p: options?.top_p ?? 0.9,
    frequency_penalty: 0.3,   // 降低重复
    presence_penalty: 0.1,    // 增加多样性
    stream: false,
  };

  const response = await fetch(`${API_CONFIG.baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_CONFIG.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(API_CONFIG.timeout),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `AI API 请求失败 (${response.status}): ${errorText}`,
    );
  }

  return response.json();
}

// ============================================================
// 核心函数：流式请求（用于章节逐段生成）
// ============================================================

/**
 * 创建流式 Chat Completion 请求
 *
 * 返回一个 ReadableStream，通过 ReadableStreamDefaultReader 读取
 * 每段数据是 SSE 格式: "data: {...json...}\n\n"
 *
 * 使用方式：
 *   const stream = await createStream(messages, options);
 *   const reader = stream.getReader();
 *   // 在循环中读取 reader.read()
 *
 * @param messages  - 消息数组
 * @param options   - 生成参数覆盖
 * @returns         Response 对象，body 可读流
 */
export async function createStream(
  messages: ChatMessage[],
  options?: Partial<Pick<ChatCompletionRequest, "temperature" | "max_tokens" | "top_p">>,
): Promise<Response> {
  const body: ChatCompletionRequest = {
    model: API_CONFIG.model,
    messages,
    temperature: options?.temperature ?? 0.8,
    max_tokens: options?.max_tokens ?? 4096,
    top_p: options?.top_p ?? 0.95,
    frequency_penalty: 0.3,
    presence_penalty: 0.1,
    stream: true,
  };

  const response = await fetch(`${API_CONFIG.baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_CONFIG.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(API_CONFIG.timeout),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `AI API 流式请求失败 (${response.status}): ${errorText}`,
    );
  }

  return response;
}

// ============================================================
// 流式响应解析工具
// ============================================================

/**
 * 解析 SSE 流中的一行数据
 *
 * DeepSeek API 流式返回格式（兼容 OpenAI）：
 *   data: {"id":"...","object":"chat.completion.chunk","choices":[{"delta":{"content":"文"},"index":0}]}
 *   data: [DONE]
 */
export function parseSSELine(line: string): string | null {
  const trimmed = line.trim();

  // 跳过空行和注释
  if (!trimmed || trimmed.startsWith(":")) return null;

  // 检测结束信号
  if (trimmed === "data: [DONE]") return "[DONE]";

  // 解析 JSON
  if (trimmed.startsWith("data: ")) {
    try {
      const json = JSON.parse(trimmed.slice(6));
      const delta = json.choices?.[0]?.delta?.content;
      return delta || null;
    } catch {
      // 忽略解析失败的行（可能是分片传输）
      return null;
    }
  }

  return null;
}

/**
 * 从流式 Response 中逐块读取文本
 *
 * 使用 ReadableStream async iterator 实现
 * 这是一个 Generator 函数，方便在前端组件中使用 for await...of 消费
 */
export async function* streamText(
  response: Response,
): AsyncGenerator<string, void, undefined> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Response body is not readable");

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // 解码 chunk 并拼接到缓冲区
      buffer += decoder.decode(value, { stream: true });

      // 按行分割
      const lines = buffer.split("\n");
      // 最后一行可能不完整，保留到下次处理
      buffer = lines.pop() || "";

      for (const line of lines) {
        const result = parseSSELine(line);
        if (result === "[DONE]") return;
        if (result) yield result;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

// ============================================================
// 请求取消控制器
// ============================================================

/**
 * 创建可取消的流式请求
 * 返回 { response, abort } — 调用 abort() 可以中断生成
 */
export function createCancellableStream(
  messages: ChatMessage[],
  options?: Partial<Pick<ChatCompletionRequest, "temperature" | "max_tokens" | "top_p">>,
): { responsePromise: Promise<Response>; abort: () => void } {
  const controller = new AbortController();

  const responsePromise = (async () => {
    const body: ChatCompletionRequest = {
      model: API_CONFIG.model,
      messages,
      temperature: options?.temperature ?? 0.8,
      max_tokens: options?.max_tokens ?? 4096,
      top_p: options?.top_p ?? 0.95,
      frequency_penalty: 0.3,
      presence_penalty: 0.1,
      stream: true,
    };

    const response = await fetch(
      `${API_CONFIG.baseUrl}/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${API_CONFIG.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `AI API 请求失败 (${response.status}): ${errorText}`,
      );
    }

    return response;
  })();

  return {
    responsePromise,
    abort: () => controller.abort(),
  };
}

// ============================================================
// 配置验证
// ============================================================

/**
 * 检查 API Key 是否已配置
 * 在应用启动时或每次请求前调用
 */
export function validateConfig(): { valid: boolean; message: string } {
  if (!API_CONFIG.apiKey || API_CONFIG.apiKey.trim() === "") {
    return {
      valid: false,
      message:
        "⚠️ DeepSeek API Key 未配置。请在 .env.local 中设置 DEEPSEEK_API_KEY=sk-xxxxxx",
    };
  }
  return { valid: true, message: "✅ API 配置正常" };
}
