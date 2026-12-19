# writing-habit-distiller

> **收录于 [huis302/huis302-skills](../../README.md)** · 个人改稿习惯沉淀 & 去 AI 味写作飞轮（Agent Skill）  
> 零第三方依赖 · 零额外 LLM API 费用 · 纯本地可移植 · 拿走就能用

把每一次「手动删掉 AI 套话、换上自己的大白话、调整前 3 秒开头」的真实改稿动作，系统化沉淀为可演进的个人 **风格 DNA（`style_profile.md` + `style_memory.json`）**，让 AI 越写越像你自己，彻底告别千篇一律的“AI 味”。

---

## 为什么需要它？

很多人给 AI 写了一大段“请说人话、不要太官方、有网感”的抽象提示词，但写出来还是满满 AI 味。  
真正有效的方法是 **从你亲手改过的稿子里反推习惯**：

1. **单篇纯净改稿，后台静默锁 `v0`**：改稿时面前只有一篇干净文稿，不用盯着左右双栏红绿 Diff 分心；哪怕去别的电脑改完再 `Cmd+A` 全选粘贴回来也能精准比对（内置空粘贴保护）。
2. **4 张风格 DNA 卡片（按去 AI 味优先级排序）**：
   - ⭐ **黄金「改前 → 改后」真实范例库（Few-Shot 最高优先级）** — 5~10 组真实改写对照，胜过 100 句抽象形容词
   - 🚫 **绝对禁用 / 高频删减黑名单** — 反复砍掉的 AI 腔、空洞过渡与套路化结尾
   - 🔁 **专属表达替换词典** — 书面/AI 表达 → 你的真实口语映射
   - 📐 **开头钩子与行文节奏铁律** — 前 3 秒切入方式、平均句长切分与收口习惯
3. **双层沉淀引擎（精确脚本 + AI 深度语义去噪）**：
   - **Layer 1（确定性脚本）**：纯 Node.js 标准库脚本 `scripts/habit_distiller.mjs` 完成字符级 Myers Diff、三阶段句级对齐与候选提取；
   - **Layer 2（Agent 语义归因）**：过滤一次性事实改错、错别字、他人署名与碎片截断，提炼跨篇可复用的高信号规则。
4. **单篇幂等 & 尊重屏蔽**：同一篇稿子反复修改 50 次只记 `1` 篇有效命中；跨篇命中按 `1.0 + (hits - 1) × 0.35` 自动累加权重；手动屏蔽（`dismiss`）的规则永久墓碑化，绝不复活。

---

## 工作闭环一览

```mermaid
flowchart LR
    A["1. 写前读 style_profile.md<br/>按四卡 DNA 去 AI 味出稿"] --> B["2. 后台静默锁 v0 原稿<br/>交付单篇干净稿给作者"]
    B --> C["3. 作者自由手动改稿<br/>(本地 / 跨设备 / 直接粘贴)"]
    C --> D["4. 脚本精确字句 Diff<br/>+ AI 深度语义去噪归因"]
    D --> E["5. 幂等写入 style_memory.json<br/>自动刷新 style_profile.md"]
    E --> A
```

---

## 快速安装

要求：**Node.js 18+**（零 `npm install`，纯标准库运行）。

### 方式 1：从 `huis302/huis302-skills` 一键安装（推荐）

```bash
npx skills add huis302/huis302-skills --skill writing-habit-distiller
```

### 方式 2：克隆合集仓并软链接到全局 / 项目 Skills 目录

```bash
git clone https://github.com/huis302/huis302-skills.git ~/huis302-skills

# 全局生效（Antigravity 示例；Claude Code / Codex 对应 ~/.claude/skills 或 ~/.codex/skills）
mkdir -p ~/.gemini/config/skills
ln -sfn ~/huis302-skills/skills/writing-habit-distiller \
  ~/.gemini/config/skills/writing-habit-distiller

# 或仅安装到当前项目工作区
mkdir -p .agents/skills
ln -sfn ~/huis302-skills/skills/writing-habit-distiller \
  .agents/skills/writing-habit-distiller
```

---

## 日常怎么用（直接跟 AI 对话即可）

装好后，新开对话直接这样说就会自动触发：

- **首次初始化**：`帮我初始化个人写作风格 DNA，我的定位是……`
- **按风格写稿并锁基线**：`先读一下 style_profile.md，帮我按我的口吻写一篇关于 XX 的口播稿，并锁成 v0`
- **改完沉淀习惯**：`这篇稿子我改完了（贴入改后稿或指定文件路径），帮我对比原稿沉淀这次的改稿习惯`
- **定期清洗规则库**：`帮我巡检一下我的风格记忆库，把噪音规则清理或合并一下`

---

## 附带 CLI 脚本速查

`scripts/habit_distiller.mjs` 可独立脱离任何对话框架运行，所有数据默认存放在目标项目的 `style_profile.md` 与 `.writing-habits/` 下（可用 `--dir <path>` 指定目录）：

```bash
# 1. 初始化人设与空风格库
node scripts/habit_distiller.mjs init --dir . \
  --persona "专注实操提效的创作者，讲人话、重实测" \
  --audience "想提效的从业者与创业者" \
  --tone "大白话、克制干货、短句有节奏"

# 2. 静默锁定 v0 原稿
node scripts/habit_distiller.mjs lock --dir . --id ep01 --title "示例稿件" --file draft_v0.md

# 3. 对比 v0 原稿与人工改后稿（内置空粘贴防误判保护）
node scripts/habit_distiller.mjs diff --dir . --id ep01 --revised-file draft_final.md

# 4. 幂等写入筛选后的规则 JSON 并自动重新渲染 style_profile.md
node scripts/habit_distiller.mjs apply --dir . --id ep01 --rules-file curated_rules.json

# 5. 查看风格库状态 / 永久屏蔽噪音规则
node scripts/habit_distiller.mjs status --dir . --verbose
node scripts/habit_distiller.mjs dismiss --dir . --rule-id <rule_id>
```

---

## 目录结构

```text
writing-habit-distiller/
├── SKILL.md                             # Agent 核心主流程与触发条件
├── scripts/
│   └── habit_distiller.mjs              # 零依赖本地 Diff、幂等沉淀与渲染引擎
├── references/
│   ├── distillation_rubric.md           # 四卡 DNA 提炼、去噪红线与治理标准
│   ├── workbench_architecture.md        # 实时静默改稿工作台 / SaaS 完整架构蓝图
│   └── style_profile_template.md        # 标准 style_profile.md 输出模板
├── README.md
├── LICENSE
└── .gitignore
```

---

## 想做成 Web 工作台 / SaaS？

如果你希望把这套流程做成带浏览器的「单篇纯净改稿 + 停笔 1.2 秒静默沉淀 + 关页 `sendBeacon` 兜底 + 跨电脑全选粘贴保护」完整 Web 应用，可直接参阅内置工程蓝图：[references/workbench_architecture.md](./references/workbench_architecture.md)。

## License

[MIT](../../LICENSE) © [huis302](https://github.com/huis302)
