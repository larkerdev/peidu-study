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

      // 后续书目按大类分组；每组默认露 4 本，可展开
      const groups = (meta.groups || []).slice();
      const byGroup = new Map(groups.map((g) => [g.id, []]));
      planned.forEach((b, i) => {
        const key = byGroup.has(b.group) ? b.group : (groups[0] && groups[0].id);
        if (key && byGroup.has(key)) byGroup.get(key).push({ b, i });
      });

      const TRAIL = { "诵": "诵", "讲": "讲", "听": "听" };
      const LEVEL = { 1: "易", 2: "中", 3: "难" };

      $("planned-list").innerHTML = groups.map((g) => {
        const list = byGroup.get(g.id) || [];
        if (!list.length) return "";
        const cards = list.map(({ b, i }, j) => `
          <div class="book-card planned" ${j >= 4 ? 'data-more="1"' : ""}>
            <span class="idx-no">${String(i + 2).padStart(2, "0")}</span>
            <div class="row1"><span class="name">${PD.esc(b.title)}</span></div>
            <div class="meta">${PD.esc(b.subtitle)}</div>
            <div class="promise">${PD.esc(b.promise || "")}</div>
            <div class="chips">
              ${b.track ? `<span class="c">${TRAIL[b.track] || PD.esc(b.track)}</span>` : ""}
              ${b.level ? `<span class="c lv">${LEVEL[b.level] || ""}</span>` : ""}
              ${(b.src || []).map((k) => `<span class="c src">${SRC_NAME[k] || ""}</span>`).join("")}
            </div>
          </div>`).join("");
        return `
          <div class="group" data-group="${g.id}">
            <div class="group-title">
              <span class="g-name">${PD.esc(g.title)}</span>
              <span class="g-note">${PD.esc(g.note || "")}</span>
              <span class="g-count">${list.length} 本</span>
            </div>
            <div class="grid-planned">${cards}</div>
            ${list.length > 4 ? `<button class="more-btn" data-more-btn="${g.id}">展开这 ${list.length} 本 ▾</button>` : ""}
          </div>`;
      }).join("");

      $("planned-list").querySelectorAll("[data-more]").forEach((el) => el.classList.add("hidden"));

      $("planned-list").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-more-btn]");
        if (!btn) return;
        const box = btn.closest(".group");
        const open = box.dataset.open === "1";
        box.dataset.open = open ? "0" : "1";
        box.querySelectorAll("[data-more]").forEach((el) => el.classList.toggle("hidden", open));
        btn.textContent = open ? `展开这 ${box.querySelectorAll(".book-card").length} 本 ▾` : "收起 ▴";
      });

      $("stat-line").textContent =
        `已上线 ${meta.stats.online} 本 / ${meta.stats.items} 条，${totalChapters} 节；排队 ${meta.stats.planned} 本。`;
    } catch (e) {
      $("live-list").innerHTML = `<div class="empty">内容加载失败。<div class="err-note">${PD.esc(e.message)}<br>如果是双击打开的本地文件，浏览器会拦截读取 JSON，请用本地静态服务（python3 -m http.server）预览，或直接访问线上地址。</div></div>`;
    }
  }

  init();
})();
