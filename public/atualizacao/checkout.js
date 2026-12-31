// Checkout da atualizacao via link (R$ 11,90): Pix Mercado Pago e download controlado.
// Visual em style.css, escopo .checkout. Eventos em tracking.js (window.JRTrack).
const API = 'https://uprnjjilqzejghzfhkjv.supabase.co/functions/v1/link';
const WHATS = '5584999250865';
const VALOR = 11.9;
const track = (evento, dados, opcoes) => { try { window.JRTrack?.(evento, dados, opcoes); } catch { /* medicao nunca quebra a compra */ } };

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
const iconePix = '<img class="pix-logo" src="/atualizacao/pix-logo-branca.svg" alt="Pix" width="52" height="19">';
const checkSvg = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';
const fecharSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

// Selo discreto de uma linha, sem caixa e sem cara de botao.
const seloSeguro = `<p class="selo">${cadeado}<span>Pagamento seguro via</span><img class="logo-mp" src="/atualizacao/mercado-pago.svg" alt="Mercado Pago" width="116" height="56"></p>`;
const suporte = `<p class="suporte">Precisa de ajuda? <a href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Falar com o suporte no WhatsApp</a></p>`;
const termos = `<p class="termos">Ao pagar, você aceita os <a href="/termos/" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="/privacidade/" target="_blank" rel="noopener">Política de Privacidade</a>.</p>`;

// ---------- modal acessivel ----------
let ultimoFoco = null;
let limpezaModal = null; // desliga os ouvintes globais do modal aberto

function fecharModal() {
  const d = document.getElementById('jr-checkout');
  if (d) d.remove();
  document.body.classList.remove('checkout-aberto');
  document.documentElement.classList.remove('checkout-aberto');
  document.documentElement.style.paddingRight = '';
  limpezaModal?.abort();
  limpezaModal = null;
  if (ultimoFoco && document.contains(ultimoFoco)) ultimoFoco.focus({ preventScroll: true });
}

function modal(html, { larga = false, tituloId = 'jr-titulo' } = {}) {
  const anterior = document.getElementById('jr-checkout');
  if (!anterior) ultimoFoco = document.activeElement;
  if (anterior) anterior.remove();
  limpezaModal?.abort();
  limpezaModal = new AbortController();
  // Mede a barra de rolagem antes de travar a página: depois ela já sumiu.
  const barra = window.innerWidth - document.documentElement.clientWidth;
  const d = document.createElement('div');
  d.id = 'jr-checkout';
  d.className = 'checkout';
  d.innerHTML = `
  <div class="cx${larga ? ' larga' : ''}" role="dialog" aria-modal="true" aria-labelledby="${tituloId}">
    <button type="button" class="fechar-x" aria-label="Fechar">${fecharSvg}</button>
    ${html}
  </div>`;
  document.body.appendChild(d);
  // Teclado do iOS: o rodape fixo acompanha o visualViewport e nao cobre o campo.
  if (window.visualViewport) {
    const ajustarTeclado = () => {
      const oculto = Math.max(0, window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop);
      document.documentElement.style.setProperty('--jr-teclado', oculto + 'px');
    };
    window.visualViewport.addEventListener('resize', ajustarTeclado, { signal: limpezaModal.signal });
    ajustarTeclado();
  }
  document.body.classList.add('checkout-aberto');
  document.documentElement.classList.add('checkout-aberto');
  if (barra > 0) document.documentElement.style.paddingRight = barra + 'px';

  const caixa = d.querySelector('.cx');
  const temPreenchido = () => [...caixa.querySelectorAll('input')].some((i) => i.value.trim().length > 0);
  const pedirFechar = (origem) => {
    // Fundo e Esc so fecham direto se nada foi preenchido. Com dados, confirma dentro do modal.
    if ((origem === 'fundo' || origem === 'esc') && temPreenchido() && !caixa.querySelector('.confirmar-fechar')) {
      const aviso = document.createElement('div');
      aviso.className = 'confirmar-fechar';
      aviso.setAttribute('role', 'alertdialog');
      aviso.setAttribute('aria-label', 'Fechar sem pagar?');
      aviso.innerHTML = '<p>Fechar sem pagar? Seus dados preenchidos serão perdidos.</p>'
        + '<div><button type="button" class="cf-continuar">Continuar comprando</button>'
        + '<button type="button" class="cf-fechar">Fechar</button></div>';
      caixa.appendChild(aviso);
      aviso.querySelector('.cf-continuar').onclick = () => { aviso.remove(); caixa.querySelector('input')?.focus(); };
      aviso.querySelector('.cf-fechar').onclick = fecharModal;
      aviso.querySelector('.cf-continuar').focus();
      return;
    }
    fecharModal();
  };
  d.querySelector('.fechar-x').onclick = () => pedirFechar('x');
  d.addEventListener('click', (e) => { if (e.target === d) pedirFechar('fundo'); });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); pedirFechar('esc'); return; }
    if (e.key !== 'Tab') return;
    const focaveis = [...caixa.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focaveis.length) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });
  // Desktop: foco no primeiro campo. Celular: foco no titulo, sem abrir o teclado sozinho.
  const titulo = caixa.querySelector('#' + tituloId);
  if (titulo) titulo.setAttribute('tabindex', '-1');
  const primeiroCampo = caixa.querySelector('input');
  if (window.matchMedia('(min-width: 900px)').matches && primeiroCampo) primeiroCampo.focus({ preventScroll: true });
  else if (titulo) titulo.focus({ preventScroll: true });
  return d;
}

// Mascara (99) 99999-9999, aceitando colar com +55.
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
// Na compra o número precisa do 9: é nele que o cliente recebe o link.
function celularValido(valor) {
  return /^[1-9][1-9]9\d{8}$/.test(mascaraWhats(valor).replace(/\D/g, ''));
}
function ligarMascaraWhats(input) {
  input.value = mascaraWhats(input.value);
  input.addEventListener('input', () => {
    input.value = mascaraWhats(input.value);
    input.classList.remove('invalido');
    input.removeAttribute('aria-invalid');
  });
}
function marcarErro(input, erroEl, mensagem, focar = true) {
  input.classList.add('invalido');
  input.setAttribute('aria-invalid', 'true');
  erroEl.textContent = mensagem;
  erroEl.classList.add('on');
  if (focar) input.focus();
  return false;
}
function limparErro(input, erroEl) {
  input.classList.remove('invalido');
  input.removeAttribute('aria-invalid');
  erroEl.textContent = '';
  erroEl.classList.remove('on');
}
const esc = (s) => String(s || '').replace(/[^0-9+() -]/g, '');

// ---------- sucesso e download ----------
async function telaDownload(pedido, token, jaLiberado = false) {
  const titulo = jaLiberado ? 'Você já tem essa atualização liberada' : 'Pagamento aprovado';
  const texto = jaLiberado
    ? 'Encontramos seu pagamento dentro do prazo de 7 dias, então não geramos uma nova cobrança. Seu download continua liberado, em até 2 aparelhos.'
    : 'Sua atualização de dezembro está liberada. Você tem até 7 dias para baixar, em até 2 aparelhos. O link também vai para o seu WhatsApp.';
  const d = modal(`<div class="cx-corpo simples">
    <p class="rotulo">Atualização via link</p><h3 id="jr-titulo">${titulo}</h3><p>${texto}</p>
    <button class="principal" id="jr-baixar">Baixar meu repertório</button>
    <p class="erro-geral" id="jr-erro-baixar" role="alert"></p>${suporte}</div>`);
  d.querySelector('#jr-baixar').onclick = async (ev) => {
    track('DownloadClique', { content_name: 'Atualização via link', value: VALOR, currency: 'BRL' });
    const botao = ev.currentTarget;
    botao.disabled = true;
    botao.innerHTML = '<span class="girando" aria-hidden="true"></span> Preparando seu download…';
    try {
      const r = await chamar({ acao: 'baixar', pedido, token, dispositivo: dispositivoId(), nomeAparelho: navigator.platform });
      const d2 = modal(`<div class="cx-corpo simples">
        <p class="rotulo">Atualização via link</p><h3 id="jr-titulo">Download liberado</h3>
        <p>Baixe o arquivo e passe as pastas para o pendrive. Este link de download vale por 2 horas; seu acesso continua válido por 7 dias, em até 2 aparelhos.</p>
        <p class="aguardando contagem" id="jr-contagem" role="status">Seu download irá iniciar em 5s</p>
        <a class="dl" id="jr-baixar-agora" href="${r.link}">Baixar agora (.zip)</a>
        <button class="link-texto" id="jr-cancelar-contagem">Cancelar contagem</button>${suporte}</div>`);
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
        track('DownloadClique', { content_name: 'Atualização via link', value: VALOR, currency: 'BRL' });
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
      // Erro dentro do modal, sem alert e sem perder a tela de sucesso.
      botao.disabled = false;
      botao.textContent = 'Tentar de novo';
      const erroEl = d.querySelector('#jr-erro-baixar');
      erroEl.textContent = e.message;
      erroEl.classList.add('on');
    }
  };
}

// Confere enquanto a tela deste Pix estiver aberta. O servidor marca "expirado"
// aos 31 minutos, entao a conferencia passa da validade do codigo.
async function aguardarPagamento(pedido, token, fim, tela) {
  while (Date.now() < fim + 5 * 60_000) {
    await new Promise((r) => setTimeout(r, 5000));
    if (!document.body.contains(tela)) return;
    try {
      const e = await chamar({ acao: 'estado', pedido, token });
      if (!document.body.contains(tela)) return;
      if (e.status === 'pago') {
        // Purchase somente com pagamento confirmado pelo servidor, uma vez por pedido.
        const chave = 'jr_purchase_link_' + pedido;
        if (!localStorage.getItem(chave)) {
          localStorage.setItem(chave, '1');
          track('Purchase',
            { value: VALOR, currency: 'BRL', content_name: 'Atualização via link', content_type: 'product' },
            { eventId: 'purchase_link_' + pedido, transactionId: pedido });
        }
        return telaDownload(pedido, token);
      }
      if (['expirado', 'cancelado'].includes(e.status)) {
        const d = modal(`<div class="cx-corpo simples">
          <p class="rotulo">Atualização via link</p><h3 id="jr-titulo">Pix expirado</h3>
          <p>O prazo desse Pix terminou e nada foi cobrado. Gere um novo para concluir a compra.</p>
          <button class="principal" id="jr-novo-pix">Gerar novo Pix de R$ 11,90</button>
          <button class="link-texto" id="jr-ja-pagou-exp">Já pagou? Baixar meu repertório</button>${seloSeguro}</div>`);
        d.querySelector('#jr-novo-pix').onclick = () => abrirCheckout();
        d.querySelector('#jr-ja-pagou-exp').onclick = () => abrirJaPagou();
        return;
      }
    } catch { /* tenta de novo no proximo ciclo */ }
  }
}

// ---------- tela do Pix ----------
function telaPix(r, whatsapp) {
  track('AddPaymentInfo', { value: VALOR, currency: 'BRL', content_name: 'Atualização via link', payment_type: 'pix' });
  const d = modal(`<div class="cx-corpo simples pix-tela">
    <p class="rotulo">Atualização via link</p>
    <h3 id="jr-titulo">Pague com Pix</h3>
    <p class="pix-valor">Valor: <strong>R$ 11,90</strong>. Assim que o pagamento aprovar, esta tela libera o download automaticamente. Não feche esta janela.</p>
    <div class="pix-acoes">
      <button class="principal" id="jr-copiar">Copiar código Pix</button>
      ${r.qrBase64 ? `<img class="qr" alt="QR Code Pix" width="220" height="220" src="data:image/png;base64,${r.qrBase64}">` : ''}
    </div>
    <ol class="pix-passos">
      <li>Abra o app do seu banco.</li>
      <li>Escolha Pix copia e cola e cole o código, ou leia o QR Code.</li>
      <li>Confira o valor e confirme o pagamento.</li>
    </ol>
    <p class="pix-validade" id="jr-validade" role="status">Este código vale por 30 minutos.</p>
    <textarea readonly id="jr-copia" aria-label="Código Pix copia e cola">${r.copiaECola || ''}</textarea>
    <p class="aguardando"><span class="girando" aria-hidden="true"></span> Aguardando pagamento…</p>
    <button class="link-texto" id="jr-ja-pagou-pix">Já pagou? Baixar meu repertório</button>
    ${suporte}${seloSeguro}</div>`);
  const botaoCopiar = d.querySelector('#jr-copiar');
  botaoCopiar.onclick = async () => {
    try {
      await navigator.clipboard.writeText(r.copiaECola || '');
      botaoCopiar.innerHTML = checkSvg + ' Código copiado';
      setTimeout(() => { botaoCopiar.textContent = 'Copiar código Pix'; }, 2000);
    } catch {
      const campo = d.querySelector('#jr-copia');
      campo.focus();
      campo.select();
    }
  };
  d.querySelector('#jr-ja-pagou-pix').onclick = () => abrirJaPagou(whatsapp);
  // Contagem da validade de 30 minutos.
  const validadeEl = d.querySelector('#jr-validade');
  const fim = r.expira ? new Date(r.expira).getTime() : Date.now() + 30 * 60_000;
  const atualizarValidade = () => {
    if (!document.body.contains(d)) { clearInterval(timerValidade); return; }
    const resta = Math.max(0, fim - Date.now());
    const min = Math.floor(resta / 60000);
    const seg = Math.floor((resta % 60000) / 1000);
    validadeEl.textContent = resta > 0
      ? `Este código vale por mais ${min}:${String(seg).padStart(2, '0')} (validade de 30 minutos).`
      : 'Este código venceu. Gere um novo Pix para pagar.';
  };
  const timerValidade = setInterval(atualizarValidade, 1000);
  atualizarValidade();
  aguardarPagamento(r.pedido, r.token, fim, d);
}

// ---------- checkout do link ----------
function abrirCheckout(whatsappPreenchido = '') {
  track('InitiateCheckout', { value: VALOR, currency: 'BRL', content_name: 'Atualização via link', content_category: 'link' });
  const d = modal(`
    <div class="cx-topo">
      <p class="rotulo">Falta pouco</p>
      <h3 id="jr-titulo">Sua atualização está quase pronta</h3>
      <p class="cx-sub">Preencha seus dados e pague com Pix. O download libera na hora.</p>
    </div>
    <div class="resumo-compacto" aria-hidden="true">
      <span>Atualização via link · dezembro de 2026</span><strong>R$ 11,90</strong>
    </div>
    <div class="cx-corpo">
      <div class="colunas">
        <div>
          <section class="passo" aria-labelledby="jr-passo-dados">
            <h4 class="passo-titulo" id="jr-passo-dados"><span class="passo-num" aria-hidden="true">1</span> Seus dados</h4>
            <div class="campos">
              <div>
                <label for="jr-nome">Seu nome</label>
                <input id="jr-nome" name="nome" autocomplete="name" autocapitalize="words" enterkeyhint="next" placeholder="Nome e sobrenome" aria-describedby="jr-erro-nome">
                <p class="erro-campo" id="jr-erro-nome" role="alert"></p>
              </div>
              <div>
                <label for="jr-whats">Seu WhatsApp</label>
                <input id="jr-whats" name="whatsapp" type="tel" inputmode="tel" autocomplete="tel-national" enterkeyhint="next" placeholder="(84) 99999-0000" value="${esc(whatsappPreenchido)}" aria-describedby="jr-ajuda-whats jr-erro-whats">
                <p class="ajuda" id="jr-ajuda-whats">Com DDD. O link vai para ele. Podemos te chamar no WhatsApp sobre este pedido.</p>
                <p class="erro-campo" id="jr-erro-whats" role="alert"></p>
              </div>
              <div class="campo-largo">
                <label for="jr-email">E-mail (opcional)</label>
                <input id="jr-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" enterkeyhint="done" placeholder="voce@email.com" aria-describedby="jr-ajuda-email jr-erro-email">
                <p class="ajuda" id="jr-ajuda-email">Para receber o comprovante.</p>
                <p class="erro-campo" id="jr-erro-email" role="alert"></p>
              </div>
            </div>
          </section>
          <section class="passo" aria-labelledby="jr-passo-pagamento">
            <h4 class="passo-titulo" id="jr-passo-pagamento"><span class="passo-num" aria-hidden="true">2</span> Pagamento</h4>
            <div class="metodo-info">
              <span class="pix-titulo">${iconePix}<span class="tag">Aprovação na hora</span></span>
              <p class="metodo-desc">Pagou, o download libera aqui na tela. O link também vai para o seu WhatsApp, com 7 dias para baixar em até 2 aparelhos.</p>
            </div>
            <p class="dica">Pagamento único. Cada atualização nova é um pagamento novo.</p>
          </section>
        </div>
        <aside class="resumo-pedido" aria-label="Resumo do pedido">
          <h4>Resumo do pedido</h4>
          <div class="linha"><span>Atualização via link<br><small>dezembro de 2026</small></span><span>R$ 11,90</span></div>
          <div class="linha total"><span>Total</span><span>R$ 11,90</span></div>
          <p class="erro-geral" id="jr-erro-pagar" role="alert"></p>
          <button class="principal" id="jr-pagar">Pagar R$ 11,90 com Pix</button>
          ${termos}
          ${seloSeguro}
        </aside>
      </div>
      <div class="cx-rodape">
        <button type="button" class="link-texto" id="jr-ja-pagou">Já pagou? Baixar meu repertório</button>
        <span aria-hidden="true">·</span>
        <a class="link-texto" href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Dúvida? Falar no WhatsApp</a>
      </div>
    </div>`, { larga: true });
  const nomeEl = d.querySelector('#jr-nome');
  const whatsEl = d.querySelector('#jr-whats');
  const emailEl = d.querySelector('#jr-email');
  const erroNome = d.querySelector('#jr-erro-nome');
  const erroWhats = d.querySelector('#jr-erro-whats');
  const erroEmail = d.querySelector('#jr-erro-email');
  ligarMascaraWhats(whatsEl);

  const validarNome = (focar) => nomeEl.value.trim().length >= 2
    ? (limparErro(nomeEl, erroNome), true)
    : marcarErro(nomeEl, erroNome, 'Informe seu nome para continuar.', focar);
  const validarWhats = (focar) => celularValido(whatsEl.value)
    ? (limparErro(whatsEl, erroWhats), true)
    : marcarErro(whatsEl, erroWhats, 'Confira o número com DDD e o 9, por exemplo (84) 99999-0000.', focar);
  const validarEmail = (focar) => {
    const email = emailEl.value.trim();
    return !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? (limparErro(emailEl, erroEmail), true)
      : marcarErro(emailEl, erroEmail, 'Confira o e-mail ou deixe o campo vazio.', focar);
  };
  nomeEl.addEventListener('blur', () => { if (nomeEl.value) validarNome(false); });
  whatsEl.addEventListener('blur', () => { if (whatsEl.value) validarWhats(false); });
  emailEl.addEventListener('blur', () => validarEmail(false));
  [nomeEl, emailEl].forEach((el) => el.addEventListener('input', () => {
    el.classList.remove('invalido');
    el.removeAttribute('aria-invalid');
  }));

  d.querySelector('#jr-ja-pagou').onclick = () => abrirJaPagou(whatsEl.value);
  const botaoPagar = d.querySelector('#jr-pagar');
  botaoPagar.onclick = async () => {
    // Valida tudo e leva o foco ao primeiro campo com erro.
    const okNome = validarNome(false);
    const okWhats = validarWhats(false);
    const okEmail = validarEmail(false);
    if (!okNome) return nomeEl.focus();
    if (!okWhats) return whatsEl.focus();
    if (!okEmail) return emailEl.focus();
    const erroGeral = d.querySelector('#jr-erro-pagar');
    erroGeral.textContent = '';
    erroGeral.classList.remove('on');
    botaoPagar.disabled = true;
    botaoPagar.innerHTML = '<span class="girando" aria-hidden="true"></span> Gerando Pix…';
    try {
      const r = await chamar({
        acao: 'criar',
        nome: nomeEl.value.trim(),
        whatsapp: whatsEl.value,
        email: emailEl.value.trim(),
        origem: 'lp-atualizacao',
        atribuicao: window.JRTrack?.atribuicao?.() || {},
      });
      if (r.jaLiberado) return telaDownload(r.pedido, r.token, true);
      telaPix(r, whatsEl.value);
    } catch (e) {
      // Erro dentro do modal, perto do botao, com tentar de novo no mesmo botao.
      botaoPagar.disabled = false;
      botaoPagar.textContent = 'Tentar de novo';
      erroGeral.textContent = 'O Pix não pôde ser gerado agora e você não foi cobrado. ' + e.message;
      erroGeral.classList.add('on');
      botaoPagar.focus();
    }
  };
}

function abrirJaPagou(whatsappPreenchido = '') {
  track('JaPagouClique', { content_name: 'Atualização via link', value: VALOR, currency: 'BRL' });
  const d = modal(`<div class="cx-corpo simples">
    <p class="rotulo">Atualização via link</p>
    <h3 id="jr-titulo">Já pagou?</h3>
    <p>Informe o WhatsApp usado na compra. Se o pagamento estiver dentro do prazo de 7 dias, liberamos seu download aqui, em até 2 aparelhos, sem cobrar de novo.</p>
    <label for="jr-whats-pago">Seu WhatsApp</label>
    <input id="jr-whats-pago" name="whatsapp" type="tel" inputmode="tel" autocomplete="tel-national" enterkeyhint="done" placeholder="(84) 99999-0000" value="${esc(whatsappPreenchido)}" aria-describedby="jr-ajuda-pago jr-erro-whats-pago">
    <p class="ajuda" id="jr-ajuda-pago">Com DDD, o mesmo número usado na compra.</p>
    <p class="erro-campo" id="jr-erro-whats-pago" role="alert"></p>
    <p class="erro-geral" id="jr-erro-consultar" role="alert"></p>
    <button class="principal" id="jr-confirmar-pago">Confirmar e baixar</button>
    <button class="link-texto" id="jr-ainda-nao">Ainda não paguei, quero comprar por R$ 11,90</button>
    ${suporte}${seloSeguro}</div>`);
  const whatsEl = d.querySelector('#jr-whats-pago');
  const erroEl = d.querySelector('#jr-erro-whats-pago');
  ligarMascaraWhats(whatsEl);
  whatsEl.addEventListener('blur', () => {
    if (whatsEl.value && !whatsValido(whatsEl.value)) {
      marcarErro(whatsEl, erroEl, 'Informe o WhatsApp com DDD, por exemplo (84) 99999-0000.', false);
    }
  });
  d.querySelector('#jr-ainda-nao').onclick = () => abrirCheckout(whatsEl.value);
  const botao = d.querySelector('#jr-confirmar-pago');
  botao.onclick = async () => {
    if (!whatsValido(whatsEl.value)) {
      return marcarErro(whatsEl, erroEl, 'Informe o WhatsApp com DDD, por exemplo (84) 99999-0000.');
    }
    limparErro(whatsEl, erroEl);
    const erroGeral = d.querySelector('#jr-erro-consultar');
    erroGeral.textContent = '';
    erroGeral.classList.remove('on');
    botao.disabled = true;
    botao.innerHTML = '<span class="girando" aria-hidden="true"></span> Conferindo seu pagamento…';
    try {
      const r = await chamar({ acao: 'consultar', whatsapp: whatsEl.value });
      if (r.jaLiberado) return telaDownload(r.pedido, r.token, true);
      const titulo = r.situacao === 'vencido' ? 'Prazo de download vencido' : 'Pagamento não localizado';
      const d2 = modal(`<div class="cx-corpo simples">
        <p class="rotulo">Atualização via link</p><h3 id="jr-titulo">${titulo}</h3><p>${r.mensagem}</p>
        <button class="principal" id="jr-gerar-pagamento">Gerar pagamento de R$ 11,90</button>
        <button class="link-texto" id="jr-tentar-outro">Tentar com outro WhatsApp</button>
        ${suporte}${seloSeguro}</div>`);
      d2.querySelector('#jr-gerar-pagamento').onclick = () => abrirCheckout(whatsEl.value);
      d2.querySelector('#jr-tentar-outro').onclick = () => abrirJaPagou();
    } catch (e) {
      botao.disabled = false;
      botao.textContent = 'Tentar de novo';
      erroGeral.textContent = e.message;
      erroGeral.classList.add('on');
    }
  };
}

// Selo de confianca embaixo dos botoes de compra (link e app).
function criarSelo() {
  const selo = document.createElement('p');
  selo.className = 'selo-compra';
  selo.innerHTML = `${cadeado} <strong>Pagamento seguro via</strong> <img class="logo-mp" src="/atualizacao/mercado-pago.svg" alt="Mercado Pago" width="116" height="56">`;
  return selo;
}
function criarJaPagou() {
  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'ja-pagou-link';
  link.textContent = 'Já pagou? Baixar meu repertório';
  link.onclick = (e) => { e.preventDefault(); e.stopPropagation(); abrirJaPagou(); };
  return link;
}
function inserirSelo() {
  document.querySelectorAll('.deviceActions').forEach((grupo) => {
    if (grupo.dataset.jrSelo) return;
    grupo.dataset.jrSelo = '1';
    // O comparativo ja traz o selo estatico no HTML: nao duplicar.
    if (grupo.nextElementSibling?.classList.contains('selo-compra')) return;
    grupo.insertAdjacentElement('afterend', criarSelo());
  });
  document.querySelectorAll('[data-buy="download"], [data-buy="app"]').forEach((b) => {
    if (b.closest('.deviceActions') || b.dataset.jrSelo) return;
    b.dataset.jrSelo = '1';
    b.insertAdjacentElement('afterend', criarSelo());
  });
}
function inserirJaPagou() {
  // O atalho "ja comprei" mora no rodape da pagina e dentro do checkout,
  // nao mais junto aos botoes do comparativo.
  inserirSelo();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inserirJaPagou);
else inserirJaPagou();

window.JRCheckoutLink = abrirCheckout;
window.JRJaPagou = abrirJaPagou;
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
      if (e.status === 'pago') telaDownload(pedido, token, true);
      else modal(`<div class="cx-corpo simples"><h3 id="jr-titulo">Link de download</h3><p>Pagamento ainda não confirmado para este link. Se você já pagou, aguarde alguns instantes e abra o link de novo.</p>${suporte}</div>`);
    })
    .catch(() => modal(`<div class="cx-corpo simples"><h3 id="jr-titulo">Link inválido</h3><p>Confira o link recebido ou fale com a gente no WhatsApp.</p><a class="dl" href="https://wa.me/${WHATS}" target="_blank" rel="noopener">Falar no WhatsApp</a></div>`));
}
