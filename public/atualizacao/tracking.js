// Camada unica de eventos do JR Player (LP /atualizacao/ e Player na raiz).
// CONFIGURE AQUI, num unico lugar. ID vazio = plataforma desligada: nada
// carrega, nada quebra e nenhum evento falso e enviado.
// O token da Conversions API NUNCA fica aqui: ele e secret do Supabase.
(function () {
  'use strict';
  var CONFIG = {
    metaPixelIds: [
      '2388845731969572', // JR Player | Atualização de Pendrive (pixel do projeto)
      '419289056703195', // tráfego (antigo): tirar quando a campanha estiver no pixel novo
    ],
    ga4Id: '', // ex.: 'G-XXXXXXXXXX'
    googleAdsId: '', // ex.: 'AW-XXXXXXXXX'
    googleAdsPurchaseLabel: '', // rotulo da conversao de compra do Google Ads
  };
  window.JR_TRACKING_CONFIG = CONFIG;

  var CHAVE_CONSENT = 'jr_consentimento_medicao';
  var CHAVE_ATRIB = 'jr_atribuicao';
  var carregado = { meta: false, google: false };
  // Medicao automatica, sem aviso na tela. So fica de fora quem ja tinha tocado em Recusar no aviso antigo.
  var recusou = false;
  try { recusou = localStorage.getItem(CHAVE_CONSENT) === 'nao'; } catch (e) { /* sem storage */ }

  // ---- atribuicao: UTMs e cliques de anuncio persistem entre LP e Player ----
  var CAMPOS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ref'];
  function lerAtribuicao() {
    var salva = {};
    try { salva = JSON.parse(localStorage.getItem(CHAVE_ATRIB) || '{}') || {}; } catch (e) { salva = {}; }
    var params = new URLSearchParams(location.search);
    var mudou = false;
    CAMPOS.forEach(function (c) {
      var v = params.get(c);
      if (!v) return;
      // Nome de campanha e anuncio aceita espaco, acento, colchete e barra; so sai o que
      // poderia virar codigo. Os identificadores de clique continuam estritos.
      if (/^utm_/.test(c)) v = v.replace(/[\u0000-\u001f\u007f<>"'`\\]/g, '').trim().slice(0, 200);
      else if (!/^[\w.\-]{1,300}$/.test(v)) return;
      if (v && salva[c] !== v) { salva[c] = v; mudou = true; }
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
    // O servidor so envia a compra para a Meta quando vem 'sim'.
    a.medicao = recusou ? 'nao' : 'sim';
    return a;
  }

  // ---- carregamento das plataformas (so com ID preenchido) ----
  function carregarMeta() {
    if (carregado.meta || !CONFIG.metaPixelIds.length) return;
    carregado.meta = true;
    var f = window; var b = document; var e = 'script';
    if (!f.fbq) {
      var n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      var t = b.createElement(e); t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js';
      var s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }
    CONFIG.metaPixelIds.forEach(function (id) { window.fbq('init', id); });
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
    if (CONFIG.metaPixelIds.length && window.fbq) {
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
    if (recusou) return;
    carregarTudo();
    disparar(evento, dados, opcoes);
  }
  track.ultimos = [];
  track.atribuicao = atribuicaoCompleta;
  track.config = CONFIG;
  window.JRTrack = track;

  // ---- eventos automaticos ----
  var naLP = location.pathname.indexOf('/atualizacao') === 0;
  function inicio() {
    track('PageView', { content_name: naLP ? 'LP atualização' : 'JR Player' });
    if (naLP) {
      track('ViewContent', { content_name: 'Atualização dezembro 2026', content_category: 'atualização', value: 11.9, currency: 'BRL' });
    }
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
