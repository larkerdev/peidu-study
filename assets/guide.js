/* 精讲页：读 data/<book>/guide.json（与正文 items、计划 plan 分开的三个平面） */
(function () {
  const $ = (id) => document.getElementById(id);
  PD.mountHeader("shelf");

  let books = [];

  async function load(bookId) {
    const g = await PD.fetchJSON(`data/${bookId}/guide.json`);
    document.title = `${g.title}精讲 · 陪读小书房`;
    $("guide-title").textContent = `《${g.title}》精讲`;

    const a = g.about || {};
    $("guide-about").innerHTML = `
      <div class="g-about">
        <div class="ga-row"><span class="k">成书</span><span class="v">${PD.esc(a.author || "")}${a.era ? " · " + PD.esc(a.era) : ""}</span></div>
        ${a.form ? `<div class="ga-row"><span class="k">体例</span><span class="v">${PD.esc(a.form)}</span></div>` : ""}
        <p class="ga-why">${PD.esc(a.why || "")}</p>
        ${a.how ? `<div class="ga-row"><span class="k">怎么讲</span><span class="v">${PD.esc(a.how)}</span></div>` : ""}
        ${a.root ? `<p class="ga-root">${PD.esc(a.root)}</p>` : ""}
        ${a.scope ? `<p class="ga-scope">${PD.esc(a.scope)}</p>` : ""}
      </div>`;

    $("guide-list").innerHTML = g.chapters.map((c) => `
      <section class="g-chap" id="ch-${PD.esc(c.id)}">
        <div class="g-head">
          <span class="g-no">${PD.esc(c.title)}</span>
        </div>
        <p class="g-gist">${PD.esc(c.gist || "")}</p>
        ${(c.points || []).length ? `<ul class="g-points">${c.points.map((p) => `<li>${PD.esc(p)}</li>`).join("")}</ul>` : ""}
        ${c.parent ? `<div class="g-parent"><span class="k">今晚可以这样</span><span>${PD.esc(c.parent)}</span></div>` : ""}
        <a class="g-go" href="./book.html?book=${encodeURIComponent(bookId)}#ch-${PD.esc(c.id)}">看这一节的条目 →</a>
      </section>`).join("");

    $("guide-foot").innerHTML = `<a href="./plan.html?book=${encodeURIComponent(bookId)}">这本书的读计划 →</a>`;
  }

  async function init() {
    try {
      const shelf = await PD.fetchJSON("data/shelf.json");
      books = shelf.filter((b) => b.status === "online");
      const want = new URLSearchParams(location.search).get("book");
      const cur = books.find((b) => b.id === want) || books[0];

      $("guide-books").innerHTML = books.map((b) => `
        <button class="fchip${b.id === cur.id ? " on" : ""}" data-book="${PD.esc(b.id)}">${PD.esc(b.title)}</button>`).join("");
      $("guide-books").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-book]");
        if (!btn) return;
        document.querySelectorAll(".plan-books .fchip").forEach((el) => el.classList.toggle("on", el === btn));
        history.replaceState(null, "", `?book=${encodeURIComponent(btn.dataset.book)}`);
        load(btn.dataset.book);
      });

      await load(cur.id);
    } catch (e) {
      $("guide-list").innerHTML = `<div class="empty">精讲没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
