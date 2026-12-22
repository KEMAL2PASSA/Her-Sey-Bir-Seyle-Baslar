/* Her Şey Bir Şeyle Başlar — ÖnderSeven · Duolingo tarzı ders yolu */
(() => {
  'use strict';

  const LESSON_COUNT = 10;
  const LESSON_SIZE = 10;
  const MAX_HEARTS = 5;
  const XP_SENTENCE = 10;
  const XP_MINI = 15;
  const MINI_EVERY = 5;
  const MINI_ORDER = ['hizli-sec', 'hatayi-yakala', 'bosluk-doldur'];
  const MINI_TITLES = {
    'hizli-sec': 'Hızlı Seç',
    'hatayi-yakala': 'Hatayı Yakala',
    'bosluk-doldur': 'Boşluğu Doldur',
  };
  const STORE_KEY = 'hsbs-duolingo-v1';

  const app = document.getElementById('app');
  const pool = Array.isArray(window.SENTENCES) ? window.SENTENCES.slice() : [];
  const byId = new Map(pool.map((item) => [item.id, item]));

  const lessons = [];
  for (let i = 0; i < LESSON_COUNT; i += 1) {
    lessons.push(pool.slice(i * LESSON_SIZE, (i + 1) * LESSON_SIZE));
  }
  const totalLessons = lessons.filter((list) => list.length > 0).length;

  /* ---------- Helpers ---------- */

  const $ = (selector, root = document) => root.querySelector(selector);

  function esc(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function normalizeAnswer(text) {
    return String(text || '')
      .toLocaleLowerCase('tr')
      .replace(/[\p{P}\p{S}]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function wordsOf(sentence) {
    return String(sentence).trim().split(/\s+/);
  }

  function singleDiff(item) {
    const wrongWords = wordsOf(item.wrong);
    const correctWords = wordsOf(item.correct);
    if (wrongWords.length !== correctWords.length) return null;
    const diffs = [];
    for (let i = 0; i < wrongWords.length; i += 1) {
      if (normalizeAnswer(wrongWords[i]) !== normalizeAnswer(correctWords[i])) diffs.push(i);
    }
    if (diffs.length !== 1) return null;
    return { index: diffs[0], wrongWords, correctWords };
  }

  function dayStr(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function mascot(mood = 'happy', extraClass = '') {
    const mouth = mood === 'sad'
      ? '<path d="M31 58c5-5 13-5 18 0" fill="none" stroke="#0B2A20" stroke-width="3" stroke-linecap="round"/>'
      : mood === 'cheer'
        ? '<path d="M29 52c5 10 17 10 22 0Z" fill="#0B2A20"/>'
        : mood === 'calm'
          ? '<path d="M33 55h14" fill="none" stroke="#0B2A20" stroke-width="3" stroke-linecap="round"/>'
          : '<path d="M30 52c5 6 15 6 20 0" fill="none" stroke="#0B2A20" stroke-width="3" stroke-linecap="round"/>';
    const brows = mood === 'sad'
      ? '<path d="M22 39l11-3M58 39l-11-3" fill="none" stroke="#0B2A20" stroke-width="2.6" stroke-linecap="round"/>'
      : '';
    const arms = mood === 'cheer'
      ? '<path d="M13 48 3 36M67 48l10-12" fill="none" stroke="#8FCBA6" stroke-width="5" stroke-linecap="round"/>'
      : '';
    return `
      <svg class="mascot ${extraClass}" viewBox="0 0 80 84" aria-hidden="true" focusable="false">
        ${arms}
        <path d="M40 5C57 14 68 29 68 46c0 17-12 31-28 31S12 63 12 46C12 29 23 14 40 5Z" fill="#8FCBA6"/>
        <path d="M40 10c6 12 9 24 9 36 0 11-3 21-9 28" fill="none" stroke="#5FA879" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="30" cy="44" r="8.5" fill="#F2EFE6"/>
        <circle cx="50" cy="44" r="8.5" fill="#F2EFE6"/>
        <circle cx="31" cy="45" r="4.2" fill="#0B2A20"/>
        <circle cx="49" cy="45" r="4.2" fill="#0B2A20"/>
        <circle cx="32.5" cy="43.2" r="1.4" fill="#F2EFE6"/>
        <circle cx="50.5" cy="43.2" r="1.4" fill="#F2EFE6"/>
        <circle cx="21" cy="54" r="3.4" fill="#E88F8F" opacity="0.55"/>
        <circle cx="59" cy="54" r="3.4" fill="#E88F8F" opacity="0.55"/>
        ${brows}
        ${mouth}
      </svg>
    `;
  }

  function lockSvg() {
    return '<svg class="node__lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  }

  /* ---------- Progress store ---------- */

  function defaultProgress() {
    return {
      v: 1,
      completed: Array(LESSON_COUNT).fill(false),
      xp: 0,
      hearts: MAX_HEARTS,
      streak: 0,
      lastDay: null,
      session: null,
    };
  }

  function sanitizeSession(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const lesson = Number(raw.lesson);
    if (!Number.isInteger(lesson) || lesson < 0 || lesson >= totalLessons) return null;
    if (!Array.isArray(raw.queue) || !raw.queue.length) return null;
    const queue = [];
    for (const entry of raw.queue) {
      if (!entry || !byId.has(Number(entry.id))) return null;
      queue.push({ id: Number(entry.id), retry: Boolean(entry.retry) });
    }
    const pos = Number(raw.pos);
    if (!Number.isInteger(pos) || pos < 0 || pos > queue.length) return null;
    let mini = null;
    if (raw.mini && typeof raw.mini === 'object' && MINI_ORDER.includes(raw.mini.type) && byId.has(Number(raw.mini.itemId))) {
      mini = { type: raw.mini.type, itemId: Number(raw.mini.itemId) };
    }
    const milestoneNum = Number(raw.milestone);
    const milestone = Number.isInteger(milestoneNum) && milestoneNum > 0 && milestoneNum % MINI_EVERY === 0 ? milestoneNum : null;
    return {
      lesson,
      queue,
      pos,
      firstPassDone: Number.isFinite(Number(raw.firstPassDone)) ? Math.max(0, Math.min(LESSON_SIZE, Number(raw.firstPassDone))) : 0,
      firstPassCorrect: Number.isFinite(Number(raw.firstPassCorrect)) ? Math.max(0, Math.min(LESSON_SIZE, Number(raw.firstPassCorrect))) : 0,
      xpEarned: Number.isFinite(Number(raw.xpEarned)) ? Math.max(0, Number(raw.xpEarned)) : 0,
      milestone,
      mini,
    };
  }

  function loadProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!raw || typeof raw !== 'object' || raw.v !== 1) return defaultProgress();
      const base = defaultProgress();
      const progress = { ...base };
      progress.completed = Array.from({ length: LESSON_COUNT }, (_, i) => Boolean(Array.isArray(raw.completed) && raw.completed[i]));
      progress.xp = Number.isFinite(Number(raw.xp)) ? Math.max(0, Math.floor(Number(raw.xp))) : 0;
      progress.hearts = Number.isFinite(Number(raw.hearts)) ? Math.max(0, Math.min(MAX_HEARTS, Math.floor(Number(raw.hearts)))) : MAX_HEARTS;
      progress.streak = Number.isFinite(Number(raw.streak)) ? Math.max(0, Math.floor(Number(raw.streak))) : 0;
      progress.lastDay = typeof raw.lastDay === 'string' ? raw.lastDay : null;
      progress.session = sanitizeSession(raw.session);
      return progress;
    } catch (error) {
      return defaultProgress();
    }
  }

  let P = loadProgress();

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(P));
    } catch (error) {
      /* Depolama kapalıysa oyun yine çalışır. */
    }
  }

  /* ---------- Top bar ---------- */

  function renderTopbar(pulse) {
    const heartsEl = $('#stat-hearts');
    if (heartsEl) {
      heartsEl.innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => `<span class="heart ${i < P.hearts ? 'is-on' : ''}" aria-hidden="true">♥</span>`).join('');
      heartsEl.setAttribute('aria-label', `Can: ${P.hearts} / ${MAX_HEARTS}`);
      if (pulse === 'hearts') pulseEl(heartsEl);
    }
    const streakEl = $('#stat-streak');
    if (streakEl) {
      streakEl.innerHTML = `<span class="stat__icon" aria-hidden="true">🔥</span>${P.streak}`;
      streakEl.setAttribute('aria-label', `Günlük seri: ${P.streak} gün`);
    }
    const xpEl = $('#stat-xp');
    if (xpEl) {
      xpEl.innerHTML = `<span class="stat__icon" aria-hidden="true">⚡</span>${P.xp} XP`;
      xpEl.setAttribute('aria-label', `Toplam XP: ${P.xp}`);
      if (pulse === 'xp') pulseEl(xpEl);
    }
    const bar = $('#overall-bar');
    if (bar) {
      const done = P.completed.filter(Boolean).length;
      bar.style.width = `${totalLessons ? (done / totalLessons) * 100 : 0}%`;
    }
  }

  function pulseEl(el) {
    el.classList.remove('is-pulsing');
    void el.offsetWidth;
    el.classList.add('is-pulsing');
  }

  /* ---------- Path screen ---------- */

  function nextLessonIndex() {
    return P.completed.findIndex((done) => !done);
  }

  function renderPath() {
    view = 'path';
    renderTopbar();
    const next = nextLessonIndex();
    const allDone = next === -1;
    const resume = P.session;
    const rows = lessons.map((list, i) => {
      if (!list.length) return '';
      const done = P.completed[i];
      const current = i === next;
      const locked = !done && !current;
      const state = done ? 'node--done' : current ? 'node--current' : 'node--locked';
      const resuming = current && resume && resume.lesson === i;
      const status = done ? ', tamamlandı' : current ? (resuming ? ', devam ediyor' : ', sıradaki ders') : ', kilitli';
      const inner = done
        ? '✓'
        : current
          ? String(i + 1)
          : lockSvg();
      const cta = current ? `<span class="node__cta" aria-hidden="true">${resuming ? 'DEVAM ET' : 'BAŞLA'}</span>` : '';
      return `
        <li class="path__row">
          <button type="button" class="node ${state}" data-lesson="${i}" ${locked ? 'disabled' : ''} aria-label="Ders ${i + 1}${status}">
            ${cta}
            <span class="node__circle" aria-hidden="true">${inner}</span>
            <span class="node__label" aria-hidden="true">Ders ${i + 1}</span>
          </button>
        </li>
      `;
    }).join('');

    app.innerHTML = `
      <section class="path" aria-labelledby="path-title">
        <div class="path__intro">
          <p class="eyebrow">Türkçe · Yanlış cümleyi düzelt</p>
          <h1 id="path-title" tabindex="-1">Her Şey <span>Bir Şeyle</span> Başlar</h1>
          <p class="path__meta">Rumuz: <strong>ÖnderSeven</strong></p>
          <p class="path__lead">100 cümle, 10 ders. Her derste 10 cümle ve 2 ara oyun. Cümleyi düzelt, XP kazan.</p>
        </div>
        ${allDone ? `
          <div class="path__banner">
            ${mascot('cheer', 'mascot--sm')}
            <p><strong>Tüm dersleri bitirdin!</strong><span>10 ders, 100 cümle · ${P.xp} XP · ${P.streak} günlük seri</span></p>
          </div>
        ` : ''}
        <ol class="path__list" aria-label="Ders yolu">${rows}</ol>
        <div class="path__footer">
          <button type="button" class="btn btn--ghost btn3d btn--small" id="reset-all">Baştan başla</button>
        </div>
      </section>
    `;

    app.querySelectorAll('.node').forEach((node) => {
      node.addEventListener('click', () => startLesson(Number(node.dataset.lesson)));
    });
    const resetBtn = $('#reset-all');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);
    window.scrollTo(0, 0);
  }

  /* ---------- Lesson session ---------- */

  let view = 'path';
  let activeLesson = 0;
  let feedbackState = null;

  function newSession(lessonIndex) {
    return {
      lesson: lessonIndex,
      queue: shuffle(lessons[lessonIndex]).map((item) => ({ id: item.id, retry: false })),
      pos: 0,
      firstPassDone: 0,
      firstPassCorrect: 0,
      xpEarned: 0,
      milestone: null,
      mini: null,
    };
  }

  function startLesson(lessonIndex) {
    if (!lessons[lessonIndex] || !lessons[lessonIndex].length) return;
    if (!P.completed[lessonIndex] && lessonIndex !== nextLessonIndex()) return;
    activeLesson = lessonIndex;
    if (P.hearts <= 0) {
      P.session = null;
      save();
      showFailed(lessonIndex);
      return;
    }
    if (!P.session || P.session.lesson !== lessonIndex) {
      P.session = newSession(lessonIndex);
    } else if (P.session.milestone) {
      const mini = makeMini(P.session);
      P.session.milestone = null;
      if (mini) P.session.mini = mini;
    }
    save();
    showLesson();
  }

  function goPath() {
    P.session = P.session || null;
    save();
    renderPath();
  }

  function resetAll() {
    P = defaultProgress();
    save();
    renderTopbar();
    renderPath();
  }

  function showLesson() {
    view = 'lesson';
    renderTopbar();
    app.innerHTML = `
      <section class="lesson" aria-label="Ders ${P.session.lesson + 1}">
        <div class="lesson__bar">
          <button type="button" class="icon-btn" id="lesson-close" aria-label="Dersten çık, yola dön">✕</button>
          <div class="lesson__track" id="lesson-track" role="progressbar" aria-label="Ders ilerlemesi" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0"><span id="lesson-bar"></span></div>
          <span class="lesson__count" id="lesson-count"></span>
        </div>
        <div class="stage" id="stage"></div>
        <div class="sheet" id="sheet" role="status" aria-live="polite" hidden></div>
      </section>
    `;
    const closeBtn = $('#lesson-close');
    if (closeBtn) closeBtn.addEventListener('click', goPath);
    renderStage();
    window.scrollTo(0, 0);
  }

  function updateLessonBar() {
    const session = P.session;
    if (!session) return;
    const len = session.queue.length;
    const remaining = Math.max(0, len - session.pos);
    const track = $('#lesson-track');
    const bar = $('#lesson-bar');
    const count = $('#lesson-count');
    if (track) {
      track.setAttribute('aria-valuemax', String(len));
      track.setAttribute('aria-valuenow', String(session.pos));
      track.setAttribute('aria-label', session.mini ? 'Ara oyun' : `Ders ilerlemesi: ${remaining} soru kaldı`);
    }
    if (bar) bar.style.width = `${len ? (session.pos / len) * 100 : 0}%`;
    if (count) count.textContent = session.mini ? 'Ara oyun' : `Soru ${Math.min(session.pos + 1, len)} / ${len}`;
  }

  function renderStage() {
    const session = P.session;
    const stage = $('#stage');
    const sheet = $('#sheet');
    if (!session || !stage) {
      renderPath();
      return;
    }
    feedbackState = null;
    if (sheet) {
      sheet.hidden = true;
      sheet.innerHTML = '';
    }
    updateLessonBar();
    if (session.mini) {
      renderMini();
      return;
    }
    if (session.pos >= session.queue.length) {
      completeLesson(session);
      return;
    }
    renderQuestion();
  }

  /* ---------- Question ---------- */

  function renderQuestion() {
    const session = P.session;
    const stage = $('#stage');
    const entry = session.queue[session.pos];
    const item = entry ? byId.get(entry.id) : null;
    if (!item || !stage) {
      renderPath();
      return;
    }
    updateLessonBar();
    stage.innerHTML = `
      <div class="qcard">
        <p class="qcard__label"><span>Ders ${session.lesson + 1} · Yanlış cümleyi düzelt</span><span class="xp-chip">+${XP_SENTENCE} XP</span></p>
        ${entry.retry ? '<p class="qcard__retry">Tekrar sorulan cümle</p>' : ''}
        <p class="qcard__sentence"><span class="sr-only">Yanlış cümle: </span>${esc(item.wrong)}</p>
        <form class="answer" id="answer-form" novalidate>
          <label class="answer__label" for="answer-input">Doğrusunu yaz</label>
          <input class="answer__input" id="answer-input" name="answer" type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" placeholder="Doğru cümleyi yaz...">
          <p class="answer__msg" id="answer-msg" role="status" aria-live="polite"></p>
          <p class="qcard__hint">Büyük/küçük harf, boşluk ve noktalama farkı önemli değil.</p>
          <div class="answer__actions">
            <button type="submit" class="btn btn--primary btn3d btn--wide" id="check-btn">Kontrol Et</button>
            <button type="button" class="btn btn--ghost btn3d btn--small btn--wide" id="reveal-btn">Doğrusunu göster (XP yok)</button>
          </div>
        </form>
      </div>
    `;

    const form = $('#answer-form', stage);
    const input = $('#answer-input', stage);
    const revealBtn = $('#reveal-btn', stage);
    const msg = $('#answer-msg', stage);

    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!input) return;
        if (!input.value.trim()) {
          if (msg) msg.textContent = 'Önce doğru cümleyi yaz.';
          shake(input);
          return;
        }
        const ok = normalizeAnswer(input.value) === normalizeAnswer(item.correct);
        answerQuestion(item, ok, false);
      });
    }
    if (revealBtn) revealBtn.addEventListener('click', () => answerQuestion(item, false, true));
    if (input) input.focus({ preventScroll: true });
  }

  function answerQuestion(item, ok, reveal) {
    const session = P.session;
    if (!session || session.mini || feedbackState) return;
    const entry = session.queue[session.pos];
    if (!entry) return;

    if (ok) {
      P.xp += XP_SENTENCE;
      session.xpEarned += XP_SENTENCE;
      if (!entry.retry) session.firstPassCorrect += 1;
    } else {
      session.queue.push({ id: item.id, retry: true });
      if (!reveal) P.hearts = Math.max(0, P.hearts - 1);
    }
    if (!entry.retry) {
      session.firstPassDone += 1;
      if (session.firstPassDone % MINI_EVERY === 0) session.milestone = session.firstPassDone;
    }
    session.pos += 1;
    save();
    renderTopbar(reveal ? undefined : (ok ? 'xp' : 'hearts'));
    feedbackState = { ok, reveal, item };
    showSheet(feedbackState);
  }

  function showSheet(state) {
    const sheet = $('#sheet');
    if (!sheet) return;
    const { ok, reveal, item } = state;
    sheet.hidden = false;
    sheet.className = `sheet ${ok ? 'sheet--ok' : 'sheet--no'}`;

    let title = 'Doğru!';
    let badge = `<span class="sheet__xp">+${XP_SENTENCE} XP</span>`;
    let note = 'Harika, devam et!';
    let mood = 'happy';
    if (!ok && reveal) {
      title = 'Doğrusu gösterildi';
      badge = '<span class="sheet__lose">XP yok</span>';
      note = 'Bu cümle dersin sonunda tekrar sorulacak.';
      mood = 'calm';
    } else if (!ok) {
      title = 'Yanlış';
      badge = '<span class="sheet__lose">-1 can</span>';
      note = P.hearts <= 0
        ? 'Canların bitti. Devam et ve canlarını yenile.'
        : 'Bu cümle dersin sonunda tekrar sorulacak.';
      mood = 'sad';
    }

    sheet.innerHTML = `
      <div class="sheet__inner">
        <div class="sheet__content">
          ${mascot(mood, 'mascot--sm')}
          <div class="sheet__text">
            <p class="sheet__title">${title} ${badge}</p>
            <p class="sheet__detail">${esc(item.rule)}</p>
            ${ok ? '' : `<p class="sheet__answer">Doğrusu: <strong>${esc(item.correct)}</strong></p>`}
            <p class="sheet__note">${note}</p>
          </div>
        </div>
        <button type="button" class="btn btn3d btn--sheet" id="sheet-next">Devam</button>
      </div>
    `;
    const nextBtn = $('#sheet-next', sheet);
    if (nextBtn) {
      nextBtn.addEventListener('click', onSheetNext);
      nextBtn.focus({ preventScroll: true });
    }
  }

  function onSheetNext() {
    const session = P.session;
    const state = feedbackState;
    if (!session || !state) return;
    if (!state.ok && !state.reveal && P.hearts <= 0) {
      P.session = null;
      save();
      showFailed(session.lesson);
      return;
    }
    if (session.milestone) {
      const mini = makeMini(session);
      session.milestone = null;
      if (mini) {
        session.mini = mini;
        save();
        renderStage();
        return;
      }
    }
    save();
    renderStage();
  }

  /* ---------- Mini games ---------- */

  function recentItems(session) {
    const ids = [];
    for (let i = Math.min(session.pos, session.queue.length) - 1; i >= 0 && ids.length < MINI_EVERY; i -= 1) {
      const id = session.queue[i].id;
      if (!ids.includes(id)) ids.push(id);
    }
    const items = ids.map((id) => byId.get(id)).filter(Boolean);
    return items.length ? items : lessons[session.lesson].slice();
  }

  function makeMini(session) {
    const base = recentItems(session);
    if (!base.length) return null;
    const step = Math.max(1, Math.floor((session.milestone || session.firstPassDone) / MINI_EVERY));
    const wanted = MINI_ORDER[((session.lesson * 2) + (step - 1)) % MINI_ORDER.length];
    if (wanted !== 'hizli-sec') {
      const answered = [];
      for (let i = 0; i < Math.min(session.pos, session.queue.length); i += 1) {
        const item = byId.get(session.queue[i].id);
        if (item && !answered.includes(item)) answered.push(item);
      }
      const eligible = base.filter((item) => singleDiff(item));
      const earlier = answered.filter((item) => singleDiff(item));
      const fromLesson = lessons[session.lesson].filter((item) => singleDiff(item));
      const pool = eligible.length ? eligible : (earlier.length ? earlier : fromLesson);
      if (pool.length) return { type: wanted, itemId: shuffle(pool)[0].id };
    }
    return { type: 'hizli-sec', itemId: shuffle(base)[0].id };
  }

  function renderMini() {
    const session = P.session;
    const mini = session.mini;
    const item = mini ? byId.get(mini.itemId) : null;
    const stage = $('#stage');
    if (!mini || !item || !stage) {
      if (session) {
        session.mini = null;
        save();
      }
      renderStage();
      return;
    }

    stage.innerHTML = `
      <div class="qcard qcard--mini">
        <p class="qcard__label"><span>Ara oyun · ${MINI_TITLES[mini.type]}</span><span class="xp-chip">+${XP_MINI} XP</span></p>
        <div id="mini-body"></div>
        <div class="mini__feedback" id="mini-feedback" role="status" aria-live="polite"></div>
        <button type="button" class="btn btn--primary btn3d btn--wide" id="mini-next" hidden>Devam</button>
      </div>
    `;

    const body = $('#mini-body', stage);
    const nextBtn = $('#mini-next', stage);
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (!P.session) return;
        P.session.mini = null;
        save();
        renderStage();
      });
    }

    const finishMini = (ok) => {
      if (ok) {
        P.xp += XP_MINI;
        if (P.session) P.session.xpEarned += XP_MINI;
        save();
        renderTopbar('xp');
      }
      const feedback = $('#mini-feedback', stage);
      if (feedback) {
        feedback.className = `mini__feedback is-show ${ok ? 'is-ok' : 'is-no'}`;
        feedback.innerHTML = `<strong>${ok ? `Doğru! +${XP_MINI} XP` : 'Bu sefer olmadı, XP yok.'}</strong><span>${esc(item.rule)}</span>`;
      }
      if (nextBtn) {
        nextBtn.hidden = false;
        nextBtn.focus({ preventScroll: true });
      }
    };

    if (mini.type === 'hizli-sec') {
      const options = shuffle([
        { text: item.correct, ok: true },
        { text: item.wrong, ok: false },
      ]);
      body.innerHTML = `
        <p class="qcard__sentence qcard__sentence--prompt">Doğru yazımı hızlıca seç.</p>
        <div class="mini__options" role="group" aria-label="Doğru yazımı seç" style="margin-top: .7rem;">
          ${options.map((opt) => `<button type="button" class="mini-option" data-ok="${opt.ok ? '1' : '0'}">${esc(opt.text)}</button>`).join('')}
        </div>
      `;
      let solved = false;
      const buttons = Array.from(body.querySelectorAll('.mini-option'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (solved) return;
          solved = true;
          const ok = btn.dataset.ok === '1';
          buttons.forEach((other) => {
            other.disabled = true;
            if (other === btn) {
              other.classList.add(ok ? 'is-correct' : 'is-wrong');
            } else if (ok) {
              other.classList.add('is-muted');
            } else {
              other.classList.add('is-correct');
            }
          });
          finishMini(ok);
        });
      });
      return;
    }

    const diff = singleDiff(item);
    if (!diff) {
      session.mini = { type: 'hizli-sec', itemId: item.id };
      save();
      renderMini();
      return;
    }

    if (mini.type === 'hatayi-yakala') {
      body.innerHTML = `
        <p class="qcard__sentence qcard__sentence--prompt">Yanlış yazılan kelimeye dokun.</p>
        <div class="mini-words" role="group" aria-label="Cümledeki kelimeler" style="margin-top: .7rem;">
          ${diff.wrongWords.map((word, index) => `<button type="button" class="mini-word" data-index="${index}">${esc(word)}</button>`).join('')}
        </div>
      `;
      let solved = false;
      const buttons = Array.from(body.querySelectorAll('.mini-word'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (solved) return;
          solved = true;
          const index = Number(btn.dataset.index);
          const ok = index === diff.index;
          buttons.forEach((other) => {
            other.disabled = true;
            other.classList.add('is-muted');
            if (Number(other.dataset.index) === diff.index) {
              other.classList.remove('is-muted');
              other.classList.add('is-hit');
            }
          });
          if (!ok) btn.classList.add('is-wrong');
          finishMini(ok);
        });
      });
      return;
    }

    /* bosluk-doldur */
    const targetFull = diff.correctWords[diff.index];
    const target = targetFull.replace(/[.,!?;:…"]+$/u, '');
    const blankWords = diff.correctWords.map((word, index) => (index === diff.index
      ? '<span class="mini-blank" aria-label="boşluk"></span>'
      : esc(word)));
    body.innerHTML = `
      <p class="qcard__sentence qcard__sentence--prompt">Boşluğa doğru kelimeyi yaz.</p>
      <p class="mini-sentence" style="margin-top: .7rem;">${blankWords.join(' ')}</p>
      <p class="qcard__hint">Yanlış hâli: <span style="color: var(--warn); font-weight: 700;">${esc(item.wrong)}</span></p>
      <form class="answer" id="mini-form" novalidate style="margin-top: .7rem;">
        <label class="sr-only" for="mini-input">Boşluğa gelecek kelime</label>
        <input class="answer__input" id="mini-input" type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" placeholder="Kelimeyi yaz...">
        <p class="answer__msg" id="mini-msg" role="status" aria-live="polite"></p>
        <div class="answer__actions">
          <button type="submit" class="btn btn--primary btn3d btn--wide" id="mini-check">Kontrol Et</button>
        </div>
      </form>
    `;
    const form = $('#mini-form', body);
    const input = $('#mini-input', body);
    const msg = $('#mini-msg', body);
    const checkBtn = $('#mini-check', body);
    let solved = false;
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (solved || !input) return;
        if (!input.value.trim()) {
          if (msg) msg.textContent = 'Önce kelimeyi yaz.';
          shake(input);
          return;
        }
        solved = true;
        const ok = normalizeAnswer(input.value) === normalizeAnswer(target);
        input.disabled = true;
        if (checkBtn) checkBtn.disabled = true;
        input.classList.toggle('is-correct', ok);
        if (!ok) {
          input.value = target;
          input.classList.add('is-correct');
        }
        finishMini(ok);
      });
    }
    if (input) input.focus({ preventScroll: true });
  }

  function shake(el) {
    if (!el) return;
    el.classList.remove('is-shaking');
    void el.offsetWidth;
    el.classList.add('is-shaking');
    window.setTimeout(() => el.classList.remove('is-shaking'), 450);
  }

  /* ---------- Completion ---------- */

  function updateStreak() {
    const today = dayStr();
    if (P.lastDay === today) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    P.streak = P.lastDay === dayStr(yesterday) ? P.streak + 1 : 1;
    P.lastDay = today;
  }

  function confettiHtml(count) {
    const colors = ['#8FCBA6', '#58CC02', '#F2EFE6', '#FFD86B', '#FF9F68', '#B9D3C4'];
    let html = '';
    for (let i = 0; i < count; i += 1) {
      const x = Math.round((i + 0.5) * (100 / count));
      const delay = ((i * 37) % 100) / 40;
      const color = colors[i % colors.length];
      html += `<span class="confetti" style="--x:${x}%;--d:${delay}s;--c:${color};"></span>`;
    }
    return html;
  }

  function completeLesson(session) {
    const lessonIndex = session.lesson;
    const wasDone = Boolean(P.completed[lessonIndex]);
    const earned = session.xpEarned;
    const correct = session.firstPassCorrect;
    P.completed[lessonIndex] = true;
    updateStreak();
    P.session = null;
    save();
    renderTopbar();
    const allDone = totalLessons > 0 && P.completed.slice(0, totalLessons).every(Boolean);
    if (allDone && !wasDone) {
      showFinale(earned, correct);
    } else {
      showComplete(lessonIndex, earned, correct, allDone);
    }
  }

  function showComplete(lessonIndex, earned, correct, allDone) {
    view = 'complete';
    app.innerHTML = `
      <section class="result" aria-labelledby="result-title">
        <div class="result__confetti" aria-hidden="true">${confettiHtml(18)}</div>
        <div class="result__card">
          ${mascot('cheer', 'mascot--md')}
          <p class="eyebrow">Ders ${lessonIndex + 1} bitti</p>
          <h1 id="result-title" tabindex="-1">Ders tamamlandı!</h1>
          <p class="result__lead">${allDone ? 'Tüm dersler tamam. Yoldan tekrar oynayabilirsin.' : 'Harika iş! Sıradaki ders yolda açıldı.'}</p>
          <div class="result__stats">
            <div><strong>+${earned}</strong><span>XP kazanıldı</span></div>
            <div><strong>${correct} / ${LESSON_SIZE}</strong><span>ilk denemede doğru</span></div>
          </div>
          <div class="result__actions">
            <button type="button" class="btn btn--primary btn3d btn--wide" id="result-continue">Devam</button>
          </div>
        </div>
      </section>
    `;
    const btn = $('#result-continue');
    if (btn) btn.addEventListener('click', goPath);
    const title = $('#result-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function showFinale(earned, correct) {
    view = 'complete';
    app.innerHTML = `
      <section class="result result--finale" aria-labelledby="result-title">
        <div class="result__confetti" aria-hidden="true">${confettiHtml(30)}</div>
        <div class="result__card">
          ${mascot('cheer', 'mascot--md')}
          <p class="eyebrow">10 ders · 100 cümle</p>
          <h1 id="result-title" tabindex="-1">Tüm dersleri bitirdin!</h1>
          <p class="result__lead">100 cümlenin hepsini düzelttin. Bu dersin: +${earned} XP, ${correct} / ${LESSON_SIZE} ilk denemede doğru.</p>
          <div class="result__stats result__stats--three">
            <div><strong>${P.xp}</strong><span>toplam XP</span></div>
            <div><strong>${totalLessons} / ${totalLessons}</strong><span>ders</span></div>
            <div><strong>${P.streak}</strong><span>günlük seri</span></div>
          </div>
          <div class="result__actions">
            <button type="button" class="btn btn--primary btn3d btn--wide" id="finale-restart">Baştan başla</button>
            <button type="button" class="btn btn--ghost btn3d btn--small btn--wide" id="finale-back">Yola dön</button>
          </div>
        </div>
      </section>
    `;
    const restart = $('#finale-restart');
    if (restart) restart.addEventListener('click', resetAll);
    const back = $('#finale-back');
    if (back) back.addEventListener('click', goPath);
    const title = $('#result-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function showFailed(lessonIndex) {
    view = 'fail';
    activeLesson = lessonIndex;
    P.session = null;
    save();
    renderTopbar();
    app.innerHTML = `
      <section class="result" aria-labelledby="result-title">
        <div class="result__card">
          ${mascot('sad', 'mascot--md')}
          <p class="eyebrow">Ders ${lessonIndex + 1}</p>
          <h1 id="result-title" tabindex="-1">Canların bitti!</h1>
          <p class="result__lead">Bu derste canların tükendi. Canlarını yenile ve dersi baştan dene.</p>
          <div class="result__actions">
            <button type="button" class="btn btn--primary btn3d btn--wide" id="refill-retry">Canları yenile ve tekrar dene</button>
            <button type="button" class="btn btn--ghost btn3d btn--small btn--wide" id="plain-retry" ${P.hearts <= 0 ? 'disabled' : ''}>Tekrar dene (${P.hearts} can)</button>
            <button type="button" class="link-btn" id="fail-back">Yola dön</button>
          </div>
        </div>
      </section>
    `;
    const refill = $('#refill-retry');
    if (refill) {
      refill.addEventListener('click', () => {
        P.hearts = MAX_HEARTS;
        save();
        renderTopbar('hearts');
        startLesson(lessonIndex);
      });
    }
    const plain = $('#plain-retry');
    if (plain) plain.addEventListener('click', () => startLesson(lessonIndex));
    const back = $('#fail-back');
    if (back) back.addEventListener('click', goPath);
    const title = $('#result-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* ---------- Start ---------- */

  if (!pool.length || !totalLessons) {
    app.innerHTML = '<p class="noscript">Cümle havuzu yüklenemedi. Sayfayı yenile.</p>';
    return;
  }

  const brandHome = $('#brand-home');
  if (brandHome) brandHome.addEventListener('click', goPath);

  renderTopbar();
  if (P.session) {
    if (P.session.milestone) {
      const mini = makeMini(P.session);
      P.session.milestone = null;
      if (mini) P.session.mini = mini;
      save();
    }
    activeLesson = P.session.lesson;
    showLesson();
  } else {
    renderPath();
  }
})();
