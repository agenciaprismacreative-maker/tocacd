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
  </style><div class="cx" role="dialog" aria-modal="true">${html}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d) d.remove(); });
  document.body.appendChild(d);
  return d;
}
const fechar = `<button class="sec" onclick="document.getElementById('jr-checkout').remove()">Fechar</button>`;

async function telaDownload(pedido, token) {
  modal(`<h3>Pagamento aprovado ✅</h3><p>Sua atualização de dezembro está liberada. Você tem até 7 dias para baixar, em até 2 dispositivos.</p><button id="jr-baixar">Prossiga para a tela de download</button>${fechar}`);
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

function abrirCheckout() {
  const d = modal(`<h3>Atualização via link — R$ 11,90</h3>
    <p>Pagamento único desta edição. Depois de pagar o Pix, o download libera aqui na tela. Você tem 7 dias para baixar, em até 2 dispositivos.</p>
    <label>Seu nome</label><input id="jr-nome" autocomplete="name">
    <label>Seu WhatsApp (com DDD)</label><input id="jr-whats" inputmode="tel" autocomplete="tel" placeholder="84 99999-0000">
    <label>E-mail (opcional, para o comprovante)</label><input id="jr-email" type="email" autocomplete="email">
    <button id="jr-pagar">Gerar Pix de R$ 11,90</button>${fechar}`);
  d.querySelector('#jr-pagar').onclick = async () => {
    const nome = d.querySelector('#jr-nome').value;
    const whatsapp = d.querySelector('#jr-whats').value;
    const email = d.querySelector('#jr-email').value;
    modal('<h3>Gerando seu Pix…</h3><p>Um instante.</p>');
    try {
      const r = await chamar({ acao: 'criar', nome, whatsapp, email, origem: 'lp-atualizacao' });
      modal(`<h3>Pague com Pix — R$ 11,90</h3><p>Escaneie o QR Code ou use o copia e cola. Assim que o pagamento aprovar, esta tela libera o download automaticamente.</p>
        ${r.qrBase64 ? `<img class="qr" alt="QR Code Pix" src="data:image/png;base64,${r.qrBase64}">` : ''}
        <textarea readonly id="jr-copia">${r.copiaECola || ''}</textarea>
        <button id="jr-copiar">Copiar código Pix</button><p>Aguardando pagamento…</p>${fechar}`);
      document.getElementById('jr-copiar').onclick = () => navigator.clipboard?.writeText(r.copiaECola || '');
      aguardarPagamento(r.pedido, r.token);
    } catch (e) {
      modal(`<h3>Não deu para gerar o Pix</h3><p>${e.message}</p><a class="dl" href="https://wa.me/${WHATS}?text=${encodeURIComponent('Olá! Quero a atualização de dezembro via link (R$ 11,90).')}" target="_blank" rel="noopener">Comprar pelo WhatsApp</a>${fechar}`);
    }
  };
}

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
