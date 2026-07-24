"use client";

import React, { createContext, useContext, useReducer, useCallback } from "react";

// ============================================================
// 类型定义
// ============================================================

export type GenerationPhase =
  | "idle"           // 初始状态，等待用户输入
  | "outlining"      // AI 正在生成大纲
  | "outline_ready"  // 大纲生成完毕，等待用户确认
  | "writing"        // AI 正在逐段生成章节
  | "paused"         // 用户打断，等待新指令
  | "completed";     // 当前章节生成完毕

export interface OutlineNode {
  id: string;
  title: string;
  level: number;       // 1=卷, 2=章, 3=节
  summary: string;     // 一句话摘要
  status: "pending" | "current" | "done";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
}

export interface ChapterSegment {
  id: string;
  content: string;
  order: number;
  status: "streaming" | "complete" | "pending";
}

export interface AppState {
  // 大纲
  outline: string;                    // Markdown 格式的完整大纲
  outlineNodes: OutlineNode[];        // 解析后的结构化节点
  currentChapterId: string | null;    // 当前正在生成的章节 ID

  // 章节内容
  chapterContent: string;             // 当前章节的完整文本
  chapterSegments: ChapterSegment[];  // 逐段内容
  chapterTitle: string;

  // 交互
  messages: ChatMessage[];

  // 状态
  phase: GenerationPhase;
  isLoading: boolean;

  // 上下文记忆（用于 AI 连续生成）
  storyContext: string;               // 累积的故事上下文摘要
}

// ============================================================
// Actions
// ============================================================

type Action =
  | { type: "SET_PHASE"; phase: GenerationPhase }
  | { type: "SET_LOADING"; isLoading: boolean }
  | { type: "SET_OUTLINE"; outline: string; nodes: OutlineNode[] }
  | { type: "UPDATE_OUTLINE"; outline: string }
  | { type: "SET_CURRENT_CHAPTER"; chapterId: string; title: string }
  | { type: "APPEND_SEGMENT"; segment: ChapterSegment }
  | { type: "UPDATE_LAST_SEGMENT"; content: string }
  | { type: "COMPLETE_LAST_SEGMENT" }
  | { type: "SET_CHAPTER_CONTENT"; content: string }
  | { type: "ADD_MESSAGE"; message: ChatMessage }
  | { type: "UPDATE_STORY_CONTEXT"; context: string }
  | { type: "RESET" };

// ============================================================
// 初始状态
// ============================================================

const initialState: AppState = {
  outline: "",
  outlineNodes: [],
  currentChapterId: null,
  chapterContent: "",
  chapterSegments: [],
  chapterTitle: "",
  messages: [],
  phase: "idle",
  isLoading: false,
  storyContext: "",
};

// ============================================================
// Reducer
// ============================================================

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "SET_PHASE":
      return { ...state, phase: action.phase };

    case "SET_LOADING":
      return { ...state, isLoading: action.isLoading };

    case "SET_OUTLINE":
      return {
        ...state,
        outline: action.outline,
        outlineNodes: action.nodes,
        phase: "outline_ready",
        isLoading: false,
      };

    case "UPDATE_OUTLINE":
      return { ...state, outline: action.outline };

    case "SET_CURRENT_CHAPTER":
      return {
        ...state,
        currentChapterId: action.chapterId,
        chapterTitle: action.title,
        chapterContent: "",
        chapterSegments: [],
        phase: "writing",
      };

    case "APPEND_SEGMENT":
      return {
        ...state,
        chapterSegments: [
          ...state.chapterSegments,
          action.segment,
        ],
        chapterContent: state.chapterContent + action.segment.content,
      };

    case "UPDATE_LAST_SEGMENT":
      {
        const segments = [...state.chapterSegments];
        const last = segments[segments.length - 1];
        if (last) {
          segments[segments.length - 1] = { ...last, content: action.content };
        }
        // Rebuild chapterContent from segments
        const fullContent = segments.map((s) => s.content).join("");
        return {
          ...state,
          chapterSegments: segments,
          chapterContent: fullContent,
        };
      }

    case "COMPLETE_LAST_SEGMENT":
      {
        const segments = [...state.chapterSegments];
        const last = segments[segments.length - 1];
        if (last) {
          segments[segments.length - 1] = {
            ...last,
            status: "complete",
          };
        }
        return { ...state, chapterSegments: segments };
      }

    case "SET_CHAPTER_CONTENT":
      return { ...state, chapterContent: action.content };

    case "ADD_MESSAGE":
      return {
        ...state,
        messages: [...state.messages, action.message],
      };

    case "UPDATE_STORY_CONTEXT":
      return { ...state, storyContext: action.context };

    case "RESET":
      return initialState;

    default:
      return state;
  }
}

// ============================================================
// Context
// ============================================================

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  // 便捷方法
  setPhase: (phase: GenerationPhase) => void;
  setOutline: (outline: string, nodes: OutlineNode[]) => void;
  startChapter: (chapterId: string, title: string) => void;
  appendSegment: (content: string, status?: ChapterSegment["status"]) => void;
  addMessage: (role: ChatMessage["role"], content: string) => void;
  reset: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const setPhase = useCallback(
    (phase: GenerationPhase) => dispatch({ type: "SET_PHASE", phase }),
    []
  );

  const setOutline = useCallback(
    (outline: string, nodes: OutlineNode[]) =>
      dispatch({ type: "SET_OUTLINE", outline, nodes }),
    []
  );

  const startChapter = useCallback(
    (chapterId: string, title: string) =>
      dispatch({ type: "SET_CURRENT_CHAPTER", chapterId, title }),
    []
  );

  const appendSegment = useCallback(
    (content: string, status: ChapterSegment["status"] = "streaming") => {
      const segment: ChapterSegment = {
        id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        content,
        order: 0, // will be derived from array length
        status,
      };
      dispatch({ type: "APPEND_SEGMENT", segment });
    },
    []
  );

  const addMessage = useCallback(
    (role: ChatMessage["role"], content: string) => {
      const message: ChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role,
        content,
        timestamp: Date.now(),
      };
      dispatch({ type: "ADD_MESSAGE", message });
    },
    []
  );

  const reset = useCallback(() => dispatch({ type: "RESET" }), []);

  return (
    <AppContext.Provider
      value={{
        state,
        dispatch,
        setPhase,
        setOutline,
        startChapter,
        appendSegment,
        addMessage,
        reset,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx)
    throw new Error("useApp must be used within <AppProvider>");
  return ctx;
}

// ============================================================
// Markdown 大纲解析工具
// ============================================================

/**
 * 解析 Markdown 大纲为结构化节点列表
 * 支持的格式：
 *   # 第一卷：重生归来
 *   ## 第一章：血染的回忆
 *   ### 第一幕：死亡
 */
export function parseOutline(input: string): OutlineNode[] {
  const lines = input.split("\n").filter((l) => l.trim());
  const nodes: OutlineNode[] = [];
  let idCounter = 0;

  for (const line of lines) {
    const match = line.match(/^(#{1,3})\s+(.+)$/);
    if (!match) continue;

    const level = match[1].length; // 1, 2, or 3
    const title = match[2].trim();

    nodes.push({
      id: `node-${idCounter++}`,
      title,
      level,
      summary: "",
      status: "pending",
    });
  }

  return nodes;
}
