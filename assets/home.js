/* 首页：站点信息 + 书目 */
(function () {
  const $ = (id) => document.getElementById(id);
  const SRC_NAME = { zhonghua: "中华书局蒙学", fandeng: "帆书少儿国学", kebiao: "课标必读" };
  PD.mountHeader("home");

  async function init() {
    try {
      const [meta, books] = await Promise.all([
        PD.fetchJSON("data/meta.json"),
        PD.fetchJSON("data/shelf.json"),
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

      // 推荐位：读完弟子规往哪走（先易后难、先诵后讲）
      const REC = [
        { id: "sanzijing", why: "同为蒙学，三字一句，识字与历史脉络接着弟子规" },
        { id: "qianziwen", why: "一千个不重复的字，念顺了字就认得差不多了" },
        { id: "shenglvqimeng", why: "对韵与声调，先当儿歌听，为以后读诗打底" },
        { id: "lunyu", why: "再往上走一本正经的，选读即可，家长讲一句读一句" },
      ];
      const byId = new Map(books.map((b) => [b.id, b]));
      const LN = { 1: "易", 2: "中", 3: "难" };
      const recs = REC.map((r) => ({ ...r, b: byId.get(r.id) })).filter((r) => r.b);

      $("rec-list").innerHTML = recs.map(({ b, why }) => `
        <button class="rec" data-book="${PD.esc(b.id)}">
          <span class="rec-main">
            <span class="rec-top">
              <span class="rec-name">${PD.esc(b.title)}</span>
              <span class="rec-meta">${PD.esc(b.era)} · ${PD.esc(b.ageHint)} · 难度${LN[b.level] || "中"}</span>
            </span>
            <span class="rec-why">${PD.esc(why)}</span>
          </span>
          <span class="rec-arrow">→</span>
        </button>`).join("");

      $("rec-list").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-book]");
        if (!btn) return;
        const b = byId.get(btn.dataset.book);
        if (b) PD.openBookCard(b);
      });

      $("shelf-entry-sub").textContent = `全部 ${books.length} 本，分 ${(meta.groups || []).length} 类`;
      $("stat-line").textContent =
        `已上线 ${meta.stats.online} 本 / ${meta.stats.items} 条，${totalChapters} 节；书架共 ${books.length} 本排队。`;
    } catch (e) {
      $("live-list").innerHTML = `<div class="empty">内容加载失败。<div class="err-note">${PD.esc(e.message)}<br>如果是双击打开的本地文件，浏览器会拦截读取 JSON，请用本地静态服务（python3 -m http.server）预览，或直接访问线上地址。</div></div>`;
    }
  }

  init();
})();
