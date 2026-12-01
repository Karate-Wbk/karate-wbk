/* =====================================================================
   AKTUELLES – Fenster über der Startseite
   Lädt content/aktuelles.json (gepflegt über Pages CMS) und zeigt pro
   Seite einen Beitrag. Beitrag 1 ist derselbe, der auf der Startseite als
   Vorschau erscheint. Geöffnet wird das Fenster über jeden Link mit
   data-news-open="N" (N = Seite). Die Adresse bleibt immer karate-wbk.de.
   ===================================================================== */
(function(){
  'use strict';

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
  var dlg = document.getElementById('news-dialog');
  if(!dlg || typeof dlg.showModal !== 'function') return;   // alter Browser: Link springt einfach zum Abschnitt
  var article = document.getElementById('news-article');
  var pager = document.getElementById('news-pager');
  var titleEl = dlg.querySelector('.news-dialog-title');
  var DATA = null, seiteJetzt = 1, opener = null, pushed = false;

  function render(data, seite){
    var posts = (data && Array.isArray(data.beitraege) ? data.beitraege : [])
      .filter(function(p){ return p && isText(p.titel) && p.titel; });

    if(!posts.length){
      article.innerHTML = '<p class="eyebrow">' + esc(data && data.eyebrow || 'Aktuelles') + '</p>' +
        '<h2 class="news-h">Neues aus dem Dojo</h2><p class="news-empty">Im Moment gibt es keine Beiträge.</p>';
      return;
    }

    if(!(seite >= 1 && seite <= posts.length)) seite = 1;
    seiteJetzt = seite;
    var p = posts[seite - 1];
    if(titleEl) titleEl.textContent = (data.eyebrow || 'Aktuelles') + (posts.length > 1 ? ' · ' + seite + ' / ' + posts.length : '');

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
      '<h2 class="news-h" id="news-dialog-h">' + esc(p.titel) + '</h2>' +
      (p.untertitel ? '<p class="news-sub">' + esc(p.untertitel) + '</p>' : '') +
      '<div class="news-body">' + body + '</div>' +
      gallery;

    setupLightbox(bilder);

    // Seitenzahlen wie auf der alten Seite: 1 2 3 4 + Zurück/Weiter
    if(posts.length > 1){
      var pages = posts.map(function(q, i){
        var n = i + 1;
        return n === seite
          ? '<span class="is-current" aria-current="page">' + n + '</span>'
          : '<a href="#aktuelles" data-seite="' + n + '" title="' + esc(q.titel) + '">' + n + '</a>';
      }).join('');
      var prev = seite > 1
        ? '<a class="news-pager-step" href="#aktuelles" data-seite="' + (seite - 1) + '">← Neuer</a>'
        : '<span class="news-pager-step" aria-disabled="true">← Neuer</span>';
      var next = seite < posts.length
        ? '<a class="news-pager-step" href="#aktuelles" data-seite="' + (seite + 1) + '">Älter →</a>'
        : '<span class="news-pager-step" aria-disabled="true">Älter →</span>';
      pager.innerHTML = prev + '<div class="news-pager-pages"><span class="news-pager-label">Seite</span>' + pages + '</div>' + next;
      pager.hidden = false;
    } else {
      pager.hidden = true;
    }
  }

  /* ---------- Großansicht der Fotos (mit Pfeiltasten blättern) ---------- */
  function setupLightbox(bilder){
    Array.prototype.forEach.call(document.querySelectorAll('.news-lightbox'), function(d){ d.remove(); });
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

  /* ---------- Daten laden (einmal, beim ersten Öffnen) ---------- */
  var laden = null;
  function daten(){
    if(!laden){
      laden = fetch('content/aktuelles.json', {cache:'no-cache'})
        .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
        .then(function(d){ DATA = d; return d; })
        .catch(function(e){ laden = null; throw e; });
    }
    return laden;
  }

  /* ---------- Öffnen / Schließen ---------- */
  function sperren(an){ document.documentElement.classList.toggle('news-open', an); }

  function zeigen(n){
    dlg.scrollTop = 0;
    if(DATA){ render(DATA, n); return; }
    article.innerHTML = '<p class="news-empty">Wird geladen …</p>';
    pager.hidden = true;
    daten().then(function(d){ render(d, n); dlg.scrollTop = 0; }).catch(function(){
      article.innerHTML = '<h2 class="news-h">Neues aus dem Dojo</h2>' +
        '<p class="news-empty">Die Beiträge konnten gerade nicht geladen werden. Bitte versuch es später noch einmal.</p>';
    });
  }

  function oeffnen(n, von){
    opener = von || null;
    zeigen(n);
    if(!dlg.open){
      dlg.showModal();
      sperren(true);
      // Zurück-Taste (Handy) schließt das Fenster, statt die Seite zu verlassen.
      // Die Adresse bleibt dabei unverändert.
      try{ history.pushState({news:true}, '', location.pathname); pushed = true; }catch(e){ pushed = false; }
    }
    var close = dlg.querySelector('.news-dialog-close');
    if(close) close.focus({preventScroll:true});
  }

  function zu(){
    if(dlg.open) dlg.close();
    sperren(false);
    Array.prototype.forEach.call(document.querySelectorAll('.news-lightbox'), function(d){ if(d.open) d.close(); });
    if(opener && opener.focus) opener.focus({preventScroll:true});
  }

  function schliessen(){
    if(pushed){ pushed = false; history.back(); }   // popstate schließt dann
    else zu();
  }

  window.addEventListener('popstate', function(){ if(dlg.open){ pushed = false; zu(); } });
  dlg.addEventListener('cancel', function(e){ e.preventDefault(); schliessen(); });   // Esc-Taste
  dlg.querySelector('.news-dialog-close').addEventListener('click', schliessen);

  // Alle Links mit data-news-open (auch die, die script.js später neu zeichnet)
  document.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('[data-news-open]') : null;
    if(!a) return;
    e.preventDefault();
    e.stopPropagation();
    oeffnen(parseInt(a.getAttribute('data-news-open'), 10) || 1, a);
  }, true);

  // Blättern im Fenster
  pager.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('a[data-seite]') : null;
    if(!a) return;
    e.preventDefault();
    e.stopPropagation();
    zeigen(parseInt(a.getAttribute('data-seite'), 10));
  });

  // Links im Beitragstext, die auf die Startseite zeigen (#kontakt usw.): Fenster zu, dann hinspringen
  article.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if(!a) return;
    var ziel = document.getElementById(a.getAttribute('href').slice(1));
    if(!ziel) return;
    e.preventDefault();
    schliessen();
    setTimeout(function(){ ziel.scrollIntoView({behavior:'smooth', block:'start'}); }, 60);
  });

  // Alte Adresse aktuelles.html → leitet hierher weiter und öffnet das Fenster
  try{
    var merk = sessionStorage.getItem('newsOpen');
    if(merk){
      sessionStorage.removeItem('newsOpen');
      oeffnen(parseInt(merk, 10) || 1, null);
    }
  }catch(e){}
})();
