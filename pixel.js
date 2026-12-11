/* Pixel do Meta + registro da visita · v1 (11-12-2026)
   ==== CONFIG (colar aqui) ====
   PIXEL_ID vazio = pixel desligado (nada carrega, nenhum cookie do Meta). Só o registro da visita roda.
   PURCHASE_NO_NAVEGADOR: a Compra (Purchase) vai pelo SERVIDOR (webhook Ticto → Supabase → API de Conversões).
     Deixe false. Só mude pra true se o token da API de Conversões NÃO for configurado no Supabase,
     senão a compra conta em dobro. */
var PIXEL_NOEL_CONFIG = {
  PIXEL_ID: '',                                   // ex.: '123456789012345' (Gerenciador de Eventos > Fontes de dados)
  PURCHASE_NO_NAVEGADOR: false,
  RASTREIO_URL: 'https://bghcqjthjgbowtetfncb.supabase.co/functions/v1/rastreio'
};
/* ============================ */
(function(){
  var C = PIXEL_NOEL_CONFIG, ID = String(C.PIXEL_ID||'').replace(/\D/g,'');
  var pagina = (location.pathname.split('/').pop() || 'index.html').replace(/\.html?$/,'');
  var U = function(){ return window.UTM_NOEL || { get:function(){return {}}, meta:function(){return {}}, vid:'' } };

  // 1. pixel base (só se tiver ID)
  if(ID){
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', ID);
    fbq('track', 'PageView');
  }
  function track(ev, dados, opcoes){ try{ if(ID && window.fbq) fbq('track', ev, dados||{}, opcoes||{}) }catch(e){} }
  function eid(p){ return p + '_' + (U().vid||'x') + '_' + Date.now().toString(36) }

  // 2. registro da visita no Supabase (vid + origem + fbp/fbc). IP e navegador o servidor lê dos headers.
  //    Nada pessoal: sem nome, e-mail ou telefone. Serve pra API de Conversões casar a compra com o anúncio.
  function registra(etapa){
    try{
      if(!/^https:\/\//.test(C.RASTREIO_URL)) return;
      var u = U(), o = u.get ? u.get() : {}, m = u.meta ? u.meta() : {};
      var corpo = JSON.stringify({ vid: u.vid || o.vid, etapa: etapa, pagina: pagina,
        utm_source:o.utm_source, utm_medium:o.utm_medium, utm_campaign:o.utm_campaign, utm_content:o.utm_content, utm_term:o.utm_term,
        src:o.src, sck:o.sck, fbclid:o.fbclid, fbp:m.fbp, fbc:m.fbc, url: location.origin + location.pathname });
      var blob = new Blob([corpo], { type: 'text/plain' }); // text/plain = sem preflight CORS
      if(!(navigator.sendBeacon && navigator.sendBeacon(C.RASTREIO_URL, blob)))
        fetch(C.RASTREIO_URL, { method:'POST', body:corpo, headers:{'Content-Type':'text/plain'}, keepalive:true, mode:'cors' }).catch(function(){});
    }catch(e){}
  }

  // 3. eventos por página
  var VALOR = 19.90;
  if(pagina === 'previa') track('ViewContent', { content_name:'O Noel Falou Comigo', content_type:'product', value:VALOR, currency:'BRL' });
  if(pagina === 'index' || pagina === '') registra('landing');

  // InitiateCheckout no clique de qualquer link da Ticto (+ registro da visita com fbp/fbc atualizados)
  document.addEventListener('click', function(ev){
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null; if(!a) return;
    try{ if(!/(^|\.)ticto\.app$/i.test(new URL(a.href, location.href).hostname)) return }catch(e){ return }
    track('InitiateCheckout', { content_name:'O Noel Falou Comigo', value:VALOR, currency:'BRL', num_items:1 }, { eventID: eid('ic') });
    registra('checkout');
  }, true);

  // Compra no navegador: desligada por padrão (vai pelo servidor). Ver PURCHASE_NO_NAVEGADOR.
  if(pagina === 'obrigado' && C.PURCHASE_NO_NAVEGADOR){
    var ref = (document.getElementById('ticto_ref')||{}).value || '';
    try{ if(ref && sessionStorage.getItem('purchase_'+ref)) ref = '' }catch(e){}
    track('Purchase', { value:VALOR, currency:'BRL', content_name:'O Noel Falou Comigo' }, ref ? { eventID: 'ticto_' + ref } : {});
    try{ if(ref) sessionStorage.setItem('purchase_'+ref,'1') }catch(e){}
  }

  window.PIXEL_NOEL = {
    lead: function(){ track('Lead', { content_name:'quiz', value:VALOR, currency:'BRL' }, { eventID: eid('lead') }); registra('quiz') },
    track: track, registra: registra, ativo: !!ID
  };
})();
