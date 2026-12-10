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
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Animated counters ---------- */
  function animateCount(el) {
    var target = parseFloat(el.dataset.count);
    var duration = 1400;
    var start = null;

    function step(ts) {
      if (start === null) start = ts;
      var progress = Math.min((ts - start) / duration, 1);
      var eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      el.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    requestAnimationFrame(step);
  }

  var counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      counters.forEach(function (el) { el.textContent = el.dataset.count; });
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

  /* ---------- Rail: highlight the section in view ---------- */
  var railLinks = Array.prototype.slice.call(document.querySelectorAll('.rail__index a'));
  var railTargets = railLinks
    .map(function (link) {
      return document.querySelector(link.getAttribute('href'));
    })
    .filter(Boolean);

  function updateRail() {
    if (!railTargets.length) return;
    var probe = window.scrollY + window.innerHeight * 0.32;
    var activeIndex = 0;

    railTargets.forEach(function (section, i) {
      if (section.offsetTop <= probe) activeIndex = i;
    });

    // The last section wins when the page is scrolled to the bottom.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      activeIndex = railTargets.length - 1;
    }

    railLinks.forEach(function (link, i) {
      link.classList.toggle('is-active', i === activeIndex);
    });
  }

  if (railLinks.length) {
    window.addEventListener('scroll', updateRail, { passive: true });
    window.addEventListener('resize', updateRail);
    updateRail();
  }

  /* ---------- Live commit feed (GitHub API) ---------- */
  var feed = document.getElementById('commitFeed');
  var feedNote = document.getElementById('commitNote');

  var EVENTS_URL = 'https://api.github.com/users/KneelMortals/events/public?per_page=60';

  if (feed) {
    fetch(EVENTS_URL)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (events) {
        if (!events || !events.length) return;

        var commits = [];
        events.forEach(function (event) {
          if (event.type !== 'PushEvent') return;
          var payload = event.payload || {};
          var list = payload.commits || [];
          list.forEach(function (commit) {
            commits.push({
              repo: (payload.repo && payload.repo.name) || '',
              msg: (commit.message || '').split('\n')[0],
              date: (commit.author && commit.author.date) || event.created_at
            });
          });
        });

        if (!commits.length) return;

        // Newest first, then take the three most recent.
        commits.sort(function (a, b) {
          return new Date(b.date) - new Date(a.date);
        });
        commits = commits.slice(0, 3);

        feed.innerHTML = '';
        commits.forEach(function (c) {
          var li = document.createElement('li');
          li.className = 'activity__item';

          var repo = document.createElement('span');
          repo.className = 'activity__repo';
          repo.textContent = c.repo.replace('KneelMortals/', '');

          var msg = document.createElement('span');
          msg.className = 'activity__msg';
          msg.textContent = c.msg;

          var date = document.createElement('span');
          date.className = 'activity__date';
          date.textContent = String(c.date).slice(0, 10);

          li.appendChild(repo);
          li.appendChild(msg);
          li.appendChild(date);
          feed.appendChild(li);
        });

        if (feedNote) feedNote.textContent = 'Live from the GitHub API';
      })
      .catch(function () {
        if (feedNote) feedNote.textContent = 'Last pushed 2026-12-08';
      });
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
      setText('fideGames', fide.games);
      setText('fideGamesNote', fide.firstPeriodYear ? 'since ' + fide.firstPeriodYear : '');
      setText('fideSince', fide.firstPeriodYear);

      if (data.updated) {
        setText('statsStamp',
          'FIDE and Chess.com figures refresh automatically \u2014 checked ' + stamp(data.updated) + '.');
      }
    })
    .catch(function () {
      // The static numbers in the markup stay put when the fetch fails.
    });

  /* ---------- Latest repositories (GitHub, refreshed by a scheduled job) ---------- */
  var REPOS_URL = 'assets/data/github-stats.json';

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
    stars.textContent = '★ ' + repo.stars;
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

  var repoList = document.getElementById('repoList');
  var repoNote = document.getElementById('repoNote');

  if (repoList) {
    fetch(REPOS_URL)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.repos || !data.repos.length) return;

        repoList.innerHTML = '';
        data.repos.forEach(function (repo) {
          repoList.appendChild(repoItem(repo));
        });

        setText('repoCount', data.publicRepos);
        setText('joinedYear', data.joinedYear);

        if (repoNote && data.updated) {
          repoNote.textContent = 'Live from the GitHub API — checked ' +
            stamp(data.updated);
        }
      })
      .catch(function () {
        // The static markup stays put when the fetch fails.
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
