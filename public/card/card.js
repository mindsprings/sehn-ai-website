/* sehn.ai/card: contact cards that live in their own link.
 *
 * No server, no database. A card is the link itself:  /card/#1<data>
 *   #1<data>  shows a card        #n<data>  opens the editor prefilled        (no hash)  empty editor
 * <data> = base64url(UTF-8 of the fields below, one per line). The part after # is never sent to
 * any server. "My card" is remembered only in this browser (localStorage).
 */
(function () {
  'use strict';
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  var FIELDS = ['n', 't', 'o', 'p', 'w', 'e', 'l', 'u']; // name, role, company, phone, WhatsApp ('=' same as phone), email, LinkedIn, website
  var KEY = 'sehn.card.mine', FROM = 'sehn.card.from';
  var BASE = location.href.split('#')[0];
  var $ = function (id) { return document.getElementById(id); };

  // ---------- storage that never throws (private mode, file://) ----------
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function ssGet(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ---------- encoding ----------
  function b64e(str) {
    var b = new TextEncoder().encode(str), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64d(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), b = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  }
  function clean(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 120); }
  function pack(d) { return b64e(FIELDS.map(function (k) { return clean(d[k]); }).join('\n').replace(/\n+$/, '')); }
  function unpack(s) {
    var parts = b64d(s).split('\n'), d = {};
    FIELDS.forEach(function (k, i) { d[k] = clean(parts[i]); });
    return d;
  }

  // ---------- checking what people type (and what a link carries) ----------
  function tel(s) { // '+<digits>' or ''
    s = String(s || '').replace(/[\s().\-\/]/g, '');
    if (/^00\d/.test(s)) s = '+' + s.slice(2);
    return /^\+\d{7,15}$/.test(s) ? s : '';
  }
  function okMail(s) { return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(s); }
  function liStore(s) { // -> handle, or '/company/x/' style path, or '' if not LinkedIn
    s = clean(s); if (!s) return '';
    if (/^@?[A-Za-z0-9\-_%]{2,100}$/.test(s)) return s.replace(/^@/, '');
    var u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch (e) { return ''; }
    if (!/(^|\.)linkedin\.com$/i.test(u.hostname)) return '';
    var m = u.pathname.match(/^\/in\/([^\/]+)\/?$/);
    if (m) return decodeURIComponent(m[1]);
    return u.pathname.length > 1 ? u.pathname.replace(/\/?$/, '/') : '';
  }
  function liUrl(v) {
    if (!v) return '';
    if (v.charAt(0) === '/') return /^\/[A-Za-z0-9\-_%\/]+$/.test(v) ? 'https://www.linkedin.com' + v : '';
    return /^[^\s\/?#]+$/.test(v) ? 'https://www.linkedin.com/in/' + encodeURIComponent(v) + '/' : '';
  }
  function liShow(v) { return v.charAt(0) === '/' ? v.replace(/^\/|\/$/g, '') : 'in/' + v; }
  function liEdit(v) { if (!v) return ''; if (/^https?:|\.|^linkedin/i.test(v)) return v; return 'linkedin.com/' + liShow(v); }
  function webStore(s) {
    s = clean(s).replace(/^https?:\/\//i, ''); if (!s) return '';
    var u; try { u = new URL('https://' + s); } catch (e) { return ''; }
    if (u.hostname.indexOf('.') < 1 || /\s/.test(s)) return '';
    return (u.hostname.replace(/^www\./, '') + u.pathname + u.search).replace(/\/$/, '');
  }
  function webUrl(v) { return v && webStore(v) === v ? 'https://' + v : ''; }
  function nameParts(n) {
    var w = clean(n).split(/\s+/).filter(Boolean), pre = [];
    while (w.length > 1 && /\.$/.test(w[0])) pre.push(w.shift());
    while (w.length > 1 && !/^\p{L}/u.test(w[w.length - 1])) w.pop(); // drop trailing emoji etc.
    return { pre: pre.join(' '), first: w[0] || '', last: w.length > 1 ? w[w.length - 1] : '', mid: w.slice(1, -1).join(' ') };
  }
  function initials(n) { var p = nameParts(n); return ((Array.from(p.first)[0] || '') + (Array.from(p.last)[0] || '')).toUpperCase(); }
  function waOf(d) { return d.w === '=' ? tel(d.p) : tel(d.w); }

  // ---------- QR codes ----------
  function qrSvg(text, ecl) {
    var q = qrcode(0, ecl || 'M'); q.addData(text, 'Byte'); q.make();
    var n = q.getModuleCount(), m = 2, size = n + 2 * m, path = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) path += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges">' +
      '<rect width="' + size + '" height="' + size + '" fill="#FFFFFF"/><path d="' + path + '" fill="#111111"/></svg>';
  }

  // ---------- vCard ----------
  function vEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
  function vFold(line) { var out = []; while (line.length > 70) { out.push(line.slice(0, 70)); line = ' ' + line.slice(70); } out.push(line); return out.join('\r\n'); }
  function vcard(d, link, compact) {
    var p = nameParts(d.n), L = ['BEGIN:VCARD', 'VERSION:3.0'], i = 0;
    L.push('N:' + [p.last, [p.first, p.mid].filter(Boolean).join(' '), '', p.pre, ''].map(vEsc).join(';'));
    L.push('FN:' + vEsc(d.n));
    if (d.o) L.push('ORG:' + vEsc(d.o));
    if (d.t) L.push('TITLE:' + vEsc(d.t));
    if (tel(d.p)) L.push('TEL;TYPE=CELL:' + tel(d.p));
    var wa = waOf(d);
    if (wa && wa !== tel(d.p)) { i++; L.push('item' + i + '.TEL:' + wa, 'item' + i + '.X-ABLabel:WhatsApp'); }
    if (okMail(d.e)) L.push('EMAIL;TYPE=INTERNET:' + d.e);
    if (liUrl(d.l)) { i++; L.push('item' + i + '.URL:' + liUrl(d.l), 'item' + i + '.X-ABLabel:LinkedIn'); }
    if (webUrl(d.u)) { i++; L.push('item' + i + '.URL:' + webUrl(d.u), 'item' + i + '.X-ABLabel:Website'); }
    if (link && !compact) { i++; L.push('item' + i + '.URL:' + link, 'item' + i + '.X-ABLabel:Card'); }
    L.push('END:VCARD');
    return L.map(vFold).join('\r\n') + '\r\n';
  }
  function fileName(n) { return (clean(n).replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_') || 'contact').slice(0, 40); }
  function saveVcf(d, link) {
    var blob = new Blob([vcard(d, link)], { type: 'text/vcard;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = fileName(d.n) + '.vcf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  // ---------- small DOM helpers ----------
  function row(k, v, href) {
    var li = document.createElement('li'), a = document.createElement('a');
    a.href = href;
    if (/^https:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    [['k', k], ['v', v], ['go', '→']].forEach(function (x) { var s = document.createElement('span'); s.className = x[0]; s.textContent = x[1]; a.appendChild(s); });
    if (/^https:/.test(href)) a.lastChild.textContent = '↗';
    li.appendChild(a); return li;
  }
  function show(id) {
    ['v-card', 'v-make', 'v-broken'].forEach(function (v) { $(v).hidden = v !== id; });
    if (id !== 'v-card') { $('f-note').hidden = true; $('f-mine').hidden = true; }
  }
  function say(msg) { $('o-msg').textContent = msg; }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove(); return ok ? Promise.resolve() : Promise.reject();
  }

  // ---------- card view ----------
  var cur = null, curLink = '';
  function renderCard(d, hash) {
    cur = d; curLink = BASE + '#' + hash;
    var first = nameParts(d.n).first || d.n;
    document.title = d.n + ' · contact card';
    $('c-ini').textContent = initials(d.n);
    $('c-name').textContent = d.n;
    $('c-role').textContent = [d.t, d.o].filter(Boolean).join(' · ');
    var rows = $('c-rows'); rows.textContent = '';
    var p = tel(d.p), wa = waOf(d), hi = encodeURIComponent('Hi ' + first + ', ');
    if (p) rows.appendChild(row('Call', d.p, 'tel:' + p));
    if (wa) rows.appendChild(row('WhatsApp', d.w === '=' ? d.p : d.w, 'https://wa.me/' + wa.slice(1) + '?text=' + hi));
    if (p) rows.appendChild(row('Text (SMS)', d.p, 'sms:' + p + '?&body=' + hi));
    if (okMail(d.e)) rows.appendChild(row('Email', d.e, 'mailto:' + d.e));
    if (liUrl(d.l)) rows.appendChild(row('LinkedIn', liShow(d.l), liUrl(d.l)));
    if (webUrl(d.u)) rows.appendChild(row('Website', d.u, webUrl(d.u)));
    $('c-save').textContent = 'Save ' + first + '’s contact';

    var mine = lsGet(KEY) === hash;
    $('owner').hidden = !mine;
    $('send-box').hidden = mine;
    $('f-note').hidden = mine;
    $('f-mine').hidden = mine;
    if (mine) renderOwner(d);
    else renderSend(d, first, p, wa);
    show('v-card');
  }

  function renderOwner(d) {
    $('o-qr').innerHTML = qrSvg(curLink, curLink.length > 260 ? 'L' : 'M');
    $('o-vqr').innerHTML = qrSvg(vcard(d, curLink, true), 'L');
    say('');
    lockImage(d, curLink);
    var from = ssGet(FROM), back = $('o-back');
    back.hidden = !(from && from.url && from.first);
    if (!back.hidden) {
      back.textContent = '';
      back.appendChild(document.createTextNode('Did you send your contact to ' + from.first + '? '));
      var a = document.createElement('a'); a.href = from.url; a.textContent = 'Back to ' + from.first + '’s card';
      back.appendChild(a);
    }
  }

  var target = null;
  function renderSend(d, first, p, wa) {
    target = { first: first, p: p, wa: wa, e: okMail(d.e) ? d.e : '' };
    $('send-t').textContent = 'Send ' + first + ' your contact';
    $('s-wa').hidden = !wa; $('s-sms').hidden = !p; $('s-mail').hidden = !target.e;
    var primary = wa ? 's-wa' : (target.e ? 's-mail' : 's-sms');
    ['s-wa', 's-sms', 's-mail'].forEach(function (id) { $(id).className = id === primary ? 'save' : 'alt'; });
    $('send').hidden = !(wa || p || target.e);
    $('send').previousElementSibling.hidden = $('send').hidden;
    $('send-err').textContent = '';
  }

  function sendField(n) { var el = $('send').elements[n]; return el ? clean(el.value) : ''; }

  $('send').addEventListener('submit', function (e) {
    e.preventDefault();
    var how = (e.submitter && e.submitter.value) || 'wa', t = target;
    if (!sendField('name')) { $('send-err').textContent = 'Please add your name.'; $('send').elements.name.focus(); return; }
    $('send-err').textContent = '';
    var who = sendField('name') + (sendField('company') ? ' (' + sendField('company') + ')' : '');
    var lines = ['Hi ' + t.first + ', this is ' + who + '.'];
    if (sendField('met')) lines.push('We met at ' + sendField('met') + '.');
    var det = [];
    if (sendField('phone')) det.push('Phone: ' + sendField('phone'));
    if (sendField('email')) det.push('Email: ' + sendField('email'));
    if (sendField('linkedin')) det.push('LinkedIn: ' + sendField('linkedin'));
    if (det.length) { lines.push('', 'My contact:'); lines = lines.concat(det); }
    lines.push('', '(sent from sehn.ai/card)');
    var text = encodeURIComponent(lines.join('\n')), url;
    if (how === 'wa' && t.wa) url = 'https://wa.me/' + t.wa.slice(1) + '?text=' + text;
    else if (how === 'sms' && t.p) url = 'sms:' + t.p + '?&body=' + text;
    else if (t.e) url = 'mailto:' + t.e + '?subject=' + encodeURIComponent('Contact from sehn.ai/card: ' + who) + '&body=' + text;
    if (url) go(url);
  });
  function go(url) { if (window.__cardGo) window.__cardGo(url); else window.location.href = url; } // tests replace __cardGo

  $('s-make').addEventListener('click', function () {
    ssSet(FROM, { url: location.href, first: target ? target.first : '' });
    location.hash = 'n' + pack({ n: sendField('name'), o: sendField('company'), p: sendField('phone'), w: '=', e: sendField('email'), l: sendField('linkedin') });
    window.scrollTo(0, 0);
  });

  $('c-save').addEventListener('click', function () { if (cur) saveVcf(cur, curLink); });

  $('o-copy').addEventListener('click', function () {
    copyText(curLink).then(function () { say('Link copied.'); }, function () { say('Copy did not work. Here is your link: ' + curLink); });
  });
  $('o-share').addEventListener('click', function () {
    if (navigator.share) navigator.share({ title: cur.n + ' · contact card', url: curLink }).catch(function () {});
    else copyText(curLink).then(function () { say('Link copied. Paste it wherever you like.'); }, function () { say(curLink); });
  });
  $('o-edit').addEventListener('click', function () { location.hash = 'n' + pack(cur); window.scrollTo(0, 0); });
  $('o-forget').addEventListener('click', function () { lsDel(KEY); route(); });
  $('o-lock').addEventListener('click', lockClick);
  $('f-mine').addEventListener('click', function (e) { e.preventDefault(); lsSet(KEY, location.hash.slice(1)); route(); window.scrollTo(0, 0); });

  // ---------- lock-screen image ----------
  // Drawn in advance when the owner panel opens: phones (Safari above all) only allow the share sheet
  // directly inside the tap, not after waiting for fonts and drawing.
  var lock = { key: '', blob: null, name: '', waiting: false };
  var isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function lockClick() {
    if (lock.blob) return deliverLock();
    lock.waiting = true; say('One moment…');
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function deliverLock() {
    var file = null;
    try { file = new File([lock.blob], lock.name, { type: 'image/png' }); } catch (e) {}
    if (isPhone && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).then(function () {
        say('Saved? Now set it as your lock screen in your phone’s wallpaper settings.');
      }).catch(function (err) {
        if (!err || err.name !== 'AbortError') { downloadBlob(lock.blob, lock.name); say('Image saved to your downloads. Set it as your lock screen in your phone’s wallpaper settings.'); }
      });
    } else {
      downloadBlob(lock.blob, lock.name);
      say('Image saved. Set it as your lock screen in your phone’s wallpaper settings.');
    }
  }
  function lockImage(d, link) {
    if (lock.key === link) return;
    lock = { key: link, blob: null, name: fileName(d.n) + '_lockscreen.png', waiting: false };
    var W = 1179, H = 2556, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    var fonts = document.fonts ? Promise.all(['800 80px Mulish', '700 44px Mulish', '400 40px Mulish'].map(function (f) { return document.fonts.load(f); })) : Promise.resolve();
    fonts.catch(function () {}).then(function () {
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      function fit(text, weight, size, min, maxW) { do { g.font = weight + ' ' + size + 'px Mulish, Arial, sans-serif'; size -= 2; } while (g.measureText(text).width > maxW && size >= min); }
      g.fillStyle = '#111111'; fit(d.n, 800, 84, 44, 1040); g.fillText(d.n, W / 2, 1160);
      var sub = [d.t, d.o].filter(Boolean).join(' · ');
      if (sub) { g.fillStyle = '#C2457A'; fit(sub, 700, 46, 30, 1040); g.fillText(sub, W / 2, 1232); }
      var q = qrcode(0, link.length > 260 ? 'L' : 'M'); q.addData(link, 'Byte'); q.make();
      var n = q.getModuleCount(), quiet = 3, box = 760, cell = Math.floor(box / (n + 2 * quiet)), size = cell * (n + 2 * quiet);
      var x0 = Math.round((W - size) / 2), y0 = 1300;
      g.fillStyle = '#FFFFFF'; g.fillRect(x0, y0, size, size);
      g.fillStyle = '#111111';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x0 + (c + quiet) * cell, y0 + (r + quiet) * cell, cell, cell);
      g.fillStyle = '#6B6B6B'; g.font = '400 40px Mulish, Arial, sans-serif'; g.fillText('Scan for my contact', W / 2, y0 + size + 70);
      g.fillStyle = '#EC8DB4'; g.fillRect(W / 2 - 60, 2286, 120, 6);
      g.fillStyle = '#6B6B6B'; g.font = '700 32px Mulish, Arial, sans-serif'; g.fillText('sehn.ai/card', W / 2, 2346);
      cv.toBlob(function (blob) {
        if (lock.key !== link || !blob) return;
        lock.blob = blob;
        if (lock.waiting) { lock.waiting = false; downloadBlob(blob, lock.name); say('Image saved. Set it as your lock screen in your phone’s wallpaper settings.'); }
      }, 'image/png');
    });
  }

  // ---------- make / change ----------
  var M = $('make');
  function syncWa() { $('m-wa-f').hidden = M.elements.wsame.checked; }
  M.elements.wsame.addEventListener('change', syncWa);

  function renderMake(d) {
    var editing = !!(d && lsGet(KEY) && lsGet(KEY) === '1' + pack(d));
    $('m-title').textContent = editing ? 'Change your card' : 'Make your contact card';
    document.title = 'Your free contact card · sehn.ai';
    d = d || {};
    M.elements.n.value = d.n || ''; M.elements.t.value = d.t || ''; M.elements.o.value = d.o || '';
    M.elements.p.value = d.p || ''; M.elements.e.value = d.e || '';
    M.elements.l.value = liEdit(d.l || ''); M.elements.u.value = d.u || '';
    M.elements.wsame.checked = !d.p || d.w === '=' || (!!d.w && tel(d.w) === tel(d.p));
    M.elements.w.value = M.elements.wsame.checked ? '' : (d.w || '');
    syncWa();
    $('make-err').textContent = '';
    show('v-make');
  }

  M.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = M.elements, err = $('make-err');
    function fail(msg, el) { err.textContent = msg; if (el) el.focus(); }
    var d = { n: clean(f.n.value), t: clean(f.t.value), o: clean(f.o.value), p: clean(f.p.value), e: clean(f.e.value) };
    if (!d.n) return fail('Please add your name.', f.n);
    if (d.p && !tel(d.p)) return fail('Please write the phone number with country code, e.g. +1 415 555 0123.', f.p);
    if (f.wsame.checked) d.w = d.p ? '=' : '';
    else { d.w = clean(f.w.value); if (d.w && !tel(d.w)) return fail('Please write the WhatsApp number with country code, e.g. +43 660 123 4567.', f.w); }
    if (d.e && !okMail(d.e)) return fail('Please check the email address.', f.e);
    d.l = liStore(f.l.value);
    if (clean(f.l.value) && !d.l) return fail('Please paste your LinkedIn profile link, e.g. linkedin.com/in/yourname.', f.l);
    d.u = webStore(f.u.value);
    if (clean(f.u.value) && !d.u) return fail('Please check the website, e.g. yourcompany.com.', f.u);
    if (!d.p && !d.e && !d.l) return fail('Please add at least a phone number, email or LinkedIn, so people can reach you.', f.p);
    err.textContent = '';
    var hash = '1' + pack(d);
    lsSet(KEY, hash);
    location.hash = hash;
    window.scrollTo(0, 0);
  });

  // ---------- routing ----------
  function route() {
    var h = location.hash.slice(1), mine = lsGet(KEY);
    var my = $('my-link'); my.hidden = !mine || mine === h; if (mine) my.href = '#' + mine;
    try {
      if (h.charAt(0) === '1') {
        var d = unpack(h.slice(1));
        if (!d.n) throw new Error('no name');
        return renderCard(d, h);
      }
      if (h.charAt(0) === 'n') return renderMake(unpack(h.slice(1)));
      if (!h) return renderMake(null);
    } catch (e) { /* falls through */ }
    document.title = 'Card link incomplete · sehn.ai';
    show('v-broken');
  }
  window.addEventListener('hashchange', route);
  route();
})();
