/* 详情页：原文 + 白话 + 今晚可以聊；朗读走浏览器 speechSynthesis */
(function () {
  const $ = (id) => document.getElementById(id);
  const { book, no, play } = PD.query();
  let item = null;
  let total = 0;

  const RATES = [0.8, 1.0, 1.2, 1.4];
  let rateIdx = parseInt(localStorage.getItem("peidu.rateIdx") || "1", 10);
  if (!(rateIdx >= 0 && rateIdx < RATES.length)) rateIdx = 1;

  const canSpeak = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  let voice = null;
  let segs = [];
  let segIdx = 0;
  let playing = false;
  const ttsTip = $("tts-tip");

  function tip(msg, ms) {
    ttsTip.textContent = msg;
    ttsTip.classList.add("show");
    clearTimeout(tip._t);
    if (ms) tip._t = setTimeout(() => ttsTip.classList.remove("show"), ms);
  }

  function pickVoice() {
    const list = window.speechSynthesis.getVoices() || [];
    const zh = list.filter((v) => /^zh|Chinese|中文|普通话/i.test(v.lang + " " + v.name));
    voice =
      zh.find((v) => /Ting-Ting|婷婷|Mei-Jia|美嘉|Yaoyao|Microsoft Xiaoxiao|Huihui/i.test(v.name)) ||
      zh.find((v) => /zh[-_]CN/i.test(v.lang)) ||
      zh[0] || null;
  }

  function clearHighlight() {
    document.querySelectorAll(".block.speaking").forEach((el) => el.classList.remove("speaking"));
    $("original").style.color = "";
  }

  function highlight(i) {
    clearHighlight();
    const seg = segs[i];
    if (!seg) return;
    if (seg.el) seg.el.classList.add("speaking");
    else $("original").style.color = "var(--red)";
  }

  function stop() {
    playing = false;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    clearHighlight();
    $("tts-play").classList.remove("on");
    $("tts-play").textContent = "▶";
    tip("已停下", 1200);
  }

  function speakCurrent() {
    const seg = segs[segIdx];
    if (!seg) return finish();
    highlight(segIdx);
    const u = new SpeechSynthesisUtterance(seg.text);
    u.lang = "zh-CN";
    u.rate = RATES[rateIdx];
    u.pitch = 1;
    if (voice) u.voice = voice;
    u.onend = () => {
      if (!playing) return;
      segIdx += 1;
      if (segIdx >= segs.length) finish(); else setTimeout(() => { if (playing) speakCurrent(); }, 260);
    };
    u.onerror = () => {
      if (!playing) return;
      segIdx += 1;
      if (segIdx >= segs.length) finish(); else setTimeout(() => { if (playing) speakCurrent(); }, 200);
    };
    try { window.speechSynthesis.speak(u); } catch (e) { stop(); }
  }

  function start() {
    if (!canSpeak) { tip("这个浏览器不支持语音朗读", 2000); return; }
    if (playing) { stop(); return; }
    playing = true;
    $("tts-play").classList.add("on");
    $("tts-play").textContent = "❚❚";
    tip("", 0);
    window.speechSynthesis.cancel();
    if (segIdx >= segs.length) segIdx = 0;
    speakCurrent();
  }

  function finish() {
    playing = false;
    clearHighlight();
    $("tts-play").classList.remove("on");
    $("tts-play").textContent = "▶";
    segIdx = 0;
    PD.setRead(book, no, true);
    renderDone();
    if (no < total) {
      tip("读完这一则，接着下一则…", 1600);
      setTimeout(() => {
        location.href = `./read.html?book=${encodeURIComponent(book)}&no=${no + 1}&play=1`;
      }, 1200);
    } else {
      tip("这一本读完了 · 打个勾休息吧", 2600);
    }
  }

  function renderDone() {
    const done = PD.isRead(book, no);
    const btn = $("done-btn");
    btn.classList.toggle("is-done", done);
    btn.textContent = done ? "已读完（点一下取消）" : "这一则读完了";
  }

  async function init() {
    try {
      const data = await PD.fetchJSON(`data/items/${book}/${no}.json`);
      item = data;
      const index = await PD.fetchJSON(`data/books/${book}/index.json`);
      total = index.total;

      document.title = `${data.text.replace(/[　 ]+/g, " ")} · 陪读小书房`;
      $("back-link").href = `./book.html?book=${encodeURIComponent(book)}`;
      $("chapter-title").textContent = data.chapterTitle;
      $("pos").textContent = `${no}/${total}`;
      $("kicker").textContent = `${index.title} · ${data.chapterTitle} · 第 ${no} 条`;
      $("original").textContent = data.text;
      $("notes").textContent = data.notes || "";
      $("notes").style.display = data.notes ? "" : "none";
      $("plain").textContent = data.plain;
      $("talk").textContent = data.talk || "（这一则没写话题，就把原文读两遍吧）";

      const prev = $("prev");
      const next = $("next");
      if (no > 1) prev.href = `./read.html?book=${encodeURIComponent(book)}&no=${no - 1}`;
      else { prev.removeAttribute("href"); prev.style.opacity = ".45"; prev.textContent = "已是第一则"; }
      if (no < total) next.href = `./read.html?book=${encodeURIComponent(book)}&no=${no + 1}&play=1`;
      else { next.removeAttribute("href"); next.style.opacity = ".45"; next.textContent = "这一本读完了"; }

      renderDone();

      if (canSpeak) {
        $("tts-dock").hidden = false;
        $("tts-rate").textContent = RATES[rateIdx].toFixed(1) + "×";
        pickVoice();
        window.speechSynthesis.onvoiceschanged = pickVoice;

        segs = [
          { text: data.text.replace(/[　 ]+/g, "，"), el: null },
          { text: "白话。" + data.plain, el: $("plain-block") },
        ];
        if (data.talk) segs.push({ text: "今晚可以聊。" + data.talk, el: $("talk-block") });

        $("tts-play").addEventListener("click", start);
        $("tts-rate").addEventListener("click", () => {
          rateIdx = (rateIdx + 1) % RATES.length;
          localStorage.setItem("peidu.rateIdx", String(rateIdx));
          $("tts-rate").textContent = RATES[rateIdx].toFixed(1) + "×";
          if (playing) { window.speechSynthesis.cancel(); speakCurrent(); }
        });
        window.addEventListener("pagehide", () => { try { window.speechSynthesis.cancel(); } catch (e) {} });

        if (play) setTimeout(() => { if (!playing) start(); }, 500);
      }

      $("done-btn").addEventListener("click", () => {
        const now = PD.isRead(book, no);
        PD.setRead(book, no, !now);
        renderDone();
      });
    } catch (e) {
      $("original").textContent = "这一则打不开";
      $("plain").textContent = e.message;
    }
  }

  init();
})();
