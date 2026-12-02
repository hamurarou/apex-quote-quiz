(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const legends = window.LEGENDS || [];
  const byId = new Map(legends.map(legend => [legend.id, legend]));
  const core = window.QuizCore;
  const prepared = core.prepareQuestions(window.QUIZ_DATA || [], legends, window.QUIZ_SOURCES || {}, window.QUIZ_CATEGORIES || {});
  const questions = prepared.questions;
  if (prepared.issues.length) console.warn("セリフデータの確認:", prepared.issues);
  const state = { view: "home", filter: "all", session: [], index: 0, answers: [], answered: false, lastResult: null, favoriteLegendId: null, draftFavoriteId: null, statisticsRun: null };
  const navigationLinks = [...document.querySelectorAll(".site-header nav a")];
  let navigationFrame = 0;
  function updateNavigation() {
    let section = "quiz";
    if (state.view === "home") {
      const catalog = $("#legends");
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = parseFloat(getComputedStyle(catalog).scrollMarginTop) || 0;
      const boundary = Math.max($(".site-header").getBoundingClientRect().bottom, padding + margin);
      if (catalog.getBoundingClientRect().top <= boundary + 2) section = "legends";
    }
    for (const link of navigationLinks) {
      if (link.hash === `#${section}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  function queueNavigationUpdate() {
    if (!navigationFrame) navigationFrame = requestAnimationFrame(() => { navigationFrame = 0; updateNavigation(); });
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function portrait(legend, className = "", eager = false) {
    const wrap = el("div", `portrait ${className}`);
    const face = {mirage:[560,170],rampart:[410,164],pathfinder:[548,190],loba:[550,132],lifeline:[530,306],octane:[575,153],wraith:[590,165],horizon:[470,135],conduit:[548,170],sparrow:[480,140],ash:[546,146],crypto:[540,210],wattson:[596,143],alter:[572,212],axle:[420,180],ballistic:[676,140],bangalore:[548,184],bloodhound:[544,200],catalyst:[528,180],caustic:[560,160],fuse:[496,120],gibraltar:[532,180],"mad-maggie":[560,148],newcastle:[500,152],revenant:[524,156],seer:[560,240],valkyrie:[584,184],vantage:[548,180]}[legend.id] || [560,160];
    wrap.style.setProperty("--face-x", `${-face[0] / 1120 * 100}%`);
    wrap.style.setProperty("--face-y", `${-face[1] / 630 * 100}%`);
    const image = el("img");
    image.src = `images/legends/${legend.id}.png`;
    image.alt = legend.name;
    image.width = 1120;
    image.height = 630;
    image.loading = eager ? "eager" : "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => { image.hidden = true; wrap.append(el("span", "image-fallback", legend.name)); });
    wrap.append(image);
    return wrap;
  }
  function legendArtwork(legend, bounds, className) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("class", className);
    svg.setAttribute("viewBox", bounds.join(" "));
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", legend.name);
    const image = document.createElementNS(namespace, "image");
    image.setAttribute("href", `images/legends/${legend.id}.png`);
    image.setAttribute("width", "1120");
    image.setAttribute("height", "630");
    svg.append(image);
    return svg;
  }
  const classIds = { "アサルト": "assault", "スカーミッシャー": "skirmisher", "リコン": "recon", "サポート": "support", "コントローラー": "controller" };
  const quoteText = text => text.startsWith("「") && text.endsWith("」") ? text : `「${text}」`;
  function classLabel(name) {
    const label = el("span", "legend-card-class");
    const image = el("img", "class-icon");
    image.src = `images/classes/${classIds[name]}.svg`;
    image.alt = ""; image.setAttribute("aria-hidden", "true");
    label.append(image, document.createTextNode(name));
    return label;
  }
  function score() { return state.answers.filter(answer => answer.correct).length; }
  function rankBadge(rank) {
    const image = el("img", "rank-badge");
    image.src = core.rankImagePath(rank);
    image.alt = "";
    image.width = 256;
    image.height = 256;
    return image;
  }
  function setView(view) {
    state.view = view;
    if (view !== "results") $(".result-card").classList.remove("reveal-result");
    $("#home-view").hidden = view !== "home";
    $("#game-view").hidden = view !== "game";
    $("#favorite-view").hidden = view !== "favorite";
    $("#results-view").hidden = view !== "results";
    document.body.classList.toggle("playing", view === "game");
    updateNavigation();
  }
  function top() { window.scrollTo({ top: 0, behavior: "instant" }); }
  function home(section = "home") {
    setView("home");
    if (location.hash !== `#${section}`) location.hash = section;
    requestAnimationFrame(() => $(`#${section}`).scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" }));
  }
  function renderCatalog() {
    const query = core.normalize($("#legend-search").value).toLowerCase();
    const visible = legends.filter(legend => (state.filter === "all" || state.filter === legend.class) && core.normalize(legend.name + legend.enName + legend.id).toLowerCase().includes(query));
    const grid = $("#legend-grid");
    grid.replaceChildren();
    visible.forEach(legend => {
      const button = el("button", "legend-card");
      button.type = "button";
      button.setAttribute("aria-label", `${legend.name}の詳細を見る`);
      button.append(portrait(legend));
      const info = el("div", "legend-card-info");
      info.append(classLabel(legend.class), el("h3", "", legend.name));
      button.append(info);
      button.addEventListener("click", () => openLegend(legend));
      grid.append(button);
    });
    $("#empty-state").hidden = visible.length > 0;
    $("#filter-status").textContent = `${visible.length}人のレジェンド`;
    $("#legend-count").textContent = legends.length;
  }
  function openLegend(legend) {
    $("#dialog-art").replaceChildren(portrait(legend, "", true));
    $("#dialog-class").replaceChildren(classLabel(legend.class));
    $("#dialog-name").textContent = legend.name;
    $("#profile-facts").replaceChildren();
    for (const [label, value] of [["本名", legend.realName], ["年齢", legend.age], ["出身・母星", legend.home]]) {
      const pair = el("div");
      pair.append(el("dt", "", label), el("dd", "", value || "不明"));
      $("#profile-facts").append(pair);
    }
    $("#abilities").replaceChildren();
    for (const [label, value] of [["パッシブ", legend.abilities.passive], ["戦術", legend.abilities.tactical], ["アルティメット", legend.abilities.ultimate]]) {
      const pair = el("div");
      pair.append(el("dt", "", label), el("dd", "", value || "不明"));
      $("#abilities").append(pair);
    }
    $("#metadata-note").textContent = "公式サイト掲載情報（2026-12-01確認）。ゲーム内の最新仕様と異なる場合があります。";
    $("#official-link").href = legend.url;
    $("#legend-dialog").showModal();
  }
  function renderQuestion() {
    state.answered = false;
    const question = state.session[state.index];
    const count = state.session.length;
    $("#progress-text").textContent = `第${state.index + 1}問`;
    $("#progress-count").textContent = `${state.index + 1} / ${count}`;
    $("#progress").setAttribute("aria-valuemax", count);
    $("#progress").setAttribute("aria-valuenow", state.index);
    $("#progress-fill").style.width = `${state.index / count * 100}%`;
    $("#score-indicator").textContent = `正解 ${score()}`;
    $("#game-title").textContent = quoteText(question.text);
    $("#feedback").hidden = true;
    $("#answers").replaceChildren();
    question.choices.forEach((id, index) => {
      const button = el("button", "answer-button");
      button.type = "button";
      button.dataset.id = id;
      button.append(el("span", "answer-letter", "ABCD"[index]), el("span", "", byId.get(id).name));
      button.addEventListener("click", () => answer(id));
      $("#answers").append(button);
    });
    $("#game-title").focus({ preventScroll: true });
  }
  function startQuiz() {
    if (!byId.has(state.favoriteLegendId)) { chooseFavorite(); return; }
    if (!core.canCreateSession(questions) || legends.length < 4) return;
    state.session = core.createSession(questions, legends, 10);
    state.index = 0;
    state.answers = [];
    state.statisticsRun = window.QuizStatistics?.start(state.favoriteLegendId) || null;
    setView("game");
    location.hash = "quiz";
    renderQuestion();
    top();
  }
  function answer(id) {
    if (state.answered || state.view !== "game") return;
    state.answered = true;
    const question = state.session[state.index];
    const legend = byId.get(question.legendId);
    const correct = id === question.legendId;
    state.answers.push({ question, selectedId: id, correct });
    if (state.answers.length === state.session.length) window.QuizStatistics?.complete(state.statisticsRun, score());
    $("#answers").querySelectorAll("button").forEach(button => {
      button.disabled = true;
      if (button.dataset.id === question.legendId) {
        button.classList.add("correct");
        button.append(el("span", "answer-state", "正解 ✓"));
      } else if (button.dataset.id === id) {
        button.classList.add("incorrect");
        button.append(el("span", "answer-state", "不正解 ×"));
      }
    });
    $("#score-indicator").textContent = `正解 ${score()}`;
    $("#progress").setAttribute("aria-valuenow", state.index + 1);
    $("#progress-fill").style.width = `${(state.index + 1) / state.session.length * 100}%`;
    $("#answer-image").replaceChildren(portrait(legend, "", true));
    $("#feedback-status").textContent = correct ? "正解！" : "不正解";
    $("#feedback-status").className = `feedback-status ${correct ? "is-correct" : ""}`;
    $("#answer-name").textContent = legend.name;
    const context = (window.QUIZ_CONTEXTS || {})[question.text] || "通常";
    $("#answer-class").textContent = `${context}のセリフ`;
    $("#next-question").textContent = state.index === state.session.length - 1 ? "結果を見る" : "次の問題へ";
    $("#feedback").dataset.outcome = correct ? "correct" : "incorrect";
    $("#feedback").hidden = false;
    $("#next-question").focus({ preventScroll: true });
    $("#feedback").scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "nearest" });
  }
  function showResults() {
    setView("results");
    location.hash = "results";
    const correct = score();
    const total = state.session.length;
    const rank = core.getRank(correct, total);
    $(".result-card").style.setProperty("--rank-color", rank.color);
    $("#result-emblem").replaceChildren(rankBadge(rank));
    $("#rank-label").textContent = rank.name;
    $("#result-correct").textContent = correct;
    $("#result-total").textContent = ` / ${total} 問正解`;
    const favorite = byId.get(state.favoriteLegendId);
    $("#result-legend-art").replaceChildren(legendArtwork(favorite, window.LEGEND_ART_BOUNDS[favorite.id], "result-legend-artwork"));
    $("#result-legend-quote").textContent = quoteText(window.RESULT_REACTIONS[favorite.id]);
    $("#result-legend-name").textContent = favorite.name;
    $("#share-x").href = core.shareUrl(rank, favorite.id, document.baseURI);
    $("#rank-ladder").replaceChildren();
    core.ranks.forEach(tier => {
      const item = el("div", `rank-step${tier.id === rank.id ? " current" : ""}`);
      item.style.setProperty("--rank-color", tier.color);
      item.append(rankBadge(tier), el("strong", "", tier.name), el("span", "rank-range", `${tier.range}正解`));
      if (tier.id === rank.id) item.append(el("span", "current-rank", "あなたのランク"));
      if (tier.id === rank.id) item.setAttribute("aria-label", `今回のランク：${tier.name}、${tier.range}`);
      $("#rank-ladder").append(item);
    });
    state.lastResult = { correct, total, rank, favoriteLegendId: favorite.id };
    $("#home-rank-emblem").replaceChildren(rankBadge(rank));
    $("#home-rank-summary").textContent = `${rank.name} · ${total}問中${correct}問正解`;
    $("#home-rank-summary").style.color = rank.color;
    $("#home-share-x").href = $("#share-x").href;
    $("#home-share-x").target = "_blank";
    $("#home-share-x").rel = "noopener noreferrer";
    $("#home-share-x").removeAttribute("aria-disabled");
    $("#home-share-x").removeAttribute("tabindex");
    $("#home-share-x").classList.remove("disabled");
    $("#home-share-note").textContent = "今回の結果をXに投稿";
    $("#answer-review").replaceChildren();
    state.answers.forEach((entry, index) => {
      const legend = byId.get(entry.question.legendId);
      const item = el("article", "review-item");
      item.append(portrait(legend));
      const text = el("div", "review-copy");
      text.append(el("p", `review-status ${entry.correct ? "is-correct" : ""}`, `第${index + 1}問 · ${entry.correct ? "正解" : "不正解"}`), el("p", "review-quote", quoteText(entry.question.text)), el("p", "review-name", legend.name));
      if (!entry.correct) text.append(el("p", "review-selected", `あなたの回答：${byId.get(entry.selectedId).name}`));
      item.append(text);
      $("#answer-review").append(item);
    });
    top();
    $("#result-title").focus({ preventScroll: true });
    if (!reducedMotion) $(".result-card").classList.add("reveal-result");
  }
  function initializeCounts() {
    const count = questions.length;
    const speakers = new Set(questions.map(question => question.legendId)).size;
    const ready = core.canCreateSession(questions);
    $("#pool-note").textContent = ready ? "全10問 ／ 4択 ／ 時間制限なし" : "問題を準備しています。レジェンド一覧をご覧ください。";
    document.querySelectorAll("[data-start]").forEach(control => {
      if (!ready) { control.setAttribute("aria-disabled", "true"); if (control.tagName === "BUTTON") control.disabled = true; }
    });
  }
  function chooseFavorite() {
    if (!core.canCreateSession(questions)) return;
    state.draftFavoriteId = state.favoriteLegendId;
    setView("favorite");
    location.hash = "favorite";
    const grid = $("#favorite-grid");
    grid.replaceChildren();
    legends.forEach(legend => {
      const button = el("button", "favorite-option");
      button.type = "button";
      button.dataset.legend = legend.id;
      button.setAttribute("aria-pressed", String(state.draftFavoriteId === legend.id));
      button.append(legendArtwork(legend, window.FAVORITE_ART_BOUNDS[legend.id], "favorite-artwork"), el("span", "favorite-name", legend.name));
      button.addEventListener("click", () => {
        state.draftFavoriteId = legend.id;
        updateFavoriteSelection();
      });
      grid.append(button);
    });
    updateFavoriteSelection();
    top();
    $("#favorite-title").focus({ preventScroll: true });
  }
  function updateFavoriteSelection() {
    const selected = byId.get(state.draftFavoriteId);
    document.querySelectorAll(".favorite-option").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.legend === state.draftFavoriteId));
    });
    $("#favorite-selected").textContent = selected ? `${selected.name}を選択中` : "レジェンドを1人選んでください";
    $("#favorite-start").disabled = !selected;
  }
  $("#favorite-start").addEventListener("click", () => {
    if (!byId.has(state.draftFavoriteId)) return;
    state.favoriteLegendId = state.draftFavoriteId;
    startQuiz();
  });
  $("#favorite-home").addEventListener("click", () => home());
  document.querySelectorAll("[data-start]").forEach(control => control.addEventListener("click", event => { event.preventDefault(); chooseFavorite(); }));
  document.querySelectorAll('a[href="#legends"], a[href="#home"]').forEach(control => control.addEventListener("click", event => { event.preventDefault(); home(control.hash.slice(1)); }));
  $("#quit-game").addEventListener("click", () => home());
  $("#result-home").addEventListener("click", () => home());
  $("#play-again").addEventListener("click", chooseFavorite);
  $("#next-question").addEventListener("click", () => {
    if (!state.answered) return;
    if (state.index + 1 === state.session.length) showResults();
    else { state.index++; renderQuestion(); top(); }
  });
  $("#legend-search").addEventListener("input", renderCatalog);
  document.querySelectorAll("[data-class]").forEach(button => button.addEventListener("click", () => {
    state.filter = button.dataset.class;
    document.querySelectorAll("[data-class]").forEach(item => { const active = item === button; item.classList.toggle("active", active); item.setAttribute("aria-pressed", String(active)); });
    renderCatalog();
  }));
  $("#reset-filter").addEventListener("click", () => { $("#legend-search").value = ""; document.querySelector('[data-class="all"]').click(); });
  [["#legend-dialog", "#close-dialog"]].forEach(([dialogId, closeId]) => {
    const dialog = $(dialogId);
    $(closeId).addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => { if (event.target !== dialog) return; const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close(); });
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === "#quiz") { if (state.view !== "game") chooseFavorite(); }
    else if (location.hash === "#favorite") { if (state.view !== "favorite") chooseFavorite(); }
    else if (location.hash === "#results" && state.answers.length && state.answers.length === state.session.length) { if (state.view !== "results") showResults(); }
    else if (["", "#home", "#legends"].includes(location.hash)) { setView("home"); if (location.hash === "#legends") requestAnimationFrame(() => $("#legends").scrollIntoView()); }
  });
  window.addEventListener("scroll", queueNavigationUpdate, { passive: true });
  window.addEventListener("resize", queueNavigationUpdate);
  window.addEventListener("pageshow", queueNavigationUpdate);
  initializeCounts();
  renderCatalog();
  if (["#quiz", "#favorite"].includes(location.hash)) chooseFavorite();
  else if (location.hash === "#results") history.replaceState(null, "", location.pathname + location.search);
  queueNavigationUpdate();
})();
