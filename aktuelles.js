/* =====================================================================
   AKTUELLES – Unterseite (aktuelles.html)
   Lädt content/aktuelles.json (gepflegt über Pages CMS) und zeigt pro
   Seite einen Beitrag: aktuelles.html?seite=1 ist der erste Beitrag in
   der Liste (= derselbe, der auf der Startseite als Vorschau erscheint).
   ===================================================================== */
(function(){
  'use strict';

  /* ---------- Hell/Dunkel-Umschalter (gleiche Einstellung wie Startseite) ---------- */
  (function(){
    var btn = document.getElementById('theme-toggle');
    if(!btn) return;
    function current(){ return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
    function apply(t){
      if(t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      btn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
    }
    apply(current());
    btn.addEventListener('click', function(){
      var next = current() === 'dark' ? 'light' : 'dark';
      apply(next);
      try{ localStorage.setItem('theme', next); }catch(e){}
    });
  })();

  /* ---------- Mobile-Menü schließt sich beim Klick ---------- */
  (function(){
    var toggle = document.getElementById('menu-toggle');
    if(!toggle) return;
    Array.prototype.forEach.call(document.querySelectorAll('nav.links a'), function(a){
      a.addEventListener('click', function(){ toggle.checked = false; });
    });
  })();

  /* ---------- Copyright-Jahr ---------- */
  var copy = document.getElementById('news-copyright');
  if(copy) copy.textContent = '© ' + new Date().getFullYear() + ' Karate Dojo Hatsuun Jindo Wiebelskirchen e.V.';

  /* ---------- Helfer ---------- */
  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function isText(v){ return typeof v === 'string' || typeof v === 'number'; }
  function url(p){ return String(p).replace(/^\//, ''); }

  // Text aus dem Editor (HTML) säubern: keine Skripte, keine Event-Attribute
  function cleanHtml(html){
    var doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
    var root = doc.body.firstChild;
    Array.prototype.forEach.call(root.querySelectorAll('script,style,iframe,object,embed,form'), function(n){ n.remove(); });
    Array.prototype.forEach.call(root.querySelectorAll('*'), function(n){
      Array.prototype.slice.call(n.attributes).forEach(function(att){
        var name = att.name.toLowerCase();
        if(name.indexOf('on') === 0) n.removeAttribute(att.name);
        if((name === 'href' || name === 'src') && /^\s*javascript:/i.test(att.value)) n.removeAttribute(att.name);
      });
      if(n.tagName === 'A' && /^https?:/i.test(n.getAttribute('href') || '')){
        n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener');
      }
      if(n.tagName === 'IMG' && n.getAttribute('src')) n.setAttribute('src', url(n.getAttribute('src')));
    });
    return root.innerHTML;
  }

  // Reiner Text (z. B. aus einem einfachen Textfeld) → Absätze
  function textToHtml(t){
    return String(t).split(/\n{2,}/).map(function(p){
      return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  /* ---------- Rendern ---------- */
  var article = document.getElementById('news-article');
  var pager = document.getElementById('news-pager');

  function render(data){
    var posts = (data && Array.isArray(data.beitraege) ? data.beitraege : [])
      .filter(function(p){ return p && isText(p.titel) && p.titel; });

    if(!posts.length){
      article.innerHTML = '<p class="eyebrow">' + esc(data && data.eyebrow || 'Aktuelles') + '</p>' +
        '<h1>Neues aus dem Dojo</h1><p class="news-empty">Im Moment gibt es keine Beiträge.</p>';
      return;
    }

    var params = new URLSearchParams(location.search);
    var seite = parseInt(params.get('seite'), 10);
    if(!(seite >= 1 && seite <= posts.length)) seite = 1;
    var p = posts[seite - 1];

    var body = isText(p.text) ? String(p.text) : '';
    body = /<\w+[^>]*>/.test(body) ? cleanHtml(body) : textToHtml(body);

    var bilder = (Array.isArray(p.bilder) ? p.bilder : []).filter(function(b){ return b && b.bild; });
    var gallery = bilder.length
      ? '<div class="news-gallery' + (bilder.length === 1 ? ' news-gallery--single' : '') + '">' +
          bilder.map(function(b){
            return '<figure><button type="button" class="news-zoom" aria-label="Foto vergrößern"><img src="' + esc(url(b.bild)) + '" alt="' + esc(b.unterschrift || p.titel) + '" loading="lazy"></button>' +
              (b.unterschrift ? '<figcaption>' + esc(b.unterschrift) + '</figcaption>' : '') + '</figure>';
          }).join('') +
        '</div>'
      : '';

    article.innerHTML =
      '<p class="eyebrow">' + esc(data.eyebrow || 'Aktuelles') + (p.datum ? ' · ' + esc(p.datum) : '') + '</p>' +
      '<h1>' + esc(p.titel) + '</h1>' +
      (p.untertitel ? '<p class="news-sub">' + esc(p.untertitel) + '</p>' : '') +
      '<div class="news-body">' + body + '</div>' +
      gallery;

    document.title = p.titel + ' – Aktuelles – Hatsuun Jindo';
    setupLightbox(bilder);

    // Seitenzahlen wie auf der alten Seite: 1 2 3 4 + Zurück/Weiter
    if(posts.length > 1){
      var pages = posts.map(function(q, i){
        var n = i + 1;
        return n === seite
          ? '<span class="is-current" aria-current="page">' + n + '</span>'
          : '<a href="aktuelles.html?seite=' + n + '" title="' + esc(q.titel) + '">' + n + '</a>';
      }).join('');
      var prev = seite > 1
        ? '<a class="news-pager-step" href="aktuelles.html?seite=' + (seite - 1) + '">← Neuer</a>'
        : '<span class="news-pager-step" aria-disabled="true">← Neuer</span>';
      var next = seite < posts.length
        ? '<a class="news-pager-step" href="aktuelles.html?seite=' + (seite + 1) + '">Älter →</a>'
        : '<span class="news-pager-step" aria-disabled="true">Älter →</span>';
      pager.innerHTML = prev + '<div class="news-pager-pages"><span class="news-pager-label">Seite</span>' + pages + '</div>' + next;
      pager.hidden = false;
    }
  }

  /* ---------- Großansicht der Fotos (mit Pfeiltasten blättern) ---------- */
  function setupLightbox(bilder){
    var buttons = article.querySelectorAll('.news-zoom');
    if(!buttons.length || typeof HTMLDialogElement === 'undefined') return;
    var dlg = document.createElement('dialog');
    dlg.className = 'news-lightbox';
    dlg.innerHTML = '<img alt=""><p></p>' +
      '<button type="button" class="news-lightbox-close" aria-label="Schließen">×</button>' +
      (bilder.length > 1 ? '<button type="button" class="news-lightbox-nav prev" aria-label="Vorheriges Foto">‹</button>' +
                           '<button type="button" class="news-lightbox-nav next" aria-label="Nächstes Foto">›</button>' : '');
    document.body.appendChild(dlg);
    var img = dlg.querySelector('img'), cap = dlg.querySelector('p'), idx = 0;
    function show(i){
      idx = (i + bilder.length) % bilder.length;
      img.src = url(bilder[idx].bild);
      img.alt = bilder[idx].unterschrift || '';
      cap.textContent = bilder[idx].unterschrift || '';
      cap.hidden = !bilder[idx].unterschrift;
    }
    Array.prototype.forEach.call(buttons, function(b, i){
      b.addEventListener('click', function(){ show(i); dlg.showModal(); });
    });
    dlg.querySelector('.news-lightbox-close').addEventListener('click', function(){ dlg.close(); });
    var prev = dlg.querySelector('.prev'), next = dlg.querySelector('.next');
    if(prev) prev.addEventListener('click', function(){ show(idx - 1); });
    if(next) next.addEventListener('click', function(){ show(idx + 1); });
    dlg.addEventListener('click', function(e){ if(e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', function(e){
      if(e.key === 'ArrowLeft') show(idx - 1);
      if(e.key === 'ArrowRight') show(idx + 1);
    });
  }

  fetch('content/aktuelles.json', {cache:'no-cache'})
    .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(function(){
      article.innerHTML = '<p class="eyebrow">Aktuelles</p><h1>Neues aus dem Dojo</h1>' +
        '<p class="news-empty">Die Beiträge konnten gerade nicht geladen werden. Bitte versuch es später noch einmal.</p>';
    });
})();
