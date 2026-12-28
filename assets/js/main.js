/* ============================================================
   Shaurya Pratap Rai — Portfolio interactions
   ============================================================ */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Stagger helper: rows reveal one after another ---------- */
  function addStagger(selector) {
    var items = document.querySelectorAll(selector);
    Array.prototype.forEach.call(items, function (el, i) {
      if (el.classList.contains('reveal')) return;
      el.classList.add('reveal');
      el.style.setProperty('--d', String(Math.min(i, 5)));
    });
  }
  addStagger('.timeline__row');
  addStagger('.contact__links li');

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
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Mobile menu ---------- */
  var navToggle = document.getElementById('navToggle');
  var navLinks = document.getElementById('navLinks');

  function closeMenu() {
    if (!navLinks) return;
    navLinks.classList.remove('is-open');
    if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var open = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });

    navLinks.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) closeMenu();
    });

    document.addEventListener('click', function (e) {
      if (!navLinks.contains(e.target) && !navToggle.contains(e.target)) closeMenu();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navLinks.classList.contains('is-open')) {
        closeMenu();
        navToggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) closeMenu();
    });
  }

  /* ---------- Section geometry: scroll progress, rail + nav active state ---------- */
  var scrollBar = document.getElementById('scrollBar');
  var nav = document.getElementById('nav');
  var toTop = document.getElementById('toTop');
  var toTopRing = document.getElementById('toTopRing');
  var RING_C = 2 * Math.PI * 20;

  if (toTopRing) {
    toTopRing.style.strokeDasharray = RING_C.toFixed(2);
    toTopRing.style.strokeDashoffset = RING_C.toFixed(2);
  }

  var sections = ['work', 'stack', 'practice', 'background', 'contact']
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);
  var indexLinks = Array.prototype.slice.call(
    document.querySelectorAll('.rail__index a, .nav__links a')
  );
  var sectionTops = [];
  var currentActive = null;

  function measure() {
    var y = window.scrollY || window.pageYOffset || 0;
    sectionTops = sections.map(function (s) {
      return s.getBoundingClientRect().top + y;
    });
  }

  function updateActive(top) {
    if (!sections.length) return;
    var probe = top + window.innerHeight * 0.32;
    var active = sections[0].id;

    for (var i = 0; i < sections.length; i++) {
      if (sectionTops[i] <= probe) active = sections[i].id;
    }

    // The last section wins when the page is scrolled to the bottom.
    if (window.innerHeight + top >= document.documentElement.scrollHeight - 4) {
      active = sections[sections.length - 1].id;
    }

    if (active === currentActive) return;
    currentActive = active;

    indexLinks.forEach(function (link) {
      var on = link.getAttribute('href') === '#' + active;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function updateScroll() {
    var top = window.scrollY || document.documentElement.scrollTop || 0;
    var doc = document.documentElement;
    var max = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0) - window.innerHeight;
    var pct = max > 0 ? Math.min(Math.max(top / max, 0), 1) : 0;

    if (scrollBar) scrollBar.style.width = (pct * 100).toFixed(2) + '%';
    if (nav) nav.classList.toggle('is-stuck', top > 24);

    if (toTop) {
      var show = top > Math.max(520, window.innerHeight * 0.7);
      toTop.classList.toggle('is-visible', show);
      if (toTopRing) toTopRing.style.strokeDashoffset = (RING_C * (1 - pct)).toFixed(2);
    }

    updateActive(top);
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      updateScroll();
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); onScroll(); });
  window.addEventListener('load', function () { measure(); onScroll(); });
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    document.fonts.ready.then(function () { measure(); onScroll(); });
  }
  if ('ResizeObserver' in window) {
    var sizeObserver = new ResizeObserver(function () { measure(); onScroll(); });
    sizeObserver.observe(document.body);
  }
  measure();
  updateScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Hero pointer parallax (desktop pointers only) ---------- */
  var hero = document.querySelector('.hero');
  var portrait = document.querySelector('.portrait');
  var schematic = document.querySelector('.schematic');

  if (hero && portrait && schematic && finePointer && !reduced) {
    var par = { tx: 0, ty: 0, cx: 0, cy: 0, raf: null };

    var parStep = function () {
      par.cx += (par.tx - par.cx) * 0.14;
      par.cy += (par.ty - par.cy) * 0.14;
      portrait.style.setProperty('--par-x', (par.cx * 5).toFixed(2) + 'px');
      portrait.style.setProperty('--par-y', (par.cy * 4).toFixed(2) + 'px');
      schematic.style.setProperty('--par-x', (par.cx * -4).toFixed(2) + 'px');
      schematic.style.setProperty('--par-y', (par.cy * -3).toFixed(2) + 'px');
      if (Math.abs(par.tx - par.cx) > 0.002 || Math.abs(par.ty - par.cy) > 0.002) {
        par.raf = requestAnimationFrame(parStep);
      } else {
        par.raf = null;
      }
    };

    var parKick = function () {
      if (!par.raf) par.raf = requestAnimationFrame(parStep);
    };

    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      par.tx = Math.max(-0.5, Math.min(0.5, x)) * 2;
      par.ty = Math.max(-0.5, Math.min(0.5, y)) * 2;
      parKick();
    });

    hero.addEventListener('pointerleave', function () {
      par.tx = 0;
      par.ty = 0;
      parKick();
    });
  }

  /* ---------- Pointer spotlight on cards ---------- */
  if (window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.principle, .also__item, .stack__col, .contact').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
      });
    });
  }

  /* ---------- Animated counters ---------- */
  function formatNumber(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function animateCount(el) {
    var target = parseFloat(el.dataset.count);
    var duration = 1400;
    var start = null;

    function step(ts) {
      if (start === null) start = ts;
      var progress = Math.min((ts - start) / duration, 1);
      var eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      el.textContent = formatNumber(target * eased);
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = formatNumber(target);
    }
    requestAnimationFrame(step);
  }

  var counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      counters.forEach(function (el) { el.textContent = formatNumber(parseFloat(el.dataset.count)); });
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

  /* ---------- Chess stats (FIDE + Chess.com, refreshed by a scheduled job) ---------- */
  var STATS_URL = 'assets/data/chess-stats.json';

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el && value !== null && value !== undefined && value !== '') {
      el.textContent = value;
    }
  }

  function thousands(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function setBar(id, rating) {
    var el = document.getElementById(id);
    var n = parseFloat(rating);
    if (!el || !isFinite(n)) return;
    var v = Math.max(0, Math.min(1, n / 2000));
    el.style.setProperty('--v', v.toFixed(3));
  }

  function stamp(value) {
    var when = new Date(value);
    if (isNaN(when)) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var day = when.getUTCDate();
    return day + ' ' + months[when.getUTCMonth()] + ' ' + when.getUTCFullYear() +
      ', ' + String(when.getUTCHours()).padStart(2, '0') + ':' +
      String(when.getUTCMinutes()).padStart(2, '0') + ' UTC';
  }

  fetch(STATS_URL)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.fide || !data.chesscom) return;

      var fide = data.fide;
      var cc = data.chesscom;

      setText('fideRapid', fide.rapid);
      setText('fideRapidNote', fide.rapidPeak ? 'peak ' + fide.rapidPeak : '');
      setText('fideBlitz', fide.blitz);
      setText('fideBlitzNote', fide.blitzPeak ? 'peak ' + fide.blitzPeak : '');
      setText('ccPeak', cc.peak);
      setText('ccPeakNote', cc.games ? thousands(cc.games) + ' games' : '');
      setText('ccBlitzPeak', cc.peakBlitz);
      setText('ccBlitzNote', cc.peakBullet ? 'bullet peak ' + cc.peakBullet : '');
      setText('fideSince', fide.firstPeriodYear);

      setBar('fideRapidBar', fide.rapid);
      setBar('fideBlitzBar', fide.blitz);
      setBar('ccPeakBar', cc.peak);
      setBar('ccBlitzBar', cc.peakBlitz);

      if (data.updated) {
        setText('statsStamp',
          'FIDE and Chess.com figures refresh automatically \u2014 checked ' + stamp(data.updated) + '.');
      }
    })
    .catch(function () {
      // The static numbers in the markup stay put when the fetch fails.
    });

  /* ---------- GitHub data (repositories + commits, refreshed by a scheduled job) ---------- */
  var GITHUB_URL = 'assets/data/github-stats.json';

  function day(value) {
    var when = new Date(value);
    if (isNaN(when)) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return when.getUTCDate() + ' ' + months[when.getUTCMonth()] +
      ' ' + when.getUTCFullYear();
  }

  function repoItem(repo) {
    var li = document.createElement('li');
    li.className = 'repos__item';

    var link = document.createElement('a');
    link.className = 'repos__name';
    link.href = repo.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = repo.name;

    var meta = document.createElement('p');
    meta.className = 'repos__meta';

    if (repo.language) {
      var lang = document.createElement('span');
      lang.className = 'repos__lang';
      lang.textContent = repo.language;
      meta.appendChild(lang);
    }

    var stars = document.createElement('span');
    stars.className = 'repos__stars';
    stars.textContent = '\u2605 ' + repo.stars;
    meta.appendChild(stars);

    var pushed = document.createElement('span');
    pushed.className = 'repos__date';
    pushed.textContent = day(repo.pushedAt);
    meta.appendChild(pushed);

    li.appendChild(link);

    if (repo.description) {
      var desc = document.createElement('p');
      desc.className = 'repos__desc';
      desc.textContent = repo.description;
      li.appendChild(desc);
    }

    li.appendChild(meta);
    return li;
  }

  function commitItem(commit) {
    var li = document.createElement('li');
    li.className = 'activity__item';

    var repo = document.createElement('span');
    repo.className = 'activity__repo';
    repo.textContent = commit.repo;

    var msg = document.createElement('span');
    msg.className = 'activity__msg';
    msg.textContent = commit.msg;

    var date = document.createElement('span');
    date.className = 'activity__date';
    date.textContent = String(commit.date).slice(0, 10);

    li.appendChild(repo);
    li.appendChild(msg);
    li.appendChild(date);
    return li;
  }

  var repoList = document.getElementById('repoList');
  var repoNote = document.getElementById('repoNote');
  var commitFeed = document.getElementById('commitFeed');
  var commitNote = document.getElementById('commitNote');

  fetch(GITHUB_URL)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data) return;

      if (repoList && data.repos && data.repos.length) {
        repoList.innerHTML = '';
        data.repos.forEach(function (repo) {
          repoList.appendChild(repoItem(repo));
        });
      }

      if (commitFeed && data.commits && data.commits.length) {
        commitFeed.innerHTML = '';
        data.commits.forEach(function (commit) {
          commitFeed.appendChild(commitItem(commit));
        });
      }

      setText('repoCount', data.publicRepos);
      setText('joinedYear', data.joinedYear);

      if (data.updated) {
        if (commitNote) {
          commitNote.textContent = 'Live from the GitHub API \u2014 checked ' +
            stamp(data.updated);
        }
        if (repoNote) {
          repoNote.textContent = thousands(data.totalStars) +
            ' stars \u2014 checked ' + stamp(data.updated);
        }
      }
    })
    .catch(function () {
      // The static markup stays put when the fetch fails.
    });

  /* ---------- Local time in Lucknow ---------- */
  var clockEl = document.getElementById('istClock');

  function updateClock() {
    if (!clockEl) return;
    try {
      var time = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).format(new Date());
      clockEl.textContent = '\u00b7 ' + time + ' IST';
    } catch (err) {
      // Older engines simply keep the label empty.
    }
  }
  if (clockEl) {
    updateClock();
    setInterval(updateClock, 30000);
  }

  /* ---------- Copy email address ---------- */
  var copyBtn = document.getElementById('copyEmail');

  if (copyBtn) {
    var copyLabel = copyBtn.textContent;
    var copyReset = null;

    var legacyCopy = function (text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    };

    var showCopyResult = function (ok) {
      copyBtn.textContent = ok ? 'Copied' : 'Copy failed';
      copyBtn.classList.toggle('is-copied', ok);
      if (copyReset) clearTimeout(copyReset);
      copyReset = setTimeout(function () {
        copyBtn.textContent = copyLabel;
        copyBtn.classList.remove('is-copied');
      }, 1900);
    };

    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-email') || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { showCopyResult(true); },
          function () { showCopyResult(legacyCopy(text)); }
        );
      } else {
        showCopyResult(legacyCopy(text));
      }
    });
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
      ) || 68;

      var top = target.getBoundingClientRect().top + window.scrollY - navH - 14;
      window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
    });
  });
})();
