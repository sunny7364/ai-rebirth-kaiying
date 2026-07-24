"use client";

import { useApp } from "@/lib/store";
import { useEffect, useRef, useState } from "react";

export default function ChapterPanel() {
  const { state } = useApp();
  const { chapterContent, chapterTitle, phase, chapterSegments, isLoading } =
    state;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);

  // 自动滚动到底部（生成新内容时）
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chapterContent]);

  const isIdle = phase === "idle" || phase === "outlining" || phase === "outline_ready";
  const isWriting = phase === "writing";

  // 将章节文本分段渲染（按 \n\n 分段）
  const paragraphs = chapterContent
    ? chapterContent.split("\n\n").filter((p) => p.trim())
    : [];

  return (
    <div className="flex flex-col h-full rounded-lg border border-border bg-card overflow-hidden">
      {/* 标题栏 */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-secondary/30 shrink-0">
        <h2 className="text-sm font-semibold text-foreground/90 flex items-center gap-2">
          <span className="text-primary">📖</span>
          章节内容
          {chapterTitle && (
            <span className="text-muted-foreground font-normal">
              — {chapterTitle}
            </span>
          )}
        </h2>
        {isWriting && (
          <span className="flex items-center gap-1.5 text-xs text-primary animate-pulse">
            <span className="w-1.5 h-1.5 bg-primary rounded-full" />
            生成中
          </span>
        )}
        {phase === "completed" && (
          <span className="text-xs text-green-400">✓ 本章完成</span>
        )}
      </div>

      {/* 内容区 */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        {isIdle ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <div className="text-4xl mb-3">✍️</div>
            <p className="text-sm mb-1">还没有章节内容</p>
            <p className="text-xs">
              先生成大纲，然后在右侧交互面板
              <br />
              告诉 AI 你想从哪一章开始
            </p>
          </div>
        ) : paragraphs.length === 0 && isWriting ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="text-4xl mb-3">🪄</div>
            <p className="text-sm text-muted-foreground">
              AI 正在构思第一章...
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {paragraphs.map((para, idx) => {
              const segment = chapterSegments.find(
                (s) => s.content === para || chapterContent.indexOf(para) !== -1,
              );
              const isStreaming =
                segment?.status === "streaming" &&
                idx === paragraphs.length - 1;

              return (
                <div
                  key={idx}
                  className={`group relative rounded-md p-3 transition-colors hover:bg-secondary/20 ${
                    isStreaming
                      ? "border-l-2 border-primary/60 bg-secondary/10"
                      : ""
                  }`}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {para}
                    {isStreaming && (
                      <span className="inline-block w-1.5 h-4 bg-primary ml-0.5 animate-pulse rounded-sm align-text-bottom" />
                    )}
                  </p>

                  {/* 段落操作按钮（hover 显示） */}
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                    <button
                      className="text-xs px-2 py-0.5 rounded bg-secondary/80 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                      title="编辑此段"
                      onClick={() =>
                        setEditingSegmentId(
                          editingSegmentId === `para-${idx}`
                            ? null
                            : `para-${idx}`,
                        )
                      }
                    >
                      编辑
                    </button>
                    <button
                      className="text-xs px-2 py-0.5 rounded bg-secondary/80 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                      title="从此段重写"
                    >
                      重写
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 底栏：统计信息 */}
      {chapterContent && (
        <div className="px-4 py-2 border-t border-border bg-secondary/20 shrink-0">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>{chapterContent.length} 字</span>
            <span>{paragraphs.length} 段</span>
            <span>
              {state.chapterSegments.filter((s) => s.status === "complete")
                .length !== 0
                ? `${state.chapterSegments.filter((s) => s.status === "complete").length} 段已完成`
                : ""}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
