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

      // 书目以「书架」呈现：一类一层，一本一根书脊（竖排书名），点开看详情
      const groups = (meta.groups || []).slice();
      const byGroup = new Map(groups.map((g) => [g.id, []]));
      planned.forEach((b) => {
        const key = byGroup.has(b.group) ? b.group : (groups[0] && groups[0].id);
        if (key && byGroup.has(key)) byGroup.get(key).push(b);
      });

      const SHELF_H = { 1: 124, 2: 148, 3: 170 };

      $("shelf-list").innerHTML = groups.map((g) => {
        const list = byGroup.get(g.id) || [];
        if (!list.length) return "";
        return `
          <section class="shelf-block">
            <div class="shelf-head">
              <span class="s-name">${PD.esc(g.title)}</span>
              <span class="s-note">${PD.esc(g.note || "")}</span>
              <span class="s-count">${list.length}</span>
            </div>
            <div class="shelf g-${g.id}">
              ${list.map((b) => {
                const h = SHELF_H[b.level] || SHELF_H[2];
                const long = b.title.length > 7;
                return `<button class="spine${long ? " long" : ""}" data-book="${PD.esc(b.id)}" style="height:${h}px">
                  <span class="sp-txt">${PD.esc(b.title)}</span>
                </button>`;
              }).join("")}
            </div>
          </section>`;
      }).join("");

      // 书脊详情
      const byId = new Map(books.map((b) => [b.id, b]));
      $("shelf-list").addEventListener("click", (e) => {
        const sp = e.target.closest("[data-book]");
        if (!sp) return;
        const b = byId.get(sp.dataset.book);
        if (b) openBookCard(b);
      });

      $("stat-line").textContent =
        `已上线 ${meta.stats.online} 本 / ${meta.stats.items} 条，${totalChapters} 节；排队 ${meta.stats.planned} 本。`;
    } catch (e) {
      $("live-list").innerHTML = `<div class="empty">内容加载失败。<div class="err-note">${PD.esc(e.message)}<br>如果是双击打开的本地文件，浏览器会拦截读取 JSON，请用本地静态服务（python3 -m http.server）预览，或直接访问线上地址。</div></div>`;
    }
  }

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
          ? `<a class="bk-go" href="./book.html?book=${encodeURIComponent(b.id)}">开始读 →</a>`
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

  init();
})();
