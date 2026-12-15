// sehn.ai: small interactions, no framework.
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  function $(s, root) { return (root || document).querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }

  // Run fn once, the first time el scrolls into view.
  function onFirstView(el, fn, margin) {
    if (!el) return;
    if (!hasIO) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); fn(); }
    }, { rootMargin: margin || '0px 0px -15% 0px' });
    io.observe(el);
  }

  // ---------- fade-up on scroll ----------
  $$('.reveal, .chart').forEach(function (el) {
    onFirstView(el, function () { el.classList.add('is-visible'); }, '0px 0px -8% 0px');
  });

  // ---------- header: highlight the section you are in ----------
  var navLinks = $$('.site-nav a');
  if (hasIO && navLinks.length) {
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove('is-active'); });
        if (byId[e.target.id]) byId[e.target.id].classList.add('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { spy.observe(s); });
  }

  // ---------- the logo's eye follows the pointer ----------
  (function () {
    var svg = $('.hero__logo'), iris = $('.hero__logo .iris');
    if (!svg || !iris || reduce) return;
    var cur = { x: 0, y: 0 }, target = { x: 0, y: 0 }, lastMove = 0, running = false, visible = true, wanderAt = 0;
    var MAX_X = 14, MAX_Y = 7;

    function lookAt(clientX, clientY) {
      var r = svg.getBoundingClientRect();
      var cx = r.left + r.width * 0.5, cy = r.top + r.height * (138 / 260);
      var dx = clientX - cx, dy = clientY - cy, d = Math.hypot(dx, dy) || 1;
      var k = Math.min(1, d / 320);
      target.x = dx / d * MAX_X * k;
      target.y = dy / d * MAX_Y * k;
    }
    window.addEventListener('pointermove', function (e) { lastMove = performance.now(); lookAt(e.clientX, e.clientY); }, { passive: true });

    function tick(t) {
      if (!visible) { running = false; return; }
      // nobody moving the mouse (or a phone): let the eye look around by itself
      if (t - lastMove > 2500 && t > wanderAt) {
        var a = Math.random() * Math.PI * 2, k = 0.4 + Math.random() * 0.6;
        target.x = Math.cos(a) * MAX_X * k; target.y = Math.sin(a) * MAX_Y * k;
        wanderAt = t + 1600 + Math.random() * 1800;
      }
      cur.x += (target.x - cur.x) * 0.12;
      cur.y += (target.y - cur.y) * 0.12;
      iris.setAttribute('transform', 'translate(' + cur.x.toFixed(2) + ' ' + cur.y.toFixed(2) + ')');
      requestAnimationFrame(tick);
    }
    function start() { if (!running) { running = true; requestAnimationFrame(tick); } }
    if (hasIO) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; if (visible) start(); }).observe(svg);
    }
    start();
  })();

  // ---------- the line puzzle ----------
  (function () {
    var puzzle = $('#puzzle'), card = $('#puzzle-card');
    if (!puzzle) return;
    var feedback = $('#puzzle-feedback'), trace = $('#trace-a'), sw = $('#patch-switch');
    var boxes = $$('.pz-box', puzzle), solved = false, lastText = feedback.innerHTML;

    function drawTrace() {
      trace.classList.remove('is-drawing');
      void trace.getBoundingClientRect();
      trace.classList.add('is-drawing');
    }
    function say(html) { feedback.innerHTML = html; lastText = html; }

    boxes.forEach(function (b) {
      b.addEventListener('click', function () {
        boxes.forEach(function (x) { x.classList.remove('is-right', 'is-wrong'); });
        if (b.dataset.box === '3') {
          b.classList.add('is-right'); drawTrace(); solved = true;
          say('<strong>Box 3, right.</strong> You barely had to think. On 200 new mazes, Claude Haiku 5.5 answering directly got 32% right, about what guessing scores. Now flip the switch to see why.');
        } else {
          b.classList.add('is-wrong'); drawTrace();
          say('Not quite. Watch line A…');
          setTimeout(function () {
            boxes[2].classList.add('is-right');
            say('<strong>It ends in box 3.</strong> Easy once you follow it. Following is exactly what a patch-reading model can’t do.');
          }, reduce ? 0 : 1600);
        }
      });
    });

    sw.addEventListener('click', function () {
      var on = sw.getAttribute('aria-pressed') !== 'true';
      sw.setAttribute('aria-pressed', String(on));
      puzzle.classList.toggle('is-patched', on);
      card.classList.toggle('is-patched', on);
      if (on) {
        var keep = lastText;
        feedback.innerHTML = 'Now try to follow line A. Each patch is handled on its own, so the line breaks at every edge.';
        lastText = keep;
      } else {
        feedback.innerHTML = lastText;
      }
    });
  })();

  // ---------- chat demo: with and without sehn.ai ----------
  (function () {
    var body = $('#chat-body'), sw = $('#tools-switch');
    if (!body) return;
    var demos = {
      trace: { q: 'Which box does line A end in?', thumb: 'thumb-trace',
        off: 'Line A runs to box 1.', on: 'Line A ends in box 3.' },
      front: { q: 'Can people read the label of the first field?', thumb: 'thumb-front',
        off: 'Yes, the first field is clearly labelled above the input.', on: 'No. The button covers the label.' },
      pipe: { q: 'Which of the three pipes feeds the valve on the right?', thumb: 'thumb-pipe',
        off: 'The top pipe. It is the closest one to the valve.', on: 'The bottom one. It runs behind the middle pipe, over the top one, and into the valve.' }
    };
    var state = { demo: 'trace', tools: false }, run = 0, touched = false;

    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function later(id, ms, fn) { setTimeout(function () { if (id === run) fn(); }, reduce ? 0 : ms); }

    function render() {
      var id = ++run, d = demos[state.demo];
      body.innerHTML = '';
      var q = el('div', 'bubble bubble--user'); q.appendChild(document.createTextNode(d.q));
      var tpl = document.getElementById(d.thumb);
      if (tpl) q.appendChild(tpl.content.cloneNode(true));
      body.appendChild(q);

      var typing = el('div', 'typing', '<i></i><i></i><i></i>'); typing.setAttribute('aria-label', 'Agent is thinking');
      var t = 350;
      if (state.tools) {
        later(id, t, function () {
          body.appendChild(el('div', 'toolcall', 'using the tools at sehn.ai'));
        });
        t += 650;
      }
      later(id, t, function () { body.appendChild(typing); });
      later(id, t + 900, function () {
        typing.remove();
        var a = el('div', 'bubble bubble--agent' + (state.tools ? ' is-right' : ''));
        a.appendChild(document.createTextNode(d[state.tools ? 'on' : 'off']));
        a.appendChild(el('span', 'bubble__tag', state.tools ? 'checked with sehn.ai ✓' : 'confident, but wrong'));
        body.appendChild(a);
      });
    }

    $$('.chat__tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        touched = true;
        $$('.chat__tab').forEach(function (x) { x.setAttribute('aria-selected', String(x === tab)); });
        state.demo = tab.dataset.demo; render();
      });
    });
    sw.addEventListener('click', function () {
      touched = true;
      state.tools = sw.getAttribute('aria-pressed') !== 'true';
      sw.setAttribute('aria-pressed', String(state.tools));
      render();
    });

    // Start when it comes into view; if nobody touches it, flip the switch once by itself.
    onFirstView(body, function () {
      render();
      setTimeout(function () {
        if (touched) return;
        state.tools = true; sw.setAttribute('aria-pressed', 'true'); render();
      }, reduce ? 4000 : 4200);
    });
  })();

  // ---------- Magic Eye: hold to peek ----------
  (function () {
    var btn = $('#peek'), stereo = $('#stereo');
    if (!btn) return;
    function on(e) { if (e) e.preventDefault(); stereo.classList.add('is-peeking'); btn.textContent = 'There it is'; }
    function off() { stereo.classList.remove('is-peeking'); btn.textContent = 'Hold to peek'; }
    btn.addEventListener('pointerdown', on);
    ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (ev) { btn.addEventListener(ev, off); });
    btn.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') on(e); });
    btn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') off(); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  })();

  // ---------- jumps: no smooth scroll, so the camera doesn't fly through the whole eye on the way ----------
  function jumpY(y) {
    var html = document.documentElement, was = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, Math.max(0, Math.round(y)));
    html.style.scrollBehavior = was;
  }
  function jumpTo(el) {
    var hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 68;
    jumpY(el.getBoundingClientRect().top + window.scrollY - hh - 16);
  }

  // ---------- two doors: the MCP waitlist (AI agents) and talk to us (robots), both sent to HubSpot ----------
  // Both go to the HubSpot form "sehn.ai API key request". Its notification email (set in HubSpot, under the form's
  // settings) goes to whoever is set there, so they can write to each person and ask what they want Sehn to see.
  (function () {
    var HS_PORTAL = '246360482';
    var HS_FORM = '8d7dfcd6-e21c-44d4-984f-2a887915d7d3';
    var KINDS = {
      agents: {
        card: $('#join-agents'), form: $('#waitlist-form'),
        required: ['firstname', 'lastname', 'email'],
        message: function (see) {
          return 'MCP WAITLIST (AI agents)\nWhat should the agent see: ' + (see || 'not given yet') +
            '\nAnton / Diana: please write to them and ask who they are and what they want Sehn to see.';
        },
        subject: 'sehn.ai MCP waitlist', label: 'Put me on the waitlist →', event: 'mcp_waitlist',
        thanks: function (d) { return ['You’re on the list, ' + d.firstname + '!',
          'We’ll write to ' + d.email + ' when the Sehn MCP opens, and maybe before, to hear what you want it to see.']; }
      },
      robots: {
        card: $('#join-robots'), form: $('#talk-form'),
        required: ['firstname', 'lastname', 'email', 'see'],
        message: function (see) { return 'ROBOTS: TALK TO US\nWhat should the robots see better: ' + see + '\nAnton / Diana: please reply.'; },
        subject: 'sehn.ai for our robots', label: 'Send →', event: 'talk_robots',
        thanks: function (d) { return ['Thanks, ' + d.firstname + '!', 'Anton or Diana will write to ' + d.email + ' soon.']; }
      }
    };

    function opener(K) { return K.card && $('.door__open', K.card); }
    function openDoor(K) {
      if (!K || !K.form) return;
      K.form.hidden = false;
      var b = opener(K);
      if (b) { b.setAttribute('aria-expanded', 'true'); b.hidden = true; }
    }
    function firstField(K) { return K.form && K.form.querySelector('input[name="firstname"]'); }

    Object.keys(KINDS).forEach(function (k) {
      var K = KINDS[k];
      if (!K.form) return;
      K.form.hidden = true;
      var b = opener(K);
      if (b) b.addEventListener('click', function () { openDoor(K); var f = firstField(K); if (f) f.focus(); });
      setup(K);
    });

    $$('a[data-open]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var K = KINDS[a.getAttribute('data-open')];
        if (!K || !K.card) return;
        e.preventDefault();
        openDoor(K);
        jumpTo(K.card);
        if (history.replaceState) history.replaceState(null, '', '#' + K.card.id);
        var f = firstField(K); if (f) f.focus({ preventScroll: true });
      });
    });
    $$('a[data-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href').slice(1), el = id && document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        if (id === 'top') jumpY(0); else jumpTo(el);
        if (history.replaceState) history.replaceState(null, '', id === 'top' ? location.pathname + location.search : '#' + id);
      });
    });
    // arriving with #join-agents or #join-robots in the address: that door open
    Object.keys(KINDS).forEach(function (k) { var K = KINDS[k]; if (K.card && location.hash === '#' + K.card.id) openDoor(K); });

    function setup(K) {
      var form = K.form, status = $('.form-status', form), submit = $('button[type="submit"]', form);
      function val(n) { var f = form.elements[n]; return f ? f.value.trim() : ''; }
      function setStatus(text, isError) { status.textContent = text; status.classList.toggle('is-error', !!isError); }
      form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') e.target.setAttribute('aria-invalid', 'false'); });
      function mailto(d) {
        var text = 'Hi Anton and Diana,\n\n' + d.message + '\n\nName: ' + d.firstname + ' ' + d.lastname +
          (d.company ? '\nCompany or lab: ' + d.company : '') + (d.jobtitle ? '\nRole: ' + d.jobtitle : '') + '\n\nThanks!';
        return 'mailto:anton@mindsprings.ai,diana@mindsprings.ai?subject=' +
          encodeURIComponent(K.subject + (d.company ? ': ' + d.company : '')) + '&body=' + encodeURIComponent(text);
      }
      function showError(d) {
        status.innerHTML = '';
        status.classList.add('is-error');
        status.appendChild(document.createTextNode('Sorry, that didn’t go through. Please try again, or '));
        var a = document.createElement('a'); a.href = mailto(d); a.textContent = 'send it by email';
        status.appendChild(a);
        status.appendChild(document.createTextNode('.'));
      }
      function showThanks(d) {
        var t = K.thanks(d);
        form.innerHTML = '<h4 class="form-thanks__title"></h4><p class="form-thanks"></p>';
        form.firstChild.textContent = t[0];
        form.lastChild.textContent = t[1];
        form.setAttribute('tabindex', '-1'); form.focus();
      }
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var first = null;
        K.required.forEach(function (n) {
          var f = form.elements[n], v = f.value.trim();
          var bad = !v || (n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
          f.setAttribute('aria-invalid', String(bad));
          if (bad && !first) first = f;
        });
        if (first) {
          setStatus(first.name === 'email' && first.value.trim() ? 'Please check your email address.' : 'Please fill in the fields marked with *.', true);
          first.focus();
          return;
        }
        var d = { firstname: val('firstname'), lastname: val('lastname'), email: val('email'), company: val('company'), jobtitle: val('jobtitle') };
        d.message = K.message(val('see'));
        if (val('website')) { showThanks(d); return; } // a bot filled the hidden field

        var body = {
          fields: ['firstname', 'lastname', 'email', 'company', 'jobtitle', 'message']
            .filter(function (k) { return d[k]; })
            .map(function (k) { return { objectTypeId: '0-1', name: k, value: d[k] }; }),
          context: { pageUri: location.href, pageName: document.title + ' · ' + K.subject }
        };
        submit.disabled = true; submit.textContent = 'Sending…'; setStatus('');
        fetch('https://api.hsforms.com/submissions/v3/integration/submit/' + HS_PORTAL + '/' + HS_FORM, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        }).then(function (r) {
          if (!r.ok) throw new Error('HubSpot ' + r.status);
          if (window.gtag) window.gtag('event', 'generate_lead', { form: K.event });
          showThanks(d);
        }).catch(function () {
          submit.disabled = false; submit.textContent = K.label;
          showError(d);
        });
      });
    }
  })();

  // ---------- v6: the journey into the eye, for whoever wants it ----------
  // The product comes first; the dive's track after it. This keeps the journey's own things in step with the scroll:
  // the captions over the scene, the chapters, the skip, what a visitor has already seen (kept in this browser only,
  // so the intro isn't played to them again), and watching it while it plays by itself.
  (function () {
    var html = document.documentElement, track = $('.track'), front = $('.front');
    if (!track || !front) return;
    var P_REST = 0.66;   // where the track leaves the camera, in the forest at rest (as in dive.js)
    var KEY = 'sehn-seen', seen = {};
    try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { seen = {}; }
    function remember(k) {
      if (seen[k]) return;
      seen[k] = 1;
      try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {}
    }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function docTop(el) { return el.getBoundingClientRect().top + window.scrollY; }
    function mid(el) { return docTop(el) + el.offsetHeight / 2 - M.vh / 2; }   // the scroll that puts el in the middle
    function set(c, on) { if (html.classList.contains(c) !== on) html.classList.toggle(c, on); }

    var caps = { start: $('#jcap-start'), retina: $('#jcap-retina'), nerve: $('#jcap-nerve'), plate3: $('#jcap-plate3') };
    var E = { retina: $('#retina .arrive__box'), journey: $('#journey'), v1: $('#v1'), v1c: $('#v1 .cap'), learn: $('#learn'), learnc: $('#learn .cap'),
      breath: $('#resonance'), end: $('#end'), endc: $('#end .cap') };
    var M = { vh: window.innerHeight };
    // where things are, as scroll positions (dive.js puts each part of the way on where its element is: data-u, data-at)
    function measure() {
      var vh = M.vh = window.innerHeight;
      M.T = track.offsetTop;
      M.E = M.T + track.offsetHeight - vh;
      M.retina = E.retina ? mid(E.retina) : M.E + vh;
      M.nerve0 = E.journey ? docTop(E.journey) - vh * 0.6 : M.E + vh;
      M.v1 = E.v1 ? docTop(E.v1) - vh * 0.85 : M.nerve0 + vh;
      M.learn = E.learn ? docTop(E.learn) - vh * 0.45 : M.v1 + vh;
      M.res0 = E.breath ? docTop(E.breath) - vh * 0.3 : M.learn + vh;
      M.rest = E.end ? docTop(E.end) - vh * 0.4 : M.res0 + vh;
      M.endY = E.endc ? mid(E.endc) : M.rest;
    }
    var CH = ['eye', 'retina', 'nerve', 'cortex', 'learn', 'end'];
    function chStart(k) {   // where each part begins, on the way down
      return { eye: M.T - M.vh * 0.4, retina: M.T + (M.E - M.T) * 0.15 / P_REST, nerve: M.nerve0, cortex: M.v1, learn: M.learn, end: M.rest - M.vh * 0.1 }[k];
    }
    function chTarget(k) {  // where a jump to it lands
      return { eye: M.T, retina: M.retina, nerve: M.nerve0 + 2, cortex: E.v1c ? mid(E.v1c) : M.v1, learn: E.learnc ? mid(E.learnc) : M.learn, end: M.endY }[k];
    }
    function chAt(y) { var c = null; CH.forEach(function (k) { if (y >= chStart(k)) c = k; }); return c; }

    var rail = {};
    $$('.site-nav--journey a[data-ch]').forEach(function (a) { rail[a.getAttribute('data-ch')] = a; });
    var navP = $('.site-nav a[data-nav="product"]'), navJ = $('.site-nav a[data-nav="journey"]');
    function fadeCap(c, v) {
      if (!c) return;
      v = Math.round(v * 100) / 100;
      if (c._o === v) return;
      c._o = v;
      c.style.opacity = v;
      c.style.visibility = v > 0 ? 'visible' : 'hidden';
    }

    var cur = null, introPlayed = false, ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY, vh = M.vh, p = P_REST * clamp((y - M.T) / Math.max(1, M.E - M.T), 0, 1);
      var inJ = y >= M.T - vh * 0.4;
      set('v6-journey', inJ); set('v6-front', !inJ); set('v6-past-hero', y > vh * 0.35);
      var intro = inJ && y < M.E - vh * 0.05;
      set('v6-intro', intro);
      // the first screen's copy fades as it goes up past the eye
      var ff = 1 - smooth(vh * 0.04, vh * 0.3, y);
      front.style.setProperty('--ff', ff.toFixed(3));
      front.classList.toggle('is-gone', ff < 0.03);
      if (y >= M.T && p > 0.2 && p < 0.5) introPlayed = true;   // seen falling through it (a jump past it doesn't count)
      // the captions: at the start (as the night falls away), in the fall onto the retina, along the nerve, in Plate III's pause
      fadeCap(caps.start, inJ ? smooth(M.T - vh * 0.3, M.T - vh * 0.04, y) * (1 - smooth(0.006, 0.035, p)) : 0);
      fadeCap(caps.retina, smooth(0.15, 0.18, p) * (1 - smooth(0.35, 0.39, p)));
      var n = M.v1 - M.nerve0;
      fadeCap(caps.nerve, smooth(M.nerve0 + n * 0.12, M.nerve0 + n * 0.25, y) * (1 - smooth(M.nerve0 + n * 0.75, M.nerve0 + n * 0.92, y)));
      var r1 = M.res0 + (M.rest - M.res0) * (0.86 - 0.72) / (0.9 - 0.72);   // Plate III plays from u .72 to .86 (dive.js: U_R0, U_R1)
      fadeCap(caps.plate3, smooth(M.res0 - vh * 0.04, M.res0 + vh * 0.06, y) * (1 - smooth(r1 - vh * 0.12, r1 - vh * 0.02, y)));
      // the parts: where we are, and what has been seen
      var c = inJ ? chAt(y) : null;
      if (c !== cur) {
        cur = c;
        if (c) remember(c);
        Object.keys(rail).forEach(function (k) {
          var a = rail[k];
          a.classList.toggle('is-now', k === c);
          a.classList.toggle('is-seen', !!seen[k]);
          if (k === c) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
        });
      }
      set('v6-replay', !intro && c === 'retina' && !introPlayed);   // came straight to the retina: the intro is there to see
      set('v6-end', c === 'end');
      if (navP) navP.classList.toggle('is-here', !inJ && y > vh * 0.5);
      if (navJ) navJ.classList.toggle('is-here', inJ);
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    function remeasure() { measure(); onScroll(); }
    measure(); update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', remeasure);
    window.addEventListener('load', remeasure);
    if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);
    document.addEventListener('toggle', remeasure, true);   // a plate's legend opened or closed

    // going in: the first time from the eye; once the intro has been seen, straight to the retina (Replay is there)
    function go(k) { if (watching) pause(); measure(); jumpY(chTarget(k)); }
    $$('a[data-journey]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); go(seen.retina ? 'retina' : 'eye'); });
    });
    $$('a[data-ch]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); go(a.getAttribute('data-ch')); });
    });
    $$('a[data-next]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var i = CH.indexOf(cur);
        if (i >= 0 && i < CH.length - 1) go(CH[i + 1]);
      });
    });

    // ---- watching: the text hidden ("Watch the journey", the dive's switch), and the journey playing by itself ----
    var bareBtn = $('#bare'), playBtn = $('#watch-play'), watching = false, raf = 0, lastT = 0, pos = 0, speed = 0;
    var SECONDS = 70;   // the whole way, from the eye to the capillary at rest
    var noAuto = /[?&]bare\b/.test(location.search);   // ?bare is for looking at the painting, not for playing it
    function isBare() { return html.classList.contains('bare'); }
    function setBare(on) { if (bareBtn && isBare() !== on) bareBtn.click(); }
    function showPlay() {
      if (!playBtn) return;
      playBtn.hidden = !isBare();
      playBtn.textContent = watching ? '❚❚' : '▶';
      playBtn.setAttribute('aria-label', watching ? 'Pause' : 'Play');
    }
    function play() {
      measure();
      var y = window.scrollY;
      if (y >= M.endY - 2 || y < M.T - M.vh * 0.4) { jumpY(M.T); y = M.T; }   // from the start: at the end already, or not in yet
      speed = Math.max(40, (M.endY - M.T) / SECONDS);
      watching = true; pos = y; lastT = 0;
      html.style.scrollBehavior = 'auto';
      cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
      showPlay();
    }
    function pause() {
      if (!watching) return;
      watching = false;
      cancelAnimationFrame(raf);
      html.style.scrollBehavior = '';
      showPlay();
    }
    function step(now) {
      if (!watching) return;
      var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
      lastT = now;
      pos += speed * dt;
      if (pos >= M.endY) {   // there: the text comes back, with the way on
        window.scrollTo(0, M.endY);
        pause();
        setTimeout(function () { setBare(false); }, 700);
        return;
      }
      window.scrollTo(0, pos);
      raf = requestAnimationFrame(step);
    }
    var wasBare = isBare();
    if (window.MutationObserver) new MutationObserver(function () {
      var b = isBare();
      if (b === wasBare) return;
      wasBare = b;
      if (b && !noAuto) play();
      if (!b) pause();
      noAuto = false;
      showPlay();
    }).observe(html, { attributes: true, attributeFilter: ['class'] });
    if (playBtn) playBtn.addEventListener('click', function () { if (watching) pause(); else play(); });
    $$('a[data-watch]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        measure(); jumpY(M.T);
        if (isBare()) play(); else setBare(true);   // (turning the text off starts it)
      });
    });
    // scrolling, a key or a tap takes over from the player (the switch stays on; ▶ goes on from there)
    function takeOver(e) {
      if (!watching) return;
      if (e.target && e.target.closest && e.target.closest('.dive-ctl')) return;
      pause();
    }
    window.addEventListener('wheel', takeOver, { passive: true });
    window.addEventListener('touchstart', takeOver, { passive: true });
    window.addEventListener('mousedown', takeOver);
    window.addEventListener('keydown', function (e) { if (/^(Arrow|Page|Home$|End$| $)/.test(e.key)) takeOver(e); });
  })();
})();
