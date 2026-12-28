/* 详情页：原文 + 白话 + 今晚可以聊；朗读走浏览器 speechSynthesis */
(function () {
  const $ = (id) => document.getElementById(id);
  const { book, no, play } = PD.query();
  PD.mountHeader("shelf");

  let total = 0;
  // 记下最近打开的书与条目，供导航「在读」页接续
  try { localStorage.setItem("peidu.last", JSON.stringify({ book, no: parseInt(no, 10) || 1, ts: Date.now() })); } catch (e) {}

  const RATES = [0.8, 1.0, 1.2, 1.4];
  let rateIdx = parseInt(localStorage.getItem("peidu.rateIdx") || "1", 10);
  if (!(rateIdx >= 0 && rateIdx < RATES.length)) rateIdx = 1;

  const canSpeak = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  let voice = null;
  let segs = [];
  let segIdx = 0;
  let playing = false;
  const ttsTip = $("tts-tip");

  /* 定时停止：截止时间存 sessionStorage，连播换页后仍按同一次计时 */
  const SLEEP_KEY = "peidu.sleepUntil";
  let sleepTimer = null;

  function readPrefs() {
    return PD.getPrefs ? PD.getPrefs() : { autoNext: true, sleepMin: 0 };
  }

  function clearSleep() {
    if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
    try { sessionStorage.removeItem(SLEEP_KEY); } catch (e) {}
  }

  function armSleep() {
    if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
    const min = parseInt(readPrefs().sleepMin, 10) || 0;
    if (!min) { try { sessionStorage.removeItem(SLEEP_KEY); } catch (e) {} return; }
    let until = 0;
    try { until = parseInt(sessionStorage.getItem(SLEEP_KEY) || "0", 10) || 0; } catch (e) {}
    const now = Date.now();
    if (until && until <= now) until = 0;
    if (!until) {
      until = now + min * 60000;
      try { sessionStorage.setItem(SLEEP_KEY, String(until)); } catch (e) {}
    }
    sleepTimer = setTimeout(() => {
      clearSleep();
      stop();
      tip(`定时 ${min} 分钟到，先读到这儿`, 4200);
    }, Math.max(until - now, 300));
  }

  function tip(msg, ms) {
    ttsTip.textContent = msg;
    ttsTip.classList.add("show");
    clearTimeout(tip._t);
    if (ms) tip._t = setTimeout(() => ttsTip.classList.remove("show"), ms);
    else tip._t = setTimeout(() => ttsTip.classList.remove("show"), 1800);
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
    clearSleep();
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
    ttsTip.classList.remove("show");
    window.speechSynthesis.cancel();
    if (segIdx >= segs.length) segIdx = 0;
    armSleep();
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
    if (no < total && readPrefs().autoNext) {
      tip("读完这一则，接着下一则…", 1600);
      setTimeout(() => {
        location.href = `./read.html?book=${encodeURIComponent(book)}&no=${no + 1}&play=1`;
      }, 1200);
    } else if (no < total) {
      clearSleep();
      tip("读完了，点下面的下一则继续", 2600);
    } else {
      clearSleep();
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
      const [data, index] = await Promise.all([
        PD.fetchJSON(`data/${book}/items/${no}.json`),
        PD.fetchJSON(`data/${book}/index.json`),
      ]);
      total = index.total;
      PD.setHeaderBook && PD.setHeaderBook(index.id, index.total);

      document.title = `${data.text.replace(/[　 ]+/g, " ")} · 陪读小书房`;
      $("kicker-book").textContent = index.title;
      $("kicker-chapter").textContent = data.chapterTitle;
      $("kicker-no").textContent = `第 ${no} 条 / 共 ${total}`;
      // 原文逐字加拼音（ruby），两小句一行；拼音由设置里的「原文拼音」控制显隐
      const PY = Array.isArray(data.py) ? data.py : [];
      let pyi = 0;
      const isHan = (c) => /[\u4e00-\u9fff]/.test(c);
      const toRuby = (s) => s.split("").map((c) => {
        if (!isHan(c)) return PD.esc(c);
        const p = PY[pyi++] || "";
        return p ? `<ruby>${PD.esc(c)}<rt>${PD.esc(p)}</rt></ruby>` : PD.esc(c);
      }).join("");
      $("original").innerHTML = data.text
        .split(/[\u3000 ]+/)
        .filter(Boolean)
        .reduce((acc, cur, i) => {
          if (i % 2 === 0) acc.push([cur]);
          else acc[acc.length - 1].push(cur);
          return acc;
        }, [])
        .map((pair) => pair.map(toRuby).join("\u3000"))
        .join("<br>");

      // 拼音开关（与设置面板里的「原文拼音」同一份偏好）
      const pyBtn = $("py-toggle");
      // 默认就是开：开着时按钮不强调，只有关掉才提示（并给一键恢复）
      const paintPy = () => {
        const on = !!(PD.getPrefs && PD.getPrefs().pinyin);
        pyBtn.textContent = on ? "拼音" : "拼音已关 · 点开";
        pyBtn.setAttribute("aria-pressed", on ? "true" : "false");
        pyBtn.classList.toggle("off", !on);
        const hint = document.getElementById("py-hint");
        if (hint) hint.textContent = on ? "点一下关掉（全站生效）" : "点一下打开（全站生效）";
      };
      pyBtn.addEventListener("click", () => {
        const on = !!(PD.getPrefs && PD.getPrefs().pinyin);
        PD.savePrefs({ pinyin: !on });
        paintPy();
      });
      document.addEventListener("peidu:pychange", paintPy);
      paintPy();
      $("notes").textContent = data.notes || "";
      $("notes").style.display = data.notes ? "" : "none";
      $("plain").textContent = data.plain;
      $("talk").textContent = data.talk || "（这一则没写话题，就把原文读两遍吧）";

      const bar = $("rp-bar");
      if (bar) bar.style.width = Math.round((no / total) * 100) + "%";

      const prev = $("prev");
      const next = $("next");
      if (no > 1) {
        prev.href = `./read.html?book=${encodeURIComponent(book)}&no=${no - 1}`;
      } else {
        prev.removeAttribute("href");
        prev.classList.add("disabled");
        prev.textContent = "已是第一则";
      }
      if (no < total) {
        next.href = `./read.html?book=${encodeURIComponent(book)}&no=${no + 1}&play=1`;
      } else {
        next.removeAttribute("href");
        next.classList.add("disabled");
        next.textContent = "这一本读完了";
      }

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
