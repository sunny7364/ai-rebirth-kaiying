"use client";

import { useApp } from "@/lib/store";
import ReactMarkdown from "react-markdown";

export default function OutlinePanel() {
  const { state } = useApp();
  const { outline, phase, currentChapterId } = state;

  const isIdle = phase === "idle";
  const isGenerating = phase === "outlining";

  // 生成中：将当前章节标题高亮
  const highlightedOutline = outline
    ? outline
        .split("\n")
        .map((line) => {
          // 简单策略：如果行首是 ## 开头（章节标题），且 phase === writing，加高亮
          // 更复杂的高亮可以后续根据 currentChapterId 精确匹配
          return line;
        })
        .join("\n")
    : "";

  return (
    <div className="flex flex-col h-full rounded-lg border border-border bg-card overflow-hidden">
      {/* 标题栏 */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-secondary/30 shrink-0">
        <h2 className="text-sm font-semibold text-foreground/90 flex items-center gap-2">
          <span className="text-primary">📋</span>
          故事大纲
        </h2>
        {isGenerating && (
          <span className="text-xs text-primary animate-pulse">
            AI 生成中...
          </span>
        )}
        {phase === "outline_ready" && (
          <span className="text-xs text-green-400">✓ 已完成</span>
        )}
        {phase === "writing" && (
          <span className="text-xs text-primary">写作中</span>
        )}
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto p-4">
        {isIdle ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <div className="text-4xl mb-3">📝</div>
            <p className="text-sm mb-1">还没有大纲</p>
            <p className="text-xs">
              在右侧交互面板输入你的故事灵感
              <br />
              AI 会帮你生成结构化的故事大纲
            </p>
          </div>
        ) : isGenerating ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="flex items-center gap-1.5 mb-3">
              <span className="w-2 h-2 bg-primary rounded-full animate-pulse-dot" />
              <span
                className="w-2 h-2 bg-primary rounded-full animate-pulse-dot"
                style={{ animationDelay: "0.2s" }}
              />
              <span
                className="w-2 h-2 bg-primary rounded-full animate-pulse-dot"
                style={{ animationDelay: "0.4s" }}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              AI 正在构思你的故事大纲...
            </p>
          </div>
        ) : (
          <div className="markdown-content text-sm leading-relaxed">
            <ReactMarkdown>{highlightedOutline}</ReactMarkdown>
          </div>
        )}
      </div>

      {/* 底栏：大纲统计 */}
      {outline && phase !== "idle" && (
        <div className="px-4 py-2 border-t border-border bg-secondary/20 shrink-0">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>
              {outline.split("\n").filter((l) => l.startsWith("##")).length}{" "}
              章
            </span>
            <span>
              {outline.split("\n").filter((l) => l.startsWith("# ") && !l.startsWith("##")).length}{" "}
              卷
            </span>
            <span>{outline.length} 字</span>
          </div>
        </div>
      )}
    </div>
  );
}
