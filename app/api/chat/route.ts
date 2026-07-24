// ============================================================
// ⚠️ 重点文件 3/3 — AI Chat API Route
// ============================================================
// Next.js API Route，作为前端和 DeepSeek API 之间的中间层。
//
// 职责：
//   1. 接收前端的生成请求（大纲 / 章节 / 对话）
//   2. 构建对应的 Prompt（调用 lib/prompts.ts 中的模板）
//   3. 转发到 DeepSeek API（调用 lib/ai.ts 中的客户端）
//   4. 将流式响应透传给前端
//
// 端点：POST /api/chat
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import {
  OUTLINE_SYSTEM_PROMPT,
  CHAPTER_SYSTEM_PROMPT,
  CHAT_SYSTEM_PROMPT,
  outlineUserPrompt,
  chapterUserPrompt,
  buildMessages,
  isInterruption,
  extractInstruction,
} from "@/lib/prompts";
import { createStream, chatCompletion, validateConfig } from "@/lib/ai";
import type { ChatMessage } from "@/lib/ai";

// ============================================================
// 请求体类型
// ============================================================

type RequestMode = "outline" | "chapter" | "chat";

interface ChatRequest {
  mode: RequestMode;

  // 大纲模式
  inspiration?: string;
  style?: string;
  protagonist?: string;
  length?: "short" | "medium" | "long";

  // 章节模式
  outline?: string;
  currentChapter?: string;
  previousContent?: string;
  userInstruction?: string;

  // 对话模式
  message?: string;

  // 历史消息（多轮对话）
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

// ============================================================
// POST 处理器
// ============================================================

export async function POST(request: NextRequest) {
  try {
    // 1. 验证 API 配置
    const configCheck = validateConfig();
    if (!configCheck.valid) {
      return NextResponse.json(
        { error: configCheck.message },
        { status: 500 },
      );
    }

    // 2. 解析请求
    const body: ChatRequest = await request.json();
    const { mode } = body;

    if (!mode) {
      return NextResponse.json(
        { error: "缺少必填字段 'mode'（可选值: outline | chapter | chat）" },
        { status: 400 },
      );
    }

    // 3. 根据模式构建 Prompt 并调用 API
    switch (mode) {
      case "outline":
        return handleOutline(body);
      case "chapter":
        return handleChapter(body);
      case "chat":
        return handleChat(body);
      default:
        return NextResponse.json(
          { error: `未知 mode: ${mode}` },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("[/api/chat] 错误:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "未知服务器错误",
      },
      { status: 500 },
    );
  }
}

// ============================================================
// 模式处理器
// ============================================================

/**
 * 大纲生成模式
 *
 * 输入：用户的灵感、风格偏好
 * 输出：结构化 Markdown 大纲（非流式，因为大纲通常较短）
 */
async function handleOutline(body: ChatRequest) {
  const {
    inspiration = "",
    style,
    protagonist,
    length,
  } = body;

  if (!inspiration) {
    return NextResponse.json(
      { error: "大纲模式需要提供 'inspiration' 字段" },
      { status: 400 },
    );
  }

  const userMessage = outlineUserPrompt({
    inspiration,
    style,
    protagonist,
    length,
  });

  const messages: ChatMessage[] = [
    { role: "system", content: OUTLINE_SYSTEM_PROMPT },
    { role: "user", content: userMessage },
  ];

  // 大纲使用非流式请求（内容较短，流式收益不大）
  const response = await chatCompletion(messages, {
    temperature: 0.7,
    max_tokens: 4096,
  });

  const content = response.choices?.[0]?.message?.content || "";

  return NextResponse.json({
    success: true,
    mode: "outline",
    content,
    usage: response.usage,
  });
}

/**
 * 章节生成模式
 *
 * 输入：大纲、当前章节信息、前文、可选的用户打断指令
 * 输出：流式文本，逐 token 返回
 */
async function handleChapter(body: ChatRequest) {
  const {
    outline = "",
    currentChapter = "",
    previousContent = "",
    userInstruction,
    style,
  } = body;

  const userMessage = chapterUserPrompt({
    outline,
    currentChapter,
    previousContent,
    instruction: userInstruction,
    style,
  });

  const messages: ChatMessage[] = [
    { role: "system", content: CHAPTER_SYSTEM_PROMPT },
    { role: "user", content: userMessage },
  ];

  // 章节使用流式请求，让前端可以逐字展示
  const response = await createStream(messages, {
    temperature: 0.8,
    max_tokens: 4096,
  });

  // 透传流式响应
  return new NextResponse(response.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

/**
 * 对话模式
 *
 * 输入：用户的消息、历史对话
 * 输出：AI 的文本回复
 */
async function handleChat(body: ChatRequest) {
  const { message = "", history = [] } = body;

  if (!message) {
    return NextResponse.json(
      { error: "对话模式需要提供 'message' 字段" },
      { status: 400 },
    );
  }

  // 判断用户消息类型，决定是否需要打断提示
  const isInterrupt = isInterruption(message);
  let userMessage = message;

  if (isInterrupt) {
    // 打上打断标记，让章节生成器可以识别
    userMessage = `[打断指令] ${extractInstruction(message)}`;
  }

  const messages = buildMessages(CHAT_SYSTEM_PROMPT, userMessage, history);

  const response = await chatCompletion(messages as ChatMessage[], {
    temperature: 0.7,
    max_tokens: 1024,
  });

  const content = response.choices?.[0]?.message?.content || "";

  return NextResponse.json({
    success: true,
    mode: "chat",
    content,
    isInterrupt,   // 前端可用此字段判断是否需要触发章节重生成
    usage: response.usage,
  });
}

// ============================================================
// GET 处理器（健康检查）
// ============================================================

export async function GET() {
  const configCheck = validateConfig();
  return NextResponse.json({
    status: configCheck.valid ? "ok" : "not_configured",
    message: configCheck.message,
    model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
  });
}
