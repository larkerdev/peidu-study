/* 书架页：一类一层，一本一根书脊，点书脊看详情 */
(function () {
  const $ = (id) => document.getElementById(id);
  PD.mountHeader("shelf");

  const SHELF_H = { 1: 124, 2: 148, 3: 170 };
  // 每类先读哪本（家长第一次翻到这一类时给个落点）
  const FIRST = {
    mengxue: "sanzijing",
    jingdian: "lunyu",
    zhuzi: "laozi",
    shiwen: "tangshi",
    shishi: "shiji",
    mingzhu: "xiyouji",
    mingwu: "shanhaijing",
    jiaxun: "zhuzijiaxun",
  };
  const LV = { 1: "易", 2: "中", 3: "难" };
  let levelFilter = 0;
  let keyword = "";

  async function init() {
    try {
      const [meta, books] = await Promise.all([
        PD.fetchJSON("data/meta.json"),
        PD.fetchJSON("data/shelf.json"),
      ]);

      const groups = (meta.groups || []).slice();
      const byGroup = new Map(groups.map((g) => [g.id, []]));
      books.forEach((b) => {
        if (byGroup.has(b.group)) byGroup.get(b.group).push(b);
      });

      const renderShelves = () => {
        const q = keyword.trim().toLowerCase();
        const hit = (b) => !q || [b.title, b.era, b.subtitle, b.promise, b.ageHint, b.src]
          .filter(Boolean).join(" ").toLowerCase().includes(q);
        const shown = (b) => (!levelFilter || b.level === levelFilter) && hit(b);
        $("shelf-list").innerHTML = groups.map((g) => {
          const all = byGroup.get(g.id) || [];
          const list = all.filter(shown);
          if (!list.length) return "";
          const firstId = FIRST[g.id];
          const firstBook = all.find((b) => b.id === firstId);
          return `
          <section class="shelf-block" id="g-${PD.esc(g.id)}">
            <div class="shelf-head">
              <div class="s-h-line">
                <span class="s-name">${PD.esc(g.title)}</span>
                <span class="s-count">${levelFilter ? list.length + "/" + all.length : all.length}</span>
              </div>
              <div class="s-h-sub">
                <span class="s-note">${PD.esc(g.note || "")}</span>
                ${firstBook ? `<button class="s-first" data-book="${PD.esc(firstBook.id)}">先读《${PD.esc(firstBook.title.replace(/·选读$/, ""))}》</button>` : ""}
              </div>
            </div>
            <div class="shelf g-${PD.esc(g.id)}">
              ${list.map((b) => {
                // 书脊只写主书名（「论语 · 选读」→「论语」），后缀压成底部一个小字；
                // 书脊高度按字数算，保证竖排永远单行、不折行
                const parts = b.title.split(" · ");
                const name = parts[0];
                const tag = parts[1] ? parts[1].charAt(0) : "";
                const fs = name.length > 6 ? 11.5 : 13.5;
                const need = Math.ceil(name.length * fs * 1.16) + 46;
                const h = Math.max(SHELF_H[b.level] || SHELF_H[2], need);
                const isFirst = b.id === firstId;
                return `<button class="spine${b.status === "online" ? " live" : ""}${isFirst ? " first" : ""}" data-book="${PD.esc(b.id)}" data-level="${b.level}" style="height:${h}px;font-size:${fs}px" title="${PD.esc(b.title)}（难度${LV[b.level] || "中"}${b.status === "online" ? "・已上线" : "・排队中，还没采集完"}）">
                  ${isFirst ? '<span class="sp-tip">首</span>' : ""}
                  ${b.status === "online" ? "" : '<span class="sp-q" aria-hidden="true"></span>'}
                  <span class="sp-txt">${PD.esc(name)}</span>${tag ? `<span class="sp-sel">${PD.esc(tag)}</span>` : ""}
                </button>`;
              }).join("")}
            </div>
          </section>`;
        }).join("") || `<div class="empty">这个难度暂时没有书。</div>`;
      };

      // 难度签条
      const LVBTN = [
        { v: 0, t: "全部" },
        { v: 1, t: "易上手" },
        { v: 2, t: "进阶" },
        { v: 3, t: "偏难" },
      ];
      $("shelf-filter").innerHTML = LVBTN.map((x) => {
        const n = x.v ? books.filter((b) => b.level === x.v).length : books.length;
        return `<button class="fchip${x.v === levelFilter ? " on" : ""}" data-lv="${x.v}">${x.t}<b>${n}</b></button>`;
      }).join("");
      const qBox = $("shelf-q");
      let qTimer = 0;
      qBox.addEventListener("input", () => {
        clearTimeout(qTimer);
        qTimer = setTimeout(() => {
          keyword = qBox.value;
          renderShelves();
          paintStat();
        }, 120);
      });
      $("shelf-q-clear").addEventListener("click", () => {
        qBox.value = "";
        keyword = "";
        renderShelves();
        paintStat();
      });

      $("shelf-filter").addEventListener("click", (e) => {
        const c = e.target.closest("[data-lv]");
        if (!c) return;
        levelFilter = parseInt(c.dataset.lv, 10);
        document.querySelectorAll(".fchip").forEach((el) => el.classList.toggle("on", parseInt(el.dataset.lv, 10) === levelFilter));
        renderShelves();
        paintStat();
        history.replaceState(null, "", levelFilter ? "?level=" + levelFilter : location.pathname);
      });

      levelFilter = parseInt(new URLSearchParams(location.search).get("level") || 0, 10) || 0;
      if (levelFilter) {
        document.querySelectorAll(".fchip").forEach((el) => el.classList.toggle("on", parseInt(el.dataset.lv, 10) === levelFilter));
      }
      renderShelves();

      const byId = new Map(books.map((b) => [b.id, b]));
      const paintStat = () => {
        const shown = books.filter((b) => (!levelFilter || b.level === levelFilter) &&
          (!keyword.trim() || [b.title, b.era, b.subtitle, b.promise, b.ageHint, b.src]
            .filter(Boolean).join(" ").toLowerCase().includes(keyword.trim().toLowerCase()))).length;
        $("shelf-stat").textContent = keyword.trim()
          ? `「${keyword.trim()}」找到 ${shown} 本 / 共 ${books.length} 本。`
          : `共 ${books.length} 本，分 ${groups.length} 类；已上线 ${meta.stats.online} 本，排队 ${meta.stats.planned} 本。书脊顶上有朱线＝已上线，顶上一个小圈＝排队中。`;
      };
      paintStat();
      $("shelf-list").addEventListener("click", (e) => {
        const sp = e.target.closest("[data-book]");
        if (!sp) return;
        const b = byId.get(sp.dataset.book);
        if (b) PD.openBookCard(b);
      });


    } catch (e) {
      $("shelf-list").innerHTML = `<div class="empty">书架没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
