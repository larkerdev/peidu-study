/* 批次进度页：已上线（含处理时间）与排队中（含预计处理时间）两段 */
(function () {
  PD.mountHeader("shelf");

  function fmtDate(s) {
    if (!s) return "";
    return s.replace(/^\s+|\s+$/g, "");
  }

  async function init() {
    try {
      const [meta, prog] = await Promise.all([
        PD.fetchJSON("data/meta.json"),
        PD.fetchJSON("data/progress.json"),
      ]);
      const items = prog.items || [];
      const done = items.filter((x) => x.status === "online");
      const queue = items.filter((x) => x.status !== "online");

      const onlineItems = items.filter((x) => x.status === "online");
      const totalItems = onlineItems.reduce((n, x) => n + (x.total || 0), 0);

      $("progress-summary").innerHTML = `
        <div class="st"><b>${meta.stats.online}</b><span>已上线</span></div>
        <div class="st"><b>${meta.stats.planned}</b><span>排队中</span></div>
        <div class="st"><b>${totalItems}</b><span>累计条数</span></div>`;

      const row = (x, state) => {
        const time = state === "done"
          ? (fmtDate(x.processedAt) || "本期已上线")
          : (fmtDate(x.planAt) || "排期中");
        const meta = x.total ? `${x.chapters} 章 · ${x.total} 条` : "正文待采集";
        const link = state === "done"
          ? `./book.html?book=${encodeURIComponent(x.id)}`
          : null;
        const name = link ? `<a class="pg-name" href="${link}">${PD.esc(x.title)}</a>` : `<span class="pg-name">${PD.esc(x.title)}</span>`;
        return `<div class="pg-row ${state}">
          <span class="pg-seq">${x.seq}</span>
          <div class="pg-body">
            <div class="pg-row1">${name}<span class="pg-meta">${PD.esc(meta)}</span></div>
            <div class="pg-time">${state === "done" ? "处理于 " : "预计 "}${PD.esc(time)}</div>
          </div>
        </div>`;
      };

      $("progress-done").innerHTML = done.length
        ? done.map((x) => row(x, "done")).join("")
        : `<div class="empty small">还没有已上线的书。</div>`;
      $("progress-queue").innerHTML = queue.length
        ? queue.map((x) => row(x, "queue")).join("")
        : `<div class="empty small">全部上线完成。</div>`;

      $("progress-note").textContent =
        `${prog.schedule.note || "每天固定时间处理一批。"} 清单更新于 ${prog.updated || ""}。`;
    } catch (e) {
      $("progress-done").innerHTML = `<div class="empty">进度没加载出来。<div class="err-note">${PD.esc(e.message)}</div></div>`;
    }
  }

  const $ = (id) => document.getElementById(id);
  init();
})();
