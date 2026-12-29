/* 陪读小书房 · 公共层：头部组件 + 数据访问 + 小工具 */
(function () {
  const cache = new Map();

  async function fetchJSON(path) {
    if (cache.has(path)) return cache.get(path);
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error("数据加载失败：" + path + " (" + res.status + ")");
    const data = await res.json();
    cache.set(path, data);
    return data;
  }

  function query() {
    const p = new URLSearchParams(location.search);
    return {
      book: p.get("book") || "dizigui",
      no: parseInt(p.get("no") || "1", 10),
      play: p.get("play") === "1",
    };
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  /* 已读记录：本地 localStorage，不上传任何数据 */
  function readKey(book) { return "peidu.read." + book; }

  function getRead(book) {
    try {
      const arr = JSON.parse(localStorage.getItem(readKey(book)) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function setRead(book, no, done) {
    const set = new Set(getRead(book));
    if (done) set.add(no); else set.delete(no);
    try {
      localStorage.setItem(readKey(book), JSON.stringify([...set].sort((a, b) => a - b)));
    } catch (e) {}
    refreshHeaderStat();
    return set;
  }

  function isRead(book, no) { return getRead(book).includes(no); }

  /* ---------- 阅读设置（字体 / 字号 / 自动连播 / 定时停止） ---------- */
  const PREFS_KEY = "peidu.prefs";
  const DEFAULT_PREFS = { font: "kai", size: "m", autoNext: true, sleepMin: 0, pinyin: true, theme: "paper" };

  function getPrefs() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") || {}; } catch (e) {}
    return Object.assign({}, DEFAULT_PREFS, saved);
  }

  function savePrefs(patch) {
    const next = Object.assign(getPrefs(), patch || {});
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch (e) {}
    applyPrefs(next);
    paintSettings(next);
    return next;
  }

  function applyPrefs(prefs) {
    const p = prefs || getPrefs();
    document.documentElement.dataset.font = p.font;
    document.documentElement.dataset.size = p.size;
    document.documentElement.dataset.py = p.pinyin ? "on" : "off";
    document.documentElement.dataset.theme = p.theme || "paper";
  }

  const FONT_OPTIONS = [
    { val: "kai", text: "楷体" },
    { val: "song", text: "宋体" },
    { val: "hei", text: "黑体" },
  ];
  const SIZE_OPTIONS = [
    { val: "s", text: "小" },
    { val: "m", text: "标准" },
    { val: "l", text: "大" },
    { val: "xl", text: "特大" },
  ];
  const SLEEP_OPTIONS = [
    { val: "0", text: "关" },
    { val: "3", text: "3 分钟" },
    { val: "5", text: "5 分钟" },
    { val: "10", text: "10 分钟" },
  ];
  const THEME_OPTIONS = [
    { val: "paper", text: "宣纸" },
    { val: "soft", text: "米白" },
    { val: "dark", text: "墨色" },
  ];

  function mountSettings() {
    if (document.getElementById("set-sheet")) return;
    const box = document.createElement("div");
    box.innerHTML = `
      <div class="sheet-scrim" id="set-scrim" hidden></div>
      <section class="sheet" id="set-sheet" hidden role="dialog" aria-modal="true" aria-label="阅读设置">
        <div class="sheet-grab"></div>
        <div class="sheet-head">
          <h2>阅读设置</h2>
          <button class="sheet-x" id="set-x" aria-label="关闭">关闭</button>
        </div>
        <div class="set-row">
          <div class="set-label">字体风格<small>原文与标题用这套字</small></div>
          <div class="seg" data-group="font">
            ${FONT_OPTIONS.map((o) => `<button data-val="${o.val}" style="font-family:${{ kai: "var(--font-kai)", song: "var(--font-song)", hei: "var(--font-hei)" }[o.val]}">${o.text}</button>`).join("")}
          </div>
        </div>
        <div class="set-row">
          <div class="set-label">字号<small>原文与正文的大小</small></div>
          <div class="seg" data-group="size">
            ${SIZE_OPTIONS.map((o) => `<button data-val="${o.val}">${o.text}</button>`).join("")}
          </div>
        </div>
        <div class="set-row">
          <div class="set-label">主题<small>全站配色，只存在这台设备</small></div>
          <div class="seg" data-group="theme">
            ${THEME_OPTIONS.map((o) => `<button data-val="${o.val}">${o.text}</button>`).join("")}
          </div>
        </div>
        <div class="set-row">
          <div class="set-label">原文拼音<small>全站正文都生效：开着每则原文上方标读音，关掉只看大字</small></div>
          <label class="switch"><input type="checkbox" id="set-py"><i></i></label>
        </div>
        <div class="set-row">
          <div class="set-label">自动连播<small>一条读完，自动跳到下一条</small></div>
          <label class="switch"><input type="checkbox" id="set-autonext"><i></i></label>
        </div>
        <div class="set-row">
          <div class="set-label">定时停止<small>朗读到点自动停下，重新播放会重新计时</small></div>
          <div class="seg" data-group="sleep">
            ${SLEEP_OPTIONS.map((o) => `<button data-val="${o.val}">${o.text}</button>`).join("")}
          </div>
        </div>
        <div class="sheet-foot">
          <button id="set-reset">恢复默认</button>
          <span>设置只存在这台设备，不上传</span>
        </div>
      </section>`;
    document.body.appendChild(box);

    const sheet = document.getElementById("set-sheet");
    const scrim = document.getElementById("set-scrim");

    function open() {
      paintSettings(getPrefs());
      scrim.hidden = false;
      sheet.hidden = false;
      requestAnimationFrame(() => {
        scrim.classList.add("in");
        sheet.classList.add("in");
      });
      document.body.style.overflow = "hidden";
    }

    function close() {
      scrim.classList.remove("in");
      sheet.classList.remove("in");
      document.body.style.overflow = "";
      setTimeout(() => { scrim.hidden = true; sheet.hidden = true; }, 220);
    }

    document.querySelectorAll(".seg").forEach((seg) => {
      seg.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-val]");
        if (!btn) return;
        const group = seg.dataset.group;
        const val = btn.dataset.val;
        if (group === "font") savePrefs({ font: val });
        else if (group === "size") savePrefs({ size: val });
        else if (group === "theme") savePrefs({ theme: val });
        else if (group === "sleep") savePrefs({ sleepMin: parseInt(val, 10) || 0 });
      });
    });

    document.getElementById("set-autonext").addEventListener("change", (e) => {
      savePrefs({ autoNext: e.target.checked });
    });
    document.getElementById("set-py").addEventListener("change", (e) => {
      savePrefs({ pinyin: e.target.checked });
      document.dispatchEvent(new Event("peidu:pychange"));
    });

    document.getElementById("set-reset").addEventListener("click", () => {
      savePrefs(DEFAULT_PREFS);
    });

    document.getElementById("set-x").addEventListener("click", close);
    scrim.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) close();
    });

    window.PD_openSettings = open;
    if (new URLSearchParams(location.search).get("settings") === "1") open();
  }

  function paintSettings(p) {
    const prefs = p || getPrefs();
    document.querySelectorAll('.seg[data-group="font"] button').forEach((b) => {
      b.classList.toggle("on", b.dataset.val === prefs.font);
    });
    document.querySelectorAll('.seg[data-group="size"] button').forEach((b) => {
      b.classList.toggle("on", b.dataset.val === prefs.size);
    });
    document.querySelectorAll('.seg[data-group="theme"] button').forEach((b) => {
      b.classList.toggle("on", b.dataset.val === (prefs.theme || "paper"));
    });
    document.querySelectorAll('.seg[data-group="sleep"] button').forEach((b) => {
      b.classList.toggle("on", parseInt(b.dataset.val, 10) === prefs.sleepMin);
    });
    const chk = document.getElementById("set-autonext");
    if (chk) chk.checked = !!prefs.autoNext;
    const py = document.getElementById("set-py");
    if (py) py.checked = !!prefs.pinyin;
  }

  /* ---------- 书脊/书卡 点开详情（首页推荐位与书架页共用） ----------
  /* 书脊点开：一页小卡，说明它讲什么、怎么读 */
  function openBookCard(b) {
    let box = document.getElementById("bk-sheet");
    if (!box) {
      box = document.createElement("div");
      box.innerHTML = `<div class="bk-scrim" id="bk-scrim"></div>
        <div class="bk-sheet" id="bk-sheet" role="dialog" aria-modal="true">
          <div class="bk-grab"></div>
          <button class="bk-x" id="bk-x">关闭</button>
          <div class="bk-body" id="bk-body"></div>
        </div>`;
      document.body.appendChild(box);
      box = document.getElementById("bk-sheet");
      const close = () => {
        document.getElementById("bk-scrim").classList.remove("in");
        box.classList.remove("in");
        setTimeout(() => {
          document.getElementById("bk-scrim").hidden = true;
          box.hidden = true;
        }, 200);
        document.body.style.overflow = "";
      };
      document.getElementById("bk-scrim").addEventListener("click", close);
      document.getElementById("bk-x").addEventListener("click", close);
      box.addEventListener("click", (ev) => { if (ev.target.closest("[data-close]")) close(); });
    }
    const LN = { 1: "易", 2: "中", 3: "难" };
    const TR = { "诵": "出声诵读", "讲": "家长讲", "听": "当故事听" };
    const online = b.status === "online";
    document.getElementById("bk-body").innerHTML = `
      <div class="bk-kicker">${PD.esc(b.subtitle || "")}</div>
      <h2 class="bk-title">${PD.esc(b.title)}</h2>
      <div class="bk-meta">${PD.esc(b.era)} · ${PD.esc(b.ageHint)}</div>
      <p class="bk-intro">${PD.esc(b.intro || "")}</p>
      <div class="bk-chips">
        ${b.track ? `<span class="c">${TR[b.track] || b.track}</span>` : ""}
        ${b.level ? `<span class="c lv">难度 ${LN[b.level] || ""}</span>` : ""}
        <span class="c">${online ? "已上线" : "待排期"}</span>
      </div>
      <div class="bk-foot">
        ${online
          ? `<a class="bk-go" href="./book.html?book=${encodeURIComponent(b.id)}">开始读 →</a>
             <a class="bk-plan" href="./plan.html?book=${encodeURIComponent(b.id)}">阅读计划 →</a>`
          : `<span class="bk-wait">这本还在排队，先读《弟子规》</span>`}
        <button class="bk-close" data-close>收起</button>
      </div>`;
    document.getElementById("bk-scrim").hidden = false;
    box.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      document.getElementById("bk-scrim").classList.add("in");
      box.classList.add("in");
    });
  }


  /* ---------- 全站共用头部（吸顶，左印章+站名，中站内导航，右进度与设置） ---------- */
  // 站点级导航：只放四页：书房 / 书架 / 计划 / 怎么用。
  // 单本经典（弟子规等）属于书架下的内容页，不再占导航位，进入后高亮「书架」。
  const NAV = [
    { key: "home", text: "书房", href: "./index.html", page: "index.html" },
    { key: "shelf", text: "书架", href: "./shelf.html", page: "shelf.html" },
    { key: "reading", text: "在读", href: "./reading.html", page: "reading.html" },
    { key: "plan", text: "计划", href: "./plan.html", page: "plan.html" },
    { key: "guide", text: "怎么用", href: "./about.html", page: "about.html" },
  ];

  function guessActive() {
    const file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (file === "book.html" || file === "read.html") return "shelf";
    const hit = NAV.find((n) => n.page === file);
    return hit ? hit.key : "home";
  }

  function mountHeader(active) {
    const host = document.getElementById("hdr");
    if (!host) return;
    active = active || guessActive();
    applyPrefs();
    host.innerHTML = `
      <header class="top" id="site-top">
        <div class="wrap">
          <a class="brand" href="./index.html">
            <span class="seal">读</span>
            <span class="brand-txt">
              <span class="brand-name">陪读小书房</span>
              <span class="brand-sub">国学陪读 · 每晚十分钟</span>
            </span>
          </a>
          <nav class="mainnav">
            ${NAV.map((n) => `<a href="${n.href}" data-nav="${n.key}"${n.key === active ? ' class="on"' : ""}>${n.text}</a>`).join("")}
          </nav>
          <div class="top-side">
            <span id="hdr-side"></span>
            <button class="gear" id="set-open" aria-label="阅读设置" title="阅读设置">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
                <circle cx="12" cy="12" r="3.2"></circle>
                <path d="M12 3.5v2M12 18.5v2M4.8 7.9l1.7 1M17.5 15.1l1.7 1M4.8 16.1l1.7-1M17.5 8.9l1.7-1"></path>
              </svg>
            </button>
          </div>
        </div>
      </header>`;

    mountSettings();
    refreshHeaderStat();

    const openBtn = document.getElementById("set-open");
    if (openBtn) openBtn.addEventListener("click", () => window.PD_openSettings && window.PD_openSettings());

    const top = document.getElementById("site-top");
    syncHeaderHeight(top);
    if ("ResizeObserver" in window) new ResizeObserver(() => syncHeaderHeight(top)).observe(top);
    window.addEventListener("resize", () => syncHeaderHeight(top));

    const onScroll = () => {
      if (window.scrollY > 6) top.classList.add("is-scrolled");
      else top.classList.remove("is-scrolled");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* 头部实际高度（手机折行后会变高）写回 --hdr-h，章节条与锚点偏移都跟着走 */
  function syncHeaderHeight(el) {
    const h = Math.round(el.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty("--hdr-h", h + "px");
  }

  // 头部已读：在某一本书的页面里显示这本书的进度，其它页面显示全站已读条数
  let curBook = null;
  function setHeaderBook(id, total) {
    curBook = id ? { id, total } : null;
    refreshHeaderStat();
  }

  function totalRead() {
    let n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("peidu.read.")) {
          const arr = JSON.parse(localStorage.getItem(k) || "[]");
          if (Array.isArray(arr)) n += arr.length;
        }
      }
    } catch (e) {}
    return n;
  }

  function refreshHeaderStat() {
    const el = document.getElementById("hdr-side");
    if (!el) return;
    el.innerHTML = curBook
      ? `已读 <span class="num">${getRead(curBook.id).length}</span> / ${curBook.total}`
      : `已读 <span class="num">${totalRead()}</span> 条`;
  }

  window.PD = {
    openBookCard,
    fetchJSON, query, esc, getRead, setRead, isRead, readKey,
    mountHeader, refreshHeaderStat, setHeaderBook, syncHeaderHeight,
    getPrefs, savePrefs, applyPrefs, mountSettings,
  };
})();
