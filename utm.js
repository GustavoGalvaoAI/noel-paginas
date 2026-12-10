/* Origem da visita (UTM / src / sck) · sem pixel, sem cookie.
   - Ao abrir qualquer página com utm_* / src / sck na URL, guarda em localStorage['utm_noel']
     (primeiro toque: se já existe origem guardada, não sobrescreve; parâmetro vazio é ignorado).
   - Acrescenta esses parâmetros em todo link pro checkout da Ticto (*.ticto.app), que lê utm_*, src e sck.
   - Nunca coloca dado pessoal na URL: só estes 7 parâmetros de marketing.
   - window.UTM_NOEL.get() devolve o objeto guardado (usado no obrigado.html pra mandar junto com o pedido). */
(function(){
  var CHAVE = 'utm_noel';
  var PARAMS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','src','sck'];
  function limpa(v){ return String(v||'').replace(/[\u0000-\u001f\u007f<>"'`]/g,'').trim().slice(0,150) }
  function le(){ try{ var o = JSON.parse(localStorage.getItem(CHAVE)||'null'); return (o && typeof o==='object') ? o : null }catch(e){ return null } }

  // 1. captura (primeiro toque)
  try{
    var q = new URLSearchParams(location.search), novo = {}, tem = false;
    PARAMS.forEach(function(k){ var v = limpa(q.get(k)); if(v){ novo[k] = v; tem = true } });
    if(tem && !le()){
      novo.landing_em = new Date().toISOString();
      novo.landing_pagina = location.pathname.split('/').pop() || 'index.html';
      localStorage.setItem(CHAVE, JSON.stringify(novo));
    }
  }catch(e){}

  function get(){
    var o = le() || {}, r = {};
    PARAMS.concat(['landing_em','landing_pagina']).forEach(function(k){ if(o[k]) r[k] = limpa(o[k]) });
    return r;
  }

  // 2. links do checkout Ticto
  function ehTicto(a){ try{ var u = new URL(a.href, location.href); return /(^|\.)ticto\.app$/i.test(u.hostname) }catch(e){ return false } }
  function decora(raiz){
    var o = get(); if(!PARAMS.some(function(k){ return o[k] })) return;
    (raiz||document).querySelectorAll('a[href]').forEach(function(a){
      if(!ehTicto(a)) return;
      var u = new URL(a.href, location.href);
      PARAMS.forEach(function(k){ if(o[k] && !u.searchParams.get(k)) u.searchParams.set(k, o[k]) });
      a.href = u.toString();
    });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ decora() });
  else decora();

  window.UTM_NOEL = { get: get, decora: decora, PARAMS: PARAMS };
})();
