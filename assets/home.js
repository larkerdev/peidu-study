/* 首页：站点信息 + 书目 */
(function () {
  const $ = (id) => document.getElementById(id);

  async function init() {
    try {
      const [meta, books] = await Promise.all([
        PD.fetchJSON("data/meta.json"),
        PD.fetchJSON("data/books.json"),
      ]);
      $("site-name").textContent = meta.name;
      $("site-tagline").textContent = meta.tagline;
      $("site-intro").textContent = meta.intro;
      document.title = meta.name + " · " + meta.tagline;

      const live = books.filter((b) => b.status === "online");
      const planned = books.filter((b) => b.status !== "online");

      const readCount = live.length
        ? live.map((b) => PD.getRead(b.id).length).reduce((a, b) => a + b, 0)
        : 0;
      const total = live.reduce((a, b) => a + (b.total || 0), 0);

      $("live-list").innerHTML = live.map((b) => `
        <a class="book-card live" href="./book.html?book=${PD.esc(b.id)}">
          <div class="row1">
            <span class="name">${PD.esc(b.title)}</span>
            <span class="tag">${PD.esc(b.subtitle)}</span>
          </div>
          <div class="meta">${PD.esc(b.era)} · ${PD.esc(b.ageHint)}</div>
          <p class="intro">${PD.esc(b.intro)}</p>
          <div class="cta">${b.total} 条 · ${b.chapters} 节，已读 ${readCount} / ${total} 条 →</div>
        </a>`).join("");

      $("planned-list").innerHTML = planned.map((b) => `
        <div class="book-card planned">
          <div class="row1">
            <span class="name">${PD.esc(b.title)}</span>
          </div>
          <div class="meta">${PD.esc(b.subtitle)}</div>
          <div class="meta" style="margin-top:4px">${PD.esc(b.promise || "")}</div>
        </div>`).join("");

      $("stat-line").textContent =
        `已上线 ${meta.stats.online} 本 / ${meta.stats.items} 条，排队 ${meta.stats.planned} 本；内容存本地，不上传任何阅读记录.`;
    } catch (e) {
      $("live-list").innerHTML = `<div class="empty">内容加载失败。<div class="err-note">${PD.esc(e.message)}<br>如果是双击打开的本地文件，浏览器会拦截读取 JSON，请用本地静态服务（python3 -m http.server）预览，或直接访问线上地址。</div></div>`;
    }
  }

  init();
})();
