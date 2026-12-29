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

const cadeado = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const escudo = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>';
const iconePix = '<img src="/atualizacao/pix-logo-branca.svg" alt="Pix" width="52" height="19" style="display:block;background:transparent">'; const iconePixAntigo = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="6.2" y="6.2" width="11.6" height="11.6" rx="2.6" transform="rotate(45 12 12)" stroke="#2ee6a8" stroke-width="2"/><rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1.2" transform="rotate(45 12 12)" fill="#2ee6a8"/></svg>';
const check = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';

// Selo discreto de rodapé: ícone + texto, sem caixa e sem cara de botão.
const seloSeguro = `<footer class="selo">
  <span class="selo-icone" aria-hidden="true">${escudo}</span>
  <span class="selo-textos">
    <strong>Pagamento seguro via <span class="mp-marca">mercado&nbsp;pago</span></strong>
    <span>Seus dados de pagamento são processados pelo Mercado Pago, em ambiente protegido.</span>
  </span>
</footer>`;
const suporte = `<p class="suporte">Precisa de ajuda? <a href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Falar com o suporte no WhatsApp</a></p>`;

function modal(html, larga = false) {
  document.getElementById('jr-checkout')?.remove();
  const d = document.createElement('div');
  d.id = 'jr-checkout';
  d.innerHTML = `<style>
    #jr-checkout{position:fixed;inset:0;background:rgba(2,10,18,.78);backdrop-filter:blur(4px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
    #jr-checkout .cx{position:relative;background:linear-gradient(180deg,#0e263d 0%,#0a1c2e 55%,#081826 100%);color:#f2f7fb;border:1px solid #21475f;border-radius:22px;max-width:460px;width:100%;padding:30px 28px 24px;max-height:92dvh;overflow:auto;box-shadow:0 28px 70px rgba(0,0,0,.55);box-sizing:border-box}
    #jr-checkout .cx.larga{max-width:920px;padding:30px 34px 36px}
    #jr-checkout h3,#jr-checkout h4{font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;text-transform:none;letter-spacing:-.015em;text-shadow:none;color:#fff}
    #jr-checkout h3{margin:8px 0 0;font-size:26px;line-height:1.25;font-weight:800}
    #jr-checkout .rotulo{margin:0;color:#38c8ff;font-family:Inter,system-ui,sans-serif;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
    #jr-checkout p{color:#c9d9e8;line-height:1.65;margin:12px 0 0;font-size:15.5px;max-width:58ch}
    #jr-checkout .pedido{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:0 44px 20px 0;border-bottom:1px solid rgba(255,255,255,.1)}
    #jr-checkout .pedido h3{margin-top:6px}
    #jr-checkout .pedido .produto{display:block;margin-top:6px;color:#a9c0d4;font-size:14.5px;line-height:1.55}
    #jr-checkout .pedido .valor{flex:0 0 auto;padding-top:18px;font-size:27px;font-weight:800;letter-spacing:-.02em;color:#fff;white-space:nowrap}
    #jr-checkout .colunas{display:grid;grid-template-columns:minmax(0,1fr) 336px;gap:28px;margin-top:4px}
    #jr-checkout .etapa{margin-top:26px}
    #jr-checkout .etapa-titulo{display:flex;align-items:center;gap:11px;font-family:Inter,system-ui,sans-serif;font-size:17px;font-weight:800;letter-spacing:-.01em;color:#fff}
    #jr-checkout .etapa-num{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#00aeff;color:#041527;font-size:14px;font-weight:800;flex:0 0 auto}
    #jr-checkout .metodo{display:flex;gap:14px;align-items:flex-start;width:100%;box-sizing:border-box;margin-top:16px;padding:18px;border:1.5px solid #00aeff;border-radius:16px;background:rgba(0,174,255,.08);color:#f2f7fb;text-align:left;cursor:pointer;font:inherit}
    #jr-checkout .metodo .radio{width:20px;height:20px;border:2px solid #00aeff;border-radius:50%;display:grid;place-items:center;flex:0 0 auto;margin-top:1px}
    #jr-checkout .metodo .radio::after{content:'';width:10px;height:10px;border-radius:50%;background:#00aeff}
    #jr-checkout .metodo b{font-size:16.5px;line-height:1.35}
    #jr-checkout .metodo .metodo-desc{display:block;margin-top:6px;color:#b6c6d9;font-size:14.5px;line-height:1.6}
    #jr-checkout .metodo .tag{display:inline-block;margin-left:0;padding:3px 10px;border-radius:999px;background:rgba(34,197,94,.16);color:#4ade80;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;vertical-align:2px}
    #jr-checkout .resumo-pedido{align-self:start;position:sticky;top:0;margin-top:26px;padding:20px;border:1px solid #21475f;border-radius:18px;background:rgba(255,255,255,.04)}
    #jr-checkout .resumo-pedido h4{margin:0 0 14px;font-size:17px;font-weight:800}
    #jr-checkout .linha{display:flex;justify-content:space-between;gap:16px;padding:8px 0;font-size:14.5px;line-height:1.55;color:#c3d4e4}
    #jr-checkout .linha.total{border-top:1px solid rgba(255,255,255,.12);margin-top:8px;padding-top:14px;font-size:17px;font-weight:800;color:#fff}
    #jr-checkout .aceite{display:flex;gap:10px;align-items:flex-start;margin-top:16px;font-size:13.5px;line-height:1.6;color:#b6c6d9;cursor:pointer}
    #jr-checkout .aceite input{width:18px;height:18px;margin:2px 0 0;flex:0 0 auto;accent-color:#00aeff}
    #jr-checkout .aceite a{color:#7fd4ff}
    #jr-checkout button.duvida{display:block;width:100%;margin-top:14px;margin-bottom:6px;padding:13px;border:1px solid #21475f;border-radius:13px;background:transparent;color:#d7e6f2;font:inherit;font-size:14.5px;font-weight:600;cursor:pointer;text-align:center;text-decoration:none;box-sizing:border-box}
    #jr-checkout button.duvida:hover{border-color:#00aeff}
    #jr-checkout .fechar-x{position:absolute;top:14px;right:14px;width:40px;height:40px;padding:0;margin:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);color:#c3d4e4;font-size:24px;line-height:1;cursor:pointer;border-radius:50%}
    #jr-checkout .fechar-x:hover{color:#fff;background:rgba(255,255,255,.1)}
    #jr-checkout .preco{display:flex;align-items:baseline;gap:8px;margin-top:10px}
    #jr-checkout .preco b{font-size:34px;line-height:1}
    #jr-checkout .preco span{color:#b6c6d9;font-size:14px}
    #jr-checkout .resumo{list-style:none;margin:18px 0 0;padding:16px 18px;border:1px solid #21475f;border-radius:16px;background:rgba(0,174,255,.05);display:grid;gap:11px}
    #jr-checkout .resumo li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.55;color:#e4eef7}
    #jr-checkout .resumo svg{flex:0 0 auto;margin-top:3px;color:#38c8ff}
    #jr-checkout label{display:block;margin:20px 0 7px;font-size:14.5px;font-weight:600;color:#e4eef7}
    #jr-checkout label small{font-weight:400;color:#8fa9bd}
    #jr-checkout input{width:100%;box-sizing:border-box;padding:14px 15px;border-radius:13px;border:1px solid #2a5069;background:#06141f;color:#fff;font:inherit;font-size:16px;outline:none;transition:border-color .15s,box-shadow .15s}
    #jr-checkout input::placeholder{color:#68849a}
    #jr-checkout input:focus{border-color:#00aeff;box-shadow:0 0 0 3px rgba(0,174,255,.22)}
    #jr-checkout input.invalido{border-color:#ff5c7a;box-shadow:0 0 0 3px rgba(255,92,122,.18)}
    #jr-checkout .dica{margin-top:10px;font-size:13.5px;line-height:1.6;color:#8fa9bd}
    #jr-checkout .erro-campo{display:none;margin-top:7px;font-size:13.5px;line-height:1.5;color:#ff8fa3}
    #jr-checkout .erro-campo.on{display:block}
    #jr-checkout button.principal{width:100%;padding:16px;border:0;border-radius:14px;background:#22c55e;color:#04120a;font:inherit;font-weight:800;font-size:16.5px;letter-spacing:0;margin-top:22px;cursor:pointer;transition:filter .15s}
    #jr-checkout button.principal:hover{filter:brightness(1.07)}
    #jr-checkout button.principal:disabled{opacity:.55;cursor:wait}
    #jr-checkout .ja-pagou{display:block;width:100%;margin-top:12px;padding:12px;background:none;border:0;color:#7fd4ff;font:inherit;font-size:15px;font-weight:700;line-height:1.45;text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:center}
    #jr-checkout .ja-pagou:hover{color:#b8e8ff}
    #jr-checkout .suporte{margin-top:14px;text-align:center;font-size:14px;line-height:1.6;color:#8fa9bd}
    #jr-checkout .suporte a{color:#d7e6f2;font-weight:600}
    #jr-checkout .selo{display:flex;align-items:center;gap:10px;margin-top:16px;padding:14px;border:1px solid rgba(56,200,255,.45);border-radius:15px;background:linear-gradient(135deg,rgba(0,174,255,.14),rgba(0,174,255,.05));text-align:left;font-family:Inter,"Segoe UI",system-ui,sans-serif;text-transform:none;letter-spacing:normal}
    #jr-checkout .selo-icone{display:grid;place-items:center;width:32px;height:32px;flex:0 0 auto;border-radius:50%;background:rgba(0,174,255,.16);color:#38c8ff}
    #jr-checkout .selo-icone svg{width:20px;height:20px}
    #jr-checkout .selo-textos{display:grid;gap:3px;min-width:0}
    #jr-checkout .selo-textos strong{font-size:13.8px;line-height:1.4;font-weight:700;color:#eaf4fb;white-space:nowrap}
    #jr-checkout .mp-marca{color:#38c8ff;font-weight:800;letter-spacing:-.01em}
    #jr-checkout .pix-titulo{display:inline-flex;align-items:center;gap:9px;flex-wrap:nowrap;white-space:nowrap;vertical-align:middle}
    #jr-checkout .pix-titulo b{color:#fff;line-height:1}
    #jr-checkout .resumo-pedido{padding-bottom:22px;background:#fff;border-color:#fff;color:#0f2233;box-shadow:0 18px 45px rgba(0,0,0,.35)}
    #jr-checkout .resumo-pedido h4{color:#0b1f33}
    #jr-checkout .resumo-pedido .linha{color:#334155}
    #jr-checkout .resumo-pedido .linha small{color:#64748b!important}
    #jr-checkout .resumo-pedido .linha.total{border-top-color:#e2e8f0;color:#0b1f33}
    #jr-checkout .resumo-pedido .aceite{color:#334155}
    #jr-checkout .resumo-pedido .aceite a{color:#0369a1;font-weight:600;text-decoration:underline;text-underline-offset:2px}
    #jr-checkout .resumo-pedido .erro-campo{color:#dc2626}
    #jr-checkout .resumo-pedido button.principal{background:#16a34a;color:#fff;box-shadow:0 8px 20px rgba(22,163,74,.25)}
    #jr-checkout .resumo-pedido .ja-pagou{color:#0369a1}
    #jr-checkout .resumo-pedido .ja-pagou:hover{color:#075985}
    #jr-checkout .resumo-pedido .selo{border-color:#bae6fd;background:#f0f9ff}
    #jr-checkout .resumo-pedido .selo-icone{background:#e0f2fe;color:#0284c7}
    #jr-checkout .resumo-pedido .selo-textos strong{color:#0f2233}
    #jr-checkout .resumo-pedido .selo-textos span{color:#475569}
    #jr-checkout .resumo-pedido .mp-marca{color:#0284c7}
    #jr-checkout .resumo-pedido .duvida{display:block;width:100%;box-sizing:border-box;padding:13px;border:1px solid #cbd5e1;border-radius:13px;background:#f8fafc;color:#0f2233;font-size:14.5px;font-weight:600;text-align:center;text-decoration:none}
    #jr-checkout .resumo-pedido .duvida:hover{border-color:#94a3b8;background:#f1f5f9}
    #jr-checkout .resumo-pedido .duvida{margin-top:16px;margin-bottom:4px;padding-bottom:2px}
    #jr-checkout .pix-titulo .tag{display:inline-flex;align-items:center}
    #jr-checkout .resumo-pedido .linha{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;text-align:left}
    #jr-checkout .ja-pagou,#jr-checkout .duvida{display:block;text-align:center}
    #jr-checkout .selo{align-items:center}
    #jr-checkout .pix-icone{display:inline-flex;align-items:center;background:transparent;padding:0;margin:0;flex:0 0 auto;line-height:0}
    #jr-checkout .selo-textos span{font-size:12.5px;line-height:1.5;color:#a9c0d4}
    #jr-checkout img.qr{display:block;margin:22px auto 8px;width:232px;height:232px;background:#fff;padding:8px;box-sizing:border-box;border-radius:16px}
    #jr-checkout textarea{width:100%;box-sizing:border-box;min-height:64px;border-radius:13px;border:1px solid #2a5069;background:#06141f;color:#d7e6f2;padding:12px;font-size:13px;line-height:1.5;margin-top:16px;resize:none}
    #jr-checkout a.dl{display:block;text-align:center;padding:16px;border-radius:14px;background:#22c55e;color:#04120a;font-weight:800;font-size:16.5px;line-height:1.4;text-decoration:none;margin-top:22px}
    #jr-checkout .aguardando{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:18px;color:#c3d4e4;font-size:15px;line-height:1.55;text-align:center}
    #jr-checkout .contagem{font-weight:700;color:#fff}
    #jr-checkout .girando{width:16px;height:16px;border:2px solid rgba(0,194,255,.3);border-top-color:#00c2ff;border-radius:50%;animation:jr-girar .8s linear infinite;flex:0 0 auto}
    @keyframes jr-girar{to{transform:rotate(360deg)}}
    @media(max-width:760px){#jr-checkout .colunas{grid-template-columns:1fr;gap:2px}#jr-checkout .resumo-pedido{position:static;margin-top:28px}#jr-checkout .cx.larga{padding:26px 20px 20px}}
    @media(max-width:480px){#jr-checkout .selo-textos strong{white-space:normal;text-wrap:balance}#jr-checkout{padding:10px;align-items:flex-end}#jr-checkout .cx{padding:26px 20px 20px;border-radius:20px 20px 16px 16px}#jr-checkout h3{font-size:24px}#jr-checkout .pedido{gap:14px;padding-right:40px}#jr-checkout .pedido .valor{font-size:23px;padding-top:22px}}
    @media(prefers-reduced-motion:reduce){#jr-checkout .girando{animation:none}}
  </style><div class="cx${larga ? ' larga' : ''}" role="dialog" aria-modal="true" aria-label="Checkout da atualização">
    <button type="button" class="fechar-x" aria-label="Fechar" onclick="document.getElementById('jr-checkout').remove()">&times;</button>
    ${html}
  </div>`;
  d.addEventListener('click', (e) => { if (e.target === d) d.remove(); });
  document.body.appendChild(d);
  return d;
}

// Máscara (99) 99999-9999, aceitando colar com +55.
function mascaraWhats(valor) {
  let n = String(valor || '').replace(/\D/g, '');
  if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
  n = n.slice(0, 11);
  if (n.length <= 2) return n ? `(${n}` : '';
  if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
  if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
}
function whatsValido(valor) {
  let n = String(valor || '').replace(/\D/g, '');
  if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
  return n.length === 10 || n.length === 11;
}
function ligarMascaraWhats(input) {
  input.value = mascaraWhats(input.value);
  input.addEventListener('input', () => {
    input.value = mascaraWhats(input.value);
    input.classList.remove('invalido');
  });
}
function marcarErro(input, erroEl, mensagem) {
  input.classList.add('invalido');
  erroEl.textContent = mensagem;
  erroEl.classList.add('on');
  input.focus();
}

async function telaDownload(pedido, token, jaLiberado = false) {
  const titulo = jaLiberado ? 'Você já tem essa atualização liberada ✅' : 'Pagamento aprovado ✅';
  const texto = jaLiberado
    ? 'Encontramos seu pagamento dentro do prazo de 7 dias, então não geramos uma nova cobrança. Seu download continua liberado, em até 2 dispositivos.'
    : 'Sua atualização de dezembro está liberada. Você tem até 7 dias para baixar, em até 2 dispositivos.';
  const d = modal(`<p class="rotulo">Atualização via link</p><h3>${titulo}</h3><p>${texto}</p>
    <button class="principal" id="jr-baixar">Prossiga para a tela de download</button>${suporte}`);
  d.querySelector('#jr-baixar').onclick = async (ev) => {
    ev.currentTarget.disabled = true;
    ev.currentTarget.textContent = 'Preparando seu download…';
    try {
      const r = await chamar({ acao: 'baixar', pedido, token, dispositivo: dispositivoId(), nomeAparelho: navigator.platform });
      const d2 = modal(`<p class="rotulo">Atualização via link</p><h3>Download liberado</h3>
        <p>Baixe o arquivo e passe as pastas para o pendrive. Este link de download vale por 2 horas; seu acesso continua válido por 7 dias, em até 2 dispositivos.</p>
        <p class="aguardando contagem" id="jr-contagem" role="status">Seu download irá iniciar em 5s</p>
        <a class="dl" id="jr-baixar-agora" href="${r.link}">Baixar agora (.zip)</a>
        <button class="ja-pagou" id="jr-cancelar-contagem">Cancelar contagem</button>${suporte}`);
      let restante = 5;
      let iniciado = false;
      const textoContagem = d2.querySelector('#jr-contagem');
      const botaoCancelar = d2.querySelector('#jr-cancelar-contagem');
      const iniciarDownload = () => {
        if (iniciado) return;
        iniciado = true;
        clearInterval(timer);
        textoContagem.textContent = 'Download iniciado. Se não começar, toque em “Baixar agora”.';
        botaoCancelar.remove();
        const a = document.createElement('a');
        a.href = r.link;
        document.body.appendChild(a);
        a.click();
        a.remove();
      };
      const timer = setInterval(() => {
        if (!document.body.contains(d2)) { clearInterval(timer); return; }
        restante -= 1;
        if (restante <= 0) iniciarDownload();
        else textoContagem.textContent = `Seu download irá iniciar em ${restante}s`;
      }, 1000);
      d2.querySelector('#jr-baixar-agora').addEventListener('click', () => {
        iniciado = true;
        clearInterval(timer);
        textoContagem.textContent = 'Download iniciado. Se não começar, toque em “Baixar agora”.';
        botaoCancelar.remove();
      });
      botaoCancelar.onclick = () => {
        clearInterval(timer);
        textoContagem.textContent = 'Contagem cancelada. Toque em “Baixar agora” quando quiser.';
        botaoCancelar.remove();
      };
    } catch (e) {
      modal(`<p class="rotulo">Atualização via link</p><h3>Quase lá</h3><p>${e.message}</p>${suporte}`);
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
        const d = modal(`<p class="rotulo">Atualização via link</p><h3>Pix expirado</h3>
          <p>O prazo desse Pix terminou e nada foi cobrado. Gere um novo para concluir a compra.</p>
          <button class="principal" id="jr-novo-pix">Gerar novo Pix de R$ 11,90</button>
          <button class="ja-pagou" id="jr-ja-pagou-exp">Já realizou um pagamento? Faça seu download</button>${seloSeguro}`);
        d.querySelector('#jr-novo-pix').onclick = () => abrirCheckout();
        d.querySelector('#jr-ja-pagou-exp').onclick = () => abrirJaPagou();
        return;
      }
    } catch { /* tenta de novo no próximo ciclo */ }
  }
}

function abrirCheckout(whatsappPreenchido = '') {
  const d = modal(`
    <div class="pedido">
      <div>
        <p class="rotulo">Seu pedido</p>
        <h3>Atualização via link</h3>
        <span class="produto">Repertório de dezembro de 2026 · download em arquivo .zip</span>
      </div>
      <span class="valor">R$ 11,90</span>
    </div>
    <div class="colunas">
      <div>
        <section class="etapa" aria-label="Seus dados">
          <div class="etapa-titulo"><span class="etapa-num">1</span> Seus dados</div>
          <label for="jr-nome">Seu nome</label>
          <input id="jr-nome" autocomplete="name" placeholder="Como podemos te chamar?">
          <p class="erro-campo" id="jr-erro-nome" role="alert"></p>
          <label for="jr-whats">Seu WhatsApp <small>(com DDD — é para onde vai o link)</small></label>
          <input id="jr-whats" inputmode="tel" autocomplete="tel" placeholder="(84) 99999-0000" value="${String(whatsappPreenchido).replace(/[^0-9+() -]/g, '')}">
          <p class="erro-campo" id="jr-erro-whats" role="alert"></p>
          <label for="jr-email">E-mail <small>(opcional, para o comprovante)</small></label>
          <input id="jr-email" type="email" autocomplete="email" placeholder="voce@email.com">
          <p class="erro-campo" id="jr-erro-email" role="alert"></p>
        </section>
        <section class="etapa" aria-label="Pagamento">
          <div class="etapa-titulo"><span class="etapa-num">2</span> Pagamento</div>
          <button type="button" class="metodo" aria-pressed="true">
            <span class="radio" aria-hidden="true"></span>
            <span><span class="pix-titulo"><span class="pix-icone">${iconePix}</span><span class="tag">Aprovação na hora</span></span>
            <span class="metodo-desc">Pagou, o download libera aqui na tela. O link também vai para o seu WhatsApp: 7 dias para baixar, em até 2 dispositivos.</span></span>
          </button>
          <p class="dica">Pagamento único desta atualização — sem mensalidade. Atualização nova, pagamento novo.</p>
        </section>
      </div>
      <aside class="resumo-pedido" aria-label="Resumo do pedido">
        <h4>Resumo do pedido</h4>
        <div class="linha"><span>Atualização via link<br><small style="color:#8fa9bd">dezembro de 2026</small></span><span>R$ 11,90</span></div>
        <div class="linha total"><span>Total</span><span>R$ 11,90</span></div>
        <label class="aceite"><input type="checkbox" id="jr-aceite">
          <span>Li e aceito os <a href="/termos/" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="/privacidade/" target="_blank" rel="noopener">Política de Privacidade</a>.</span>
        </label>
        <p class="erro-campo" id="jr-erro-aceite" role="alert"></p>
        <button class="principal" id="jr-pagar" style="margin-top:16px">Pagar com Pix — R$ 11,90</button>
        <button class="ja-pagou" id="jr-ja-pagou">Já realizou um pagamento? Faça seu download</button>
        ${seloSeguro}
        <a class="duvida" href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Dúvida? Falar no WhatsApp</a>
      </aside>
    </div>`, true);
  const nomeEl = d.querySelector('#jr-nome');
  const whatsEl = d.querySelector('#jr-whats');
  const emailEl = d.querySelector('#jr-email');
  ligarMascaraWhats(whatsEl);
  [nomeEl, emailEl].forEach((el) => el.addEventListener('input', () => el.classList.remove('invalido')));
  d.querySelector('#jr-ja-pagou').onclick = () => abrirJaPagou(whatsEl.value);
  d.querySelector('#jr-pagar').onclick = async () => {
    const nome = nomeEl.value.trim();
    const whatsapp = whatsEl.value;
    const email = emailEl.value.trim();
    if (nome.length < 2) return marcarErro(nomeEl, d.querySelector('#jr-erro-nome'), 'Informe seu nome para continuar.');
    if (!whatsValido(whatsapp)) return marcarErro(whatsEl, d.querySelector('#jr-erro-whats'), 'Confira o WhatsApp: precisa ter DDD + número, ex.: (84) 99999-0000.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return marcarErro(emailEl, d.querySelector('#jr-erro-email'), 'Confira o e-mail ou deixe o campo vazio.');
    const aceiteEl = d.querySelector('#jr-aceite');
    if (!aceiteEl.checked) { const e = d.querySelector('#jr-erro-aceite'); e.textContent = 'Aceite os Termos de Uso e a Política de Privacidade para continuar.'; e.classList.add('on'); aceiteEl.focus(); return; }
    modal(`<p class="rotulo">Atualização via link</p><h3>Conferindo seus dados…</h3>
      <p>Um instante. Se você já pagou esta atualização e ainda está no prazo, não cobramos de novo.</p>
      <p class="aguardando"><span class="girando" aria-hidden="true"></span> Conferindo…</p>`);
    try {
      const r = await chamar({ acao: 'criar', nome, whatsapp, email, origem: 'lp-atualizacao' });
      if (r.jaLiberado) return telaDownload(r.pedido, r.token, true);
      const d2 = modal(`
        <p class="rotulo">Atualização via link</p>
        <h3>Pague com Pix — R$ 11,90</h3>
        <p>Escaneie o QR Code com o app do seu banco ou use o copia e cola. Assim que o pagamento aprovar, <strong>esta tela libera o download automaticamente</strong> — não feche esta janela.</p>
        ${r.qrBase64 ? `<img class="qr" alt="QR Code Pix" src="data:image/png;base64,${r.qrBase64}">` : ''}
        <textarea readonly id="jr-copia" aria-label="Código Pix copia e cola">${r.copiaECola || ''}</textarea>
        <button class="principal" id="jr-copiar">Copiar código Pix</button>
        <p class="aguardando"><span class="girando" aria-hidden="true"></span> Aguardando pagamento… libera na hora.</p>
        <button class="ja-pagou" id="jr-ja-pagou-pix">Já realizou um pagamento? Faça seu download</button>
        ${suporte}${seloSeguro}`);
      d2.querySelector('#jr-copiar').onclick = async (ev) => {
        try {
          await navigator.clipboard.writeText(r.copiaECola || '');
          ev.currentTarget.textContent = 'Código copiado ✅';
          setTimeout(() => { ev.currentTarget.textContent = 'Copiar código Pix'; }, 2500);
        } catch { d2.querySelector('#jr-copia').select(); }
      };
      d2.querySelector('#jr-ja-pagou-pix').onclick = () => abrirJaPagou(whatsapp);
      aguardarPagamento(r.pedido, r.token);
    } catch (e) {
      const d3 = modal(`<p class="rotulo">Atualização via link</p><h3>Pagamento indisponível no momento</h3>
        <p>O Pix não pôde ser gerado agora e <strong>você não foi cobrado</strong>. Tente de novo em instantes.</p>
        <button class="principal" id="jr-tentar">Tentar de novo</button>
        <button class="ja-pagou" id="jr-ja-pagou-erro">Já realizou um pagamento? Faça seu download</button>
        ${suporte}${seloSeguro}`);
      d3.querySelector('#jr-tentar').onclick = () => abrirCheckout(whatsapp);
      d3.querySelector('#jr-ja-pagou-erro').onclick = () => abrirJaPagou(whatsapp);
    }
  };
}

function abrirJaPagou(whatsappPreenchido = '') {
  const d = modal(`
    <p class="rotulo">Atualização via link</p>
    <h3>Já realizou um pagamento?</h3>
    <p>Informe o WhatsApp usado na compra. Se o pagamento estiver dentro do prazo de 7 dias, liberamos seu download aqui, em até 2 dispositivos — sem cobrar de novo.</p>
    <label for="jr-whats-pago">Seu WhatsApp <small>(com DDD)</small></label>
    <input id="jr-whats-pago" inputmode="tel" autocomplete="tel" placeholder="(84) 99999-0000" value="${String(whatsappPreenchido).replace(/[^0-9+() -]/g, '')}">
    <p class="erro-campo" id="jr-erro-whats-pago" role="alert"></p>
    <button class="principal" id="jr-confirmar-pago">Confirmar e baixar</button>
    <button class="ja-pagou" id="jr-ainda-nao">Ainda não paguei — quero comprar por R$ 11,90</button>
    ${suporte}${seloSeguro}`);
  const whatsEl = d.querySelector('#jr-whats-pago');
  ligarMascaraWhats(whatsEl);
  d.querySelector('#jr-ainda-nao').onclick = () => abrirCheckout(whatsEl.value);
  d.querySelector('#jr-confirmar-pago').onclick = async () => {
    const whatsapp = whatsEl.value;
    if (!whatsValido(whatsapp)) return marcarErro(whatsEl, d.querySelector('#jr-erro-whats-pago'), 'Confira o WhatsApp: precisa ter DDD + número, ex.: (84) 99999-0000.');
    modal(`<p class="rotulo">Atualização via link</p><h3>Conferindo seu pagamento…</h3>
      <p class="aguardando"><span class="girando" aria-hidden="true"></span> Um instante.</p>`);
    try {
      const r = await chamar({ acao: 'consultar', whatsapp });
      if (r.jaLiberado) return telaDownload(r.pedido, r.token, true);
      const titulo = r.situacao === 'vencido' ? 'Prazo de download vencido' : 'Pagamento não localizado';
      const d2 = modal(`<p class="rotulo">Atualização via link</p><h3>${titulo}</h3><p>${r.mensagem}</p>
        <button class="principal" id="jr-gerar-pagamento">Gerar pagamento de R$ 11,90</button>
        <button class="ja-pagou" id="jr-tentar-outro">Tentar com outro WhatsApp</button>
        ${suporte}${seloSeguro}`);
      d2.querySelector('#jr-gerar-pagamento').onclick = () => abrirCheckout(whatsapp);
      d2.querySelector('#jr-tentar-outro').onclick = () => abrirJaPagou();
    } catch (e) {
      const d2 = modal(`<p class="rotulo">Atualização via link</p><h3>Não foi possível conferir</h3><p>${e.message}</p>
        <button class="principal" id="jr-tentar-pago">Tentar de novo</button>${suporte}`);
      d2.querySelector('#jr-tentar-pago').onclick = () => abrirJaPagou(whatsapp);
    }
  };
}

// Selo de confiança embaixo dos botões de compra (link e app).
function criarSelo() {
  const selo = document.createElement('p');
  selo.innerHTML = `${cadeado} <strong>Pagamento seguro via <span class="mp-marca">mercado&nbsp;pago</span></strong> · Pix e cartão`;
  selo.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;margin:14px auto 0;color:#d7e6f2;font:inherit;font-size:14.5px;line-height:1.5;text-align:center';
  selo.querySelector('svg').style.color = '#00c2ff';
  return selo;
}
function criarJaPagou() {
  const link = document.createElement('button');
  link.type = 'button';
  link.textContent = 'Já realizou um pagamento? Faça seu download';
  link.style.cssText = 'display:block;margin:10px auto 0;background:none;border:0;color:#7fd4ff;font:inherit;font-size:15px;font-weight:600;text-decoration:underline;cursor:pointer;padding:6px';
  link.onclick = (e) => { e.preventDefault(); e.stopPropagation(); abrirJaPagou(); };
  return link;
}
function inserirSelo() {
  // Na comparação pendrive × app os dois botões ficam juntos: um bloco só
  // depois do grupo, senão selo e "já pagou" duplicam um embaixo do outro.
  document.querySelectorAll('.deviceActions').forEach((grupo) => {
    if (grupo.dataset.jrSelo) return;
    grupo.dataset.jrSelo = '1';
    grupo.insertAdjacentElement('afterend', criarSelo());
    grupo.nextElementSibling.insertAdjacentElement('afterend', criarJaPagou());
  });
  document.querySelectorAll('[data-buy="download"], [data-buy="app"]').forEach((b) => {
    if (b.closest('.deviceActions') || b.dataset.jrSelo) return;
    b.dataset.jrSelo = '1';
    b.insertAdjacentElement('afterend', criarSelo());
  });
}

// Caminho visível ao lado de cada botão de compra do link.
function inserirJaPagou() {
  inserirSelo();
  document.querySelectorAll('[data-buy="download"]').forEach((b) => {
    if (b.closest('.deviceActions') || b.dataset.jrJaPagou) return;
    b.dataset.jrJaPagou = '1';
    b.insertAdjacentElement('afterend', criarJaPagou());
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inserirJaPagou);
else inserirJaPagou();

window.JRCheckoutLink = abrirCheckout;
document.addEventListener('jr-abrir-checkout', () => abrirCheckout());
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

