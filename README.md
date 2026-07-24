# 🔥 重生之 AI 写手 — 爽文创作工坊

> AI 驱动的重生流爽文协作创作工具。用户可以随时打断 AI 生成过程，实现真正的"人机共创"。

---

## 一、解决的问题

### 现有 AI 写作工具的痛点
- **回合制交互**：输入 prompt → 等待输出 → 读结果 → 不满意重新来
- **缺乏控制感**：用户无法在生成中途调整方向
- **AI "自顾自"地写**：偏离用户意图后只能重头开始

### 本产品的核心差异
**允许用户随时随地打断并干预创作过程。**

- 右侧对话面板始终开放，写到哪里不满意，直接说
- AI 收到指令后立即调整后续生成策略，不从头开始
- 更接近"和一个人类写手讨论着写"的体验

---

## 二、目标用户

**网文中腰部作者** — 有故事灵感但需要 AI 辅助完成结构化创作，尤其擅长重生流爽文品类。

---

## 三、产品形态

三面板实时协作文本编辑器：

```
┌──────────────────────────┬──────────────────┐
│   ① 提纲面板（左上）      │                  │
│   结构化 Markdown 大纲    │   ③ 创作搭档     │
│                          │   （右侧）       │
├──────────────────────────┤   对话式交互      │
│   ② 章节面板（左下）      │   随时打断       │
│   流式逐段生成正文        │   控制方向       │
└──────────────────────────┴──────────────────┘
```

---

## 四、运行说明

### 前置要求
- Node.js >= 18
- npm >= 9

### 安装与启动

```bash
# 1. 进入项目目录
cd ai-rebirth-novel

# 2. 安装依赖
npm install

# 3. 配置 DeepSeek API Key
cp .env.local.example .env.local
# 编辑 .env.local，将 DEEPSEEK_API_KEY 替换为你的 API Key
# 获取 Key: https://platform.deepseek.com/

# 4. 启动开发服务器
npm run dev

# 5. 打开浏览器访问
# http://localhost:3000
```

### 生产构建

```bash
npm run build
npm start
```

---

## 五、技术栈

| 层次 | 选型 | 说明 |
|------|------|------|
| 框架 | Next.js 14 (App Router) | React 全栈框架 |
| 语言 | TypeScript | 类型安全 |
| 样式 | Tailwind CSS | 原子化 CSS |
| AI | DeepSeek API（OpenAI 兼容格式） | Chat Completions + SSE 流式 |
| 部署 | Vercel / 任意 Node.js 环境 | 一键部署 |

---

## 六、项目结构

```
ai-rebirth-novel/
├── app/
│   ├── globals.css              # 全局样式 + Markdown 样式
│   ├── layout.tsx               # 根布局
│   ├── page.tsx                 # 主页面（三面板布局）⭐
│   └── api/chat/
│       └── route.ts             # AI API Route ⚠️重点
├── components/
│   ├── OutlinePanel.tsx         # 提纲面板（左上）
│   ├── ChapterPanel.tsx         # 章节内容面板（左下）
│   └── ChatPanel.tsx            # 交互面板（右侧）⭐
├── lib/
│   ├── store.ts                 # 全局状态管理 ⭐
│   ├── prompts.ts               # Prompt Engineering 模板 ⚠️重点
│   ├── ai.ts                    # AI API 客户端封装 ⚠️重点
│   └── utils.ts                 # 工具函数
├── .env.local.example           # 环境变量示例
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

⚠️ **重点文件说明**：
- `lib/prompts.ts` — 所有 AI 角色的 System Prompt 和 User Prompt 模板
- `lib/ai.ts` — DeepSeek API 客户端封装（支持流式和非流式）
- `app/api/chat/route.ts` — Next.js API Route，前端和 AI API 的中间层

---

## 七、核心用户路径

```
用户打开页面
  → 在右侧交互面板输入故事灵感（如"顶级杀手重生回到高中"）
    → AI 在左上提纲面板生成结构化 Markdown 大纲
      → 用户审核大纲，输入"从第一章开始写"
        → AI 在左下章节面板逐段流式生成第一章
          → 生成过程中用户在右侧输入"主角性格更腹黑一点"
            → AI 立即调整后续段落风格，继续生成
              → 本章完成，用户可继续或导出
```

---

## 八、AI 角色设计

产品中 AI 扮演三层角色：

| 角色 | 职责 | Prompt 文件位置 |
|------|------|----------------|
| **大纲规划师** | 将灵感扩展为结构化 Markdown 大纲 | `lib/prompts.ts` → `OUTLINE_SYSTEM_PROMPT` |
| **章节写手** | 逐段流式生成正文，响应打断指令 | `lib/prompts.ts` → `CHAPTER_SYSTEM_PROMPT` |
| **创作搭档** | 对话式回答创作问题，提供建议 | `lib/prompts.ts` → `CHAT_SYSTEM_PROMPT` |

---

## 九、完成度标注

### ✅ 真实可用
- 三面板实时布局（提纲 + 章节 + 交互）
- 输入灵感 → AI 生成结构化 Markdown 大纲
- 大纲 Markdown 渲染展示（含章/卷统计）
- 逐段流式生成章节正文（SSE 实时展示）
- 用户随时输入指令调整生成方向（打断机制）
- 快捷操作按钮（加爽点 / 加对话 / 写钩子 / 本章结束）
- 对话历史记录

### ⚠️ 使用 Mock / 预设
- 无（全部通过 API 实时生成）

### ❌ 未完成
- 大纲编辑保存（当前只能查看，不能直接编辑 Markdown 源码）
- 段落级编辑和重写（按钮已放置，功能待实现）
- 多章节管理（当前仅支持单章编写流程）
- 全文导出功能
- 用户登录 / 持久化存储
- 移动端适配
- 大纲节点高亮（写到哪里亮哪里）

### 🔜 下一步优先级
1. **大纲内联编辑**：允许在提纲面板直接编辑 Markdown 源码
2. **段落级重写**：点击段落旁边的"重写"按钮，仅重写该段
3. **多章节管理**：支持在章节之间切换、查看已完成的章节
4. **全文导出**：导出为 Markdown / TXT 文件

---

## 十、实际投入时间

（待填写）

---

## 十一、AI 辅助开发说明

本项目使用 Claude Code 进行 AI 辅助开发：

- **架构设计**：产品框架、三面板布局、状态管理方案由 AI 参与讨论和设计
- **代码生成**：全部源文件由 AI 生成初稿，人工审查和调整
- **Prompt Engineering**：AI 协助设计三层角色的 System Prompt 和 User Prompt 模板
- **API 集成**：AI 协助封装 DeepSeek API 客户端（OpenAI 兼容格式 + SSE 流式解析）

开发过程中的人工工作重点：
- 审查 Prompt 模板的合理性和输出质量
- 调整交互逻辑（特别是打断机制的状态流转）
- 验证流式响应的解析正确性
- 检查 UI 细节和用户体验
