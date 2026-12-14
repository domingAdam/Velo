(function () {
  'use strict';

  var CHECKOUT = {
    lifetime: 'https://velo.lemonsqueezy.com/buy/pro-lifetime',
    monthly: 'https://velo.lemonsqueezy.com/buy/pro-monthly'
  };

  var DEMO_TABS = [
    { id: 't1', title: 'GitHub — brave/brave-browser', subtitle: 'github.com', badge: 'CURRENT', icon: 'G' },
    { id: 't2', title: 'Linear — Sprint Q4 Roadmap', subtitle: 'linear.app', badge: 'PIN', icon: 'L' },
    { id: 't3', title: 'YouTube — Ambient Focus Mix', subtitle: 'youtube.com', badge: 'AUDIO', icon: 'Y' },
    { id: 't4', title: 'MDN Web Docs — Manifest V3', subtitle: 'developer.mozilla.org', badge: 'TAB', icon: 'M' },
    { id: 't5', title: 'Stripe Dashboard — Revenue', subtitle: 'dashboard.stripe.com', badge: 'SLEEP', icon: 'S' },
    { id: 't6', title: 'Hacker News — Front Page', subtitle: 'news.ycombinator.com', badge: 'SLEEP', icon: 'H' }
  ];

  var DEMO_ACTIONS = [
    {
      id: 'a1',
      title: 'Copy Clean URL',
      subtitle: 'Strips utm_source, fbclid, gclid, igshid before copying',
      badge: 'ACTION',
      icon: '✂',
      toast: 'Copied clean URL (stripped 4 tracking params)'
    },
    {
      id: 'a2',
      title: 'Hibernate Idle Tabs (RAM Guard)',
      subtitle: 'Put background non-pinned, silent tabs to sleep',
      badge: 'PRO',
      icon: '☾',
      toast: 'Hibernated 2 idle tabs to save RAM'
    },
    {
      id: 'a3',
      title: 'Group Tabs by Domain',
      subtitle: 'Organize open sites into Brave tab groups',
      badge: 'PRO',
      icon: '⊞',
      toast: 'Grouped open tabs by domain'
    }
  ];

  var BANGS = {
    yt: { name: 'YouTube', url: 'https://www.youtube.com/results?search_query={q}' },
    gh: { name: 'GitHub', url: 'https://github.com/search?q={q}' },
    npm: { name: 'npm', url: 'https://www.npmjs.com/search?q={q}' },
    mdn: { name: 'MDN Docs', url: 'https://developer.mozilla.org/en-US/search?q={q}' },
    w: { name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search={q}' }
  };

  var UNIT_FACTORS = {
    m: { dim: 'len', factor: 1 },
    km: { dim: 'len', factor: 1000 },
    cm: { dim: 'len', factor: 0.01 },
    mi: { dim: 'len', factor: 1609.344 },
    ft: { dim: 'len', factor: 0.3048 },
    in: { dim: 'len', factor: 0.0254 },
    g: { dim: 'mass', factor: 1 },
    kg: { dim: 'mass', factor: 1000 },
    lb: { dim: 'mass', factor: 453.59237 },
    kb: { dim: 'data', factor: 1024 },
    mb: { dim: 'data', factor: 1024 * 1024 },
    gb: { dim: 'data', factor: 1024 * 1024 * 1024 },
    px: { dim: 'css', factor: 1 },
    rem: { dim: 'css', factor: 16 }
  };

  // Safe recursive-descent math evaluator (no eval)
  function evalMath(raw) {
    var clean = String(raw || '').trim().replace(/^=\s*/, '').replace(/,/g, '');
    if (!clean) return null;

    var pct = clean.match(/^(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)$/i);
    if (pct) return (parseFloat(pct[1]) / 100) * parseFloat(pct[2]);

    if (!/[+\-*/%^()]/.test(clean)) return null;

    var tokens = [];
    var i = 0;
    while (i < clean.length) {
      var ch = clean[i];
      if (/\s/.test(ch)) { i++; continue; }
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var num = '';
        var dot = false;
        while (i < clean.length && ((clean[i] >= '0' && clean[i] <= '9') || clean[i] === '.')) {
          if (clean[i] === '.') {
            if (dot) return null;
            dot = true;
          }
          num += clean[i++];
        }
        if (num === '.') return null;
        tokens.push({ t: 'n', v: parseFloat(num) });
        continue;
      }
      if ('+-*/%^()'.indexOf(ch) !== -1) {
        tokens.push({ t: 'o', v: ch });
        i++;
        continue;
      }
      return null;
    }

    var pos = 0;
    function expr() {
      var left = term();
      if (left === null) return null;
      while (tokens[pos] && tokens[pos].t === 'o' && (tokens[pos].v === '+' || tokens[pos].v === '-')) {
        var op = tokens[pos++].v;
        var right = term();
        if (right === null) return null;
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    function term() {
      var left = power();
      if (left === null) return null;
      while (tokens[pos] && tokens[pos].t === 'o' && '*/%'.indexOf(tokens[pos].v) !== -1) {
        var op = tokens[pos++].v;
        var right = power();
        if (right === null) return null;
        if (op === '*') left *= right;
        else if (op === '/') { if (right === 0) return null; left /= right; }
        else { if (right === 0) return null; left %= right; }
      }
      return left;
    }
    function power() {
      var base = unary();
      if (base === null) return null;
      if (tokens[pos] && tokens[pos].t === 'o' && tokens[pos].v === '^') {
        pos++;
        var exp = power();
        if (exp === null) return null;
        return Math.pow(base, exp);
      }
      return base;
    }
    function unary() {
      if (tokens[pos] && tokens[pos].t === 'o' && (tokens[pos].v === '+' || tokens[pos].v === '-')) {
        var op = tokens[pos++].v;
        var v = unary();
        return v === null ? null : (op === '-' ? -v : v);
      }
      return primary();
    }
    function primary() {
      var tok = tokens[pos];
      if (!tok) return null;
      if (tok.t === 'n') { pos++; return tok.v; }
      if (tok.t === 'o' && tok.v === '(') {
        pos++;
        var val = expr();
        if (val === null || !tokens[pos] || tokens[pos].v !== ')') return null;
        pos++;
        return val;
      }
      return null;
    }

    var res = expr();
    if (pos !== tokens.length || res === null || !Number.isFinite(res)) return null;
    return res;
  }

  function evalInstant(query) {
    var q = (query || '').trim();
    if (!q) return null;

    var hexMatch = q.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexMatch) {
      var hex = hexMatch[1];
      if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
      var r = parseInt(hex.slice(0, 2), 16);
      var g = parseInt(hex.slice(2, 4), 16);
      var b = parseInt(hex.slice(4, 6), 16);
      var norm = '#' + hex.toUpperCase();
      return {
        title: norm,
        subtitle: 'rgb(' + r + ', ' + g + ', ' + b + ') · Click or press Enter to copy',
        badge: 'COLOR',
        swatch: norm,
        toast: 'Copied ' + norm
      };
    }

    var unitMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*([a-z]{1,4})\s+(?:to|in)\s+([a-z]{1,4})$/i);
    if (unitMatch) {
      var val = parseFloat(unitMatch[1]);
      var from = unitMatch[2].toLowerCase();
      var to = unitMatch[3].toLowerCase();
      if ((from === 'c' || from === 'f') && (to === 'c' || to === 'f')) {
        var outTemp = from === 'f' ? (val - 32) * (5 / 9) : val * (9 / 5) + 32;
        var outStr = Number(outTemp.toFixed(2)) + ' °' + to.toUpperCase();
        return {
          title: outStr,
          subtitle: val + ' °' + from.toUpperCase() + ' → ' + outStr,
          badge: 'UNIT',
          icon: '=',
          toast: 'Copied ' + outStr
        };
      }
      var fMeta = UNIT_FACTORS[from];
      var tMeta = UNIT_FACTORS[to];
      if (fMeta && tMeta && fMeta.dim === tMeta.dim) {
        var converted = Number(((val * fMeta.factor) / tMeta.factor).toFixed(4)) + ' ' + to;
        return {
          title: converted,
          subtitle: val + from + ' = ' + converted,
          badge: 'UNIT',
          icon: '=',
          toast: 'Copied ' + converted
        };
      }
    }

    if (q.toLowerCase() === 'now' || q.toLowerCase() === 'epoch') {
      var sec = Math.floor(Date.now() / 1000);
      return {
        title: String(sec),
        subtitle: 'Unix epoch (s) · ' + new Date(sec * 1000).toISOString(),
        badge: 'TIME',
        icon: '=',
        toast: 'Copied epoch ' + sec
      };
    }

    var bangMatch = q.match(/^!([a-z]+)(?:\s+(.*))?$/i);
    if (bangMatch && BANGS[bangMatch[1].toLowerCase()]) {
      var key = bangMatch[1].toLowerCase();
      var term = (bangMatch[2] || '').trim();
      var bang = BANGS[key];
      var url = bang.url.replace('{q}', encodeURIComponent(term));
      return {
        title: 'Search ' + bang.name + ': ' + (term || '(home)'),
        subtitle: url,
        badge: '!' + key.toUpperCase(),
        icon: '↗',
        toast: 'Demo: would open ' + bang.name + ' search'
      };
    }

    var mathRes = evalMath(q);
    if (mathRes !== null) {
      var formatted = Number(mathRes.toPrecision(12));
      return {
        title: '= ' + formatted.toLocaleString('en-US'),
        subtitle: 'Instant result for "' + q + '" (Enter to copy)',
        badge: 'MATH',
        icon: '=',
        toast: 'Copied ' + formatted
      };
    }

    return null;
  }

  // Demo state & DOM
  var demoPalette = document.getElementById('demoPalette');
  var demoInput = document.getElementById('demoInput');
  var demoResults = document.getElementById('demoResults');
  var demoToast = document.getElementById('demoToast');
  var selectedIdx = 0;
  var currentItems = [];
  var toastTimer = null;

  function showDemoToast(msg) {
    demoToast.textContent = msg;
    demoToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      demoToast.classList.add('hidden');
    }, 2200);
  }

  function buildDemoItems(query) {
    var q = (query || '').trim().toLowerCase();
    var list = [];

    var instant = evalInstant(query);
    if (instant) {
      list.push(instant);
    }

    DEMO_TABS.forEach(function (t) {
      if (!q || t.title.toLowerCase().indexOf(q) !== -1 || t.subtitle.toLowerCase().indexOf(q) !== -1) {
        list.push({
          title: t.title,
          subtitle: t.subtitle,
          badge: t.badge,
          icon: t.icon,
          toast: 'Switched to "' + t.title + '"'
        });
      }
    });

    DEMO_ACTIONS.forEach(function (a) {
      if (!q || a.title.toLowerCase().indexOf(q) !== -1 || a.subtitle.toLowerCase().indexOf(q) !== -1) {
        list.push(a);
      }
    });

    return list.slice(0, 6);
  }

  function renderDemo() {
    currentItems = buildDemoItems(demoInput.value);
    if (selectedIdx >= currentItems.length) {
      selectedIdx = Math.max(0, currentItems.length - 1);
    }
    demoResults.textContent = '';

    if (currentItems.length === 0) {
      var empty = document.createElement('li');
      empty.className = 'velo-item';
      var txt = document.createElement('div');
      txt.className = 'velo-item-sub';
      txt.textContent = 'No match — try "18% of 240", "#38bdf8", "24px to rem", or "!gh brave"';
      empty.appendChild(txt);
      demoResults.appendChild(empty);
      return;
    }

    currentItems.forEach(function (item, idx) {
      var li = document.createElement('li');
      li.className = 'velo-item' + (idx === selectedIdx ? ' selected' : '');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', idx === selectedIdx ? 'true' : 'false');

      var iconBox = document.createElement('div');
      iconBox.className = 'velo-item-icon';
      if (item.swatch) {
        var sw = document.createElement('div');
        sw.className = 'velo-swatch';
        sw.style.background = item.swatch;
        iconBox.appendChild(sw);
      } else {
        iconBox.textContent = item.icon || 'V';
      }

      var main = document.createElement('div');
      main.className = 'velo-item-main';
      var titleEl = document.createElement('div');
      titleEl.className = 'velo-item-title';
      titleEl.textContent = item.title;
      var subEl = document.createElement('div');
      subEl.className = 'velo-item-sub';
      subEl.textContent = item.subtitle;
      main.appendChild(titleEl);
      main.appendChild(subEl);

      var badge = document.createElement('span');
      badge.className = 'velo-badge';
      badge.textContent = item.badge;

      li.appendChild(iconBox);
      li.appendChild(main);
      li.appendChild(badge);

      li.addEventListener('click', function () {
        selectedIdx = idx;
        renderDemo();
        showDemoToast(item.toast || 'Executed command');
      });

      demoResults.appendChild(li);
    });
  }

  demoInput.addEventListener('input', function () {
    selectedIdx = 0;
    renderDemo();
  });

  demoInput.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentItems.length > 0) {
        selectedIdx = (selectedIdx + 1) % currentItems.length;
        renderDemo();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentItems.length > 0) {
        selectedIdx = (selectedIdx - 1 + currentItems.length) % currentItems.length;
        renderDemo();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var item = currentItems[selectedIdx];
      if (item) showDemoToast(item.toast || 'Executed command');
    }
  });

  document.querySelectorAll('[data-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      demoInput.value = btn.getAttribute('data-preset') || '';
      selectedIdx = 0;
      renderDemo();
      demoInput.focus();
    });
  });

  document.querySelectorAll('[data-demo-theme]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var theme = btn.getAttribute('data-demo-theme');
      demoPalette.setAttribute('data-theme', theme);
      document.querySelectorAll('[data-demo-theme]').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  // Pricing Billing Toggle
  var proPriceDisplay = document.getElementById('proPriceDisplay');
  var proPriceSub = document.getElementById('proPriceSub');
  var proBuyBtn = document.getElementById('proBuyBtn');

  document.querySelectorAll('[data-billing]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-billing');
      document.querySelectorAll('[data-billing]').forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      proPriceDisplay.textContent = '';
      if (mode === 'monthly') {
        proPriceDisplay.appendChild(document.createTextNode('$5 '));
        var s1 = document.createElement('span');
        s1.textContent = '/ month';
        proPriceDisplay.appendChild(s1);
        proPriceSub.textContent = 'Cancel anytime. Includes 7-day free trial inside Velo.';
        proBuyBtn.textContent = 'Get Velo Pro — $5/mo';
        proBuyBtn.setAttribute('href', CHECKOUT.monthly);
      } else {
        proPriceDisplay.appendChild(document.createTextNode('$39 '));
        var s2 = document.createElement('span');
        s2.textContent = 'one-time';
        proPriceDisplay.appendChild(s2);
        proPriceSub.textContent = 'Pay once, unlock every Pro workflow on your browsers.';
        proBuyBtn.textContent = 'Get Velo Pro — $39';
        proBuyBtn.setAttribute('href', CHECKOUT.lifetime);
      }
    });
  });

  // Install Modal
  var installModal = document.getElementById('installModal');
  var closeModalBtn = document.getElementById('closeModalBtn');
  var modalDoneBtn = document.getElementById('modalDoneBtn');

  function openModal() {
    installModal.classList.remove('hidden');
  }
  function closeModal() {
    installModal.classList.add('hidden');
  }

  document.querySelectorAll('[data-open-install]').forEach(function (el) {
    el.addEventListener('click', openModal);
  });

  // Also open install info if checkout placeholder is clicked locally before live store setup
  proBuyBtn.addEventListener('click', function (e) {
    if (proBuyBtn.getAttribute('href').indexOf('velo.lemonsqueezy.com') !== -1) {
      e.preventDefault();
      openModal();
    }
  });

  closeModalBtn.addEventListener('click', closeModal);
  modalDoneBtn.addEventListener('click', closeModal);
  installModal.addEventListener('click', function (e) {
    if (e.target === installModal) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !installModal.classList.contains('hidden')) {
      closeModal();
    }
  });

  // Initialize demo
  proBuyBtn.setAttribute('href', CHECKOUT.lifetime);
  renderDemo();
})();
