---
name: writing-habit-distiller
description: >-
  Distill a writer's real manual editing habits (deletions, additions, lexical
  swaps, opening-hook changes, and sentence rhythm) into a portable, evolving
  personal Style DNA (style_profile.md + style_memory.json) to eliminate "AI
  taste" and converge AI-generated drafts toward the user's authentic voice.
  Use whenever the user asks to write or rewrite scripts/articles in their own
  voice, compare an AI draft against their manually edited version, extract or
  codify editing habits, clean up or govern their style rules, or replicate
  the silent real-time habit-capture workflow in another project.
---

# Writing Habit Distiller (个人改稿习惯沉淀与去 AI 味系统)

A portable, zero-dependency workflow that turns every manual edit a writer makes into compounding **Style DNA** — without requiring side-by-side diff UIs, paid LLM APIs, or external databases.

## Core Design Principles

1. **Pure Single-Draft Editing (Silent `v0` Lock)**: Never force the writer to stare at noisy side-by-side diffs while revising. Lock the AI-generated draft silently as `v0`; let the user edit a single clean document anywhere (local editor, another device, or directly in chat) and return only the final text.
2. **4-Card Style DNA (Ranked by De-AI-Taste Leverage)**:
   - ⭐ **Golden Before → After Examples (`golden_example`)** — Highest priority. 5–10 real user-rewritten pairs outperform 100 abstract style adjectives.
   - 🚫 **Hard Blacklist (`blacklist`)** — AI clichés, hollow transitions, and stock endings the user deletes.
   - 🔁 **Personal Replacement Dictionary (`replacement`)** — Formal/AI phrasing mapped to the user's natural spoken equivalents.
   - 📐 **Hook & Rhythm Rules (`rhythm_rule`)** — Opening-hook patterns, sentence length cadence, and closing habits.
3. **Two-Layer Distillation**: Deterministic character/sentence diff first (`scripts/habit_distiller.mjs`), followed by **Agent deep semantic attribution & denoising** so one-off factual edits, typos, and third-party remnants never pollute reusable rules.
4. **Idempotent Compounding & Dismissal Respect**: Re-editing the same draft 50 times counts as **1 distinct draft hit** (`draftHits`). Cross-draft hits compound weight (`1.0 + (hits - 1) × 0.35`). Rules the user deletes/dismisses are permanently tombstoned (`dismissed`) and never resurrected.

---

## Portable Storage Layout (Current Project Root)

All state stays local and portable inside the active project directory (override with `--dir <path>` on every CLI command):

```text
<project-root>/
├── style_profile.md                 # Human- & AI-readable Style DNA (auto-rendered)
└── .writing-habits/
    ├── style_memory.json            # Structured rules, persona, draft ledger & tombstones
    └── drafts/
        └── <draft_id>.v0.md         # Silent locked v0 originals for future diffing
```

Run `node <skill-dir>/scripts/habit_distiller.mjs status --dir .` at any time to verify initialization and inspect active counts.

---

## Four Core Workflows

Choose the workflow matching the user's request (they form one closed flywheel):

### Workflow A — Initialize a New Personal Style DNA

Use when no `style_profile.md` / `.writing-habits/style_memory.json` exists yet (or the user wants to configure persona).

1. Briefly gather (or infer from context) 3 lightweight persona fields:
   - **创作者定位 (`personaBio`)** — Role, niche, and core attitude.
   - **目标受众 (`targetAudience`)** — Who is reading/watching.
   - **风格关键词 (`toneKeywords`)** — 3–5 concrete voice anchors.
2. Run initialization (resolve `<skill-dir>` to the folder containing this `SKILL.md`, i.e., [habit_distiller.mjs](./scripts/habit_distiller.mjs)):
   ```bash
   node "<skill-dir>/scripts/habit_distiller.mjs" init --dir . \
     --persona "..." --audience "..." --tone "..."
   ```
   *(If a handwritten `style_profile.md` already exists, the script preserves it unless `--force` is passed; review it first before overwriting.)*
3. Verify `style_profile.md` and `.writing-habits/style_memory.json` exist via `status`.

---

### Workflow B — Write or Rewrite With Style DNA (De-AI-Taste Feedback Loop)

Use whenever drafting a talking-head script, article, post, or headline for the user.

1. **Mandatory Pre-Read**: Read `style_profile.md` in full before writing a single word. (If only `.writing-habits/style_memory.json` exists, run `render` first.)
2. **Apply Rules in Strict Priority Order**:
   1. Mirror the cadence, sentence cuts, and oral immediacy of **⭐ 黄金「改前 → 改后」真实范例库** (`golden_example`).
   2. Enforce **zero tolerance** for every item in **🚫 绝对禁用 / 高频删减黑名单** (`blacklist`).
   3. Automatically swap left-column phrasing to right-column voice from **🔁 专属表达替换词典** (`replacement`).
   4. Follow **📐 开头钩子与行文节奏铁律** (`rhythm_rule`) and **个人人设与基础口吻**.
3. **Pre-Delivery Self-Audit Gate**: Before presenting the draft, scan your output against:
   - Zero hits on `blacklist` phrases or generic AI filler (`值得注意的是`, `总而言之`, `赋能`, `底层逻辑`, stock subscribe outros, etc.).
   - Zero leftover left-column terms from `replacement`.
   - Opening hook and average sentence length match `rhythm_rule`.
4. **Silent `v0` Lock (Prepare the Next Learning Cycle)**:
   Save the delivered draft silently so future user edits can be diffed automatically:
   ```bash
   node "<skill-dir>/scripts/habit_distiller.mjs" lock --dir . \
     --id "<slug-or-auto>" --title "<draft title>" --file "<draft.md>"
   ```
   *(Or pipe draft content via stdin with `--stdin`.)*

---

### Workflow C — Distill Habits From a User's Edited Draft (Core Flywheel)

Use whenever the user finishes editing a draft (in a local file, pasted in chat, or edited on another device) and wants to extract and persist their editing habits.

1. **Run Deterministic Diff (Layer 1)**:
   Compare the locked `v0` (or user-supplied original file) against the user's revised version:
   ```bash
   # Using a previously locked draft ID:
   node "<skill-dir>/scripts/habit_distiller.mjs" diff --dir . \
     --id "<draft_id>" --revised-file "<revised.md>"

   # Or comparing two arbitrary files directly:
   node "<skill-dir>/scripts/habit_distiller.mjs" diff --dir . \
     --id "<new_draft_id>" --title "<title>" \
     --original-file "<v0.md>" --revised-file "<final.md>"
   ```
   - **Empty-Paste Safeguard**: If the revised text has `< 5` non-whitespace chars while `v0` has `>= 20`, the script automatically returns `skipped: true, reason: "empty_paste_guard"` so a `Cmd+A → Delete` before paste never corrupts memory.
2. **Perform Deep Semantic Attribution & Denoising (Layer 2)**:
   Read [distillation_rubric.md](./references/distillation_rubric.md) and review the script's `events`, `stats`, and `rawCandidates` against the full original & revised texts. Produce a **clean, denoised** JSON payload of **3–8 high-signal rules** (quality over quantity):
   - **DROP noise**: typos, one-off factual/number fixes, proper-noun edits, third-party creator signatures (convert to a general rule like *"去掉他人署名与套路化求三连结尾"* rather than blacklisting a specific name verbatim), and broken/overly long char-diff fragments.
   - **GENERALIZE patterns**: abstract concrete edits into reusable phrasing/rhythm rules with crisp `rationale` (≤ 25 chars).
   - **CURATE Few-Shot gold**: pick the 1–3 most voice-defining before→after sentence rewrites as `golden_example`.
   - **RESPECT tombstones**: never propose rules already listed in `dismissedRules`.
3. **Confirm & Persist Idempotently**:
   Present the concise diff summary (deleted/added chars, sentence-length shift, opening-hook delta) and proposed rule cards to the user for quick confirmation (unless the user explicitly asked for direct auto-sync). Once confirmed, write the curated JSON payload via `apply`:
   ```bash
   node "<skill-dir>/scripts/habit_distiller.mjs" apply --dir . \
     --id "<draft_id>" --title "<title>" \
     --rules-file "<curated_rules.json>" \
     --deleted-chars <N> --added-chars <M>
   ```
4. **Verify Sync**: Confirm `apply` printed `ok: true`, active rule counts updated as expected, and `style_profile.md` reflects the new rules cleanly.

---

### Workflow D — Audit, Denoise & Govern Style Memory

Use periodically (e.g., every 5–10 drafts) or whenever `style_profile.md` feels noisy or stale.

1. Inspect current state: `node "<skill-dir>/scripts/habit_distiller.mjs" status --dir . --verbose`
2. Check for:
   - Duplicate/overlapping rules that can be merged into one higher-weight rule.
   - Over-specific single-article artifacts that snuck in (dismiss permanently with `dismiss --rule-id <id>`).
   - `golden_example` cap: keep the top **8–12 highest-signal** Few-Shot pairs so prompts stay sharp and low-token.
3. Re-render `style_profile.md` with `node "<skill-dir>/scripts/habit_distiller.mjs" render --dir .` and verify readability.

---

## Reference Guides

- **Denoising rubric, rule schema & `apply` JSON format**: [distillation_rubric.md](./references/distillation_rubric.md)
- **Standard `style_profile.md` output format**: [style_profile_template.md](./references/style_profile_template.md)
- **Building a Web/SaaS real-time silent habit-capture workbench** (debounced live sync, `sendBeacon` tab-close flush, empty-paste guard, `rule_draft_hits` SQLite/Postgres schema & API contract): [workbench_architecture.md](./references/workbench_architecture.md)
