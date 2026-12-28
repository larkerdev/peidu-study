/* 清单页：章节条吸顶 + 按章节列出全部条目 */
(function () {
  const $ = (id) => document.getElementById(id);
  const { book } = PD.query();
  PD.mountHeader("book");

  function renderChapters(index) {
    const readSet = new Set(PD.getRead(book));

    $("chapters").innerHTML = index.chapters.map((ch) => `
      <section class="chapter-block" id="ch-${PD.esc(ch.id)}">
        <div class="chapter-head">
          <h2>${PD.esc(ch.title)}</h2>
          <div class="sub">${PD.esc(ch.subtitle)}</div>
          <div class="count">${ch.count} 条</div>
        </div>
        ${ch.items.map((it) => `
          <a class="item-row${readSet.has(it.no) ? " is-read" : ""}" href="./read.html?book=${encodeURIComponent(book)}&no=${it.no}">
            <div class="idx">${it.no}</div>
            <div class="body">
              <div class="line1">${PD.esc(it.text)}</div>
              <div class="line2">${PD.esc(it.brief)}</div>
            </div>
            <div class="mark">${readSet.has(it.no) ? "✓" : ""}</div>
            <div class="chev">›</div>
          </a>`).join("")}
      </section>`).join("");

    const strip = $("chapter-strip");
    strip.innerHTML = `
      <a class="chip active" data-to="" href="#">全部<span class="n">${index.total}</span></a>` +
      index.chapters.map((ch) => `
      <a class="chip" data-to="ch-${PD.esc(ch.id)}" href="#ch-${PD.esc(ch.id)}">${PD.esc(ch.title)}<span class="n">${ch.count}</span></a>`).join("");

    function setActive(chip) {
      if (!chip) return;
      strip.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const r = chip.getBoundingClientRect();
      const box = strip.getBoundingClientRect();
      if (r.left < box.left + 20 || r.right > box.right - 20) {
        chip.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      }
    }

    strip.addEventListener("click", (e) => {
      const a = e.target.closest(".chip");
      if (!a) return;
      setActive(a);
      if (a.dataset.to) {
        const el = document.getElementById(a.dataset.to);
        if (el) {
          e.preventDefault();
          const top = el.getBoundingClientRect().top + window.scrollY - (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--hdr-h")) || 100) - 62;
          window.scrollTo({ top, behavior: "smooth" });
        }
      } else {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // 滚动时高亮当前所在章节
    if ("IntersectionObserver" in window) {
      const chips = [...strip.querySelectorAll(".chip")];
      const io = new IntersectionObserver((entries) => {
        const hit = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!hit) return;
        const chip = chips.find((c) => c.dataset.to === hit.target.id);
        if (chip && !chip.classList.contains("active")) setActive(chip);
      }, { rootMargin: "-30% 0px -55% 0px", threshold: 0 });
      document.querySelectorAll(".chapter-block").forEach((el) => io.observe(el));
    }
  }

  async function init() {
    try {
      const [index, books] = await Promise.all([
        PD.fetchJSON(`data/books/${book}/index.json`),
        PD.fetchJSON("data/books.json"),
      ]);
      const meta = books.find((b) => b.id === book) || {};
      $("book-kicker").textContent = meta.subtitle || "清单";
      $("book-title").textContent = index.title;
      $("book-desc").textContent = meta.intro ? meta.intro.split("。")[0] + "。" : "";
      document.title = index.title + " 清单 · 陪读小书房";
      renderChapters(index);
    } catch (e) {
      $("chapters").innerHTML = `<div class="empty">这本书还没有上线。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
