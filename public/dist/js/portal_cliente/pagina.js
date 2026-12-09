/*
 * Portal do cliente do projeto (portal/<código>, sem login; Gestão de projetos, etapa 7a). Carrega os dados por
 * POST portal/dados (o HTML não traz nada do projeto) e mostra: andamento (% concluído, datas), marcos, linha do tempo
 * simplificada (barras das tarefas e marcos visíveis), tarefas visíveis (com "Aprovar" e "Pedir ajuste" nas que pedem a
 * aprovação do cliente e estão em revisão) e a conversa (comentários visíveis, com arquivos).
 * Comentário com até 5 arquivos de até 20 MB: cada arquivo vai em partes de 1 MB (POST portal/arquivo_parte) e o
 * comentário leva os envios (POST portal/comentar). Arquivos e miniaturas baixam por POST portal/arquivo (blob).
 * Gravações: POST JSON com o código e o token do formulário (X-Token-Form) emitido ao abrir. Sem jQuery nem
 * bibliotecas; todo texto vindo do servidor é escapado.
 */

const raiz = document.getElementById("pc");
const codigo = raiz ? raiz.dataset.codigo : "";
const endereco = (rota) => new URL(rota, location.href).toString();

let d = null;          // resposta de portal/dados
let formulario = "";   // token do formulário
let escolhidos = [];   // arquivos escolhidos para o comentário
let enviando = false;
let filtroConversa = "";
const miniaturas = new Map(); // chave do arquivo -> URL do blob

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (dataBr(v) ? `${dataBr(v)} às ${String(v).slice(11, 16)}` : "");
const tamanhoTexto = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const extensao = (nome) => (String(nome || "").toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1] || "";

/* ---------------------------------------------------------------- comunicação */

async function post(rota, corpo = {}, { binario = false } = {}) {
    try {
        const r = await fetch(endereco(rota), {
            method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
            headers: { "Content-Type": "application/json", Accept: binario ? "*/*" : "application/json", "X-Token-Form": formulario },
            body: JSON.stringify({ codigo, ...corpo }),
        });
        if (binario && r.ok) return { status: r.status, ok: true, blob: await r.blob(), nome: nomeDoArquivo(r.headers.get("Content-Disposition")) };
        let json = {};
        try { json = await r.json(); } catch (e) { json = {}; }
        return { status: r.status, ok: r.ok, dados: json };
    } catch (e) {
        return { status: 0, ok: false, dados: { message: "Sem conexão com a internet. Confira a rede e tente de novo." } };
    }
}

function nomeDoArquivo(disposicao) {
    const m = /filename\*=UTF-8''([^;]+)/i.exec(String(disposicao || ""));
    try { return m ? decodeURIComponent(m[1]) : "arquivo"; } catch (e) { return "arquivo"; }
}

function telaFim(titulo, texto) {
    raiz.setAttribute("aria-busy", "false");
    raiz.innerHTML = `<div class="cf-card cf-fim"><div class="cf-fim-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
        <h1>${esc(titulo)}</h1><p>${esc(texto)}</p></div>`;
}

/** Respostas que encerram a página ou pedem recarregar. Devolve true se tratou. */
function tratarFalha(r) {
    if (r.status === 404 && /Link inválido/.test(String((r.dados || {}).message || ""))) {
        telaFim("Link inválido ou expirado", "Este link do projeto não está mais disponível. Peça um novo link à empresa responsável pelo projeto.");
        return true;
    }
    if (r.dados && r.dados.recarregar) {
        aviso("alerta", `${r.dados.message} <button type="button" class="cf-btn" data-acao="recarregar">Recarregar</button>`, true);
        return true;
    }
    return false;
}

function aviso(tipo, texto, html = false) {
    const caixa = document.getElementById("pc-aviso");
    if (!caixa) return;
    caixa.className = `cf-aviso ${tipo}`;
    caixa.innerHTML = html ? texto : esc(texto);
    caixa.hidden = false;
    caixa.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
const limparAviso = () => { const c = document.getElementById("pc-aviso"); if (c) c.hidden = true; };

/* ---------------------------------------------------------------- desenho */

function selo(t) {
    if (t.aprovacao === "P") return '<span class="pc-selo alerta">Aguardando sua aprovação</span>';
    if (t.aprovacao === "A") return '<span class="pc-selo ok">Aprovada por você</span>';
    if (t.aprovacao === "J") return '<span class="pc-selo alerta">Ajuste pedido</span>';
    if (t.concluida) return '<span class="pc-selo ok">Concluída</span>';
    if (t.situacao === "Em revisão") return '<span class="pc-selo revisao">Em revisão</span>';
    return `<span class="pc-selo">${esc(t.situacao)}</span>`;
}

function datas(t) {
    const partes = [];
    if (t.inicio_previsto || t.fim_previsto) {
        partes.push(t.inicio_previsto && t.fim_previsto && t.inicio_previsto !== t.fim_previsto
            ? `Previsto: ${dataBr(t.inicio_previsto)} a ${dataBr(t.fim_previsto)}` : `Previsto: ${dataBr(t.fim_previsto || t.inicio_previsto)}`);
    }
    if (t.inicio_real) partes.push(`Começou: ${dataBr(t.inicio_real)}`);
    if (t.fim_real) partes.push(`Terminou: ${dataBr(t.fim_real)}`);
    return partes.map((p) => `<span>${esc(p)}</span>`).join("");
}

/** Posições e larguras pelo CSSOM (a CSP da página não aceita style= no HTML). */
function aplicarEstilos() {
    for (const el of raiz.querySelectorAll("[data-p]")) el.style.setProperty("--p", el.dataset.p);
    for (const el of raiz.querySelectorAll("[data-largura]")) el.style.width = el.dataset.largura;
    for (const el of raiz.querySelectorAll("[data-esquerda]")) el.style.left = el.dataset.esquerda;
}

function desenhar() {
    // O que a pessoa já escreveu continua lá depois de redesenhar
    const texto = document.getElementById("pc-texto");
    const sobre = document.getElementById("pc-sobre");
    const rascunho = { texto: texto ? texto.value : "", sobre: sobre ? sobre.value : "" };
    desenharPagina();
    aplicarEstilos();
    const novoTexto = document.getElementById("pc-texto");
    if (novoTexto) novoTexto.value = rascunho.texto;
    const novoSobre = document.getElementById("pc-sobre");
    if (novoSobre && [...novoSobre.options].some((o) => o.value === rascunho.sobre)) novoSobre.value = rascunho.sobre;
    desenharEscolhidos();
    carregarMiniaturas();
}

function desenharPagina() {
    const p = d.projeto;
    const aguardando = d.tarefas.filter((t) => t.pode_responder).length;
    const pct = p.percentual === null || p.percentual === undefined ? null : Math.max(0, Math.min(100, Number(p.percentual)));
    const logo = d.empresa.logo ? `<img class="cf-logo" src="${esc(d.empresa.logo)}" alt="">` : "";
    const local = [d.empresa.cidade, d.empresa.uf].filter(Boolean).join("/");
    raiz.setAttribute("aria-busy", "false");
    raiz.innerHTML = `
        <header class="cf-topo">${logo}
            <div><h1>${esc(d.empresa.nome || "Acompanhamento do projeto")}</h1>
            <div class="cf-sub">${esc([local, d.empresa.telefone].filter(Boolean).join(" · "))}</div></div>
        </header>
        <div id="pc-aviso" class="cf-aviso" hidden role="status" aria-live="polite"></div>
        <p class="cf-sub">Olá, <strong>${esc(d.pessoa.nome)}</strong>. Aqui você acompanha o andamento do projeto, conversa com a equipe e aprova as etapas quando pedirmos.</p>
        ${aguardando ? `<div class="cf-aviso alerta"><strong>${aguardando === 1 ? "Uma etapa aguarda" : `${aguardando} etapas aguardam`} a sua aprovação.</strong>
            <button type="button" class="cf-btn" data-acao="ir-aprovacao">Ver</button></div>` : ""}
        <div class="pc-resumo">
            <section class="cf-card" aria-labelledby="pc-tit-projeto">
                <h2 id="pc-tit-projeto" class="pc-projeto-nome">${esc(p.nome)}</h2>
                <dl class="pc-linhas">
                    ${p.cliente ? `<dt>Cliente</dt><dd>${esc(p.cliente)}</dd>` : ""}
                    ${p.responsavel ? `<dt>Responsável</dt><dd>${esc(p.responsavel)}</dd>` : ""}
                    <dt>Situação</dt><dd>${esc(p.situacao)}</dd>
                    ${p.inicio_previsto || p.fim_previsto ? `<dt>Previsto</dt><dd>${esc([dataBr(p.inicio_previsto), dataBr(p.fim_previsto)].filter(Boolean).join(" a "))}</dd>` : ""}
                    ${p.inicio_real ? `<dt>Começou</dt><dd>${esc(dataBr(p.inicio_real))}</dd>` : ""}
                    ${p.fim_real ? `<dt>Concluído</dt><dd>${esc(dataBr(p.fim_real))}</dd>` : ""}
                </dl>
            </section>
            <section class="cf-card" aria-labelledby="pc-tit-andamento">
                <h2 id="pc-tit-andamento">Andamento</h2>
                ${pct === null ? '<p class="cf-sub">O andamento aparece quando a equipe começar a registrar as etapas.</p>' : `
                <div class="pc-andamento">
                    <div class="pc-anel" data-p="${pct}" role="img" aria-label="${pct}% concluído"><span>${pct}%</span></div>
                    <div class="cf-sub">concluído, pelo avanço das etapas do projeto.${d.marcos.length ? `<br>${d.marcos.filter((m) => m.concluida).length} de ${d.marcos.length} marcos atingidos.` : ""}</div>
                </div>`}
            </section>
        </div>
        ${d.marcos.length ? `<section class="cf-card" aria-labelledby="pc-tit-marcos"><h2 id="pc-tit-marcos">Marcos</h2>
            <ul class="pc-marcos">${d.marcos.map((m) => `<li class="${m.concluida ? "feito" : ""}"><span class="pc-losango" aria-hidden="true"></span>
                <div class="pc-marco-corpo"><div class="pc-tarefa-topo"><span class="pc-tarefa-nome">${esc(m.titulo)}</span>${selo(m)}</div>
                <div class="pc-datas">${datas(m)}</div>${acoesTarefa(m)}</div></li>`).join("")}</ul></section>` : ""}
        ${cronograma()}
        <section class="cf-card" aria-labelledby="pc-tit-tarefas" id="pc-tarefas">
            <h2 id="pc-tit-tarefas">Etapas</h2>
            ${d.tarefas.length ? d.tarefas.map(cartaoTarefa).join("") : '<p class="cf-sub">A equipe ainda não liberou etapas para acompanhamento.</p>'}
        </section>
        ${conversa()}
        <p class="cf-rodape">Este link é pessoal${d.link && d.link.vale_ate ? ` e vale até ${esc(dataBr(d.link.vale_ate))}` : ""}. Não encaminhe a outras pessoas.</p>`;
}

function acoesTarefa(t) {
    if (!t.pode_responder) return "";
    return `<div class="pc-acoes">
        <button type="button" class="cf-btn primario" data-acao="aprovar" data-tarefa="${esc(t.chave)}">Aprovar</button>
        <button type="button" class="cf-btn" data-acao="ajuste" data-tarefa="${esc(t.chave)}">Pedir ajuste</button>
    </div>`;
}

function cartaoTarefa(t) {
    const pct = Math.max(0, Math.min(100, Number(t.percentual) || 0));
    const quando = t.aprovacao_em && t.aprovacao_pessoa ? `<div class="cf-muted">${t.aprovacao === "A" ? "Aprovada" : "Ajuste pedido"} por ${esc(t.aprovacao_pessoa)} em ${esc(dataHoraBr(t.aprovacao_em))}</div>` : "";
    const qtd = d.comentarios.filter((c) => c.tarefa === t.chave).length;
    return `<article class="pc-tarefa${t.mae ? " sub" : ""}${t.pode_responder ? " aguardando" : ""}" id="tarefa-${esc(t.chave)}">
        <div class="pc-tarefa-topo"><span class="pc-tarefa-nome">${esc(t.titulo)}</span>${selo(t)}</div>
        <div class="pc-datas">${datas(t)}</div>
        <div class="pc-barra" role="img" aria-label="${pct}% concluído"><i data-largura="${pct}%"></i></div>
        <div class="pc-datas"><span>${pct}% concluído</span>${qtd ? `<button type="button" class="pc-link" data-acao="ver-conversa" data-tarefa="${esc(t.chave)}">${qtd} comentário(s)</button>` : ""}</div>
        ${quando}
        ${acoesTarefa(t)}
        <div class="pc-acoes pc-acoes-comentar"><button type="button" class="cf-btn" data-acao="comentar-tarefa" data-tarefa="${esc(t.chave)}">Comentar nesta etapa</button></div>
    </article>`;
}

/** Linha do tempo simplificada: uma barra por etapa (período previsto) e um losango por marco, com a linha de hoje. */
function cronograma() {
    const itens = [...d.tarefas.filter((t) => !t.mae), ...d.marcos].filter((t) => t.inicio_previsto || t.fim_previsto);
    if (!itens.length) return "";
    const dia = (v) => Date.parse(`${String(v).slice(0, 10)}T12:00:00Z`) / 86400000;
    const inicios = itens.map((t) => dia(t.inicio_previsto || t.fim_previsto));
    const fins = itens.map((t) => dia(t.fim_real || t.fim_previsto || t.inicio_previsto));
    const ini = Math.min(...inicios);
    const fim = Math.max(...fins, ini + 1);
    const total = fim - ini;
    const pos = (v) => `${(((v - ini) / total) * 100).toFixed(2)}%`;
    const hoje = Date.now() / 86400000;
    const ordenados = itens.slice().sort((a, b) => dia(a.inicio_previsto || a.fim_previsto) - dia(b.inicio_previsto || b.fim_previsto));
    const linhas = ordenados.map((t) => {
        const marco = d.marcos.includes(t);
        const a = dia(t.inicio_previsto || t.fim_previsto);
        const b = dia(t.fim_previsto || t.inicio_previsto);
        const classe = t.concluida ? "feito" : t.inicio_real ? "andamento" : "";
        const desenho = marco
            ? `<span class="pc-cron-marco" data-esquerda="${pos(b)}" title="${esc(dataBr(t.fim_previsto))}"></span>`
            : `<span class="pc-cron-barra ${classe}" data-esquerda="${pos(a)}" data-largura="${Math.min(((b - a + 1) / total) * 100, 100 - ((a - ini) / total) * 100).toFixed(2)}%" title="${esc(`${dataBr(t.inicio_previsto)} a ${dataBr(t.fim_previsto)}`)}"></span>`;
        return `<div class="pc-cron-linha"><span class="pc-cron-nome" title="${esc(t.titulo)}">${esc(t.titulo)}</span>
            <div class="pc-cron-trilho">${desenho}${hoje >= ini && hoje <= fim ? `<span class="pc-cron-hoje" data-esquerda="${pos(hoje)}" aria-hidden="true"></span>` : ""}</div></div>`;
    }).join("");
    const iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
    return `<section class="cf-card" aria-labelledby="pc-tit-cron"><h2 id="pc-tit-cron">Linha do tempo</h2>
        <div class="pc-cronograma">${linhas}
            <div class="pc-cron-eixo"><div></div><div><span>${esc(dataBr(iso(ini)))}</span><span>${esc(dataBr(iso(fim)))}</span></div></div>
        </div>
        <div class="pc-legenda"><span><i class="leg-feito"></i>Concluída</span><span><i class="leg-andamento"></i>Em andamento</span>
            <span><i class="leg-planejada"></i>Planejada</span><span><i class="leg-marco"></i>Marco</span>
            <span><i class="leg-hoje"></i>Hoje</span></div>
    </section>`;
}

function opcoesTarefas(selecionada) {
    return `<option value="">O projeto em geral</option>${[...d.tarefas, ...d.marcos].map((t) => `<option value="${esc(t.chave)}"${t.chave === selecionada ? " selected" : ""}>${esc(t.titulo)}</option>`).join("")}`;
}

function conversa() {
    const nomeDa = new Map([...d.tarefas, ...d.marcos].map((t) => [t.chave, t.titulo]));
    const lista = d.comentarios.filter((c) => !filtroConversa || c.tarefa === filtroConversa);
    const ext = (d.limites.extensoes || []).map((e) => `.${e}`).join(",");
    return `<section class="cf-card" aria-labelledby="pc-tit-conversa" id="pc-conversa">
        <h2 id="pc-tit-conversa">Conversa com a equipe</h2>
        <form class="pc-escrever" id="pc-form" novalidate>
            <div class="cf-campo"><label for="pc-sobre">Sobre</label><select id="pc-sobre" class="pc-filtro-sel">${opcoesTarefas("")}</select></div>
            <div class="cf-campo pc-espaco"><label for="pc-texto">Mensagem</label>
                <textarea id="pc-texto" maxlength="${Number(d.limites.texto) || 5000}" placeholder="Escreva aqui a sua dúvida, sugestão ou o que precisar."></textarea></div>
            <ul class="pc-arquivos-escolhidos" id="pc-escolhidos"></ul>
            <div class="pc-escrever-acoes">
                <label class="cf-btn" for="pc-arquivos">Anexar arquivos<input type="file" id="pc-arquivos" multiple accept="${esc(ext)}" hidden></label>
                <span class="pc-progresso" id="pc-progresso" aria-live="polite"></span>
                <button type="submit" class="cf-btn primario" id="pc-enviar">Enviar</button>
            </div>
            <div class="cf-ajuda">Até ${Number(d.limites.arquivos) || 5} arquivos de até ${tamanhoTexto(Number(d.limites.tamanho_arquivo) || 20971520)} cada (fotos, PDF, planilhas, documentos, desenhos).</div>
        </form>
        <div class="pc-filtro pc-espaco-grande">
            <label class="cf-rotulo" for="pc-filtro">Mostrar</label>
            <select id="pc-filtro"><option value="">Todas as mensagens</option>${[...d.tarefas, ...d.marcos].map((t) => `<option value="${esc(t.chave)}"${t.chave === filtroConversa ? " selected" : ""}>${esc(t.titulo)}</option>`).join("")}</select>
        </div>
        ${lista.length ? `<ul class="pc-mensagens">${lista.map((c) => `<li class="pc-msg${c.tipo === "comentario" ? "" : " evento"}">
            <div class="pc-msg-topo"><span class="pc-msg-autor">${esc(c.autor)}</span>
                ${c.do_cliente ? '<span class="pc-selo cliente">Cliente</span>' : c.responsavel ? '<span class="pc-selo">Responsável pelo projeto</span>' : ""}
                <span>${esc(dataHoraBr(c.data_hora))}${c.editado ? " (editado)" : ""}</span></div>
            ${c.tarefa && nomeDa.has(c.tarefa) ? `<div class="pc-msg-tarefa">Etapa: ${esc(nomeDa.get(c.tarefa))}</div>` : ""}
            ${c.texto ? `<div class="pc-msg-texto">${esc(c.texto)}</div>` : ""}
            ${c.arquivos.length ? `<div class="pc-anexos">${c.arquivos.map((a) => `<button type="button" class="pc-anexo" data-acao="baixar" data-anexo="${esc(a.chave)}" title="Baixar ${esc(a.nome)}">
                ${a.imagem && a.miniatura ? `<img data-miniatura="${esc(a.chave)}" alt="">` : ""}<span>${esc(a.nome)} <span class="cf-muted">(${tamanhoTexto(a.tamanho)})</span></span></button>`).join("")}</div>` : ""}
        </li>`).join("")}</ul>` : '<p class="cf-sub">Nenhuma mensagem ainda.</p>'}
    </section>`;
}

async function carregarMiniaturas() {
    for (const img of raiz.querySelectorAll("img[data-miniatura]")) {
        const chave = img.dataset.miniatura;
        if (!miniaturas.has(chave)) {
            const r = await post("arquivo", { anexo: chave, miniatura: true }, { binario: true });
            miniaturas.set(chave, r.ok ? URL.createObjectURL(r.blob) : "");
        }
        if (miniaturas.get(chave)) img.src = miniaturas.get(chave);
        else img.remove();
    }
}

function desenharEscolhidos() {
    const ul = document.getElementById("pc-escolhidos");
    if (!ul) return;
    ul.innerHTML = escolhidos.map((f, i) => `<li><span>${esc(f.name)} <span class="cf-muted">(${tamanhoTexto(f.size)})</span></span>
        <button type="button" class="cf-link-perigo" data-acao="tirar-arquivo" data-indice="${i}">Tirar</button></li>`).join("");
}

/* ---------------------------------------------------------------- ações */

async function carregar() {
    const r = await post("dados");
    if (!r.ok) {
        if (r.status === 404) return telaFim("Link inválido ou expirado", "Este link do projeto não está mais disponível. Peça um novo link à empresa responsável pelo projeto.");
        if (r.status === 429) return telaFim("Muitas tentativas", "Aguarde alguns minutos e tente de novo.");
        return telaFim("Indisponível no momento", (r.dados && r.dados.message) || "Não foi possível abrir o projeto agora. Tente de novo em alguns minutos.");
    }
    formulario = r.dados.formulario || "";
    d = r.dados;
    desenhar();
}

/** Atualiza com os dados devolvidos por uma gravação (a API devolve a página inteira). */
function atualizar(dados) {
    if (dados && dados.projeto) {
        d = { ...dados, formulario: undefined };
        desenhar();
    }
}

async function paraBase64(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
}

/** Envia um arquivo em partes; devolve o código do envio ou lança o erro com a mensagem. */
async function enviarArquivo(arquivo, aoAvancar) {
    const parte = Number(d.limites.parte) || 1048576;
    let envio = "";
    let posicao = 0;
    while (posicao < arquivo.size) {
        const r = await post("arquivo_parte", {
            envio, nome: arquivo.name, tamanho: arquivo.size, posicao, conteudo: await paraBase64(arquivo.slice(posicao, posicao + parte)),
        });
        if (!r.ok) {
            if (tratarFalha(r)) throw Object.assign(new Error(""), { tratado: true });
            throw new Error((r.dados && r.dados.message) || "Não foi possível enviar o arquivo.");
        }
        envio = r.dados.envio;
        posicao = r.dados.recebido;
        aoAvancar(posicao);
    }
    return envio;
}

async function comentar(ev) {
    ev.preventDefault();
    if (enviando) return;
    const texto = document.getElementById("pc-texto").value.trim();
    const tarefa = document.getElementById("pc-sobre").value;
    if (!texto && !escolhidos.length) {
        aviso("erro", "Escreva a mensagem ou anexe um arquivo.");
        document.getElementById("pc-texto").focus();
        return;
    }
    enviando = true;
    const botao = document.getElementById("pc-enviar");
    const progresso = document.getElementById("pc-progresso");
    botao.disabled = true;
    limparAviso();
    try {
        const total = escolhidos.reduce((s, f) => s + f.size, 0);
        let feito = 0;
        const envios = [];
        for (const f of escolhidos) {
            const antes = feito;
            envios.push(await enviarArquivo(f, (pos) => {
                feito = antes + pos;
                progresso.textContent = `Enviando arquivos… ${Math.round((feito / total) * 100)}%`;
            }));
        }
        progresso.textContent = "Enviando…";
        const r = await post("comentar", { tarefa, texto, arquivos: envios });
        if (!r.ok) {
            if (!tratarFalha(r)) aviso("erro", (r.dados && r.dados.message) || "Não foi possível enviar.", true);
            return;
        }
        escolhidos = [];
        document.getElementById("pc-texto").value = "";
        atualizar(r.dados);
        aviso("ok", r.dados.message || "Mensagem enviada.");
    } catch (e) {
        if (!e.tratado) aviso("erro", e.message || "Não foi possível enviar.");
    } finally {
        enviando = false;
        const b = document.getElementById("pc-enviar");
        if (b) b.disabled = false;
        const p = document.getElementById("pc-progresso");
        if (p) p.textContent = "";
    }
}

function escolherArquivos(input) {
    const max = Number(d.limites.arquivos) || 5;
    const tamanho = Number(d.limites.tamanho_arquivo) || 20971520;
    const aceitas = new Set(d.limites.extensoes || []);
    const problemas = [];
    for (const f of input.files) {
        if (escolhidos.length >= max) { problemas.push(`No máximo ${max} arquivos por mensagem.`); break; }
        if (!aceitas.has(extensao(f.name))) problemas.push(`"${f.name}": tipo de arquivo não aceito.`);
        else if (f.size > tamanho) problemas.push(`"${f.name}": passa de ${tamanhoTexto(tamanho)}.`);
        else if (!f.size) problemas.push(`"${f.name}": arquivo vazio.`);
        else escolhidos.push(f);
    }
    input.value = "";
    desenharEscolhidos();
    if (problemas.length) aviso("erro", `<ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`, true);
}

async function baixar(chave, botao) {
    botao.disabled = true;
    const r = await post("arquivo", { anexo: chave }, { binario: true });
    botao.disabled = false;
    if (!r.ok) {
        if (!tratarFalha(r)) aviso("erro", (r.dados && r.dados.message) || "Não foi possível baixar o arquivo.");
        return;
    }
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.nome || "arquivo";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/** Janela de confirmação (aprovar ou pedir ajuste). */
function janela({ titulo, texto, rotulo, obrigatorio, botao, aoConfirmar }) {
    const dlg = document.createElement("dialog");
    dlg.className = "cf-janela";
    dlg.innerHTML = `<form method="dialog" novalidate>
        <div class="cf-janela-corpo"><h2>${esc(titulo)}</h2><p class="cf-sub">${esc(texto)}</p>
            <div class="cf-campo"><label for="pc-jan-texto"${obrigatorio ? ' class="obrigatorio"' : ""}>${esc(rotulo)}</label>
            <textarea id="pc-jan-texto" maxlength="${Number(d.limites.motivo) || 1000}"></textarea></div>
            <div class="cf-aviso erro" id="pc-jan-erro" hidden></div></div>
        <div class="cf-janela-acoes"><button type="button" class="cf-btn" data-fechar>Cancelar</button>
            <button type="submit" class="cf-btn primario">${esc(botao)}</button></div></form>`;
    document.body.appendChild(dlg);
    const fechar = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector("[data-fechar]").addEventListener("click", fechar);
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); fechar(); });
    dlg.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const campo = dlg.querySelector("#pc-jan-texto");
        const erro = dlg.querySelector("#pc-jan-erro");
        if (obrigatorio && !campo.value.trim()) {
            erro.textContent = "Conte o que precisa ser ajustado.";
            erro.hidden = false;
            campo.focus();
            return;
        }
        const confirmar = dlg.querySelector("button[type=submit]");
        confirmar.disabled = true;
        const r = await aoConfirmar(campo.value.trim());
        confirmar.disabled = false;
        if (r === true) fechar();
        else if (r) { erro.innerHTML = r; erro.hidden = false; }
    });
    dlg.showModal();
    dlg.querySelector("#pc-jan-texto").focus();
}

function responder(acao, chave) {
    const t = [...d.tarefas, ...d.marcos].find((x) => x.chave === chave);
    if (!t) return;
    const aprovar = acao === "aprovar";
    janela({
        titulo: aprovar ? `Aprovar "${t.titulo}"` : `Pedir ajuste em "${t.titulo}"`,
        texto: aprovar ? "A equipe será avisada de que você aprovou esta etapa." : "A etapa volta para a equipe, que fará o ajuste e pedirá a sua aprovação de novo.",
        rotulo: aprovar ? "Comentário (opcional)" : "O que precisa ser ajustado?",
        obrigatorio: !aprovar,
        botao: aprovar ? "Aprovar" : "Pedir ajuste",
        aoConfirmar: async (texto) => {
            const r = await post(aprovar ? "aprovar" : "ajuste", aprovar ? { tarefa: chave, texto } : { tarefa: chave, motivo: texto });
            if (!r.ok) {
                if (tratarFalha(r)) return true;
                if (r.dados && r.dados.projeto) atualizar(r.dados);
                return esc((r.dados && r.dados.message) || "Não foi possível registrar agora.");
            }
            atualizar(r.dados);
            aviso("ok", r.dados.message || "Resposta registrada.");
            return true;
        },
    });
}

/* ---------------------------------------------------------------- eventos */

if (raiz) {
    raiz.addEventListener("click", (e) => {
        const alvo = e.target.closest("[data-acao]");
        if (!alvo) return;
        const acao = alvo.dataset.acao;
        if (acao === "recarregar") location.reload();
        else if (acao === "aprovar" || acao === "ajuste") responder(acao, alvo.dataset.tarefa);
        else if (acao === "baixar") baixar(alvo.dataset.anexo, alvo);
        else if (acao === "tirar-arquivo") { escolhidos.splice(Number(alvo.dataset.indice), 1); desenharEscolhidos(); }
        else if (acao === "ir-aprovacao") {
            const t = d.tarefas.find((x) => x.pode_responder) || d.marcos.find((x) => x.pode_responder);
            const el = t && (document.getElementById(`tarefa-${t.chave}`) || document.getElementById("pc-tarefas"));
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        } else if (acao === "comentar-tarefa") {
            document.getElementById("pc-sobre").value = alvo.dataset.tarefa;
            document.getElementById("pc-conversa").scrollIntoView({ behavior: "smooth", block: "start" });
            document.getElementById("pc-texto").focus({ preventScroll: true });
        } else if (acao === "ver-conversa") {
            filtroConversa = alvo.dataset.tarefa;
            desenhar();
            document.getElementById("pc-conversa").scrollIntoView({ behavior: "smooth", block: "start" });
        }
    });
    raiz.addEventListener("change", (e) => {
        if (e.target.id === "pc-arquivos") escolherArquivos(e.target);
        else if (e.target.id === "pc-filtro") { filtroConversa = e.target.value; desenhar(); document.getElementById("pc-filtro").focus(); }
    });
    raiz.addEventListener("submit", (e) => { if (e.target.id === "pc-form") comentar(e); });
    carregar();
}
