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

  /* ---------- 全站共用头部（吸顶，左印章+站名，中站内导航，右进度） ---------- */
  const NAV = [
    { key: "home", text: "书房", href: "./index.html" },
    { key: "book", text: "弟子规", href: "./book.html?book=dizigui" },
    { key: "guide", text: "怎么用", href: "./about.html" },
  ];

  function mountHeader(active) {
    const host = document.getElementById("hdr");
    if (!host) return;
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
          <div class="top-side" id="hdr-side"></div>
        </div>
      </header>`;

    refreshHeaderStat();

    const top = document.getElementById("site-top");
    const onScroll = () => {
      if (window.scrollY > 6) top.classList.add("is-scrolled");
      else top.classList.remove("is-scrolled");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function refreshHeaderStat() {
    const el = document.getElementById("hdr-side");
    if (!el) return;
    el.innerHTML = `已读 <span class="num">${getRead("dizigui").length}</span> / 90`;
  }

  window.PD = { fetchJSON, query, esc, getRead, setRead, isRead, readKey, mountHeader, refreshHeaderStat };
})();
