#!/usr/bin/env node
/**
 * habit_distiller.mjs — Zero-dependency portable CLI for codifying personal
 * writing & editing habits into Style DNA (style_profile.md + style_memory.json).
 *
 * Requires Node.js 18+ (standard library only; no npm install needed).
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const MANAGED_MARKER = "<!-- managed-by: writing-habit-distiller -->";
const EMPTY_ADDED_SENTINEL = "（原稿缺失，人工亲手补充）";
const VALID_CATEGORIES = new Set([
  "blacklist",
  "replacement",
  "rhythm_rule",
  "golden_example",
]);

const AI_CLICHE_PATTERNS = [
  "在当今人工智能飞速发展的时代",
  "随着人工智能的快速发展",
  "在当今数字化时代",
  "值得注意的是",
  "不可否认的是",
  "毫无疑问",
  "众所周知",
  "综上所述",
  "总而言之",
  "由此可见",
  "显而易见",
  "让我们一起来看看",
  "接下来我们来看看",
  "让我们深入探讨",
  "不仅如此",
  "更重要的是",
  "换句话说",
  "从本质上讲",
  "底层逻辑",
  "全面赋能",
  "深度赋能",
  "极大提升了",
  "极大地提升了",
  "显著提升",
  "降本增效",
  "闭环生态",
  "抓手",
  "赋能",
  "痛点",
  "新范式",
  "颠覆性",
  "划时代",
  "一言以蔽之",
  "最后总结一下",
  "希望这篇文章对你有帮助",
  "如果你觉得有用，欢迎点赞收藏",
];

// ---------------------------------------------------------------------------
// Helpers & CLI Argument Parsing
// ---------------------------------------------------------------------------

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
}

function normalizeText(text) {
  return String(text ?? "").replace(/\r\n/g, "\n").trim();
}

function stripSpacesLen(text) {
  return String(text ?? "").replace(/\s+/g, "").length;
}

function escapePipe(str) {
  return String(str ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function formatLocalTime(isoStr) {
  const d = isoStr ? new Date(isoStr) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { command: positional[0] || "help", positional: positional.slice(1), flags };
}

function readStdin() {
  return fs.readFileSync(0, "utf-8");
}

function getPaths(baseDir) {
  const root = path.resolve(baseDir || ".");
  const storeDir = path.join(root, ".writing-habits");
  const draftsDir = path.join(storeDir, "drafts");
  const memoryPath = path.join(storeDir, "style_memory.json");
  const profilePath = path.join(root, "style_profile.md");
  return { root, storeDir, draftsDir, memoryPath, profilePath };
}

function defaultMemory() {
  const ts = nowIso();
  return {
    schemaVersion: 1,
    updatedAt: ts,
    persona: {
      personaBio: "（未设置：请在初始化时填写你的创作者定位与内容态度）",
      targetAudience: "（未设置：填写你的目标受众）",
      toneKeywords: "大白话、克制干货、短句有节奏、直接给结论",
    },
    rules: [],
    drafts: {},
  };
}

function loadMemory(paths) {
  if (!fs.existsSync(paths.memoryPath)) {
    return null;
  }
  const raw = fs.readFileSync(paths.memoryPath, "utf-8");
  const parsed = JSON.parse(raw);
  return {
    ...defaultMemory(),
    ...parsed,
    persona: { ...defaultMemory().persona, ...(parsed.persona || {}) },
    rules: Array.isArray(parsed.rules) ? parsed.rules : [],
    drafts: parsed.drafts && typeof parsed.drafts === "object" ? parsed.drafts : {},
  };
}

function saveMemory(paths, memory) {
  fs.mkdirSync(paths.draftsDir, { recursive: true });
  memory.updatedAt = nowIso();
  fs.writeFileSync(paths.memoryPath, JSON.stringify(memory, null, 2) + "\n", "utf-8");
}

// ---------------------------------------------------------------------------
// Zero-Dependency Myers Character Diff + Sentence Alignment Engine
// ---------------------------------------------------------------------------

/**
 * Myers O(ND) diff on arrays of tokens (characters or sentences).
 * Returns [{ value: string, added?: boolean, removed?: boolean }].
 */
function myersDiff(a, b, maxD = 2500) {
  const n = a.length;
  const m = b.length;
  if (n === 0 && m === 0) return [];
  if (n === 0) return [{ value: b.join(""), added: true }];
  if (m === 0) return [{ value: a.join(""), removed: true }];

  const max = Math.min(n + m, maxD);
  const offset = max;
  const v = new Int32Array(2 * max + 1);
  const trace = [];

  let foundD = -1;
  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
        x = v[offset + k + 1];
      } else {
        x = v[offset + k - 1] + 1;
      }
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        foundD = d;
        break;
      }
    }
    if (foundD !== -1) break;
  }

  // Fallback if texts diverged beyond maxD edits
  if (foundD === -1) {
    return [
      { value: a.join(""), removed: true },
      { value: b.join(""), added: true },
    ];
  }

  // Backtrack edit script
  const ops = [];
  let x = n;
  let y = m;
  for (let d = foundD; d > 0; d--) {
    const prevV = trace[d];
    const k = x - y;
    let prevK;
    if (k === -d || (k !== d && prevV[offset + k - 1] < prevV[offset + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = prevV[offset + prevK];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      ops.push({ type: "eq", token: a[x - 1] });
      x--;
      y--;
    }
    if (x === prevX) {
      ops.push({ type: "add", token: b[prevY] });
    } else {
      ops.push({ type: "del", token: a[prevX] });
    }
    x = prevX;
    y = prevY;
  }
  while (x > 0 && y > 0) {
    ops.push({ type: "eq", token: a[x - 1] });
    x--;
    y--;
  }
  ops.reverse();

  // Coalesce consecutive operations of the same type
  const chunks = [];
  for (const op of ops) {
    const last = chunks[chunks.length - 1];
    const key = op.type;
    if (last && last._type === key) {
      last.value += op.token;
    } else {
      const chunk = { value: op.token, _type: key };
      if (key === "add") chunk.added = true;
      if (key === "del") chunk.removed = true;
      chunks.push(chunk);
    }
  }
  return chunks.map(({ _type, ...rest }) => rest);
}

function diffChars(original, current) {
  const a = Array.from(original || "");
  const b = Array.from(current || "");
  // Strip common prefix/suffix first to keep D tiny even on long scripts
  let prefixLen = 0;
  while (prefixLen < a.length && prefixLen < b.length && a[prefixLen] === b[prefixLen]) {
    prefixLen++;
  }
  let suffixLen = 0;
  while (
    suffixLen < a.length - prefixLen &&
    suffixLen < b.length - prefixLen &&
    a[a.length - 1 - suffixLen] === b[b.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const out = [];
  if (prefixLen > 0) out.push({ value: a.slice(0, prefixLen).join("") });
  const midA = a.slice(prefixLen, a.length - suffixLen);
  const midB = b.slice(prefixLen, b.length - suffixLen);
  if (midA.length || midB.length) {
    out.push(...myersDiff(midA, midB, 2500));
  }
  if (suffixLen > 0) out.push({ value: a.slice(a.length - suffixLen).join("") });
  return out;
}

function splitSentences(text) {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm
    .split(/(?<=[。！？!?；;\n])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function charBigrams(str) {
  const clean = str.replace(/\s+/g, "");
  const chars = Array.from(clean);
  const set = new Set();
  if (chars.length < 2) {
    if (chars.length === 1) set.add(chars[0]);
    return set;
  }
  for (let i = 0; i < chars.length - 1; i++) {
    set.add(chars[i] + chars[i + 1]);
  }
  return set;
}

function diceSimilarity(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const setA = charBigrams(a);
  const setB = charBigrams(b);
  let overlap = 0;
  for (const item of setA) {
    if (setB.has(item)) overlap++;
  }
  return (2 * overlap) / (setA.size + setB.size || 1);
}

function avgSentenceLen(sentences) {
  if (!sentences.length) return 0;
  const total = sentences.reduce((sum, s) => sum + stripSpacesLen(s), 0);
  return Math.round((total / sentences.length) * 10) / 10;
}

function extractInlineReplacements(before, after) {
  const chunks = diffChars(before, after);
  const pairs = [];
  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    const next = chunks[i + 1];
    if (cur.removed && next?.added) {
      const from = cur.value.trim();
      const to = next.value.trim();
      if (from.length >= 2 && to.length >= 2 && from.length <= 28 && to.length <= 28 && from !== to) {
        pairs.push({ from, to });
      }
      i++;
    } else if (cur.added && next?.removed) {
      const from = next.value.trim();
      const to = cur.value.trim();
      if (from.length >= 2 && to.length >= 2 && from.length <= 28 && to.length <= 28 && from !== to) {
        pairs.push({ from, to });
      }
      i++;
    }
  }
  return pairs;
}

function isRuleDismissed(rules, category, patternBefore, patternAfter) {
  const b = (patternBefore || "").trim();
  const a = (patternAfter || "").trim();
  return rules.some((r) => {
    if (r.status !== "dismissed" || r.category !== category) return false;
    if (b && b !== EMPTY_ADDED_SENTINEL) return r.patternBefore.trim() === b;
    return Boolean(a && r.patternAfter.trim() === a);
  });
}

function analyzeDraftDiff(originalRaw, currentRaw, allRules = []) {
  const original = normalizeText(originalRaw);
  const current = normalizeText(currentRaw);

  const originalChars = stripSpacesLen(original);
  const currentChars = stripSpacesLen(current);

  // Safeguard 1: Empty-paste guard (e.g., Cmd+A -> Delete before pasting from another device)
  if (originalChars >= 20 && currentChars < 5) {
    return {
      skipped: true,
      reason: "empty_paste_guard",
      message: "检测到正文被瞬间清空（原稿 ≥ 20 字且当前 < 5 字），已触发空内容保护，暂停本次沉淀。",
      stats: { originalChars, currentChars, deletedChars: 0, addedChars: 0, netChars: 0, compressionRatio: 0 },
      events: [],
      rawCandidates: [],
    };
  }

  const origSents = splitSentences(original);
  const currSents = splitSentences(current);

  const openingBefore = origSents.slice(0, 2).join(" ").slice(0, 95);
  const openingAfter = currSents.slice(0, 2).join(" ").slice(0, 95);
  const openingChanged = openingBefore !== openingAfter && Boolean(openingBefore || openingAfter);

  const events = [];
  if (openingChanged) {
    events.push({
      opType: "opening_edit",
      beforeText: openingBefore,
      afterText: openingAfter,
      contextSnippet: "前 3 秒开场钩子改动",
    });
  }

  // Three-pass greedy sentence alignment
  const matchedOrig = new Set();
  const matchedCurr = new Set();

  // Pass 1: Exact sentence matches
  for (let i = 0; i < origSents.length; i++) {
    for (let j = 0; j < currSents.length; j++) {
      if (!matchedCurr.has(j) && origSents[i] === currSents[j]) {
        matchedOrig.add(i);
        matchedCurr.add(j);
        break;
      }
    }
  }

  // Pass 2: Fuzzy rewrite matches (2-gram Dice similarity >= 0.28)
  const fuzzyPairs = [];
  for (let i = 0; i < origSents.length; i++) {
    if (matchedOrig.has(i)) continue;
    for (let j = 0; j < currSents.length; j++) {
      if (matchedCurr.has(j)) continue;
      const sim = diceSimilarity(origSents[i], currSents[j]);
      if (sim >= 0.28) fuzzyPairs.push({ i, j, sim });
    }
  }
  fuzzyPairs.sort((a, b) => b.sim - a.sim);

  const rewrites = [];
  for (const pair of fuzzyPairs) {
    if (matchedOrig.has(pair.i) || matchedCurr.has(pair.j)) continue;
    matchedOrig.add(pair.i);
    matchedCurr.add(pair.j);
    rewrites.push({
      before: origSents[pair.i],
      after: currSents[pair.j],
      sim: pair.sim,
    });
  }

  // Pass 3: Unmatched deletions & additions
  const deletedSents = [];
  for (let i = 0; i < origSents.length; i++) {
    if (!matchedOrig.has(i) && origSents[i].length >= 4) {
      deletedSents.push(origSents[i]);
      events.push({
        opType: "delete",
        beforeText: origSents[i],
        afterText: "",
        contextSnippet: `整句删除（原第 ${i + 1} 句）`,
      });
    }
  }

  const addedSents = [];
  for (let j = 0; j < currSents.length; j++) {
    if (!matchedCurr.has(j) && currSents[j].length >= 4) {
      addedSents.push(currSents[j]);
      events.push({
        opType: "add",
        beforeText: "",
        afterText: currSents[j],
        contextSnippet: `手动新增（现第 ${j + 1} 句）`,
      });
    }
  }

  for (const rw of rewrites) {
    events.push({
      opType: "replace",
      beforeText: rw.before,
      afterText: rw.after,
      similarity: Math.round(rw.sim * 100),
      contextSnippet: `句级改写（相似度 ${Math.round(rw.sim * 100)}%）`,
    });
  }

  // Accurate deleted/added character counts (sentence deletions + additions + rewrite char diffs)
  let deletedChars = deletedSents.reduce((s, t) => s + stripSpacesLen(t), 0);
  let addedChars = addedSents.reduce((s, t) => s + stripSpacesLen(t), 0);
  const removedFragments = [...deletedSents];
  for (const rw of rewrites) {
    const chunks = diffChars(rw.before, rw.after);
    for (const c of chunks) {
      const len = stripSpacesLen(c.value);
      if (c.removed) {
        deletedChars += len;
        removedFragments.push(c.value);
      }
      if (c.added) addedChars += len;
    }
  }

  const netChars = currentChars - originalChars;
  const compressionRatio =
    originalChars > 0 ? Math.round(((originalChars - currentChars) / originalChars) * 1000) / 10 : 0;

  // Deterministic raw habit candidates (meant to be refined/denoised in Layer 2)
  const rawCandidates = [];
  const seenKey = new Set();
  const activeRules = allRules.filter((r) => r.status === "active");

  const pushCandidate = (category, patternBefore, patternAfter, rationale) => {
    const pb = (patternBefore || "").trim();
    const pa = (patternAfter || "").trim();
    if (!pb && !pa) return;
    if (isRuleDismissed(allRules, category, pb, pa)) return;
    const key = `${category}::${pb}::${pa}`;
    if (seenKey.has(key)) return;
    seenKey.add(key);

    const existing = activeRules.find((r) => {
      if (r.category !== category) return false;
      if (pb && pb !== EMPTY_ADDED_SENTINEL) return r.patternBefore.trim() === pb;
      return Boolean(pa && r.patternAfter.trim() === pa);
    });

    rawCandidates.push({
      category,
      patternBefore: pb,
      patternAfter: pa,
      rationale,
      existingRuleId: existing?.id || null,
      existingHitCount: existing?.hitCount || 0,
    });
  };

  // 1. Deleted AI clichés
  const allRemovedBlob = removedFragments.join(" ");
  for (const cliche of AI_CLICHE_PATTERNS) {
    if (original.includes(cliche) && !current.includes(cliche) && allRemovedBlob.includes(cliche)) {
      pushCandidate("blacklist", cliche, "", "典型 AI 腔/套话，本次改稿已彻底删掉");
    }
  }

  // 2. Deleted concise filler sentences (top 4)
  for (const ds of deletedSents.slice(0, 4)) {
    if (ds.length <= 65) {
      pushCandidate("blacklist", ds, "", "整句删掉的表达（需语义复核：确认属于套话而非一次性删减）");
    }
  }

  // 3. Inline lexical replacements inside rewritten sentences
  for (const rw of rewrites) {
    const pairs = extractInlineReplacements(rw.before, rw.after);
    for (const p of pairs.slice(0, 3)) {
      pushCandidate("replacement", p.from, p.to, "句内替换（需语义复核：确认属于可复用口语偏好）");
    }
  }

  // 4. Opening hook & sentence-length rhythm rules
  if (openingChanged) {
    const delta = openingAfter.length - openingBefore.length;
    const desc =
      delta < -8
        ? `开头砍掉了 ${Math.abs(delta)} 字铺垫，前 3 秒更直接进钩子`
        : delta > 8
          ? `开头补充了 ${delta} 字场景/痛点细节，增强带入感`
          : "调整了前 3 秒开头句式与口播语气";
    pushCandidate("rhythm_rule", openingBefore, openingAfter, desc);
  }

  const avgBefore = avgSentenceLen(origSents);
  const avgAfter = avgSentenceLen(currSents);
  if (origSents.length >= 3 && currSents.length >= 3 && avgBefore - avgAfter >= 5) {
    pushCandidate(
      "rhythm_rule",
      `原稿平均句长 ${avgBefore} 字`,
      `定稿平均句长 ${avgAfter} 字（短句切分更利落）`,
      "偏好把 AI 长句切短，增强口播呼吸感"
    );
  }

  // 5. Golden Few-Shot examples
  const meaningfulRewrites = rewrites
    .filter((rw) => rw.before.length >= 12 && rw.after.length >= 10 && rw.sim < 0.88)
    .sort((a, b) => a.sim - b.sim);

  for (const rw of meaningfulRewrites.slice(0, 3)) {
    pushCandidate(
      "golden_example",
      rw.before,
      rw.after,
      "高质量人工改写对照（Few-Shot 消除 AI 味核心参考）"
    );
  }

  const punchyAdds = addedSents.filter((s) => s.length >= 10);
  if (punchyAdds.length > 0) {
    pushCandidate(
      "golden_example",
      EMPTY_ADDED_SENTINEL,
      punchyAdds[0],
      "用户主动补充的真实口语表达，体现个人风格增量"
    );
  }

  return {
    skipped: false,
    stats: {
      originalChars,
      currentChars,
      deletedChars,
      addedChars,
      netChars,
      compressionRatio,
      avgSentenceLenBefore: avgBefore,
      avgSentenceLenAfter: avgAfter,
      openingChange: {
        changed: openingChanged,
        before: openingBefore,
        after: openingAfter,
        deltaChars: openingAfter.length - openingBefore.length,
      },
    },
    events,
    rawCandidates,
  };
}

// ---------------------------------------------------------------------------
// Markdown Renderer (style_profile.md)
// ---------------------------------------------------------------------------

function buildStyleProfileMarkdown(memory) {
  const activeRules = memory.rules
    .filter((r) => r.status === "active")
    .sort((a, b) => {
      if ((b.hitCount || 0) !== (a.hitCount || 0)) return (b.hitCount || 0) - (a.hitCount || 0);
      if ((b.weight || 0) !== (a.weight || 0)) return (b.weight || 0) - (a.weight || 0);
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    });

  const blacklist = activeRules.filter((r) => r.category === "blacklist");
  const replacements = activeRules.filter((r) => r.category === "replacement");
  const rhythmRules = activeRules.filter((r) => r.category === "rhythm_rule");
  const examples = activeRules.filter((r) => r.category === "golden_example");

  const trackedDrafts = Object.values(memory.drafts || {})
    .filter((d) => d.status === "finalized" || (d.deletedChars || 0) > 0 || (d.addedChars || 0) > 0)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .slice(0, 15);

  const lines = [
    MANAGED_MARKER,
    "# 个人写作风格 DNA & 去 AI 味规则库（持续沉淀）",
    "",
    `> **自动同步时间**：${formatLocalTime(memory.updatedAt)}  `,
    `> **累计沉淀**：已追踪改稿 ${trackedDrafts.length} 篇 ｜ 生效规则 ${activeRules.length} 条（禁用黑名单 ${blacklist.length} ｜ 专属替换 ${replacements.length} ｜ 节奏铁律 ${rhythmRules.length} ｜ 真实范例 ${examples.length}）`,
    "",
    "> **给 AI 助手的硬性指令**：每次为用户撰写或改写口播稿、文章、标题前，**必须完整读取并严格遵守本文件中的所有规则与对照范例**。优先模仿「黄金改前→改后范例」中的语气和节奏，绝对禁止出现黑名单里的 AI 套话。",
    "",
    "---",
    "",
    "## 一、个人人设与基础口吻",
    `- **创作者定位**：${memory.persona?.personaBio || "未设置"}`,
    `- **目标受众**：${memory.persona?.targetAudience || "未设置"}`,
    `- **风格关键词**：${memory.persona?.toneKeywords || "未设置"}`,
    "",
    "## 二、绝对禁用 / 高频删减黑名单（AI 味杀手榜）",
  ];

  if (blacklist.length === 0) {
    lines.push("_（暂未沉淀条目——完成首次改稿对比沉淀后会自动累积）_");
  } else {
    for (const r of blacklist) {
      const note = r.rationale ? ` — ${r.rationale}` : "";
      lines.push(`- 🚫 \`${r.patternBefore}\`（跨 **${r.hitCount} 篇** 亲手删除）${note}`);
    }
  }
  lines.push("");

  lines.push("## 三、专属表达替换词典（不要写左边，改说右边）");
  if (replacements.length === 0) {
    lines.push("_（暂未沉淀替换词对）_");
  } else {
    lines.push("| 禁止的 AI / 书面表达 | 用户的真实口吻 | 命中篇数 | 备注 |");
    lines.push("| :--- | :--- | :---: | :--- |");
    for (const r of replacements) {
      lines.push(
        `| ${escapePipe(r.patternBefore)} | **${escapePipe(r.patternAfter)}** | ${r.hitCount} | ${escapePipe(r.rationale)} |`
      );
    }
  }
  lines.push("");

  lines.push("## 四、开头钩子与行文节奏铁律");
  if (rhythmRules.length === 0) {
    lines.push("_（暂未沉淀结构/节奏规则）_");
  } else {
    for (const r of rhythmRules) {
      if (r.patternBefore && r.patternAfter) {
        lines.push(`- **${r.rationale || "节奏习惯"}**`);
        lines.push(`  - 改前：${r.patternBefore}`);
        lines.push(`  - 改后：${r.patternAfter}`);
      } else {
        lines.push(
          `- **${r.patternAfter || r.patternBefore}**${r.rationale ? `（${r.rationale}）` : ""}`
        );
      }
    }
  }
  lines.push("");

  lines.push("## 五、黄金「改前 → 改后」真实范例库（Few-Shot 最高优先级参考）");
  if (examples.length === 0) {
    lines.push("_（暂未沉淀范例——每次改稿精选 1～3 句最能代表你口吻的改写即可进入这里）_");
  } else {
    examples.slice(0, 12).forEach((ex, i) => {
      lines.push(`### 范例 ${i + 1}${ex.rationale ? `｜${ex.rationale}` : ""}`);
      if (ex.patternBefore) {
        lines.push(`- **AI 原稿（不要这样写）**：${ex.patternBefore}`);
      }
      lines.push(`- **用户亲改定稿（照这个味道写）**：${ex.patternAfter}`);
      lines.push("");
    });
  }

  if (trackedDrafts.length > 0) {
    lines.push("## 六、近期改稿沉淀账本（最近 15 篇）");
    lines.push("| 最近同步时间 | 状态 | 标题 | 删减字数 | 新增字数 | 备注 |");
    lines.push("| :--- | :---: | :--- | :---: | :---: | :--- |");
    for (const d of trackedDrafts) {
      const dt = formatLocalTime(d.updatedAt).slice(0, 16);
      const stLabel = d.status === "finalized" ? "已沉淀" : "进行中";
      lines.push(
        `| ${dt} | ${stLabel} | ${escapePipe(d.title || d.id)} | -${d.deletedChars || 0} | +${d.addedChars || 0} | ${escapePipe((d.userNotes || "-").slice(0, 60))} |`
      );
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

function writeStyleProfile(paths, memory, { force = false } = {}) {
  if (fs.existsSync(paths.profilePath) && !force) {
    const existing = fs.readFileSync(paths.profilePath, "utf-8");
    if (!existing.includes(MANAGED_MARKER)) {
      return {
        written: false,
        reason: "unmanaged_existing_profile",
        profilePath: paths.profilePath,
      };
    }
  }
  const md = buildStyleProfileMarkdown(memory);
  fs.writeFileSync(paths.profilePath, md, "utf-8");
  return { written: true, profilePath: paths.profilePath, bytes: Buffer.byteLength(md, "utf-8") };
}

// ---------------------------------------------------------------------------
// Subcommands
// ---------------------------------------------------------------------------

function cmdInit(flags) {
  const paths = getPaths(flags.dir);
  const existing = loadMemory(paths);
  const memory = existing || defaultMemory();

  if (typeof flags.persona === "string") memory.persona.personaBio = flags.persona.trim();
  if (typeof flags.audience === "string") memory.persona.targetAudience = flags.audience.trim();
  if (typeof flags.tone === "string") memory.persona.toneKeywords = flags.tone.trim();

  saveMemory(paths, memory);
  const profileResult = writeStyleProfile(paths, memory, { force: Boolean(flags.force) });

  console.log(
    JSON.stringify(
      {
        ok: true,
        initialized: !existing,
        memoryPath: paths.memoryPath,
        profile: profileResult,
        persona: memory.persona,
      },
      null,
      2
    )
  );
}

function cmdLock(flags) {
  const paths = getPaths(flags.dir);
  const memory = loadMemory(paths) || defaultMemory();
  fs.mkdirSync(paths.draftsDir, { recursive: true });

  let content = "";
  if (flags.file) {
    content = fs.readFileSync(path.resolve(flags.file), "utf-8");
  } else if (flags.stdin) {
    content = readStdin();
  } else if (typeof flags.text === "string") {
    content = flags.text;
  } else {
    throw new Error("lock 需要提供 --file <path>、--stdin 或 --text <content>");
  }

  content = normalizeText(content);
  if (!content) throw new Error("锁定的原稿内容不能为空");

  const draftId =
    (typeof flags.id === "string" && flags.id.trim().replace(/[^a-zA-Z0-9_-]/g, "_")) ||
    makeId("draft");
  const v0Path = path.join(paths.draftsDir, `${draftId}.v0.md`);

  if (fs.existsSync(v0Path) && !flags.force) {
    throw new Error(`draftId "${draftId}" 已锁定过 v0 原稿（${v0Path}）；如需覆盖请加 --force`);
  }

  fs.writeFileSync(v0Path, content + "\n", "utf-8");

  const title =
    (typeof flags.title === "string" && flags.title.trim()) ||
    content.split("\n")[0].replace(/^#+\s*/, "").slice(0, 40) ||
    draftId;
  const ts = nowIso();
  memory.drafts[draftId] = {
    id: draftId,
    title,
    v0Path: path.relative(paths.root, v0Path),
    status: "locked",
    deletedChars: 0,
    addedChars: 0,
    userNotes: typeof flags.notes === "string" ? flags.notes.trim() : "",
    createdAt: memory.drafts[draftId]?.createdAt || ts,
    updatedAt: ts,
  };
  saveMemory(paths, memory);

  console.log(
    JSON.stringify(
      {
        ok: true,
        draftId,
        title,
        chars: stripSpacesLen(content),
        v0Path,
      },
      null,
      2
    )
  );
}

function cmdDiff(flags) {
  const paths = getPaths(flags.dir);
  const memory = loadMemory(paths) || defaultMemory();

  let draftId = typeof flags.id === "string" ? flags.id.trim() : "";
  let original = "";
  if (flags["original-file"]) {
    original = fs.readFileSync(path.resolve(flags["original-file"]), "utf-8");
  } else if (draftId) {
    const v0Path = path.join(paths.draftsDir, `${draftId}.v0.md`);
    if (!fs.existsSync(v0Path)) {
      throw new Error(`找不到 draftId "${draftId}" 锁定的 v0 原稿：${v0Path}`);
    }
    original = fs.readFileSync(v0Path, "utf-8");
  } else {
    throw new Error("diff 需要提供 --id <draft_id> 或 --original-file <path>");
  }

  let revised = "";
  if (flags["revised-file"]) {
    revised = fs.readFileSync(path.resolve(flags["revised-file"]), "utf-8");
  } else if (flags["revised-stdin"]) {
    revised = readStdin();
  } else if (typeof flags["revised-text"] === "string") {
    revised = flags["revised-text"];
  } else {
    throw new Error("diff 需要提供 --revised-file <path>、--revised-stdin 或 --revised-text");
  }

  if (!draftId) draftId = makeId("draft");

  // Optionally lock v0 automatically if passed via --original-file and not yet locked
  if (flags["original-file"] && !flags["no-lock"]) {
    fs.mkdirSync(paths.draftsDir, { recursive: true });
    const v0Path = path.join(paths.draftsDir, `${draftId}.v0.md`);
    if (!fs.existsSync(v0Path)) {
      fs.writeFileSync(v0Path, normalizeText(original) + "\n", "utf-8");
    }
    if (!memory.drafts[draftId]) {
      const ts = nowIso();
      memory.drafts[draftId] = {
        id: draftId,
        title:
          (typeof flags.title === "string" && flags.title.trim()) ||
          normalizeText(original).split("\n")[0].replace(/^#+\s*/, "").slice(0, 40) ||
          draftId,
        v0Path: path.relative(paths.root, v0Path),
        status: "editing",
        deletedChars: 0,
        addedChars: 0,
        userNotes: "",
        createdAt: ts,
        updatedAt: ts,
      };
      saveMemory(paths, memory);
    }
  }

  const analysis = analyzeDraftDiff(original, revised, memory.rules);
  const dismissedRules = memory.rules
    .filter((r) => r.status === "dismissed")
    .map((r) => ({ id: r.id, category: r.category, patternBefore: r.patternBefore, patternAfter: r.patternAfter }));

  const activeRulesSummary = memory.rules
    .filter((r) => r.status === "active")
    .map((r) => ({
      id: r.id,
      category: r.category,
      patternBefore: r.patternBefore,
      patternAfter: r.patternAfter,
      hitCount: r.hitCount,
    }));

  console.log(
    JSON.stringify(
      {
        ok: true,
        draftId,
        title: flags.title || memory.drafts[draftId]?.title || draftId,
        ...analysis,
        activeRulesCount: activeRulesSummary.length,
        activeRulesSummary,
        dismissedRules,
      },
      null,
      2
    )
  );
}

function cmdApply(flags) {
  const paths = getPaths(flags.dir);
  const memory = loadMemory(paths) || defaultMemory();
  const draftId =
    (typeof flags.id === "string" && flags.id.trim().replace(/[^a-zA-Z0-9_-]/g, "_")) ||
    makeId("draft");

  let payloadRaw = "";
  if (flags["rules-file"]) {
    payloadRaw = fs.readFileSync(path.resolve(flags["rules-file"]), "utf-8");
  } else if (flags.stdin) {
    payloadRaw = readStdin();
  } else {
    throw new Error("apply 需要提供 --rules-file <path> 或 --stdin");
  }

  const parsed = JSON.parse(payloadRaw);
  const incomingRules = Array.isArray(parsed) ? parsed : parsed.rules || [];
  const dismissIds = Array.isArray(parsed.dismissRuleIds) ? parsed.dismissRuleIds : [];
  const mode = flags.mode === "live" ? "live" : "curated";
  const resurrect = Boolean(flags.resurrect);
  const ts = nowIso();

  // 1. Handle explicit dismissals
  let rulesDismissed = 0;
  for (const rid of dismissIds) {
    const target = memory.rules.find((r) => r.id === rid);
    if (target && target.status !== "dismissed") {
      target.status = "dismissed";
      target.updatedAt = ts;
      rulesDismissed++;
    }
  }

  // 2. Track previous contributions from this draft for idempotency
  const prevDraftRuleIds = new Set(
    memory.rules
      .filter((r) => Array.isArray(r.draftHits) && r.draftHits.includes(draftId))
      .map((r) => r.id)
  );
  const nextDraftRuleIds = new Set();

  let rulesCreated = 0;
  let rulesReinforced = 0;
  let skippedDismissed = 0;

  const findRule = (category, pb, pa) =>
    memory.rules.find((r) => {
      if (r.category !== category) return false;
      if (pb && pb !== EMPTY_ADDED_SENTINEL) return r.patternBefore.trim() === pb;
      return Boolean(pa && r.patternAfter.trim() === pa);
    });

  for (const item of incomingRules) {
    if (!item || !VALID_CATEGORIES.has(item.category)) continue;
    const pb = String(item.patternBefore || "").trim();
    const pa = String(item.patternAfter || "").trim();
    const rationale = String(item.rationale || "").trim();
    if (!pb && !pa) continue;
    if (item.category === "blacklist" && pb.length < 2) continue;
    if (item.category === "replacement" && (pb.length < 2 || pa.length < 2)) continue;

    const existing = findRule(item.category, pb, pa);
    if (existing) {
      if (existing.status === "dismissed" && !resurrect) {
        skippedDismissed++;
        continue;
      }
      if (existing.status === "dismissed" && resurrect) {
        existing.status = "active";
      }
      if (!Array.isArray(existing.draftHits)) existing.draftHits = [];
      const hadHit = existing.draftHits.includes(draftId);
      if (!hadHit) existing.draftHits.push(draftId);
      if (pa) existing.patternAfter = pa;
      if (rationale) existing.rationale = rationale;
      if (mode === "curated") existing.autoSynced = false;
      existing.hitCount = existing.draftHits.length;
      existing.weight = Math.round((1.0 + (existing.hitCount - 1) * 0.35) * 100) / 100;
      existing.updatedAt = ts;
      nextDraftRuleIds.add(existing.id);
      if (!hadHit) rulesReinforced++;
    } else {
      const id = makeId("rule");
      memory.rules.push({
        id,
        category: item.category,
        patternBefore: pb,
        patternAfter: pa,
        rationale,
        draftHits: [draftId],
        hitCount: 1,
        weight: 1.0,
        status: "active",
        autoSynced: mode === "live",
        sourceDraftId: draftId,
        createdAt: ts,
        updatedAt: ts,
      });
      nextDraftRuleIds.add(id);
      rulesCreated++;
    }
  }

  // 3. Idempotent cleanup: if this draft was re-applied, drop stale hits from this draft & prune orphan auto rules
  let orphansPruned = 0;
  for (const oldId of prevDraftRuleIds) {
    if (nextDraftRuleIds.has(oldId)) continue;
    const idx = memory.rules.findIndex((r) => r.id === oldId);
    if (idx === -1) continue;
    const rule = memory.rules[idx];
    if (rule.status === "dismissed") continue;
    rule.draftHits = (rule.draftHits || []).filter((d) => d !== draftId);
    if (rule.draftHits.length === 0 && (mode === "live" || rule.autoSynced)) {
      memory.rules.splice(idx, 1);
      orphansPruned++;
    } else if (rule.draftHits.length > 0) {
      rule.hitCount = rule.draftHits.length;
      rule.weight = Math.round((1.0 + (rule.hitCount - 1) * 0.35) * 100) / 100;
      rule.updatedAt = ts;
    }
  }

  // 4. Update draft ledger
  const prevDraft = memory.drafts[draftId] || { id: draftId, createdAt: ts };
  const deletedChars =
    flags["deleted-chars"] !== undefined
      ? Number(flags["deleted-chars"]) || 0
      : parsed.deletedChars ?? prevDraft.deletedChars ?? 0;
  const addedChars =
    flags["added-chars"] !== undefined
      ? Number(flags["added-chars"]) || 0
      : parsed.addedChars ?? prevDraft.addedChars ?? 0;

  memory.drafts[draftId] = {
    ...prevDraft,
    id: draftId,
    title:
      (typeof flags.title === "string" && flags.title.trim()) ||
      parsed.title ||
      prevDraft.title ||
      draftId,
    status: mode === "live" ? "editing" : "finalized",
    deletedChars,
    addedChars,
    userNotes:
      (typeof flags.notes === "string" ? flags.notes.trim() : undefined) ??
      parsed.userNotes ??
      prevDraft.userNotes ??
      "",
    updatedAt: ts,
  };

  saveMemory(paths, memory);
  const profileResult = writeStyleProfile(paths, memory, { force: Boolean(flags.force) });
  const activeCount = memory.rules.filter((r) => r.status === "active").length;

  console.log(
    JSON.stringify(
      {
        ok: true,
        draftId,
        mode,
        rulesCreated,
        rulesReinforced,
        rulesDismissed,
        skippedDismissed,
        orphansPruned,
        totalActiveRules: activeCount,
        profile: profileResult,
      },
      null,
      2
    )
  );
}

function cmdDismiss(flags) {
  const paths = getPaths(flags.dir);
  const memory = loadMemory(paths);
  if (!memory) throw new Error(`未找到风格记忆库：${paths.memoryPath}`);
  const ruleId = String(flags["rule-id"] || "").trim();
  if (!ruleId) throw new Error("dismiss 需要提供 --rule-id <id>");

  const rule = memory.rules.find((r) => r.id === ruleId);
  if (!rule) throw new Error(`未找到规则 ID：${ruleId}`);

  rule.status = "dismissed";
  rule.updatedAt = nowIso();
  saveMemory(paths, memory);
  const profileResult = writeStyleProfile(paths, memory, { force: Boolean(flags.force) });

  console.log(
    JSON.stringify(
      {
        ok: true,
        dismissedRule: { id: rule.id, category: rule.category, patternBefore: rule.patternBefore },
        profile: profileResult,
      },
      null,
      2
    )
  );
}

function cmdRender(flags) {
  const paths = getPaths(flags.dir);
  const memory = loadMemory(paths);
  if (!memory) throw new Error(`未找到风格记忆库：${paths.memoryPath}（请先运行 init）`);
  const profileResult = writeStyleProfile(paths, memory, { force: Boolean(flags.force) });
  console.log(JSON.stringify({ ok: true, profile: profileResult }, null, 2));
}

function cmdStatus(flags) {
  const paths = getPaths(flags.dir);
  const memory = loadMemory(paths);
  const profileExists = fs.existsSync(paths.profilePath);

  if (!memory) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          initialized: false,
          memoryPath: paths.memoryPath,
          profilePath: paths.profilePath,
          profileExists,
        },
        null,
        2
      )
    );
    return;
  }

  const active = memory.rules.filter((r) => r.status === "active");
  const dismissed = memory.rules.filter((r) => r.status === "dismissed");
  const byCategory = {
    blacklist: active.filter((r) => r.category === "blacklist").length,
    replacement: active.filter((r) => r.category === "replacement").length,
    rhythm_rule: active.filter((r) => r.category === "rhythm_rule").length,
    golden_example: active.filter((r) => r.category === "golden_example").length,
  };

  const out = {
    ok: true,
    initialized: true,
    updatedAt: memory.updatedAt,
    memoryPath: paths.memoryPath,
    profilePath: paths.profilePath,
    profileExists,
    persona: memory.persona,
    trackedDraftsCount: Object.keys(memory.drafts || {}).length,
    activeRulesCount: active.length,
    dismissedRulesCount: dismissed.length,
    byCategory,
  };

  if (flags.verbose) {
    out.activeRules = active;
    out.dismissedRules = dismissed;
    out.drafts = Object.values(memory.drafts || {});
  }

  console.log(JSON.stringify(out, null, 2));
}

function printHelp() {
  console.log(`writing-habit-distiller CLI (zero-dependency)

Usage:
  node habit_distiller.mjs <command> [options]

Commands:
  init      Initialize .writing-habits/style_memory.json and style_profile.md
            --dir <path> --persona "..." --audience "..." --tone "..." [--force]

  lock      Silently lock a v0 original draft snapshot for future diffing
            --dir <path> [--id <slug>] [--title "..."] (--file <path> | --stdin | --text "...") [--force]

  diff      Compare locked v0 (or --original-file) against revised text (with empty_paste_guard)
            --dir <path> [--id <slug>] [--original-file <path>]
            (--revised-file <path> | --revised-stdin | --revised-text "...")

  apply     Idempotently persist curated/live rules for a draft and regenerate style_profile.md
            --dir <path> --id <slug> (--rules-file <path> | --stdin)
            [--title "..."] [--deleted-chars N] [--added-chars M] [--mode curated|live] [--force]

  dismiss   Permanently tombstone a noisy rule so it will never be resurrected
            --dir <path> --rule-id <id> [--force]

  render    Regenerate style_profile.md from style_memory.json
            --dir <path> [--force]

  status    Show Style DNA stats and tracked drafts (--verbose for full rule IDs)
            --dir <path> [--verbose]
`);
}

// ---------------------------------------------------------------------------
// Main Entrypoint
// ---------------------------------------------------------------------------

try {
  const { command, flags } = parseArgs(process.argv.slice(2));
  switch (command) {
    case "init":
      cmdInit(flags);
      break;
    case "lock":
      cmdLock(flags);
      break;
    case "diff":
      cmdDiff(flags);
      break;
    case "apply":
      cmdApply(flags);
      break;
    case "dismiss":
      cmdDismiss(flags);
      break;
    case "render":
      cmdRender(flags);
      break;
    case "status":
      cmdStatus(flags);
      break;
    case "help":
    case "--help":
    case "-h":
      printHelp();
      break;
    default:
      throw new Error(`未知命令: ${command}（运行 help 查看用法）`);
  }
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: err?.message || String(err) }, null, 2));
  process.exit(1);
}
