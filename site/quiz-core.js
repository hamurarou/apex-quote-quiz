(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.QuizCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  function shuffle(values, random = Math.random) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  const normalize = value => String(value ?? "").normalize("NFKC").replace(/\s+/g, "").trim();
  function prepareQuestions(rows, legends, sources = {}, categories = {}) {
    const byName = new Map(legends.map(legend => [normalize(legend.name), legend]));
    const buckets = new Map();
    const issues = [];
    for (const [index, row] of rows.entries()) {
      const pair = typeof row === "string" ? [row.slice(0, row.indexOf(",")), row.slice(row.indexOf(",") + 1)] : row;
      if (!Array.isArray(pair) || pair.length < 2 || (typeof row === "string" && !row.includes(","))) { issues.push(`行${index + 1}: 形式が不正です`); continue; }
      const legend = byName.get(normalize(pair[0]));
      const text = String(pair[1] ?? "").trim();
      if (!legend || !text) { issues.push(`行${index + 1}: レジェンド名またはセリフを確認してください`); continue; }
      const key = normalize(text);
      const category = categories[text] || "normal";
      if (!["normal", "ability"].includes(category)) { issues.push(`行${index + 1}: セリフの分類を確認してください`); continue; }
      const item = { id: `${legend.id}-${index}`, legendId: legend.id, text, category, source: sources[text] || sources[legend.name] || "" };
      const bucket = buckets.get(key) || [];
      bucket.push(item);
      buckets.set(key, bucket);
    }
    const questions = [];
    for (const bucket of buckets.values()) {
      if (new Set(bucket.map(item => item.legendId)).size > 1) { issues.push("複数レジェンドに同じセリフがあるため除外しました"); continue; }
      questions.push(bucket[0]);
    }
    return { questions, issues };
  }
  function sessionPlan(questions) {
    const groups = { normal: new Map(), ability: new Map() };
    questions.forEach(question => {
      const group = groups[question.category || "normal"];
      const entries = group.get(question.legendId) || [];
      entries.push(question);
      group.set(question.legendId, entries);
    });
    const abilityIds = [...groups.ability.keys()];
    const normalIds = [...groups.normal.keys()];
    const pairs = [];
    for (let i = 0; i < abilityIds.length; i++) {
      for (let j = i + 1; j < abilityIds.length; j++) {
        const pair = [abilityIds[i], abilityIds[j]];
        if (normalIds.filter(id => !pair.includes(id)).length >= 8) pairs.push(pair);
      }
    }
    return { groups, pairs, normalIds };
  }
  function canCreateSession(questions) { return sessionPlan(questions).pairs.length > 0; }
  function createSession(questions, legends, limit = 10, random = Math.random) {
    if (limit !== 10) throw new Error("このクイズは10問形式です");
    if (legends.length < 4) throw new Error("4人以上のレジェンドが必要です");
    const { groups, pairs, normalIds } = sessionPlan(questions);
    if (!pairs.length) throw new Error("異なる10人で通常セリフ8問・能力セリフ2問を組めるデータが必要です");
    const abilityIds = pairs[Math.floor(random() * pairs.length)];
    const selectedNormal = shuffle(normalIds.filter(id => !abilityIds.includes(id)), random).slice(0, 8);
    const pick = (id, category) => {
      const entries = groups[category].get(id);
      return entries[Math.floor(random() * entries.length)];
    };
    const chosen = [...selectedNormal.map(id => pick(id, "normal")), ...abilityIds.map(id => pick(id, "ability"))];
    return shuffle(chosen, random).map(question => {
      const answer = legends.find(legend => legend.id === question.legendId);
      const similar = shuffle(legends.filter(legend => legend.id !== question.legendId && legend.class === answer.class), random);
      const others = shuffle(legends.filter(legend => legend.id !== question.legendId && legend.class !== answer.class), random);
      const distractors = [...similar, ...others].slice(0, 3).map(legend => legend.id);
      return { ...question, choices: shuffle([question.legendId, ...distractors], random) };
    });
  }
  const ranks = [
    { id: "rookie", name: "ルーキー", minimum: 0, range: "0〜1問", color: "#a3a8a6" },
    { id: "bronze", name: "ブロンズ", minimum: 2, range: "2〜3問", color: "#c78c67" },
    { id: "silver", name: "シルバー", minimum: 4, range: "4問", color: "#cad8e4" },
    { id: "gold", name: "ゴールド", minimum: 5, range: "5〜6問", color: "#f0c56b" },
    { id: "platinum", name: "プラチナ", minimum: 7, range: "7問", color: "#72d8cb" },
    { id: "diamond", name: "ダイヤモンド", minimum: 8, range: "8問", color: "#7fb8f4" },
    { id: "master", name: "マスター", minimum: 9, range: "9問", color: "#c38df2" },
    { id: "apex-predator", name: "プレデター", minimum: 10, range: "10問", color: "#ff635d" },
  ];
  function getRank(correct, total) {
    const points = total ? Math.floor(Math.max(0, Math.min(correct / total, 1)) * 10) : 0;
    return [...ranks].reverse().find(rank => points >= rank.minimum);
  }
  function shareText(pageUrl) {
    const lines = ["【Apexセリフクイズ】", "", "「このセリフ、どのレジェンド？」", "レジェンドのセリフをどこまで覚えているかクイズで挑戦！", "", "私のランクはこれ↓"];
    if (/^https?:\/\//.test(pageUrl) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(pageUrl)) lines.push(pageUrl.split("#")[0]);
    lines.push("", "#Apex");
    return lines.join("\n");
  }
  function rankImagePath(rank) {
    if (!ranks.some(tier => tier.id === rank.id)) throw new Error("ランクを確認してください");
    return `images/ranks/${rank.id === "rookie" ? "rookie-v2" : rank.id}.png`;
  }
  function resultSharePath(rank, legendId) {
    rankImagePath(rank);
    if (!/^[a-z]+(?:-[a-z]+)*$/.test(legendId)) throw new Error("レジェンドを確認してください");
    const version = rank.id === "rookie" ? "results-v4" : "results-v3";
    return `${version}/${rank.id}/${legendId}/`;
  }
  function resultImagePath(rank, legendId) {
    return `images/${resultSharePath(rank, legendId).replace(/\/$/, ".jpg")}`;
  }
  function resultPageUrl(rank, legendId, pageUrl) {
    return new URL(resultSharePath(rank, legendId), new URL(".", pageUrl)).href;
  }
  function shareUrl(rank, legendId, pageUrl) {
    const url = new URL("https://x.com/intent/tweet");
    url.searchParams.set("text", shareText(resultPageUrl(rank, legendId, pageUrl)));
    return url.href;
  }
  return { shuffle, normalize, prepareQuestions, canCreateSession, createSession, getRank, shareText, shareUrl, rankImagePath, resultSharePath, resultImagePath, resultPageUrl, ranks };
});
