# 实时静默改稿沉淀系统 · 产品与工程架构蓝图

> 本文件完整沉淀「从聊天写稿 → 单篇无干扰改稿 → 实时静默 Diff 沉淀 → 反哺 `style_profile.md`」的产品哲学与工程实现规范。  
> 无论你在任何项目中从零搭建个人写作工作台，或未来将其演进为多租户 SaaS 产品，都可以直接按此蓝图落地。

---

## 一、核心产品哲学（4 条反直觉但极好用的设计）

1. **单篇纯净改稿 + 后台静默锁 `v0`**：
   - 用户改稿时面前**只放一篇干净文档**，不要强迫用户盯着左右双栏红绿 Diff 分心。
   - `v0` 原稿在送稿瞬间由系统静默锁定在数据库/快照里；用户全程专注改文即可。
2. **动字即沉淀（不依赖用户点「确定定稿」）**：
   - 写作者常常改到一半被别的事打断、直接关掉网页或合上电脑；如果只有点「定稿」才沉淀，大量真实修改会被白白浪费。
   - 正确做法：**停笔自动沉淀 + 关页兜底同步**；「确定定稿」退化为可选的收口与人工复核按钮。
3. **跨设备「全选删除 → 粘贴整篇改后稿」友好（空内容保护）**：
   - 很多人习惯把初稿复制到另一台电脑/手机/文档工具里改完，再回来 `Cmd+A → Delete → Cmd+V` 覆盖。
   - 必须内置 **`empty_paste_guard`**：当原稿长度 ≥ 20 字且当前文本瞬间跌破 5 个非空白字符时，暂停沉淀并提示「等待粘贴新稿（已保护原稿）」，待非空新稿贴入后 `0.5s` 内一次性完成整篇比对。
4. **单篇幂等 + 尊重用户屏蔽（绝不刷屏、绝不记半截垃圾）**：
   - 用户在一篇稿子里改 50 次、甚至打到一半又撤回，系统必须按**单篇最新状态覆盖重算**，而不是每次保存都累加 `hit_count`。
   - 一旦用户在「风格记忆库」里手动删除某条自动沉淀的规则，标记为 `status = 'dismissed'` 墓碑，后续后台同步永不复活。

---

## 二、实时静默沉淀时序流

```mermaid
flowchart TD
    A["AI 出初稿 / 导入初稿"] --> B["锁定 v0 原稿基线<br/>(original_content 只写一次)"]
    B --> C["用户在单篇编辑区修改<br/>或跨设备全选粘贴覆盖"]
    C --> D{"空内容保护判断<br/>orig >= 20 且 curr < 5 ?"}
    D -- "是（正在清屏准备粘贴）" --> E["跳过沉淀，保留历史规则<br/>显示『等待粘贴新稿』"]
    D -- "否" --> F["防抖触发同步<br/>普通打字 1.2s / 粘贴 0.5s<br/>关页 pagehide + sendBeacon 兜底"]
    F --> G["Diff 引擎比对 v0 vs 当前稿<br/>(字符级 + 句级 Dice 相似度对齐)"]
    G --> H["单篇幂等重算<br/>覆盖本篇 live_auto edit_events<br/>更新 rule_draft_hits 关联表"]
    H --> I{"命中数归零且为 auto_synced 规则?"}
    I -- "是（用户撤销了半截修改）" --> J["自动清理孤儿临时规则"]
    I -- "否" --> K["按不同稿件篇数重算<br/>hit_count 与 weight"]
    J --> L["过滤 dismissed 墓碑规则"]
    K --> L
    L --> M["实时写出 style_profile.md<br/>+ style_memory.json"]
    M --> N["下次写稿前 AI 读取 style_profile.md<br/>完成去 AI 味飞轮闭环"]
```

---

## 三、确定性 Diff 与候选习惯提取算法要点

1. **字符级统计**：计算 `deletedChars`、`addedChars`、`netChars`、`compressionRatio`（字数压缩率）。
2. **中英文分句**：按 `(?<=[。！？!?；;\n])` 切分，清理空行。
3. **三阶段贪心句级对齐**：
   - **Pass 1（精确匹配）**：找出完全未改动的句子并标记已匹配；
   - **Pass 2（模糊改写对齐）**：对剩余未匹配句子两两计算 **字符 2-gram Dice 相似度**，相似度 `>= 0.28` 按从高到低贪心配对为 `replace`（句级改写）；
   - **Pass 3（余项归类）**：原稿剩余未匹配句（长度 `>= 4`）记为 `delete`（整句删除）；现稿剩余未匹配句（长度 `>= 4`）记为 `add`（手动新增）。
4. **五类高信号候选规则抽取**：
   - 内置高频 AI 套话命中且已被完全删除 → `blacklist`；
   - 整句删除（长度 `<= 65`）→ 候选 `blacklist`（建议经 Layer 2 语义去噪）；
   - 句级改写内部的短语级 `removed + added` 对（双方长度 `2–28`）→ 候选 `replacement`；
   - 前 2 句（前 95 字）开头变化 / 平均句长缩短 `>= 5` 字 → `rhythm_rule`；
   - 相似度 `< 0.88` 且长度充足的改写句（或用户主动补充句）→ `golden_example`。

---

## 四、面向 SaaS 可平滑扩展的数据表设计（SQLite / PostgreSQL 通用）

所有核心表预留 `workspace_id` 与 `user_id`，单人本地用 SQLite 零运维，对外商用无缝切 PostgreSQL：

| 表名 | 核心字段 | 作用 |
| :--- | :--- | :--- |
| `drafts` | `id, workspace_id, user_id, title, source_type, original_content, current_content, status, deleted_chars, added_chars, user_notes, finalized_at` | 主稿表；`original_content` 锁死 `v0` 原稿，`current_content` 存最新编辑态 |
| `draft_revisions` | `id, workspace_id, draft_id, version_no, content, deleted_chars, added_chars, diff_summary_json, created_at` | 定稿快照历史版本 |
| `edit_events` | `id, workspace_id, user_id, draft_id, revision_id, op_type, before_text, after_text, context_snippet, auto_synced, created_at` | 改动明细账本；实时同步使用 `revision_id = 'live_auto'` 幂等覆盖 |
| `style_rules` | `id, workspace_id, user_id, category, pattern_before, pattern_after, rationale, weight, hit_count, status, source_draft_id, auto_synced, updated_at` | 四卡风格 DNA 规则库；`status IN ('active', 'dismissed')` |
| `rule_draft_hits` | `PRIMARY KEY (rule_id, draft_id), workspace_id, source, updated_at` | **单篇幂等核心表**：保证同一稿件改 50 次只计 1 篇命中，并支持撤销清理 |

---

## 五、最小闭环 REST API 协议

| 接口 | 方法 | 职责 |
| :--- | :---: | :--- |
| `/api/drafts` | `POST` | 对话/外部推送新稿并锁定 `v0`（`sourceType: 'agent_push' \| 'manual' \| 'import'`） |
| `/api/drafts/:id` | `PATCH` / `POST` | 保存最新正文并立即触发幂等实时习惯沉淀（`POST` 兼容浏览器关闭时的 `navigator.sendBeacon`） |
| `/api/drafts/:id/analyze` | `POST` | 执行确定性 Diff + 可选 LLM 深度归因，返回供人工确认的候选规则 |
| `/api/drafts/:id/finalize` | `POST` | 记录定稿版本快照、将确认规则升级为 `confirmed`、未勾选的自动规则写入 `dismissed` 并刷新 `style_profile.md` |
| `/api/style/rules` | `GET` / `POST` | 读取全部活跃规则 + 账本，或人工/Agent 写入精炼规则 |
| `/api/style/rules/:id` | `PATCH` / `DELETE` | 修改规则，或将 `auto_synced` 规则软删除为 `dismissed` 墓碑并同步磁盘 |
| `/api/style/sync` | `POST` | 强制重新导出 `style_profile.md` 与 `style_memory.json` |
