#!/usr/bin/env node
/**
 * huis302-blueprint-learner v4.0 — Multi-Stage Hub + Linked Plain-Chinese Feynman Blueprint Renderer
 * Author: huis302 (https://github.com/huis302/huis302-skills)
 * Zero external dependencies (Node.js 18+)
 */
import fs from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const args = { input: "", out: "", md: "", course: "", outDir: "", stdin: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--input" || a === "-i") args.input = argv[++i] || "";
    else if (a === "--out" || a === "-o") args.out = argv[++i] || "";
    else if (a === "--md") args.md = argv[++i] || "";
    else if (a === "--course") args.course = argv[++i] || "";
    else if (a === "--out-dir") args.outDir = argv[++i] || "";
    else if (a === "--stdin") args.stdin = true;
  }
  return args;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function validateTopic(spec) {
  const errs = [];
  if (!spec?.meta?.title) errs.push("meta.title is required");
  if (!Array.isArray(spec?.blueprint?.nodes) || spec.blueprint.nodes.length < 2) {
    errs.push("blueprint.nodes must have at least 2 items");
  }
  if (!Array.isArray(spec?.checklist) || spec.checklist.length < 2) {
    errs.push("checklist must have at least 2 items");
  }
  if (!Array.isArray(spec?.relations?.steps) || spec.relations.steps.length < 2) {
    errs.push("relations.steps must have at least 2 items");
  }
  if (!Array.isArray(spec?.learningPath?.steps) || spec.learningPath.steps.length < 1) {
    errs.push("learningPath.steps must have at least 1 item");
  }
  if (errs.length) throw new Error("Invalid topic JSON:\n- " + errs.join("\n- "));
}

const BASE_CSS = `
:root {
  --bg: #ffffff;
  --paper: #fafcfd;
  --ink: #1b242c;
  --muted: #5e6d7a;
  --line: #e4e9ee;
  --accent: #135d66;
  --accent-bg: #eef7f7;
  --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  color: var(--ink);
  background-color: var(--bg);
  background-image:
    linear-gradient(to right, rgba(19, 93, 102, 0.03) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(19, 93, 102, 0.03) 1px, transparent 1px);
  background-size: 28px 28px;
  font: 15.5px/1.8 var(--sans);
  font-variant-numeric: tabular-nums;
}
a { color: inherit; }
`;

function renderHubHtml(hub) {
  const groups = hub.groups || [];
  const allStages = groups.flatMap((g) => g.stages || []);
  const hubClientData = JSON.stringify({ stages: allStages }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(hub.title)} · 学习路线总览</title>
<style>
${BASE_CSS}
main { max-width: 820px; margin: 0 auto; padding: 52px 24px 96px; }
h1 { margin: 0; font-size: 30px; line-height: 1.3; font-weight: 700; letter-spacing: -0.02em; }
.sub { margin: 10px 0 0; font-size: 16px; color: var(--muted); }
.overview {
  margin: 24px 0 36px;
  padding: 16px 20px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  color: var(--ink);
}
.group { margin-top: 32px; }
.group-title {
  margin: 0 0 14px;
  font-size: 14px;
  font-weight: 700;
  color: var(--accent);
  display: flex;
  align-items: center;
  gap: 8px;
}
.stage-list { display: grid; gap: 12px; }
.stage-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 20px 22px;
  background: #fff;
  border: 1.5px solid var(--line);
  border-radius: 12px;
  text-decoration: none;
  transition: border-color 0.15s ease, transform 0.15s ease, background 0.15s ease;
}
.stage-card:hover { border-color: var(--accent); background: #fafdfd; transform: translateY(-1px); }
.stage-left { display: grid; gap: 4px; }
.stage-meta { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--muted); }
.stage-num { font: 700 13px var(--mono); color: var(--accent); background: var(--accent-bg); padding: 2px 8px; border-radius: 6px; }
.stage-title { font-size: 18px; font-weight: 700; color: var(--ink); }
.stage-tag { font-size: 14.5px; color: var(--muted); margin: 0; }
.stage-right { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex: none; }
.enter-btn {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--accent);
  background: var(--accent-bg);
  padding: 6px 13px;
  border-radius: 8px;
  white-space: nowrap;
}
.stage-prog { font: 500 12.5px var(--mono); color: var(--muted); }
.stage-card.is-pending { border-style: dashed; cursor: pointer; }
.stage-card.is-pending .enter-btn { background: #f2f4f7; color: var(--muted); }

.after-box {
  margin-top: 34px;
  padding: 16px 20px;
  border: 1px dashed #c8d3dc;
  border-radius: 12px;
  background: var(--paper);
  font-size: 14.5px;
  color: var(--muted);
}
.after-box strong { color: var(--ink); }
.toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--ink);
  color: #fff;
  padding: 10px 18px;
  border-radius: 9px;
  font-size: 13.5px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.toast.show { opacity: 1; }
@media (max-width: 640px) {
  .stage-card { flex-direction: column; align-items: flex-start; }
  .stage-right { flex-direction: row; align-items: center; width: 100%; justify-content: space-between; }
}
</style>
</head>
<body>
<main>
  <h1>${esc(hub.title)}</h1>
  ${hub.subtitle ? `<p class="sub">${esc(hub.subtitle)}</p>` : ""}
  ${hub.overview ? `<div class="overview">${esc(hub.overview)}</div>` : ""}

  ${groups
    .map(
      (g) => `
    <div class="group">
      <p class="group-title">${esc(g.name)}</p>
      <div class="stage-list">
        ${(g.stages || [])
          .map((st) => {
            const ready = st.ready !== false && st.file;
            if (ready) {
              return `
              <a class="stage-card" href="./${esc(st.file)}" data-skey="${esc(st.storageKey || "")}" data-total="${esc(st.totalItems || 0)}">
                <div class="stage-left">
                  <div class="stage-meta">
                    <span class="stage-num">第 ${esc(st.step)} 站</span>
                    ${st.time ? `<span>${esc(st.time)}</span>` : ""}
                  </div>
                  <div class="stage-title">${esc(st.title)}</div>
                  <p class="stage-tag">${esc(st.tagline || "")}</p>
                </div>
                <div class="stage-right">
                  <span class="enter-btn">进入学习 →</span>
                  <span class="stage-prog" data-prog-slot></span>
                </div>
              </a>`;
            }
            return `
            <div class="stage-card is-pending" data-copy-prompt="${esc(st.prompt || `用 huis302-blueprint-learner 展开讲解：${st.title}`)}">
              <div class="stage-left">
                <div class="stage-meta">
                  <span class="stage-num">第 ${esc(st.step)} 站</span>
                  <span>待按需展开</span>
                </div>
                <div class="stage-title">${esc(st.title)}</div>
                <p class="stage-tag">${esc(st.tagline || "")}</p>
              </div>
              <div class="stage-right">
                <span class="enter-btn">复制生成指令</span>
              </div>
            </div>`;
          })
          .join("")}
      </div>
    </div>`
    )
    .join("")}

  ${hub.afterNote ? `<div class="after-box"><strong>练完之后呢？</strong>${esc(hub.afterNote)}</div>` : ""}
</main>
<div class="toast" id="toast"></div>
<script>
const HUB = ${hubClientData};
document.querySelectorAll('.stage-card[data-skey]').forEach(card => {
  const key = card.dataset.skey;
  const total = Number(card.dataset.total || 0);
  const slot = card.querySelector('[data-prog-slot]');
  if (!key || !total || !slot) return;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    const done = Object.values(saved).filter(Boolean).length;
    slot.textContent = done > 0 ? ('已搞懂 ' + done + ' / ' + total) : ('共 ' + total + ' 个知识点');
  } catch {
    slot.textContent = '共 ' + total + ' 个知识点';
  }
});
const toast = document.getElementById('toast');
document.querySelectorAll('[data-copy-prompt]').forEach(el => {
  el.addEventListener('click', () => {
    const txt = el.dataset.copyPrompt;
    navigator.clipboard?.writeText(txt);
    toast.textContent = '已复制追问指令：「' + txt + '」';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2600);
  });
});
</script>
</body>
</html>
`;
}

function renderHubMarkdown(hub) {
  const out = [`# ${hub.title}（学习路线总览）`];
  if (hub.subtitle) out.push(`\n${hub.subtitle}`);
  if (hub.overview) out.push(`\n> ${hub.overview}`);
  for (const g of hub.groups || []) {
    out.push(`\n## ${g.name}\n`);
    for (const st of g.stages || []) {
      const link = st.file ? `[${st.title}](./${st.file.replace(/\.html?$/i, ".md")})` : st.title;
      out.push(`- **第 ${st.step} 站｜${link}**（${st.time || ""}）：${st.tagline || ""}`);
    }
  }
  if (hub.afterNote) out.push(`\n> 练完之后：${hub.afterNote}`);
  return out.join("\n") + "\n";
}

function renderTopicHtml(spec) {
  const nodes = spec.blueprint.nodes || [];
  const checklist = spec.checklist || [];
  const relSteps = spec.relations?.steps || [];
  const relLinks = spec.relations?.links || [];
  const lab = spec.relations?.lab || null;
  const pathSteps = spec.learningPath?.steps || [];
  const skipNow = spec.learningPath?.skipNow || [];
  const misconceptions = spec.learningPath?.misconceptions || [];
  const selfCheck = spec.learningPath?.selfCheck || [];
  const contextChain = spec.meta?.contextChain || [];
  const storageKey = spec.storageKey || `huis302_bp4_${(spec.meta.title || "topic").slice(0, 40)}`;

  const levelMap = {
    must: { text: "必懂", cls: "lv-must" },
    next: { text: "了解", cls: "lv-next" },
    skip: { text: "先跳过", cls: "lv-skip" },
  };

  const clientData = JSON.stringify({
    storageKey,
    nodes,
    checklist,
    relSteps,
    lab,
  }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.meta.title)}</title>
<style>
${BASE_CSS}
body.drawer-open { overflow: hidden; }
.nav {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--line);
}
.nav-inner {
  max-width: 820px;
  margin: 0 auto;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.nav-links { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; }
.nav-links a { text-decoration: none; color: var(--muted); font-size: 13.5px; font-weight: 500; }
.nav-links a:hover { color: var(--accent); }
.nav-back {
  color: var(--accent) !important;
  font-weight: 600 !important;
  padding: 2px 9px;
  border-radius: 6px;
  background: var(--accent-bg);
}
.nav-stat { font-size: 13px; color: var(--muted); white-space: nowrap; }
.nav-stat strong { color: var(--accent); }

main { max-width: 820px; margin: 0 auto; padding: 40px 24px 96px; }
.doc-head { margin-bottom: 36px; }
h1 { margin: 0; font-size: 28px; line-height: 1.3; font-weight: 700; letter-spacing: -0.02em; }
.doc-sub { margin: 8px 0 0; font-size: 15.5px; color: var(--muted); }
.context-bar {
  margin-top: 16px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}
.ctx-node {
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: #fff;
  text-decoration: none;
  color: var(--muted);
  transition: border-color 0.14s ease, color 0.14s ease;
}
a.ctx-node:hover { border-color: var(--accent); color: var(--accent); }
.ctx-node.is-cur { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); font-weight: 600; }

section { margin-top: 52px; scroll-margin-top: 68px; }
section:first-of-type { margin-top: 0; }
h2 {
  margin: 0 0 18px;
  font-size: 18px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
h2 .sec-no { font: 600 13px var(--mono); color: var(--accent); }

.bp-sheet { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
.bp-chain { display: grid; grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); gap: 10px; }
.bp-step {
  text-align: left;
  background: var(--paper);
  border: 1.5px solid var(--line);
  border-radius: 10px;
  padding: 13px 13px 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.bp-step:hover { border-color: var(--accent); }
.bp-step.active { border-color: var(--accent); background: var(--accent-bg); }
.bp-step-num { display: block; font: 600 12px var(--mono); color: var(--accent); margin-bottom: 4px; }
.bp-step-title { display: block; font-size: 15px; font-weight: 700; color: var(--ink); line-height: 1.35; }
.bp-step-kw {
  display: inline-block;
  margin-top: 6px;
  font: 600 12px/1.3 var(--mono), var(--sans);
  color: var(--accent);
  background: rgba(19, 93, 102, 0.08);
  padding: 2px 7px;
  border-radius: 5px;
}
.bp-step.active .bp-step-kw { background: rgba(19, 93, 102, 0.14); }

.bp-plain-panel { margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--line); display: grid; gap: 10px; }
.bp-plain-main { margin: 0; font-size: 15.5px; color: var(--ink); }
.bp-io-line { margin: 0; font-size: 14.5px; color: var(--muted); }
.bp-io-line strong { color: var(--ink); font-weight: 600; }
.bp-panel-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.bp-term-chip { display: inline-block; font-size: 13px; color: var(--accent); background: var(--accent-bg); padding: 3px 10px; border-radius: 6px; }

.flt-bar { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; align-items: center; justify-content: space-between; }
.flt-group { display: flex; gap: 8px; flex-wrap: wrap; }
.flt-tip { font-size: 13px; color: var(--muted); }
.flt { border: 1px solid var(--line); background: #fff; color: var(--muted); font: 500 13px var(--sans); padding: 4px 12px; border-radius: 999px; cursor: pointer; }
.flt.active { background: var(--ink); color: #fff; border-color: var(--ink); }
.ck-list { background: #fff; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
.ck-row { padding: 17px 20px; border-top: 1px solid var(--line); display: grid; gap: 6px; transition: background 0.14s ease; }
.ck-row:first-child { border-top: none; }
.ck-row.hidden { display: none; }
.ck-row.is-done { background: #fafdfb; }
.ck-row.is-linked { box-shadow: inset 3px 0 0 var(--accent); background: #f7fbfb; }
.ck-row.has-deep:hover { background: #f9fcfc; }
.ck-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.ck-left { display: flex; align-items: center; gap: 10px; }
.ck-left input { width: 16px; height: 16px; accent-color: var(--accent); cursor: pointer; flex: none; }
.ck-title-btn { border: none; background: none; padding: 0; text-align: left; font: 600 15.5px/1.4 var(--sans); color: var(--ink); cursor: pointer; }
.ck-title-btn:hover { color: var(--accent); }
.ck-kw {
  font: 600 12px/1.3 var(--mono), var(--sans);
  color: var(--accent);
  background: rgba(19, 93, 102, 0.07);
  padding: 2px 7px;
  border-radius: 5px;
  white-space: nowrap;
}
.ck-row.is-done .ck-title-btn { text-decoration: line-through; color: var(--muted); }
.ck-right { display: flex; align-items: center; gap: 8px; }
.lv { font-size: 12.5px; font-weight: 600; padding: 2px 8px; border-radius: 5px; white-space: nowrap; }
.lv-must { background: var(--accent-bg); color: var(--accent); }
.lv-next { background: #f2f4f7; color: var(--muted); }
.lv-skip { background: #f7f8fa; color: #8794a1; }
.deep-btn { border: 1px solid var(--line); background: #fff; color: var(--accent); font: 600 12.5px var(--sans); padding: 3px 10px; border-radius: 6px; cursor: pointer; white-space: nowrap; }
.deep-btn:hover { border-color: var(--accent); background: var(--accent-bg); }
.ck-summary { margin: 0 0 0 26px; color: var(--ink); }
.ck-example { margin: 0 0 0 26px; font-size: 14px; color: var(--muted); }

/* Slide-over Deep-Dive Drawer */
.drawer-mask { position: fixed; inset: 0; z-index: 60; background: rgba(18, 28, 36, 0.34); backdrop-filter: blur(2px); opacity: 0; pointer-events: none; transition: opacity 0.2s ease; }
.drawer-mask.open { opacity: 1; pointer-events: auto; }
.drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 61; width: min(580px, 94vw); background: #ffffff; border-left: 1px solid var(--line); box-shadow: -16px 0 44px rgba(15, 25, 35, 0.14); display: flex; flex-direction: column; transform: translateX(100%); transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1); }
.drawer.open { transform: translateX(0); }
.drawer-head { padding: 18px 24px; border-bottom: 1px solid var(--line); display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.drawer-kicker { font: 600 12px var(--mono); color: var(--accent); margin-bottom: 4px; }
.drawer-head h3 { margin: 0; font-size: 20px; line-height: 1.35; }
.drawer-close { border: 1px solid var(--line); background: #fff; color: var(--muted); font: 600 13px var(--sans); padding: 5px 11px; border-radius: 7px; cursor: pointer; flex: none; }
.drawer-body { flex: 1; overflow-y: auto; padding: 22px 24px 32px; display: grid; gap: 22px; align-content: start; }
.dd-sec-label { font-size: 13px; font-weight: 700; color: var(--accent); margin: 0 0 8px; }
.dd-why { margin: 0; padding: 14px 16px; background: var(--paper); border: 1px solid var(--line); border-radius: 10px; }
.dd-steps { display: grid; gap: 12px; }
.dd-step { padding: 14px 16px; border: 1px solid var(--line); border-radius: 10px; background: #fff; }
.dd-step-title { font-weight: 700; font-size: 15px; margin-bottom: 5px; }
.dd-step-detail { margin: 0; font-size: 14.5px; }
.dd-demo { margin-top: 10px; padding: 9px 12px; background: #f5f8fa; border-radius: 7px; font: 500 13.5px/1.65 var(--mono); color: #134b52; white-space: pre-wrap; word-break: break-word; }
.dd-takeaway { padding: 13px 16px; background: var(--accent-bg); border-radius: 10px; color: #104950; font-weight: 600; margin: 0; }
.dd-terms { display: grid; gap: 8px; }
.dd-term-row { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 14px; padding-top: 8px; border-top: 1px solid var(--line); }
.dd-term-row:first-child { border-top: none; padding-top: 0; }
.dd-term-tech { font-family: var(--mono); font-size: 13px; color: var(--accent); background: var(--accent-bg); padding: 1px 7px; border-radius: 5px; }
.drawer-foot { padding: 14px 24px; border-top: 1px solid var(--line); background: var(--paper); display: flex; align-items: center; justify-content: space-between; gap: 10px; }

/* 03 Lab & Walkthrough */
.lab-box { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 22px; margin-bottom: 16px; display: grid; gap: 24px; }
.lab-title { font-weight: 700; font-size: 15.5px; margin-bottom: 4px; display: block; }
.lab-hint { font-size: 13.5px; color: var(--muted); margin: 0 0 12px; }
.seg-btns { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.seg-btn, .train-btn { border: 1.5px solid var(--line); background: var(--paper); color: var(--ink); font: 600 14px var(--sans); padding: 7px 14px; border-radius: 8px; cursor: pointer; }
.seg-btn.active { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
.train-btn.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.train-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.sentence-stage { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 12px 14px; background: var(--paper); border: 1px solid var(--line); border-radius: 9px; margin-bottom: 12px; font-size: 15.5px; font-weight: 600; }
.tok { padding: 2px 8px; border-radius: 6px; background: #fff; border: 1px solid var(--line); }
.tok.hi { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
.tok.masked { background: #1b242c; color: #fff; border-color: #1b242c; }
.lab-explain { margin: 0 0 12px; font-size: 15px; color: var(--ink); white-space: pre-line; }
.bar-list { display: grid; gap: 8px; }
.bar-row { display: grid; grid-template-columns: 118px 1fr 56px; align-items: center; gap: 10px; font-size: 14px; }
.bar-track { height: 10px; background: #eef2f5; border-radius: 999px; overflow: hidden; }
.bar-fill { height: 100%; background: #a8b7c4; border-radius: 999px; transition: width 0.3s ease; }
.bar-fill.is-primary { background: var(--accent); }
.bar-pct { text-align: right; font-family: var(--mono); color: var(--muted); font-size: 13px; }
.bar-row.is-primary .bar-lbl, .bar-row.is-primary .bar-pct { color: var(--accent); font-weight: 600; }
.lab-divider { border: none; border-top: 1px solid var(--line); margin: 0; }
.train-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.loss-pill { font: 600 13.5px var(--mono); color: var(--accent); background: var(--accent-bg); padding: 4px 11px; border-radius: 6px; }
.reply-box { padding: 14px 16px; background: var(--paper); border: 1px solid var(--line); border-radius: 10px; font-size: 14.5px; white-space: pre-line; margin-bottom: 10px; }

.walk-box { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 20px 22px; }
.walk-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
.walk-title { font-weight: 700; font-size: 15.5px; }
.walk-btns { display: flex; gap: 6px; }
.wbtn { border: 1px solid var(--line); background: #fff; color: var(--ink); font: 500 13px var(--sans); padding: 5px 12px; border-radius: 7px; cursor: pointer; }
.wbtn:hover { border-color: var(--accent); color: var(--accent); }
.walk-steps { display: grid; gap: 10px; }
.wstep { border: 1px solid var(--line); border-radius: 9px; padding: 13px 16px; cursor: pointer; }
.wstep:hover { border-color: var(--accent); }
.wstep.active { border-color: var(--accent); background: var(--accent-bg); }
.wstep-head { font-weight: 600; margin-bottom: 3px; }
.wstep-flow { margin: 0; font-size: 14.5px; color: var(--muted); }

.rel-links { margin-top: 16px; background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 16px 20px; }
.rel-links ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
.rel-links li { padding-top: 10px; border-top: 1px solid var(--line); }
.rel-links li:first-child { padding-top: 0; border-top: none; }
.rel-pair { font-weight: 600; color: var(--accent); margin-right: 8px; }

/* 04 Path & Chapter Footer */
.path-list { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 18px 22px; display: grid; gap: 14px; }
.path-item { display: grid; grid-template-columns: 74px 1fr; gap: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
.path-item:first-child { padding-top: 0; border-top: none; }
.path-time { font: 600 13px var(--mono); color: var(--accent); padding-top: 2px; }
.path-item strong { display: block; margin-bottom: 2px; }
.path-item p { margin: 0; color: var(--muted); font-size: 14.5px; }

.sub-block { margin-top: 18px; }
.sub-heading { font-size: 14px; font-weight: 700; color: var(--muted); margin: 0 0 10px; }
.plain-box { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 14px 20px; }
.plain-box ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; color: var(--muted); }
.plain-box strong { color: var(--ink); }

.quiz-list { display: grid; gap: 8px; }
details.quiz { background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 12px 16px; }
details.quiz summary { cursor: pointer; font-weight: 600; }
details.quiz p { margin: 8px 0 0; color: var(--muted); font-size: 14.5px; }

.chapter-pager {
  margin-top: 44px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.pager-card {
  display: block;
  padding: 16px 18px;
  background: #fff;
  border: 1.5px solid var(--line);
  border-radius: 12px;
  text-decoration: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.pager-card:hover { border-color: var(--accent); background: var(--accent-bg); }
.pager-card.is-next { border-color: var(--accent); }
.pager-dir { font-size: 12.5px; font-weight: 600; color: var(--accent); display: block; margin-bottom: 3px; }
.pager-title { font-size: 15.5px; font-weight: 700; color: var(--ink); }
.scope-note { margin-top: 32px; font-size: 13px; color: var(--muted); }
</style>
</head>
<body>
<nav class="nav">
  <div class="nav-inner">
    <div class="nav-links">
      ${spec.hubLink ? `<a class="nav-back" href="./${esc(spec.hubLink)}">← 返回总览</a>` : ""}
      <a href="#s-map">01 全局蓝图</a>
      <a href="#s-list">02 知识清单</a>
      <a href="#s-rel">03 动手体验</a>
      <a href="#s-path">04 学习路径</a>
    </div>
    <div class="nav-stat">已搞懂 <strong id="prog-count">0 / ${checklist.length}</strong></div>
  </div>
</nav>

<main>
  <header class="doc-head">
    <h1>${esc(spec.meta.title)}</h1>
    ${spec.meta.subtitle ? `<p class="doc-sub">${esc(spec.meta.subtitle)}</p>` : ""}
    ${
      contextChain.length
        ? `<div class="context-bar">
            <span>整体位置：</span>
            ${contextChain
              .map((c, i) => {
                const sep = i > 0 ? `<span style="color:#c5cfd8">→</span>` : "";
                if (c.href && !c.current) {
                  return `${sep}<a class="ctx-node" href="./${esc(c.href)}">${esc(c.label)}</a>`;
                }
                return `${sep}<span class="ctx-node ${c.current ? "is-cur" : ""}">${esc(c.label)}</span>`;
              })
              .join("")}
            ${spec.meta.contextSuffix ? `<span style="margin-left:4px;color:#8794a1;">${esc(spec.meta.contextSuffix)}</span>` : ""}
          </div>`
        : ""
    }
  </header>

  <section id="s-map">
    <h2><span class="sec-no">01</span>全局蓝图</h2>
    <div class="bp-sheet">
      <div class="bp-chain" id="bp-chain">
        ${nodes
          .map(
            (n, i) => `
          <button class="bp-step ${i === 0 ? "active" : ""}" data-node="${esc(n.id)}">
            <span class="bp-step-num">${esc(n.step || `0${i + 1}`)}</span>
            <span class="bp-step-title">${esc(n.title)}</span>
            ${n.keyword || n.tag ? `<span class="bp-step-kw">${esc(n.keyword || n.tag)}</span>` : ""}
          </button>`
          )
          .join("")}
      </div>
      <div class="bp-plain-panel">
        <p class="bp-plain-main" id="bp-plain">${esc(nodes[0]?.plain || nodes[0]?.process || "")}</p>
        <p class="bp-io-line"><strong>进来的东西：</strong><span id="io-in">${esc(nodes[0]?.input || "")}</span>　→　<strong>出去的东西：</strong><span id="io-out">${esc(nodes[0]?.output || "")}</span></p>
        <div class="bp-panel-foot">
          <span class="bp-term-chip" id="bp-term" style="${nodes[0]?.term ? "" : "display:none;"}">专业叫法：${esc(nodes[0]?.term || "")}</span>
          <button class="deep-btn" id="bp-open-deep" style="display:none;">点开讲透这一步 →</button>
        </div>
      </div>
    </div>
  </section>

  <section id="s-list">
    <h2><span class="sec-no">02</span>知识清单</h2>
    <div class="flt-bar" id="flt-bar">
      <div class="flt-group">
        <button class="flt active" data-flt="all">全部 (${checklist.length})</button>
        <button class="flt" data-flt="must">必懂 (${checklist.filter((c) => c.level === "must").length})</button>
        <button class="flt" data-flt="next">了解 (${checklist.filter((c) => c.level === "next").length})</button>
        <button class="flt" data-flt="skip">先跳过 (${checklist.filter((c) => c.level === "skip").length})</button>
      </div>
      <span class="flt-tip">点任意一条「展开讲透」看一步步推演</span>
    </div>
    <div class="ck-list" id="ck-list">
      ${checklist
        .map((c, idx) => {
          const lm = levelMap[c.level] || levelMap.must;
          const hasDeep = Boolean(c.deepDive);
          return `
          <div class="ck-row ${hasDeep ? "has-deep" : ""}" data-level="${esc(c.level || "must")}" data-node-ref="${esc(c.nodeId || "")}">
            <div class="ck-head">
              <div class="ck-left" style="flex-wrap:wrap;gap:6px 10px;">
                <input type="checkbox" data-ck="${esc(c.id)}" aria-label="标记已搞懂">
                <button class="ck-title-btn" ${hasDeep ? `data-open-idx="${idx}"` : ""}>${esc(c.title)}</button>
                ${c.keyword ? `<span class="ck-kw">${esc(c.keyword)}</span>` : ""}
              </div>
              <div class="ck-right">
                <span class="lv ${lm.cls}">${lm.text}</span>
                ${hasDeep ? `<button class="deep-btn" data-open-idx="${idx}">展开讲透 →</button>` : ""}
              </div>
            </div>
            <p class="ck-summary">${esc(c.summary)}</p>
            ${c.example ? `<p class="ck-example">例：${esc(c.example)}</p>` : ""}
          </div>`;
        })
        .join("")}
    </div>
  </section>

  <section id="s-rel">
    <h2><span class="sec-no">03</span>知识点关联与动手体验</h2>

    ${
      lab
        ? `<div class="lab-box">
             ${
               lab.trainer?.stages?.length
                 ? `<div>
                      <span class="lab-title">${esc(lab.trainer.title)}</span>
                      <p class="lab-hint">${esc(lab.trainer.hint || "")}</p>
                      <div class="sentence-stage" id="tr-sentence"></div>
                      <div class="train-bar">
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                          <button class="train-btn primary" id="btn-train-next">下一步 →</button>
                          <button class="train-btn" id="btn-train-reset">重置</button>
                        </div>
                        <span class="loss-pill" id="tr-status"></span>
                      </div>
                      <p class="lab-explain" id="tr-note"></p>
                      <div class="bar-list" id="tr-bars"></div>
                    </div>`
                 : ""
             }
             ${lab.trainer?.stages?.length && lab.scenarios?.length ? `<hr class="lab-divider">` : ""}
             ${
               lab.scenarios?.length
                 ? `<div>
                      <span class="lab-title">${esc(lab.title || "")}</span>
                      ${lab.note ? `<p class="lab-hint">${esc(lab.note)}</p>` : ""}
                      <div class="seg-btns" id="lab-sc-btns">
                        ${lab.scenarios
                          .map(
                            (sc, idx) =>
                              `<button class="seg-btn ${idx === 0 ? "active" : ""}" data-sc="${idx}">${esc(sc.label)}</button>`
                          )
                          .join("")}
                      </div>
                      <div class="reply-box" id="lab-sc-reply" style="display:none;"></div>
                      <p class="lab-explain" id="lab-sc-explain"></p>
                      <div class="bar-list" id="lab-sc-bars"></div>
                    </div>`
                 : ""
             }
           </div>`
        : ""
    }

    <div class="walk-box">
      <div class="walk-top">
        <span class="walk-title">${esc(spec.relations?.caseTitle || "用同一句话串完所有步骤")}</span>
        <div class="walk-btns">
          <button class="wbtn" id="btn-prev">上一步</button>
          <button class="wbtn" id="btn-next">下一步</button>
        </div>
      </div>
      <div class="walk-steps" id="walk-steps">
        ${relSteps
          .map(
            (st, idx) => `
          <div class="wstep ${idx === 0 ? "active" : ""}" data-step="${idx}" data-step-node="${esc(st.nodeId || "")}">
            <div class="wstep-head">${esc(st.title)}</div>
            <p class="wstep-flow">${esc(st.plain || `${st.input} → ${st.action} → ${st.output}`)}</p>
          </div>`
          )
          .join("")}
      </div>
    </div>

    ${
      relLinks.length
        ? `<div class="rel-links">
            <ul>
              ${relLinks.map((l) => `<li><span class="rel-pair">${esc(l.from)} → ${esc(l.to)}</span>${esc(l.why)}</li>`).join("")}
            </ul>
          </div>`
        : ""
    }
  </section>

  <section id="s-path">
    <h2><span class="sec-no">04</span>具体学习路径</h2>
    <div class="path-list">
      ${pathSteps
        .map(
          (p) => `
        <div class="path-item">
          <div class="path-time">${esc(p.time)}</div>
          <div>
            <strong>${esc(p.title)}</strong>
            <p>${esc(p.action)}</p>
          </div>
        </div>`
        )
        .join("")}
    </div>

    ${
      misconceptions.length
        ? `<div class="sub-block">
             <p class="sub-heading">最容易搞混的事</p>
             <div class="plain-box">
               <ul>
                 ${misconceptions.map((m) => `<li><strong>容易以为：</strong>${esc(m.wrong)}<br><strong>其实是：</strong>${esc(m.right)}</li>`).join("")}
               </ul>
             </div>
           </div>`
        : ""
    }

    ${
      skipNow.length
        ? `<div class="sub-block">
             <p class="sub-heading">现阶段先别学</p>
             <div class="plain-box">
               <ul>
                 ${skipNow.map((s) => `<li><strong>${esc(s.item)}</strong>：${esc(s.reason)}</li>`).join("")}
               </ul>
             </div>
           </div>`
        : ""
    }

    ${
      selfCheck.length
        ? `<div class="sub-block">
             <p class="sub-heading">讲给别人听试试（答得出来就是真懂了）</p>
             <div class="quiz-list">
               ${selfCheck
                 .map(
                   (q, i) => `
                 <details class="quiz">
                   <summary>${i + 1}. ${esc(q.q)}</summary>
                   <p>${esc(q.a)}</p>
                 </details>`
                 )
                 .join("")}
             </div>
           </div>`
        : ""
    }
  </section>

  ${
    spec.prev || spec.next || spec.hubLink
      ? `<div class="chapter-pager">
           ${
             spec.prev
               ? `<a class="pager-card" href="./${esc(spec.prev.href)}"><span class="pager-dir">← 上一站</span><span class="pager-title">${esc(spec.prev.title)}</span></a>`
               : spec.hubLink
                 ? `<a class="pager-card" href="./${esc(spec.hubLink)}"><span class="pager-dir">← 返回路线总览</span><span class="pager-title">查看全部阶段</span></a>`
                 : ""
           }
           ${
             spec.next
               ? `<a class="pager-card is-next" href="./${esc(spec.next.href)}"><span class="pager-dir">学完这一站 · 继续下一站 →</span><span class="pager-title">${esc(spec.next.title)}</span></a>`
               : spec.hubLink
                 ? `<a class="pager-card is-next" href="./${esc(spec.hubLink)}"><span class="pager-dir">全部阶段已学完 · 返回总览 ↗</span><span class="pager-title">查看整体学习进度</span></a>`
                 : ""
           }
         </div>`
      : ""
  }

  ${spec.meta.scope ? `<p class="scope-note">说明：${esc(spec.meta.scope)}</p>` : ""}
</main>

<div class="drawer-mask" id="drawer-mask"></div>
<aside class="drawer" id="drawer" aria-hidden="true">
  <div class="drawer-head">
    <div>
      <div class="drawer-kicker" id="dd-kicker">知识点深潜详解</div>
      <h3 id="dd-title"></h3>
    </div>
    <button class="drawer-close" id="dd-close">关闭 (Esc)</button>
  </div>
  <div class="drawer-body" id="dd-body"></div>
  <div class="drawer-foot">
    <button class="wbtn" id="dd-prev">← 上一条</button>
    <button class="deep-btn" id="dd-mark">✓ 懂了，打个勾</button>
    <button class="wbtn" id="dd-next">下一条 →</button>
  </div>
</aside>

<script>
const DATA = ${clientData};
const nodesById = Object.fromEntries(DATA.nodes.map(n => [n.id, n]));
const bpBtns = [...document.querySelectorAll('.bp-step')];
const ckRows = [...document.querySelectorAll('.ck-row')];
const wSteps = [...document.querySelectorAll('.wstep')];
const bpOpenDeepBtn = document.getElementById('bp-open-deep');
let curStep = 0;
let curDrawerIdx = -1;

function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function findChecklistIdxByNode(nodeId) {
  return DATA.checklist.findIndex(c => c.nodeId === nodeId && c.deepDive);
}

function selectNode(id, syncWalk = false) {
  const n = nodesById[id];
  if (!n) return;
  bpBtns.forEach(b => b.classList.toggle('active', b.dataset.node === id));
  ckRows.forEach(r => r.classList.toggle('is-linked', r.dataset.nodeRef === id));
  document.getElementById('bp-plain').textContent = n.plain || n.process || '';
  document.getElementById('io-in').textContent = n.input || '';
  document.getElementById('io-out').textContent = n.output || '';
  const termEl = document.getElementById('bp-term');
  if (n.term) {
    termEl.style.display = 'inline-block';
    termEl.textContent = '专业叫法：' + n.term;
  } else {
    termEl.style.display = 'none';
  }
  const matchIdx = findChecklistIdxByNode(id);
  if (matchIdx >= 0) {
    bpOpenDeepBtn.style.display = 'inline-block';
    bpOpenDeepBtn.dataset.openIdx = String(matchIdx);
  } else {
    bpOpenDeepBtn.style.display = 'none';
  }
  if (syncWalk) {
    const idx = DATA.relSteps.findIndex(s => s.nodeId === id);
    if (idx >= 0) {
      curStep = idx;
      wSteps.forEach((w, i) => w.classList.toggle('active', i === idx));
    }
  }
}

function selectStep(idx) {
  curStep = (idx + DATA.relSteps.length) % DATA.relSteps.length;
  wSteps.forEach((w, i) => w.classList.toggle('active', i === curStep));
  const nodeId = DATA.relSteps[curStep]?.nodeId;
  if (nodeId) selectNode(nodeId, false);
}

bpBtns.forEach(b => b.addEventListener('click', () => selectNode(b.dataset.node, true)));
wSteps.forEach(w => w.addEventListener('click', () => selectStep(Number(w.dataset.step))));
document.getElementById('btn-prev').addEventListener('click', () => selectStep(curStep - 1));
document.getElementById('btn-next').addEventListener('click', () => selectStep(curStep + 1));

// Deep-Dive Drawer
const mask = document.getElementById('drawer-mask');
const drawer = document.getElementById('drawer');
const ddKicker = document.getElementById('dd-kicker');
const ddTitle = document.getElementById('dd-title');
const ddBody = document.getElementById('dd-body');
const ddMark = document.getElementById('dd-mark');

function openDrawer(idx) {
  const item = DATA.checklist[idx];
  if (!item || !item.deepDive) return;
  curDrawerIdx = idx;
  const dd = item.deepDive;
  ddKicker.textContent = '知识清单 ' + (idx + 1) + ' / ' + DATA.checklist.length + ' · 拆碎讲透';
  ddTitle.textContent = item.title;

  let html = '';
  if (dd.why) html += '<div><p class="dd-sec-label">为什么要做这一步？</p><p class="dd-why">' + escHtml(dd.why) + '</p></div>';
  if (dd.steps?.length) {
    html += '<div><p class="dd-sec-label">一步步拆开看（零跳步）</p><div class="dd-steps">' +
      dd.steps.map(st =>
        '<div class="dd-step">' +
          '<div class="dd-step-title">' + escHtml(st.title) + '</div>' +
          '<p class="dd-step-detail">' + escHtml(st.detail) + '</p>' +
          (st.demo ? '<div class="dd-demo">' + escHtml(st.demo) + '</div>' : '') +
        '</div>'
      ).join('') + '</div></div>';
  }
  if (dd.takeaway) html += '<div><p class="dd-sec-label">一句话记住</p><p class="dd-takeaway">' + escHtml(dd.takeaway) + '</p></div>';
  if (dd.terms?.length) {
    html += '<div><p class="dd-sec-label">懂了之后再记专业词</p><div class="dd-terms">' +
      dd.terms.map(t =>
        '<div class="dd-term-row"><strong>' + escHtml(t.plain) + '</strong><span class="dd-term-tech">' + escHtml(t.tech) + '</span>' +
        (t.note ? '<span style="color:var(--muted)">' + escHtml(t.note) + '</span>' : '') + '</div>'
      ).join('') + '</div></div>';
  }
  ddBody.innerHTML = html;
  ddBody.scrollTop = 0;

  const box = document.querySelector('input[data-ck="' + item.id + '"]');
  ddMark.textContent = box?.checked ? '✓ 已标记搞懂' : '✓ 懂了，打个勾';
  mask.classList.add('open');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('drawer-open');
}

function closeDrawer() {
  mask.classList.remove('open');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('drawer-open');
}

function stepDrawer(dir) {
  const n = DATA.checklist.length;
  for (let i = 1; i <= n; i++) {
    const next = (curDrawerIdx + dir * i + n) % n;
    if (DATA.checklist[next]?.deepDive) { openDrawer(next); return; }
  }
}

document.querySelectorAll('[data-open-idx]').forEach(el => {
  el.addEventListener('click', () => openDrawer(Number(el.dataset.openIdx)));
});
bpOpenDeepBtn.addEventListener('click', () => openDrawer(Number(bpOpenDeepBtn.dataset.openIdx)));
mask.addEventListener('click', closeDrawer);
document.getElementById('dd-close').addEventListener('click', closeDrawer);
document.getElementById('dd-prev').addEventListener('click', () => stepDrawer(-1));
document.getElementById('dd-next').addEventListener('click', () => stepDrawer(1));
ddMark.addEventListener('click', () => {
  const item = DATA.checklist[curDrawerIdx];
  if (!item) return;
  const box = document.querySelector('input[data-ck="' + item.id + '"]');
  if (box) {
    box.checked = !box.checked;
    refreshCount();
    ddMark.textContent = box.checked ? '✓ 已标记搞懂' : '✓ 懂了，打个勾';
  }
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer(); });

function renderBars(container, bars) {
  if (!bars?.length) { container.innerHTML = ''; return; }
  container.innerHTML = bars.map(b => {
    const w = Math.max(0.8, Math.min(100, Number(b.value || 0)));
    return '<div class="bar-row ' + (b.primary ? 'is-primary' : '') + '">' +
      '<span class="bar-lbl">' + escHtml(b.label) + '</span>' +
      '<div class="bar-track"><div class="bar-fill ' + (b.primary ? 'is-primary' : '') + '" style="width:' + w + '%"></div></div>' +
      '<span class="bar-pct">' + escHtml(b.unit ? (b.value + b.unit) : (b.value + '%')) + '</span>' +
      '</div>';
  }).join('');
}

if (DATA.lab?.trainer?.stages?.length) {
  const stages = DATA.lab.trainer.stages;
  let ti = 0;
  const sentEl = document.getElementById('tr-sentence');
  const stEl = document.getElementById('tr-status');
  const noteEl = document.getElementById('tr-note');
  const barsEl = document.getElementById('tr-bars');
  const nextBtn = document.getElementById('btn-train-next');
  const resetBtn = document.getElementById('btn-train-reset');

  function renderTrain() {
    const s = stages[ti];
    sentEl.innerHTML = (s.tokens || []).map(t => '<span class="tok ' + (t.cls || '') + '">' + escHtml(t.text) + '</span>').join('');
    stEl.textContent = s.badge || '';
    noteEl.textContent = s.note || '';
    renderBars(barsEl, s.bars);
    nextBtn.disabled = ti >= stages.length - 1;
    nextBtn.textContent = ti >= stages.length - 1 ? '已演示完（点右侧重置再玩）' : (stages[ti + 1].btnLabel || '下一步 →');
  }
  nextBtn.addEventListener('click', () => { if (ti < stages.length - 1) { ti++; renderTrain(); } });
  resetBtn.addEventListener('click', () => { ti = 0; renderTrain(); });
  renderTrain();
}

if (DATA.lab?.scenarios?.length) {
  const scBtns = [...document.querySelectorAll('#lab-sc-btns .seg-btn')];
  const scReply = document.getElementById('lab-sc-reply');
  const scExp = document.getElementById('lab-sc-explain');
  const scBars = document.getElementById('lab-sc-bars');
  function showScenario(i) {
    const sc = DATA.lab.scenarios[i];
    if (!sc) return;
    scBtns.forEach((b, idx) => b.classList.toggle('active', idx === i));
    if (sc.reply) {
      scReply.style.display = 'block';
      scReply.textContent = sc.reply;
    } else {
      scReply.style.display = 'none';
    }
    scExp.textContent = sc.explain || '';
    renderBars(scBars, sc.bars);
  }
  scBtns.forEach(b => b.addEventListener('click', () => showScenario(Number(b.dataset.sc))));
  showScenario(0);
}

const boxes = [...document.querySelectorAll('input[data-ck]')];
const progEl = document.getElementById('prog-count');
let saved = {};
try { saved = JSON.parse(localStorage.getItem(DATA.storageKey) || '{}'); } catch {}

function refreshCount() {
  let done = 0;
  boxes.forEach(b => {
    if (b.checked) done++;
    b.closest('.ck-row').classList.toggle('is-done', b.checked);
    saved[b.dataset.ck] = b.checked;
  });
  try { localStorage.setItem(DATA.storageKey, JSON.stringify(saved)); } catch {}
  progEl.textContent = done + ' / ' + boxes.length;
}
boxes.forEach(b => {
  if (saved[b.dataset.ck]) b.checked = true;
  b.addEventListener('change', refreshCount);
});
refreshCount();

document.querySelectorAll('#flt-bar .flt').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#flt-bar .flt').forEach(x => x.classList.remove('active'));
    btn.classList.add('active');
    const f = btn.dataset.flt;
    ckRows.forEach(r => r.classList.toggle('hidden', f !== 'all' && r.dataset.level !== f));
  });
});

if (DATA.nodes[0]) selectNode(DATA.nodes[0].id, false);
</script>
</body>
</html>
`;
}

function renderTopicMarkdown(spec) {
  const out = [];
  out.push(`# ${spec.meta.title}`);
  if (spec.meta.subtitle) out.push(`\n${spec.meta.subtitle}`);
  out.push("\n## 01 全局蓝图\n");
  for (const n of spec.blueprint.nodes || []) {
    out.push(`- **${n.step || ""} ${n.title}**：${n.plain || ""}${n.term ? `（${n.term}）` : ""}`);
  }
  out.push("\n## 02 知识清单与深潜详解\n");
  for (const c of spec.checklist || []) {
    out.push(`### - [ ] ${c.title}`);
    out.push(`${c.summary}`);
    if (c.example) out.push(`- 例：${c.example}`);
    if (c.deepDive) {
      if (c.deepDive.why) out.push(`- **为什么**：${c.deepDive.why}`);
      for (const st of c.deepDive.steps || []) {
        out.push(`- **${st.title}**：${st.detail}${st.demo ? `\n  \`${st.demo}\`` : ""}`);
      }
      if (c.deepDive.takeaway) out.push(`- **一句话记住**：${c.deepDive.takeaway}`);
    }
    out.push("");
  }
  out.push("## 03 知识点关联\n");
  for (const s of spec.relations?.steps || []) out.push(`- **${s.title}**：${s.plain || ""}`);
  out.push("\n## 04 具体学习路径\n");
  for (const p of spec.learningPath?.steps || []) out.push(`- **${p.time}｜${p.title}**：${p.action}`);
  return out.join("\n") + "\n";
}

function main() {
  const args = parseArgs(process.argv);
  if (args.course || (args.outDir && args.stdin)) {
    const raw = args.stdin ? fs.readFileSync(0, "utf8") : fs.readFileSync(args.course, "utf8");
    const pkg = JSON.parse(raw);
    const outDir = path.resolve(args.outDir || path.dirname(args.course));
    fs.mkdirSync(outDir, { recursive: true });

    const written = [];
    const hubHtml = path.join(outDir, "index.html");
    const hubMd = path.join(outDir, "index.md");
    fs.writeFileSync(hubHtml, renderHubHtml(pkg.hub), "utf8");
    fs.writeFileSync(hubMd, renderHubMarkdown(pkg.hub), "utf8");
    written.push(hubHtml);

    for (const ch of pkg.chapters || []) {
      validateTopic(ch);
      const htmlPath = path.join(outDir, ch.file);
      const mdPath = htmlPath.replace(/\.html?$/i, ".md");
      fs.writeFileSync(htmlPath, renderTopicHtml(ch), "utf8");
      fs.writeFileSync(mdPath, renderTopicMarkdown(ch), "utf8");
      written.push(htmlPath);
    }
    console.log(JSON.stringify({ ok: true, mode: "course", outDir, files: written }));
    return;
  }

  if (!args.out) {
    console.error("Usage:\n  node render_blueprint.mjs --course course.json --out-dir ./out\n  node render_blueprint.mjs (--input file.json | --stdin) --out output.html [--md output.md]");
    process.exit(1);
  }
  const raw = args.stdin ? fs.readFileSync(0, "utf8") : fs.readFileSync(args.input, "utf8");
  const spec = JSON.parse(raw);
  validateTopic(spec);
  const htmlOut = path.resolve(args.out);
  const mdOut = path.resolve(args.md || htmlOut.replace(/\.html?$/i, ".md"));
  fs.mkdirSync(path.dirname(htmlOut), { recursive: true });
  fs.mkdirSync(path.dirname(mdOut), { recursive: true });
  fs.writeFileSync(htmlOut, renderTopicHtml(spec), "utf8");
  fs.writeFileSync(mdOut, renderTopicMarkdown(spec), "utf8");
  console.log(JSON.stringify({ ok: true, mode: "topic", html: htmlOut, md: mdOut }));
}

main();
