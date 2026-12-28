/* 八周读计划：按章节把 90 条摊到周一至周五，勾选记本地 */
(function () {
  const $ = (id) => document.getElementById(id);
  const KEY = "peidu.plan.dizigui";
  const DAYS = ["周一", "周二", "周三", "周四", "周五"];
  PD.mountHeader("plan");

  const getDone = () => {
    try { return new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); }
    catch (e) { return new Set(); }
  };
  const saveDone = (set) => localStorage.setItem(KEY, JSON.stringify([...set]));

  const split = (start, count) => {
    // 按 5 天（最多）均分，早几天多一条
    const n = Math.min(5, count);
    const base = Math.floor(count / n);
    const rem = count % n;
    const out = [];
    let cur = start;
    for (let i = 0; i < n; i++) {
      const take = base + (i < rem ? 1 : 0);
      out.push({ day: i, from: cur, to: cur + take - 1, n: take });
      cur += take;
    }
    return out;
  };

  async function init() {
    try {
      const idx = await PD.fetchJSON("data/dizigui/index.json");
      const done = getDone();
      let startNo = 1;
      let totalBlocks = 0;

      const weeks = idx.chapters.map((ch, wi) => {
        const days = split(startNo, ch.count);
        startNo += ch.count;
        totalBlocks += days.length;
        return { ch, wi, days };
      });

      $("plan-note").textContent =
        `共 ${idx.chapters.length} 周、${totalBlocks} 段，每段 2–4 条，十来分钟读完；某天没读，第二天顺着往下就行。`;

      $("plan-list").innerHTML = weeks.map(({ ch, wi, days }, i) => `
        <section class="week" data-week="${i + 1}">
          <div class="week-head">
            <span class="w-no">第 ${i + 1} 周</span>
            <span class="w-name">${PD.esc(ch.title)}</span>
            <span class="w-count">${ch.count} 条 · ${days.length} 天</span>
          </div>
          <p class="w-sub">${PD.esc(ch.subtitle || "")}</p>
          <ul class="day-list">
            ${days.map((d) => {
              const id = `w${i + 1}d${d.day + 1}`;
              const on = done.has(id);
              const label = d.n === 1 ? `第 ${d.from} 条` : `第 ${d.from}–${d.to} 条`;
              return `<li class="day${on ? " on" : ""}">
                <button class="day-check" data-day="${id}" aria-label="标记完成">${on ? "✓" : ""}</button>
                <span class="day-name">${DAYS[d.day]}</span>
                <span class="day-items">${label}</span>
                <span class="day-n">${d.n} 条</span>
                <a class="day-go" href="./read.html?book=dizigui&no=${d.from}">去读 →</a>
              </li>`;
            }).join("")}
            <li class="day rest">
              <span class="day-name">周末</span>
              <span class="day-items">复盘：挑这周最没读顺的一条，再读一遍</span>
            </li>
          </ul>
        </section>`).join("");

      const paint = () => {
        const d = getDone();
        let doneCount = 0;
        document.querySelectorAll("[data-day]").forEach((btn) => {
          const on = d.has(btn.dataset.day);
          btn.textContent = on ? "✓" : "";
          btn.closest(".day").classList.toggle("on", on);
        });
        document.querySelectorAll(".day[data-day], li.day").forEach(() => {});
        d.forEach((id) => { if (/^w\d+d\d$/.test(id)) doneCount++; });
        $("plan-sum").textContent = `已勾 ${doneCount} / ${totalBlocks} 段`;
        $("plan-bar").style.width = `${totalBlocks ? (doneCount / totalBlocks) * 100 : 0}%`;
      };

      $("plan-list").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-day]");
        if (!btn) return;
        const d = getDone();
        const id = btn.dataset.day;
        if (d.has(id)) d.delete(id); else d.add(id);
        saveDone(d);
        paint();
        PD.refreshHeaderStat && PD.refreshHeaderStat();
      });

      $("plan-print").addEventListener("click", () => window.print());
      paint();
    } catch (e) {
      $("plan-list").innerHTML = `<div class="empty">计划没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
