/* Her Şey Bir Şeyle Başlar — ÖnderSeven */
(() => {
  'use strict';

  const MAX_SCORE = 70;
  const TASK_ORDER = ['sahne1', 'sahne2', 'kural1', 'kural2', 'kural3', 'sahne3'];
  const STAR_THRESHOLDS = [20, 45, 70];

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
    if (score >= MAX_SCORE) return 'Kusursuz! Üç kuralı da yakaladın.';
    if (score >= 40) return 'Çok iyi! Eksik görevleri tamamlayıp 70 puana ulaş.';
    if (score >= 15) return 'İyi gidiyorsun. Birkaç görev daha seni bekliyor.';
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
