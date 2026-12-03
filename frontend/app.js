/* ==========================================================================
   Assistente de Medicamentos — UBS Vitória (ES)
   Comunicação com POST /receita e POST /chat (receita reenviada em memória)
   ========================================================================== */

let receita = null;

const conversa = document.getElementById("conversa");
const inputArquivo = document.getElementById("arquivo");
const dropzone = document.getElementById("dropzone");
const dropzoneTitle = document.getElementById("dropzone-title");
const dropzoneSub = document.getElementById("dropzone-sub");
const spanLidos = document.getElementById("lidos");
const listaRemedios = document.getElementById("lista-remedios");
const btnLimpar = document.getElementById("btn-limpar");
const btnNovaConversa = document.getElementById("btn-nova-conversa");
const btnAnexarInline = document.getElementById("btn-anexar-inline");
const pillReceitaAtiva = document.getElementById("receita-ativa-pill");
const form = document.getElementById("form");
const campoPergunta = document.getElementById("pergunta");
const btnEnviar = document.getElementById("btn-enviar");

const AVISO_PADRAO =
  "Esta resposta é apenas informativa e não substitui orientação médica ou farmacêutica.";

const ICONES = {
  cruz: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2a2 2 0 0 0-2 2v5H4a2 2 0 0 0-2 2v2c0 1.1.9 2 2 2h5v5c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2v-5h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-5V4a2 2 0 0 0-2-2h-2z"/></svg>`,
  alerta: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  pilula: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg>`,
  livro: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  prancheta: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 14h6"/><path d="M12 11v6"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`,
};

function rolarParaFinal() {
  conversa.scrollTop = conversa.scrollHeight;
}

/**
 * Converte texto com **negrito** e listas simples (- item) em nós DOM seguros (sem XSS).
 */
function renderizarTextoSeguro(container, texto) {
  const linhas = texto.split(/\r?\n/);
  let listaAtual = null;

  function anexarFormatado(destino, linha) {
    const partes = linha.split(/(\*\*[^*]+\*\*)/g);
    for (const parte of partes) {
      if (parte.startsWith("**") && parte.endsWith("**") && parte.length > 4) {
        const strong = document.createElement("strong");
        strong.textContent = parte.slice(2, -2);
        destino.append(strong);
      } else if (parte) {
        destino.append(document.createTextNode(parte));
      }
    }
  }

  for (const linhaBruta of linhas) {
    const linha = linhaBruta.trim();
    if (!linha) {
      listaAtual = null;
      continue;
    }
    if (/^[-•*]\s+/.test(linha)) {
      if (!listaAtual) {
        listaAtual = document.createElement("ul");
        container.append(listaAtual);
      }
      const li = document.createElement("li");
      anexarFormatado(li, linha.replace(/^[-•*]\s+/, ""));
      listaAtual.append(li);
    } else {
      listaAtual = null;
      const p = document.createElement("p");
      anexarFormatado(p, linha);
      container.append(p);
    }
  }
}

function mostrar(texto, classe) {
  if (classe === "usuario") {
    const row = document.createElement("div");
    row.className = "msg-row user-row";
    const p = document.createElement("p");
    p.className = "usuario";
    p.textContent = texto;
    row.append(p);
    conversa.append(row);
    rolarParaFinal();
    return p;
  }

  const p = document.createElement("p");
  p.textContent = texto;
  if (classe) p.className = classe;
  conversa.append(p);
  rolarParaFinal();
  return p;
}

function mostrarDigitando() {
  const row = document.createElement("div");
  row.className = "msg-row";
  row.id = "typing-indicator";

  const avatar = document.createElement("div");
  avatar.className = "avatar avatar-bot";
  avatar.innerHTML = ICONES.cruz;

  const bubble = document.createElement("div");
  bubble.className = "typing-bubble";
  bubble.setAttribute("aria-label", "Consultando bulas oficiais...");
  bubble.innerHTML =
    '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';

  row.append(avatar, bubble);
  conversa.append(row);
  rolarParaFinal();
  return row;
}

function removerDigitando() {
  const el = document.getElementById("typing-indicator");
  if (el) el.remove();
}

function mostrarRespostaAssistente(json) {
  const ehEncaminhar = json.categoria === "encaminhar";
  const ehPersonalizado = json.categoria === "responder_personalizado";
  const ehFora = json.categoria === "fora_escopo";

  const row = document.createElement("div");
  row.className = "msg-row";

  const avatar = document.createElement("div");
  avatar.className = ehEncaminhar ? "avatar avatar-alert" : "avatar avatar-bot";
  avatar.innerHTML = ehEncaminhar ? ICONES.alerta : ICONES.cruz;

  const bloco = document.createElement("div");
  bloco.className = ehEncaminhar ? "mensagem encaminhar" : "mensagem assistente";

  // Selo de categoria
  const badge = document.createElement("span");
  if (ehEncaminhar) {
    badge.className = "badge-categoria badge-encaminhar";
    badge.innerHTML = `${ICONES.alerta}<span>Encaminhamento obrigatório</span>`;
  } else if (ehPersonalizado) {
    badge.className = "badge-categoria badge-personalizado";
    badge.innerHTML = `${ICONES.prancheta}<span>Personalizado com a sua receita</span>`;
  } else if (ehFora) {
    badge.className = "badge-categoria badge-fora";
    badge.innerHTML = `${ICONES.info}<span>Fora do escopo</span>`;
  } else {
    badge.className = "badge-categoria badge-geral";
    badge.innerHTML = `${ICONES.pilula}<span>Informação da bula / UBS Vitória</span>`;
  }
  bloco.append(badge);

  // Separa o aviso legal do corpo para destaque limpo
  let corpo = (json.resposta || "").trim();
  let avisoTexto = AVISO_PADRAO;
  const indiceAviso = corpo.indexOf("⚠️ Esta resposta é apenas informativa");
  if (indiceAviso !== -1) {
    avisoTexto = corpo.slice(indiceAviso).replace(/^⚠️\s*/, "").trim();
    corpo = corpo.slice(0, indiceAviso).trim();
  }

  const divTexto = document.createElement("div");
  divTexto.className = "texto-resposta";
  renderizarTextoSeguro(divTexto, corpo);
  bloco.append(divTexto);

  // Barra clínica de orientação extra em casos de encaminhamento
  if (ehEncaminhar) {
    const acoes = document.createElement("div");
    acoes.className = "encaminhar-acoes";
    const spanOrienta = document.createElement("span");
    spanOrienta.textContent = "Procure a sua UBS de referência ou um Pronto Atendimento.";
    const samu = document.createElement("span");
    samu.className = "samu-chip";
    samu.textContent = "Urgência: SAMU 192";
    acoes.append(spanOrienta, samu);
    bloco.append(acoes);
  }

  // Fonte oficial
  if (Array.isArray(json.fontes) && json.fontes.length) {
    const divFonte = document.createElement("div");
    divFonte.className = "fonte-box";
    const iconWrap = document.createElement("span");
    iconWrap.innerHTML = ICONES.livro;
    const textoFonte = document.createElement("span");
    const labelStrong = document.createElement("strong");
    labelStrong.textContent = "Fonte: ";
    textoFonte.append(labelStrong, document.createTextNode(json.fontes.join("; ")));
    divFonte.append(iconWrap, textoFonte);
    bloco.append(divFonte);
  }

  // Aviso legal sempre presente
  const divAviso = document.createElement("div");
  divAviso.className = "aviso-legal";
  const iconAviso = document.createElement("span");
  iconAviso.innerHTML = ICONES.alerta;
  const spanAviso = document.createElement("span");
  spanAviso.textContent = avisoTexto;
  divAviso.append(iconAviso, spanAviso);
  bloco.append(divAviso);

  row.append(avatar, bloco);
  conversa.append(row);
  rolarParaFinal();
}

function atualizarExibicaoReceita(dadosReceita) {
  listaRemedios.innerHTML = "";
  const meds =
    dadosReceita && Array.isArray(dadosReceita.medicamentos)
      ? dadosReceita.medicamentos
      : [];

  if (!meds.length) {
    spanLidos.textContent = "Nenhum medicamento identificado na receita.";
    btnLimpar.style.display = "none";
    pillReceitaAtiva.classList.remove("visivel");
    return;
  }

  spanLidos.textContent =
    "Remédios lidos: " +
    meds.map((m) => `${m.nome} (${m.posologia})`).join(", ");

  for (const m of meds) {
    const item = document.createElement("div");
    item.className = "med-item";

    const icon = document.createElement("div");
    icon.className = "med-item-icon";
    icon.innerHTML = ICONES.pilula;

    const info = document.createElement("div");
    info.className = "med-item-info";

    const nome = document.createElement("span");
    nome.className = "med-item-name";
    nome.textContent = m.nome;
    info.append(nome);

    if (m.posologia) {
      const pos = document.createElement("span");
      pos.className = "med-item-pos";
      pos.textContent = m.posologia;
      info.append(pos);
    }

    item.append(icon, info);
    listaRemedios.append(item);
  }

  btnLimpar.style.display = "inline-flex";
  pillReceitaAtiva.classList.add("visivel");
}

function limparReceita() {
  receita = null;
  inputArquivo.value = "";
  spanLidos.textContent = "";
  listaRemedios.innerHTML = "";
  btnLimpar.style.display = "none";
  pillReceitaAtiva.classList.remove("visivel");
  dropzoneTitle.textContent = "Anexar receita médica";
  dropzoneSub.textContent = "Clique ou arraste PNG, JPG, WEBP ou PDF (até 10 MB)";
}

async function processarArquivoReceita(arquivo) {
  if (!arquivo) return;

  dropzoneTitle.textContent = "Lendo receita...";
  dropzoneSub.textContent = arquivo.name;
  spanLidos.textContent = "Processando receita em memória...";
  listaRemedios.innerHTML = "";

  try {
    const dados = new FormData();
    dados.append("arquivo", arquivo);
    const r = await fetch("/receita", { method: "POST", body: dados });
    const json = await r.json();

    if (!r.ok) {
      dropzoneTitle.textContent = "Anexar receita médica";
      dropzoneSub.textContent = "Clique ou arraste PNG, JPG, WEBP ou PDF (até 10 MB)";
      spanLidos.textContent = "";
      return mostrar(json.detail || "Não foi possível ler a receita.", "erro-msg");
    }

    receita = json;
    dropzoneTitle.textContent = "Receita carregada";
    dropzoneSub.textContent = `${arquivo.name} · Clique para trocar`;
    atualizarExibicaoReceita(receita);
  } catch (err) {
    dropzoneTitle.textContent = "Anexar receita médica";
    dropzoneSub.textContent = "Clique ou arraste PNG, JPG, WEBP ou PDF (até 10 MB)";
    spanLidos.textContent = "";
    mostrar("Falha de conexão ao enviar a receita.", "erro-msg");
  }
}

// Eventos de anexo (clique e arrastar/soltar)
inputArquivo.onchange = (e) => processarArquivoReceita(e.target.files[0]);
btnLimpar.onclick = limparReceita;
btnAnexarInline.onclick = () => inputArquivo.click();

["dragenter", "dragover"].forEach((ev) => {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((ev) => {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  });
});

dropzone.addEventListener("drop", (e) => {
  const arquivo = e.dataTransfer?.files?.[0];
  if (arquivo) processarArquivoReceita(arquivo);
});

// Limpar apenas as mensagens do chat (mantém a receita se estiver carregada)
btnNovaConversa.onclick = () => {
  const boasVindas = document.getElementById("boas-vindas");
  conversa.innerHTML = "";
  if (boasVindas) conversa.append(boasVindas);
};

// Sugestões rápidas
document.querySelectorAll(".sugestao-btn").forEach((btn) => {
  btn.onclick = () => {
    campoPergunta.value = btn.getAttribute("data-pergunta") || "";
    campoPergunta.focus();
  };
});

// Envio da mensagem para /chat (sempre reenviando a receita lida em memória)
form.onsubmit = async (e) => {
  e.preventDefault();
  const textoPergunta = campoPergunta.value.trim();
  if (!textoPergunta) return;

  mostrar(textoPergunta, "usuario");
  campoPergunta.value = "";
  btnEnviar.disabled = true;
  mostrarDigitando();

  try {
    const r = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pergunta: textoPergunta, receita }),
    });
    const json = await r.json();
    removerDigitando();

    if (!r.ok) {
      mostrar(json.detail || "Erro ao processar a pergunta.", "erro-msg");
    } else {
      mostrarRespostaAssistente(json);
    }
  } catch (err) {
    removerDigitando();
    mostrar("Não foi possível conectar ao servidor.", "erro-msg");
  } finally {
    btnEnviar.disabled = false;
    campoPergunta.focus();
  }
};

