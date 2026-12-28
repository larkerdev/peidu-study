/* 陪读小书房 · 公共层：数据访问 + 小工具（页面只读 JSON，不内联内容） */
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
    return set;
  }

  function isRead(book, no) { return getRead(book).includes(no); }

  window.PD = { fetchJSON, query, esc, getRead, setRead, isRead, readKey };
})();
