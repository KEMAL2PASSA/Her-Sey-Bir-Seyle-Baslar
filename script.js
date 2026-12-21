/* Her Şey Bir Şeyle Başlar — ÖnderSeven */
(() => {
  'use strict';

  const MAX_SCORE = 365;
  const TASK_ORDER = ['sahne1', 'sahne2', 'kural1', 'kural2', 'kural3', 'sahne3'];
  const STAR_THRESHOLDS = [140, 260, 365];
  const SENTENCE_POINTS = 2;
  const MINI_POINTS = 5;
  const MINI_EVERY = 5;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduceMotion = () => motionQuery.matches;

  const state = {
    score: 0,
    done: new Set(),
    celebrated: false,
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ---------- Elements ---------- */

  const hudScore = $('#hud-score');
  const hudScoreWrap = $('#hud-score-wrap');
  const hudPips = $$('.hud__pips i');
  const tokens = $$('.phrase-token');
  const stars = $$('.score-card__stars span');
  const finalScore = $('#final-score');
  const finalBar = $('#final-bar');
  const finalMsg = $('#final-msg');
  const scoreMeter = $('#score-meter');
  const scoreCard = $('#oyun-sonu');
  const resetBtn = $('#reset-game');

  const progressBar = $('#progress-bar');
  const currentNum = $('#current-num');
  const railItems = $$('.rail__item');
  const sections = $$('.main .section');
  const orbA = $('.orb--a');
  const orbB = $('.orb--b');
  const revealEls = $$('.reveal');

  let activeId = 'kapak';

  /* ---------- Score and progress UI ---------- */

  function scoreMessage(score) {
    if (score >= MAX_SCORE) return 'Kusursuz! Üç kuralı da yakaladın, tüm cümleleri düzelttin.';
    if (score >= 240) return `Çok iyi! Eksik görevleri tamamlayıp ${MAX_SCORE} puana ulaş.`;
    if (score >= 60) return 'İyi gidiyorsun. Birkaç görev daha seni bekliyor.';
    return 'Görevler seni bekliyor. Kaydır, dokun, puan topla.';
  }

  function updateHUD() {
    const score = state.score;

    if (hudScore) hudScore.textContent = String(score);
    if (finalScore) finalScore.textContent = String(score);
    if (finalBar) finalBar.style.width = `${Math.min(100, (score / MAX_SCORE) * 100)}%`;
    if (scoreMeter) scoreMeter.setAttribute('aria-valuenow', String(score));
    if (finalMsg) finalMsg.textContent = scoreMessage(score);

    TASK_ORDER.forEach((taskId, index) => {
      if (hudPips[index]) hudPips[index].classList.toggle('is-on', state.done.has(taskId));
    });

    tokens.forEach((token) => {
      token.classList.toggle('is-earned', state.done.has(token.dataset.token));
    });

    stars.forEach((star, index) => {
      star.classList.toggle('is-on', score >= STAR_THRESHOLDS[index]);
    });

    if (scoreCard) scoreCard.classList.toggle('is-perfect', score >= MAX_SCORE);
  }

  function pulseScore() {
    if (!hudScoreWrap) return;
    hudScoreWrap.classList.remove('is-pulsing');
    void hudScoreWrap.offsetWidth;
    hudScoreWrap.classList.add('is-pulsing');
  }

  function addPoints(amount, taskId, complete) {
    state.score = Math.min(MAX_SCORE, state.score + amount);
    if (complete) state.done.add(taskId);
    updateHUD();
    pulseScore();
  }

  function completeTask(taskEl) {
    if (taskEl) taskEl.classList.add('is-done');
  }

  function feedbackFor(taskEl) {
    return taskEl ? taskEl.querySelector('.task__feedback') : null;
  }

  function setFeedback(feedbackEl, text, tone = 'info') {
    if (!feedbackEl) return;
    feedbackEl.textContent = text;
    feedbackEl.dataset.tone = tone;
  }

  function shake(el) {
    if (!el) return;
    if (el._shakeTimer) window.clearTimeout(el._shakeTimer);
    el.classList.remove('is-shaking');
    void el.offsetWidth;
    el.classList.add('is-shaking');
    el._shakeTimer = window.setTimeout(() => el.classList.remove('is-shaking'), 500);
  }

  /* ---------- Task handlers ---------- */

  function handleWordChoice(btn) {
    const section = btn.closest('#sahne-1');
    if (!section) return;
    const taskEl = section.querySelector('.task');
    if (!taskEl || taskEl.classList.contains('is-done')) return;

    const feedbackEl = feedbackFor(taskEl);

    if (btn.dataset.correct === 'true') {
      btn.classList.add('is-hit');
      $$('.word-choice', section).forEach((word) => {
        word.disabled = true;
      });
      completeTask(taskEl);
      setFeedback(feedbackEl, 'Yakaladın! “herşey” değil, “her şey”. +10 puan.', 'ok');
      addPoints(10, 'sahne1', true);
    } else {
      shake(btn);
      setFeedback(feedbackEl, 'Bu kelime doğru. Yanlış yazılanı ara.', 'no');
    }
  }

  function handleMatch(btn) {
    const card = btn.closest('.comment');
    if (!card || card.classList.contains('is-solved')) return;

    const list = card.closest('.comments');
    const section = card.closest('.section');
    const taskEl = section ? section.querySelector('.task') : null;
    if (!list || !taskEl) return;

    const feedbackEl = feedbackFor(taskEl);

    if (btn.dataset.match === card.dataset.answer) {
      card.classList.add('is-solved');
      $$('.chip', card).forEach((chip) => {
        chip.disabled = true;
      });
      btn.classList.add('is-correct');
      btn.disabled = true;

      const solved = $$('.comment.is-solved', list).length;
      const total = $$('.comment', list).length;
      const finished = solved === total;

      if (finished) {
        completeTask(taskEl);
        setFeedback(feedbackEl, 'Üç yorum da doğru eşleşti. +15 puan.', 'ok');
        addPoints(5, 'sahne2', true);
      } else {
        setFeedback(feedbackEl, `${solved}/3 yorum doğru eşleşti. +5 puan.`, 'ok');
        addPoints(5, 'sahne2', false);
      }
    } else {
      shake(btn);
      setFeedback(feedbackEl, 'Bu kural değil. Yorumdaki ipucuna dikkat et.', 'no');
    }
  }

  function handleChallenge(btn) {
    if (btn.classList.contains('is-wrong')) return;

    const taskEl = btn.closest('.task');
    if (!taskEl || taskEl.classList.contains('is-done')) return;

    const feedbackEl = feedbackFor(taskEl);
    const choices = $$('.choice', taskEl);
    const points = Number(taskEl.dataset.points || 10);

    if (btn.dataset.correct === 'true') {
      btn.classList.add('is-correct');
      choices.forEach((choice) => {
        choice.disabled = true;
      });
      completeTask(taskEl);
      setFeedback(feedbackEl, `${taskEl.dataset.ok} +${points} puan.`, 'ok');
      addPoints(points, taskEl.dataset.task, true);
    } else {
      btn.classList.add('is-wrong');
      shake(btn);
      setFeedback(feedbackEl, taskEl.dataset.no, 'no');
    }
  }

  function handleFix(btn) {
    if (btn.classList.contains('is-confirmed')) return;

    const section = btn.closest('#sahne-3');
    if (!section) return;
    const taskEl = section.querySelector('.task');
    if (!taskEl) return;

    const feedbackEl = feedbackFor(taskEl);
    const phoneWrap = section.querySelector('.phone-wrap');

    btn.classList.add('is-confirmed');
    btn.disabled = true;
    btn.setAttribute('aria-pressed', 'true');

    const confirmed = $$('.fix-choice.is-confirmed', section).length;
    const total = $$('.fix-choice', section).length;

    if (confirmed === total) {
      completeTask(taskEl);
      if (phoneWrap) phoneWrap.classList.add('is-done');
      setFeedback(feedbackEl, 'Üç düzeltme de yerinde. Gönderi düzeldi. +15 puan.', 'ok');
      addPoints(5, 'sahne3', true);
    } else {
      setFeedback(feedbackEl, `“${btn.dataset.label}” doğrulandı. +5 puan.`, 'ok');
      addPoints(5, 'sahne3', false);
    }
  }

  /* ---------- Yanlış cümleyi düzelt oyunu ---------- */

  const fixSection = $('#yanlis-cumle');
  const fixStage = $('#fg-stage');
  const fixProgressEl = $('#fg-progress');
  const fixBarEl = $('#fg-bar');
  const sentencePool = Array.isArray(window.SENTENCES) ? window.SENTENCES.slice() : [];

  const fix = {
    deck: [],
    pos: 0,
    answered: 0,
    seen: [],
    miniSolved: 0,
    miniOrder: ['hizli-sec', 'hatayi-yakala', 'bosluk-doldur'],
    miniIndex: 0,
  };

  function normalizeAnswer(text) {
    return String(text || '')
      .toLocaleLowerCase('tr')
      .replace(/[\p{P}\p{S}]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function esc(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function wordsOf(sentence) {
    return String(sentence).trim().split(/\s+/);
  }

  function singleDiff(sentence) {
    const wrongWords = wordsOf(sentence.wrong);
    const correctWords = wordsOf(sentence.correct);
    if (wrongWords.length !== correctWords.length) return null;
    const diffs = [];
    for (let i = 0; i < wrongWords.length; i += 1) {
      if (normalizeAnswer(wrongWords[i]) !== normalizeAnswer(correctWords[i])) diffs.push(i);
    }
    if (diffs.length !== 1) return null;
    return { index: diffs[0], wrongWords, correctWords };
  }

  function updateFixProgress() {
    const total = sentencePool.length || 100;
    if (fixProgressEl) fixProgressEl.textContent = `${fix.answered} / ${total}`;
    if (fixBarEl) fixBarEl.style.width = `${total ? (fix.answered / total) * 100 : 0}%`;
  }

  function resetSentenceGame() {
    fix.deck = shuffle(sentencePool);
    fix.pos = 0;
    fix.answered = 0;
    fix.seen = [];
    fix.miniSolved = 0;
    fix.miniIndex = 0;
    updateFixProgress();
    if (fixStage) renderSentence();
  }

  function renderSentence(focusInput) {
    if (!fixStage) return;
    if (!sentencePool.length || !fix.deck.length) {
      fixStage.innerHTML = '<p class="fg-msg">Cümle havuzu yüklenemedi.</p>';
      return;
    }
    if (fix.pos >= fix.deck.length) {
      renderFinish();
      return;
    }

    fixStage.dataset.state = 'play';
    delete fixStage.dataset.solved;

    const item = fix.deck[fix.pos];
    fixStage.innerHTML = `
      <div class="fg-card fg-card--play">
        <p class="fg-label"><span>CÜMLE <strong>${fix.pos + 1}</strong> / ${fix.deck.length}</span></p>
        <p class="fg-wrong"><span class="sr-only">Yanlış cümle: </span>${esc(item.wrong)}</p>
        <form class="fg-form" id="fg-form" novalidate>
          <label class="fg-label" for="fg-input">DOĞRUSUNU YAZ</label>
          <input class="fg-input" id="fg-input" name="answer" type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" placeholder="Doğru cümleyi yaz...">
          <div class="fg-actions">
            <button type="submit" class="fg-btn fg-btn--primary" id="fg-check">Kontrol et</button>
            <button type="button" class="fg-btn" id="fg-reveal">Doğrusunu göster</button>
          </div>
        </form>
        <p class="fg-feedback" role="status" aria-live="polite" data-tone="info">Büyük küçük harf, boşluk ve noktalama farkı hoş görülür.</p>
        <div class="fg-answer" hidden></div>
        <div class="fg-next" hidden></div>
      </div>
    `;

    const form = $('#fg-form', fixStage);
    const input = $('#fg-input', fixStage);
    const revealBtn = $('#fg-reveal', fixStage);

    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        checkSentence(item);
      });
    }
    if (revealBtn) revealBtn.addEventListener('click', () => revealSentence(item));
    if (focusInput && input) input.focus({ preventScroll: true });
  }

  function checkSentence(item) {
    if (!fixStage || fixStage.dataset.state !== 'play') return;
    const input = $('#fg-input', fixStage);
    const feedback = $('.fg-feedback', fixStage);
    if (!input) return;

    if (!input.value.trim()) {
      setFeedback(feedback, 'Önce doğru cümleyi yaz.', 'no');
      shake(input);
      return;
    }

    if (normalizeAnswer(input.value) === normalizeAnswer(item.correct)) {
      input.classList.add('is-correct');
      finishSentence(item, true);
    } else {
      setFeedback(feedback, 'Tam değil. Tekrar dene ya da “Doğrusunu göster”e bas.', 'no');
      shake(input);
      input.select();
    }
  }

  function finishSentence(item, solved) {
    if (!fixStage) return;
    fixStage.dataset.state = 'answered';

    const input = $('#fg-input', fixStage);
    const checkBtn = $('#fg-check', fixStage);
    const revealBtn = $('#fg-reveal', fixStage);
    const feedback = $('.fg-feedback', fixStage);
    const answerBox = $('.fg-answer', fixStage);
    const nextBox = $('.fg-next', fixStage);

    if (input) input.disabled = true;
    if (checkBtn) checkBtn.disabled = true;
    if (revealBtn) revealBtn.disabled = true;

    fix.answered = Math.min(fix.deck.length, fix.answered + 1);
    fix.seen.push(item);
    updateFixProgress();

    if (solved) {
      setFeedback(feedback, `Doğru! +${SENTENCE_POINTS} puan.`, 'ok');
      addPoints(SENTENCE_POINTS, null, false);
    } else {
      if (input) input.value = item.correct;
      setFeedback(feedback, 'Doğrusu aşağıda. Bu cümle puan getirmez.', 'info');
    }

    if (answerBox) {
      answerBox.hidden = false;
      answerBox.innerHTML = `
        <p class="fg-answer__row"><span class="fg-answer__tag">Doğrusu</span><strong>${esc(item.correct)}</strong></p>
        <p class="fg-rule"><span class="fg-answer__tag">Kural</span><span>${esc(item.rule)}</span></p>
      `;
    }

    if (nextBox) {
      nextBox.hidden = false;
      const isMiniNext = fix.answered < fix.deck.length && fix.answered % MINI_EVERY === 0;
      nextBox.innerHTML = `<button type="button" class="fg-btn fg-btn--primary" id="fg-next-btn">${isMiniNext ? 'Mini oyunu aç' : 'Sonraki cümle'} <span aria-hidden="true">→</span></button>`;
      const nextBtn = $('#fg-next-btn', nextBox);
      if (nextBtn) nextBtn.addEventListener('click', () => nextStep());
    }
  }

  function revealSentence(item) {
    if (!fixStage || fixStage.dataset.state !== 'play') return;
    finishSentence(item, false);
  }

  function nextStep() {
    if (fix.pos + 1 >= fix.deck.length) {
      fix.pos = fix.deck.length;
      renderFinish();
      return;
    }
    fix.pos += 1;
    if (fix.answered > 0 && fix.answered % MINI_EVERY === 0) {
      renderMini();
    } else {
      renderSentence(true);
    }
  }

  function miniHeader(type) {
    const titles = {
      'hizli-sec': 'HIZLI SEÇ',
      'hatayi-yakala': 'HATAYI YAKALA',
      'bosluk-doldur': 'BOŞLUĞU DOLDUR',
    };
    return `<p class="fg-label fg-label--mini"><span>ARA OYUN · ${titles[type]}</span><span class="fg-pts">+${MINI_POINTS} puan</span></p>`;
  }

  function pickEligible(recent) {
    const recentEligible = recent.filter((item) => singleDiff(item));
    if (recentEligible.length) return shuffle(recentEligible)[0];
    const seenEligible = fix.seen.filter((item) => singleDiff(item));
    if (seenEligible.length) return shuffle(seenEligible)[0];
    return null;
  }

  function finishMini(stage, item) {
    fix.miniSolved += 1;
    const feedback = $('.fg-feedback', stage);
    const answerBox = $('.fg-answer', stage);
    const nextBox = $('.fg-next', stage);

    setFeedback(feedback, `Ara oyun tamam! +${MINI_POINTS} puan.`, 'ok');
    addPoints(MINI_POINTS, null, false);

    if (answerBox) {
      answerBox.hidden = false;
      answerBox.innerHTML = `<p class="fg-rule"><span class="fg-answer__tag">Kural</span><span>${esc(item.rule)}</span></p>`;
    }
    if (nextBox) {
      nextBox.hidden = false;
      nextBox.innerHTML = '<button type="button" class="fg-btn fg-btn--primary" id="fg-mini-next">Devam et <span aria-hidden="true">→</span></button>';
      const btn = $('#fg-mini-next', nextBox);
      if (btn) btn.addEventListener('click', () => renderSentence(true));
    }
  }

  function buildQuickPick(recent) {
    if (!recent.length) return null;
    const item = shuffle(recent)[0];
    const options = shuffle([
      { text: item.correct, ok: true },
      { text: item.wrong, ok: false },
    ]);
    return {
      mount(stage) {
        stage.dataset.state = 'mini';
        stage.dataset.solved = '0';
        stage.innerHTML = `
          <div class="fg-card fg-card--mini">
            ${miniHeader('hizli-sec')}
            <p class="fg-prompt">Doğru yazımı hızlıca seç.</p>
            <div class="fg-options" role="group" aria-label="Doğru yazımı seç">
              ${options.map((opt) => `<button type="button" class="fg-option" data-ok="${opt.ok ? '1' : '0'}">${esc(opt.text)}</button>`).join('')}
            </div>
            <p class="fg-feedback" role="status" aria-live="polite" data-tone="info">İki cümleden biri doğru.</p>
            <div class="fg-answer" hidden></div>
            <div class="fg-next" hidden></div>
          </div>
        `;
        const feedback = $('.fg-feedback', stage);
        $$('.fg-option', stage).forEach((btn) => {
          btn.addEventListener('click', () => {
            if (stage.dataset.solved === '1') return;
            if (btn.dataset.ok === '1') {
              stage.dataset.solved = '1';
              btn.classList.add('is-correct');
              $$('.fg-option', stage).forEach((other) => {
                other.disabled = true;
                if (other !== btn) other.classList.add('is-muted');
              });
              finishMini(stage, item);
            } else {
              btn.classList.add('is-wrong');
              btn.disabled = true;
              shake(btn);
              setFeedback(feedback, 'Bu yanlış yazım. Diğerini dene.', 'no');
            }
          });
        });
      },
    };
  }

  function buildCatchError(recent) {
    const item = pickEligible(recent);
    if (!item) return null;
    const diff = singleDiff(item);
    return {
      mount(stage) {
        stage.dataset.state = 'mini';
        stage.dataset.solved = '0';
        stage.innerHTML = `
          <div class="fg-card fg-card--mini">
            ${miniHeader('hatayi-yakala')}
            <p class="fg-prompt">Yanlış yazılan kelimeye dokun.</p>
            <p class="fg-sentence">${diff.wrongWords.map((word, index) => `<button type="button" class="fg-word" data-index="${index}">${esc(word)}</button>`).join(' ')}</p>
            <p class="fg-feedback" role="status" aria-live="polite" data-tone="info">Cümlede tek bir kelime yanlış.</p>
            <div class="fg-answer" hidden></div>
            <div class="fg-next" hidden></div>
          </div>
        `;
        const feedback = $('.fg-feedback', stage);
        $$('.fg-word', stage).forEach((btn) => {
          btn.addEventListener('click', () => {
            if (stage.dataset.solved === '1') return;
            if (Number(btn.dataset.index) === diff.index) {
              stage.dataset.solved = '1';
              btn.classList.add('is-hit');
              $$('.fg-word', stage).forEach((other) => { other.disabled = true; });
              finishMini(stage, item);
            } else {
              btn.classList.add('is-wrong');
              btn.disabled = true;
              shake(btn);
              setFeedback(feedback, 'Bu kelime doğru. Yanlış olanı ara.', 'no');
            }
          });
        });
      },
    };
  }

  function buildFillBlank(recent) {
    const item = pickEligible(recent);
    if (!item) return null;
    const diff = singleDiff(item);
    const target = diff.correctWords[diff.index];
    const displayWords = diff.correctWords.map((word, index) => (index === diff.index ? '_____' : esc(word)));
    return {
      mount(stage) {
        stage.dataset.state = 'mini';
        stage.dataset.solved = '0';
        stage.innerHTML = `
          <div class="fg-card fg-card--mini">
            ${miniHeader('bosluk-doldur')}
            <p class="fg-prompt">Boşluğa doğru kelimeyi yaz.</p>
            <p class="fg-sentence fg-sentence--blank">${displayWords.join(' ')}</p>
            <p class="fg-hint">Yanlış hâli: <span>${esc(item.wrong)}</span></p>
            <form class="fg-form" id="fg-mini-form" novalidate>
              <label class="sr-only" for="fg-mini-input">Boşluğa gelecek kelime</label>
              <input class="fg-input" id="fg-mini-input" type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="Kelimeyi yaz...">
              <div class="fg-actions">
                <button type="submit" class="fg-btn fg-btn--primary">Kontrol et</button>
                <button type="button" class="fg-btn" data-action="reveal">Göster</button>
              </div>
            </form>
            <p class="fg-feedback" role="status" aria-live="polite" data-tone="info">Büyük küçük harf ve noktalama farkı hoş görülür.</p>
            <div class="fg-answer" hidden></div>
            <div class="fg-next" hidden></div>
          </div>
        `;
        const form = $('#fg-mini-form', stage);
        const input = $('#fg-mini-input', stage);
        const feedback = $('.fg-feedback', stage);
        const revealBtn = $('[data-action="reveal"]', stage);

        const reveal = () => {
          if (stage.dataset.solved === '1') return;
          stage.dataset.solved = '1';
          if (input) {
            input.value = target;
            input.disabled = true;
          }
          $$('.fg-btn', stage).forEach((btn) => { btn.disabled = true; });
          setFeedback(feedback, 'Boşluğun doğrusu yukarıda. Bu ara oyun puan getirmez.', 'info');
          const answerBox = $('.fg-answer', stage);
          if (answerBox) {
            answerBox.hidden = false;
            answerBox.innerHTML = `<p class="fg-rule"><span class="fg-answer__tag">Kural</span><span>${esc(item.rule)}</span></p>`;
          }
          const nextBox = $('.fg-next', stage);
          if (nextBox) {
            nextBox.hidden = false;
            nextBox.innerHTML = '<button type="button" class="fg-btn fg-btn--primary" id="fg-mini-next">Devam et <span aria-hidden="true">→</span></button>';
            const btn = $('#fg-mini-next', nextBox);
            if (btn) btn.addEventListener('click', () => renderSentence(true));
          }
        };

        if (form) {
          form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (stage.dataset.solved === '1' || !input) return;
            if (!input.value.trim()) {
              setFeedback(feedback, 'Önce kelimeyi yaz.', 'no');
              shake(input);
              return;
            }
            if (normalizeAnswer(input.value) === normalizeAnswer(target)) {
              stage.dataset.solved = '1';
              input.classList.add('is-correct');
              input.disabled = true;
              $$('.fg-btn', stage).forEach((btn) => { btn.disabled = true; });
              finishMini(stage, item);
            } else {
              setFeedback(feedback, 'Tam değil. Tekrar dene ya da “Göster”e bas.', 'no');
              shake(input);
              input.select();
            }
          });
        }
        if (revealBtn) revealBtn.addEventListener('click', reveal);
        if (input) input.focus({ preventScroll: true });
      },
    };
  }

  function renderMini() {
    if (!fixStage) return;
    const recent = fix.seen.slice(-MINI_EVERY);
    const type = fix.miniOrder[fix.miniIndex % fix.miniOrder.length];
    fix.miniIndex += 1;

    let challenge = null;
    if (type === 'hizli-sec') {
      challenge = buildQuickPick(recent);
    } else if (type === 'hatayi-yakala') {
      challenge = buildCatchError(recent);
    } else {
      challenge = buildFillBlank(recent);
    }
    if (!challenge) challenge = buildQuickPick(recent);
    if (!challenge) {
      renderSentence(true);
      return;
    }
    challenge.mount(fixStage);
  }

  function renderFinish() {
    if (!fixStage) return;
    fixStage.dataset.state = 'finished';
    delete fixStage.dataset.solved;
    fixStage.innerHTML = `
      <div class="fg-card fg-card--finish">
        <p class="fg-label fg-label--mini"><span>HAVUZ BİTTİ</span><span class="fg-pts">${fix.deck.length} cümle</span></p>
        <p class="fg-prompt">Tüm cümleler geldi.</p>
        <p class="fg-finish-text">${fix.miniSolved} ara oyun tamamladın. Havuzu yenileyince 100 cümle yeniden karıştırılır ve baştan gelir.</p>
        <button type="button" class="fg-btn fg-btn--primary" id="fg-restart">Havuzu yenile ve baştan başla</button>
      </div>
    `;
    const btn = $('#fg-restart', fixStage);
    if (btn) {
      btn.addEventListener('click', () => {
        resetSentenceGame();
        const input = $('#fg-input', fixStage);
        if (input) input.focus({ preventScroll: true });
      });
    }
  }

  if (fixStage && fixSection && sentencePool.length) {
    resetSentenceGame();
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('button') : null;
    if (!target || target.disabled) return;

    if (target.classList.contains('word-choice')) {
      handleWordChoice(target);
    } else if (target.classList.contains('chip')) {
      handleMatch(target);
    } else if (target.classList.contains('choice')) {
      handleChallenge(target);
    } else if (target.classList.contains('fix-choice')) {
      handleFix(target);
    }
  });

  /* ---------- Reset ---------- */

  function resetGame() {
    state.score = 0;
    state.done.clear();
    state.celebrated = false;

    $$('.task').forEach((taskEl) => {
      taskEl.classList.remove('is-done');
      const feedbackEl = taskEl.querySelector('.task__feedback');
      if (feedbackEl) {
        feedbackEl.textContent = feedbackEl.dataset.initial || '';
        feedbackEl.dataset.tone = 'info';
      }
    });

    $$('.word-choice').forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-hit', 'is-shaking');
    });

    $$('.comment').forEach((card) => card.classList.remove('is-solved'));
    $$('.comment .chip').forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-correct', 'is-shaking');
    });

    $$('.task .choice').forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-correct', 'is-wrong', 'is-shaking');
    });

    $$('.fix-choice').forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-confirmed', 'is-shaking');
      btn.setAttribute('aria-pressed', 'false');
    });

    $$('.phone-wrap').forEach((wrap) => wrap.classList.remove('is-done'));

    if (scoreCard) {
      scoreCard.classList.remove('is-celebrating');
      $$('.spark', scoreCard).forEach((spark) => spark.remove());
    }

    if (hudScoreWrap) hudScoreWrap.classList.remove('is-pulsing');

    resetSentenceGame();

    updateHUD();

    if (resetBtn) resetBtn.blur();

    window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });

    const coverTitle = $('#kapak-baslik');
    if (coverTitle) coverTitle.focus({ preventScroll: true });
  }

  if (resetBtn) resetBtn.addEventListener('click', resetGame);

  /* ---------- Reveal on scroll ---------- */

  if ('IntersectionObserver' in window && !reduceMotion()) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in-view'));
  }

  /* ---------- Final celebration ---------- */

  const finaleSection = $('#son-soz');

  function celebrate() {
    if (state.celebrated || state.score < MAX_SCORE || reduceMotion() || !scoreCard) return;
    state.celebrated = true;

    const palette = ['#8FCBA6', '#E7B27A', '#F2EFE6', '#B9D3C4'];
    scoreCard.classList.add('is-celebrating');

    for (let i = 0; i < 18; i += 1) {
      const spark = document.createElement('span');
      spark.className = 'spark';
      const angle = (Math.PI * 2 * i) / 18 + (i % 3) * 0.16;
      const distance = 46 + (i % 5) * 10;
      spark.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
      spark.style.setProperty('--dy', `${(Math.sin(angle) * distance - 10).toFixed(1)}px`);
      spark.style.setProperty('--rot', `${(i * 47) % 360}deg`);
      spark.style.setProperty('--spark-color', palette[i % palette.length]);
      spark.style.animationDelay = `${(i % 6) * 35}ms`;
      scoreCard.appendChild(spark);
    }

    window.setTimeout(() => {
      scoreCard.classList.remove('is-celebrating');
      $$('.spark', scoreCard).forEach((spark) => spark.remove());
    }, 1500);
  }

  if ('IntersectionObserver' in window && finaleSection && scoreCard) {
    const finaleObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) celebrate();
        });
      },
      { threshold: 0.35 }
    );
    finaleObserver.observe(scoreCard);
  }

  /* ---------- Scroll progress, active section and orb drift ---------- */

  let ticking = false;

  function setActiveSection(id) {
    const index = sections.findIndex((section) => section.id === id);
    if (index === -1) return;

    activeId = id;

    if (currentNum) currentNum.textContent = String(index + 1).padStart(2, '0');

    railItems.forEach((item) => {
      const isActive = item.getAttribute('href') === `#${id}`;
      item.classList.toggle('is-active', isActive);
      if (isActive) {
        item.setAttribute('aria-current', 'step');
      } else {
        item.removeAttribute('aria-current');
      }
    });
  }

  function updateActiveSection() {
    if (!sections.length) return;

    const marker = window.innerHeight * 0.5;
    let current = sections[0];

    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= marker && rect.bottom > marker) {
        current = section;
        break;
      }
    }

    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom) current = sections[sections.length - 1];

    if (current && current.id !== activeId) setActiveSection(current.id);
  }

  function updateScroll() {
    ticking = false;

    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));

    if (progressBar) progressBar.style.transform = `scaleX(${progress})`;

    if (!reduceMotion()) {
      if (orbA) orbA.style.transform = `translate3d(0, ${(window.scrollY * 0.035).toFixed(1)}px, 0)`;
      if (orbB) orbB.style.transform = `translate3d(0, ${(-window.scrollY * 0.025).toFixed(1)}px, 0)`;
    } else {
      if (orbA) orbA.style.transform = '';
      if (orbB) orbB.style.transform = '';
    }

    updateActiveSection();
  }

  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateScroll);
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', () => {
      if (reduceMotion()) {
        revealEls.forEach((el) => el.classList.add('in-view'));
      }
      requestScrollUpdate();
    });
  }

  /* ---------- Start ---------- */

  updateHUD();
  updateActiveSection();
  updateScroll();
})();
