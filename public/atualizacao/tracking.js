// Camada unica de eventos do JR Player (LP /atualizacao/ e Player na raiz).
// CONFIGURE AQUI, num unico lugar. ID vazio = plataforma desligada: nada
// carrega, nada quebra e nenhum evento falso e enviado.
// O token da Conversions API NUNCA fica aqui: ele e secret do Supabase.
(function () {
  'use strict';
  var CONFIG = {
    metaPixelId: '419289056703195', // conta CA - JR 3D
    ga4Id: '', // ex.: 'G-XXXXXXXXXX'
    googleAdsId: '', // ex.: 'AW-XXXXXXXXX'
    googleAdsPurchaseLabel: '', // rotulo da conversao de compra do Google Ads
  };
  window.JR_TRACKING_CONFIG = CONFIG;

  var CHAVE_CONSENT = 'jr_consentimento_medicao';
  var CHAVE_ATRIB = 'jr_atribuicao';
  var fila = [];
  var carregado = { meta: false, google: false };
  var consentiu = null;
  try { consentiu = localStorage.getItem(CHAVE_CONSENT); } catch (e) { /* sem storage */ }

  // ---- atribuicao: UTMs e cliques de anuncio persistem entre LP e Player ----
  var CAMPOS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ref'];
  function lerAtribuicao() {
    var salva = {};
    try { salva = JSON.parse(localStorage.getItem(CHAVE_ATRIB) || '{}') || {}; } catch (e) { salva = {}; }
    var params = new URLSearchParams(location.search);
    var mudou = false;
    CAMPOS.forEach(function (c) {
      var v = params.get(c);
      if (v && /^[\w.\-]{1,200}$/.test(v) && salva[c] !== v) { salva[c] = v; mudou = true; }
    });
    if (!salva.landing_page) { salva.landing_page = location.origin + location.pathname; mudou = true; }
    if (!salva.referrer && document.referrer) { salva.referrer = document.referrer.slice(0, 300); mudou = true; }
    if (mudou) { try { localStorage.setItem(CHAVE_ATRIB, JSON.stringify(salva)); } catch (e) { /* ignora */ } }
    return salva;
  }
  var atribuicao = lerAtribuicao();

  function cookie(nome) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + nome + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function atribuicaoCompleta() {
    var a = Object.assign({}, atribuicao);
    var fbp = cookie('_fbp'); if (fbp) a.fbp = fbp;
    var fbc = cookie('_fbc');
    if (!fbc && a.fbclid) fbc = 'fb.1.' + Date.now() + '.' + a.fbclid;
    if (fbc) a.fbc = fbc;
    a.pagina = location.origin + location.pathname;
    // O servidor so envia a compra para a Meta quando a pessoa aceitou a medicao.
    a.medicao = consentiu === 'sim' ? 'sim' : 'nao';
    return a;
  }

  // ---- carregamento das plataformas (so com consentimento e ID preenchido) ----
  function carregarMeta() {
    if (carregado.meta || !CONFIG.metaPixelId) return;
    carregado.meta = true;
    var f = window; var b = document; var e = 'script';
    if (!f.fbq) {
      var n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      var t = b.createElement(e); t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js';
      var s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }
    window.fbq('init', CONFIG.metaPixelId);
  }
  function carregarGoogle() {
    var id = CONFIG.ga4Id || CONFIG.googleAdsId;
    if (carregado.google || !id) return;
    carregado.google = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    var t = document.createElement('script'); t.async = true;
    t.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(t);
    window.gtag('js', new Date());
    if (CONFIG.ga4Id) window.gtag('config', CONFIG.ga4Id, { send_page_view: false });
    if (CONFIG.googleAdsId) window.gtag('config', CONFIG.googleAdsId);
  }
  function carregarTudo() { carregarMeta(); carregarGoogle(); }

  // Nomes no Google para cada evento interno. Evento sem mapa vai como esta.
  var GOOGLE = {
    PageView: 'page_view', ViewContent: 'view_item', InitiateCheckout: 'begin_checkout',
    AddPaymentInfo: 'add_payment_info', Purchase: 'purchase', Lead: 'generate_lead',
    Contact: 'contact', Subscribe: 'subscribe', CliqueCompra: 'select_item',
    JaPagouClique: 'ja_pagou_clique', DownloadClique: 'download_clique',
  };
  var PADRAO_META = ['PageView', 'ViewContent', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase', 'Lead', 'Contact', 'Subscribe'];

  function disparar(evento, dados, opcoes) {
    dados = dados || {}; opcoes = opcoes || {};
    var eventId = opcoes.eventId || dados.event_id || undefined;
    if (CONFIG.metaPixelId && window.fbq) {
      var params = Object.assign({}, dados);
      delete params.event_id;
      var metodo = PADRAO_META.indexOf(evento) >= 0 ? 'track' : 'trackCustom';
      if (eventId) window.fbq(metodo, evento, params, { eventID: eventId });
      else window.fbq(metodo, evento, params);
    }
    if ((CONFIG.ga4Id || CONFIG.googleAdsId) && window.gtag) {
      var g = {
        currency: dados.currency || 'BRL',
        value: typeof dados.value === 'number' ? dados.value : undefined,
        item_name: dados.content_name || undefined,
        transaction_id: opcoes.transactionId || undefined,
      };
      Object.keys(g).forEach(function (k) { if (g[k] === undefined) delete g[k]; });
      window.gtag('event', GOOGLE[evento] || evento, g);
      if (evento === 'Purchase' && CONFIG.googleAdsId && CONFIG.googleAdsPurchaseLabel) {
        window.gtag('event', 'conversion', {
          send_to: CONFIG.googleAdsId + '/' + CONFIG.googleAdsPurchaseLabel,
          value: dados.value, currency: dados.currency || 'BRL',
          transaction_id: opcoes.transactionId || eventId || '',
        });
      }
    }
    // Registro local para conferir sem pagar: window.JRTrack.ultimos
    window.JRTrack.ultimos.push({ evento: evento, dados: dados, eventId: eventId || null, em: new Date().toISOString() });
    if (window.JRTrack.ultimos.length > 50) window.JRTrack.ultimos.shift();
  }

  function track(evento, dados, opcoes) {
    if (consentiu === 'sim') { carregarTudo(); disparar(evento, dados, opcoes); }
    else if (consentiu === null) fila.push([evento, dados, opcoes]);
    // consentiu === 'nao': nao dispara nada
  }
  track.ultimos = [];
  track.atribuicao = atribuicaoCompleta;
  track.config = CONFIG;
  track.consentimento = function () { return consentiu; };
  window.JRTrack = track;

  // ---- consentimento simples ----
  function decidir(valor) {
    consentiu = valor;
    try { localStorage.setItem(CHAVE_CONSENT, valor); } catch (e) { /* ignora */ }
    var barra = document.getElementById('jr-consentimento');
    if (barra) barra.remove();
    if (valor === 'sim') {
      carregarTudo();
      fila.splice(0).forEach(function (item) { disparar(item[0], item[1], item[2]); });
    } else {
      fila.length = 0;
    }
  }
  track.decidirConsentimento = decidir;

  function mostrarConsentimento() {
    if (consentiu !== null || document.getElementById('jr-consentimento')) return;
    var estilo = document.createElement('style');
    estilo.textContent = '#jr-consentimento{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9990;max-width:520px;margin-inline:auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 14px;border:1px solid #1b3a50;border-radius:14px;background:#0a1824;color:#c9d9e8;font:14px/1.5 Inter,system-ui,sans-serif;box-shadow:0 18px 40px rgba(0,0,0,.45)}'
      + '#jr-consentimento p{flex:1 1 100%;margin:0}'
      + '#jr-consentimento button{flex:1 1 0;min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #24506c;background:transparent;color:#eef5fa;font:inherit;font-weight:700;cursor:pointer}'
      + '#jr-consentimento .jr-consent-sim{background:#00a0d8;border-color:#00a0d8;color:#041527}'
      + '@media(min-width:560px){#jr-consentimento p{flex:1 1 220px}#jr-consentimento button{flex:none}}'
      + 'body.checkout-aberto #jr-consentimento{display:none}';
    document.head.appendChild(estilo);
    var barra = document.createElement('div');
    barra.id = 'jr-consentimento';
    barra.setAttribute('role', 'region');
    barra.setAttribute('aria-label', 'Consentimento de medição');
    barra.innerHTML = '<p>Usamos cookies de medição para entender os anúncios e melhorar a página. Você aceita?</p>'
      + '<button type="button" class="jr-consent-nao">Recusar</button>'
      + '<button type="button" class="jr-consent-sim">Aceitar</button>';
    barra.querySelector('.jr-consent-sim').addEventListener('click', function () { decidir('sim'); });
    barra.querySelector('.jr-consent-nao').addEventListener('click', function () { decidir('nao'); });
    document.body.appendChild(barra);
  }

  // ---- eventos automaticos ----
  var naLP = location.pathname.indexOf('/atualizacao') === 0;
  function inicio() {
    if (consentiu === 'sim') carregarTudo();
    track('PageView', { content_name: naLP ? 'LP atualização' : 'JR Player' });
    if (naLP) {
      track('ViewContent', { content_name: 'Atualização dezembro 2026', content_category: 'atualização', value: 11.9, currency: 'BRL' });
    }
    mostrarConsentimento();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicio);
  else inicio();

  // Clique em WhatsApp vira Contact (suporte, nao e lead nem venda).
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if (!a) return;
    track('Contact', { content_name: 'WhatsApp suporte' });
  }, true);
})();
