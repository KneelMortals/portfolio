/* ============================================================
   Shaurya Pratap Rai — Portfolio interactions
   ============================================================ */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Scroll progress + sticky nav ---------- */
  var scrollBar = document.getElementById('scrollBar');
  var nav = document.getElementById('nav');

  function onScroll() {
    var top = window.scrollY || document.documentElement.scrollTop;
    var height = document.documentElement.scrollHeight - window.innerHeight;
    var pct = height > 0 ? (top / height) * 100 : 0;

    if (scrollBar) scrollBar.style.width = pct.toFixed(2) + '%';
    if (nav) nav.classList.toggle('is-stuck', top > 40);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var navToggle = document.getElementById('navToggle');
  var navLinks = document.getElementById('navLinks');

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var open = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });

    navLinks.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        navLinks.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('click', function (e) {
      if (!navLinks.contains(e.target) && !navToggle.contains(e.target)) {
        navLinks.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = document.querySelectorAll('.reveal');

  revealEls.forEach(function (el) {
    if (el.dataset.delay) el.style.setProperty('--d', el.dataset.delay);
  });

  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -60px 0px' });

    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Typewriter ---------- */
  var typedEl = document.getElementById('typed');
  var phrases = [
    'Software Engineer · Flutter',
    'Firebase Backend Developer',
    'Firestore Security Rules Author',
    'FIDE Rated Chess Player',
    'B.Tech CSE Student'
  ];

  if (typedEl) {
    if (reduced) {
      typedEl.textContent = phrases[0];
    } else {
      var pIndex = 0;
      var cIndex = 0;
      var deleting = false;

      function typeLoop() {
        var current = phrases[pIndex];

        if (!deleting) {
          cIndex++;
          typedEl.textContent = current.slice(0, cIndex);
          if (cIndex === current.length) {
            deleting = true;
            return setTimeout(typeLoop, 1900);
          }
          return setTimeout(typeLoop, 78);
        }

        cIndex--;
        typedEl.textContent = current.slice(0, cIndex);
        if (cIndex === 0) {
          deleting = false;
          pIndex = (pIndex + 1) % phrases.length;
          return setTimeout(typeLoop, 340);
        }
        return setTimeout(typeLoop, 42);
      }
      setTimeout(typeLoop, 500);
    }
  }

  /* ---------- Animated counters ---------- */
  function animateCount(el) {
    var target = parseFloat(el.dataset.count);
    var decimals = parseInt(el.dataset.decimal || '0', 10);
    var duration = 1500;
    var start = null;

    function step(ts) {
      if (start === null) start = ts;
      var progress = Math.min((ts - start) / duration, 1);
      // easeOutExpo
      var eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      el.textContent = (target * eased).toFixed(decimals);
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = target.toFixed(decimals);
    }
    requestAnimationFrame(step);
  }

  var counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      counters.forEach(function (el) {
        var d = parseInt(el.dataset.decimal || '0', 10);
        el.textContent = parseFloat(el.dataset.count).toFixed(d);
      });
    } else {
      var countObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            countObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.6 });
      counters.forEach(function (el) { countObserver.observe(el); });
    }
  }

  /* ---------- Rating rings ---------- */
  var rings = document.querySelectorAll('.rating-card__ring');
  function fillRing(el) {
    var ring = el.querySelector('.ring__fg');
    if (!ring) return;
    var value = parseFloat(el.dataset.ring);
    var max = parseFloat(el.dataset.max || '2000');
    var circumference = 2 * Math.PI * 52;
    var offset = circumference - (value / max) * circumference;
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = offset;
  }
  if (rings.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      rings.forEach(fillRing);
    } else {
      var ringObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            fillRing(entry.target);
            ringObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });
      rings.forEach(function (el) { ringObserver.observe(el); });
    }
  }

  /* ---------- Hero chess board ---------- */
  var boardGrid = document.getElementById('boardGrid');
  if (boardGrid) {
    for (var i = 0; i < 64; i++) {
      var cell = document.createElement('span');
      boardGrid.appendChild(cell);
    }
    var cells = boardGrid.querySelectorAll('span');

    if (!reduced) {
      // A knight wandering the board, leaving a fading trail.
      var knight = document.createElement('span');
      knight.textContent = '♞';
      knight.style.cssText =
        'position:absolute;display:grid;place-items:center;font-size:clamp(18px,3.4vw,34px);' +
        'color:#b98b12;text-shadow:0 0 3px rgba(255,255,255,.95), 0 0 10px rgba(24,28,60,.55), 0 2px 0 rgba(24,28,60,.35);pointer-events:none;' +
        'transition:transform .55s cubic-bezier(.22,1,.36,1);z-index:3';
      boardGrid.style.position = 'relative';
      boardGrid.appendChild(knight);

      var kr = 0, kc = 0;
      var trail = [];
      var moves = [
        [1, 2], [2, 1], [2, -1], [1, -2],
        [-1, -2], [-2, -1], [-2, 1], [-1, 2]
      ];

      function placeKnight() {
        var size = boardGrid.clientWidth / 8;
        knight.style.transform =
          'translate(' + (kc * size + size / 2 - knight.offsetWidth / 2) + 'px,' +
          (kr * size + size / 2 - knight.offsetHeight / 2) + 'px)';
      }

      function knightStep() {
        var options = moves.filter(function (m) {
          var r = kr + m[0], c = kc + m[1];
          return r >= 0 && r < 8 && c >= 0 && c < 8;
        });
        if (!options.length) { kr = 3; kc = 3; }
        else {
          var pick = options[Math.floor(Math.random() * options.length)];
          kr += pick[0];
          kc += pick[1];
        }

        trail.forEach(function (t) { t.el.classList.remove('lit'); });
        trail = trail.slice(-4);

        var lit = cells[kr * 8 + kc];
        if (lit) lit.classList.add('lit');
        trail.push({ el: lit });

        placeKnight();
        setTimeout(knightStep, 900);
      }

      window.addEventListener('resize', placeKnight);
      setTimeout(function () { placeKnight(); knightStep(); }, 400);
    } else {
      var litCell = cells[27];
      if (litCell) litCell.classList.add('lit');
    }
  }

  /* ---------- Live GitHub stats ---------- */
  var strip = document.querySelector('.github-strip');
  var REPO_COUNT = 'https://api.github.com/users/KneelMortals/repos?per_page=100';

  if (strip && !reduced) {
    fetch(REPO_COUNT)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (repos) {
        if (!repos || !repos.length) return;
        var totalStars = repos.reduce(function (sum, r) {
          return sum + (r.stargazers_count || 0);
        }, 0);

        var numEl = strip.querySelector('.github-strip__num');
        var labelEl = strip.querySelector('.github-strip__label');
        if (!numEl || !labelEl) return;

        numEl.textContent = String(repos.length);
        labelEl.textContent = 'Public repositories';

        // Surface stars only when there is something worth showing.
        if (totalStars > 0) {
          var starItem = document.createElement('div');
          starItem.className = 'github-strip__item';
          var starNum = document.createElement('span');
          starNum.className = 'github-strip__num';
          starNum.textContent = String(totalStars);
          var starLabel = document.createElement('span');
          starLabel.className = 'github-strip__label';
          starLabel.textContent = 'GitHub stars';
          starItem.appendChild(starNum);
          starItem.appendChild(starLabel);
          strip.insertBefore(starItem, strip.querySelector('.github-strip__cta'));
        }
      })
      .catch(function () { /* offline: keep the static numbers */ });
  }

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Smooth anchor scroll with nav offset ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var id = link.getAttribute('href');
      if (!id || id === '#') return;
      var target = document.querySelector(id);
      if (!target) return;

      e.preventDefault();
      var navH = parseInt(
        getComputedStyle(document.documentElement).getPropertyValue('--nav-h'),
        10
      ) || 76;

      var top = target.getBoundingClientRect().top + window.scrollY - navH - 12;
      window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
    });
  });
})();
