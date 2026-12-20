# huis302-skills

> **by [huis302](https://github.com/huis302)** · 面向真实创作者与效率实践者的开源 **Agent Skills** 合集  
> 全部基于真实工作流打磨沉淀 · 零臃肿依赖 · 开箱即用 · 持续更新

这里是 **huis302** 的个人开源 Agent Skills 总仓库。每一个 Skill 都来自真实自媒体与 AI 自动化生产实战，可直接装进 **Antigravity、Claude Code、Codex、Cursor** 等支持标准 `SKILL.md` 规范的 AI 编程 / 写作助手。

> ⭐ **建议直接 Star 本仓库**：后续新打磨出的实战 Skill 都会持续追加到 `skills/` 目录下，一次收藏即可长期跟进。

---

## Skills 总目录

| # | Skill | 一句话说明 | 依赖 | 文档 |
| :---: | :--- | :--- | :---: | :---: |
| **01** | **`writing-habit-distiller`** | **个人改稿习惯沉淀 & 去 AI 味写作飞轮**：静默锁 `v0` 原稿 → 精确字句 Diff + AI 深度语义去噪 → 沉淀四卡风格 DNA（`style_profile.md` + `style_memory.json`）→ 反哺后续写稿彻底去 AI 味 | Node.js 18+（零第三方依赖） | [使用说明](./skills/writing-habit-distiller/README.md) · [SKILL.md](./skills/writing-habit-distiller/SKILL.md) |
| **02** | **`huis302-blueprint-learner`** | **极简费曼蓝图自学器**：问大领域自动出「总览路线页 + 多张可互相点击跳转专题页」，问单概念出极简单页；采用「外层清爽少字 + 点开深潜抽屉零跳步讲透 + 动手微互动」，离线可用并附同名 Markdown | Node.js 18+（零第三方依赖） | [使用说明](./skills/huis302-blueprint-learner/README.md) · [SKILL.md](./skills/huis302-blueprint-learner/SKILL.md) |

*(更多来自真实工作流的效率与创作 Skills 持续打磨中……)*

---

## 快速安装

### 方式 1：使用 `skills` CLI 一键安装（支持多款 AI 助手）

```bash
npx skills add huis302/huis302-skills
```

### 方式 2：克隆后按需软链接（推荐，后续 `git pull` 一键同步更新）

```bash
# 1. 克隆合集仓到本地任意位置
git clone https://github.com/huis302/huis302-skills.git ~/huis302-skills

# 2. 链接到全局 Skills 目录（以 Antigravity 为例；按需替换为你想启用的 skill 名）
mkdir -p ~/.gemini/config/skills
ln -sfn ~/huis302-skills/skills/writing-habit-distiller \
  ~/.gemini/config/skills/writing-habit-distiller
```

> **其他客户端路径参考**：
> - **单项目工作区**：链接或复制到项目根目录 `.agents/skills/<skill-name>`
> - **Claude Code**：链接或复制到 `~/.claude/skills/<skill-name>`
> - **Codex**：链接或复制到 `~/.codex/skills/<skill-name>`

### 后续更新

```bash
cd ~/huis302-skills && git pull
```

---

## 仓库结构

```text
huis302-skills/
├── README.md                                  # 合集总览（本文件）
├── LICENSE                                    # MIT 开源协议
├── .gitignore
└── skills/
    ├── writing-habit-distiller/               # #01 改稿习惯沉淀与去 AI 味系统
    │   ├── SKILL.md                           # Agent 核心主流程
    │   ├── README.md                          # 详细使用文档与 CLI 速查
    │   ├── scripts/
    │   │   └── habit_distiller.mjs            # 零依赖本地 Diff / 幂等沉淀 / 渲染引擎
    │   └── references/
    │       ├── distillation_rubric.md         # 四卡 DNA 提炼与去噪红线
    │       ├── workbench_architecture.md      # 实时静默改稿工作台 / SaaS 架构蓝图
    │       └── style_profile_template.md      # 标准 style_profile.md 模板
    └── huis302-blueprint-learner/             # #02 蓝图自学器（全局蓝图 + 清单 + 关联 + 路径）
        ├── SKILL.md                           # 四步吃透陌生概念主流程
        ├── README.md                          # 安装与使用示例
        ├── scripts/
        │   └── render_blueprint.mjs           # 零依赖 JSON → 交互蓝图 HTML + MD 引擎
        └── references/
            └── blueprint_schema.md            # 结构化 JSON 字段与教学红线规范
```

---

## 设计原则（huis302 出品标准）

1. **真实实战优先**：不堆概念，每条流程与防坑护栏都来自真实高频使用场景。
2. **零黑盒、强可移植**：优先使用纯标准库脚本 + 人类可读的 Markdown/JSON 产物，换工具、换电脑不锁死。
3. **渐进披露**：精简 `SKILL.md` 主流程，把长文档与架构规范拆分进 `references/`，不浪费上下文窗口。

---

## License

[MIT](./LICENSE) © [huis302](https://github.com/huis302)
