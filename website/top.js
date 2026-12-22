/* Parnas: taal, menu, wisselaars, scènes, lezer, klimlijn, verschijnen bij scrollen, formulier. */

/* INSTELLEN: het adres dat het contactformulier ontvangt, bijvoorbeeld '/api/contact'.
   Het krijgt een POST met naam, email, taal en website (moet leeg zijn, anders is het spam). Antwoord 2xx = gelukt.
   Zolang dit leeg is, ziet de bezoeker het e-mailadres in plaats van een bevestiging. */
var FORMULIER_ADRES = '';

(function () {
  var doc = document, html = doc.documentElement;
  var $ = function (id) { return doc.getElementById(id); };
  var all = function (sel, el) { return [].slice.call((el || doc).querySelectorAll(sel)); };
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* kort geheugen tussen twee pagina's (waar de pil in het menu stond) */
  var kort = {
    get: function (k) { try { var v = window.sessionStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) {} try { var n = JSON.parse(window.name || '{}'); return n && n[k]; } catch (e2) { return null; } },
    set: function (k, v) { try { window.sessionStorage.setItem(k, JSON.stringify(v)); return; } catch (e) {} try { var n = {}; try { n = JSON.parse(window.name || '{}') || {}; } catch (e3) {} n[k] = v; window.name = JSON.stringify(n); } catch (e2) {} }
  };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  };

  /* taal */
  var lang = store.get('parnas-taal') === 'en' ? 'en' : 'nl';
  function t(key) { var s = DATA.t[lang][key]; return s == null ? DATA.t.nl[key] : s; }
  function applyLang() {
    html.lang = lang;
    doc.title = t(html.getAttribute('data-titel') || 'meta.title');
    all('[data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); });
    all('[data-th]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-th')); });
    all('[data-ta]').forEach(function (el) {
      el.getAttribute('data-ta').split(';').forEach(function (pair) {
        var i = pair.indexOf(':'); if (i > 0) el.setAttribute(pair.slice(0, i), t(pair.slice(i + 1)));
      });
    });
    all('[data-taal]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-taal') === lang)); });
    all('[data-nl]').forEach(function (a) { a.setAttribute('href', a.getAttribute(lang === 'en' && a.hasAttribute('data-en') ? 'data-en' : 'data-nl')); });
  }
  all('[data-taal]').forEach(function (b) {
    b.addEventListener('click', function () { lang = b.getAttribute('data-taal'); store.set('parnas-taal', lang); applyLang(); window.dispatchEvent(new Event('parnas-taal')); window.dispatchEvent(new Event('resize')); });
  });
  applyLang();

  /* menu: elke knop is een pagina; alleen Contact is het formulier onderaan, en krijgt de pil zodra dat in beeld is */
  var hierLink = doc.querySelector('.nav a[data-pagina]'), contactLink = doc.querySelector('.nav a[data-contact]'), contactBlok = $('contact');
  var wacht = 0;
  var balk = doc.querySelector('.balk');
  var bijContact = null;
  function stand() {
    wacht = 0;
    if (balk) { var vast = balk.getBoundingClientRect().top <= 0 && window.scrollY > 4; if (vast !== balk.classList.contains('vast')) balk.classList.toggle('vast', vast); }
    if (!hierLink || !contactLink || !contactBlok) return;
    // alleen iets aanraken als het echt wisselt; de marge voorkomt heen en weer springen als de adresbalk in- of uitschuift
    var bij = contactBlok.getBoundingClientRect().top <= window.innerHeight * (bijContact ? 0.6 : 0.45);
    if (bij === bijContact) return;
    bijContact = bij;
    if (bij) { hierLink.removeAttribute('aria-current'); contactLink.setAttribute('aria-current', 'true'); }
    else { contactLink.removeAttribute('aria-current'); hierLink.setAttribute('aria-current', 'page'); }
  }
  window.addEventListener('scroll', function () { if (!wacht) wacht = requestAnimationFrame(stand); }, { passive: true });
  stand();

  /* wisselaars: één knop aan, het bijbehorende paneel in beeld */
  all('[data-wissel]').forEach(function (w) {
    var knoppen = all('button', w);
    knoppen.forEach(function (b) {
      b.addEventListener('click', function () {
        knoppen.forEach(function (k) {
          var aan = k === b;
          k.setAttribute('aria-pressed', String(aan));
          var doel = k.getAttribute('data-toon'); if (doel && $(doel)) $(doel).hidden = !aan;
        });
        var getal = b.getAttribute('data-getal'), naar = w.getAttribute('data-naar');
        if (getal && naar && $(naar)) $(naar).textContent = getal;
      });
    });
  });


  /* glijders (menu, taal, schakelaars): één vlak dat naar de gekozen knop glijdt.
     Het vlak is een uitsnede uit een tweede laag met dezelfde woorden in de andere kleur, dus een letter kleurt precies
     om waar de rand hem raakt. Midden en breedte veren elk apart; in volle vaart rekt het vlak iets uit en wordt het iets
     platter, zoals een druppel. Tijdens het verplaatsen verandert alleen de uitsnede, dat blijft ook op een telefoon licht. */
  function glijder(groep, sel, isAan) {
    var sleutel = groep.getAttribute('data-glij');
    var items = all(sel, groep); if (items.length < 2) return;
    var laag = doc.createElement('span'); laag.className = 'glij-laag'; laag.setAttribute('aria-hidden', 'true');
    var kopie = items.map(function () { return laag.appendChild(doc.createElement('span')); });
    groep.appendChild(laag); groep.classList.add('glij-groep');
    var W = 2 * Math.PI / 0.46, H = 1 / 240;           // de veer: ruim een kwart seconde naar zijn plek, bijna zonder doorschieten
    var c = 0, b = 0, vc = 0, vb = 0, in_ = 0, vi = 0;  // midden, breedte, ingedrukt; met hun snelheden
    var tc = 0, tb = 0, ti = 0, boven = 0, hoog = 0, min = 0, max = 0, B = 0, HG = 0, loopt = 0, vorige = 0, rest = 0, vooruit = null, scherm = window.innerWidth;
    function meet() {
      B = laag.offsetWidth; HG = laag.offsetHeight;
      items.forEach(function (it, i) {
        var k = kopie[i], s = getComputedStyle(it), tekst = it.textContent;
        k.style.cssText = 'left:' + it.offsetLeft + 'px;top:' + it.offsetTop + 'px;width:' + it.offsetWidth + 'px;height:' + it.offsetHeight + 'px;font:' + s.fontWeight + ' ' + s.fontSize + '/1 ' + s.fontFamily + ';letter-spacing:' + s.letterSpacing + ';text-transform:' + s.textTransform;
        if (k.textContent !== tekst) k.textContent = tekst;
      });
      min = items[0].offsetLeft; max = items[items.length - 1].offsetLeft + items[items.length - 1].offsetWidth;
    }
    function doel() {
      var a = vooruit || items.filter(isAan)[0]; if (!a) return false;
      tb = a.offsetWidth; tc = a.offsetLeft + tb / 2; boven = a.offsetTop; hoog = a.offsetHeight; return true;
    }
    function teken() {
      var v = Math.abs(vc), rek = Math.min(v * 0.014, b * 0.2), plat = Math.min(2.5, v * 0.0018) + in_;
      var l = Math.max(min, c - b / 2 - (vc > 0 ? rek : 0)) + in_, r = Math.min(max, c + b / 2 + (vc < 0 ? rek : 0)) - in_;
      laag.style.clipPath = 'inset(' + (boven + plat).toFixed(2) + 'px ' + (B - r).toFixed(2) + 'px ' + (HG - boven - hoog + plat).toFixed(2) + 'px ' + l.toFixed(2) + 'px round 7px)';
    }
    function stap(nu) {
      rest += Math.min(0.05, (nu - (vorige || nu - 16)) / 1000); vorige = nu;
      while (rest >= H) {
        vc += (W * W * (tc - c) - 2 * 0.84 * W * vc) * H; c += vc * H;
        vb += (W * W * (tb - b) - 2 * W * vb) * H; b += vb * H;
        vi += (2.4 * W * W * (ti - in_) - 2 * 1.2 * W * vi) * H; in_ += vi * H;
        rest -= H;
      }
      if (Math.abs(tc - c) + Math.abs(tb - b) + Math.abs(ti - in_) < 0.08 && Math.abs(vc) + Math.abs(vb) + Math.abs(vi) < 1.5) { zet(); return; }
      teken(); loopt = requestAnimationFrame(stap);
    }
    function zet() { c = tc; b = tb; in_ = ti; vc = vb = vi = 0; if (loopt) cancelAnimationFrame(loopt); loopt = 0; vorige = 0; rest = 0; teken(); }
    function ga(direct) {
      if (!doel()) return;
      if (direct || calm) zet(); else if (!loopt) loopt = requestAnimationFrame(stap);
    }
    new MutationObserver(function () { vooruit = null; ga(false); }).observe(groep, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed'] });
    window.addEventListener('resize', function () { var anders = window.innerWidth !== scherm; if (!anders) return; scherm = window.innerWidth; meet(); ga(true); });
    window.addEventListener('parnas-taal', function () { meet(); ga(false); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { meet(); ga(!loopt); });
    // onder je vinger geeft het vlak iets mee
    items.forEach(function (it) {
      it.addEventListener('pointerdown', function () { if (it === (vooruit || items.filter(isAan)[0])) { ti = 1.5; ga(false); } });
      // een link naar een andere pagina: het vlak vertrekt meteen en gaat op de volgende pagina verder waar het was
      if (it.href && it.getAttribute('href').charAt(0) !== '#') it.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        vooruit = it; ga(false);
      });
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function () { if (ti) { ti = 0; ga(false); } }); });
    meet(); ga(true);
    if (sleutel) {
      var oud = kort.get('parnas-pil-' + sleutel);
      if (oud && oud.b && !calm && Date.now() - oud.t < 4000 && Math.abs(oud.c - tc) + Math.abs(oud.b - tb) > 1) { c = oud.c; b = oud.b; vc = oud.vc; vb = oud.vb; teken(); ga(false); }
      window.addEventListener('pagehide', function () { kort.set('parnas-pil-' + sleutel, { c: c, b: b, vc: vc, vb: vb, t: Date.now() }); });
      window.addEventListener('pageshow', function (e) { if (e.persisted) { vooruit = null; ti = 0; meet(); ga(true); } });
    }
  }
  all('.nav').forEach(function (n) { glijder(n, 'a', function (a) { return a.hasAttribute('aria-current'); }); });
  all('.taal, .wissel').forEach(function (g) { glijder(g, 'button, a', function (b) { return b.getAttribute('aria-pressed') === 'true' || b.hasAttribute('aria-current'); }); });

  /* wisselen in de cirkel: het getal telt soepel naar de nieuwe waarde en een golf loopt door de stippen */
  var kern = $('kern-getal');
  if (kern) {
    var cirkelSvg = kern.ownerSVGElement, C = 0, telt = 0;
    kern.setAttribute('data-nu', kern.textContent);
    var vb = cirkelSvg.viewBox && cirkelSvg.viewBox.baseVal; C = vb && vb.width ? vb.width / 2 : 300;
    all('.d, .kies', cirkelSvg).forEach(function (d) {
      var dx = d.cx.baseVal.value - C, dy = d.cy.baseVal.value - C;
      d.style.setProperty('--golf', (Math.sqrt(dx * dx + dy * dy) / C * 0.55).toFixed(3) + 's');
    });
    all('[data-wissel] button').forEach(function (b) {
      b.addEventListener('click', function () {
        var naar = parseInt(b.getAttribute('data-getal'), 10), van = parseInt(kern.getAttribute('data-nu'), 10);
        if (isNaN(naar) || naar === van) return;
        kern.setAttribute('data-nu', naar);
        if (calm) { kern.textContent = naar; return; }
        kern.textContent = van;
        cirkelSvg.classList.remove('golf'); void cirkelSvg.getBoundingClientRect(); cirkelSvg.classList.add('golf');
        cancelAnimationFrame(telt);
        var start = 0, duur = 900;
        (function tel(nu) {
          if (!start) start = nu;
          var p = Math.min(1, (nu - start) / duur), e = 1 - Math.pow(1 - p, 4);
          kern.textContent = Math.round(van + (naar - van) * e);
          if (p < 1) telt = requestAnimationFrame(tel);
        })(performance.now());
      });
    });
  }

  /* verschijnen bij scrollen, en de getallen tellen op */
  function tel(el) {
    var doel = parseFloat(el.getAttribute('data-tel')), start = null, duur = 1400;
    if (calm) { el.textContent = String(doel); return; }
    (function stap(now) {
      if (start === null) start = now;
      var u = Math.min(1, (now - start) / duur), e = 1 - Math.pow(1 - u, 3);
      el.textContent = String(Math.round(doel * e));
      if (u < 1) requestAnimationFrame(stap);
    })(performance.now());
  }
  var kaarten = all('[data-zien]');
  if (calm || !('IntersectionObserver' in window)) {
    kaarten.forEach(function (k) { k.classList.add('zien'); });
  } else {
    html.classList.add('zien-js');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        en.target.classList.add('zien');
        all('[data-tel]', en.target).forEach(tel);
      });
    }, { threshold: 0.18 });
    kaarten.forEach(function (k) { io.observe(k); });
  }

  /* de schermopname speelt alleen in beeld */
  ['rafini-video', 'rafini-video-2', 'rafini-video-3'].forEach(function (id) {
    var v = $(id);
    if (!v) return;
    if (calm) { v.removeAttribute('autoplay'); v.pause(); }
    else if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) v.play().catch(function () {}); else v.pause(); });
    }, { threshold: 0.25 }).observe(v);
  });


  /* thema's doorzoeken */
  var zoek = $('thema-zoek'), lijst = $('themas-lijst');
  if (zoek && lijst) {
    var plat = function (x) { return x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var regels = all('li', lijst);
    zoek.addEventListener('input', function () {
      var q = plat(zoek.value.trim()), n = 0;
      regels.forEach(function (li) { var ja = !q || plat(li.textContent).indexOf(q) > -1; li.hidden = !ja; if (ja) n++; });
      lijst.classList.toggle('zoekt', !!q);
      $('thema-tel').textContent = n;
      $('thema-geen').hidden = n > 0;
    });
  }

  /* contactformulier: controleert de velden; verstuurt in deze voorbeeldversie nog niets */
  var form = $('contact-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var naam = $('c-naam'), mail = $('c-mail'), ok = true;
    var zet = function (id, key) { var f = $(id); if (key) { f.setAttribute('data-t', key); f.textContent = t(key); ok = false; } else { f.removeAttribute('data-t'); f.textContent = ''; } };
    zet('f-naam', naam.value.trim() ? '' : 'fout.naam');
    var m = mail.value.trim();
    zet('f-mail', !m ? 'fout.email.leeg' : /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(m) ? '' : 'fout.email');
    var noot = $('form-noot');
    var meld = function (key) { if (key) { noot.setAttribute('data-t', key); noot.textContent = t(key); } else { noot.removeAttribute('data-t'); noot.textContent = ''; } };
    if (!ok) { meld(''); return; }
    if (!FORMULIER_ADRES) { meld('con.mis'); return; }
    var knop = form.querySelector('[type=submit]');
    if (knop.disabled) return;
    knop.disabled = true; meld('con.bezig');
    var data = new URLSearchParams(new FormData(form)); data.set('taal', lang);
    fetch(FORMULIER_ADRES, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); form.reset(); meld('con.ok'); })
      .catch(function () { meld('con.mis'); })
      .then(function () { knop.disabled = false; });
  });


  /* ---------- lezer: kiezen links, lezen rechts ---------- */
  all('[data-lezer]').forEach(function (l) {
    var tabs = all('[role=tab]', l), pan = all('[role=tabpanel]', l), nu = 0;
    // één pijl die naar de gekozen regel glijdt
    var lijst = tabs[0].parentNode, pijl = tabs[0].querySelector('svg').cloneNode(true);
    pijl.classList.add('lezer-pijl'); lijst.appendChild(pijl); lijst.classList.add('met-pijl');
    function wijs() { var b = tabs[nu]; pijl.style.transform = 'translate(' + (b.offsetLeft + b.offsetWidth - pijl.clientWidth) + 'px,' + (b.offsetTop + (b.offsetHeight - pijl.clientHeight) / 2) + 'px)'; }
    wijs(); window.addEventListener('resize', wijs); if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(wijs);
    requestAnimationFrame(function () { requestAnimationFrame(function () { pijl.classList.add('los'); }); });
    function kies(i, focus) {
      // de nieuwe tekst komt van de kant waar je naartoe gaat
      l.style.setProperty('--kant', i < nu ? -1 : 1); nu = i; wijs();
      tabs.forEach(function (b, j) { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; pan[j].classList.toggle('aan', i === j); });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () { kies(i); });
      b.addEventListener('keydown', function (e) {
        var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); kies((i + d + tabs.length) % tabs.length, true); }
      });
    });
  });

  /* ---------- de klimlijn: op de homepage volgt hij de regel onder de muis, op Filosofie de tekst in beeld ---------- */
  function zetPunt(vak, n) {
    all('.klim .punt', vak).forEach(function (p, i) { p.classList.toggle('nu', i + 1 === n); p.classList.toggle('geweest', i + 1 < n); });
    all('.klim .nr', vak).forEach(function (p, i) { p.classList.toggle('nu', i + 1 === n); });
  }
  all('[data-richting]').forEach(function (r) {
    all('[data-punt]', r).forEach(function (a) {
      var n = +a.getAttribute('data-punt');
      a.addEventListener('pointerenter', function () { zetPunt(r, n); });
      a.addEventListener('focus', function () { zetPunt(r, n); });
    });
    r.addEventListener('pointerleave', function () { zetPunt(r, 0); });
  });
  all('[data-tocht]').forEach(function (vak) {
    var stappen = all('[data-stap]', vak), pad = vak.querySelector('.pad'), nu = -1, raf = 0;
    function meet() {
      raf = 0;
      var m = window.innerHeight * 0.5, k = 0;
      // hoe ver: het gehele getal is de stap, de rest is de weg naar de volgende
      stappen.forEach(function (s, i) {
        var a = s.getBoundingClientRect(), b = stappen[i + 1] && stappen[i + 1].getBoundingClientRect();
        if (a.top <= m) k = i + (b ? Math.max(0, Math.min(1, (m - a.top) / (b.top - a.top))) : 0);
      });
      pad.style.strokeDashoffset = (1 - k / 5).toFixed(4);
      var n = Math.round(Math.floor(k)) + 1;
      if (n !== nu) { nu = n; zetPunt(vak, n); stappen.forEach(function (s, i) { s.classList.toggle('nu', i + 1 === n); }); }
    }
    vak.classList.add('leeft');
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(meet); }, { passive: true });
    window.addEventListener('resize', meet);
    meet();
  });

  /* ---------- scènes: van veel naar weinig ----------
     Elke richtlijn of elk dossier is een punt. De scène speelt één keer vanzelf af (p loopt van 0 naar 1), los van het scrollen. Zonder beweging (reduced motion) staat meteen het eindbeeld. */
  function loting(zaad) { return function () { zaad = (zaad * 1664525 + 1013904223) >>> 0; return zaad / 4294967296; }; }
  function zacht(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); }
  all('[data-scene]').forEach(function (el) {
    var soort = el.getAttribute('data-scene'), rafini = soort === 'r';
    var vast = el.querySelector('.scene-vast'), doek = el.querySelector('canvas'), c = doek.getContext('2d');
    var veld = el.querySelector('.scene-veld'), getal = el.querySelector('.scene-getal'), thema = el.querySelector('.scene-thema');
    var van = rafini ? 1200 : 3500, naar = rafini ? 54 : 127, set = 'zh';
    var B = 0, H = 0, V = null, punten = [], doelen = [], vak = 0, stip = 2, p = calm ? 1 : 0, speelt = false, duur = rafini ? 2400 : 3000, loopt = 0, zicht = false, vorigeTekst = '';
    var aan = 0, muis = -1, wisselT = 0, tijd = 0;
    if (calm) el.classList.add('stil');

    function leg() {
      var r = vast.getBoundingClientRect(), v = veld.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      B = r.width; H = r.height; if (!B || !H) return;
      doek.width = Math.round(B * dpr); doek.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      V = { x: v.left - r.left, y: v.top - r.top, b: v.width, h: v.height };
      var rnd = loting(rafini ? 54 : 127), i, k, rij;
      // het eindbeeld: een strak raster
      var kol = rafini ? (naar === 54 ? 9 : 8) : 13, rijen = Math.ceil(naar / kol), tussen = rafini ? 0.2 : 0.42;
      vak = Math.min(V.b / (kol + (kol - 1) * tussen), V.h / (rijen + (rijen - 1) * tussen), rafini ? 88 : 46);
      var pas = vak * (1 + tussen), bb = pas * kol - vak * tussen, hh = pas * rijen - vak * tussen;
      var x0 = B < 990 ? V.x + (V.b - bb) / 2 : V.x + V.b - bb, y0 = V.y + (V.h - hh) / 2;
      if (thema) thema.style.transform = 'translate(' + x0.toFixed(1) + 'px,' + (y0 + hh + 20).toFixed(1) + 'px)';
      doelen = [];
      // w: een rustige golf van linksboven naar rechtsonder
      for (i = 0; i < naar; i++) {
        var ko = i % kol, ri = Math.floor(i / kol);
        doelen.push({ x: x0 + ko * pas + vak / 2, y: y0 + ri * pas + vak / 2, w: (ko / (kol - 1) + ri / (rijen - 1)) / 2 });
      }
      // het beginbeeld: een fijn raster op precies dezelfde plek; de afstand is een vast aantal schermpunten, dus overal even strak
      var st = Math.max(2 / dpr, Math.round(Math.sqrt(bb * hh / van) * dpr) / dpr), kk = Math.round(bb / st), rr = Math.round(hh / st);
      var sx = Math.round((x0 + (bb - (kk - 1) * st) / 2) * dpr) / dpr, sy = Math.round((y0 + (hh - (rr - 1) * st) / 2) * dpr) / dpr, tref = {};
      stip = Math.max(2, Math.round(st * (rafini ? 0.24 : 0.4) * dpr)) / dpr;
      punten = [];
      // elk dossier dat overblijft ligt al in de buurt van zijn plek op de lijst: verspreid, maar nooit door elkaar
      if (!rafini) for (i = 0; i < naar; i++) {
        var c0 = Math.ceil((i % kol) * kk / kol), c1 = Math.ceil((i % kol + 1) * kk / kol) - 1, r0 = Math.ceil(Math.floor(i / kol) * rr / rijen), r1 = Math.ceil((Math.floor(i / kol) + 1) * rr / rijen) - 1;
        k = (r0 + Math.floor(rnd() * (r1 - r0 + 1))) * kk + c0 + Math.floor(rnd() * (c1 - c0 + 1)); tref[k] = i + 1;
      }
      for (i = 0; i < kk * rr; i++) {
        var q = { x: sx + (i % kk) * st, y: sy + Math.floor(i / kk) * st, d: -1, u: 0 };
        if (rafini) {
          // elke richtlijn hoort bij het thema waar hij het dichtst bij ligt
          var a = Math.min(kol - 1, Math.max(0, Math.floor((q.x - x0) / bb * kol))), z = Math.min(rijen - 1, Math.max(0, Math.floor((q.y - y0) / hh * rijen)));
          q.d = z * kol + a; q.los = q.d >= naar; q.d = Math.min(naar - 1, q.d);
        } else { q.u = (i % kk) / (kk - 1); if (tref[i]) q.d = tref[i] - 1; }
        punten.push(q);
      }
    }

    function blokje(x, y, m) { c.fillRect(x - m / 2, y - m / 2, m, m); }
    function teken() {
      c.clearRect(0, 0, B, H);
      if (!V) return;
      var i, q, e, d, m, g;
      if (rafini) {
        // de richtlijnen van een thema trekken samen tot een vakje
        c.fillStyle = '#7df2ab';
        for (i = 0; i < punten.length; i++) {
          q = punten[i]; d = doelen[q.d];
          e = zacht(0.08 + d.w * 0.4, 0.44 + d.w * 0.4, p); g = (0.6 + 0.4 * e) * (1 - zacht(0.34 + d.w * 0.4, 0.44 + d.w * 0.4, p));
          if (q.los) { g = 0.6 * (1 - zacht(0.3, 0.5, p)); e = 0; }
          if (g < 0.01) continue;
          c.globalAlpha = g; g = q.los ? 0 : 0.66 * e;
          blokje(q.x + (d.x - q.x) * g, q.y + (d.y - q.y) * g, stip);
        }
        for (i = 0; i < naar; i++) {
          d = doelen[i]; e = zacht(0.34 + d.w * 0.4, 0.6 + d.w * 0.4, p); g = zacht(0.32 + d.w * 0.4, 0.42 + d.w * 0.4, p);
          if (g < 0.01) continue;
          m = vak * (0.36 + 0.64 * e);
          c.globalAlpha = g; c.fillStyle = i === aan && p === 1 ? '#fff' : '#7df2ab';
          rond(d.x - m / 2, d.y - m / 2, m, m * 0.2);
        }
        // als het raster staat, stelt elk vakje zich voor
        if (p === 1) { toonThema(); thema.classList.add('aan'); } else thema.classList.remove('aan');
      } else {
        // nalopen van links naar rechts: wat klopt wordt stil, wat nagekeken moet worden licht op
        var los = zacht(0.5, 0.66, p), front = -0.12 + 1.24 * Math.max(0, Math.min(1, (p - 0.06) / 0.5));
        c.fillStyle = '#e6cffa';
        for (i = 0; i < punten.length; i++) {
          q = punten[i]; if (q.d >= 0) continue;
          e = (0.5 - 0.36 * zacht(-0.12, 0.12, front - q.u)) * (1 - los);
          if (e < 0.005) continue;
          c.globalAlpha = e; blokje(q.x, q.y, stip);
        }
        // wat overblijft, wordt een korte lijst
        for (i = 0; i < punten.length; i++) {
          q = punten[i]; if (q.d < 0) continue;
          d = doelen[q.d]; e = zacht(0.58 + d.w * 0.12, 0.88 + d.w * 0.12, p); g = zacht(-0.04, 0.08, front - q.u);
          m = stip * (1 + 0.5 * g) * (1 - e) + vak * e;
          c.globalAlpha = 0.5 + 0.5 * g; c.fillStyle = g > 0.5 ? '#fff' : '#e6cffa';
          rond(q.x + (d.x - q.x) * e - m / 2, q.y + (d.y - q.y) * e - m / 2, m, m * 0.24 * e);
        }
      }
      c.globalAlpha = 1;
    }
    function rond(x, y, m, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, m, m, r); else c.rect(x, y, m, m); c.fill(); }
    function toonThema() { thema.textContent = t(set + '.th.' + (aan + 1)); }
    function toonGetal() {
      var e = rafini ? zacht(0.12, 0.9, p) : zacht(0.04, 0.6, p);
      var n = Math.round(van * Math.pow(naar / van, e)), tekst = n >= 1000 && !rafini ? n.toLocaleString(lang === 'en' ? 'en-GB' : 'nl-NL') : String(n);
      if (!rafini && n === van) tekst += '+'; // het zijn er ruim 3.500
      if (tekst !== vorigeTekst) { vorigeTekst = tekst; getal.textContent = tekst; }
      el.classList.toggle('klaar', n <= naar);
    }
    // de scène speelt één keer vanzelf af zodra hij goed in beeld is; daarna stelt Rafini rustig zijn thema's voor
    function stap(nu) {
      loopt = 0;
      var dt = Math.min(50, nu - (tijd || nu)), was = p, stond = aan; tijd = nu;
      if (speelt) p = Math.min(1, p + dt / duur);
      if (p === 1 && rafini) {
        if (was < 1) wisselT = nu;
        if (muis >= 0) { aan = muis; wisselT = nu; } else if (nu - wisselT > 2400) { aan = (aan + 1) % naar; wisselT = nu; }
      }
      if (p !== was || aan !== stond) { teken(); toonGetal(); }
      if (zicht && !document.hidden && !calm && (p < 1 ? speelt : rafini)) loopt = requestAnimationFrame(stap); else tijd = 0;
    }
    function start() { if (!loopt) loopt = requestAnimationFrame(stap); }
    leg(); teken(); toonGetal();
    new ResizeObserver(function () { leg(); teken(); }).observe(vast);
    new IntersectionObserver(function (es) { zicht = es[es.length - 1].isIntersecting; if (zicht) start(); }).observe(el);
    // beginnen als het raster zelf voor meer dan de helft te zien is
    var kijk = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { kijk.disconnect(); speelt = true; start(); } }, { threshold: 0.6 });
    kijk.observe(veld);
    document.addEventListener('visibilitychange', function () { if (zicht && !document.hidden) start(); });
    if (rafini) {
      vast.addEventListener('pointermove', function (e) {
        var r = vast.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; muis = -1;
        for (var i = 0; i < doelen.length; i++) if (Math.abs(doelen[i].x - x) < vak * 0.6 && Math.abs(doelen[i].y - y) < vak * 0.6) { muis = i; break; }
        if (calm && muis >= 0) { aan = muis; teken(); }
      });
      vast.addEventListener('pointerleave', function () { muis = -1; });
      all('[data-scene-wissel] button', el).forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.getAttribute('aria-pressed') === 'true') return;
          all('[data-scene-wissel] button', el).forEach(function (k) { k.setAttribute('aria-pressed', String(k === b)); });
          van = +b.getAttribute('data-van'); naar = +b.getAttribute('data-naar'); set = b.getAttribute('data-th-set'); aan = 0; muis = -1;
          var uit = el.querySelector('[data-uit]'), alle = el.querySelector('[data-alle]');
          if (uit) { uit.setAttribute('data-t', 's.uit.' + set); uit.textContent = t('s.uit.' + set); }
          if (alle) { var as = alle.querySelector('span'); as.setAttribute('data-t', 's.alle.' + set); as.textContent = t('s.alle.' + set); alle.href = (set === 'zh' ? 'ziekenhuizen' : 'vvt') + '.html#themas'; }
          leg(); if (!calm) { p = 0; speelt = true; } teken(); toonGetal(); start();
        });
      });
    }
    window.addEventListener('parnas-taal', function () { vorigeTekst = ''; toonGetal(); if (rafini) toonThema(); });
  });
})();
