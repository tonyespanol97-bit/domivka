/* Домівка — Mini App, версія 1. Без сервера: дані з data.js, галочки — у Telegram CloudStorage або localStorage. */
(function () {
  "use strict";

  var DATA = window.DOMIVKA_DATA || { topics: [], disclaimer: "ℹ️ Загальна інформація, не юридична консультація.", channel: "https://t.me/domivka_es" };
  var TOPICS = DATA.topics;
  var app = document.getElementById("app");
  var backBtn = document.getElementById("back");
  var query = "";

  /* ---------- Telegram (необов'язково) ---------- */
  var tg = null;
  try {
    if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) {
      tg = window.Telegram.WebApp;
      tg.ready();
      tg.expand();
    }
  } catch (e) { tg = null; }

  function cloudOk() {
    try { return !!(tg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast("6.9")); }
    catch (e) { return false; }
  }

  /* ---------- Збереження галочок ---------- */
  var LS_KEY = "domivka_done_v1";
  var done = {}; // { t2: ["t2-abc123", ...] }

  function loadLocal() {
    try { done = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {}; } catch (e) { done = {}; }
  }
  function saveLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(done)); } catch (e) { /* приватний режим тощо */ }
  }
  function saveCloud(tid) {
    if (!cloudOk()) return;
    try { tg.CloudStorage.setItem("done_" + tid, JSON.stringify(done[tid] || []), function () {}); } catch (e) {}
  }
  function loadCloud() {
    if (!cloudOk()) return;
    try {
      var keys = TOPICS.map(function (t) { return "done_" + t.id; });
      tg.CloudStorage.getItems(keys, function (err, values) {
        if (err || !values) return;
        var changed = false;
        TOPICS.forEach(function (t) {
          var v = values["done_" + t.id];
          if (typeof v === "string" && v !== "") {
            try { done[t.id] = JSON.parse(v); changed = true; } catch (e) {}
          }
        });
        if (changed) { saveLocal(); render(); }
      });
    } catch (e) {}
  }
  function isDone(tid, sid) { return (done[tid] || []).indexOf(sid) !== -1; }
  function toggle(tid, sid, on) {
    var arr = (done[tid] || []).filter(function (x) { return x !== sid; });
    if (on) arr.push(sid);
    done[tid] = arr;
    saveLocal();
    saveCloud(tid);
  }

  /* ---------- Допоміжне ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function allSteps(t) {
    var out = [];
    t.groups.forEach(function (g) { out = out.concat(g.steps); });
    return out;
  }
  function progress(t) {
    var steps = allSteps(t);
    var n = steps.filter(function (s) { return isDone(t.id, s.id); }).length;
    return { n: n, total: steps.length, pct: steps.length ? Math.round(n * 100 / steps.length) : 0 };
  }
  function topicText(t) {
    var parts = [t.button, t.title];
    t.sections.forEach(function (s) {
      parts.push(s.header);
      s.items.forEach(function (i) { parts.push(i.text); });
    });
    return parts.join(" ").toLowerCase();
  }
  function shortUrl(u) {
    try { var x = new URL(u); return x.hostname.replace(/^www\./, "") + (x.pathname.length > 1 ? x.pathname.slice(0, 28) + (x.pathname.length > 28 ? "…" : "") : ""); }
    catch (e) { return u; }
  }
  function linkHtml(u, label) {
    return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" data-ext="1">' + esc(label || shortUrl(u)) + "</a>";
  }
  function find(id) { return TOPICS.filter(function (t) { return t.id === id; })[0]; }

  /* ---------- Екрани ---------- */
  function viewList() {
    var q = query.trim().toLowerCase();
    var items = TOPICS.filter(function (t) { return !q || topicText(t).indexOf(q) !== -1; });
    if (q) { // спершу теми, де слово в назві
      var inTitle = function (t) { return (t.button + " " + t.title).toLowerCase().indexOf(q) !== -1 ? 0 : 1; };
      items = items.map(function (t, i) { return [inTitle(t), i, t]; })
        .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; })
        .map(function (x) { return x[2]; });
    }
    var html = '<input class="search" id="q" type="search" placeholder="Пошук: TIE, NIE, права, мито…" aria-label="Пошук по темах" value="' + esc(query) + '">';
    if (!items.length) {
      html += '<p class="empty">Нічого не знайдено. Спробуйте інше слово.</p>';
    } else {
      html += '<ul class="list">' + items.map(function (t) {
        var p = progress(t);
        var sub = p.n ? '<span class="sub">Мій шлях: ' + p.n + " з " + p.total + "</span>" : "";
        return '<li><a class="item" href="#' + t.id + '"><span class="lbl">' + esc(t.button) + sub + '</span><span class="chev">›</span></a></li>';
      }).join("") + "</ul>";
    }
    app.innerHTML = html;
    var input = document.getElementById("q");
    input.addEventListener("input", function () {
      query = input.value;
      var pos = input.selectionStart;
      viewList();
      var again = document.getElementById("q");
      again.focus();
      try { again.setSelectionRange(pos, pos); } catch (e) {}
    });
  }

  function viewPath() {
    var html = '<p class="muted" style="margin:0 0 10px">Відмічайте кроки в кожній темі — прогрес видно тут.</p><ul class="list">';
    html += TOPICS.map(function (t) {
      var p = progress(t);
      return '<li><a class="item" href="#' + t.id + '"><span class="lbl">' + esc(t.button) +
        '<span class="sub">' + p.n + " з " + p.total + " кроків</span>" +
        '<span class="bar"><i style="width:' + p.pct + '%"></i></span></span><span class="chev">›</span></a></li>';
    }).join("");
    app.innerHTML = html + "</ul>";
  }

  function sectionHtml(s) {
    if (s.kind === "where") return ""; // кроки показуємо чек-листом
    var html = "<h2>" + esc(s.header) + "</h2>";
    var bullets = s.items.filter(function (i) { return i.type === "bullet"; });
    var paras = s.items.filter(function (i) { return i.type !== "bullet"; });
    if (bullets.length) html += "<ul>" + bullets.map(function (i) { return "<li>" + esc(i.text) + "</li>"; }).join("") + "</ul>";
    paras.forEach(function (i) { html += "<p>" + esc(i.text) + "</p>"; });
    return html;
  }

  function viewTopic(t) {
    var where = t.sections.filter(function (s) { return s.kind === "where"; })[0];
    var p = progress(t);
    var html = '<article class="card"><h1>' + esc(t.title) + "</h1>";
    var whereShown = false;
    t.sections.forEach(function (s) {
      if (s.kind === "where" && !whereShown) {
        whereShown = true;
        html += '<div class="progress-head"><h2>Мій шлях · ' + esc(where.header) + '</h2><span class="pct" id="pct">' + p.n + " з " + p.total + "</span></div>";
        html += '<div class="bar" style="margin:0 0 6px"><i id="pbar" style="width:' + p.pct + '%"></i></div>';
        t.groups.forEach(function (g) {
          if (g.title) html += "<h3>" + esc(g.title) + "</h3>";
          html += '<ul class="check">' + g.steps.map(function (st, i) {
            return '<li><label><input type="checkbox" data-sid="' + esc(st.id) + '"' + (isDone(t.id, st.id) ? " checked" : "") +
              "><span>" + (i + 1) + ". " + esc(st.text) + "</span></label></li>";
          }).join("") + "</ul>";
        });
      } else {
        html += sectionHtml(s);
      }
    });
    if (t.links.length) {
      html += "<h2>Офіційні джерела</h2><ul class=\"links\">" + t.links.map(function (u) { return "<li>🔗 " + linkHtml(u) + "</li>"; }).join("") + "</ul>";
    }
    html += "</article>";
    html += '<div class="disc">' + esc(DATA.disclaimer) + (t.note ? " " + esc(t.note) : "") + "</div>";
    html += '<a class="btn" href="' + esc(DATA.channel) + '" target="_blank" rel="noopener noreferrer" data-ext="1">📢 Канал</a>';
    app.innerHTML = html;

    Array.prototype.forEach.call(app.querySelectorAll("input[data-sid]"), function (box) {
      box.addEventListener("change", function () {
        toggle(t.id, box.getAttribute("data-sid"), box.checked);
        try { if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged(); } catch (e) {}
        var np = progress(t);
        document.getElementById("pct").textContent = np.n + " з " + np.total;
        document.getElementById("pbar").style.width = np.pct + "%";
      });
    });
  }

  /* ---------- Регіони: "#regions" список, "#r-<id>" регіон ---------- */
  var REG = window.DOMIVKA_REGIONS || { common: [], regions: [] };
  function findReg(h) { return h.indexOf("r-") === 0 ? REG.regions.filter(function (r) { return r.id === h.slice(2); })[0] : null; }
  function viewRegions() {
    var html = '<p class="muted" style="margin:0 0 10px">Офіційні сайти: запис на прийом, медицина, робота — по вашій громаді та провінції.</p>';
    html += '<article class="card"><h2>Для всієї Іспанії</h2><ul class="links">' + REG.common.map(function (c) {
      return "<li>🔗 " + linkHtml(c.url, c.name) + "</li>"; }).join("") + "</ul></article>";
    html += '<h2 style="margin:16px 0 8px">Ваша громада</h2><ul class="list">' + REG.regions.map(function (r) {
      return '<li><a class="item" href="#r-' + esc(r.id) + '"><span class="lbl">' + esc(r.name) + '<span class="sub">' + esc(r.es) + '</span></span><span class="chev">›</span></a></li>';
    }).join("") + "</ul>";
    html += '<div class="disc">' + esc(DATA.disclaimer) + " Дані перевірено: " + esc(REG.checked || "") + ".</div>";
    app.innerHTML = html;
  }
  function viewRegion(r) {
    var html = '<article class="card"><h1>' + esc(r.name) + '</h1><p class="muted">' + esc(r.es) + "</p>";
    if (r.health) html += "<h2>🏥 Медицина (картка пацієнта)</h2><ul class=\"links\"><li>🔗 " + linkHtml(r.health.url, r.health.name) + "</li></ul>";
    if (r.employment) html += "<h2>💼 Служба зайнятості</h2><ul class=\"links\"><li>🔗 " + linkHtml(r.employment.url, r.employment.name) + "</li></ul>";
    if (r.provinces.length) {
      html += "<h2>🪪 Іноземці (extranjería) по провінціях</h2><ul class=\"links\">" + r.provinces.map(function (p) {
        return "<li>🔗 " + linkHtml(p.url, p.name + " (" + p.es + ")") + "</li>"; }).join("") + "</ul>";
      html += '<p class="muted">Запис на прийом (cita previa) для TIE і відбитків — через загальний сайт ICP у розділі «Регіони».</p>';
    }
    html += "</article>";
    html += '<div class="disc">' + esc(DATA.disclaimer) + " Посилання ведуть на офіційні сайти; уточнюйте там.</div>";
    app.innerHTML = html;
  }

  /* ---------- Маршрути: "" список, "#path" мій шлях, "#t2" тема ---------- */
  function render() {
    var h = (location.hash || "").replace(/^#/, "");
    var t = find(h);
    var r = findReg(h);
    var tab = h === "path" ? "path" : (h === "regions" || r) ? "regions" : (t ? "" : "list");
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (a) {
      a.classList.toggle("on", a.getAttribute("data-tab") === tab);
    });
    var inner = !!t || !!r;
    backBtn.hidden = !inner || !!tg;
    try {
      if (tg && tg.BackButton) { if (inner) tg.BackButton.show(); else tg.BackButton.hide(); }
    } catch (e) {}
    if (t) viewTopic(t);
    else if (r) viewRegion(r);
    else if (h === "regions") viewRegions();
    else if (h === "path") viewPath();
    else viewList();
    if (inner) window.scrollTo(0, 0);
  }

  var landed = false; // відкрили одразу тему за посиланням — «Назад» веде до списку тем
  function goBack() {
    if (landed) { landed = false; location.hash = (location.hash.indexOf("#r-") === 0) ? "regions" : ""; return; }
    if (history.length > 1) history.back(); else location.hash = "";
  }
  backBtn.addEventListener("click", goBack);
  try { if (tg && tg.BackButton) tg.BackButton.onClick(goBack); } catch (e) {}

  // Зовнішні посилання: у Telegram відкриваємо його засобами
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-ext]");
    if (!a || !tg) return;
    var href = a.getAttribute("href");
    try {
      if (/^https:\/\/t\.me\//.test(href) && tg.openTelegramLink) { ev.preventDefault(); tg.openTelegramLink(href); }
      else if (tg.openLink) { ev.preventDefault(); tg.openLink(href); }
    } catch (e) { /* залишаємо звичайне посилання */ }
  });

  // Пряме посилання на тему: t.me/domivka_es_bot?startapp=t2 (у Telegram) або сайт ?t=t2
  try {
    var sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) ||
      new URLSearchParams(location.search).get("t");
    if (sp && (find(sp) || findReg(sp)) && !location.hash) { history.replaceState(null, "", "#" + sp); landed = true; }
  } catch (e) {}

  window.addEventListener("hashchange", render);
  loadLocal();
  render();
  loadCloud();
})();
