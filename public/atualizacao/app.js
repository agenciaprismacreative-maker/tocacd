import { depoimentos, atualizados } from './depoimentos.js';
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
// Destaques arredondados para baixo, sempre a partir do catalogo real.
const totalPastas = folders.reduce((soma, f) => soma + 1 + (f.children?.length || 0), 0);
if (total >= 1000) $('#nSongs').textContent = '+' + Math.floor(total / 1000) + ' mil músicas';
if (totalPastas >= 10) $('#nFolders').textContent = '+' + fmt(Math.floor(totalPastas / 10) * 10) + ' pastas';
$('#days').textContent = cfg.dias;
for (const b of document.querySelectorAll('[data-price]')) b.textContent = money(cfg[b.dataset.price]);
const plans = {
  download: {title:'Atualize direto no pendrive', badge:'Pagamento único por atualização', per:'uma vez', features:['Atualização de dezembro via link no WhatsApp','7 dias para baixar e passar pro pendrive','Nova atualização = novo pagamento'], cta:'Quero o link por R$ 11,90', nota:'Pague com Pix, direto pela página'},
  app: {title:'Via app, direto no celular', selo:'Recomendado', badge:'Plano mensal', apoio:'Compatível com iPhone, iPad e Android', per:'por mês', features:['Atualizações recorrentes no app exclusivo','Curta a sua atualização direto do seu celular ou tablet','Libera direto pela página, sem precisar chamar no WhatsApp'], cta:'Quero o app', nota:money(cfg.app) + '/mês, cancele quando quiser'}
};
for (const [k, plan] of Object.entries(plans)) {
  const a = document.createElement('article');
  a.className = 'card-oferta deal ' + k + (source.oferta === k ? ' selected' : '');
  const [reais, cents] = (cfg[k] / 100).toFixed(2).split('.');
  a.innerHTML = '<div class="heading"><div class="heading-topo"><i>' + icon(k) + '</i>' + (plan.selo ? '<span class="selo-oferta">' + plan.selo + '</span>' : '') + '</div><small>' + plan.badge + '</small><h3>' + plan.title + '</h3>' + (plan.apoio ? '<p>' + plan.apoio + '</p>' : '') + '</div>' +
    '<ul>' + plan.features.map((t) => '<li>' + icon('check') + t + '</li>').join('') + '</ul>' +
    '<p class="preco"><span>R$</span><strong>' + reais + '<small>,' + cents + '</small></strong><span>' + plan.per + '</span></p>' +
    '<button class="cta' + (k === 'app' ? ' btn-app' : '') + '">' + plan.cta + icon('arrow') + '</button><span class="deal-nota">' + plan.nota + '</span>';
  a.querySelector('button').onclick = () => checkout(k);
  $('#offers').append(a);
}
// Como funciona: tres cards por modo. Avanca sozinho a cada 3,4 s com a
// secao na tela e para de vez quando a pessoa escolhe um card.
const traco = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const icones = {
  pix: traco('<g class="mexe gira"><path d="M10.6 3.1a2 2 0 0 1 2.8 0l7.5 7.5a2 2 0 0 1 0 2.8l-7.5 7.5a2 2 0 0 1-2.8 0l-7.5-7.5a2 2 0 0 1 0-2.8z"/><path d="M7 7.500l3.6 3.600a2 2 0 0 0 2.8 0L17 7.500M7 16.500l3.6-3.600a2 2 0 0 1 2.8 0l3.6 3.6"/></g>'),
  download: traco('<g class="mexe desce"><path d="M12 3v11M7.5 10l4.5 4.500L16.5 10"/></g><path d="M4 20h16"/>'),
  pendrive: traco('<path d="M8.5 9V3h7v6"/><rect x="6.5" y="9" width="11" height="12" rx="2.5"/><path class="mexe pisca" d="M12 13.500v2"/>'),
  cartao: traco('<g class="mexe desliza"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h3"/></g>'),
  celular: traco('<rect class="mexe acende" x="8" y="5" width="8" height="11" rx=".5" fill="currentColor" stroke="none"/><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11.5 18.700h1"/>'),
  nota: traco('<g class="mexe balanca"><path d="M9 18V5.500l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></g>')
};
const delivery = {
  download: [
    ['pix', 'Pagamento', 'Pague com Pix', 'Nome, WhatsApp e ' + money(cfg.download) + '. A aprovação é na hora.'],
    ['download', 'Link', 'Receba o link', 'Libera na tela e chega no seu WhatsApp.'],
    ['pendrive', 'Pendrive', 'Passe para o pendrive', 'Descompacte o .zip e copie as pastas.']
  ],
  app: [
    ['cartao', 'Pagamento', 'Pague na página', 'Cartão ou Pix, aqui mesmo, sem chamar no WhatsApp.'],
    ['celular', 'Acesso', 'Seu acesso está pronto', 'O JR Player libera na hora no seu iPhone, iPad ou Android.', ['iPhone', 'iPad', 'Android']],
    ['nota', 'Som', 'Curta a sua atualização', 'Toda atualização nova chega no app, todo mês.']
  ]
};
const etapasEl = $('#etapas');
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
let etapaAtiva = 0, guiaVisivel = false, guiaParado = false, relogioGuia = 0;
function ativarEtapa(i) {
  etapaAtiva = i;
  etapasEl.querySelectorAll('.etapa').forEach((card, n) => {
    card.classList.toggle('ativa', n === i);
    if (n === i) card.setAttribute('aria-current', 'step'); else card.removeAttribute('aria-current');
  });
}
function rodarGuia() {
  clearInterval(relogioGuia);
  if (guiaParado || !guiaVisivel || document.hidden || movimentoReduzido.matches) return;
  relogioGuia = setInterval(() => ativarEtapa((etapaAtiva + 1) % 3), 3400);
}
function montarEtapas(mode) {
  etapasEl.innerHTML = delivery[mode].map(([figura, rotulo, titulo, texto, chips], i) =>
    '<li><button type="button" class="etapa"><span class="etapa-icone">' + icones[figura] + '</span><span class="etapa-texto">' +
    '<span class="etapa-rotulo">' + (i + 1) + ' · ' + rotulo + '</span><strong>' + titulo + '</strong><span class="etapa-apoio">' + texto + '</span>' + (chips ? '<span class="etapa-chips">' + chips.map((c) => '<span>' + c + '</span>').join('') + '</span>' : '') + '</span></button></li>').join('');
  etapasEl.querySelectorAll('.etapa').forEach((card, i) => {
    card.onclick = () => { guiaParado = true; rodarGuia(); ativarEtapa(i); };
  });
  ativarEtapa(0);
}
new IntersectionObserver(([e]) => { guiaVisivel = e.isIntersecting; rodarGuia(); }, { threshold: 0.3 }).observe($('#guia'));
document.addEventListener('visibilitychange', rodarGuia);
movimentoReduzido.addEventListener('change', rodarGuia);
// Pulso dos botoes do app: so o mais alto entre os visiveis, parado fora da tela.
const botoesApp = [document.querySelector('.deal.app .cta'), document.querySelector('[data-buy="app"]'), $('#start')];
const naTela = new Set();
function pulsarUm() {
  const pulsa = botoesApp.find((b) => naTela.has(b) && b.classList.contains('btn-app'));
  for (const b of botoesApp) b.classList.toggle('fora-da-tela', b !== pulsa);
}
const olhoPulso = new IntersectionObserver((itens) => {
  for (const i of itens) naTela[i.isIntersecting ? 'add' : 'delete'](i.target);
  pulsarUm();
});
botoesApp.forEach((b) => olhoPulso.observe(b));
function guide(mode) {
  for (const b of document.querySelectorAll('[data-mode]')) {
    const ativo = b.dataset.mode === mode;
    b.setAttribute('aria-selected', String(ativo));
    b.tabIndex = ativo ? 0 : -1;
  }
  montarEtapas(mode);
  rodarGuia();
  $('#start').innerHTML = plans[mode].cta + icon('arrow');
  $('#start').onclick = () => checkout(mode);
  $('#start').classList.toggle('btn-app', mode === 'app');
  pulsarUm();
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
for (const b of document.querySelectorAll('[data-buy]')) b.onclick = () => checkout(b.dataset.buy);
guide(source.oferta === 'download' ? 'download' : 'app');
// Compra do app numa janela por cima da página, como a do link. A tela é a mesma do app (/comprar-app/).
function abrirCompraApp() {
  if (document.getElementById('jr-compra-app')) return;
  const irParaApp = () => {
    const qs = new URLSearchParams(location.search);
    qs.set('assinar', '1');
    location.href = '/?' + qs.toString();
  };
  const foco = document.activeElement;
  const raiz = document.documentElement;
  const barra = innerWidth - raiz.clientWidth;
  const caixa = document.createElement('div');
  caixa.id = 'jr-compra-app';
  caixa.className = 'compra-app';
  caixa.innerHTML = '<p class="compra-app-carregando" role="status"><span class="girando" aria-hidden="true"></span>Abrindo a compra</p>';
  const quadro = document.createElement('iframe');
  quadro.title = 'Comprar o JR Player';
  quadro.allow = 'clipboard-write';
  quadro.src = '/comprar-app/';
  const fechar = () => {
    clearTimeout(prazo);
    removeEventListener('message', ouvir);
    caixa.remove();
    raiz.classList.remove('checkout-aberto');
    document.body.classList.remove('checkout-aberto');
    raiz.style.paddingRight = '';
    foco?.focus?.({ preventScroll: true });
  };
  const ouvir = (e) => {
    if (e.source !== quadro.contentWindow || e.origin !== location.origin) return;
    if (e.data === 'jr-app-pronto') { clearTimeout(prazo); caixa.classList.add('pronta'); quadro.focus(); }
    if (e.data === 'jr-app-fechar') fechar();
  };
  // Não abriu (versão antiga guardada no aparelho ou rede ruim): segue pela tela do app.
  const prazo = setTimeout(irParaApp, 12000);
  quadro.onload = () => {
    let certo = false;
    try { certo = !!quadro.contentDocument?.getElementById('jr-comprar'); } catch { /* bloqueado */ }
    if (!certo) { clearTimeout(prazo); irParaApp(); }
  };
  addEventListener('message', ouvir);
  caixa.append(quadro);
  document.body.append(caixa);
  raiz.classList.add('checkout-aberto');
  document.body.classList.add('checkout-aberto');
  if (barra > 0) raiz.style.paddingRight = barra + 'px';
}
function checkout(plan) {
  const valor = plan === 'app' ? 35.9 : 11.9;
  window.JRTrack?.('CliqueCompra', { content_name: plan === 'app' ? 'Assinatura JR Player' : 'Atualização via link', content_category: plan, value: valor, currency: 'BRL' });
  if (plan === 'app') {
    abrirCompraApp();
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
    d.innerHTML = '<i></i><span></span>';
    return d;
  }));
}
// Lista de pastas, como o pendrive aberto no computador.
const pastaIcone = '<svg class="pasta-icone" viewBox="0 0 32 26" aria-hidden="true"><path class="fundo" d="M2 5a3 3 0 0 1 3-3h7l4 4h11a3 3 0 0 1 3 3v3H2z"/><path class="frente" d="M2 11a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z"/></svg>';
function cardPasta(e, encontrados) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pasta-card'; b.dataset.slug = e.slug;
  b.title = e.nome;
  b.setAttribute('aria-label', 'Abrir a pasta ' + e.nome + ', ' + metaTexto(e));
  b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = pastaIcone + '<span class="pasta-corpo"><span class="pasta-nome"></span><span class="pasta-meta">' +
    (encontrados ? '<b>' + encontrados + (encontrados === 1 ? ' artista encontrado' : ' artistas encontrados') + '</b>' : metaTexto(e)) + '</span></span>';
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
  } else if (/^#faq-(receber|app|pendrive|offline|som)$/.test(hash)) {
    abrirDuvida($(hash));
    $(hash).scrollIntoView();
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
document.querySelectorAll('main .cta, main .secundario, .faq-zap').forEach((b) => olhoCanto.observe(b));
// Depoimentos: a seção só existe com conteúdo real (ver depoimentos.js).
const origens = {
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Recebido no WhatsApp"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.400A10 10 0 1 0 12 2zm0 2a8 8 0 1 1-4.3 14.700l-.4-.2-2.5.7.7-2.5-.3-.4A8 8 0 0 1 12 4zM8.9 7.600c-.2 0-.5.1-.8.4-.9 1-.9 2.2-.2 3.500a10 10 0 0 0 4.7 4.300c1.5.6 2.6.6 3.4-.3.4-.4.5-1.2.3-1.300l-2-1c-.2-.1-.4 0-.6.2l-.6.8c-.1.2-.3.2-.6.100a7 7 0 0 1-3.2-2.900c-.1-.2 0-.4.1-.5l.6-.8v-.5L9.3 7.900c-.1-.2-.2-.3-.4-.3z"/></svg>',
  google: '<svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Avaliação no Google"><path d="M21.6 10.200H12v3.900h5.500a4.7 4.7 0 0 1-2 3.1 6.2 6.2 0 1 1-1.5-10.700l3-3A10 10 0 1 0 22 12c0-.6-.1-1.2-.4-1.800z"/></svg>'
};
const seguro = (t) => String(t ?? '').replace(/[&<>"']/g, (l) => '&#' + l.charCodeAt(0) + ';');
const avatar = (d) => '<span class="depo-avatar">' + (d.foto ? '<img src="' + seguro(d.foto) + '" width="40" height="40" loading="lazy" alt="">' : seguro(d.nome.trim()[0].toUpperCase())) + '</span>';
const reais = depoimentos.filter((d) => !/[[\]]/.test(Object.values(d).join(' ')) && (d.print || (d.nome && d.texto)));
if (reais.length) {
  $('#depo-lista').innerHTML = reais.map((d) => d.print
    ? '<li class="depo print"><img src="' + seguro(d.print) + '" width="' + Number(d.largura) + '" height="' + Number(d.altura) + '" loading="lazy" alt="' + seguro(d.descricao) + '"></li>'
    : '<li class="depo"><div class="depo-topo">' + avatar(d) + '<span class="depo-quem"><b>' + seguro(d.nome) + '</b><small>' + seguro(d.local) + '</small></span>' + (origens[d.origem] || '') + '</div><p>' + seguro(d.texto) + '</p></li>').join('');
  if (Number.isInteger(atualizados)) {
    $('#depo-total').innerHTML = '<span class="depo-pilha" aria-hidden="true">' + reais.filter((d) => d.nome).slice(0, 3).map(avatar).join('') + '</span>' + fmt(atualizados) + ' pendrives atualizados';
    $('#depo-total').hidden = false;
  }
  $('#depoimentos').hidden = false;
}
// Dúvidas: uma aberta por vez, todas fechadas ao carregar.
function abrirDuvida(item) {
  for (const d of document.querySelectorAll('.faq-item')) d.querySelector('h3 button').setAttribute('aria-expanded', String(d === item));
}
for (const d of document.querySelectorAll('.faq-item')) d.querySelector('h3 button').addEventListener('click', (ev) => {
  abrirDuvida(ev.currentTarget.getAttribute('aria-expanded') === 'true' ? null : d);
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
