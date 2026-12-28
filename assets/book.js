/* 清单页：按章节列出全部条目 */
(function () {
  const $ = (id) => document.getElementById(id);
  const { book } = PD.query();

  function renderChapters(index) {
    const readSet = new Set(PD.getRead(book));
    $("read-count").textContent = readSet.size ? readSet.size + "/" + index.total : "";

    $("chapters").innerHTML = index.chapters.map((ch) => `
      <section class="chapter-block" id="ch-${PD.esc(ch.id)}">
        <div class="chapter-head">
          <h2>${PD.esc(ch.title)}</h2>
          <div class="sub">${PD.esc(ch.subtitle)}</div>
          <div class="count">${ch.count} 条</div>
        </div>
        ${ch.items.map((it) => `
          <a class="item-row" href="./read.html?book=${encodeURIComponent(book)}&no=${it.no}">
            <div class="idx">${it.no}</div>
            <div class="body">
              <div class="line1">${PD.esc(it.text)}</div>
              <div class="line2">${PD.esc(it.brief)}</div>
            </div>
            <div class="dot">${readSet.has(it.no) ? "✓" : ""}</div>
          </a>`).join("")}
      </section>`).join("");

    const strip = $("chapter-strip");
    strip.innerHTML = `
      <a class="chip active" href="#top">全部<span class="n">${index.total}</span></a>` +
      index.chapters.map((ch) => `
      <a class="chip" data-to="ch-${PD.esc(ch.id)}" href="#ch-${PD.esc(ch.id)}">${PD.esc(ch.title)}<span class="n">${ch.count}</span></a>`).join("");

    strip.addEventListener("click", (e) => {
      const a = e.target.closest(".chip");
      if (!a) return;
      strip.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      a.classList.add("active");
      if (a.dataset.to) {
        const el = document.getElementById(a.dataset.to);
        if (el) {
          e.preventDefault();
          const y = el.getBoundingClientRect().top + window.scrollY - 112;
          window.scrollTo({ top: y, behavior: "smooth" });
        }
      }
    });
  }

  async function init() {
    try {
      const index = await PD.fetchJSON(`data/books/${book}/index.json`);
      $("book-title").textContent = index.title + " · 清单";
      document.title = index.title + " 清单 · 陪读小书房";
      renderChapters(index);
    } catch (e) {
      $("chapters").innerHTML = `<div class="empty">这本书还没有上线。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
