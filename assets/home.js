/* 首页：站点信息 + 书目 */
(function () {
  const $ = (id) => document.getElementById(id);
  PD.mountHeader("home");

  async function init() {
    try {
      const [meta, books] = await Promise.all([
        PD.fetchJSON("data/meta.json"),
        PD.fetchJSON("data/books.json"),
      ]);
      $("site-intro").textContent = meta.intro;
      document.title = meta.name + " · " + meta.tagline;

      const live = books.filter((b) => b.status === "online");
      const planned = books.filter((b) => b.status !== "online");

      const readCount = live.length
        ? live.map((b) => PD.getRead(b.id).length).reduce((a, b) => a + b, 0)
        : 0;
      const totalItems = live.reduce((a, b) => a + (b.total || 0), 0);
      const totalChapters = live.reduce((a, b) => a + (b.chapters || 0), 0);

      $("hero-stats").innerHTML = `
        <div class="st"><b>${meta.stats.online}</b><span>本已上线</span></div>
        <div class="st"><b>${totalItems}</b><span>条清单</span></div>
        <div class="st"><b>${readCount}</b><span>条已读</span></div>`;

      $("live-list").innerHTML = live.map((b) => {
        const done = PD.getRead(b.id).length;
        const pct = b.total ? Math.round((done / b.total) * 100) : 0;
        return `
        <a class="book-card live" href="./book.html?book=${PD.esc(b.id)}">
          <div class="row1">
            <span class="name">${PD.esc(b.title)}</span>
            <span class="tag">${PD.esc(b.subtitle)}</span>
          </div>
          <div class="meta">${PD.esc(b.era)} · ${PD.esc(b.ageHint)}</div>
          <p class="intro">${PD.esc(b.intro)}</p>
          <div class="progress-line"><i style="width:${pct}%"></i></div>
          <div class="cta">
            <span>${b.total} 条 · ${b.chapters} 节 · 已读 ${done}/${b.total}</span>
            <span class="arrow">→</span>
          </div>
        </a>`;
      }).join("");

      $("planned-list").innerHTML = planned.map((b, i) => `
        <div class="book-card planned">
          <span class="idx-no">${String(i + 2).padStart(2, "0")}</span>
          <div class="row1"><span class="name">${PD.esc(b.title)}</span></div>
          <div class="meta">${PD.esc(b.subtitle)}</div>
          <div class="promise">${PD.esc(b.promise || "")}</div>
        </div>`).join("");

      $("stat-line").textContent =
        `已上线 ${meta.stats.online} 本 / ${meta.stats.items} 条，${totalChapters} 节；排队 ${meta.stats.planned} 本。`;
    } catch (e) {
      $("live-list").innerHTML = `<div class="empty">内容加载失败。<div class="err-note">${PD.esc(e.message)}<br>如果是双击打开的本地文件，浏览器会拦截读取 JSON，请用本地静态服务（python3 -m http.server）预览，或直接访问线上地址。</div></div>`;
    }
  }

  init();
})();
