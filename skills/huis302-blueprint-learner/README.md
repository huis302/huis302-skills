# huis302-blueprint-learner（蓝图自学器）

> **by [huis302](https://github.com/huis302)** · 融合「工程蓝图级可视化审美」与「四步吃透陌生概念学习法」的零依赖 Agent Skill  
> 适配 **Antigravity · Codex · Claude Code · Cursor**

## 它解决什么问题？

平时用 AI 学一个新概念、新框架或刚下载的陌生 Skill，聊天框纯文字往往看完就忘；而很多可视化网页又堆满营销标题、KPI 杂框和大小字噪音。

**`huis302-blueprint-learner`（v4.0 大领域体系下钻 + 深潜抽屉版）** 坚持「人话先行、术语后贴」：
- **问大领域**（如“我想学大语言模型”）：先给 **1 张总览路线页**（明确分几大阶段、先学谁后学谁、实时统计各站进度），再串联多张**可互相点击跳转的专题页**；
- **问单概念**：直接出 1 张极简白纸专题页 + 同名 Markdown；
- **每张专题页**都采用「外层极简少字 + 点击右侧滑出深潜抽屉零跳步讲透 + 极简动手微互动」设计，固定 4 大模块：

1. **01 全局蓝图**：1 行可点击的阶段坐标 + 大白话步骤链（点哪步看输入/输出，可一键点开深潜抽屉）；
2. **02 知识清单（可点开讲透）**：外层只留 1 句大白话 + 1 行例子，点任意一条「展开讲透 →」滑出无跳步详解卡（支持翻页与一键打勾）；
3. **03 知识点关联与动手体验**：亲手可点的极简微互动 + 一例到底串联 + 因果链；
4. **04 学习路径**：最小动手动作 + 最易搞混纠偏 + 「先别学」减负清单 + 折叠自测题 + 页底「上一站 / 下一站」无缝衔接。

## 快速安装

### 方式 1：使用 `skills` CLI

```bash
npx skills add huis302/huis302-skills -s huis302-blueprint-learner
```

### 方式 2：软链接安装（推荐）

```bash
git clone https://github.com/huis302/huis302-skills.git ~/huis302-skills

# Codex
ln -sfn ~/huis302-skills/skills/huis302-blueprint-learner ~/.codex/skills/huis302-blueprint-learner

# Antigravity
ln -sfn ~/huis302-skills/skills/huis302-blueprint-learner ~/.gemini/config/skills/huis302-blueprint-learner
```

## 使用示例

在 Codex / Antigravity / Claude Code 中直接发：

- `$huis302-blueprint-learner 帮我彻底学懂 Agent Skill 是怎么工作的，我只知道它有个 SKILL.md`
- `$huis302-blueprint-learner 读取这个项目的 SKILL.md，做成蓝图网页教我怎么用它`
- `$huis302-blueprint-learner 我想学 MCP 协议，目前只听说过 Server 和 Tool 两个词`
- `$huis302-blueprint-learner 我刚毕业准备租房，只知道押一付三，教我一套避坑蓝图`

## 依赖要求

- **仅需 Node.js 18+**，零第三方 npm 依赖。
- 生成的 HTML **100% 单文件离线可用**，双击即可在任意浏览器打开，无需启动本地服务器，也不依赖外部 CDN。
