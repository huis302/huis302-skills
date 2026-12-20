# Blueprint JSON Schema v4.0 (`render_blueprint.mjs`)

支持两种输入：
1. **单专题 JSON**（`--input`）
2. **大领域套课 JSON**（`--course`）：`{ "hub": {...}, "chapters": [ { "file": "01-xxx.html", ...单专题JSON }, ... ] }`

## 套课模式 `hub` 字段结构

```json
{
  "hub": {
    "title": "大语言模型（LLM）",
    "subtitle": "一句大白话交代全貌与学习顺序（零营销腔）",
    "overview": "一句直白说明：把一个空白电脑练成能聊天的 AI，总共分哪几步。",
    "afterNote": "可选：明确区分不在训练阶段里的下游环节（如上线后日常使用/推理）。",
    "groups": [
      {
        "name": "第一大块：把知识装进脑子",
        "stages": [
          {
            "step": "01",
            "title": "预训练（Pre-training）",
            "tagline": "先学这个 · 怎么从全网课本里学满知识",
            "time": "约 5 分钟",
            "file": "01-pretraining.html",
            "storageKey": "huis302_bp4_llm_pretrain",
            "totalItems": 6,
            "ready": true
          }
        ]
      }
    ]
  },
  "chapters": [
    {
      "file": "01-pretraining.html",
      "storageKey": "huis302_bp4_llm_pretrain",
      "hubLink": "index.html",
      "prev": null,
      "next": { "title": "2. 后训练 · SFT（学对话）", "href": "02-sft.html" },
      "meta": {
        "title": "1. 预训练过程",
        "subtitle": "……",
        "contextChain": [
          { "label": "1. 预训练", "href": "01-pretraining.html", "current": true },
          { "label": "2. 后训练 · SFT", "href": "02-sft.html", "current": false },
          { "label": "3. 后训练 · RL", "href": "03-rl.html", "current": false }
        ],
        "contextSuffix": "（全部练完才上线供日常聊天）"
      },
      "blueprint": {
        "nodes": [
          {
            "id": "s1",
            "step": "01",
            "title": "大白话步骤名（如：准备干净课本）",
            "keyword": "极简专有名词关键词（如：数据清洗，≤12字）",
            "plain": "2 句大白话说明",
            "input": "进来的东西",
            "output": "出去的东西",
            "term": "完整专业叫法（展开面板里展示）"
          }
        ]
      },
      "checklist": [
        {
          "id": "k1",
          "nodeId": "s1",
          "title": "大白话知识点标题",
          "keyword": "1-2个精炼专有名词（如：数据清洗 / BPE · 词向量）",
          "level": "must | next | skip",
          "summary": "外层 1 句大白话",
          "example": "外层 1 行例子",
          "deepDive": { "why": "", "steps": [], "takeaway": "", "terms": [] }
        }
      ],
      "relations": { "steps": [], "links": [], "lab": {} },
      "learningPath": { "steps": [], "misconceptions": [], "skipNow": [], "selfCheck": [] }
    }
  ]
}
```

*(单专题模式下字段与 `chapters[i]` 完全一致，`contextChain` 里的 `href`、`hubLink`、`prev`、`next` 均可选。)*
