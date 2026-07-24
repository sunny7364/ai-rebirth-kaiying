"use client";

import { AppProvider } from "@/lib/store";
import OutlinePanel from "@/components/OutlinePanel";
import ChapterPanel from "@/components/ChapterPanel";
import ChatPanel from "@/components/ChatPanel";

// ============================================================
// 三面板布局结构
// ============================================================
// ┌──────────────────────────────┬──────────────────────────┐
// │     ① 提纲面板               │                          │
// │     （左 40%）                │                          │
// │                              │     ③ 交互面板           │
// ├──────────────────────────────┤     （右 30%）            │
// │                              │                          │
// │     ② 章节内容面板            │                          │
// │     （左 60%）                │                          │
// │                              │                          │
// └──────────────────────────────┴──────────────────────────┘

function StudioLayout() {
  return (
    <div className="h-screen flex flex-col bg-background">
      {/* 顶部标题栏 */}
      <header className="h-11 border-b border-border bg-card flex items-center justify-between px-4 shrink-0 select-none">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔥</span>
          <h1 className="text-sm font-bold text-foreground/90 tracking-wide">
            重生之 AI 写手
          </h1>
          <span className="text-[10px] text-muted-foreground bg-secondary/50 px-2 py-0.5 rounded-full">
            爽文创作工坊
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span>重生流</span>
          <span className="w-px h-3 bg-border" />
          <span>逐段生成</span>
          <span className="w-px h-3 bg-border" />
          <span>随时打断</span>
        </div>
      </header>

      {/* 主内容区 */}
      <main className="flex-1 flex gap-0 overflow-hidden">
        {/* 左侧面板组（提纲 + 章节） */}
        <div className="flex-[7] flex flex-col gap-0 p-2 pr-1">
          {/* ① 提纲面板 — 上 40% */}
          <div className="flex-[4] min-h-0 pb-1">
            <OutlinePanel />
          </div>
          {/* ② 章节内容面板 — 下 60% */}
          <div className="flex-[6] min-h-0 pt-1">
            <ChapterPanel />
          </div>
        </div>

        {/* ③ 右侧交互面板 — 30% */}
        <div className="flex-[3] p-2 pl-1 min-w-[320px]">
          <ChatPanel />
        </div>
      </main>
    </div>
  );
}

// ============================================================
// 根组件
// ============================================================

export default function Home() {
  return (
    <AppProvider>
      <StudioLayout />
    </AppProvider>
  );
}
