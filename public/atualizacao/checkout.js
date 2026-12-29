// Checkout da atualização via link (R$11,90) — Pix Mercado Pago + download controlado.
const API = 'https://uprnjjilqzejghzfhkjv.supabase.co/functions/v1/link';
const WHATS = '5584999250865';

function dispositivoId() {
  let id = localStorage.getItem('jr_dispositivo');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('jr_dispositivo', id); }
  return id;
}
async function chamar(corpo) {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.mensagem || 'Falha de conexão. Tente de novo.');
  return j;
}
function modal(html) {
  document.getElementById('jr-checkout')?.remove();
  const d = document.createElement('div');
  d.id = 'jr-checkout';
  d.innerHTML = `<style>
    #jr-checkout{position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}
    #jr-checkout .cx{background:#10151c;color:#f2f5f8;border:1px solid #2a3442;border-radius:16px;max-width:420px;width:100%;padding:24px;font-family:Inter,system-ui,sans-serif;max-height:92vh;overflow:auto}
    #jr-checkout h3{margin:0 0 8px;font-size:22px} #jr-checkout p{color:#b9c4d0;line-height:1.5}
    #jr-checkout label{display:block;margin:14px 0 6px;font-size:14px;color:#b9c4d0}
    #jr-checkout input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #2a3442;background:#0b0f14;color:#fff;font-size:16px}
    #jr-checkout button{width:100%;padding:14px;border:0;border-radius:12px;background:#22c55e;color:#04120a;font-weight:700;font-size:16px;margin-top:18px;cursor:pointer}
    #jr-checkout .sec{background:transparent;color:#b9c4d0;border:1px solid #2a3442}
    #jr-checkout img.qr{display:block;margin:16px auto;width:220px;height:220px;background:#fff;border-radius:12px}
    #jr-checkout textarea{width:100%;box-sizing:border-box;min-height:64px;border-radius:10px;border:1px solid #2a3442;background:#0b0f14;color:#fff;padding:10px}
    #jr-checkout a.dl{display:block;text-align:center;padding:14px;border-radius:12px;background:#22c55e;color:#04120a;font-weight:700;text-decoration:none;margin-top:18px}
    #jr-checkout .selo{margin-top:16px;border:1px solid #2a3442;background:rgba(255,255,255,.04);border-radius:12px;padding:12px;text-align:center}
    #jr-checkout .selo b{display:flex;align-items:center;justify-content:center;gap:7px;font-size:15px;color:#f2f5f8}
    #jr-checkout .selo span{display:block;margin-top:5px;font-size:13px;color:#b9c4d0;line-height:1.45}
    #jr-checkout .selo svg{flex:0 0 auto;color:#22c55e}
  </style><div class="cx" role="dialog" aria-modal="true">${html}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d) d.remove(); });
  document.body.appendChild(d);
  return d;
}
const fechar = `<button class="sec" onclick="document.getElementById('jr-checkout').remove()">Fechar</button>`;
const cadeado = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const seloSeguro = `<div class="selo"><b>${cadeado} Pagamento seguro via Mercado Pago</b><span>Seus dados de pagamento são processados pelo Mercado Pago, em ambiente protegido. Pix e cartão de crédito.</span></div>`;

async function telaDownload(pedido, token, jaLiberado = false) {
  const titulo = jaLiberado ? 'Você já tem essa atualização liberada ✅' : 'Pagamento aprovado ✅';
  const texto = jaLiberado
    ? 'Encontramos seu pagamento dentro do prazo de 7 dias, então não geramos uma nova cobrança. Seu download continua liberado, em até 2 dispositivos.'
    : 'Sua atualização de dezembro está liberada. Você tem até 7 dias para baixar, em até 2 dispositivos.';
  modal(`<h3>${titulo}</h3><p>${texto}</p><button id="jr-baixar">Prossiga para a tela de download</button>${fechar}`);
  document.getElementById('jr-baixar').onclick = async () => {
    try {
      const r = await chamar({ acao: 'baixar', pedido, token, dispositivo: dispositivoId(), nomeAparelho: navigator.platform });
      modal(`<h3>Download liberado</h3><p>Baixe o arquivo e passe as pastas para o pendrive. Este link de download vale por 2 horas; seu acesso continua válido por 7 dias em até 2 dispositivos.</p><a class="dl" href="${r.link}">Baixar atualização (.zip)</a>${fechar}`);
    } catch (e) {
      modal(`<h3>Quase lá</h3><p>${e.message}</p><a class="dl" href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Falar no WhatsApp</a>${fechar}`);
    }
  };
}

async function aguardarPagamento(pedido, token) {
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    if (!document.getElementById('jr-checkout')) return;
    try {
      const e = await chamar({ acao: 'estado', pedido, token });
      if (e.status === 'pago') return telaDownload(pedido, token);
      if (['expirado', 'cancelado'].includes(e.status)) {
        modal(`<h3>Pix expirado</h3><p>O prazo do Pix terminou. Gere um novo para concluir a compra.</p>${fechar}`);
        return;
      }
    } catch { /* tenta de novo no próximo ciclo */ }
  }
}

function abrirCheckout(whatsappPreenchido = '') {
  const d = modal(`<h3>Atualização via link — R$ 11,90</h3>
    <p>Pagamento único desta atualização. Depois de pagar o Pix, o download libera aqui na tela. Você tem 7 dias para baixar, em até 2 dispositivos.</p>
    <label>Seu nome</label><input id="jr-nome" autocomplete="name">
    <label>Seu WhatsApp (com DDD)</label><input id="jr-whats" inputmode="tel" autocomplete="tel" placeholder="84 99999-0000" value="${whatsappPreenchido.replace(/[^0-9+() -]/g, '')}">
    <label>E-mail (opcional, para o comprovante)</label><input id="jr-email" type="email" autocomplete="email">
    <button id="jr-pagar">Gerar Pix de R$ 11,90</button>${seloSeguro}${fechar}`);
  d.querySelector('#jr-pagar').onclick = async () => {
    const nome = d.querySelector('#jr-nome').value;
    const whatsapp = d.querySelector('#jr-whats').value;
    const email = d.querySelector('#jr-email').value;
    modal('<h3>Conferindo seus dados…</h3><p>Um instante. Se você já pagou esta atualização e ainda está no prazo, não cobramos de novo.</p>');
    try {
      const r = await chamar({ acao: 'criar', nome, whatsapp, email, origem: 'lp-atualizacao' });
      if (r.jaLiberado) return telaDownload(r.pedido, r.token, true);
      modal(`<h3>Pague com Pix — R$ 11,90</h3><p>Escaneie o QR Code ou use o copia e cola. Assim que o pagamento aprovar, esta tela libera o download automaticamente.</p>
        ${r.qrBase64 ? `<img class="qr" alt="QR Code Pix" src="data:image/png;base64,${r.qrBase64}">` : ''}
        <textarea readonly id="jr-copia">${r.copiaECola || ''}</textarea>
        <button id="jr-copiar">Copiar código Pix</button><p>Aguardando pagamento…</p>${seloSeguro}${fechar}`);
      document.getElementById('jr-copiar').onclick = () => navigator.clipboard?.writeText(r.copiaECola || '');
      aguardarPagamento(r.pedido, r.token);
    } catch (e) {
      modal(`<h3>Pagamento indisponível no momento</h3><p>O Pix não pôde ser gerado agora e você não foi cobrado. Tente de novo em instantes.</p><button onclick="document.getElementById('jr-checkout').remove()">Tentar de novo</button><a class="dl sec" href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Precisa de ajuda? Suporte no WhatsApp</a>${fechar}`);
    }
  };
}

function abrirJaPagou() {
  const d = modal(`<h3>Já pagou? Faça seu download</h3>
    <p>Informe o WhatsApp usado na compra para confirmar. Se o pagamento estiver dentro do prazo de 7 dias, liberamos o download aqui, em até 2 dispositivos.</p>
    <label>Seu WhatsApp (com DDD)</label><input id="jr-whats-pago" inputmode="tel" autocomplete="tel" placeholder="84 99999-0000">
    <button id="jr-confirmar-pago">Confirmar e baixar</button>${fechar}`);
  d.querySelector('#jr-confirmar-pago').onclick = async () => {
    const whatsapp = d.querySelector('#jr-whats-pago').value;
    modal('<h3>Conferindo seu pagamento…</h3><p>Um instante.</p>');
    try {
      const r = await chamar({ acao: 'consultar', whatsapp });
      if (r.jaLiberado) return telaDownload(r.pedido, r.token, true);
      const titulo = r.situacao === 'vencido' ? 'Prazo de download vencido' : 'Pagamento não localizado';
      modal(`<h3>${titulo}</h3><p>${r.mensagem}</p><button id="jr-gerar-pagamento">Gerar pagamento de R$ 11,90</button>${fechar}`);
      document.getElementById('jr-gerar-pagamento').onclick = () => abrirCheckout(whatsapp);
    } catch (e) {
      modal(`<h3>Não foi possível conferir</h3><p>${e.message}</p><button id="jr-tentar-pago">Tentar de novo</button>${fechar}`);
      document.getElementById('jr-tentar-pago').onclick = abrirJaPagou;
    }
  };
}

// Selo de confiança embaixo dos botões de compra (link e app).
function inserirSelo() {
  document.querySelectorAll('[data-buy="download"], [data-buy="app"]').forEach((b) => {
    if (b.dataset.jrSelo) return;
    b.dataset.jrSelo = '1';
    const selo = document.createElement('p');
    selo.innerHTML = `${cadeado} <strong>Pagamento seguro via Mercado Pago</strong> · Pix e cartão`;
    selo.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:7px;margin:12px auto 0;color:#b9c4d0;font:inherit;font-size:14px;text-align:center';
    selo.querySelector('svg').style.color = '#22c55e';
    b.insertAdjacentElement('afterend', selo);
  });
}

// Caminho visível ao lado de cada botão de compra do link.
function inserirJaPagou() {
  inserirSelo();
  document.querySelectorAll('[data-buy="download"]').forEach((b) => {
    if (b.dataset.jrJaPagou) return;
    b.dataset.jrJaPagou = '1';
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = 'Já pagou? Clique aqui e faça seu download';
    link.style.cssText = 'display:block;margin:10px auto 0;background:none;border:0;color:#7fd4ff;font:inherit;font-size:15px;font-weight:600;text-decoration:underline;cursor:pointer;padding:6px';
    link.onclick = (e) => { e.preventDefault(); e.stopPropagation(); abrirJaPagou(); };
    b.insertAdjacentElement('afterend', link);
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inserirJaPagou);
else inserirJaPagou();

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-buy="download"]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  abrirCheckout();
}, true);

// Link pessoal vindo do WhatsApp: /atualizacao/?baixar=<pedido>.<token>
const baixar = new URLSearchParams(location.search).get('baixar');
if (baixar && baixar.includes('.')) {
  const [pedido, token] = baixar.split('.', 2);
  chamar({ acao: 'estado', pedido, token })
    .then((e) => {
      if (e.status === 'pago') telaDownload(pedido, token);
      else modal(`<h3>Link de download</h3><p>Pagamento ainda não confirmado para este link. Se você já pagou, aguarde alguns instantes e abra o link de novo.</p>${fechar}`);
    })
    .catch(() => modal(`<h3>Link inválido</h3><p>Confira o link recebido ou fale com a gente no WhatsApp.</p><a class="dl" href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Falar no WhatsApp</a>${fechar}`));
}

// Catálogo dinâmico: estilos expansíveis, busca e filtros (só nomes de pastas).
(async () => {
  const secao = document.getElementById('repertorio');
  if (!secao) return;
  let dados;
  try { dados = await (await fetch('/atualizacao/catalogo.json')).json(); } catch { return; }
  const titulo = document.getElementById('sectionTitle');
  if (titulo) titulo.textContent = 'Confira as pastas da atualização';
  const busca = document.getElementById('query');
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const limpo = (s) => s.replace(/^\d+\s+/, '');
  const estilo = document.createElement('style');
  estilo.textContent = `
    #jr-catalogo{margin-top:20px}
    #jr-filtros{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px;padding:12px;border:1px solid #16344a;border-radius:16px;background:linear-gradient(180deg,#0a1d2e,#071624)}
    #jr-filtros button{border:1px solid #1d4e68;background:#072539;color:#cfe9f7;border-radius:999px;padding:9px 16px;cursor:pointer;font-size:14px;line-height:1;transition:background .2s,color .2s}
    #jr-filtros button:hover{border-color:#00aeff}
    #jr-filtros button[aria-pressed="true"]{background:#00aeff;color:#041527;font-weight:700;border-color:#00aeff}
    #jr-filtros button:focus-visible,.jr-estilo>button:focus-visible{outline:2px solid #00aeff;outline-offset:2px}
    #jr-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;align-items:start}
    .jr-estilo{border:1px solid #17384d;background:linear-gradient(180deg,#0a1e30,#081826);border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.25)}
    .jr-estilo.aberto{border-color:#1f6f9e}
    .jr-estilo>button{width:100%;min-height:104px;box-sizing:border-box;text-align:left;background:none;border:0;color:#f2f7fb;padding:18px;cursor:pointer;display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;column-gap:12px;row-gap:10px;align-items:center}
    .jr-estilo h3{margin:0;font-size:19px;line-height:1.3;font-weight:700;letter-spacing:.01em}
    .jr-meta{display:flex;gap:8px;flex-wrap:wrap;grid-column:1}
    .jr-chip{display:inline-flex;align-items:center;padding:5px 10px;border-radius:999px;background:#0d2c44;color:#9fd8f7;font-size:12.5px;line-height:1;white-space:nowrap}
    .jr-seta{grid-row:1/3;grid-column:2;align-self:center;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#0d2c44;color:#00aeff;font-size:15px;transition:transform .25s,background .25s}
    .jr-estilo.aberto .jr-seta{transform:rotate(180deg);background:#00aeff;color:#041527}
    .jr-pastas{list-style:none;margin:0;padding:6px 18px 14px;display:none;max-height:320px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#1d4e68 transparent}
    .jr-estilo.aberto .jr-pastas{display:block}
    .jr-pastas li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;border-top:1px solid #122c40;color:#d7e6f2;font-size:14px;line-height:1.4}
    .jr-pastas b{color:#7fd4ff;font-weight:600;white-space:nowrap;font-size:12.5px;background:#0d2c44;padding:3px 8px;border-radius:999px}
    #jr-vazio{color:#b6c6d9;padding:18px 0}
    @media(max-width:640px){#jr-grade{grid-template-columns:1fr;gap:12px}.jr-estilo>button{min-height:96px;padding:16px}.jr-pastas{padding:6px 16px 12px;max-height:280px}}
    @media(prefers-reduced-motion:reduce){.jr-seta,#jr-filtros button{transition:none}}`;
  document.head.appendChild(estilo);
  const wrap = document.createElement('div');
  wrap.id = 'jr-catalogo';
  wrap.innerHTML = '<div id="jr-filtros" role="group" aria-label="Filtrar estilos"></div><div id="jr-grade"></div><p id="jr-vazio" hidden>Nenhuma pasta encontrada. Tente outro artista ou estilo.</p>';
  const antigoStyles = document.getElementById('styles');
  const antigoGrid = document.getElementById('grid');
  const antigoMore = document.getElementById('more');
  const antigoCrumb = document.getElementById('crumb');
  [antigoStyles, antigoGrid, antigoMore, antigoCrumb].forEach((el) => { if (el) el.style.display = 'none'; });
  secao.appendChild(wrap);
  const grade = wrap.querySelector('#jr-grade');
  const filtros = wrap.querySelector('#jr-filtros');
  const vazio = wrap.querySelector('#jr-vazio');
  let filtro = 'todos';
  const botoesFiltro = [['todos', 'Todos'], ['grandes', 'Mais músicas'], ['artistas', 'Com pastas de artistas']];
  for (const [valor, rotulo] of botoesFiltro) {
    const b = document.createElement('button');
    b.textContent = rotulo; b.dataset.filtro = valor;
    b.setAttribute('aria-pressed', String(valor === filtro));
    b.onclick = () => { filtro = valor; filtros.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); };
    filtros.appendChild(b);
  }
  function render() {
    const termo = norm(busca?.value || '');
    let lista = dados.folders.map((f) => {
      const filhos = (f.children || []).filter((c) => !termo || norm(c.name).includes(termo) || norm(f.name).includes(termo));
      return { ...f, filhos, bate: !termo || norm(f.name).includes(termo) || filhos.length > 0 };
    }).filter((f) => f.bate);
    if (filtro === 'grandes') lista = [...lista].sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 8);
    if (filtro === 'artistas') lista = lista.filter((f) => (f.children || []).length >= 10);
    grade.replaceChildren();
    vazio.hidden = lista.length > 0;
    for (const f of lista) {
      const card = document.createElement('article');
      card.className = 'jr-estilo' + (termo ? ' aberto' : '');
      const pastas = (termo ? f.filhos : f.children) || [];
      card.innerHTML = `<button type="button" aria-expanded="${termo ? 'true' : 'false'}">
          <h3>${limpo(f.name)}</h3><span class="jr-seta" aria-hidden="true">▾</span>
          <span class="jr-meta"><span class="jr-chip">${(f.n || 0).toLocaleString('pt-BR')} músicas</span><span class="jr-chip">${(f.children || []).length} pastas</span></span>
        </button>
        <ul class="jr-pastas">${pastas.length ? pastas.map((c) => `<li><span>${limpo(c.name)}</span>${c.n ? `<b>${c.n}</b>` : ''}</li>`).join('') : '<li><span>Pastas direto neste estilo</span></li>'}</ul>`;
      const botao = card.querySelector('button');
      botao.onclick = () => {
        const aberto = card.classList.toggle('aberto');
        botao.setAttribute('aria-expanded', String(aberto));
      };
      grade.appendChild(card);
    }
  }
  if (busca) busca.addEventListener('input', render);
  render();
})();
