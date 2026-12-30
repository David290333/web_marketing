(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sekce s vlastní čistou adresou (vyžaduje rewrite pravidla na Renderu)
  var PATHS = { 'sluzby': 'sluzby', 'kurzy': 'kurzy', 'o-mne': 'o-mne', 'recenze': 'recenze', 'kontakt': 'kontakt' };

  function setUrl(url) {
    try { history.replaceState(null, '', url); } catch (e) { /* např. náhled ze souboru */ }
  }

  // ----- Animace při posunu -----
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('visible'); });
  }

  // ----- Mobilní menu -----
  var menuButton = document.getElementById('mobileNavToggle');
  var menuLinks = document.getElementById('siteNavLinks');
  function closeMenu() {
    menuLinks.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.textContent = 'Menu';
  }
  menuButton.addEventListener('click', function () {
    var open = menuLinks.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.textContent = open ? 'Zavřít' : 'Menu';
  });
  menuLinks.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', closeMenu); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  // ----- Odkazy na sekce: plynulý posun + čistá adresa (/kurzy místo /#kurzy) -----
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    var el = id && document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    if (id === 'uvod') setUrl('/');
    else if (PATHS[id]) setUrl('/' + PATHS[id]);
    else setUrl(location.pathname);
  });

  // ----- Adresa v prohlížeči se mění podle toho, kde na stránce jsem -----
  // [id elementu, adresa]; ukázková hodina patří ke kurzům, FAQ k recenzím
  var SPY = [
    ['uvod', '/'], ['sluzby', '/sluzby'], ['kurzy', '/kurzy'], ['ukazka-hodiny', '/kurzy'],
    ['o-mne', '/o-mne'], ['recenze', '/recenze'], ['faq', '/recenze'], ['kontakt', '/kontakt']
  ].map(function (p) { return { el: document.getElementById(p[0]), url: p[1] }; })
   .filter(function (p) { return p.el; });
  var spyTicking = false;

  function spyUpdate() {
    spyTicking = false;
    var url = SPY[0].url;
    var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) {
      url = SPY[SPY.length - 1].url;
    } else {
      for (var i = 0; i < SPY.length; i++) {
        if (SPY[i].el.getBoundingClientRect().top <= 160) url = SPY[i].url; else break;
      }
    }
    if (location.pathname !== url) setUrl(url);
  }
  window.addEventListener('scroll', function () {
    if (!spyTicking) { spyTicking = true; window.requestAnimationFrame(spyUpdate); }
  }, { passive: true });

  // Otevření přímo na /kurzy, /kontakt apod.
  window.addEventListener('load', function () {
    var path = location.pathname.replace(/^\/|\/$/g, '');
    var el = PATHS[path] && document.getElementById(path);
    if (el) setTimeout(function () { el.scrollIntoView({ behavior: 'auto' }); }, 150);
  });

  // ----- Ukázková hodina (YouTube se načte až po kliknutí) -----
  var play = document.getElementById('playSampleVideo');
  play.addEventListener('click', function () {
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube-nocookie.com/embed/wYDfKPVHcLI?autoplay=1';
    iframe.title = 'Ukázková hodina kurzu Social Media Manager';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    document.getElementById('sampleVideo').replaceChildren(iframe);
  });

  // ----- Odesílání formulářů bez opuštění stránky -----
  // Formulář se odešle klasickým POSTem do skrytého iframu. formsubmit.co po zpracování
  // přesměruje iframe na naši stránku /odeslano.html (stejný původ). Tím poznáme skutečný
  // výsledek bez čtení odpovědi z cizí domény (CORS), která dřív způsobovala falešnou chybu.
  var SEND_TIMEOUT = 120000;
  var MSG_OK = 'Děkuji, vaše zpráva byla úspěšně odeslána.';
  var MSG_FAIL = 'Odeslání se nepovedlo. Napište mi prosím na info@smmarketing.cz nebo zavolejte na +420 775 377 054.';
  var MSG_WAIT = 'Odesílám, může to trvat i déle než půl minuty. Stránku prosím nezavírejte.';
  var MSG_UNSURE = 'Nepodařilo se potvrdit, že zpráva dorazila. Neposílejte ji prosím znovu, napište mi na info@smmarketing.cz nebo zavolejte na +420 775 377 054.';

  function statusEl(form) {
    var el = form.querySelector('.form-status');
    if (!el) {
      el = document.createElement('p');
      el.className = 'form-status';
      el.setAttribute('role', 'status');
      el.hidden = true;
      form.appendChild(el);
    }
    return el;
  }
  function setStatus(form, text, kind) {
    var el = statusEl(form);
    el.textContent = text;
    el.className = 'form-status' + (kind ? ' ' + kind : '');
    el.hidden = !text;
  }

  document.querySelectorAll('form[data-ajax]').forEach(function (form) {
    var sending = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return; // zabrání dvojímu odeslání (opakovaný klik, Enter)
      var btn = form.querySelector('button[type="submit"]');
      var label = btn.textContent;
      var fd = new FormData(form);
      if (fd.get('_honey')) { form.reset(); return; } // robot
      sending = true;
      btn.disabled = true;
      btn.textContent = 'Odesílám…';
      setStatus(form, '');

      var started = Date.now();
      var name = 'odeslani' + started;
      var frame = document.createElement('iframe');
      frame.name = name; frame.hidden = true; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
      var post = document.createElement('form');
      post.method = 'POST'; post.action = form.action; post.target = name; post.hidden = true;
      post.acceptCharset = 'UTF-8';
      fd.set('_captcha', 'false');
      fd.set('_next', location.origin + '/odeslano.html');
      fd.forEach(function (v, k) {
        if (typeof v !== 'string') return;
        var i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; post.appendChild(i);
      });

      var done = false, armed = false;
      function log(kind, detail) {
        try { console.warn('[formulář]', kind, detail, 'po', Math.round((Date.now() - started) / 1000), 's'); } catch (x) { /* nic */ }
      }
      function finish(outcome) {
        if (done) return; done = true;
        clearTimeout(abortTimer); clearTimeout(waitTimer);
        var cooldown = 5000;
        if (outcome === 'ok') {
          try { form.reset(); } catch (x) { /* nic */ }
          setStatus(form, MSG_OK, 'ok');
        } else if (outcome === 'fail') {
          setStatus(form, MSG_FAIL, 'err'); cooldown = 0;
        } else {
          setStatus(form, MSG_UNSURE, 'err'); cooldown = 60000;
        }
        btn.textContent = label;
        setTimeout(function () { sending = false; btn.disabled = false; }, cooldown);
        setTimeout(function () { frame.remove(); post.remove(); }, 1000);
      }
      frame.addEventListener('load', function () {
        if (!armed) return; // první load prázdného iframu
        var href = '';
        try { href = frame.contentWindow.location.href; } catch (x) { href = ''; }
        if (href.indexOf('/odeslano.html') > -1) { finish('ok'); }
        else { log('formsubmit nepřesměroval zpět (chyba nebo aktivace)', href || 'jiná doména'); finish('fail'); }
      });
      var abortTimer = setTimeout(function () { log('bez odpovědi', 'timeout'); finish('unsure'); }, SEND_TIMEOUT);
      var waitTimer = setTimeout(function () { if (!done) setStatus(form, MSG_WAIT, ''); }, 5000);
      document.body.appendChild(frame);
      document.body.appendChild(post);
      armed = true;
      post.submit();
    });
  });

  // ----- Potvrzení po klasickém odeslání (záložní varianta bez JS, formsubmit přesměruje s ?odeslano) -----
  if (/[?&]odeslano/.test(location.search)) {
    var back = document.getElementById(/kurzy/.test(location.pathname) ? 'courseForm' : 'contactForm');
    if (back) setStatus(back, MSG_OK, 'ok');
    setUrl(location.pathname);
  }
})();
