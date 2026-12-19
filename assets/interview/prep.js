/* 지원 자료 — /interview/prep/
 *
 * Opens the payload `_plugins/interview_applications.rb` seals: one entry per
 * application, holding its meta.yml, a slide deck and cover letter as whole HTML
 * documents, and its other files as HTML the build rendered from Markdown. A
 * list opens first; a tab is shown only when its file exists.
 * Nothing is stored, the passphrase included.
 */
(function () {
  'use strict';

  var SLIDE_W = 1280;
  var SLIDE_H = 720;
  var SLIDE_GAP = 16;
  var LINK_STRIP = 40;   // page px under each slide for its 스크립트 link

  var el = {
    payload: document.getElementById('iv-payload'),
    lock: document.getElementById('iv-lock'),
    form: document.getElementById('iv-form'),
    pass: document.getElementById('iv-pass'),
    unlock: document.getElementById('iv-unlock'),
    msg: document.getElementById('iv-lock-msg'),
    app: document.getElementById('am-app'),
    label: document.getElementById('am-label'),
    list: document.getElementById('am-list'),
    listTitle: document.getElementById('am-list-title'),
    filters: document.getElementById('am-filters'),
    count: document.getElementById('am-count'),
    groups: document.getElementById('am-groups'),
    detail: document.getElementById('am-detail'),
    detailTitle: document.getElementById('am-detail-title'),
    toList: document.getElementById('am-to-list'),
    letter: document.getElementById('am-letter-frame'),
    frame: document.getElementById('am-deck-frame'),
    print: document.getElementById('am-print'),
    tabs: Array.prototype.slice.call(document.querySelectorAll('.am-tab')),
    panels: {
      overview: document.getElementById('am-overview'),
      posting: document.getElementById('am-posting'),
      research: document.getElementById('am-research'),
      application: document.getElementById('am-application'),
      letter: document.getElementById('am-letter'),
      notes: document.getElementById('am-notes'),
      deck: document.getElementById('am-deck'),
      script: document.getElementById('am-script'),
      qna: document.getElementById('am-qna'),
      glossary: document.getElementById('am-glossary')
    },
    back: document.getElementById('am-back'),
    deckWrap: document.getElementById('am-deck-wrap')
  };

  /* Panels the build rendered from Markdown. */
  var DOCS = ['posting', 'research', 'application', 'notes', 'script', 'qna', 'glossary'];

  /* STAGES in _plugins/interview_applications.rb. */
  var STAGES = ['서류', '1차 면접', '2차 면접', '3차 면접'];

  var apps = [];
  var shown = null;                      // the application on screen, null on the list
  var filter = { status: '', kind: '', channel: '' };
  var pastOpen = false;
  var listY = 0;
  var scriptFor = Object.create(null);   // slide id -> script heading id

  /* Screen-only spacing between slides, plus print zoom reset: the deck keeps
     its own @page rule, so printing from here yields the same pages as the PDF. */
  var DECK_STYLE =
    '@media screen { html { background: #d9dee7; } body { background: transparent; }' +
    ' .slide { margin: 0 auto var(--am-gap, ' + SLIDE_GAP + 'px); box-shadow: 0 1px 4px rgba(15,23,42,.18); } }' +
    '@media print { html { zoom: 1 !important; } }';

  function deckScale() { return Math.min(1, el.frame.clientWidth / SLIDE_W); }

  /* In slide px, so the strip stays LINK_STRIP page px however small the slides are scaled. */
  function deckGap(scale) { return Math.max(SLIDE_GAP, Math.ceil(LINK_STRIP / scale)); }

  function slideTop(i, scale) { return i * (SLIDE_H + deckGap(scale)) * scale; }

  function slides() {
    var doc = el.frame.contentDocument;
    return doc ? Array.prototype.slice.call(doc.querySelectorAll('.slide')) : [];
  }

  function fitDeck() {
    var doc = el.frame.contentDocument;
    /* A hidden frame measures 0 wide, which would make every size infinite. */
    if (!doc || !doc.documentElement || !el.frame.clientWidth) return;
    var scale = deckScale();
    var count = doc.querySelectorAll('.slide').length;
    doc.documentElement.style.zoom = String(scale);
    doc.documentElement.style.setProperty('--am-gap', deckGap(scale) + 'px');
    el.frame.style.height = Math.ceil(slideTop(count, scale)) + 'px';
    placeScriptLinks(scale);
  }

  /* In the gap under each slide, in page pixels: laid over a slide, a link
     covered its content once a phone scaled the slide to a quarter. */
  function placeScriptLinks(scale) {
    Array.prototype.slice.call(el.deckWrap.querySelectorAll('.am-to-script')).forEach(function (a) { a.remove(); });
    var side = Math.max(0, (el.frame.clientWidth - SLIDE_W * scale) / 2) + 8;
    slides().forEach(function (s, i) {
      if (!s.id || !scriptFor[s.id]) return;
      var a = document.createElement('a');
      a.className = 'am-to-script';
      a.href = '#' + encodeURIComponent(scriptFor[s.id]);
      a.textContent = 'p.' + (i + 1) + ' 스크립트';
      a.style.top = Math.round(slideTop(i, scale) + SLIDE_H * scale + 6) + 'px';
      a.style.right = Math.round(side) + 'px';
      el.deckWrap.appendChild(a);
    });
  }

  /* script.md names each section's slide in a trailing `<!-- <slide id> -->` on
     its heading, which kramdown keeps; that comment is the whole mapping. */
  function linkScript() {
    scriptFor = Object.create(null);
    Array.prototype.forEach.call(el.panels.script.querySelectorAll('h2, h3, h4'), function (h) {
      var slide = null;
      Array.prototype.forEach.call(h.childNodes, function (n) {
        if (n.nodeType === 8 && /^[a-z0-9-]+$/.test(n.data.trim())) slide = n.data.trim();
      });
      if (!slide || !h.id) return;
      scriptFor[slide] = h.id;
      var a = document.createElement('a');
      a.className = 'am-map';
      a.href = '#' + slide;
      a.textContent = '슬라이드 보기';
      h.appendChild(a);
    });
  }

  /* Bound once: every srcdoc assignment fires it again for the new deck. */
  el.frame.addEventListener('load', function () {
    var doc = el.frame.contentDocument;
    if (!doc || !doc.head) return;
    var style = doc.createElement('style');
    style.textContent = DECK_STYLE;
    doc.head.appendChild(style);
    fitDeck();
  });

  function selectTab(name) {
    el.tabs.forEach(function (tab) {
      var on = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      el.panels[tab.dataset.tab].hidden = !on;
    });
    /* Both frames measure 0 while hidden, so each is fitted when it is shown. */
    if (name === 'deck') fitDeck();
    if (name === 'letter') fitLetter();
  }

  /* Two-column term tables stack on a phone; see .am-defs in prep.css. */
  function markDefinitionTables(root) {
    Array.prototype.forEach.call(root.querySelectorAll('table'), function (table) {
      var first = table.querySelector('tr');
      if (first && first.children.length === 2) table.classList.add('am-defs');
    });
  }

  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function external(url, text) {
    var a = node('a', '', text);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }

  /* Leaving this tab would lock the page again, so outside links open a new one.
     A relative link points at a repository file the site does not have. */
  function tameLinks(root) {
    Array.prototype.slice.call(root.querySelectorAll('a[href]')).forEach(function (a) {
      var href = a.getAttribute('href');
      if (/^https?:\/\//.test(href)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      } else if (href.charAt(0) !== '#') {
        a.replaceWith(document.createTextNode(a.textContent));
      }
    });
  }

  function fitLetter() {
    var doc = el.letter.contentDocument;
    if (!doc || !doc.body || !el.letter.clientWidth) return;
    el.letter.style.height = '0';
    el.letter.style.height = doc.documentElement.scrollHeight + 2 + 'px';
  }

  el.letter.addEventListener('load', function () {
    var doc = el.letter.contentDocument;
    if (!doc || !doc.head) return;
    var style = doc.createElement('style');
    style.textContent = '@media screen { html { background: #fff; } body { max-width: 720px; margin: 0 auto !important; padding: 28px 24px; } }';
    doc.head.appendChild(style);
    fitLetter();
  });

  function badges(app) {
    var row = node('span', 'am-badges');
    var status = node('span', 'am-badge am-status', app.status);
    status.dataset.active = app.active ? 'true' : 'false';
    row.appendChild(status);
    row.appendChild(node('span', 'am-badge', app.kind_label));
    if (app.channel) row.appendChild(node('span', 'am-badge', app.channel));
    if (app.offered) row.appendChild(node('span', 'am-badge', '제안 받음'));
    return row;
  }

  /* A year alone arrives as a number, for an application whose date is forgotten. */
  function dateText(date) { return typeof date === 'number' ? date + '년' : date; }

  /* Calendar days between two dates, or null for a year alone. */
  function daysSince(date, today) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!m) return null;
    var days = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(+m[1], m[2] - 1, +m[3])) / 864e5);
    return days >= 0 ? days : null;
  }

  function appliedText(app) {
    if (!app.applied) return '';
    var days = app.active ? daysSince(app.applied, new Date()) : null;
    return dateText(app.applied) + (days === null ? '' : days ? ' · 지원한 지 ' + days + '일' : ' · 오늘 지원');
  }

  /* How far a finished application got. A bare 탈락 only repeats the status badge. */
  function outcome(app) {
    var last = app.active ? null : (app.timeline || []).slice(-1)[0];
    return last && last.what !== '탈락' ? last.what : '';
  }

  /* Passed / decided per stage. A stage still waiting for its answer counts in
     neither, and no answer at all counts as a rejection. Every round after the
     first is one stage, passed by the offer (decided 2026-12-17): many employers
     stop at two, and a third round on its own read as 100% from a single case. */
  function passRates(rows) {
    var rates = ['서류', '1차 면접', '2차 이후 면접', '최종 합격'].map(function (label) { return { label: label, of: 0, passed: 0 }; });
    function count(rate, passed, decided) {
      if (passed || decided) rate.of += 1;
      if (passed) rate.passed += 1;
    }
    rows.forEach(function (app) {
      var at = Math.min(STAGES.indexOf(app.reached), 2);
      if (at < 0) return;
      var won = app.status === '합격';
      var closed = won || app.status === '불합격' || app.status === '무응답';
      for (var i = 0; i <= at; i += 1) count(rates[i], i < at || won || (i === 0 && app.status === '서류 통과'), closed);
      count(rates[3], won, closed);
    });
    return rates.filter(function (rate) { return rate.of; });
  }

  /* Which way in gets read: the share past the document stage, best first. */
  function channelRates(rows) {
    var channels = rows.map(function (app) { return app.channel; });
    return channels.filter(function (c, i) { return c && channels.indexOf(c) === i; }).map(function (channel) {
      var first = passRates(rows.filter(function (app) { return app.channel === channel; }))[0];
      return first && { label: channel, of: first.of, passed: first.passed };
    }).filter(Boolean).sort(function (a, b) { return b.passed / b.of - a.passed / a.of || b.of - a.of; });
  }

  function ratesPanel(title, rates) {
    var box = node('section', 'am-rates');
    box.appendChild(node('h2', 'am-group', title));
    var ul = node('ul');
    rates.forEach(function (rate) {
      var percent = Math.round(rate.passed / rate.of * 100);
      var li = node('li');
      li.appendChild(node('span', 'am-rate-label', rate.label));
      var track = node('span', 'am-rate-track');
      track.setAttribute('aria-hidden', 'true');
      var fill = node('span', 'am-rate-fill');
      fill.style.width = percent + '%';
      track.appendChild(fill);
      li.appendChild(track);
      li.appendChild(node('strong', 'am-rate-value', percent + '%'));
      li.appendChild(node('span', 'am-rate-count', rate.of + '건 중 ' + rate.passed + '건'));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    return box;
  }

  /* The way in is compared only while more than one is on screen. */
  function ratesBlock(rows) {
    var stages = passRates(rows);
    if (!stages.length) return null;
    var box = node('div', 'am-rates-block');
    box.appendChild(ratesPanel('단계별 통과율', stages));
    var channels = channelRates(rows);
    if (channels.length > 1) box.appendChild(ratesPanel('지원 경로별 서류 통과율', channels));
    box.appendChild(node('p', 'am-rate-note', '결과가 나온 지원만 셉니다. 무응답은 탈락으로 봅니다.'));
    return box;
  }

  function nextText(next) { return (next.date ? dateText(next.date) + ' · ' : '') + next.what; }

  function buildOverview(app) {
    var root = el.panels.overview;
    root.textContent = '';
    root.appendChild(badges(app));

    var dl = node('dl', 'am-facts');
    function fact(label, value) {
      if (!value) return;
      dl.appendChild(node('dt', '', label));
      var dd = node('dd');
      dd.appendChild(typeof value === 'string' ? document.createTextNode(value) : value);
      dl.appendChild(dd);
    }
    fact('지원일', appliedText(app));
    fact('근무지', app.location);
    fact('다음 할 일', app.next && nextText(app.next));
    fact(app.kind === 'resume' ? '낸 파일' : '낸 자료', (app.submitted || []).join(', '));
    fact('낸 이력서 버전', app.resume_commit && String(app.resume_commit));
    fact('공고 주소', app.posting_url && external(app.posting_url, app.posting_url));
    if (dl.children.length) root.appendChild(dl);

    root.appendChild(node('h2', '', '진행 기록'));
    /* Rows are written in the order they happened. Not sorted by date: a year alone
       would fall before the dated rows of the same year. */
    var rows = (app.timeline || []).slice().reverse();
    if (!rows.length) {
      root.appendChild(node('p', 'am-empty', '아직 적은 기록이 없습니다.'));
      return;
    }
    var ol = node('ol', 'am-timeline');
    rows.forEach(function (row) {
      var li = node('li');
      var time = node('time', '', dateText(row.date) || '날짜 모름');
      if (row.date) time.dateTime = row.date;
      li.appendChild(time);
      li.appendChild(node('span', '', row.what));
      ol.appendChild(li);
    });
    root.appendChild(ol);
  }

  function showApp(app) {
    shown = app;
    el.label.textContent = app.company;
    document.title = app.company + ' · 면접 자료';
    el.detailTitle.textContent = app.company + ' · ' + app.role;
    buildOverview(app);
    /* innerHTML is deliberate here: the build rendered the user's own Markdown,
       and a table or heading must arrive as markup, not as escaped text. */
    DOCS.forEach(function (key) {
      el.panels[key].innerHTML = app[key] || '';
      tameLinks(el.panels[key]);
    });
    el.tabs.forEach(function (tab) {
      tab.hidden = tab.dataset.tab !== 'overview' && !app[tab.dataset.tab];
    });
    markDefinitionTables(el.panels.qna);
    markDefinitionTables(el.panels.glossary);
    linkScript();
    el.frame.srcdoc = app.deck || '';
    el.letter.srcdoc = app.letter || '';
    el.list.hidden = true;
    el.detail.hidden = false;
    selectTab('overview');
    updateBack(null);
  }

  function showList() {
    shown = null;
    el.label.textContent = '';
    document.title = '면접 자료';
    el.detail.hidden = true;
    el.list.hidden = false;
    updateBack(null);
  }

  function openApp(app) {
    listY = window.scrollY;
    history.replaceState({ list: true }, '');
    showApp(app);
    history.pushState({ app: app.id, tab: 'overview', y: 0 }, '');
    window.scrollTo(0, 0);
    el.detailTitle.focus({ preventScroll: true });
  }

  function card(app) {
    var b = node('button', 'am-card');
    b.type = 'button';
    b.dataset.id = app.id;
    b.appendChild(node('strong', 'am-card-name', app.company));
    b.appendChild(node('span', 'am-card-role', app.role));
    b.appendChild(badges(app));
    if (outcome(app)) b.appendChild(node('span', 'am-card-outcome', outcome(app)));
    if (app.location) b.appendChild(node('span', 'am-card-next', '근무지: ' + app.location));
    if (app.applied) b.appendChild(node('span', 'am-card-next', '지원일: ' + appliedText(app)));
    if (app.next) b.appendChild(node('span', 'am-card-next', '다음: ' + nextText(app.next)));
    b.addEventListener('click', function () { openApp(app); });
    return b;
  }

  function matches(app) {
    return Object.keys(filter).every(function (axis) { return !filter[axis] || app[axis] === filter[axis]; });
  }

  function drawList() {
    var hits = apps.filter(matches);
    el.groups.textContent = '';
    function cards(rows) {
      var box = node('div', 'am-cards');
      rows.forEach(function (app) { box.appendChild(card(app)); });
      return box;
    }
    var active = hits.filter(function (app) { return app.active; });
    var past = hits.filter(function (app) { return !app.active; });
    if (active.length) {
      el.groups.appendChild(node('h2', 'am-group', '진행 중 ' + active.length));
      el.groups.appendChild(cards(active));
    }
    /* By method and channel only: filtered to 불합격, every rate would read 0%. */
    var rates = ratesBlock(apps.filter(function (app) {
      return (!filter.kind || app.kind === filter.kind) && (!filter.channel || app.channel === filter.channel);
    }));
    if (rates && hits.length) el.groups.appendChild(rates);
    if (past.length) {
      /* Folded, unless that would hide everything a filter found. */
      var filtered = Object.keys(filter).some(function (axis) { return filter[axis]; });
      var fold = node('details', 'am-past');
      var head = node('summary');
      head.appendChild(node('h2', 'am-group', '지난 지원 ' + past.length));
      fold.appendChild(head);
      fold.appendChild(cards(past));
      fold.open = pastOpen || filtered || !active.length;
      fold.addEventListener('toggle', function () { if (!filtered) pastOpen = fold.open; });
      el.groups.appendChild(fold);
    }
    el.count.textContent = hits.length ? hits.length + '건' : '조건에 맞는 지원이 없습니다.';
    Array.prototype.forEach.call(el.filters.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', filter[b.dataset.axis] === b.dataset.value ? 'true' : 'false');
    });
  }

  /* One row per axis, only when there is a choice to make. The buttons are built
     once and drawList() writes their state, so a click never drops the focus. */
  function buildFilters() {
    [['status', '상태', 'status'], ['kind', '지원 방식', 'kind_label'], ['channel', '지원 경로', 'channel']].forEach(function (axis) {
      var values = [];
      apps.forEach(function (app) {
        var v = app[axis[0]];
        if (v && !values.some(function (x) { return x[0] === v; })) values.push([v, app[axis[2]]]);
      });
      if (values.length < 2) return;
      var row = node('div', 'am-filter');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', axis[1]);
      [['', '전체']].concat(values).forEach(function (v) {
        var b = node('button', 'am-pick', v[1]);
        b.type = 'button';
        b.dataset.axis = axis[0];
        b.dataset.value = v[0];
        b.addEventListener('click', function () { filter[axis[0]] = v[0]; drawList(); });
        row.appendChild(b);
      });
      el.filters.appendChild(node('span', 'am-filter-label', axis[1]));
      el.filters.appendChild(row);
    });
  }

  function render(data) {
    apps = (data && data.applications) || [];
    el.listTitle.textContent = '지원 목록';
    el.lock.hidden = true;
    el.app.hidden = false;
    buildFilters();
    drawList();
    history.replaceState({ list: true }, '', location.pathname);
    el.listTitle.focus({ preventScroll: true });
  }

  el.toList.addEventListener('click', function () {
    showList();
    history.pushState({ list: true }, '', location.pathname);
    window.scrollTo(0, listY);
    el.listTitle.focus({ preventScroll: true });
  });

  el.tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { selectTab(tab.dataset.tab); });
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var open = el.tabs.filter(function (t) { return !t.hidden; });
      var i = open.indexOf(tab);
      var next = open[(i + (e.key === 'ArrowRight' ? 1 : open.length - 1)) % open.length];
      selectTab(next.dataset.tab);
      next.focus();
    });
  });

  function panelOf(node) {
    for (var name in el.panels) {
      if (el.panels[name].contains(node)) return name;
    }
    return null;
  }

  function currentTab() {
    var on = el.tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
    return on ? on.dataset.tab : 'overview';
  }

  /* A slide lives in the frame's own document, so it is found by position. */
  function locate(id) {
    var node = id && document.getElementById(id);
    if (node && panelOf(node)) return { panel: panelOf(node), node: node };
    var index = slides().map(function (s) { return s.id; }).indexOf(id);
    return id && index !== -1 ? { panel: 'deck', index: index } : null;
  }

  function flash(node) {
    node.classList.remove('am-hit');
    void node.offsetWidth;
    node.classList.add('am-hit');
  }

  function jumpTo(id) {
    var t = locate(id);
    if (!t) return;
    selectTab(t.panel);
    if (t.panel !== 'deck') {
      t.node.scrollIntoView();
      flash(t.node.closest('tr, h2, h3, h4') || t.node);
      return;
    }
    var scale = deckScale();
    var tabs = document.querySelector('.am-tabs');
    var stuck = (parseFloat(getComputedStyle(tabs).top) || 0) + tabs.offsetHeight;
    var y = el.frame.getBoundingClientRect().top + window.scrollY + slideTop(t.index, scale);
    window.scrollTo(0, Math.max(0, y - stuck - 8));
    var ring = document.createElement('div');
    ring.className = 'am-slide-hit';
    ring.style.top = Math.round(slideTop(t.index, scale)) + 'px';
    ring.style.left = Math.round(Math.max(0, (el.frame.clientWidth - SLIDE_W * scale) / 2)) + 'px';
    ring.style.width = Math.round(SLIDE_W * scale) + 'px';
    ring.style.height = Math.round(SLIDE_H * scale) + 'px';
    ring.addEventListener('animationend', function () { ring.remove(); });
    el.deckWrap.appendChild(ring);
  }

  /* Answers link into the glossary tab, and slides and script sections into each other. The browser cannot scroll to
     an id inside a hidden panel, so the jump happens here, and each one is a
     history entry so the phone's back gesture returns to the answer it left. */
  history.scrollRestoration = 'manual';

  /* Korean particle: '으로' after a final consonant other than ㄹ, else '로' ("용어 설명으로", "Q&A로"). */
  function withRo(word) {
    var code = word.charCodeAt(word.length - 1) - 0xac00;
    var jong = code >= 0 && code < 11172 ? code % 28 : 0;
    return word + (jong && jong !== 8 ? '으로' : '로');
  }

  /* `depth` counts the jumps still undone, so the button survives a jump from one
     term to another and disappears only on the entry the first jump left. */
  function updateBack(s) {
    var from = s && s.depth > 0 && el.tabs.filter(function (t) { return t.dataset.tab === s.from; })[0];
    el.back.hidden = !from;
    document.body.classList.toggle('am-has-back', !!from);
    if (from) el.back.textContent = '← ' + withRo(from.textContent) + ' 돌아가기';
  }

  el.app.addEventListener('click', function (e) {
    var a = e.target.closest('.am-doc a[href^="#"], .am-deck-wrap a[href^="#"]');
    if (!a) return;
    var id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (!locate(id)) return;
    e.preventDefault();
    var cur = history.state || {};
    var depth = cur.depth || 0;
    var from = currentTab();
    history.replaceState({ app: shown.id, tab: from, y: window.scrollY, depth: depth, from: cur.from }, '');
    var next = { app: shown.id, id: id, depth: depth + 1, from: from };
    history.pushState(next, '', '#' + id);
    jumpTo(id);
    updateBack(next);
  });

  window.addEventListener('popstate', function (e) {
    var s = e.state;
    if (!apps.length) return;
    var app = s && s.app && apps.filter(function (a) { return a.id === s.app; })[0];
    if (!app) {
      showList();
      window.scrollTo(0, listY);
      return;
    }
    if (shown !== app) showApp(app);
    if (s && s.tab) {
      selectTab(s.tab);
      window.scrollTo(0, s.y || 0);
    } else if (s && s.id) {
      jumpTo(s.id);
    }
    updateBack(s);
  });

  el.back.addEventListener('click', function () { history.back(); });

  el.print.addEventListener('click', function () {
    if (el.frame.contentWindow) el.frame.contentWindow.print();
  });

  window.addEventListener('resize', function () {
    if (!el.panels.deck.hidden) fitDeck();
    if (!el.panels.letter.hidden) fitLetter();
  });

  function setBusy(busy) {
    el.unlock.disabled = busy;
    el.pass.disabled = busy;
    el.unlock.textContent = busy ? '여는 중…' : '열기';
  }

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var pass = el.pass.value;
    if (!pass) return;

    el.msg.textContent = '';
    el.msg.classList.remove('is-error');
    setBusy(true);

    var payload = el.payload.dataset.payload || '';
    var iter = Number(el.payload.dataset.iter) || 310000;

    /* Yield a frame so "여는 중…" paints before the derivation blocks. */
    requestAnimationFrame(function () {
      window.PrivateEnvelope.unlock(payload, pass, iter, {
        messages: { empty: '이 페이지에 암호화된 내용이 없습니다. 자료 없이 빌드된 것 같습니다.' }
      })
        .then(function (data) {
          el.pass.value = '';
          render(data);
        })
        .catch(function (err) {
          setBusy(false);
          el.msg.textContent = err.message;
          el.msg.classList.add('is-error');
          el.pass.value = '';
          el.pass.focus();
        });
    });
  });

  /* Local convenience, NOT a bypass: the build emits a boolean flag, never the
     passphrase. `make interview-leak-check` fails on the flag. */
  if (el.payload.dataset.dev === 'true') {
    el.pass.value = 'dev';
    el.msg.textContent = '개발 빌드입니다. INTERVIEW_PASSPHRASE 없이 빌드되어 개발용 비밀번호가 채워져 있습니다.';
  }

  if (!window.PrivateEnvelope.available()) {
    el.msg.textContent = '이 브라우저에서는 복호화를 할 수 없습니다. HTTPS로 접속했는지 확인해 주세요.';
    el.msg.classList.add('is-error');
    setBusy(true);
    el.unlock.textContent = '사용 불가';
  }
})();
