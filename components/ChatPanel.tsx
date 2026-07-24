"use client";

import { useApp } from "@/lib/store";
import { useState, useRef, useEffect, useCallback } from "react";
import { parseOutline } from "@/lib/store";
import type { OutlineNode } from "@/lib/store";

// ============================================================
// 快捷操作按钮
// ============================================================

const QUICK_ACTIONS = [
  { label: "生成大纲", icon: "📋", action: "请根据我提供的灵感，生成完整的重生流爽文大纲" },
  { label: "继续写", icon: "▶️", action: "继续写下一段" },
  { label: "加爽点", icon: "⚡", action: "这一段不够爽，加入打脸反转的情节" },
  { label: "加对话", icon: "💬", action: "减少叙述，多用对话推进剧情" },
  { label: "写钩子", icon: "🪝", action: "在这个段落结尾加一个悬念钩子" },
  { label: "本章结束", icon: "✅", action: "这一章写完了，请生成章末钩子并结束" },
];

// ============================================================
// ChatPanel 组件
// ============================================================

export default function ChatPanel() {
  const {
    state,
    dispatch,
    setPhase,
    setOutline,
    startChapter,
    addMessage,
  } = useApp();

  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.messages]);

  // ============================================================
  // 生成大纲
  // ============================================================

  const generateOutline = useCallback(
    async (userInput: string) => {
      setPhase("outlining");
      addMessage("user", userInput);
      addMessage("assistant", "正在构思你的故事大纲...");

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "outline",
            inspiration: userInput,
            style: "暴爽碾压",
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "生成失败");
        }

        const outline = data.content;
        const nodes = parseOutline(outline);

        // 替换最后一条"构思中"消息
        dispatch({
          type: "ADD_MESSAGE",
          message: {
            id: `msg-${Date.now()}`,
            role: "assistant",
            content: "大纲已生成！请查看左侧面板。你可以：\n- 编辑大纲内容\n- 告诉我从哪一章开始写\n- 提出修改意见",
            timestamp: Date.now(),
          },
        });

        setOutline(outline, nodes);
      } catch (error) {
        addMessage(
          "assistant",
          `生成失败：${error instanceof Error ? error.message : "未知错误"}`,
        );
        setPhase("idle");
      }
    },
    [setPhase, addMessage, setOutline, dispatch],
  );

  // ============================================================
  // 流式生成章节内容
  // ============================================================

  const generateChapter = useCallback(
    async (chapterTitle: string, instruction?: string) => {
      if (!state.outline) return;

      setPhase("writing");
      if (instruction) {
        addMessage("user", instruction);
      }

      // 如果还没设置当前章节，先设置
      if (!state.currentChapterId) {
        const chapterNode = state.outlineNodes.find(
          (n) => n.level === 2 && n.status === "pending",
        );
        if (chapterNode) {
          startChapter(chapterNode.id, chapterNode.title);
        } else {
          startChapter("ch1", chapterTitle || "第一章");
        }
      }

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "chapter",
            outline: state.outline,
            currentChapter: state.chapterTitle || chapterTitle,
            previousContent: state.chapterContent,
            userInstruction: instruction,
            style: "干净利落的爽文风",
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "生成失败");
        }

        // 读取流式响应
        const reader = res.body?.getReader();
        if (!reader) throw new Error("无法读取响应流");

        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        // 创建初始 segment
        const segmentId = `seg-${Date.now()}`;
        dispatch({
          type: "APPEND_SEGMENT",
          segment: {
            id: segmentId,
            content: "",
            order: state.chapterSegments.length,
            status: "streaming",
          },
        });

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const payload = line.slice(6);

            if (payload === "[DONE]") {
              dispatch({ type: "COMPLETE_LAST_SEGMENT" });
              setPhase("completed");
              addMessage("assistant", "这一段写完了。要继续、修改，还是开始下一段？");
              return;
            }

            try {
              const json = JSON.parse(payload);
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) {
                accumulated += delta;
                dispatch({
                  type: "UPDATE_LAST_SEGMENT",
                  content: accumulated,
                });
              }
            } catch {
              // 忽略解析失败的块
            }
          }
        }
      } catch (error) {
        addMessage(
          "assistant",
          `生成失败：${error instanceof Error ? error.message : "未知错误"}`,
        );
        setPhase("outline_ready");
      }
    },
    [
      state,
      setPhase,
      startChapter,
      addMessage,
      dispatch,
    ],
  );

  // ============================================================
  // 普通对话
  // ============================================================

  const sendChatMessage = useCallback(
    async (message: string) => {
      addMessage("user", message);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "chat",
            message,
            history: state.messages.slice(-10).map((m) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            })),
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "请求失败");
        }

        addMessage("assistant", data.content);

        // 如果检测到打断指令，自动触发章节重生成
        if (data.isInterrupt && state.phase === "writing") {
          // 不自动重写，等待用户确认
          addMessage(
            "assistant",
            "我注意到你可能想调整写作方向。要我现在根据你的新指令重写吗？",
          );
        }
      } catch (error) {
        addMessage(
          "assistant",
          `请求失败：${error instanceof Error ? error.message : "未知错误"}`,
        );
      }
    },
    [addMessage, state.messages, state.phase],
  );

  // ============================================================
  // 提交处理
  // ============================================================

  const handleSubmit = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isProcessing) return;

    setInput("");
    setIsProcessing(true);

    try {
      // 判断用户意图
      if (state.phase === "idle") {
        // 任何输入在 idle 阶段都触发大纲生成
        await generateOutline(trimmed);
      } else if (
        state.phase === "outline_ready" ||
        state.phase === "completed"
      ) {
        // 大纲就绪后，判断是开始写还是修改大纲
        if (
          trimmed.includes("开始写") ||
          trimmed.includes("写第") ||
          trimmed.includes("第一章") ||
          trimmed.includes("继续写")
        ) {
          await generateChapter(trimmed);
        } else {
          await sendChatMessage(trimmed);
        }
      } else if (state.phase === "writing") {
        // 写作中 —— 这是打断场景
        await generateChapter(state.chapterTitle, trimmed);
      } else {
        await sendChatMessage(trimmed);
      }
    } finally {
      setIsProcessing(false);
    }
  }, [input, isProcessing, state.phase, state.chapterTitle, generateOutline, generateChapter, sendChatMessage]);

  // ============================================================
  // 键盘事件
  // ============================================================

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // ============================================================
  // 渲染
  // ============================================================

  return (
    <div className="flex flex-col h-full rounded-lg border border-border bg-card overflow-hidden">
      {/* 标题栏 */}
      <div className="flex items-center px-4 py-2.5 border-b border-border bg-secondary/30 shrink-0">
        <h2 className="text-sm font-semibold text-foreground/90 flex items-center gap-2">
          <span className="text-primary">💬</span>
          创作搭档
        </h2>
      </div>

      {/* 对话区 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {state.messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <div className="text-4xl mb-3">🤝</div>
            <p className="text-sm mb-1">你好，我是你的创作搭档</p>
            <p className="text-xs mb-4">
              输入你的故事灵感，我会帮你：
              <br />
              ① 生成结构化大纲
              <br />
              ② 逐段写作章节内容
              <br />
              ③ 你可以随时打断我，调整方向
            </p>
            <div className="text-xs text-muted-foreground/60 italic">
              试试输入：&ldquo;一个顶级杀手重生回到高中时代，
              <br />
              凭借前世记忆逆天改命&rdquo;
            </div>
          </div>
        ) : (
          state.messages.map((msg) => (
            <div
              key={msg.id}
              className={`animate-fade-in ${
                msg.role === "user"
                  ? "flex justify-end"
                  : msg.role === "system"
                    ? "flex justify-center"
                    : "flex justify-start"
              }`}
            >
              {msg.role === "system" ? (
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                  {msg.content}
                </span>
              ) : (
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                    msg.role === "user"
                      ? "bg-primary/20 text-foreground"
                      : "bg-secondary/50 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 快捷操作区 */}
      {state.phase !== "idle" && (
        <div className="px-3 py-2 border-t border-border flex flex-wrap gap-1.5 shrink-0">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              className="text-xs px-2.5 py-1 rounded-full bg-secondary/50 text-muted-foreground hover:bg-primary/20 hover:text-foreground transition-colors border border-border hover:border-primary/50"
              onClick={() => setInput(action.action)}
              disabled={isProcessing}
            >
              <span className="mr-1">{action.icon}</span>
              {action.label}
            </button>
          ))}
        </div>
      )}

      {/* 输入区 */}
      <div className="p-3 border-t border-border bg-secondary/20 shrink-0">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              state.phase === "idle"
                ? "输入你的故事灵感..."
                : state.phase === "writing"
                  ? "随时输入指令调整方向（Enter 发送）..."
                  : "告诉 AI 你想做什么..."
            }
            className="flex-1 bg-input text-sm text-foreground placeholder-muted-foreground rounded-md px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-primary border border-border min-h-[44px] max-h-[120px]"
            rows={2}
            disabled={isProcessing}
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isProcessing}
            className="self-end px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0"
          >
            {isProcessing ? (
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-current rounded-full animate-pulse-dot" />
              </span>
            ) : (
              "发送"
            )}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1.5">
          Enter 发送 · Shift+Enter 换行 · 可随时在生成过程中输入指令打断 AI
        </p>
      </div>
    </div>
  );
}
