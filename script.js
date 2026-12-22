/* Her Şey Bir Şeyle Başlar · Türkçe cümle düzeltme oyunu
   Ders yolu, karışık etkinlik türleri, kayıt/giriş ve ortak lig. */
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
  const TYPES = ['yaz', 'diz', 'dogru-mu', 'hata-sec', 'bosluk', 'secenek'];
  const TYPE_TITLES = {
    yaz: 'Doğrusunu yaz',
    diz: 'Kelimeleri diz',
    'dogru-mu': 'Doğru mu?',
    'hata-sec': 'Hatayı bul ve düzelt',
    bosluk: 'Boşluğu doldur',
    secenek: 'Doğru cümleyi seç',
  };
  const COIN_NEW = 15;
  const COIN_REPEAT = 10;
  const MAX_SHIELDS = 5;
  const SHOP_ITEMS = [
    { id: 'hearts', title: 'Can Doldurma', desc: '5 canını anında doldurur.', price: 40 },
    { id: 'shield', title: 'Seri Kalkanı', desc: 'Bir gün kaçırırsan serin bozulmaz (en fazla 5).', price: 80 },
    { id: 'double', title: 'Çift XP', desc: 'Bir sonraki dersin XP kazanımı iki katına çıkar.', price: 70 },
    { id: 'hat', title: 'Maskot Şapkası', desc: 'Maskota kalıcı şapka. Sadece görünüm.', price: 100 },
  ];
  const STORE_KEY = 'hsbs-duolingo-v1';
  const AUTH_KEY = 'hsbs-auth-v1';
  const PROD_ORIGIN = 'https://her-sey-bir-seyle-baslar-57htd7.freebuff.site';
  const API_BASE = /\.github\.io$/i.test(location.hostname) ? PROD_ORIGIN : '';
  const TRAIL_PUNCT = /[.,!?;:…"]+$/u;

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
      .replace(/[’‘`´]/g, "'")
      .toLocaleLowerCase('tr')
      .replace(/[.,!?;:…"“”()[\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function wordsOf(sentence) {
    return String(sentence).trim().split(/\s+/);
  }

  const chunkCache = new Map();
  function diffChunks(item) {
    if (chunkCache.has(item.id)) return chunkCache.get(item.id);
    const w = wordsOf(item.wrong);
    const c = wordsOf(item.correct);
    const n = w.length;
    const m = c.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = normalizeAnswer(w[i]) === normalizeAnswer(c[j])
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const ops = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (normalizeAnswer(w[i]) === normalizeAnswer(c[j])) {
        ops.push(['=', i, j]);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push(['-', i, j]);
        i += 1;
      } else {
        ops.push(['+', i, j]);
        j += 1;
      }
    }
    while (i < n) {
      ops.push(['-', i, j]);
      i += 1;
    }
    while (j < m) {
      ops.push(['+', i, j]);
      j += 1;
    }
    const raw = [];
    let cur = null;
    for (const [t, wi, cj] of ops) {
      if (t === '=') {
        cur = null;
        continue;
      }
      if (!cur) {
        cur = { wi0: wi, wi1: wi, cj0: cj, cj1: cj };
        raw.push(cur);
      }
      if (t === '-') cur.wi1 = wi + 1;
      else cur.cj1 = cj + 1;
    }
    const chunks = raw.map((ch) => ({
      wi0: ch.wi0,
      wi1: ch.wi1,
      cj0: ch.cj0,
      cj1: ch.cj1,
      wTokens: w.slice(ch.wi0, ch.wi1),
      cTokens: c.slice(ch.cj0, ch.cj1),
      wText: w.slice(ch.wi0, ch.wi1).join(' '),
      cText: c.slice(ch.cj0, ch.cj1).join(' '),
    }));
    chunkCache.set(item.id, chunks);
    return chunks;
  }

  function hasSingleChunk(item) {
    return diffChunks(item).length === 1;
  }

  function eligibleTypes(item) {
    return hasSingleChunk(item) ? TYPES : TYPES.filter((t) => t !== 'hata-sec' && t !== 'bosluk');
  }

  function splitTokens(sentence) {
    const out = [];
    for (const word of wordsOf(sentence)) {
      const match = word.match(/^(.*?)([.,!?;:…"]+)$/u);
      if (match && match[1]) {
        out.push({ text: match[1], punct: false });
        out.push({ text: match[2], punct: true });
      } else {
        out.push({ text: word, punct: false });
      }
    }
    return out;
  }

  function sentenceVariants(item) {
    const cw = wordsOf(item.correct);
    const out = [];
    const add = (words) => {
      const text = words.join(' ');
      if (text && text !== item.correct && text !== item.wrong && !out.includes(text)) out.push(text);
    };
    if (cw.length >= 2) {
      const a = cw.slice();
      [a[0], a[1]] = [a[1], a[0]];
      add(a);
    }
    if (cw.length >= 2) {
      const a = cw.slice();
      a[0] = a[0] + a[1];
      a.splice(1, 1);
      add(a);
    }
    if (cw.length >= 3) {
      const a = cw.slice();
      const last = a.pop();
      a.unshift(last);
      add(a);
    }
    if (cw.length >= 3) {
      const a = cw.slice();
      a[a.length - 2] = a[a.length - 2] + a[a.length - 1];
      a.pop();
      add(a);
    }
    if (cw.length >= 2 && out.length < 3) {
      const a = cw.slice();
      a.pop();
      add(a);
    }
    if (out.length < 3 && cw.length >= 2) {
      const a = cw.slice();
      [a[a.length - 1], a[a.length - 2]] = [a[a.length - 2], a[a.length - 1]];
      add(a);
    }
    if (out.length < 3) {
      const a = cw.slice();
      a[0] = a[0].toLocaleLowerCase('tr');
      add(a);
    }
    return out.slice(0, 3);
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
    const hat = P.hat
      ? '<g><rect x="23" y="1" width="34" height="15" rx="3" fill="#E8B56A"/><rect x="23" y="9" width="34" height="4" fill="#8FCBA6"/><rect x="17" y="15" width="46" height="5" rx="2.5" fill="#E8B56A"/></g>'
      : '';
    return `
      <svg class="mascot ${extraClass}" viewBox="0 0 80 84" aria-hidden="true" focusable="false">
        ${arms}
        ${hat}
        <path d="M40 5C57 14 68 29 68 46c0 17-12 31-28 31S12 63 12 46C12 29 23 14 40 5Z" fill="#8FCBA6"/>
        <path d="M40 10c6 12 9 24 9 36 0 11-3 21-9 28" fill="none" stroke="#5FA879" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="30" cy="44" r="8.5" fill="#F2EFE6"/>
        <circle cx="50" cy="44" r="8.5" fill="#F2EFE6"/>
        <circle cx="31" cy="45" r="4.2" fill="#0B2A20"/>
        <circle cx="49" cy="45" r="4.2" fill="#0B2A20"/>
        <circle cx="32.5" cy="43.2" r="1.4" fill="#F2EFE6"/>
        <circle cx="50.5" cy="43.2" r="1.4" fill="#F2EFE6"/>
        <circle cx="21" cy="54" r="3.4" fill="#E8B56A" opacity="0.5"/>
        <circle cx="59" cy="54" r="3.4" fill="#E8B56A" opacity="0.5"/>
        ${brows}
        ${mouth}
      </svg>
    `;
  }

  function lockSvg() {
    return '<svg class="node__lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  }

  function freeze(root) {
    if (!root) return;
    root.querySelectorAll('button, input').forEach((el) => {
      el.disabled = true;
    });
  }

  /* ---------- Progress store ---------- */

  function defaultProgress() {
    return {
      v: 1,
      completed: Array(LESSON_COUNT).fill(false),
      xp: 0,
      coins: 0,
      hearts: MAX_HEARTS,
      streak: 0,
      shields: 0,
      doubleXp: false,
      hat: false,
      lastDay: null,
      session: null,
    };
  }

  function pickShow() {
    return Math.random() < 0.35 ? 'correct' : 'wrong';
  }

  function sanitizeEntry(raw, retryDefault) {
    if (!raw || !byId.has(Number(raw.id))) return null;
    const item = byId.get(Number(raw.id));
    let type = TYPES.includes(raw.type) ? raw.type : 'yaz';
    if (!eligibleTypes(item).includes(type)) type = 'yaz';
    return {
      id: item.id,
      retry: raw.retry === undefined ? retryDefault : Boolean(raw.retry),
      type,
      show: raw.show === 'correct' ? 'correct' : 'wrong',
    };
  }

  function sanitizeSession(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const lesson = Number(raw.lesson);
    if (!Number.isInteger(lesson) || lesson < 0 || lesson >= totalLessons) return null;
    if (!Array.isArray(raw.queue) || !raw.queue.length) return null;
    const queue = [];
    for (const entry of raw.queue) {
      const clean = sanitizeEntry(entry, false);
      if (!clean) return null;
      queue.push(clean);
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
      const progress = defaultProgress();
      progress.completed = Array.from({ length: LESSON_COUNT }, (_, i) => Boolean(Array.isArray(raw.completed) && raw.completed[i]));
      progress.xp = Number.isFinite(Number(raw.xp)) ? Math.max(0, Math.floor(Number(raw.xp))) : 0;
      progress.hearts = Number.isFinite(Number(raw.hearts)) ? Math.max(0, Math.min(MAX_HEARTS, Math.floor(Number(raw.hearts)))) : MAX_HEARTS;
      progress.streak = Number.isFinite(Number(raw.streak)) ? Math.max(0, Math.floor(Number(raw.streak))) : 0;
      progress.coins = Number.isFinite(Number(raw.coins)) ? Math.max(0, Math.floor(Number(raw.coins))) : 0;
      progress.shields = Number.isFinite(Number(raw.shields)) ? Math.max(0, Math.min(MAX_SHIELDS, Math.floor(Number(raw.shields)))) : 0;
      progress.doubleXp = Boolean(raw.doubleXp);
      progress.hat = Boolean(raw.hat);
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

  /* ---------- Auth & API ---------- */

  let auth = loadAuth();
  let authUser = null;
  let xpTimer = null;

  function loadAuth() {
    try {
      const raw = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
      if (raw && typeof raw.token === 'string' && typeof raw.username === 'string') {
        return { token: raw.token, username: raw.username };
      }
    } catch (error) {
      /* yoksay */
    }
    return null;
  }

  function saveAuth() {
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    } catch (error) {
      /* yoksay */
    }
  }

  function clearAuth() {
    auth = null;
    authUser = null;
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch (error) {
      /* yoksay */
    }
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth && auth.token) headers.Authorization = `Bearer ${auth.token}`;
    let res;
    try {
      res = await fetch(`${API_BASE}/api${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    } catch (error) {
      return { ok: false, status: 0, data: {}, error: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.' };
    }
    let data = {};
    try {
      data = await res.json();
    } catch (error) {
      data = {};
    }
    return { ok: res.ok, status: res.status, data: data || {}, error: (data && data.error) || '' };
  }

  function scheduleXpSync() {
    if (!auth) return;
    clearTimeout(xpTimer);
    xpTimer = window.setTimeout(() => { syncXp(); }, 500);
  }

  async function syncXp() {
    if (!auth) return null;
    if (xpTimer) {
      clearTimeout(xpTimer);
      xpTimer = null;
    }
    const r = await api('/xp', { method: 'POST', body: { xp: P.xp } });
    if (r.ok && r.data && Number.isFinite(Number(r.data.xp))) {
      const serverXp = Number(r.data.xp);
      if (serverXp > P.xp) {
        P.xp = serverXp;
        save();
        renderTopbar();
      }
    }
    return r;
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
    const coinsEl = $('#stat-coins');
    if (coinsEl) {
      coinsEl.innerHTML = `<svg class="stat__coin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>${P.coins}`;
      coinsEl.setAttribute('aria-label', `Altın: ${P.coins}`);
      if (pulse === 'coins') pulseEl(coinsEl);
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

  /* ---------- Auth screen ---------- */

  let view = 'auth';

  function renderAuth(mode = 'login') {
    view = 'auth';
    authUser = null;
    renderTopbar();
    const isLogin = mode !== 'register';
    app.innerHTML = `
      <section class="auth" aria-labelledby="auth-title">
        <div class="auth__card">
          ${mascot('happy', 'mascot--md')}
          <p class="eyebrow">Türkçe pratik oyunu</p>
          <h1 id="auth-title" tabindex="-1">Her Şey Bir Şeyle Başlar</h1>
          <p class="auth__lead">Kayıt ol, 100 cümlelik yolu tamamla ve ligde XP topla. Kayıt ortaktır; ligde gerçek oyuncular sıralanır.</p>
          <div class="auth__tabs" role="tablist" aria-label="Giriş veya kayıt">
            <button type="button" role="tab" class="auth__tab ${isLogin ? 'is-active' : ''}" data-mode="login" aria-selected="${isLogin}">Giriş yap</button>
            <button type="button" role="tab" class="auth__tab ${!isLogin ? 'is-active' : ''}" data-mode="register" aria-selected="${!isLogin}">Kayıt ol</button>
          </div>
          <form class="auth__form" id="auth-form" novalidate>
            <label class="field__label" for="auth-username">Kullanıcı adı</label>
            <input class="answer__input" id="auth-username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="Örn: ayse_yazar">
            <label class="field__label" for="auth-password">Şifre</label>
            <input class="answer__input" id="auth-password" name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" maxlength="72" placeholder="En az 4 karakter">
            <p class="answer__msg" id="auth-msg" role="status" aria-live="polite"></p>
            <button type="submit" class="btn btn--primary btn3d btn--wide" id="auth-submit">${isLogin ? 'Giriş yap' : 'Kayıt ol'}</button>
          </form>
          <p class="auth__note">Kullanıcı adı 3-20 karakter olmalı (harf, rakam, alt çizgi). Şifre en az 4 karakterdir.</p>
          <button type="button" class="btn btn--ghost btn3d btn--wide" id="auth-guest">Misafir olarak oyna</button>
          <p class="auth__note">Misafir olarak oynarsan ilerlemen bu cihazda saklanır. Kayıt olursan XP'n ortak ligde de görünür.</p>
        </div>
      </section>
    `;

    app.querySelectorAll('.auth__tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        if (view !== 'auth') return;
        renderAuth(tab.dataset.mode);
        const input = $('#auth-username');
        if (input) input.focus({ preventScroll: true });
      });
    });

    const form = $('#auth-form');
    const msg = $('#auth-msg');
    const submit = $('#auth-submit');
    if (form) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submit && submit.disabled) return;
        const username = ($('#auth-username') || {}).value ? $('#auth-username').value.trim() : '';
        const password = ($('#auth-password') || {}).value ? $('#auth-password').value : '';
        if (!username) {
          if (msg) msg.textContent = 'Kullanıcı adını yaz.';
          return;
        }
        if (password.length < 4) {
          if (msg) msg.textContent = 'Şifre en az 4 karakter olmalı.';
          return;
        }
        if (msg) msg.textContent = '';
        if (submit) {
          submit.disabled = true;
          submit.textContent = 'Lütfen bekle...';
        }
        const endpoint = isLogin ? '/login' : '/register';
        const r = await api(endpoint, { method: 'POST', body: { username, password } });
        if (!r.ok || !r.data || !r.data.token || !r.data.user) {
          if (msg) msg.textContent = r.error || 'İşlem tamamlanamadı. Tekrar dene.';
          if (submit) {
            submit.disabled = false;
            submit.textContent = isLogin ? 'Giriş yap' : 'Kayıt ol';
          }
          return;
        }
        auth = { token: r.data.token, username: r.data.user.username };
        saveAuth();
        authUser = r.data.user;
        if (Number(r.data.user.xp) > P.xp) {
          P.xp = Number(r.data.user.xp);
          save();
        }
        renderTopbar();
        await syncXp();
        renderPath();
      });
    }

    const guestBtn = $('#auth-guest');
    if (guestBtn) guestBtn.addEventListener('click', () => renderPath());
    updateTabs();

    const title = $('#auth-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  async function doLogout() {
    if (auth) {
      await api('/logout', { method: 'POST', body: {} });
    }
    clearAuth();
    renderAuth('login');
  }

  /* ---------- League ---------- */

  function leagueRowHtml(player) {
    const me = Boolean(auth && authUser && player.username === authUser.username);
    const name = esc(player.username);
    return `<li class="league-row${me ? ' is-me' : ''}">
      <span class="league-rank">#${player.rank}</span>
      <span class="league-name">${name}${me ? ' (sen)' : ''}</span>
      <span class="league-xp">${player.xp} XP</span>
    </li>`;
  }

  async function loadLeagueFull() {
    const box = $('#league-full');
    if (!box) return;
    const [r, me] = await Promise.all([
      api('/leaderboard'),
      auth ? api('/me') : Promise.resolve(null),
    ]);
    if (!$('#league-full')) return;
    const note = $('#league-note');
    if (!r.ok) {
      box.innerHTML = '';
      if (note) {
        note.hidden = false;
        note.textContent = 'Sunucu bağlanmadı, kayıt şu an kapalı. Biraz sonra tekrar dene.';
      }
      return;
    }
    if (note) note.hidden = true;
    const players = Array.isArray(r.data.players) ? r.data.players : [];
    const totalEl = $('#league-total');
    if (totalEl) totalEl.textContent = `${Number(r.data.total) || players.length} oyuncu`;
    if (!players.length) {
      box.innerHTML = '<p class="league-empty">Henüz kayıtlı oyuncu yok. İlk sen ol!</p>';
      return;
    }
    let own = null;
    if (auth && authUser) {
      const index = players.findIndex((p) => p.username === authUser.username);
      if (index === -1 && me && me.ok && me.data && me.data.user) {
        own = { rank: me.data.user.rank, username: me.data.user.username, xp: me.data.user.xp };
      }
    }
    box.innerHTML = `<ol class="league-list">${players.map(leagueRowHtml).join('')}</ol>${own ? `<ol class="league-list">${leagueRowHtml(own)}</ol>` : ''}`;
  }

  function renderLeague() {
    view = 'league';
    renderTopbar();
    app.innerHTML = `
      <section class="path" aria-labelledby="league-title">
        <div class="path__intro">
          <p class="eyebrow">Lig</p>
          <h1 id="league-title" tabindex="-1">Lig</h1>
          <p class="path__lead">Kayıtlı oyuncular toplam XP'ye göre sıralanır. Yalnızca gerçek kayıtlı hesaplar listelenir.</p>
        </div>
        ${authUser ? '' : `
          <div class="league-actions">
            <p class="league-note">Ligde yer almak için giriş yap veya kayıt ol. Kayıt olmadan da misafir olarak oynayabilirsin.</p>
            <button type="button" class="btn btn--primary btn3d btn--wide" id="league-login">Giriş yap / Kayıt ol</button>
          </div>
        `}
        <div class="league-card">
          <div class="league-card__head"><h2>Oyuncular</h2><span id="league-total"></span></div>
          <p class="league-note" id="league-note" hidden></p>
          <div id="league-full"><p class="league-msg">Yükleniyor...</p></div>
        </div>
        <div class="path__footer">
          <button type="button" class="btn btn--ghost btn3d btn--small" id="league-refresh">Yenile</button>
        </div>
      </section>
    `;
    const refresh = $('#league-refresh');
    if (refresh) refresh.addEventListener('click', () => {
      const box = $('#league-full');
      if (box) box.innerHTML = '<p class="league-msg">Yükleniyor...</p>';
      loadLeagueFull();
    });
    const loginBtn = $('#league-login');
    if (loginBtn) loginBtn.addEventListener('click', () => renderAuth('login'));
    const title = $('#league-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    updateTabs();
    (async () => {
      if (auth) await syncXp();
      await loadLeagueFull();
    })();
  }

  /* ---------- Shop ---------- */

  const SHOP_ICONS = {
    hearts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.5 12 20 12 20z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>',
    double: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3L5 13h5l-1 8 8-11h-5z"/></svg>',
    hat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V5h10v11"/><path d="M4 16h16v2.5H4z"/><path d="M7 10h10"/></svg>',
  };

  function shopState(item) {
    if (item.id === 'hearts') {
      if (P.hearts >= MAX_HEARTS) return { label: 'Canlar dolu', disabled: true };
      if (P.coins < item.price) return { label: `${item.price} altın`, disabled: true };
      return { label: `${item.price} altın`, disabled: false };
    }
    if (item.id === 'shield') {
      if (P.shields >= MAX_SHIELDS) return { label: 'En fazla 5', disabled: true };
      if (P.coins < item.price) return { label: `${item.price} altın`, disabled: true };
      return { label: `${item.price} altın`, disabled: false };
    }
    if (item.id === 'double') {
      if (P.doubleXp) return { label: 'Aktif', disabled: true };
      if (P.coins < item.price) return { label: `${item.price} altın`, disabled: true };
      return { label: `${item.price} altın`, disabled: false };
    }
    if (P.hat) return { label: 'Alındı', disabled: true };
    if (P.coins < item.price) return { label: `${item.price} altın`, disabled: true };
    return { label: `${item.price} altın`, disabled: false };
  }

  function buyItem(id) {
    const item = SHOP_ITEMS.find((x) => x.id === id);
    if (!item) return;
    const state = shopState(item);
    if (state.disabled) return;
    P.coins -= item.price;
    if (id === 'hearts') {
      P.hearts = MAX_HEARTS;
      save();
      renderTopbar('hearts');
      renderShop('Canların dolduruldu!');
      return;
    }
    if (id === 'shield') P.shields += 1;
    if (id === 'double') P.doubleXp = true;
    if (id === 'hat') P.hat = true;
    save();
    renderShop(`${item.title} alındı!`);
  }

  function renderShop(message = '') {
    view = 'shop';
    renderTopbar();
    const rows = SHOP_ITEMS.map((item) => {
      const state = shopState(item);
      const owned = item.id === 'hat' && P.hat ? '<span class="shop-item__owned">Kalıcı olarak açık</span>'
        : item.id === 'double' && P.doubleXp ? '<span class="shop-item__owned">Bir sonraki ders için açık</span>'
          : item.id === 'shield' && P.shields > 0 ? `<span class="shop-item__owned">Elinde: ${P.shields} kalkan</span>` : '';
      return `
        <div class="shop-item">
          <span class="shop-item__icon" aria-hidden="true">${SHOP_ICONS[item.id] || ''}</span>
          <span class="shop-item__info">
            <span class="shop-item__title">${esc(item.title)}</span>
            <span class="shop-item__desc">${esc(item.desc)}</span>
            ${owned}
          </span>
          <button type="button" class="shop-item__buy" data-buy="${item.id}" ${state.disabled ? 'disabled' : ''}>${esc(state.label)}</button>
        </div>
      `;
    }).join('');
    app.innerHTML = `
      <section class="path" aria-labelledby="shop-title">
        <div class="path__intro">
          <p class="eyebrow">Mağaza</p>
          <h1 id="shop-title" tabindex="-1">Mağaza</h1>
          <p class="path__lead">Altınla can, seri kalkanı, çift XP ve maskot şapkası al. Ders bitirince altın kazanırsın.</p>
          <p class="shop-coin-row"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>${P.coins} altın</p>
        </div>
        <div class="shop-list">${rows}</div>
        <p class="shop-msg" id="shop-msg" role="status" aria-live="polite">${esc(message)}</p>
      </section>
    `;
    app.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => buyItem(btn.dataset.buy));
    });
    const title = $('#shop-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    updateTabs();
  }

  function updateTabs() {
    const bar = $('#tabbar');
    if (!bar) return;
    const show = view === 'path' || view === 'shop' || view === 'league';
    bar.hidden = !show;
    bar.querySelectorAll('.tabbar__btn').forEach((btn) => {
      const active = (btn.dataset.tab === 'learn' && view === 'path')
        || (btn.dataset.tab === 'shop' && view === 'shop')
        || (btn.dataset.tab === 'league' && view === 'league');
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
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
          <p class="eyebrow">Türkçe · Cümleyi düzelt</p>
          <h1 id="path-title" tabindex="-1">Her Şey <span>Bir Şeyle</span> Başlar</h1>
          <div class="account">
            ${authUser
              ? `<span class="account__who">Oyuncu: <strong>${esc(authUser.username)}</strong></span>
                 <span class="account__actions"><button type="button" class="btn btn--ghost btn3d btn--small" id="logout-btn">Çıkış</button></span>`
              : `<span class="account__who">Misafir oyuncu</span>
                 <span class="account__actions"><button type="button" class="btn btn--ghost btn3d btn--small" id="login-btn">Giriş yap / Kayıt ol</button></span>`}
          </div>
          <p class="path__lead">100 cümle, 10 ders. Her derste 10 cümle ve 2 ara oyun. Yaz, diz, seç ve düzelt; XP ve altın kazan.</p>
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
    const logoutBtn = $('#logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', doLogout);
    const loginBtn = $('#login-btn');
    if (loginBtn) loginBtn.addEventListener('click', () => renderAuth('login'));
    const title = $('#path-title');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    updateTabs();
  }

  /* ---------- Lesson session ---------- */

  let activeLesson = 0;
  let feedbackState = null;

  function newSession(lessonIndex) {
    const items = shuffle(lessons[lessonIndex]);
    const deck = [];
    while (deck.length < items.length) deck.push(...shuffle(TYPES));
    const usage = {};
    const queue = items.map((item, idx) => {
      const eligible = eligibleTypes(item);
      let type = deck[idx];
      if (!eligible.includes(type)) {
        type = eligible.slice().sort((a, b) => (usage[a] || 0) - (usage[b] || 0))[0];
      }
      usage[type] = (usage[type] || 0) + 1;
      return { id: item.id, retry: false, type, show: pickShow() };
    });
    return {
      lesson: lessonIndex,
      queue,
      pos: 0,
      firstPassDone: 0,
      firstPassCorrect: 0,
      xpEarned: 0,
      milestone: null,
      mini: null,
    };
  }

  function makeRetryEntry(item, prevType) {
    const eligible = eligibleTypes(item);
    const pool = eligible.filter((t) => t !== prevType);
    const type = shuffle(pool.length ? pool : eligible)[0];
    return { id: item.id, retry: true, type, show: pickShow() };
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
    save();
    renderPath();
  }

  function resetAll() {
    const keepXp = P.xp;
    P = defaultProgress();
    // Ligdeki toplam XP korunur; ders ilerlemesi, altın ve eşyalar sıfırlanır.
    P.xp = keepXp;
    save();
    renderTopbar();
    renderPath();
  }

  function showLesson() {
    view = 'lesson';
    updateTabs();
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

  /* ---------- Questions ---------- */

  function qHeader(session, entry, title) {
    return `<p class="qcard__label"><span>Ders ${session.lesson + 1} · ${esc(title)}</span><span class="xp-chip">+${XP_SENTENCE} XP</span></p>${entry.retry ? '<p class="qcard__retry">Tekrar sorulan cümle</p>' : ''}`;
  }

  function renderQuestion() {
    const session = P.session;
    const stage = $('#stage');
    const entry = session ? session.queue[session.pos] : null;
    const item = entry ? byId.get(entry.id) : null;
    if (!item || !stage) {
      renderPath();
      return;
    }
    updateLessonBar();
    const q = { item, entry, session, stage };
    switch (entry.type) {
      case 'diz':
        renderDiz(q);
        break;
      case 'dogru-mu':
        renderDogruMu(q);
        break;
      case 'hata-sec':
        renderHataSec(q);
        break;
      case 'bosluk':
        renderBosluk(q);
        break;
      case 'secenek':
        renderSecenek(q);
        break;
      default:
        renderYaz(q);
    }
  }

  /* 1) Yanlış cümleyi yazma */
  function renderYaz({ item, entry, session, stage }) {
    stage.innerHTML = `
      <div class="qcard">
        ${qHeader(session, entry, TYPE_TITLES.yaz)}
        <p class="qcard__sentence"><span class="sr-only">Yanlış cümle: </span>${esc(item.wrong)}</p>
        <form class="answer" id="answer-form" novalidate>
          <label class="answer__label" for="answer-input">Doğrusunu yaz</label>
          <input class="answer__input" id="answer-input" name="answer" type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" placeholder="Doğru cümleyi yaz...">
          <p class="answer__msg" id="answer-msg" role="status" aria-live="polite"></p>
          <p class="qcard__hint">Büyük/küçük harf, boşluk ve noktalama farkı önemli değil; kesme işaretine dikkat et.</p>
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
        if (input) input.disabled = true;
        answerQuestion(item, ok, false);
      });
    }
    if (revealBtn) revealBtn.addEventListener('click', () => answerQuestion(item, false, true));
    if (input) input.focus({ preventScroll: true });
  }

  /* 2) Kelime dizme */
  function renderDiz({ item, entry, session, stage }) {
    const tokens = splitTokens(item.correct).map((t, i) => ({ ...t, i }));
    const order = shuffle(tokens.map((t) => t.i));
    const picked = [];
    stage.innerHTML = `
      <div class="qcard">
        ${qHeader(session, entry, TYPE_TITLES.diz)}
        <p class="qcard__sentence qcard__sentence--prompt">Doğru cümleyi kur: kelimelere sırayla dokun.</p>
        <p class="qcard__wrong"><small>Yanlış cümle</small>${esc(item.wrong)}</p>
        <div class="answer-line" id="answer-line" aria-label="Kurduğun cümle"></div>
        <div class="bank" id="bank" role="group" aria-label="Kelime bankası"></div>
        <p class="qcard__hint">Kurduğun kelimeye dokunarak geri alabilirsin. Noktalama ve büyük/küçük harf farkı önemli değil.</p>
        <div class="answer__actions">
          <button type="button" class="btn btn--primary btn3d btn--wide" id="check-btn" disabled>Kontrol Et</button>
        </div>
      </div>
    `;
    const bank = $('#bank', stage);
    const line = $('#answer-line', stage);
    const check = $('#check-btn', stage);

    function draw() {
      if (!bank || !line || !check) return;
      bank.innerHTML = order.map((i) => {
        const t = tokens[i];
        return `<button type="button" class="word-tile ${t.punct ? 'is-punct' : ''}" data-i="${i}" ${picked.includes(i) ? 'hidden' : ''}>${esc(t.text)}</button>`;
      }).join('');
      line.innerHTML = picked.length
        ? picked.map((i) => {
          const t = tokens[i];
          return `<button type="button" class="word-tile ${t.punct ? 'is-punct' : ''}" data-back="${i}">${esc(t.text)}</button>`;
        }).join('')
        : '<span class="answer-line__empty">Kelimeleri buraya diz</span>';
      check.disabled = picked.length === 0;
      bank.querySelectorAll('[data-i]').forEach((btn) => {
        btn.addEventListener('click', () => {
          picked.push(Number(btn.dataset.i));
          draw();
        });
      });
      line.querySelectorAll('[data-back]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = picked.indexOf(Number(btn.dataset.back));
          if (idx >= 0) {
            picked.splice(idx, 1);
            draw();
          }
        });
      });
    }
    draw();
    if (check) {
      check.addEventListener('click', () => {
        if (feedbackState) return;
        const built = picked.filter((i) => !tokens[i].punct).map((i) => tokens[i].text).join(' ');
        const ok = built.length > 0 && normalizeAnswer(built) === normalizeAnswer(item.correct);
        freeze(stage);
        answerQuestion(item, ok, false);
      });
    }
  }

  /* 3) Bu cümle doğru mu? */
  function renderDogruMu({ item, entry, session, stage }) {
    const showWrong = entry.show !== 'correct';
    const shown = showWrong ? item.wrong : item.correct;
    stage.innerHTML = `
      <div class="qcard">
        ${qHeader(session, entry, TYPE_TITLES['dogru-mu'])}
        <p class="qcard__sentence qcard__sentence--prompt">Bu cümle doğru mu?</p>
        <p class="qcard__sentence">${esc(shown)}</p>
        <div class="choice-grid" id="judge" role="group" aria-label="Cümle doğru mu?">
          <button type="button" class="choice-btn" data-j="dogru">Doğru</button>
          <button type="button" class="choice-btn" data-j="yanlis">Yanlış</button>
        </div>
        <div id="step2"></div>
      </div>
    `;
    const judge = $('#judge', stage);
    const step2 = $('#step2', stage);
    if (!judge || !step2) return;
    judge.querySelectorAll('[data-j]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (feedbackState) return;
        judge.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        const choice = btn.dataset.j;
        const right = showWrong ? 'yanlis' : 'dogru';
        if (choice !== right) {
          answerQuestion(item, false, false);
          return;
        }
        if (!showWrong) {
          answerQuestion(item, true, false);
          return;
        }
        const options = shuffle([{ text: item.correct, ok: true }, ...sentenceVariants(item).map((text) => ({ text, ok: false }))]);
        step2.innerHTML = `
          <div class="answer" style="margin-top:.8rem">
            <p class="answer__label">Cümle yanlış. Şimdi doğrusunu seç:</p>
            <div class="mini__options" id="pick-correct">
              ${options.map((o, i) => `<button type="button" class="mini-option" data-i="${i}">${esc(o.text)}</button>`).join('')}
            </div>
          </div>
        `;
        const pick = $('#pick-correct', step2);
        if (pick) {
          pick.querySelectorAll('.mini-option').forEach((ob) => {
            ob.addEventListener('click', () => {
              if (feedbackState) return;
              const opt = options[Number(ob.dataset.i)];
              pick.querySelectorAll('.mini-option').forEach((other) => {
                const o = options[Number(other.dataset.i)];
                other.disabled = true;
                if (o.ok) other.classList.add('is-correct');
                else if (other === ob) other.classList.add('is-wrong');
                else other.classList.add('is-muted');
              });
              answerQuestion(item, opt.ok, false);
            });
          });
          const first = pick.querySelector('.mini-option');
          if (first) first.focus({ preventScroll: true });
        }
      });
    });
  }

  /* 4) Hatayı dokunarak seç ve doğrusunu yaz */
  function renderHataSec({ item, entry, session, stage }) {
    const chunks = diffChunks(item);
    const chunk = chunks[0];
    if (!chunk) {
      entry.type = 'yaz';
      renderYaz({ item, entry, session, stage });
      return;
    }
    const wrongWords = wordsOf(item.wrong);
    const selected = new Set();
    stage.innerHTML = `
      <div class="qcard">
        ${qHeader(session, entry, TYPE_TITLES['hata-sec'])}
        <p class="qcard__sentence qcard__sentence--prompt">Yanlış cümlede hatayı bul: yanlış yazılan yere dokun, sonra doğrusunu yaz.</p>
        <div class="pick-sentence" id="pick-sentence" role="group" aria-label="Cümledeki kelimeler">
          ${wrongWords.map((word, i) => `<button type="button" class="pick-word" data-w="${i}">${esc(word)}</button>`).join('')}
        </div>
        <form class="answer" id="answer-form" novalidate>
          <label class="answer__label" for="answer-input">Doğrusu ne olmalı?</label>
          <input class="answer__input" id="answer-input" type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" placeholder="Doğru yazılışı yaz...">
          <p class="answer__msg" id="answer-msg" role="status" aria-live="polite"></p>
          <p class="qcard__hint">Birden çok kelime seçebilirsin. Noktalama ve büyük/küçük harf farkı önemli değil; kesme işaretine dikkat et.</p>
          <div class="answer__actions">
            <button type="submit" class="btn btn--primary btn3d btn--wide" id="check-btn">Kontrol Et</button>
          </div>
        </form>
      </div>
    `;
    const chips = Array.from(stage.querySelectorAll('.pick-word'));
    const form = $('#answer-form', stage);
    const input = $('#answer-input', stage);
    const msg = $('#answer-msg', stage);
    const inChunk = (i) => i >= chunk.wi0 && i < chunk.wi1;

    function paint() {
      chips.forEach((chip) => {
        const i = Number(chip.dataset.w);
        chip.classList.toggle('is-picked', selected.has(i));
        chip.setAttribute('aria-pressed', selected.has(i) ? 'true' : 'false');
      });
    }
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        if (feedbackState) return;
        const i = Number(chip.dataset.w);
        if (inChunk(i)) {
          const allPicked = [];
          for (let k = chunk.wi0; k < chunk.wi1; k += 1) allPicked.push(k);
          const isOn = allPicked.every((k) => selected.has(k));
          allPicked.forEach((k) => {
            if (isOn) selected.delete(k);
            else selected.add(k);
          });
        } else if (selected.has(i)) {
          selected.delete(i);
        } else {
          selected.add(i);
        }
        paint();
      });
    });

    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (feedbackState) return;
        if (!selected.size) {
          if (msg) msg.textContent = 'Önce yanlış yazılan yere dokun.';
          return;
        }
        if (!input || !input.value.trim()) {
          if (msg) msg.textContent = 'Doğrusunu yaz.';
          shake(input);
          return;
        }
        const expected = new Set();
        for (let k = chunk.wi0; k < chunk.wi1; k += 1) expected.add(k);
        const sameSet = selected.size === expected.size && Array.from(expected).every((k) => selected.has(k));
        const ok = sameSet && normalizeAnswer(input.value) === normalizeAnswer(chunk.cText);
        freeze(stage);
        answerQuestion(item, ok, false);
      });
    }
    if (input) input.focus({ preventScroll: true });
  }

  /* 5) Boşluk doldurma (seçeneklerden) */
  function renderBosluk({ item, entry, session, stage }) {
    const chunk = diffChunks(item)[0];
    if (!chunk) {
      entry.type = 'yaz';
      renderYaz({ item, entry, session, stage });
      return;
    }
    const cw = wordsOf(item.correct);
    const before = cw.slice(0, chunk.cj0).join(' ');
    const after = cw.slice(chunk.cj1).join(' ');
    const options = shuffle([
      { text: chunk.cText, ok: true },
      { text: chunk.wText, ok: false },
    ]);
    stage.innerHTML = `
      <div class="qcard">
        ${qHeader(session, entry, TYPE_TITLES.bosluk)}
        <p class="qcard__sentence qcard__sentence--prompt">Boşluğa hangisi gelmeli?</p>
        <p class="mini-sentence">${before ? `${esc(before)} ` : ''}<span class="mini-blank" aria-label="boşluk"></span>${after ? ` ${esc(after)}` : ''}</p>
        <div class="mini__options" id="options" role="group" aria-label="Seçenekler">
          ${options.map((o, i) => `<button type="button" class="mini-option" data-i="${i}">${esc(o.text)}</button>`).join('')}
        </div>
      </div>
    `;
    const box = $('#options', stage);
    if (!box) return;
    box.querySelectorAll('.mini-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (feedbackState) return;
        const chosen = options[Number(btn.dataset.i)];
        box.querySelectorAll('.mini-option').forEach((other) => {
          const o = options[Number(other.dataset.i)];
          other.disabled = true;
          if (o.ok) other.classList.add('is-correct');
          else if (other === btn) other.classList.add('is-wrong');
          else other.classList.add('is-muted');
        });
        answerQuestion(item, chosen.ok, false);
      });
    });
    const first = box.querySelector('.mini-option');
    if (first) first.focus({ preventScroll: true });
  }

  /* 6) Doğru cümleyi seç */
  function renderSecenek({ item, entry, session, stage }) {
    const options = shuffle([
      { text: item.correct, ok: true },
      ...sentenceVariants(item).map((text) => ({ text, ok: false })),
    ]);
    stage.innerHTML = `
      <div class="qcard">
        ${qHeader(session, entry, TYPE_TITLES.secenek)}
        <p class="qcard__wrong"><small>Yanlış cümle</small>${esc(item.wrong)}</p>
        <p class="qcard__sentence qcard__sentence--prompt">Bu cümleyi doğru hâline getiren seçeneği seç.</p>
        <div class="mini__options" id="options" role="group" aria-label="Seçenekler">
          ${options.map((o, i) => `<button type="button" class="mini-option" data-i="${i}">${esc(o.text)}</button>`).join('')}
        </div>
      </div>
    `;
    const box = $('#options', stage);
    if (!box) return;
    box.querySelectorAll('.mini-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (feedbackState) return;
        const chosen = options[Number(btn.dataset.i)];
        box.querySelectorAll('.mini-option').forEach((other) => {
          const o = options[Number(other.dataset.i)];
          other.disabled = true;
          if (o.ok) other.classList.add('is-correct');
          else if (other === btn) other.classList.add('is-wrong');
          else other.classList.add('is-muted');
        });
        answerQuestion(item, chosen.ok, false);
      });
    });
    const first = box.querySelector('.mini-option');
    if (first) first.focus({ preventScroll: true });
  }

  /* ---------- Answer handling ---------- */

  function awardXp(base) {
    const amount = P.doubleXp ? base * 2 : base;
    P.xp += amount;
    if (P.session) P.session.xpEarned += amount;
    scheduleXpSync();
    return amount;
  }

  function answerQuestion(item, ok, reveal) {
    const session = P.session;
    if (!session || session.mini || feedbackState) return;
    const entry = session.queue[session.pos];
    if (!entry) return;

    if (ok) {
      awardXp(XP_SENTENCE);
      if (!entry.retry) session.firstPassCorrect += 1;
    } else {
      session.queue.push(makeRetryEntry(item, entry.type));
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
      const eligible = base.filter((item) => hasSingleChunk(item));
      const earlier = answered.filter((item) => hasSingleChunk(item));
      const fromLesson = lessons[session.lesson].filter((item) => hasSingleChunk(item));
      const chosenPool = eligible.length ? eligible : (earlier.length ? earlier : fromLesson);
      if (chosenPool.length) return { type: wanted, itemId: shuffle(chosenPool)[0].id };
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
        awardXp(XP_MINI);
        save();
        renderTopbar('xp');
      }
      const feedback = $('#mini-feedback', stage);
      if (feedback) {
        feedback.className = `mini__feedback is-show ${ok ? 'is-ok' : 'is-no'}`;
        feedback.innerHTML = `<strong>${ok ? `Doğru! +${XP_MINI} XP` : 'Bu sefer olmadı, XP yok.'}</strong><span>${esc(item.rule)}</span><span> Doğrusu: <strong style="display:inline">${esc(item.correct)}</strong></span>`;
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
          ${options.map((opt, i) => `<button type="button" class="mini-option" data-i="${i}">${esc(opt.text)}</button>`).join('')}
        </div>
      `;
      let solved = false;
      const buttons = Array.from(body.querySelectorAll('.mini-option'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (solved) return;
          solved = true;
          const chosen = options[Number(btn.dataset.i)];
          buttons.forEach((other) => {
            const o = options[Number(other.dataset.i)];
            other.disabled = true;
            if (o.ok) other.classList.add('is-correct');
            else if (other === btn) other.classList.add('is-wrong');
            else other.classList.add('is-muted');
          });
          finishMini(chosen.ok);
        });
      });
      return;
    }

    const chunk = hasSingleChunk(item) ? diffChunks(item)[0] : null;
    if (!chunk) {
      session.mini = { type: 'hizli-sec', itemId: item.id };
      save();
      renderMini();
      return;
    }

    if (mini.type === 'hatayi-yakala') {
      const wrongWords = wordsOf(item.wrong);
      body.innerHTML = `
        <p class="qcard__sentence qcard__sentence--prompt">Yanlış yazılan yere dokun.</p>
        <div class="mini-words" role="group" aria-label="Cümledeki kelimeler" style="margin-top: .7rem;">
          ${wrongWords.map((word, index) => `<button type="button" class="mini-word" data-index="${index}">${esc(word)}</button>`).join('')}
        </div>
      `;
      let solved = false;
      const buttons = Array.from(body.querySelectorAll('.mini-word'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (solved) return;
          solved = true;
          const index = Number(btn.dataset.index);
          const ok = index >= chunk.wi0 && index < chunk.wi1;
          buttons.forEach((other) => {
            const oi = Number(other.dataset.index);
            other.disabled = true;
            if (oi >= chunk.wi0 && oi < chunk.wi1) {
              other.classList.add('is-hit');
            } else if (other === btn) {
              other.classList.add('is-wrong');
            } else {
              other.classList.add('is-muted');
            }
          });
          finishMini(ok);
        });
      });
      return;
    }

    /* bosluk-doldur */
    const cw = wordsOf(item.correct);
    const before = cw.slice(0, chunk.cj0).join(' ');
    const after = cw.slice(chunk.cj1).join(' ');
    const target = chunk.cText.replace(TRAIL_PUNCT, '');
    body.innerHTML = `
      <p class="qcard__sentence qcard__sentence--prompt">Boşluğa doğru kelimeyi yaz.</p>
      <p class="mini-sentence" style="margin-top: .7rem;">${before ? `${esc(before)} ` : ''}<span class="mini-blank" aria-label="boşluk"></span>${after ? ` ${esc(after)}` : ''}</p>
      <p class="qcard__hint">Yanlış hâli: <span style="color: var(--amber); font-weight: 700;">${esc(item.wrong)}</span></p>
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
        const ok = normalizeAnswer(input.value) === normalizeAnswer(target) || normalizeAnswer(input.value) === normalizeAnswer(chunk.cText);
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
    if (P.lastDay === dayStr(yesterday)) {
      P.streak += 1;
    } else if (P.lastDay && P.shields > 0) {
      P.shields -= 1;
    } else {
      P.streak = 1;
    }
    P.lastDay = today;
  }

  function confettiHtml(count) {
    const colors = ['#8FCBA6', '#58CC02', '#F2EFE6', '#FFD86B', '#E8B56A', '#B9D3C4'];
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
    const coinsEarned = wasDone ? COIN_REPEAT : COIN_NEW;
    const hadDouble = P.doubleXp;
    P.completed[lessonIndex] = true;
    P.coins += coinsEarned;
    P.doubleXp = false;
    updateStreak();
    P.session = null;
    save();
    scheduleXpSync();
    renderTopbar('coins');
    const allDone = totalLessons > 0 && P.completed.slice(0, totalLessons).every(Boolean);
    if (allDone && !wasDone) {
      showFinale(earned, correct, coinsEarned, hadDouble);
    } else {
      showComplete(lessonIndex, earned, correct, allDone, coinsEarned, hadDouble);
    }
  }

  function showComplete(lessonIndex, earned, correct, allDone, coinsEarned, hadDouble) {
    view = 'complete';
    updateTabs();
    const pct = Math.round((correct / LESSON_SIZE) * 100);
    app.innerHTML = `
      <section class="result" aria-labelledby="result-title">
        <div class="result__confetti" aria-hidden="true">${confettiHtml(22)}</div>
        <div class="result__card">
          ${mascot('cheer', 'mascot--md')}
          <p class="eyebrow">Ders ${lessonIndex + 1} bitti</p>
          <h1 id="result-title" tabindex="-1">Ders tamamlandı!</h1>
          <p class="result__lead">${allDone ? 'Tüm dersler tamam. Yoldan tekrar oynayabilirsin.' : 'Harika iş! Sıradaki ders yolda açıldı.'}</p>
          <div class="result__xpbox"><span>+${earned} XP</span>${hadDouble ? '<small>Çift XP</small>' : ''}</div>
          <div class="result__stats">
            <div class="${pct >= 70 ? 'is-ok' : 'is-wrong'}"><strong>%${pct}</strong><span>doğruluk</span></div>
            <div class="is-xp"><strong>+${coinsEarned}</strong><span>altın</span></div>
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

  function showFinale(earned, correct, coinsEarned, hadDouble) {
    view = 'complete';
    updateTabs();
    const pct = Math.round((correct / LESSON_SIZE) * 100);
    app.innerHTML = `
      <section class="result result--finale" aria-labelledby="result-title">
        <div class="result__confetti" aria-hidden="true">${confettiHtml(30)}</div>
        <div class="result__card">
          ${mascot('cheer', 'mascot--md')}
          <p class="eyebrow">10 ders · 100 cümle</p>
          <h1 id="result-title" tabindex="-1">Tüm dersleri bitirdin!</h1>
          <p class="result__lead">100 cümlenin hepsini düzelttin. Bu dersin doğruluğu %${pct}.</p>
          <div class="result__xpbox"><span>+${earned} XP</span>${hadDouble ? '<small>Çift XP</small>' : ''}</div>
          <div class="result__stats result__stats--three">
            <div class="is-xp"><strong>${P.xp}</strong><span>toplam XP</span></div>
            <div><strong>+${coinsEarned}</strong><span>altın</span></div>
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
    updateTabs();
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

  document.querySelectorAll('.tabbar__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === 'shop') renderShop();
      else if (tab === 'league') renderLeague();
      else goPath();
    });
  });

  async function boot() {
    app.innerHTML = '<p class="noscript">Yükleniyor...</p>';
    renderTopbar();
    if (auth && auth.token) {
      const r = await api('/me');
      if (r.ok && r.data && r.data.user) {
        authUser = r.data.user;
        if (authUser.username !== auth.username) {
          auth.username = authUser.username;
          saveAuth();
        }
        if (Number(authUser.xp) > P.xp) {
          P.xp = Number(authUser.xp);
          save();
        }
      } else if (r.status === 401) {
        clearAuth();
      } else {
        // Sunucuya şu an ulaşılamıyor; yerel kayıtla devam et.
        authUser = { username: auth.username, xp: P.xp };
      }
    }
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
  }

  boot();
})();
