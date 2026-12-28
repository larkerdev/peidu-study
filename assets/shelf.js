/* 书架页：一类一层，一本一根书脊，点书脊看详情 */
(function () {
  const $ = (id) => document.getElementById(id);
  PD.mountHeader("shelf");

  const SHELF_H = { 1: 124, 2: 148, 3: 170 };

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

      $("shelf-list").innerHTML = groups.map((g) => {
        const list = byGroup.get(g.id) || [];
        if (!list.length) return "";
        return `
          <section class="shelf-block" id="g-${PD.esc(g.id)}">
            <div class="shelf-head">
              <span class="s-name">${PD.esc(g.title)}</span>
              <span class="s-note">${PD.esc(g.note || "")}</span>
              <span class="s-count">${list.length}</span>
            </div>
            <div class="shelf g-${PD.esc(g.id)}">
              ${list.map((b) => {
                const h = SHELF_H[b.level] || SHELF_H[2];
                // 书脊上不写「·选读」，改在底下压一个小「选」字，避免竖排折行
                const sel = /·选读$/.test(b.title);
                const name = b.title.replace(/·选读$/, "");
                const long = name.length > 6;
                return `<button class="spine${long ? " long" : ""}${b.status === "online" ? " live" : ""}" data-book="${PD.esc(b.id)}" style="height:${h}px" title="${PD.esc(b.title)}">
                  <span class="sp-txt">${PD.esc(name)}</span>${sel ? '<span class="sp-sel">选</span>' : ""}
                </button>`;
              }).join("")}
            </div>
          </section>`;
      }).join("");

      const byId = new Map(books.map((b) => [b.id, b]));
      $("shelf-list").addEventListener("click", (e) => {
        const sp = e.target.closest("[data-book]");
        if (!sp) return;
        const b = byId.get(sp.dataset.book);
        if (b) PD.openBookCard(b);
      });

      $("shelf-stat").textContent =
        `共 ${books.length} 本，分 ${groups.length} 类；已上线 ${meta.stats.online} 本，排队 ${meta.stats.planned} 本。`;
    } catch (e) {
      $("shelf-list").innerHTML = `<div class="empty">书架没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
