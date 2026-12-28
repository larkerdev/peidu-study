/* 读计划：每本书一套（构建期已排好 data/<book>/plan.json），勾选按书记在本机 */
(function () {
  const $ = (id) => document.getElementById(id);
  const DAYS = ["周一", "周二", "周三", "周四", "周五"];
  PD.mountHeader("plan");

  const keyOf = (book) => `peidu.plan.${book}`;
  const getDone = (book) => {
    try { return new Set(JSON.parse(localStorage.getItem(keyOf(book)) || "[]")); }
    catch (e) { return new Set(); }
  };
  const saveDone = (book, set) => localStorage.setItem(keyOf(book), JSON.stringify([...set]));

  let books = [];
  let plan = null;

  const paint = () => {
    const done = getDone(plan.book);
    let blocks = 0;
    document.querySelectorAll(".week").forEach((week) => {
      let wDone = 0;
      let wBlocks = 0;
      week.querySelectorAll("[data-day]").forEach((btn) => {
        wBlocks += 1;
        const on = done.has(btn.dataset.day);
        btn.textContent = on ? "✓" : "";
        btn.closest(".day").classList.toggle("on", on);
        if (on) wDone += 1;
      });
      blocks += wBlocks;
      const tag = week.querySelector(".w-done");
      if (tag) tag.textContent = wDone ? `已勾 ${wDone}/${wBlocks}` : `${wBlocks} 天`;
    });
    $("plan-sum").textContent = `已勾 ${[...done].length} / ${blocks} 段`;
    $("plan-bar").style.width = `${blocks ? (done.size / blocks) * 100 : 0}%`;
  };

  async function load(bookId) {
    plan = await PD.fetchJSON(`data/${bookId}/plan.json`);
    document.title = `${plan.title}读计划 · 陪读小书房`;
    $("plan-title").textContent = `${plan.weeks} 周，把《${plan.title}》读完`;
    $("plan-note").textContent =
      `共 ${plan.total} 条、${plan.weeks} 节，排成 ${plan.blocks} 段；每段 ${plan.perDay}，某天没读，第二天顺着往下就行。`;

    $("plan-list").innerHTML = plan.list.map((w) => `
      <section class="week" data-week="${w.week}">
        <div class="week-head">
          <span class="w-no">第 ${w.week} 周</span>
          <span class="w-name">${PD.esc(w.chapterTitle)}</span>
          <span class="w-done"></span>
          <span class="w-count">${w.count} 条 · ${w.days.length} 天</span>
        </div>
        <p class="w-sub">${PD.esc(w.chapterSubtitle || "")}</p>
        <ul class="day-list">
          ${w.days.map((d) => {
            const id = `w${w.week}d${d.day}`;
            const label = d.n === 1 ? `第 ${d.from} 条` : `第 ${d.from}–${d.to} 条`;
            return `<li class="day">
              <button class="day-check" data-day="${id}" aria-label="标记完成"></button>
              <span class="day-name">${DAYS[d.day - 1]}</span>
              <span class="day-items">${label}</span>
              <span class="day-n">${d.n} 条</span>
              <a class="day-go" href="./read.html?book=${encodeURIComponent(plan.book)}&no=${d.from}">去读 →</a>
            </li>`;
          }).join("")}
          <li class="day rest">
            <span class="day-name">周末</span>
            <span class="day-items">复盘：挑这周最没读顺的一条，再读一遍</span>
          </li>
        </ul>
      </section>`).join("");

    paint();
  }

  async function init() {
    try {
      const shelf = await PD.fetchJSON("data/shelf.json");
      books = shelf.filter((b) => b.status === "online");
      const want = new URLSearchParams(location.search).get("book");
      const cur = books.find((b) => b.id === want) || books[0];
      if (!books.length) {
        $("plan-list").innerHTML = `<div class="empty">还没有上线可以排计划的书。</div>`;
        return;
      }

      $("plan-books").innerHTML = books.map((b) => `
        <button class="fchip${b.id === cur.id ? " on" : ""}" data-book="${PD.esc(b.id)}">${PD.esc(b.title)}</button>`).join("");

      $("plan-books").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-book]");
        if (!btn) return;
        document.querySelectorAll(".plan-books .fchip").forEach((el) => el.classList.toggle("on", el === btn));
        history.replaceState(null, "", `?book=${encodeURIComponent(btn.dataset.book)}`);
        load(btn.dataset.book);
      });

      $("plan-list").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-day]");
        if (!btn) return;
        const done = getDone(plan.book);
        const id = btn.dataset.day;
        if (done.has(id)) done.delete(id); else done.add(id);
        saveDone(plan.book, done);
        paint();
      });

      $("plan-print").addEventListener("click", () => window.print());
      await load(cur.id);
    } catch (e) {
      $("plan-list").innerHTML = `<div class="empty">计划没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
