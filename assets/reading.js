/* 「在读」页：接续上次的书与条目，并给分节进度 */
(function () {
  const $ = (id) => document.getElementById(id);
  PD.mountHeader("reading");

  const last = () => {
    try { return JSON.parse(localStorage.getItem("peidu.last") || "null"); }
    catch (e) { return null; }
  };

  async function init() {
    try {
      const books = await PD.fetchJSON("data/shelf.json");
      const online = books.filter((b) => b.status === "online");
      const lastRead = last();

      // 优先上次打开的那本；没有就回落到第一本已上线
      const book = (lastRead && online.find((b) => b.id === lastRead.book)) || online[0];
      if (!book) {
        $("cur-list").innerHTML = `<div class="empty">还没有上线的书，先去书架看看。</div>`;
        return;
      }

      const idx = await PD.fetchJSON(`data/${book.id}/index.json`);
      const done = PD.getRead(book.id);
      const doneSet = new Set(done);
      const total = idx.total || book.total;

      const nextNo = (() => {
        for (let i = 1; i <= total; i++) if (!doneSet.has(i)) return i;
        return total;
      })();
      const resumeNo = lastRead && lastRead.book === book.id && !doneSet.has(lastRead.no) ? lastRead.no : nextNo;
      const pct = total ? Math.round((done.length / total) * 100) : 0;
      const allDone = done.length >= total;

      document.title = `在读 · ${book.title} · 陪读小书房`;
      $("cur-title").textContent = allDone ? `《${book.title}》读完了` : `接着读《${book.title}》`;
      $("cur-desc").textContent = lastRead
        ? `上次打开的是第 ${lastRead.no} 条，已记在这台设备上。`
        : `还没开始也没关系，从第 1 条起就是。`;

      $("cur-list").innerHTML = `
        <a class="resume" href="./read.html?book=${PD.esc(book.id)}&no=${allDone ? 1 : resumeNo}">
          <span class="rs-main">
            <span class="rs-top">
              <span class="rs-name">${PD.esc(book.title)}</span>
              <span class="rs-tag">${allDone ? "已读完，从头再看也行" : `接着读第 ${resumeNo} 条`}</span>
            </span>
            <span class="rs-line"><i style="width:${pct}%"></i></span>
            <span class="rs-meta">已读 ${done.length}/${total} 条 · ${idx.chapters.length} 节 · ${PD.esc(book.ageHint)}</span>
          </span>
          <span class="rs-go">继续 →</span>
        </a>
        <div class="resume-alt">
          <a href="./read.html?book=${PD.esc(book.id)}&no=1&play=1">从第 1 条朗读</a>
          <a href="./book.html?book=${PD.esc(book.id)}">看全书清单</a>
        </div>`;

      // 分节进度：按 index.json 的章节顺序推条目区间
      let startNo = 1;
      $("chap-list").innerHTML = idx.chapters.map((ch) => {
        const from = startNo;
        const to = startNo + ch.count - 1;
        startNo += ch.count;
        let got = 0;
        for (let i = from; i <= to; i++) if (doneSet.has(i)) got++;
        const cpct = ch.count ? Math.round((got / ch.count) * 100) : 0;
        let firstOpen = from;
        for (let i = from; i <= to; i++) { if (!doneSet.has(i)) { firstOpen = i; break; } }
        const doneAll = got >= ch.count;
        return `<a class="chap-row" href="./read.html?book=${PD.esc(book.id)}&no=${doneAll ? from : firstOpen}">
          <span class="cr-name">${PD.esc(ch.title)}</span>
          <span class="cr-bar"><i style="width:${cpct}%"></i></span>
          <span class="cr-count">${got}/${ch.count}</span>
          <span class="cr-go">${doneAll ? "复习" : "第 " + firstOpen + " 条"} →</span>
        </a>`;
      }).join("");
    } catch (e) {
      $("cur-list").innerHTML = `<div class="empty">没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  init();
})();
