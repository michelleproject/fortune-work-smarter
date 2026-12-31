/* Fortune Work Smarter: menu, scroll reveal, count-up, testimonial arrows and long quotes, media slots, who-this-is-for carousel, contact form, scroll motion (scroll-craft engine), page background video. Plain JS, no dependencies. */
(function () {
  'use strict';
  var doc = document;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  /* phone menu */
  var nav = doc.querySelector('.nav');
  var toggle = doc.querySelector('.nav__toggle');
  if (nav && toggle) {
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('.nav__links a')) setOpen(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  }

  var lettered = [].slice.call(doc.querySelectorAll('[data-letters]'));
  if (lettered.length && !reduce) {
    var letterCounts = lettered.map(function (title) {
      var letterText = title.textContent.replace(/\s+/g, ' ').trim();
      var letterShow = doc.createElement('span');
      var letterCount = 0;
      letterShow.setAttribute('aria-hidden', 'true');
      letterText.split(' ').forEach(function (word, w) {
        if (w) letterShow.appendChild(doc.createTextNode(' '));
        var wordEl = doc.createElement('span');
        wordEl.className = 'letters__word';
        (Array.from ? Array.from(word) : word.split('')).forEach(function (ch) {
          var letterEl = doc.createElement('span');
          letterEl.className = 'letters__letter';
          letterEl.style.setProperty('--n', letterCount++);
          letterEl.textContent = ch;
          wordEl.appendChild(letterEl);
        });
        letterShow.appendChild(wordEl);
      });
      title.setAttribute('aria-label', letterText);
      title.textContent = '';
      title.appendChild(letterShow);
      title.classList.add('is-split');
      return letterCount;
    });
    [].slice.call(doc.querySelectorAll('[data-rise]')).forEach(function (el) {
      el.style.setProperty('--rise-wait', Math.max(0, letterCounts[0] - 1) * 40 + 'ms');
    });
  }

  /* scroll reveal: each part fades up once, when it comes into view */
  var reveals = [].slice.call(doc.querySelectorAll('[data-reveal]'));
  if (reveals.length) {
    if (reduce || !hasIO) {
      reveals.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var t = entry.target;
          (t._reveals || [t]).forEach(function (el) { el.classList.add('is-in'); });
          io.unobserve(t);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      reveals.forEach(function (el) {
        /* a picture that is wiped in starts fully clipped, so it never counts as in view itself: watch its parent */
        if (el.getAttribute('data-reveal') === 'wipe') {
          var parent = el.parentElement;
          (parent._reveals = parent._reveals || []).push(el);
          if (parent.hasAttribute('data-reveal')) parent._reveals.push(parent);
          io.observe(parent);
        } else if (!el._reveals) {
          io.observe(el);
        }
      });
    }
  }

  var root = doc.documentElement;

  /* hero headline: "Automation" stays, and the words after it are typed and deleted in turn (the phrases are in data-phrases on the h1).
     The page loads with the first phrase already there. Nothing happens until the hero's entrance has finished; then each phrase
     rests for two seconds, is deleted letter by letter, and the next is typed. After the last it starts again.
     It waits while the hero is off screen or the tab is hidden. With reduced motion nothing is typed and there is no cursor.
     The words on screen are drawn by the stylesheet from data-text on a span hidden from screen readers; the page's own text
     stays "Automation" plus the first phrase, in a visually hidden copy, so screen readers and search engines get one stable headline. */
  var heroH = doc.querySelector('h1[data-phrases]');
  var heroL2 = heroH && heroH.querySelector('.hero__l2');
  if (heroL2) {
    var phrases = heroH.getAttribute('data-phrases').split('|').map(function (p) { return p.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var firstPhrase = heroL2.textContent.replace(/\s+/g, ' ').trim();
    /* one size for every phrase: the widest of them, measured in em, tells the stylesheet how far to scale the line down.
       The stylesheet already holds the figure for the phrases as written; it is only set here if they have been changed. */
    var fitHero = function () {
      var probe = doc.createElement('span');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font-size:100px;letter-spacing:-0.03em';
      heroH.appendChild(probe);
      var widest = 0;
      [firstPhrase].concat(phrases).forEach(function (p) { probe.textContent = p; widest = Math.max(widest, probe.getBoundingClientRect().width); });
      heroH.removeChild(probe);
      var need = widest / 100 + 0.2;
      var have = parseFloat(window.getComputedStyle(heroH).getPropertyValue('--hero-fit')) || 8.23;
      if (widest > 0 && Math.abs(need - have) / have > 0.015) heroH.style.setProperty('--hero-fit', need.toFixed(2));
    };
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(fitHero); else fitHero();

    if (!reduce && phrases.length > 1 && firstPhrase) {
      var heroSay = doc.createElement('span');
      heroSay.className = 'vh';
      heroSay.textContent = firstPhrase;
      var heroType = doc.createElement('span');
      heroType.className = 'hero__type';
      heroType.setAttribute('aria-hidden', 'true');
      heroType.setAttribute('data-text', firstPhrase);
      heroL2.textContent = '';
      heroL2.appendChild(heroSay);
      heroL2.appendChild(heroType);

      var TYPE_HOLD = 2000, TYPE_KEY = 70, TYPE_DELETE = 35, TYPE_GAP = 250;
      var typeAt = phrases.indexOf(firstPhrase);
      var typeText = firstPhrase, typeGoal = firstPhrase, typeMode = 'hold';
      var typeTimer = 0, typeStarted = false, typeSeen = true;
      var typeCalm = window.matchMedia('(prefers-reduced-motion: reduce)');
      var typeWait = function (ms) { typeTimer = window.setTimeout(typeStep, ms); };
      var typeShow = function () {
        heroType.setAttribute('data-text', typeText);
        heroType.classList.toggle('is-moving', typeMode !== 'hold');
      };
      var typeStep = function () {
        typeTimer = 0;
        if (typeMode === 'hold') typeMode = 'delete';
        if (typeMode === 'delete') {
          typeText = typeText.slice(0, -1);
          if (typeText) { typeShow(); typeWait(TYPE_DELETE); return; }
          typeAt = (typeAt + 1) % phrases.length;
          typeGoal = phrases[typeAt];
          typeMode = 'type';
          typeShow();
          typeWait(TYPE_GAP);
          return;
        }
        typeText = typeGoal.slice(0, typeText.length + 1);
        if (typeText === typeGoal) { typeMode = 'hold'; typeShow(); typeWait(TYPE_HOLD); return; }
        typeShow();
        typeWait(TYPE_KEY);
      };
      /* runs only after the entrance, with the hero on screen and the tab in front. A phrase that was resting rests its full time again. */
      var typeSync = function () {
        var go = typeStarted && typeSeen && !doc.hidden && !typeCalm.matches;
        if (go && !typeTimer) typeWait(typeMode === 'hold' ? TYPE_HOLD : typeMode === 'type' ? TYPE_KEY : TYPE_DELETE);
        if (!go && typeTimer) { window.clearTimeout(typeTimer); typeTimer = 0; }
      };
      var typeBegin = function () { if (typeStarted) return; typeStarted = true; typeSync(); };
      var heroSection = heroH.closest ? heroH.closest('.hero') : null;
      var entering = [];
      if (heroH.getAnimations && heroSection) {
        [].forEach.call(heroSection.querySelectorAll('[data-enter]'), function (el) { entering = entering.concat(el.getAnimations()); });
      }
      if (entering.length && window.Promise) Promise.all(entering.map(function (a) { return a.finished; })).then(typeBegin, typeBegin);
      else { heroH.addEventListener('animationend', function () { window.setTimeout(typeBegin, 200); }); window.setTimeout(typeBegin, 1200); }
      doc.addEventListener('visibilitychange', typeSync);
      /* reduced motion switched on while the page is open: back to the first phrase, and it stays there */
      var typeCalmed = function () {
        if (typeCalm.matches) { typeAt = Math.max(0, phrases.indexOf(firstPhrase)); typeText = typeGoal = firstPhrase; typeMode = 'hold'; typeShow(); }
        typeSync();
      };
      if (typeCalm.addEventListener) typeCalm.addEventListener('change', typeCalmed); else if (typeCalm.addListener) typeCalm.addListener(typeCalmed);
      if (hasIO && heroSection) {
        new IntersectionObserver(function (entries) {
          typeSeen = entries[entries.length - 1].isIntersecting;
          typeSync();
        }).observe(heroSection);
      }
    }
  }

  /* count-up for the case study metrics: a number runs from zero to its value once, easing out.
     The curve is a plain quadratic ease-out: with a stronger one the whole numbers reach their end value well before the time is up.
     With reduced motion, or without IntersectionObserver, nothing counts: the final values are simply there. */
  var canCount = !reduce && hasIO && !!window.requestAnimationFrame;
  /* digits only, with optional thousands commas and decimals: 45, 1,200, 4.5. Anything else is not counted. */
  var readCount = function (text) {
    var m = /^(\d[\d,]*)(?:\.(\d+))?$/.exec(text);
    if (!m) return null;
    var whole = m[1].replace(/,/g, '');
    var decimals = m[2] ? m[2].length : 0;
    var commas = m[1].indexOf(',') > -1;
    var width = whole.charAt(0) === '0' ? whole.length : 1;
    return {
      text: text,
      end: parseFloat(whole + (decimals ? '.' + m[2] : '')),
      show: function (v) {
        var parts = v.toFixed(decimals).split('.');
        while (parts[0].length < width) parts[0] = '0' + parts[0];
        if (commas) parts[0] = parts[0].replace(/\B(?=(\d{3})+$)/g, ',');
        return parts.join('.');
      }
    };
  };
  /* counters: [{ el, text, end, show }]. All of them run together and finish on their exact original text. */
  var runCount = function (counters, duration) {
    var start = null;
    var frame = function (now) {
      if (start === null) start = now;
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - (1 - p) * (1 - p);
      counters.forEach(function (c) { c.el.textContent = p < 1 ? c.show(c.end * eased) : c.text; });
      if (p < 1) window.requestAnimationFrame(frame);
    };
    window.requestAnimationFrame(frame);
  };

  /* case study metrics (.work__metric: a number followed by its unit in <small>), in the Case Studies list and on the case study pages.
     Each number counts up once, in about a second, the first time it is fully on screen; by then its block has begun to fade in.
     Only the number changes. It is drawn over a hidden copy of the final number, which holds the width, so the unit and
     everything around it stay exactly where they are. Screen readers get the final number from a separate hidden copy. */
  if (canCount) {
    var metricIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var counter = entry.target._count;
        metricIO.unobserve(entry.target);
        /* on a case study page the card comes in with the page: wait for its entrance to begin */
        var enter = entry.target.closest ? entry.target.closest('[data-enter]') : null;
        var wait = enter ? (parseFloat(window.getComputedStyle(enter).animationDelay) || 0) * 1000 : 0;
        window.setTimeout(function () { runCount([counter], 1000); }, wait);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 1 });
    [].slice.call(doc.querySelectorAll('.work__metric')).forEach(function (metric) {
      var node = metric.firstChild;
      if (!node || node.nodeType !== 3 || !metric.querySelector('small')) return;
      var c = readCount(node.nodeValue.replace(/\s+/g, ''));
      if (!c) return;
      var spoken = doc.createElement('span');
      spoken.className = 'vh';
      spoken.textContent = c.text;
      var box = doc.createElement('span');
      box.className = 'count';
      box.setAttribute('aria-hidden', 'true');
      var ghost = doc.createElement('span');
      ghost.className = 'count__ghost';
      ghost.textContent = c.text;
      var live = doc.createElement('span');
      live.className = 'count__live';
      live.textContent = c.show(0);
      box.appendChild(ghost);
      box.appendChild(live);
      metric.replaceChild(box, node);
      metric.insertBefore(spoken, box);
      c.el = live;
      metric._count = c;
      metricIO.observe(metric);
    });
  }

  /* testimonials: the arrows move the row by one card */
  var track = doc.querySelector('.said__track');
  var prev = doc.querySelector('[data-said="prev"]');
  var next = doc.querySelector('[data-said="next"]');
  if (track && prev && next) {
    var step = function () {
      var card = track.querySelector('.quote');
      return card ? card.getBoundingClientRect().width + 20 : track.clientWidth;
    };
    var sync = function () {
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    };
    prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }); });
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }

  /* testimonials: a long quote is cut to eight lines (in site.css) and gets a "View more" button that opens it in place.
     A quote gets the button only when the cut hides two lines or more; one that fits, or nearly fits, shows in full.
     The line count changes with the card's width, so every quote is measured again when the width changes and when the font arrives. */
  var quotes = [].slice.call(doc.querySelectorAll('.quote')).map(function (card, i) {
    var text = card.querySelector('blockquote');
    if (!text) return null;
    var body = doc.createElement('div');
    body.className = 'quote__body';
    card.insertBefore(body, text);
    body.appendChild(text);
    if (!text.id) text.id = 'quote-' + (i + 1);
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'quote__more';
    btn.hidden = true;
    btn.setAttribute('aria-controls', text.id);
    var label = doc.createElement('span');
    btn.appendChild(label);
    var who = card.querySelector('.quote__who strong');
    if (who) {
      var from = doc.createElement('span');
      from.className = 'vh';
      from.textContent = ': testimonial from ' + who.textContent.trim();
      btn.appendChild(from);
    }
    body.appendChild(btn);
    var q = { text: text, btn: btn, label: label, open: false, width: -1 };
    btn.addEventListener('click', function () {
      q.open = !q.open;
      showQuote(q, true);
      if (q.open) return;
      /* closing pulls the button up: if that took it off the top of the screen, bring it back under the bar */
      var bar = doc.querySelector('.nav');
      var min = (bar ? bar.getBoundingClientRect().bottom : 0) + 16;
      var top = btn.getBoundingClientRect().top;
      if (top < min) window.scrollBy(0, top - min);
    });
    return q;
  }).filter(Boolean);
  var showQuote = function (q, long) {
    if (!long) q.open = false;
    q.btn.hidden = !long;
    q.text.classList.toggle('is-full', !long || q.open);
    q.btn.setAttribute('aria-expanded', q.open ? 'true' : 'false');
    q.label.textContent = q.open ? 'View less' : 'View more';
  };
  var fitQuotes = function (force) {
    quotes.forEach(function (q) {
      var width = q.text.clientWidth;
      if (!force && width === q.width) return;
      q.width = width;
      q.text.classList.add('is-full');
      var full = q.text.getBoundingClientRect().height;
      q.text.classList.remove('is-full');
      var cut = q.text.getBoundingClientRect().height;
      var line = parseFloat(window.getComputedStyle(q.text).lineHeight) || 25;
      /* 1.8 lines: more than one line plus the gap between paragraphs, less than two lines */
      showQuote(q, full - cut > line * 1.8);
    });
  };
  if (quotes.length) {
    fitQuotes(true);
    var fitWaiting = false;
    window.addEventListener('resize', function () {
      if (fitWaiting) return;
      fitWaiting = true;
      var run = function () { fitWaiting = false; fitQuotes(false); };
      if (window.requestAnimationFrame) window.requestAnimationFrame(run); else window.setTimeout(run, 50);
    });
    window.addEventListener('load', function () { fitQuotes(true); });
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(function () { fitQuotes(true); });
  }

  /* media slots: a slot whose data-src names a file gets that image (png, jpg, webp, svg, gif) or video (mp4, webm).
     With no data-src, or if the file does not load, the slot keeps its dashed placeholder. */
  [].slice.call(doc.querySelectorAll('.slot[data-slot]')).forEach(function (slot) {
    var src = (slot.getAttribute('data-src') || '').trim();
    var alt = slot.getAttribute('data-alt') || '';
    var media = slot.querySelector('img, video');
    if (!media && src) {
      if (/\.(mp4|webm)([?#].*)?$/i.test(src)) {
        media = doc.createElement('video');
        media.muted = true;
        media.defaultMuted = true;
        media.loop = true;
        media.playsInline = true;
        media.setAttribute('muted', '');
        media.setAttribute('loop', '');
        media.setAttribute('playsinline', '');
        /* reduced motion: the video stays on its first frame */
        if (!reduce) { media.autoplay = true; media.setAttribute('autoplay', ''); }
        media.preload = reduce ? 'metadata' : 'auto';
        if (alt) media.setAttribute('aria-label', alt);
      } else {
        media = doc.createElement('img');
        media.alt = alt;
        media.decoding = 'async';
        if (slot.getAttribute('data-loading') === 'lazy') media.loading = 'lazy';
      }
      media.draggable = false;
      media.src = src;
      slot.appendChild(media);
    }
    if (!media) return;
    /* a video written in the page: reduced motion keeps it on its first frame, like one added here */
    if (media.tagName === 'VIDEO' && reduce) { media.removeAttribute('autoplay'); media.autoplay = false; media.pause(); }
    /* otherwise it plays by itself, muted and looping, as soon as it can. Nothing else in this file starts, stops or steps it. */
    if (media.tagName === 'VIDEO' && !reduce) {
      media.muted = true;
      var playSlot = function () {
        if (!media.paused) return;
        var started = media.play && media.play();
        if (started && started.catch) started.catch(function () { });
      };
      media.addEventListener('canplay', playSlot);
      playSlot();
    }
    var empty = function () {
      if (media.parentNode) media.parentNode.removeChild(media);
      slot.classList.remove('is-filled');
    };
    slot.classList.add('is-filled');
    media.addEventListener('error', empty);
    if (media.tagName === 'IMG' && media.complete && media.getAttribute('src') && !media.naturalWidth) empty();
    if (media.tagName === 'VIDEO' && media.error) empty();
  });

  /* who this is for. Two ways of moving, and only one is on at a time.
     PINNED, on wide screens with a mouse (900px and up, no reduced motion, and a window tall enough for the heading and the cards):
     the section holds still at the top of the screen and the page scroll moves the cards sideways, one pixel for each pixel scrolled,
     until the last card is in view; then the page goes on. Scrolling up runs it backward. Nothing moves by itself.
     The scroll engine does the pinning and gives the section its progress (--sc-p); the stylesheet turns that into the cards' position.
     This file only tells the engine how far the cards have to travel, keeps the dots in step, and scrolls the page when a dot is
     clicked or a link in a hidden card takes focus. It never listens to the scroll itself.
     ROW, everywhere else (phones, tablets, touch screens, reduced motion, a short window): the row scrolls by swipe, mouse drag,
     arrow keys and the dots. It also moves on one card every 4 s and goes back to the start after the last one.
     It waits while the pointer is over it, while it has focus, while a finger is on it, while it is off screen or the tab is hidden,
     and it never moves by itself when reduced motion is set. */
  var who = doc.querySelector('[data-who]');
  var whoTrack = who && who.querySelector('.who__track');
  var whoPin = null;
  if (whoTrack && whoTrack.children.length) {
    var dots = who.querySelector('[data-who-dots]');
    var INTERVAL = 4000;
    var whoSection = who.closest ? who.closest('section') : null;
    var whoStage = whoSection && whoSection.querySelector('.wrap');
    var whoHead = whoStage && whoStage.querySelector('.head');
    var pinMQ = window.matchMedia && window.matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)');
    var pinClip = !!(window.CSS && CSS.supports && CSS.supports('overflow-x', 'clip'));
    /* pinned spacing, in px. In a window that only just fits, the three gaps are at their tightest; as the window gets taller they ease
       back to the stylesheet's own values, and whatever height is left after that is split evenly above the heading and below the dots. */
    var PIN_AIR = 10;                                   /* least space under the menu bar and under the dots */
    var PIN_TIGHT = { head: 12, cards: 14, dots: -4 };  /* heading to lead, lead to cards, cards to dots (-4 takes back the row's own 4px foot) */
    var PIN_TUCK = 10;                                  /* the dots' 44px click area has empty space under the dot: this much of it is left out of the centring */
    var pinLoose = null;                                /* the stylesheet's own three gaps, read while the row is not pinned */
    var pin = { on: false, travel: 0, step: 0, shown: -1 };
    /* how far the cards have moved, from the engine's progress for the section */
    var pinAt = function () { return (parseFloat(whoSection.style.getPropertyValue('--sc-p')) || 0) * pin.travel; };
    var pinTop = function () { return whoSection.getBoundingClientRect().top + window.pageYOffset; };
    var stepW = function () {
      var gap = parseFloat(window.getComputedStyle(whoTrack).columnGap) || 0;
      return whoTrack.children[0].getBoundingClientRect().width + gap;
    };
    var lastIndex = function () {
      if (pin.on) return Math.max(0, Math.round(pin.travel / pin.step));
      return Math.max(0, Math.round((whoTrack.scrollWidth - whoTrack.clientWidth) / stepW()));
    };
    var current = function () {
      if (pin.on) return Math.min(lastIndex(), Math.max(0, Math.round(pinAt() / pin.step)));
      return Math.min(lastIndex(), Math.max(0, Math.round(whoTrack.scrollLeft / stepW())));
    };
    var go = function (i, instant) {
      var n = Math.min(lastIndex(), Math.max(0, i));
      if (pin.on) { window.scrollTo({ top: pinTop() + Math.min(pin.travel, n * pin.step), behavior: instant ? 'auto' : 'smooth' }); return; }
      whoTrack.scrollTo({ left: n * stepW(), behavior: reduce || instant ? 'auto' : 'smooth' });
    };

    /* dots: one for each position the row can rest in */
    var mark = function () {
      if (!dots) return;
      var now = current();
      [].forEach.call(dots.children, function (dot, i) {
        if (i === now) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
      });
    };
    var buildDots = function () {
      if (!dots) return;
      var count = lastIndex() + 1;
      if (dots.children.length !== count) {
        dots.textContent = '';
        for (var i = 0; i < count; i++) {
          var dot = doc.createElement('button');
          dot.type = 'button';
          dot.setAttribute('aria-label', 'Show card ' + (i + 1) + ' of ' + whoTrack.children.length);
          dot.setAttribute('data-go', String(i));
          dots.appendChild(dot);
        }
      }
      dots.hidden = count < 2;
      mark();
    };
    var ticking = false;
    whoTrack.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; mark(); });
    }, { passive: true });
    window.addEventListener('resize', buildDots);
    buildDots();
    /* pinned: the engine writes the section's progress into its style once a frame; that write is what moves the dots on */
    if (whoSection && 'MutationObserver' in window) {
      new MutationObserver(function () {
        if (!pin.on) return;
        var now = current();
        if (now === pin.shown) return;
        pin.shown = now;
        mark();
      }).observe(whoSection, { attributes: true, attributeFilter: ['style'] });
    }

    /* auto-advance */
    var holds = { hover: false, focus: false, touch: false, drag: false, away: hasIO };
    var timer = null;
    var held = function () { return holds.hover || holds.focus || holds.touch || holds.drag || holds.away || doc.hidden; };
    var restart = function () {
      if (timer) { window.clearInterval(timer); timer = null; }
      if (reduce || pin.on || held()) return;
      timer = window.setInterval(function () {
        if (held()) return;
        var now = current();
        go(now >= lastIndex() ? 0 : now + 1);
      }, INTERVAL);
    };
    var hold = function (why, on) { holds[why] = on; restart(); };
    who.addEventListener('mouseenter', function () { hold('hover', true); });
    who.addEventListener('mouseleave', function () { hold('hover', false); });
    who.addEventListener('focusin', function () { hold('focus', true); });
    /* pinned: a link in a card that is out of view takes focus. Scroll the page to the place where that card is in view. */
    who.addEventListener('focusin', function (e) {
      if (!pin.on || !e.target.closest) return;
      var card = e.target.closest('.who__card');
      var i = card ? [].indexOf.call(whoTrack.children, card) : -1;
      if (i < 0) return;
      var left = i * pin.step, right = left + card.getBoundingClientRect().width;
      var at = pinAt(), width = whoTrack.clientWidth, to = at;
      if (left < at - 1) to = left; else if (right > at + width + 1) to = right - width;
      if (to === at) return;
      window.scrollTo({ top: pinTop() + Math.min(pin.travel, Math.max(0, to)), behavior: 'auto' });
    });
    who.addEventListener('focusout', function (e) { if (!who.contains(e.relatedTarget)) hold('focus', false); });
    who.addEventListener('touchstart', function () { hold('touch', true); }, { passive: true });
    who.addEventListener('touchend', function () { hold('touch', false); }, { passive: true });
    who.addEventListener('touchcancel', function () { hold('touch', false); }, { passive: true });
    doc.addEventListener('visibilitychange', restart);
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        hold('away', !entries[entries.length - 1].isIntersecting);
      }, { threshold: 0.35 }).observe(whoTrack);
    }

    /* dots and arrow keys */
    if (dots) {
      dots.addEventListener('click', function (e) {
        var dot = e.target.closest('button[data-go]');
        if (dot) go(parseInt(dot.getAttribute('data-go'), 10));
      });
    }
    whoTrack.addEventListener('keydown', function (e) {
      if (e.target !== whoTrack) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(0); }
      else if (e.key === 'End') { e.preventDefault(); go(lastIndex()); }
    });

    /* a click or tap on the row is not keyboard use: the row keeps no focus outline until a key is pressed (see .who__track[data-pointer]) */
    whoTrack.addEventListener('pointerdown', function () { whoTrack.setAttribute('data-pointer', ''); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Alt' || e.key === 'Control' || e.key === 'Shift' || e.key === 'Meta') return;
      whoTrack.removeAttribute('data-pointer');
    }, true);

    /* mouse drag (touch already scrolls the row by itself) */
    var drag = null;
    whoTrack.addEventListener('pointerdown', function (e) {
      if (pin.on || e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: whoTrack.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 5) return;
      if (!drag.moved) { drag.moved = true; whoTrack.classList.add('is-dragging'); hold('drag', true); }
      whoTrack.scrollLeft = drag.left - dx;
    });
    var drop = function () {
      if (!drag) return;
      var moved = drag.moved;
      drag = null;
      if (!moved) return;
      /* settle on the nearest card before the snap comes back, so the row does not jump */
      var target = current();
      go(target);
      window.setTimeout(function () { whoTrack.classList.remove('is-dragging'); }, reduce ? 0 : 320);
      hold('drag', false);
      /* a drag that ends on a link must not follow it */
      var stop = function (ev) { ev.preventDefault(); ev.stopPropagation(); };
      whoTrack.addEventListener('click', stop, true);
      window.setTimeout(function () { whoTrack.removeEventListener('click', stop, true); }, 0);
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);

    /* pinned or not. The scroll-motion block further down calls this before it starts the engine and whenever the layout changes.
       It marks the section for the engine (data-sc-act="pin", with a span of one screen plus the distance the cards travel, so the
       pinned stretch is exactly that distance) or takes every mark off again, and answers with a key that changes when the engine
       has to be told. motionOn is false with reduced motion. */
    whoPin = {
      el: whoSection,
      span: function () { return 1 + pin.travel / window.innerHeight; },
      sync: function (motionOn) {
        var want = !!(motionOn && whoSection && whoStage && whoHead && dots && pinClip && pinMQ && pinMQ.matches);
        var travel = 0, top = 0, step = 0, room = 1;
        var gap = function (name) { return (PIN_TIGHT[name] + (pinLoose[name] - PIN_TIGHT[name]) * room).toFixed(1) + 'px'; };
        if (want) {
          var first = whoTrack.children[0].getBoundingClientRect();
          var last = whoTrack.children[whoTrack.children.length - 1].getBoundingClientRect();
          travel = Math.round((last.right - first.left - whoTrack.clientWidth) * 100) / 100;
          step = stepW();
          var bar = doc.querySelector('.nav');
          top = bar ? Math.ceil(bar.getBoundingClientRect().height + (parseFloat(window.getComputedStyle(bar).top) || 0)) : 0;
          var headStyle = window.getComputedStyle(whoHead);
          if (!pin.on || !pinLoose) {
            pinLoose = { head: parseFloat(headStyle.rowGap) || 0, cards: parseFloat(headStyle.marginBottom) || 0, dots: parseFloat(window.getComputedStyle(dots).marginTop) || 0 };
          }
          /* the height of the heading, the cards and the dots with the tightest gaps, whatever gaps are in force right now */
          var joins = Math.max(0, whoHead.children.length - 1);
          var blocks = whoHead.offsetHeight - joins * (parseFloat(headStyle.rowGap) || 0) + whoTrack.offsetHeight + dots.offsetHeight;
          var need = top + blocks + joins * PIN_TIGHT.head + PIN_TIGHT.cards + PIN_TIGHT.dots - PIN_TUCK + 2 * PIN_AIR;
          /* nothing to travel, or a window too short for the heading and the cards together: the row stays as it is */
          want = travel > 1 && step > 0 && need <= window.innerHeight;
          var slack = joins * (pinLoose.head - PIN_TIGHT.head) + (pinLoose.cards - PIN_TIGHT.cards) + (pinLoose.dots - PIN_TIGHT.dots) + 2 * PIN_AIR;
          room = slack > 0 ? Math.min(1, Math.max(0, (window.innerHeight - need) / slack)) : 1;
        }
        if (want) {
          if (!pin.on) whoTrack.scrollLeft = 0;
          whoSection.classList.add('who-pin');
          whoSection.setAttribute('data-sc-act', 'pin');
          whoSection.setAttribute('data-sc-span', String(1 + travel / window.innerHeight));
          whoStage.setAttribute('data-sc-stage', '');
          whoSection.style.setProperty('--who-travel', travel + 'px');
          whoSection.style.setProperty('--who-top', top + 'px');
          whoSection.style.setProperty('--who-gap-head', gap('head'));
          whoSection.style.setProperty('--who-gap-cards', gap('cards'));
          whoSection.style.setProperty('--who-gap-dots', gap('dots'));
          whoSection.style.setProperty('--who-tuck', PIN_TUCK + 'px');
        } else if (pin.on) {
          ['--who-gap-head', '--who-gap-cards', '--who-gap-dots', '--who-tuck'].forEach(function (name) { whoSection.style.removeProperty(name); });
          whoSection.classList.remove('who-pin', 'sc-act--pinned');
          whoSection.removeAttribute('data-sc-act');
          whoSection.removeAttribute('data-sc-span');
          whoStage.removeAttribute('data-sc-stage');
          whoStage.classList.remove('sc-stage');
          whoSection.style.removeProperty('--who-travel');
          whoSection.style.removeProperty('--who-top');
          whoSection.style.removeProperty('--sc-p');
          whoSection.style.height = '';
        }
        var changed = want !== pin.on;
        pin.on = want; pin.travel = travel; pin.step = step; pin.shown = -1;
        if (changed) restart();
        buildDots();
        return want ? 'pin ' + travel + ' ' + window.innerHeight : '';
      }
    };
    whoTrack.addEventListener('dragstart', function (e) { e.preventDefault(); });

    restart();
  }

  /* back to top (footer): a smooth scroll to the top of the page, or an instant jump with reduced motion. Without JS the link's #top does the jump.
     Focus moves to the header as well, so the next Tab starts from the first link on the page. */
  [].slice.call(doc.querySelectorAll('[data-top]')).forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); } catch (err) { window.scrollTo(0, 0); }
      var top = doc.querySelector('.nav') || doc.getElementById('top');
      if (top) { top.setAttribute('tabindex', '-1'); try { top.focus({ preventScroll: true }); } catch (err2) { /* older browsers: leave focus where it is */ } }
    });
  });

  /* Telegram floating button: shown (class "is-on") only while nothing is in its way. The stylesheet keeps it hidden until then,
     so without this script, or without IntersectionObserver, it never shows; the same link is in the social links.
     Two things take it away:
     - the contact block (the form on the home page, the closing block elsewhere) or the footer being on screen at all, so it never
       covers the form, the Send button or the back-to-top button;
     - the carousel dots or the testimonial arrows coming within 12px of the place where the button sits. For that, a second
       observer looks only at the button's own corner of the window; it is set up again when the window changes size.
     The phone menu is handled in the stylesheet. Nothing here runs on scroll. */
  var tg = doc.querySelector('[data-tg]');
  if (tg && hasIO) {
    var tgBlocks = [].slice.call(doc.querySelectorAll('[aria-labelledby="contact-h"], .footer'));
    var tgControls = [].slice.call(doc.querySelectorAll('.who__dots, .said__nav'));
    var tgInWay = [];          /* the elements in its way now */
    var tgWaiting = 0;         /* observers that have not reported yet: the button stays hidden until all have */
    var tgShow = function () { tg.classList.toggle('is-on', tgWaiting === 0 && tgInWay.length === 0); };
    var tgWatch = function (targets, options, again) {
      if (!targets.length) return null;
      var first = !again;      /* an observer set up again keeps what the last one found until it reports */
      if (first) tgWaiting++;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var at = tgInWay.indexOf(entry.target);
          if (entry.isIntersecting && at < 0) tgInWay.push(entry.target);
          if (!entry.isIntersecting && at >= 0) tgInWay.splice(at, 1);
        });
        if (first) { first = false; tgWaiting--; }
        tgShow();
      }, options);
      targets.forEach(function (el) { io.observe(el); });
      return io;
    };
    tgWatch(tgBlocks, { threshold: 0 });
    var tgCorner = null;
    var tgWatchCorner = function () {
      var again = !!tgCorner;
      if (again) tgCorner.disconnect();
      var style = window.getComputedStyle(tg);
      var right = parseFloat(style.right) || 0, bottom = parseFloat(style.bottom) || 0, gap = 12;
      var w = doc.documentElement.clientWidth, h = window.innerHeight;
      var cut = function (n) { return '-' + Math.max(0, Math.round(n)) + 'px'; };
      tgCorner = tgWatch(tgControls, { threshold: 0, rootMargin: [cut(h - bottom - tg.offsetHeight - gap), cut(right - gap), cut(bottom - gap), cut(w - right - tg.offsetWidth - gap)].join(' ') }, again);
    };
    tgWatchCorner();
    if (tgControls.length) {
      var tgAsked = 0;
      window.addEventListener('resize', function () {
        window.clearTimeout(tgAsked);
        tgAsked = window.setTimeout(tgWatchCorner, 150);
      });
    }
  }

  /* contact form: check the fields, send in the background, and answer on the page.
     Without this script (or without fetch) the form still posts straight to its action address. */
  var form = doc.querySelector('[data-form]');
  if (form && window.fetch && window.FormData) {
    var fields = Array.prototype.slice.call(form.querySelectorAll('[data-error]'));
    var sendBtn = form.querySelector('[type="submit"]');
    var failLine = form.querySelector('[data-form-error]');
    var donePanel = form.querySelector('[data-form-done]');
    var sending = false;
    form.noValidate = true;

    var errorOf = function (el) { return doc.getElementById(el.getAttribute('aria-describedby')); };
    /* phone number.
       In the page it is one plain field, and it stays one if the country picker's files do not load: then any country's number is
       accepted as typed (an optional + first, then digits with spaces, hyphens and parentheses between them, at least 7 digits; the
       same rule is on the field as its pattern attribute, for the page without this script).
       Otherwise intl-tel-input (assets/vendor/intl-tel-input, fetched after the page has loaded so it never holds the page up) turns
       the field into a country picker and a digits-only number. Two hidden fields then carry what is sent:
       "phone", the full international number, and "country", the country's name. */
    /* international codes of five countries taken out of the picker (Nigeria, Somalia, Syria, Yemen, Lebanon): a number written with one of them is refused */
    var EXCLUDED_DIAL_CODES = ['234', '252', '963', '967', '961'];
    var phoneOk = function (value) {
      var text = value.trim();
      if (!/^\+?(?:[\s\-()]*\d){7,}[\s\-()]*$/.test(text)) return false;
      if (text.charAt(0) !== '+') return true;
      var digits = text.replace(/\D/g, '');
      return !EXCLUDED_DIAL_CODES.some(function (code) { return digits.indexOf(code) === 0; });
    };
    var phoneEl = form.querySelector('[data-phone]');
    var picker = null, phoneOut = null, countryOut = null;
    /* does the library hold the numbering rules of this country? */
    var knowsCountry = function (iso2) {
      try { return !!window.intlTelInput.utils.getExampleNumber(iso2, 'FIXED_LINE', 'E164'); } catch (err) { return false; }
    };
    /* the number as it stands: is it valid for the chosen country, and what is it in full?
       The library judges it by the country's own rules and drops a leading 0 where that country drops it (0812... with +62 becomes +62812...).
       For a country it has no rules for: 6 to 14 digits, any leading 0 dropped. */
    var phoneState = function () {
      var country = picker.getSelectedCountry();
      var digits = phoneEl.value.replace(/\D/g, '');
      var state = { ok: false, full: '', country: country ? country.name : '' };
      if (!digits || !country) return state;
      var judged = null;
      if (knowsCountry(country.iso2)) {
        try {
          judged = picker.isValidNumber();
          if (judged) { state.full = picker.getNumber(); judged = /^\+\d{7,15}$/.test(state.full); }
        } catch (err) { judged = null; }
      }
      if (judged === null) {
        var core = digits.replace(/^0+/, '');
        judged = core.length >= 6 && core.length <= 14;
        state.full = '+' + country.dialCode + core;
      }
      state.ok = judged;
      if (!judged) state.full = '';
      return state;
    };
    var check = function (el) {
      var bad;
      if (el === phoneEl && picker) {
        var state = phoneState();
        bad = !state.ok;
        phoneOut.value = state.full;
        countryOut.value = state.country;
      } else {
        bad = !el.value.trim() || !el.validity.valid || (el.type === 'tel' && !phoneOk(el.value));
      }
      var line = errorOf(el);
      if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      if (line) line.textContent = bad ? el.getAttribute('data-error') : '';
      return !bad;
    };
    fields.forEach(function (el) {
      var recheck = function () { if (el.getAttribute('aria-invalid') === 'true') check(el); };
      el.addEventListener('input', recheck);
      el.addEventListener('change', recheck);
      /* choosing another country can make the same digits right or wrong */
      if (el === phoneEl) el.addEventListener('countrychange', recheck);
    });

    /* the country the picker starts on: the region in the browser's language setting (en-GB gives the United Kingdom); Indonesia if it names none,
       or names a country that is not in the picker */
    var EXCLUDED_COUNTRIES = ['et', 'ru', 'ua', 'il', 'ps', 'ir', 'iq', 'kp', 'ng', 'so', 'sy', 'ye', 'lb'];
    var startCountry = function () {
      var known = {};
      window.intlTelInput.getAllCountries().forEach(function (c) { known[c.iso2] = true; });
      var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
      for (var i = 0; i < langs.length; i++) {
        var parts = String(langs[i]).split(/[-_]/);
        for (var j = 1; j < parts.length; j++) {
          var code = parts[j].toLowerCase();
          if (/^[a-z]{2}$/.test(code) && known[code]) return EXCLUDED_COUNTRIES.indexOf(code) === -1 ? code : 'id';
        }
      }
      return 'id';
    };
    var addPicker = function () {
      if (picker || !phoneEl || !window.intlTelInput) return;
      /* building the picker moves the field in the page, which would take the cursor out of it: wait until the visitor leaves it */
      if (doc.activeElement === phoneEl) {
        var later = function () { phoneEl.removeEventListener('blur', later); addPicker(); };
        phoneEl.addEventListener('blur', later);
        return;
      }
      var typed = phoneEl.value.trim();
      var before = { name: phoneEl.getAttribute('name'), pattern: phoneEl.getAttribute('pattern'), autocomplete: phoneEl.getAttribute('autocomplete'), inputmode: phoneEl.getAttribute('inputmode') };
      try {
        phoneEl.value = '';
        phoneEl.removeAttribute('pattern');
        phoneEl.setAttribute('autocomplete', 'tel-national');
        phoneEl.setAttribute('inputmode', 'numeric');
        picker = window.intlTelInput(phoneEl, {
          initialCountry: startCountry(),
          excludeCountries: EXCLUDED_COUNTRIES,
          separateDialCode: true,
          strictMode: true,
          strictRejectAnimation: false,
          formatAsYouType: false,
          placeholderNumberPolicy: 'OFF',
          allowedNumberTypes: null,
          uiTranslations: {
            selectedCountryAriaLabel: 'Country code: ${countryName} (${dialCode})',
            noCountrySelected: 'Country code',
            searchPlaceholder: 'Search countries'
          }
        });
        /* the visible field now holds only the national digits, so it is no longer sent itself */
        phoneEl.removeAttribute('name');
        phoneOut = doc.createElement('input');
        phoneOut.type = 'hidden';
        phoneOut.name = 'phone';
        countryOut = doc.createElement('input');
        countryOut.type = 'hidden';
        countryOut.name = 'country';
        form.appendChild(phoneOut);
        form.appendChild(countryOut);
        /* a number typed before the picker arrived is kept: one that starts with + also sets the country */
        if (typed) {
          if (typed.charAt(0) === '+') picker.setNumber(typed);
          else phoneEl.value = typed;
          phoneEl.value = phoneEl.value.replace(/\D/g, '');
        }
        /* digits only. The library already refuses anything else that is typed or pasted; a number the browser fills in by itself
           can still arrive with spaces or brackets. This runs after the library has read a leading + and set the country from it. */
        phoneEl.addEventListener('input', function () {
          if (picker && /\D/.test(phoneEl.value)) phoneEl.value = phoneEl.value.replace(/\D/g, '');
        });
        if (phoneEl.getAttribute('aria-invalid') === 'true') check(phoneEl);
      } catch (err) {
        /* the picker could not be built: back to the plain field */
        if (picker) { try { picker.destroy(); } catch (err2) { } }
        picker = null;
        if (phoneOut && phoneOut.parentNode) phoneOut.parentNode.removeChild(phoneOut);
        if (countryOut && countryOut.parentNode) countryOut.parentNode.removeChild(countryOut);
        Object.keys(before).forEach(function (k) { if (before[k] === null) phoneEl.removeAttribute(k); else phoneEl.setAttribute(k, before[k]); });
        phoneEl.value = typed;
      }
    };
    /* fetch the picker's stylesheet and script once: a moment after the page has loaded, or sooner if the form comes near the screen.
       The stylesheet goes in before the site's own, so the site's rules for it win. */
    var pickerAsked = false;
    var loadPicker = function () {
      if (pickerAsked || !phoneEl) return;
      pickerAsked = true;
      var mine = doc.querySelector('link[rel="stylesheet"][href*="site.css"]');
      if (!mine) return;
      var base = mine.href.replace(/site\.css(?:\?.*)?$/, 'vendor/intl-tel-input/');
      var waiting = 2;
      var arrived = function () { if (--waiting === 0) addPicker(); };
      var sheet = doc.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.href = base + 'css/intlTelInput.min.css';
      sheet.onload = arrived;
      mine.parentNode.insertBefore(sheet, mine);
      var script = doc.createElement('script');
      script.src = base + 'js/intlTelInputWithUtils.min.js';
      script.async = true;
      script.onload = arrived;
      doc.head.appendChild(script);
    };
    if (phoneEl) {
      var whenQuiet = function () { if (window.requestIdleCallback) window.requestIdleCallback(loadPicker, { timeout: 2000 }); else setTimeout(loadPicker, 400); };
      if (doc.readyState === 'complete') whenQuiet(); else window.addEventListener('load', whenQuiet);
      if (hasIO) {
        var nearForm = new IntersectionObserver(function (entries) {
          if (entries.some(function (entry) { return entry.isIntersecting; })) { nearForm.disconnect(); loadPicker(); }
        }, { rootMargin: '800px 0px' });
        nearForm.observe(form);
      }
    }

    var finish = function (ok) {
      sending = false;
      form.classList.remove('is-sending');
      form.removeAttribute('aria-busy');
      sendBtn.disabled = false;
      if (ok) {
        form.style.minHeight = form.offsetHeight + 'px';
        donePanel.querySelector('p').textContent = donePanel.getAttribute('data-text');
        form.classList.add('is-sent');
        donePanel.focus({ preventScroll: true });
      } else {
        failLine.textContent = failLine.getAttribute('data-text');
      }
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      var firstBad = null;
      fields.forEach(function (el) { if (!check(el) && !firstBad) firstBad = el; });
      if (firstBad) { firstBad.focus(); return; }
      sending = true;
      failLine.textContent = '';
      form.classList.add('is-sending');
      form.setAttribute('aria-busy', 'true');
      var body = new FormData(form);
      sendBtn.disabled = true;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 20000);
      fetch(form.action, { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined })
        // a reply from the server that is not a yes (for example a spam check it wants to show) falls back to the plain form post,
        // so a message is never lost to the background send; only a dead connection shows the error line
        .then(function (res) { if (res.ok) finish(true); else form.submit(); }, function () { finish(false); })
        .then(function () { if (timer) clearTimeout(timer); });
    });
  }

  /* scroll motion. All of it runs on the scroll-craft engine (assets/scrollcraft.js, loaded before this file and not edited): the engine reads the
     scroll position once per frame and gives every element marked data-sc-act its progress as --sc-p; site.css turns that into movement.
     This block only starts and stops the engine. It never touches a video's playback.
     - wide screen with a mouse (1024px and up): full movement.
     - phones and tablets: half the movement.
     - reduced motion, or the engine file missing: nothing starts; the page is still, with everything in place.
     The "who this is for" section is the one pinned act. whoPin.sync (above) decides whether it is pinned and how far its cards travel;
     here the engine is started again when that switches on or off, and given the new distance when only the distance changed. */
  var SC = window.ScrollCraft;
  var motionMQ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)');
  var wideMQ = window.matchMedia && window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  if (SC && SC.mount && motionMQ && wideMQ && window.requestAnimationFrame) {
    var engine = null, mode = '', pinKey = '';
    var wanted = function () {
      if (!motionMQ.matches) return 'off';
      return wideMQ.matches ? 'full' : 'lite';
    };
    var start = function (next) {
      mode = next;
      pinKey = whoPin ? whoPin.sync(mode !== 'off') : '';
      if (mode === 'off') return;
      root.classList.toggle('sc-full', mode === 'full');
      engine = SC.mount(doc);
    };
    var stop = function () {
      if (engine) { engine.destroy(); engine = null; }
      root.classList.remove('sc-full');
    };
    /* anything that changes the page's layout (window size, the font arriving, a quote opened, the form's answer):
       switch mode if needed, otherwise have the engine measure again */
    var motionWaiting = false;
    var refresh = function () {
      motionWaiting = false;
      var next = wanted();
      var key = whoPin ? whoPin.sync(next !== 'off') : '';
      if (next !== mode || !key !== !pinKey) { stop(); start(next); return; }
      if (key !== pinKey && engine) {
        engine.acts.forEach(function (a) { if (a.el === whoPin.el) a.span = whoPin.span(); });
      }
      pinKey = key;
      if (engine) engine.layout();
    };
    var askRefresh = function () {
      if (motionWaiting) return;
      motionWaiting = true;
      window.requestAnimationFrame(refresh);
    };
    start(wanted());
    window.addEventListener('resize', askRefresh);
    window.addEventListener('load', askRefresh);
    [motionMQ, wideMQ].forEach(function (mq) {
      if (mq.addEventListener) mq.addEventListener('change', askRefresh);
      else if (mq.addListener) mq.addListener(askRefresh);
    });
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(askRefresh);
    var mainEl = doc.getElementById('main');
    if (mainEl && 'ResizeObserver' in window) new ResizeObserver(askRefresh).observe(mainEl);
  }

  /* page background video (home page). The still picture comes from the stylesheet and is all that phones, tablets, reduced
     motion and data saver ever load. On wide mouse screens the video is fetched once the page has finished loading and is laid
     over the still on the very frame the still was taken from (data-start), so nothing jumps.
     The video never plays. It rests on a frame, and this block alone moves it, by setting its currentTime from the speed of the scroll:
     down runs it forward, up runs it backward, faster scrolling runs it faster, and when the scrolling stops it eases to a stop.
     It goes round at both ends. One requestAnimationFrame loop does this; it starts on a scroll and ends when the film is still again.
     The scroll engine does not touch the video: it only gives .pagebg its progress, which the stylesheet uses for the slow drift. */
  var pageBg = doc.querySelector('[data-pagebg]');
  var bgClip = pageBg && pageBg.querySelector('video');
  if (bgClip && window.matchMedia && window.fetch && window.URL && window.requestAnimationFrame) {
    var bgWide = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
    var bgCalm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var bgSaver = !!(navigator.connection && navigator.connection.saveData);
    var bgStart = parseFloat(bgClip.getAttribute('data-start')) || 0;
    var bgFps = parseFloat(bgClip.getAttribute('data-fps')) || 25;
    var BG_PER_PX = 1 / 900;   /* film seconds per pixel scrolled: normal speed at a scroll of 900px a second */
    var BG_MAX = 3;            /* top speed, three times normal, so a jump down the page does not turn into a flicker */
    var BG_EASE = 180;         /* how closely the film follows the scroll, in ms. After the scroll stops, the last frames come over the next 300 to 500ms, each later than the one before */
    var BG_REST = 0.05;        /* below this speed the film has less than a quarter of a frame left to travel: it counts as still */
    var bgAsked = false, bgReady = false;
    var bgFrames = 0;   /* frames in the file */
    var bgAt = 0;       /* where the film stands, in frames, with a fraction */
    var bgShown = -1;   /* the frame last asked of the video */
    var bgRate = 0;     /* its speed now: 1 is normal speed forward, -1 normal speed backward */
    var bgTick = 0;     /* the running animation frame, 0 when the loop is stopped */
    var bgY = 0, bgT = 0;
    var bgWanted = function () {
      return !bgSaver && bgWide.matches && !bgCalm.matches;
    };
    var bgFrame = function (now) {
      bgTick = 0;
      if (!bgReady || !bgWanted()) { bgRate = 0; return; }
      var dt = now - bgT;
      if (!(dt > 0)) dt = 16;
      if (dt > 100) dt = 100;
      bgT = now;
      var y = window.pageYOffset;
      var moved = y - bgY;
      bgY = y;
      var want = Math.max(-BG_MAX, Math.min(BG_MAX, moved * BG_PER_PX * 1000 / dt));
      bgRate += (want - bgRate) * (1 - Math.exp(-dt / BG_EASE));
      /* at rest: stop the loop. The next scroll starts it again. */
      if (moved === 0 && Math.abs(bgRate) < BG_REST) { bgRate = 0; return; }
      bgAt = (((bgAt + bgRate * bgFps * dt / 1000) % bgFrames) + bgFrames) % bgFrames;
      var frame = Math.floor(bgAt);
      /* one seek at a time: if the last one is still being drawn, this frame is skipped and the next tick asks for where the film is by then */
      if (frame !== bgShown && !bgClip.seeking) {
        bgShown = frame;
        try { bgClip.currentTime = (frame + 0.5) / bgFps; } catch (err) { }
      }
      bgTick = window.requestAnimationFrame(bgFrame);
    };
    var bgWake = function () {
      if (bgTick || !bgReady || !bgWanted()) return;
      bgT = (window.performance && window.performance.now ? window.performance.now() : Date.now()) - 16;
      bgTick = window.requestAnimationFrame(bgFrame);
    };
    /* the whole file is fetched into memory first, so stepping never waits for the network */
    var bgLoad = function () {
      if (bgAsked) return;
      bgAsked = true;
      var file = '';
      [].some.call(bgClip.querySelectorAll('source[data-src]'), function (s) {
        if (!bgClip.canPlayType(s.getAttribute('type') || '')) return false;
        file = s.getAttribute('data-src');
        return true;
      });
      if (!file) return;
      window.fetch(file).then(function (res) {
        if (!res.ok) throw new Error('background video ' + res.status);
        return res.blob();
      }).then(function (blob) {
        bgClip.preload = 'auto';
        bgClip.src = window.URL.createObjectURL(blob);
        bgClip.load();
      }).catch(function () { /* the still picture stays */ });
    };
    var bgSync = function () {
      if (!bgWanted()) {
        bgClip.classList.remove('is-on');
        bgRate = 0;
        if (bgTick) { window.cancelAnimationFrame(bgTick); bgTick = 0; }
        return;
      }
      if (!bgAsked) { bgLoad(); return; }
      if (bgReady) { bgY = window.pageYOffset; bgClip.classList.add('is-on'); }
    };
    bgClip.muted = true;
    bgClip.addEventListener('loadedmetadata', function () {
      bgFrames = Math.max(1, Math.round(bgClip.duration * bgFps));
      bgAt = Math.min(bgFrames - 1, Math.max(0, Math.round(bgStart * bgFps)));
      bgShown = bgAt;
      try { bgClip.currentTime = (bgShown + 0.5) / bgFps; } catch (err) { }
    });
    /* the first frame is drawn: the same picture as the still, so the video can take over from it */
    bgClip.addEventListener('seeked', function () {
      if (bgReady) return;
      bgReady = true;
      bgSync();
    });
    window.addEventListener('scroll', bgWake, { passive: true });
    if (doc.readyState === 'complete') bgSync();
    else window.addEventListener('load', bgSync);
    [bgWide, bgCalm].forEach(function (mq) {
      if (mq.addEventListener) mq.addEventListener('change', bgSync);
      else if (mq.addListener) mq.addListener(bgSync);
    });
  }
})();
