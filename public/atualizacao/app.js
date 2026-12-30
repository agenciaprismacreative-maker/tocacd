// JR Player, landing da atualização: hero, ofertas, guia e seção de pastas.
// Capas são arquivos no R2 (downloads.prismacreative.com.br), nunca embutidas.
const CAPAS = 'https://downloads.prismacreative.com.br/landing-atualizacao/capas/';
const coverUrl = (n) => CAPAS + n + '.webp';
const coverSrcset = (n) => CAPAS + n + '-320.webp 320w, ' + CAPAS + n + '.webp 640w';
const $ = (s) => document.querySelector(s);
const icons = {check:'M4 12l5 5L20 6',home:'M3 10l9-8 9 8v11h-6v-7H9v7H3z',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5',card:'M2 5h20v14H2zM2 10h20M6 15h3',wave:'M2 10v4m4-9v14M10 2v20m4-15v10m4-13v16m4-11v6',chat:'M4 17a10 10 0 1 1 4 4l-6 1z M8 11h8m-8 4h4',music:'M9 17V5l12-3v13M9 17a3.5 3 0 1 1 0-.1M21 15a3.5 3 0 1 1 0-.1',down:'M12 4v16m-6-6 6 6 6-6',arrow:'M4 12h16m-6-6 6 6-6 6',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',download:'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',app:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 18h2',folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v10H2zM2 10h20',chevron:'M9 5l7 7-7 7'};
const icon = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[k] + '"/></svg>';
document.querySelectorAll('[data-icon]').forEach((i) => { i.innerHTML = icon(i.dataset.icon); });

// Catálogo separado em catalogo.json: uma leitura só, usada no hero e nas pastas.
let dados = null;
try { dados = await (await fetch('/atualizacao/catalogo.json')).json(); } catch { dados = null; }
const cfg = dados?.cfg || { edicao: 'Dezembro 2026', dias: 7, download: 1190, app: 3590 };
const folders = dados?.folders || [];
const total = dados?.total || folders.reduce((soma, f) => soma + (f.n || 0), 0);
const fmt = (n) => n.toLocaleString('pt-BR');
const money = (n) => 'R$ ' + (n / 100).toFixed(2).replace('.', ',');
const params = new URLSearchParams(location.search);
const source = Object.fromEntries([...params].filter(([k, v]) => /^(utm_(campaign|content|medium|source|term)|conjunto|anuncio|criativo|ref|oferta)$/.test(k) && /^[\w.-]{1,80}$/.test(v)));
$('#edition').textContent = cfg.edicao;
$('#nSongs').textContent = fmt(total) + ' músicas';
$('#nFolders').textContent = folders.length + ' estilos';
$('#days').textContent = cfg.dias;
for (const b of document.querySelectorAll('[data-price]')) b.textContent = money(cfg[b.dataset.price]);
const plans = {
  download: {title:'Atualize direto no pendrive', ribbon:'Mais barato', badge:'Pagamento único por atualização', per:'uma vez, só esta atualização', features:['Atualização de dezembro via link no WhatsApp','7 dias para baixar e passar pro pendrive','Nova atualização = novo pagamento'], cta:'Quero o link por R$ 11,90'},
  app: {title:'Via app', ribbon:'Mais completo', badge:'Receba todas as atualizações direto no celular', per:'por mês', features:['Atualizações recorrentes no app exclusivo','Curta a sua atualização direto do seu celular, iPhone ou Android','Assine direto pelo botão, sem precisar chamar no WhatsApp'], cta:'Quero assinar o app'}
};
for (const [k, plan] of Object.entries(plans)) {
  const a = document.createElement('article');
  a.className = 'card-oferta deal ' + k + (source.oferta === k ? ' selected' : '');
  const [reais, cents] = (cfg[k] / 100).toFixed(2).split('.');
  a.innerHTML = '<span class="ribbon">' + plan.ribbon + '</span><div class="heading"><i>' + icon(k) + '</i><div><small>' + plan.badge + '</small><h3>' + plan.title + '</h3></div></div>' +
    '<ul>' + plan.features.map((t) => '<li>' + icon('check') + t + '</li>').join('') + '</ul>' +
    '<div class="price"><strong><small>R$</small>' + reais + '<sup>,' + cents + '</sup></strong><span>' + plan.per + '</span></div>' +
    '<button class="cta">' + plan.cta + icon('arrow') + '</button>';
  a.querySelector('button').onclick = () => checkout(k);
  $('#offers').append(a);
}
// Como funciona: tres cards com mini telas, avanco de 5s com barra de
// progresso, pausa em hover, foco, aba oculta e fora da tela. Clique num
// card para o avanco; o botao reproduzir retoma. Alternador troca textos,
// mini telas e CTA. Movimento reduzido: nada anima e nada avanca sozinho.
// Todas as mini telas usam o mesmo esqueleto (icone, titulo, apoio e rodape
// de 44px), para os tres cards alinharem linha a linha.
const qrMini = '<svg viewBox="0 0 38 38" aria-hidden="true"><g fill="#0A1824"><path d="M0 0h12v12H0zM26 0h12v12H26zM0 26h12v12H0z"/><path fill="#fff" d="M3 3h6v6H3zM29 3h6v6h-6zM3 29h6v6H3z"/><path d="M17 1h4v4h-4zM17 9h4v8h-4zM1 17h8v4H1zM13 17h4v4h-4zM21 15h8v4h-8zM33 17h4v8h-4zM17 23h4v10h-4zM25 23h12v4H25zM25 31h4v6h-4zM33 31h5v5h-5z"/></g></svg>';
const checkMini = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';
const pendriveMini = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 9V2.5h7V9"/><rect x="6.5" y="9" width="11" height="12.5" rx="2.5"/><path d="M11 5.2v1M13 5.2v1M12 13v4.5"/></svg>';
const mini = (figura, titulo, apoio, rodape, classe = '') =>
  '<div class="mini" aria-hidden="true"><div class="mini-topo"><span class="mini-figura ' + classe + '">' + figura + '</span>' +
  '<span class="mini-texto"><strong>' + titulo + '</strong><small>' + apoio + '</small></span></div>' +
  '<div class="mini-rodape">' + rodape + '</div></div>';
const barraMini = (texto) => '<span class="mini-progresso"><span>' + texto + '</span><i><b></b></i></span>';
const miniTelas = {
  app: [
    mini(icon('card'), 'Cartão ou Pix', money(cfg.app) + ' por mês', '<span class="mini-botao pagar">Assinar o app</span>'),
    mini(icon('app'), 'Acesso liberado', 'iPhone ou Android', '<span class="mini-botao">Abrir o JR Player</span>'),
    mini('<img src="' + coverUrl('penetras-8-320') + '" width="320" height="320" loading="lazy" decoding="async" alt="">', 'Tocando agora', 'Atualização de dezembro', '<span class="mini-espectro">' + '<i></i>'.repeat(24) + '</span>', 'capa')
  ],
  download: [
    mini(qrMini, 'Pix de ' + money(cfg.download), 'Aprovação na hora', '<span class="mini-botao pagar">' + checkMini + 'Pix aprovado</span>', 'qr'),
    mini(icon('download'), 'Seu link chegou', '7 dias para baixar', '<span class="mini-botao">Baixar repertório</span>'),
    mini(pendriveMini, 'Seu pendrive', folders.length + ' estilos, ' + fmt(total) + ' músicas', barraMini('Copiando as pastas'))
  ]
};
const delivery = {
  download: [
    ['Pagamento', 'Pague com Pix', 'Informe nome e WhatsApp e pague R$ 11,90. A aprovação é na hora.'],
    ['Acesso', 'Receba o link', 'O download libera na tela e o link também vai para o seu WhatsApp, com 7 dias para baixar.'],
    ['Som', 'Passe para o pendrive', 'Descompacte o arquivo .zip e copie as pastas para o pendrive. Pronto para tocar no paredão.']
  ],
  app: [
    ['Pagamento', 'Realize o pagamento', 'Informe seus dados e pague com cartão ou Pix aqui mesmo, sem precisar chamar no WhatsApp.'],
    ['Acesso', 'Seu acesso está pronto', 'Pagamento confirmado, o JR Player libera na hora no seu celular, iPhone ou Android.'],
    ['Som', 'Curta a sua atualização', 'Toda atualização nova chega direto no app, todo mês, sem baixar nem copiar arquivo.']
  ]
};
const guiaSecao = $('#guia'), etapasEl = $('#etapas'), playBtn = $('#guia-play');
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
let modoGuia = 'app', etapaAtiva = 0, progresso = 0, reproduzindo = false, secaoVisivel = false;
let pausadoHover = false, pausadoFoco = false, quadroAnterior = null;
const podeAnimar = () => !movimentoReduzido.matches && !navigator.connection?.saveData;
function montarEtapas() {
  etapasEl.innerHTML = delivery[modoGuia].map(([rotulo, titulo, texto], i) =>
    '<li class="etapa" tabindex="0" data-etapa="' + i + '">' +
    '<span class="etapa-rotulo"><b><span class="sr-only">Etapa </span>' + (i + 1) + '</b>' + rotulo + '</span>' +
    '<span class="etapa-barra" aria-hidden="true"><i></i></span>' +
    miniTelas[modoGuia][i] +
    '<h3>' + titulo + '</h3><p>' + texto + '</p></li>').join('');
  etapasEl.querySelectorAll('.etapa').forEach((card) => {
    card.addEventListener('click', () => { pararAvanco(); ativarEtapa(Number(card.dataset.etapa)); });
    card.addEventListener('keydown', (ev) => {
      const i = Number(card.dataset.etapa);
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pararAvanco(); ativarEtapa(i); }
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        const proxima = (i + (ev.key === 'ArrowRight' ? 1 : 2)) % 3;
        pararAvanco(); ativarEtapa(proxima);
        etapasEl.children[proxima].focus();
      }
    });
  });
}
function pintarEtapas() {
  [...etapasEl.children].forEach((card, i) => {
    card.classList.toggle('ativa', i === etapaAtiva);
    if (i === etapaAtiva) card.setAttribute('aria-current', 'step'); else card.removeAttribute('aria-current');
    card.querySelector('.etapa-barra i').style.transform = 'scaleX(' + (i === etapaAtiva ? progresso : 0) + ')';
  });
}
function ativarEtapa(i) {
  etapaAtiva = i; progresso = 0;
  pintarEtapas();
}
// Celular: linha do tempo. Cada etapa entra na fila quando chega na tela;
// a linha corre até o número dela e só então o cartão surge.
const telaCelular = matchMedia('(max-width: 599px)');
let olheiro = null, relogio = 0, vistas = -1, soltas = 0;
const alturaNo = (i) => etapasEl.children[i].offsetTop;
function medirLinha() {
  if (!etapasEl.children.length) return;
  const trilho = alturaNo(etapasEl.children.length - 1) - alturaNo(0);
  etapasEl.style.setProperty('--trilho', trilho + 'px');
  if (soltas) etapasEl.style.setProperty('--corrida', trilho ? (alturaNo(soltas - 1) - alturaNo(0)) / trilho : 0);
}
function soltarEtapa() {
  if (relogio || soltas > vistas) return;
  const i = soltas++;
  medirLinha();
  relogio = setTimeout(() => {
    etapasEl.children[i].classList.add('surgiu');
    if (telaCelular.matches) ativarEtapa(i);
    relogio = setTimeout(() => { relogio = 0; soltarEtapa(); }, 450);
  }, i ? 620 : 120);
}
function iniciarLinha() {
  olheiro?.disconnect(); clearTimeout(relogio);
  relogio = 0; vistas = -1; soltas = 0;
  etapasEl.style.setProperty('--corrida', 0);
  medirLinha();
  olheiro = new IntersectionObserver((itens) => {
    for (const item of itens) if (item.isIntersecting) vistas = Math.max(vistas, Number(item.target.dataset.etapa));
    soltarEtapa();
  }, { rootMargin: '0px 0px -22% 0px', threshold: 0.15 });
  for (const card of etapasEl.children) olheiro.observe(card);
}
new ResizeObserver(medirLinha).observe(etapasEl);
function atualizarPlayBtn() {
  playBtn.setAttribute('aria-pressed', String(reproduzindo));
  playBtn.setAttribute('aria-label', reproduzindo ? 'Pausar avanço automático' : 'Reproduzir avanço automático');
  playBtn.querySelector('.icone-pause').hidden = !reproduzindo;
  playBtn.querySelector('.icone-play').hidden = reproduzindo;
}
function pararAvanco() {
  if (!reproduzindo || telaCelular.matches) return;
  reproduzindo = false;
  progresso = 1;
  atualizarPlayBtn(); pintarEtapas();
}
function lacoGuia(agora) {
  requestAnimationFrame(lacoGuia);
  if (quadroAnterior === null) { quadroAnterior = agora; return; }
  const delta = Math.min(agora - quadroAnterior, 100);
  quadroAnterior = agora;
  if (telaCelular.matches || !reproduzindo || !secaoVisivel || pausadoHover || pausadoFoco || document.hidden || !podeAnimar()) return;
  progresso += delta / 5000;
  if (progresso >= 1) { ativarEtapa((etapaAtiva + 1) % 3); return; }
  pintarEtapas();
}
function guide(mode) {
  modoGuia = mode;
  for (const b of document.querySelectorAll('[data-mode]')) {
    const ativo = b.dataset.mode === mode;
    b.setAttribute('aria-selected', String(ativo));
    b.tabIndex = ativo ? 0 : -1;
  }
  etapasEl.classList.remove('trocando');
  void etapasEl.offsetWidth;
  montarEtapas();
  etapaAtiva = 0; progresso = 0;
  pintarEtapas(); iniciarLinha();
  if (!movimentoReduzido.matches) etapasEl.classList.add('trocando');
  $('#start').innerHTML = plans[mode].cta + icon('arrow');
  $('#start').onclick = () => checkout(mode);
}
for (const b of document.querySelectorAll('[data-mode]')) {
  b.onclick = () => guide(b.dataset.mode);
  b.addEventListener('keydown', (ev) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(ev.key)) return;
    ev.preventDefault();
    const modos = ['download', 'app'];
    const atual = modos.indexOf(b.dataset.mode);
    const proximo = ev.key === 'Home' ? 0 : ev.key === 'End' ? 1 : (atual + (ev.key === 'ArrowRight' ? 1 : 1)) % 2;
    guide(modos[proximo]);
    document.querySelector('[data-mode="' + modos[proximo] + '"]').focus();
  });
}
playBtn.onclick = () => {
  if (!podeAnimar()) return;
  reproduzindo = !reproduzindo;
  if (reproduzindo && progresso >= 1) progresso = 0;
  atualizarPlayBtn(); pintarEtapas();
};
guiaSecao.addEventListener('mouseenter', () => { pausadoHover = true; });
guiaSecao.addEventListener('mouseleave', () => { pausadoHover = false; });
guiaSecao.addEventListener('focusin', (ev) => { pausadoFoco = !!ev.target.closest('.etapa, [data-mode]'); });
guiaSecao.addEventListener('focusout', (ev) => { if (!guiaSecao.contains(ev.relatedTarget)) pausadoFoco = false; });
etapasEl.addEventListener('touchstart', () => pararAvanco(), { passive: true });
new IntersectionObserver(([e]) => { secaoVisivel = e.isIntersecting; }, { threshold: 0.4 }).observe(guiaSecao);
movimentoReduzido.addEventListener?.('change', () => { if (movimentoReduzido.matches) pararAvanco(); atualizarPlayBtn(); });
reproduzindo = podeAnimar();
atualizarPlayBtn();
requestAnimationFrame(lacoGuia);
for (const b of document.querySelectorAll('[data-buy]')) b.onclick = () => checkout(b.dataset.buy);
guide(source.oferta === 'download' ? 'download' : 'app');
function checkout(plan) {
  const valor = plan === 'app' ? 35.9 : 11.9;
  window.JRTrack?.('CliqueCompra', { content_name: plan === 'app' ? 'Assinatura JR Player' : 'Atualização via link', content_category: plan, value: valor, currency: 'BRL' });
  if (plan === 'app') {
    window.JRTrack?.('InitiateCheckout', { value: 35.9, currency: 'BRL', content_name: 'Assinatura JR Player', content_category: 'app' });
    const qs = new URLSearchParams(location.search);
    qs.set('assinar', '1');
    location.href = 'https://pendrive.prismacreative.com.br/?' + qs.toString();
    return;
  }
  if (window.JRCheckoutLink) { window.JRCheckoutLink(); return; }
  document.dispatchEvent(new CustomEvent('jr-abrir-checkout'));
}

// Vitrine do hero: capas em arquivo, troca suave entre quadros.
const covers = 'bob-douradossom-9 penetras charl2 f250-cesinha-3 chefao-3 maguila-paredinha-1 paredao-cid-1 bob-pers-0-1 uno-transform-3 rack-lds-1 chefao-1 paredinha-lk-4 charl1 f250-cesinha penetras-8 bob-pers-0-4 paredao-cid-4 uno-transform-1 rack-lds-3 paredinha-lk-1 chefao-3 f250-cesinha-3 charl2 penetras maguila-paredinha-1 bob-douradossom-9'.split(' ');
const scene = $('.scene');
let current = 0, timer, visible = true, serial = 0;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let auto = !preference.matches && !navigator.connection?.saveData;
const frames = [14, 4, 3, 2];
function schedule() {
  clearTimeout(timer);
  scene.classList.toggle('still', !auto);
  if (auto && visible && !document.hidden) timer = setTimeout(() => changeImage((current + 1) % frames.length), 6500);
}
async function changeImage(i) {
  const id = ++serial;
  const img = new Image();
  img.src = coverUrl(covers[frames[i]]); img.srcset = coverSrcset(covers[frames[i]]); img.sizes = '100vw'; img.width = 640; img.height = 640; img.decoding = 'async'; img.alt = ''; img.setAttribute('aria-hidden', 'true');
  try { await img.decode(); } catch { schedule(); return; }
  if (serial !== id) return;
  const old = scene.querySelector('img:last-of-type');
  scene.append(img);
  if (!preference.matches) img.animate([{opacity: 0}, {opacity: 1}], {duration: 550});
  setTimeout(() => old.remove(), 600);
  current = i;
  schedule();
}
preference.onchange = () => { auto = false; schedule(); };
document.addEventListener('visibilitychange', schedule);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }).observe(scene);
schedule();

// Seção de pastas: cards iguais, filtros por gênero, busca e gaveta de detalhe.
const norm = (s) => String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
// Mapa de nomes de exibição, na ordem das pastas do pendrive. O nome cru
// continua sendo a chave de busca, nada é renomeado na origem.
const nomesExibicao = ['SeleHits','Forró Novo','Arrocha Sofrência','Forró Castelo de Favela','Piseiro e Pisadinha','Seleção pra Tomar Umas','Funk','Forró Antigo Médio Paredão','Românticas Forró Baú Antigas','Funk Consciente','Sucessos Forró Atuais','Brega Funk','Liga do Basquete Caminhão','Sertanejo','Pagodão Swingueira','Brega e Seresta','Momentos com Deus','Forró Pesado','Bregadeira','Pagode','Reggae','Axé','Dance','Forró nos Teclados','Rap','Racha de Som'];
const generos = [
  ['Forró', [1, 3, 7, 8, 10, 17, 23]],
  ['Piseiro', [4]],
  ['Arrocha', [2]],
  ['Sertanejo', [13]],
  ['Funk', [6, 9, 11]],
  ['Pagode', [19, 14]],
  ['Brega e seresta', [15, 18]],
  ['Reggae', [20]],
  ['Axé', [21]],
  ['Dance', [22]],
  ['Rap', [24]],
  ['Gospel', [16]],
  ['Racha de som', [25, 12]],
  ['Seleções', [0, 5]]
];
const slugDe = (nome) => norm(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const limpo = (s) => String(s).replace(/^\d+(?:\.\d+)?\s*[-.]?\s+/, '').replace(/\s*@\S+/g, '').trim();
function nomeArtista(s) {
  const nome = limpo(s);
  const letras = nome.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const maiusculas = letras.replace(/[^A-ZÀ-Þ]/g, '').length;
  if (!letras || maiusculas / letras.length < 0.8) return nome;
  const siglas = new Set(['MC', 'DJ', 'WS', 'VOL', 'GTA6', 'CD', 'DVD']);
  return nome.toLowerCase().replace(/(^|[\s\-/])([a-zà-ÿ])/g, (m, antes, letra) => antes + letra.toUpperCase())
    .replace(/\b(mc|dj|ws|vol|gta6|cd|dvd)\b/gi, (m) => siglas.has(m.toUpperCase()) ? m.toUpperCase() : m)
    .replace(/\b(de|do|da|dos|das|e|em|no|na|pra|para)\b/gi, (m) => m.toLowerCase())
    .replace(/\b(Ze|Bau|Forro|Avioes|Ostentacao|Reliquia|Jose|Medio|Selecao|Pagodao|Sensacao|Pressao|Caminhao|Romanticas|Musicas|Atualizacao)\b/g, (m) => ({Ze:'Zé',Bau:'Baú',Forro:'Forró',Avioes:'Aviões',Ostentacao:'Ostentação',Reliquia:'Relíquia',Jose:'José',Medio:'Médio',Selecao:'Seleção',Pagodao:'Pagodão',Sensacao:'Sensação',Pressao:'Pressão',Caminhao:'Caminhão',Romanticas:'Românticas',Musicas:'Músicas',Atualizacao:'Atualização'})[m]);
}
const estilos = folders.map((f, i) => {
  const nome = nomesExibicao[i] || nomeArtista(f.name);
  const filhos = (f.children || []).map((c) => ({ nome: nomeArtista(c.name), cru: c.name, n: c.n || 0, chave: norm(c.name + ' ' + nomeArtista(c.name)) }));
  return {
    indice: i, id: f.id, nome, slug: slugDe(nome),
    codigo: 'F' + (String(f.name).match(/^\d+/)?.[0] || String(i).padStart(2, '0')),
    musicas: f.n || 0, filhos, capa: covers[i] || null,
    chave: norm(f.name + ' ' + nome)
  };
});
const metaTexto = (e) => fmt(e.musicas) + ' músicas' + (e.filhos.length ? ' · ' + e.filhos.length + (e.filhos.length === 1 ? ' pasta' : ' pastas') : '');

const grade = $('#rep-grade'), filtrosEl = $('#rep-filtros'), contagemEl = $('#rep-contagem');
const buscaEl = $('#rep-busca'), limparEl = $('#rep-busca-limpar'), ordenarEl = $('#rep-ordenar');
let generoAtivo = 'Todos', catalogoPronto = false;

for (const nome of ['Todos', ...generos.map(([g]) => g)]) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'rep-chip'; b.textContent = nome;
  b.setAttribute('aria-pressed', String(nome === generoAtivo));
  b.onclick = () => {
    generoAtivo = nome;
    filtrosEl.querySelectorAll('.rep-chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderPastas();
  };
  filtrosEl.append(b);
}
function esqueletos() {
  grade.replaceChildren(...Array.from({length: 8}, () => {
    const d = document.createElement('div');
    d.className = 'pasta-esqueleto'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<span class="pasta-capa"></span><div class="linha-esqueleto"></div><div class="linha-esqueleto curta"></div>';
    return d;
  }));
}
function cardPasta(e, encontrados) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pasta-card'; b.dataset.slug = e.slug;
  b.title = e.nome;
  b.setAttribute('aria-label', 'Abrir a pasta ' + e.nome + ', ' + metaTexto(e));
  b.setAttribute('aria-haspopup', 'dialog');
  const capa = e.capa
    ? '<img src="' + coverUrl(e.capa) + '" srcset="' + coverSrcset(e.capa) + '" sizes="(max-width: 640px) 45vw, (max-width: 899px) 30vw, 280px" width="640" height="480" loading="lazy" decoding="async" alt="">'
    : '<span class="pasta-inicial" aria-hidden="true">' + e.nome.charAt(0) + '</span>';
  b.innerHTML = '<span class="pasta-capa">' + capa + '<span class="pasta-codigo">' + e.codigo + '</span></span>' +
    '<span class="pasta-corpo"><span class="pasta-nome"></span>' +
    (encontrados ? '<span class="pasta-selo">' + encontrados + (encontrados === 1 ? ' artista encontrado' : ' artistas encontrados') + '</span>' : '') +
    '<span class="pasta-meta">' + metaTexto(e) + icon('chevron') + '</span></span>';
  b.querySelector('.pasta-nome').textContent = e.nome;
  b.onclick = () => abrirGaveta(e, b, true);
  return b;
}
function renderPastas() {
  if (!catalogoPronto) return;
  const termo = norm(buscaEl.value.trim());
  limparEl.hidden = !buscaEl.value;
  const doGenero = generoAtivo === 'Todos' ? null : new Set(generos.find(([g]) => g === generoAtivo)[1]);
  let lista = estilos
    .filter((e) => !doGenero || doGenero.has(e.indice))
    .map((e) => {
      const encontrados = termo && !e.chave.includes(termo) ? e.filhos.filter((c) => c.chave.includes(termo)).length : 0;
      return { e, encontrados, bate: !termo || e.chave.includes(termo) || encontrados > 0 };
    })
    .filter((x) => x.bate);
  if (ordenarEl.value === 'musicas') lista.sort((a, b) => b.e.musicas - a.e.musicas);
  else if (ordenarEl.value === 'az') lista.sort((a, b) => a.e.nome.localeCompare(b.e.nome, 'pt-BR'));
  else lista.sort((a, b) => a.e.indice - b.e.indice);
  const musicas = lista.reduce((soma, x) => soma + x.e.musicas, 0);
  contagemEl.textContent = lista.length + (lista.length === 1 ? ' estilo' : ' estilos') + ' · ' + fmt(musicas) + ' músicas';
  grade.setAttribute('aria-busy', 'false');
  if (!lista.length) {
    const vazio = document.createElement('div');
    vazio.className = 'rep-vazio';
    vazio.innerHTML = icon('search') + '<strong></strong><span>Tente o nome do artista, como Nattan ou Xand Avião.</span><br><button type="button">Limpar busca</button>';
    vazio.querySelector('strong').textContent = 'Nenhuma pasta com "' + buscaEl.value.trim() + '".';
    vazio.querySelector('button').onclick = () => { buscaEl.value = ''; renderPastas(); buscaEl.focus(); };
    grade.replaceChildren(vazio);
    return;
  }
  grade.replaceChildren(...lista.map(({e, encontrados}) => cardPasta(e, encontrados)));
}
buscaEl.addEventListener('input', renderPastas);
limparEl.onclick = () => { buscaEl.value = ''; renderPastas(); buscaEl.focus(); };
ordenarEl.addEventListener('change', renderPastas);

// Gaveta de detalhe: lateral no desktop, folha inferior no celular.
const fundo = $('#gaveta-fundo'), gaveta = $('#gaveta');
const gavetaNome = $('#gaveta-nome'), gavetaMeta = $('#gaveta-meta'), gavetaCapa = $('#gaveta-capa');
const gavetaLista = $('#gaveta-lista'), gavetaAviso = $('#gaveta-aviso');
const gavetaBuscaWrap = $('#gaveta-busca-wrap'), gavetaBusca = $('#gaveta-busca');
let estiloAberto = null, cardOrigem = null, empurrouHash = false, termoBuscaGaveta = '';

function listaGaveta() {
  const e = estiloAberto;
  if (!e) return;
  const termoPasta = norm(gavetaBusca.value.trim());
  let filhos = e.filhos.map((c) => ({ ...c, destaque: !!termoBuscaGaveta && c.chave.includes(termoBuscaGaveta) }));
  if (termoPasta) filhos = filhos.filter((c) => c.chave.includes(termoPasta));
  filhos.sort((a, b) => Number(b.destaque) - Number(a.destaque));
  gavetaLista.replaceChildren(...filhos.map((c) => {
    const li = document.createElement('li');
    if (c.destaque) li.className = 'destaque';
    li.innerHTML = '<span class="nome"></span>' + (c.n ? '<span class="qtd">' + fmt(c.n) + '</span>' : '');
    li.querySelector('.nome').textContent = c.nome;
    return li;
  }));
  gavetaLista.hidden = !filhos.length;
  gavetaAviso.hidden = filhos.length > 0;
  if (!filhos.length) {
    gavetaAviso.textContent = e.filhos.length
      ? 'Nenhuma pasta com "' + gavetaBusca.value.trim() + '" aqui dentro.'
      : 'Este estilo tem ' + fmt(e.musicas) + ' músicas soltas, sem subpastas.';
  }
}
gavetaBusca.addEventListener('input', listaGaveta);
function abrirGaveta(e, origem, empurrar) {
  estiloAberto = e; cardOrigem = origem || grade.querySelector('[data-slug="' + e.slug + '"]');
  termoBuscaGaveta = norm(buscaEl.value.trim());
  if (termoBuscaGaveta && e.chave.includes(termoBuscaGaveta)) termoBuscaGaveta = '';
  gavetaNome.textContent = e.nome;
  gavetaMeta.textContent = metaTexto(e);
  if (e.capa) { gavetaCapa.src = coverUrl(e.capa); gavetaCapa.srcset = coverSrcset(e.capa); gavetaCapa.sizes = '64px'; gavetaCapa.hidden = false; }
  else gavetaCapa.hidden = true;
  gavetaBusca.value = '';
  gavetaBuscaWrap.hidden = e.filhos.length <= 12;
  listaGaveta();
  grade.querySelectorAll('.pasta-card').forEach((c) => c.classList.toggle('aberta', c.dataset.slug === e.slug));
  fundo.hidden = false;
  document.body.classList.add('gaveta-aberta');
  requestAnimationFrame(() => fundo.classList.add('visivel'));
  if (empurrar && location.hash !== '#pasta-' + e.slug) {
    history.pushState(null, '', '#pasta-' + e.slug);
    empurrouHash = true;
  }
  gavetaNome.focus({preventScroll: true});
}
function fecharGaveta(devolverFoco = true) {
  if (fundo.hidden) return;
  fundo.classList.remove('visivel');
  document.body.classList.remove('gaveta-aberta');
  grade.querySelectorAll('.pasta-card.aberta').forEach((c) => c.classList.remove('aberta'));
  const origem = cardOrigem;
  estiloAberto = null; cardOrigem = null;
  setTimeout(() => { fundo.hidden = true; gaveta.style.transform = ''; }, preference.matches ? 0 : 280);
  if (devolverFoco && origem) origem.focus({preventScroll: true});
}
function pedirFecharGaveta() {
  if (empurrouHash && location.hash.startsWith('#pasta-')) { empurrouHash = false; history.back(); }
  else { if (location.hash.startsWith('#pasta-')) history.replaceState(null, '', '#repertorio'); fecharGaveta(); }
}
$('#gaveta-fechar').onclick = pedirFecharGaveta;
fundo.addEventListener('click', (ev) => { if (ev.target === fundo) pedirFecharGaveta(); });
$('#gaveta-cta').addEventListener('click', (ev) => {
  ev.preventDefault(); ev.stopPropagation();
  empurrouHash = false;
  history.replaceState(null, '', '#opcoes');
  fecharGaveta(false);
  $('#opcoes').scrollIntoView({behavior: preference.matches ? 'auto' : 'smooth'});
});
document.addEventListener('keydown', (ev) => {
  if (fundo.hidden) return;
  if (ev.key === 'Escape') { pedirFecharGaveta(); return; }
  if (ev.key !== 'Tab') return;
  const focaveis = [...gaveta.querySelectorAll('button, a[href], input')].filter((el) => !el.hidden && el.offsetParent !== null);
  if (!focaveis.length) return;
  const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
  if (ev.shiftKey && (document.activeElement === primeiro || document.activeElement === gavetaNome)) { ev.preventDefault(); ultimo.focus(); }
  else if (!ev.shiftKey && document.activeElement === ultimo) { ev.preventDefault(); primeiro.focus(); }
});
// Arrastar para baixo fecha a folha inferior no celular.
let arrastoY = null;
gaveta.addEventListener('touchstart', (ev) => {
  if (innerWidth >= 768) return;
  if (ev.target.closest('.gaveta-lista') && gavetaLista.scrollTop > 0) return;
  arrastoY = ev.touches[0].clientY;
}, {passive: true});
gaveta.addEventListener('touchmove', (ev) => {
  if (arrastoY === null) return;
  const delta = ev.touches[0].clientY - arrastoY;
  if (delta > 0) gaveta.style.transform = 'translateY(' + delta + 'px)';
}, {passive: true});
gaveta.addEventListener('touchend', (ev) => {
  if (arrastoY === null) return;
  const delta = ev.changedTouches[0].clientY - arrastoY;
  arrastoY = null;
  gaveta.style.transform = '';
  if (delta > 90) pedirFecharGaveta();
});

// Renderiza quando a seção estiver perto da tela; hash direto abre a gaveta.
esqueletos();
function ativarCatalogo() {
  if (catalogoPronto) return;
  catalogoPronto = true;
  if (!dados) {
    grade.setAttribute('aria-busy', 'false');
    contagemEl.textContent = '';
    const erro = document.createElement('div');
    erro.className = 'rep-erro';
    erro.innerHTML = icon('folder') + '<strong>Não foi possível carregar as pastas agora.</strong><span>Confira sua conexão e tente de novo.</span><br><button type="button">Tentar de novo</button>';
    erro.querySelector('button').onclick = () => location.reload();
    grade.replaceChildren(erro);
    return;
  }
  renderPastas();
  rota();
}
new IntersectionObserver((entradas, obs) => {
  if (entradas.some((e) => e.isIntersecting)) { ativarCatalogo(); obs.disconnect(); }
}, {rootMargin: '600px'}).observe($('#repertorio'));
if (location.hash.startsWith('#pasta-') || location.hash.startsWith('#buscar')) ativarCatalogo();

// Rotas por hash: seções da página e link direto da pasta.
function rota() {
  const hash = location.hash;
  for (const a of document.querySelectorAll('nav a')) a.classList.toggle('active', a.hash === (hash.startsWith('#pasta-') ? '#repertorio' : hash || '#inicio'));
  if (hash.startsWith('#pasta-')) {
    const chave = hash.slice(7);
    const e = estilos.find((x) => x.slug === chave) || estilos.find((x) => String(x.id) === chave || String(x.indice) === chave);
    if (e) { ativarCatalogo(); if (estiloAberto !== e) abrirGaveta(e, null, false); return; }
  }
  if (!fundo.hidden) fecharGaveta(false);
  empurrouHash = false;
  if (hash.startsWith('#buscar=')) {
    try { buscaEl.value = decodeURIComponent(hash.slice(8)); } catch { buscaEl.value = ''; }
    ativarCatalogo(); renderPastas();
    $('#repertorio').scrollIntoView();
  } else if (['#comparar', '#faq', '#guia', '#opcoes', '#repertorio'].includes(hash)) {
    $(hash).scrollIntoView();
  } else if (hash === '#inicio' || hash === '') {
    if (hash === '#inicio') window.scrollTo(0, 0);
  }
}
window.addEventListener('hashchange', rota);
for (const a of document.querySelectorAll('a[href^="#"]')) {
  if (a.id === 'gaveta-cta') continue;
  a.onclick = (ev) => {
    ev.preventDefault();
    if (location.hash === a.hash) rota();
    else location.hash = a.hash;
  };
}
rota();

// Cabecalho ganha blur e borda depois de rolar 24px; o link ativo da
// navegacao acompanha a secao visivel.
const cabecalho = document.querySelector('header');
addEventListener('scroll', () => cabecalho.classList.toggle('rolado', scrollY > 24), { passive: true });
cabecalho.classList.toggle('rolado', scrollY > 24);
const secoesNav = ['#opcoes', '#comparar', '#guia', '#faq', '#repertorio'];
secoesNav.forEach((sel) => {
  const el = $(sel); if (el) new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      document.querySelector('.folders')?.classList.toggle('active', sel === '#repertorio');
      for (const a of document.querySelectorAll('nav a')) {
        const ativo = a.hash === sel;
        a.classList.toggle('active', ativo);
        if (ativo) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-40% 0px -55% 0px' }).observe(el);
});

// Celular: o WhatsApp some enquanto um botão de compra ou o do FAQ passa no canto dele.
const noCanto = new Set();
const olhoCanto = new IntersectionObserver((itens) => {
  for (const { target, isIntersecting } of itens) noCanto[isIntersecting ? 'add' : 'delete'](target);
  $('.wa').classList.toggle('cede', noCanto.size > 0);
}, { rootMargin: '-86% 0px 0px 0px' });
document.querySelectorAll('main .cta, main .secundario, .wa-help').forEach((b) => olhoCanto.observe(b));
// Dúvidas: uma aberta por vez (reserva para navegador sem details[name]).
const duvidas = [...document.querySelectorAll('.questions details')];
for (const d of duvidas) d.addEventListener('toggle', () => {
  if (d.open) for (const outra of duvidas) if (outra !== d) outra.open = false;
});
const abasFaq = [...document.querySelectorAll('.faq-abas [role="tab"]')];
function abrirAba(aba) {
  for (const b of abasFaq) {
    const ativa = b === aba;
    b.setAttribute('aria-selected', String(ativa));
    b.tabIndex = ativa ? 0 : -1;
    document.getElementById(b.getAttribute('aria-controls')).hidden = !ativa;
  }
}
abasFaq.forEach((b, i) => {
  b.addEventListener('click', () => abrirAba(b));
  b.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    ev.preventDefault();
    const outra = abasFaq[1 - i];
    abrirAba(outra); outra.focus();
  });
});
// Quem está no celular já vê o passo a passo do celular.
if (matchMedia('(max-width: 740px)').matches) abrirAba(abasFaq[1]);
// Comparativo: pendrive e celular entram uma vez, quando a imagem aparece.
const vitrine = $('.vitrine');
if (!movimentoReduzido.matches) {
  vitrine.classList.add('fora');
  new IntersectionObserver(([e], obs) => {
    if (e.isIntersecting) { vitrine.classList.remove('fora'); obs.disconnect(); }
  }, { threshold: 0.25 }).observe(vitrine);
}
// Barras de LED: alturas fixas por coluna, só o movimento depende do vídeo.
const CONECTA = 3.75, PLAYER_ABRE = 5.1, PLAYER_FECHA = 9.4;
$('.vitrine-leds').innerHTML = Array.from({ length: 26 }, (_, n) => {
  const onda = Math.abs(Math.sin(n * 1.7) * .6 + Math.sin(n * .63) * .4);
  return `<i style="--baixo:${Math.round(92 - onda * 22)}%;--alto:${Math.round(62 - onda * 58)}%;--t:${(.42 + (n * 37 % 11) * .045).toFixed(2)}s"></i>`;
}).join('');
// Demonstração do app: só baixa quando a imagem aparece e pausa fora da tela. A foto é a reserva.
const demoApp = $('.vitrine-tela video');
if (!navigator.connection?.saveData) {
  let demoVisivel = false;
  const tocarDemo = () => {
    if (!demoVisivel || movimentoReduzido.matches || document.hidden) { demoApp.pause(); vitrine.classList.remove('som', 'conecta'); return; }
    if (!demoApp.src) demoApp.src = demoApp.dataset.src;
    demoApp.play().catch(() => {});
  };
  demoApp.addEventListener('playing', () => demoApp.classList.add('tocando'));
  // A cena segue o vídeo: escolheu a música, o pendrive conecta; abriu o player, tudo toca junto.
  demoApp.addEventListener('timeupdate', () => {
    const t = demoApp.paused ? 0 : demoApp.currentTime;
    vitrine.classList.toggle('conecta', t >= CONECTA && t < PLAYER_ABRE);
    vitrine.classList.toggle('som', t >= PLAYER_ABRE && t < PLAYER_FECHA);
  });
  movimentoReduzido.addEventListener('change', () => { if (movimentoReduzido.matches) demoApp.classList.remove('tocando'); tocarDemo(); });
  document.addEventListener('visibilitychange', tocarDemo);
  new IntersectionObserver(([e]) => { demoVisivel = e.isIntersecting; tocarDemo(); }, { threshold: 0.15 }).observe(vitrine);
}
new IntersectionObserver(([entry]) => entry.target.classList.toggle('in-view', entry.isIntersecting), {rootMargin: '70px 0px 0px 0px'}).observe(document.querySelector('.deviceActions'));
