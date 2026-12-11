/* Origem da visita (UTM / src / sck / fbclid) · v2 (11-12-2026).
   - Último toque: cada visita que chega com utm_* / src / sck / fbclid na URL substitui a origem guardada
     em localStorage['utm_noel'] (o anúncio que trouxe a compra é o que vale). O PRIMEIRO toque fica
     guardado à parte em localStorage['utm_noel_1'] (nunca sobrescrito), pra análise.
   - Propaga a origem: acrescenta os parâmetros em todo link interno (.html do próprio site) e em todo link
     do checkout da Ticto (*.ticto.app). Assim a UTM aparece na URL de todas as páginas até o checkout,
     mesmo se o localStorage falhar (navegador do Instagram/Facebook em modo restrito).
   - vid: id aleatório do visitante (sem dado pessoal), vai pro checkout como parâmetro "vid" e em "sck"
     quando sck estiver vazio. A Ticto devolve no webhook (tracking.sck / url_params.query_params), e o
     servidor junta com a visita pra mandar o Purchase pro Meta (Conversions API) com fbp/fbc.
   - fbclid vira o cookie _fbc no formato do Meta (fb.1.<ms>.<fbclid>), igual o pixel faria.
   - Nunca coloca dado pessoal na URL: só parâmetros de marketing e o vid aleatório.
   - window.UTM_NOEL.get() devolve a origem (último toque) + vid; .primeiro() o primeiro toque. */
(function(){
  var CHAVE = 'utm_noel', CHAVE1 = 'utm_noel_1', CHAVE_VID = 'vid_noel';
  var PARAMS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','src','sck'];
  var EXTRA = ['fbclid'];
  function limpa(v){ return String(v||'').replace(/[\u0000-\u001f\u007f<>"'`]/g,'').trim().slice(0,150) }
  function le(k){ try{ var o = JSON.parse(localStorage.getItem(k)||'null'); return (o && typeof o==='object') ? o : null }catch(e){ return null } }
  function grava(k,o){ try{ localStorage.setItem(k, JSON.stringify(o)) }catch(e){} }
  var memoria = null; // reserva se o localStorage estiver bloqueado

  // vid: id aleatório do visitante
  function novoVid(){ var a = new Uint8Array(8); (window.crypto||{}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function(_,i){ a[i]=Math.random()*256|0 }); return 'v' + Array.prototype.map.call(a,function(b){ return ('0'+b.toString(16)).slice(-2) }).join('') }
  var q = new URLSearchParams(location.search);
  var vid = limpa(q.get('vid')).replace(/[^a-z0-9]/gi,'').slice(0,24);
  try{ vid = vid || localStorage.getItem(CHAVE_VID) || ''; }catch(e){}
  if(!vid) vid = novoVid();
  try{ localStorage.setItem(CHAVE_VID, vid) }catch(e){}

  // cookies do Meta (_fbc a partir do fbclid; _fbp é criado pelo pixel quando ele existir)
  function cookie(n){ var m = document.cookie.match('(?:^|; )'+n+'=([^;]*)'); return m ? decodeURIComponent(m[1]) : '' }
  function setCookie(n,v){ try{ document.cookie = n+'='+encodeURIComponent(v)+'; path=/; max-age=7776000; SameSite=Lax' }catch(e){} }

  // 1. captura (último toque + primeiro toque à parte)
  try{
    var novo = {}, tem = false;
    PARAMS.concat(EXTRA).forEach(function(k){ var v = limpa(q.get(k)); if(v){ novo[k] = v; tem = true } });
    if(tem){
      novo.landing_em = new Date().toISOString();
      novo.landing_pagina = location.pathname.split('/').pop() || 'index.html';
      var atual = le(CHAVE);
      // navegação interna carrega os mesmos parâmetros: só troca se a origem mudou de verdade
      var mudou = !atual || PARAMS.concat(EXTRA).some(function(k){ return (atual[k]||'') !== (novo[k]||'') });
      if(mudou){ grava(CHAVE, novo); memoria = novo }
      if(!le(CHAVE1)) grava(CHAVE1, novo);
      if(novo.fbclid && (!cookie('_fbc') || cookie('_fbc').split('.').pop() !== novo.fbclid)) setCookie('_fbc', 'fb.1.' + Date.now() + '.' + novo.fbclid);
    }
  }catch(e){}

  function get(){
    var o = le(CHAVE) || memoria || {}, r = {};
    PARAMS.concat(EXTRA, ['landing_em','landing_pagina']).forEach(function(k){ if(o[k]) r[k] = limpa(o[k]) });
    r.vid = vid;
    return r;
  }
  function primeiro(){ return le(CHAVE1) || {} }
  function meta(){ return { fbp: cookie('_fbp'), fbc: cookie('_fbc') } }

  // 2. links internos e do checkout Ticto
  function alvo(a){
    try{
      var u = new URL(a.getAttribute('href'), location.href);
      if(/(^|\.)ticto\.app$/i.test(u.hostname)) return 'ticto';
      if(u.origin === location.origin && /\.html?$|\/$/i.test(u.pathname) && !/(privacidade|termos)\.html$/i.test(u.pathname)) return 'interno';
    }catch(e){}
    return '';
  }
  function decoraUrl(href, tipo){
    var o = get(), u = new URL(href, location.href);
    PARAMS.concat(EXTRA).forEach(function(k){ if(o[k] && !u.searchParams.get(k)) u.searchParams.set(k, o[k]) });
    if(tipo === 'ticto'){
      u.searchParams.set('vid', vid);
      if(!u.searchParams.get('sck')) u.searchParams.set('sck', vid);
      u.searchParams.delete('fbclid'); // a Ticto não usa; o fbc vai pelo vid
    } else {
      u.searchParams.set('vid', vid);
    }
    return u.toString();
  }
  function decora(raiz){
    (raiz||document).querySelectorAll('a[href]').forEach(function(a){
      var t = alvo(a); if(!t) return;
      a.href = decoraUrl(a.getAttribute('href'), t);
    });
  }
  // links que mudam depois (ex.: CTA trocado por script) são decorados na hora do clique
  document.addEventListener('click', function(ev){
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null; if(!a) return;
    var t = alvo(a); if(t) a.href = decoraUrl(a.getAttribute('href'), t);
  }, true);
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ decora() });
  else decora();

  // pra redirecionamento por script: location.href = UTM_NOEL.url('previa.html')
  function url(href){ var t = /ticto\.app/i.test(href) ? 'ticto' : 'interno'; return decoraUrl(href, t) }

  window.UTM_NOEL = { get: get, primeiro: primeiro, meta: meta, decora: decora, url: url, vid: vid, PARAMS: PARAMS };
})();
