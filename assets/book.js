/* 清单页：章节条吸顶 + 按章节列出全部条目 */
(function () {
  const $ = (id) => document.getElementById(id);
  const { book } = PD.query();
  PD.mountHeader("shelf");
  const BOOK_ID = PD.query().book || "dizigui";

  /* 清单页：目录先渲染，章节条目滚到哪儿加载哪儿（每章一个 JSON，一本书再大也不卡首屏） */
  function renderChapters(index) {
    const pid = document.getElementById("act-plan");
    const gid = document.getElementById("act-guide");
    if (pid) pid.href = `./plan.html?book=${encodeURIComponent(index.id)}`;
    if (gid) gid.href = `./guide.html?book=${encodeURIComponent(index.id)}`;
    PD.setHeaderBook && PD.setHeaderBook(index.id, index.total);
    const readSet = new Set(PD.getRead(book));

    $("chapters").innerHTML = index.chapters.map((ch, i) => `
      <section class="chapter-block" id="ch-${PD.esc(ch.id)}" data-chapter="${PD.esc(ch.id)}" data-loaded="0">
        <div class="chapter-head">
          <h2>${PD.esc(ch.title)}</h2>
          <div class="sub">${PD.esc(ch.subtitle)}</div>
          <div class="count">${ch.count} 条</div>
        </div>
        <div class="ch-items">${i === 0 ? "" : ""}</div>
      </section>`).join("");

    const loaded = new Set();

    function paintItems(chId, items) {
      const sec = document.querySelector(`.chapter-block[data-chapter="${CSS.escape(chId)}"]`);
      if (!sec || sec.dataset.loaded === "1") return;
      sec.dataset.loaded = "1";
      sec.querySelector(".ch-items").innerHTML = items.map((it) => `
        <a class="item-row${readSet.has(it.no) ? " is-read" : ""}" href="./read.html?book=${encodeURIComponent(book)}&no=${it.no}">
          <div class="idx">${it.no}</div>
          <div class="body">
            <div class="line1">${PD.esc(it.text)}</div>
            <div class="line2">${PD.esc(it.brief)}</div>
          </div>
          <div class="mark">${readSet.has(it.no) ? "✓" : ""}</div>
          <div class="chev">›</div>
        </a>`).join("");
    }

    async function loadChapter(chId) {
      if (loaded.has(chId)) return;
      loaded.add(chId);
      try {
        const data = await PD.fetchJSON(`data/${book}/chapters/${chId}.json`);
        paintItems(chId, data.items || []);
      } catch (e) {
        const sec = document.querySelector(`.chapter-block[data-chapter="${CSS.escape(chId)}"]`);
        if (sec) sec.querySelector(".ch-items").innerHTML =
          `<div class="empty small">这一节加载失败，下拉刷新试试</div>`;
      }
    }

    window.__loadChapter = loadChapter;

    // 首屏先给前两节，剩余滚近再取
    index.chapters.slice(0, 2).forEach((ch) => loadChapter(ch.id));
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            loadChapter(en.target.dataset.chapter);
            io.unobserve(en.target);
          }
        });
      }, { rootMargin: "600px 0px 600px 0px", threshold: 0 });
      document.querySelectorAll(".chapter-block").forEach((el) => {
        if (el.dataset.loaded !== "1") io.observe(el);
      });
    } else {
      index.chapters.forEach((ch) => loadChapter(ch.id));
    }

    const strip = $("chapter-strip");
    strip.innerHTML = `` +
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
      const [index, meta] = await Promise.all([
        PD.fetchJSON(`data/${book}/index.json`),
        PD.fetchJSON(`data/${book}/meta.json`),
      ]);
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
