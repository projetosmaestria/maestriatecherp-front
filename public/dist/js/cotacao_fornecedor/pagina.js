/*
 * Página do fornecedor na cotação de compra (cotacao/<código>, sem login). Carrega os dados por POST cotacao/dados
 * (o HTML não traz nada da cotação), monta o formulário (itens + condições gerais + contato), salva rascunho
 * automaticamente (ao sair de cada campo, com espera e intervalo mínimo), envia a proposta (com confirmação e resumo)
 * ou registra a recusa. Depois de enviada, o fornecedor pode corrigir até o prazo ("Enviar correção").
 * Serviços (quando a cotação tem): seção própria com o escopo, o local e a data desejada; o fornecedor informa preço,
 * desconto, prazo de execução e observação (ou "Não faço"), em 2 casas. Anexos que o comprador marcou para o
 * fornecedor baixam por POST cotacao/anexo (o arquivo vem em base64 e é salvo pelo navegador).
 * Itens sem cadastro (produto ou serviço que o comprador ainda não cadastrou): seção própria com a descrição, a
 * especificação e os arquivos do comprador; o fornecedor informa preço, desconto, IPI, prazo e o que oferece (marca,
 * modelo, descrição da oferta, código) e pode anexar foto/ficha técnica (POST cotacao/anexo_enviar, apagar com
 * cotacao/anexo_excluir; tipos e tamanho de anexo_limites). Para enviar: preço ou "Não tenho" e o que está oferecendo.
 * Gravações: POST JSON com o código e o token do formulário (X-Token-Form) emitido ao abrir. Sem jQuery nem bibliotecas.
 * Todo texto vindo do servidor é escapado.
 */

const raiz = document.getElementById("cf");
const codigo = raiz ? raiz.dataset.codigo : "";
const endereco = (rota) => new URL(rota, location.href).toString();

let d = null;               // resposta de cotacao/dados
let formulario = "";        // token do formulário
let situacao = "V";         // V visto, R rascunho, C enviada, D recusou
let alterado = false;       // há mudança não salva (rascunho) ou não enviada (depois de enviada)
let salvando = false;
let timer = null;
let ultimoSalvo = 0;
let salvoEm = "";
const ESPERA_RASCUNHO = 1500;
const INTERVALO_MINIMO = 8000;

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (dataBr(v) ? `${dataBr(v)} às ${String(v).slice(11, 16)}` : "");
const hojeIso = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

function numeroTexto(v, casas = 2, minimo = casas) {
    if (v === null || v === undefined || v === "" || !Number(v)) return "";
    return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: minimo, maximumFractionDigits: casas });
}
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "1.234,56", "1234.56", "R$ 10" -> número; vazio -> null; inválido -> NaN. */
function lerNumero(t) {
    let s = String(t ?? "").replace(/R\$|\s|%/g, "");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    if (!/^-?\d*\.?\d+$/.test(s)) return NaN;
    return Number(s);
}

/* ---------------------------------------------------------------- comunicação */

async function post(rota, corpo = {}) {
    try {
        const r = await fetch(endereco(rota), {
            method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
            headers: { "Content-Type": "application/json", Accept: "application/json", "X-Token-Form": formulario },
            body: JSON.stringify({ codigo, ...corpo }),
        });
        let json = {};
        try { json = await r.json(); } catch (e) { json = {}; }
        return { status: r.status, ok: r.ok, dados: json };
    } catch (e) {
        return { status: 0, ok: false, dados: { message: "Sem conexão com a internet. Confira a rede e tente de novo." } };
    }
}

function telaFim(titulo, texto) {
    alterado = false;
    raiz.setAttribute("aria-busy", "false");
    raiz.innerHTML = `<div class="cf-card cf-fim"><div class="cf-fim-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
        <h1>${esc(titulo)}</h1><p>${esc(texto)}</p></div>`;
}

/** Respostas que encerram a página (link inválido, limite) ou pedem recarregar. Devolve true se tratou. */
function tratarFalha(r) {
    if (r.status === 404) { telaFim("Link inválido ou expirado", "Este link de cotação não está mais disponível. Peça um novo link ao comprador."); return true; }
    if (r.status === 429) { aviso("erro", "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo."); return true; }
    if (r.dados && r.dados.recarregar) {
        aviso("alerta", r.dados.message || "Recarregue a página.", [], true);
        return true;
    }
    return false;
}

/* ---------------------------------------------------------------- montagem */

function campo({ id, rotulo, valor = "", tipo = "text", modo = "", max = 0, classe = "", ajuda = "", obrigatorio = false, extra = "" }) {
    return `<div class="cf-campo ${classe}">
        <label for="${id}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
        <input type="${tipo}" id="${id}" value="${esc(valor)}"${modo ? ` inputmode="${modo}"` : ""}${max ? ` maxlength="${max}"` : ""} autocomplete="off" ${extra}>
        ${ajuda ? `<span class="cf-ajuda">${ajuda}</span>` : ""}
    </div>`;
}

function htmlItem(i, n, r) {
    const casas = d.cotacao.casas_preco;
    const naoTem = r && r.disponivel === "N";
    const L = d.limites;
    const p = `it_${n}`;
    const detalhes = [
        i.referencia ? `Ref.: ${esc(i.referencia)}` : "",
        i.codigo_fornecedor ? `Seu código no nosso cadastro: ${esc(i.codigo_fornecedor)}` : "",
        i.data_desejada ? `Para ${dataBr(i.data_desejada)}` : "",
    ].filter(Boolean).join(" · ");
    const temExtra = r && (r.marca || r.codigo_fornecedor || r.observacao || r.desconto);
    return `<div class="cf-item${naoTem ? " nao-tenho" : ""}" data-n="${n}">
        <div class="cf-item-topo">
            <div><div class="cf-item-nome">${n + 1}. ${esc(i.descricao)}</div>${detalhes ? `<div class="cf-muted">${detalhes}</div>` : ""}</div>
            <div class="cf-item-qtd">${esc(Number(i.quantidade).toLocaleString("pt-BR", { maximumFractionDigits: d.cotacao.casas_quantidade }))} <span class="cf-sub">${esc(i.unidade)}</span></div>
        </div>
        <label class="cf-check"><input type="checkbox" id="${p}_naotem" ${naoTem ? "checked" : ""}> Não tenho / não vou cotar este item</label>
        <div class="cf-item-valores">
            <div class="cf-grade">
                ${campo({ id: `${p}_preco`, rotulo: `Preço unitário (R$ por ${esc(i.unidade)})`, valor: r ? numeroTexto(r.preco, casas, 2) : "", modo: "decimal", max: 20, classe: "meio", extra: naoTem ? "disabled" : "" })}
                ${campo({ id: `${p}_ipi`, rotulo: "IPI (%)", valor: r ? numeroTexto(r.perc_ipi, 2, 0) : "", modo: "decimal", max: 6, extra: naoTem ? "disabled" : "" })}
                ${campo({ id: `${p}_prazo`, rotulo: "Entrega (dias)", valor: r && r.prazo_entrega_dias ? r.prazo_entrega_dias : "", modo: "numeric", max: 3, extra: naoTem ? "disabled" : "" })}
            </div>
            <details${temExtra ? " open" : ""}>
                <summary>Desconto, marca, seu código e observação</summary>
                <div class="cf-grade" style="margin-top:8px">
                    ${campo({ id: `${p}_desconto`, rotulo: "Desconto por unidade (R$)", valor: r ? numeroTexto(r.desconto, 2, 2) : "", modo: "decimal", max: 20, extra: naoTem ? "disabled" : "" })}
                    ${campo({ id: `${p}_marca`, rotulo: "Marca", valor: r ? r.marca : "", max: L.marca, extra: naoTem ? "disabled" : "" })}
                    ${campo({ id: `${p}_codigo`, rotulo: "Seu código do produto", valor: r ? r.codigo_fornecedor : "", max: L.codigo, classe: "meio", extra: naoTem ? "disabled" : "" })}
                    ${campo({ id: `${p}_obs`, rotulo: "Observação do item", valor: r ? r.observacao : "", max: L.observacaoItem, classe: "largo" })}
                </div>
            </details>
            <div class="cf-item-total" id="${p}_total"></div>
        </div>
    </div>`;
}

function htmlServico(s, n, r) {
    const naoFaz = r && r.disponivel === "N";
    const L = d.limites;
    const p = `sv_${n}`;
    const detalhes = [
        s.local_execucao ? `Local: ${esc(s.local_execucao)}` : "",
        s.data_desejada ? `Para ${dataBr(s.data_desejada)}` : "",
    ].filter(Boolean).join(" · ");
    const anexos = (d.anexos || []).filter((a) => a.servico === s.item);
    return `<div class="cf-item${naoFaz ? " nao-tenho" : ""}" data-servico="${n}">
        <div class="cf-item-topo">
            <div><div class="cf-item-nome">${n + 1}. ${esc(s.descricao)}</div>${detalhes ? `<div class="cf-muted">${detalhes}</div>` : ""}</div>
            <div class="cf-item-qtd">${esc(Number(s.quantidade).toLocaleString("pt-BR", { maximumFractionDigits: 2 }))} <span class="cf-sub">${esc(s.unidade || "")}</span></div>
        </div>
        ${s.escopo ? `<div class="cf-mensagem" style="margin:8px 0;white-space:pre-line"><strong>O que deve ser feito:</strong>\n${esc(s.escopo)}</div>` : ""}
        ${anexos.length ? `<div class="cf-contatos" style="margin-bottom:8px">${anexos.map((a) => `<a href="#" class="cf-anexo" data-anexo="${esc(a.anexo)}">📎 ${esc(a.nome)}${a.tamanho ? ` (${Math.max(1, Math.round(a.tamanho / 1024))} KB)` : ""}</a>`).join("")}</div>` : ""}
        <label class="cf-check"><input type="checkbox" id="${p}_naotem" ${naoFaz ? "checked" : ""}> Não faço / não vou cotar este serviço</label>
        <div class="cf-item-valores">
            <div class="cf-grade">
                ${campo({ id: `${p}_preco`, rotulo: `Preço unitário (R$${s.unidade ? ` por ${esc(s.unidade)}` : ""})`, valor: r ? numeroTexto(r.preco, 2, 2) : "", modo: "decimal", max: 20, classe: "meio", extra: naoFaz ? "disabled" : "" })}
                ${campo({ id: `${p}_desconto`, rotulo: "Desconto por unidade (R$)", valor: r ? numeroTexto(r.desconto, 2, 2) : "", modo: "decimal", max: 20, extra: naoFaz ? "disabled" : "" })}
                ${campo({ id: `${p}_prazo`, rotulo: "Prazo de execução (dias)", valor: r && r.prazo_entrega_dias ? r.prazo_entrega_dias : "", modo: "numeric", max: 3, extra: naoFaz ? "disabled" : "" })}
                ${campo({ id: `${p}_obs`, rotulo: "Observação do serviço", valor: r ? r.observacao : "", max: L.observacaoItem, classe: "largo" })}
            </div>
            <div class="cf-item-total" id="${p}_total"></div>
        </div>
    </div>`;
}

/** Arquivos do item sem cadastro: os do comprador (baixar) e os que o fornecedor enviou (baixar e apagar) + enviar. */
function htmlAnexosSemCadastro(i, n) {
    const anexos = (d.anexos || []).filter((a) => a.item && a.item === i.item);
    const meus = anexos.filter((a) => a.enviado_por_voce).length;
    const lim = d.anexo_limites || { tamanho_maximo: 5 * 1024 * 1024, por_item: 5, tipos: ["pdf", "jpg", "jpeg", "png", "webp", "gif"] };
    const kb = (t) => (t ? ` (${t >= 1048576 ? `${(t / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(t / 1024))} KB`})` : "");
    const lista = anexos.map((a) => `<span class="cf-anexo-linha"><a href="#" class="cf-anexo" data-anexo="${esc(a.anexo)}">📎 ${esc(a.nome)}${kb(a.tamanho)}</a>${a.enviado_por_voce
        ? ` <span class="cf-sub">(enviado por você)</span> <button type="button" class="cf-link-perigo cf-anexo-excluir" data-anexo="${esc(a.anexo)}" data-nome="${esc(a.nome)}">apagar</button>` : ""}</span>`).join("");
    return `${lista ? `<div class="cf-contatos cf-anexos">${lista}</div>` : ""}
        <div class="cf-anexo-envio">
            <label class="cf-btn" for="ns_${n}_arquivo"${meus >= lim.por_item ? ' aria-disabled="true"' : ""}>Anexar foto ou ficha técnica</label>
            <input type="file" id="ns_${n}_arquivo" class="cf-anexo-arquivo cf-oculto" data-n="${n}" accept="${lim.tipos.map((t) => `.${t}`).join(",")}" ${meus >= lim.por_item ? "disabled" : ""}>
            <span class="cf-ajuda">${lim.tipos.map((t) => t.toUpperCase()).join(", ")} até ${Math.round(lim.tamanho_maximo / 1048576)} MB · ${meus} de ${lim.por_item} enviados</span>
        </div>`;
}

function htmlSemCadastro(i, n, r) {
    const servico = i.tipo === "servico";
    const casas = servico ? 2 : d.cotacao.casas_preco;
    const naoTem = r && r.disponivel === "N";
    const L = d.limites;
    const p = `ns_${n}`;
    const dis = naoTem ? "disabled" : "";
    return `<div class="cf-item${naoTem ? " nao-tenho" : ""}" data-sem-cadastro="${n}">
        <div class="cf-item-topo">
            <div><div class="cf-item-nome">${n + 1}. ${esc(i.descricao)}</div>${i.data_desejada ? `<div class="cf-muted">Para ${dataBr(i.data_desejada)}</div>` : ""}</div>
            <div class="cf-item-qtd">${esc(Number(i.quantidade).toLocaleString("pt-BR", { maximumFractionDigits: servico ? 2 : d.cotacao.casas_quantidade }))} <span class="cf-sub">${esc(i.unidade || "")}</span></div>
        </div>
        ${i.especificacao ? `<div class="cf-mensagem" style="margin:8px 0;white-space:pre-line"><strong>${servico ? "O que deve ser feito" : "O que precisamos"}:</strong>\n${esc(i.especificacao)}</div>` : ""}
        <div id="${p}_anexos" style="margin-bottom:8px">${htmlAnexosSemCadastro(i, n)}</div>
        <label class="cf-check"><input type="checkbox" id="${p}_naotem" ${naoTem ? "checked" : ""}> ${servico ? "Não faço / não vou cotar este serviço" : "Não tenho / não vou cotar este item"}</label>
        <div class="cf-item-valores">
            <div class="cf-grade">
                ${campo({ id: `${p}_marca`, rotulo: "Marca", valor: r ? r.marca : "", max: L.marca, extra: dis })}
                ${campo({ id: `${p}_modelo`, rotulo: "Modelo", valor: r ? r.modelo : "", max: L.modelo || 100, extra: dis })}
                ${campo({ id: `${p}_codigo`, rotulo: "Seu código do produto", valor: r ? r.codigo_fornecedor : "", max: L.codigo, classe: "meio", extra: dis })}
                <div class="cf-campo largo"><label for="${p}_oferta">Descrição do que você oferece</label><textarea id="${p}_oferta" maxlength="${L.descricaoOferta || 500}" rows="2" ${dis} placeholder="Ex.: Smart TV 50&quot; 4K, 3 HDMI, Wi-Fi, garantia de 1 ano">${esc(r ? r.descricao_oferta : "")}</textarea>
                    <span class="cf-ajuda">Informe a marca, o modelo ou a descrição: o comprador precisa saber o que está comprando.</span></div>
                ${campo({ id: `${p}_preco`, rotulo: `Preço unitário (R$${i.unidade ? ` por ${esc(i.unidade)}` : ""})`, valor: r ? numeroTexto(r.preco, casas, 2) : "", modo: "decimal", max: 20, classe: "meio", extra: dis })}
                ${servico ? "" : campo({ id: `${p}_ipi`, rotulo: "IPI (%)", valor: r ? numeroTexto(r.perc_ipi, 2, 0) : "", modo: "decimal", max: 6, extra: dis })}
                ${campo({ id: `${p}_prazo`, rotulo: servico ? "Execução (dias)" : "Entrega (dias)", valor: r && r.prazo_entrega_dias ? r.prazo_entrega_dias : "", modo: "numeric", max: 3, extra: dis })}
                ${campo({ id: `${p}_desconto`, rotulo: "Desconto por unidade (R$)", valor: r ? numeroTexto(r.desconto, 2, 2) : "", modo: "decimal", max: 20, extra: dis })}
                ${campo({ id: `${p}_obs`, rotulo: "Observação do item", valor: r ? r.observacao : "", max: L.observacaoItem, classe: "largo" })}
            </div>
            <div class="cf-item-total" id="${p}_total"></div>
        </div>
    </div>`;
}

function montar() {
    const e = d.empresa || {};
    const c = d.cotacao;
    const r = d.resposta || {};
    const comp = d.comprador || {};
    const porItem = new Map((r.itens || []).map((x) => [x.item, x]));
    const porServico = new Map((r.servicos || []).map((x) => [x.item, x]));
    const porSemCadastro = new Map((r.itens_sem_cadastro || []).map((x) => [x.item, x]));
    d.servicos = d.servicos || [];
    d.itens_sem_cadastro = d.itens_sem_cadastro || [];
    const soServicos = !d.itens.length && !d.itens_sem_cadastro.some((i) => i.tipo !== "servico");
    // Anexos que não são de um serviço específico aparecem no topo dos serviços
    const anexosGerais = (d.anexos || []).filter((a) => !a.servico || !d.servicos.some((s) => s.item === a.servico));
    const local = [e.cidade, e.uf].filter(Boolean).join("/");
    const L = d.limites;
    const tel = (t) => String(t || "").replace(/\D/g, "");
    raiz.setAttribute("aria-busy", "false");
    raiz.innerHTML = `
        <header class="cf-topo">
            ${e.logo ? `<img class="cf-logo" src="${esc(e.logo)}" alt="">` : ""}
            <div><h1>${esc(e.nome || "Cotação de compra")}</h1><div class="cf-sub">${esc(local)}${e.telefone ? `${local ? " · " : ""}${esc(e.telefone)}` : ""}</div></div>
        </header>
        <section class="cf-card">
            <div class="cf-cotacao">
                <div><div class="cf-sub">Cotação de compra</div><div class="cf-destaque">nº ${esc(c.numero)}</div><div class="cf-sub">Para: ${esc(d.fornecedor.nome)}</div></div>
                <div><div class="cf-sub">Responder até</div><div class="cf-destaque">${c.prazo_resposta ? esc(dataHoraBr(c.prazo_resposta)) : "—"}</div></div>
            </div>
            ${c.mensagem ? `<div class="cf-mensagem" style="margin-top:12px">${esc(c.mensagem)}</div>` : ""}
            ${comp.nome ? `<div style="margin-top:12px"><div class="cf-sub">Comprador: <strong>${esc(comp.nome)}</strong></div>
                <div class="cf-contatos">${comp.telefone ? `<a href="tel:${esc(tel(comp.telefone))}">${esc(comp.telefone)}</a>` : ""}${comp.email ? `<a href="mailto:${esc(comp.email)}">${esc(comp.email)}</a>` : ""}</div></div>` : ""}
        </section>
        <div id="cf-avisos"></div>
        ${d.itens.length ? `<section class="cf-card">
            <h2>${d.servicos.length ? "Produtos" : "Itens"} (${d.itens.length})</h2>
            <p class="cf-sub" style="margin:0 0 12px">Informe o preço de cada item na unidade indicada, ou marque "Não tenho". O total já considera o desconto e o IPI.</p>
            ${d.itens.map((i, n) => htmlItem(i, n, porItem.get(i.item))).join("")}
        </section>` : ""}
        ${d.itens_sem_cadastro.length ? `<section class="cf-card">
            <h2>Itens a definir (${d.itens_sem_cadastro.length})</h2>
            <p class="cf-sub" style="margin:0 0 12px">Ainda não temos um modelo escolhido para estes itens: leia a descrição e diga o que você oferece (marca, modelo ou descrição) e o preço, ou marque "Não tenho". Se puder, anexe a foto ou a ficha técnica.</p>
            ${d.itens_sem_cadastro.map((i, n) => htmlSemCadastro(i, n, porSemCadastro.get(i.item))).join("")}
        </section>` : ""}
        ${d.servicos.length ? `<section class="cf-card">
            <h2>Serviços (${d.servicos.length})</h2>
            <p class="cf-sub" style="margin:0 0 12px">Leia o escopo de cada serviço e informe o preço unitário e o prazo de execução, ou marque "Não faço".</p>
            ${anexosGerais.length ? `<div class="cf-contatos" style="margin-bottom:12px">${anexosGerais.map((a) => `<a href="#" class="cf-anexo" data-anexo="${esc(a.anexo)}">📎 ${esc(a.nome)}</a>`).join("")}</div>` : ""}
            ${d.servicos.map((s, n) => htmlServico(s, n, porServico.get(s.item))).join("")}
        </section>` : ""}
        <section class="cf-card">
            <h2>Condições da proposta</h2>
            <div class="cf-grade">
                ${campo({ id: "g_prazos", rotulo: "Prazos de pagamento (dias)", valor: r.prazos_dias, max: 60, classe: "meio", ajuda: "Ex.: 30/60/90 ou 0 para à vista" })}
                ${campo({ id: "g_condicao", rotulo: "Condição de pagamento", valor: r.condicao_pagamento, max: L.condicao, classe: "meio", ajuda: "Opcional, ex.: boleto, desconto à vista" })}
                <div class="cf-campo meio"><span class="cf-rotulo" id="g_frete_rotulo">Frete</span>
                    <div class="cf-segmentos" role="radiogroup" aria-labelledby="g_frete_rotulo">
                        <label><input type="radio" name="g_frete" value="C" ${r.tipo_frete === "C" ? "checked" : ""}><span>CIF (por sua conta)</span></label>
                        <label><input type="radio" name="g_frete" value="F" ${r.tipo_frete === "F" ? "checked" : ""}><span>FOB (por nossa conta)</span></label>
                    </div></div>
                ${campo({ id: "g_frete_valor", rotulo: "Valor do frete cobrado (R$)", valor: numeroTexto(r.valor_frete, 2, 2), modo: "decimal", max: 16 })}
                ${campo({ id: "g_entrega", rotulo: soServicos ? "Prazo para começar (dias)" : "Prazo de entrega (dias)", valor: r.prazo_entrega_dias || "", modo: "numeric", max: 3 })}
                ${campo({ id: "g_validade", rotulo: "Validade da proposta", valor: r.validade_proposta, tipo: "date", classe: "meio", extra: `min="${hojeIso()}"` })}
                <div class="cf-campo largo"><label for="g_obs">Observação</label><textarea id="g_obs" maxlength="${L.observacaoGeral}" rows="3">${esc(r.observacao)}</textarea></div>
            </div>
        </section>
        <section class="cf-card">
            <h2>Quem está respondendo</h2>
            <div class="cf-grade">
                ${campo({ id: "g_contato", rotulo: "Seu nome", valor: r.contato_nome, max: L.contato, classe: "meio", obrigatorio: true })}
                ${campo({ id: "g_telefone", rotulo: "Telefone", valor: r.contato_telefone, tipo: "tel", modo: "tel", max: L.telefone })}
                ${campo({ id: "g_email", rotulo: "E-mail", valor: r.contato_email, tipo: "email", modo: "email", max: L.email })}
            </div>
        </section>
        <p class="cf-rodape">Este link é pessoal e vale só para esta cotação. Não encaminhe a outras pessoas.</p>
        <div class="cf-barra"><div class="cf-barra-dentro">
            <div class="cf-barra-status"><span id="cf-status" aria-live="polite"></span><span>Total: <strong id="cf-total">R$ 0,00</strong></span></div>
            <button type="button" class="cf-btn perigo" id="cf-recusar">Recusar cotação</button>
            <button type="button" class="cf-btn primario" id="cf-enviar">Enviar proposta</button>
        </div></div>`;
    situacao = r.situacao || "V";
    if (r.alterada_em && situacao === "R") salvoEm = r.alterada_em;
    ligar();
    recalcular();
    atualizarEstado();
}

/* ---------------------------------------------------------------- leitura do formulário */

const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
const numeroOuTexto = (id) => { const t = val(id); const n = lerNumero(t); return n === null ? "" : (Number.isNaN(n) ? t : n); };

function coletar() {
    const frete = raiz.querySelector('input[name="g_frete"]:checked');
    return {
        contato_nome: val("g_contato"), contato_telefone: val("g_telefone"), contato_email: val("g_email"),
        prazos_dias: val("g_prazos"), condicao_pagamento: val("g_condicao"), tipo_frete: frete ? frete.value : "",
        valor_frete: numeroOuTexto("g_frete_valor"), validade_proposta: val("g_validade"), prazo_entrega_dias: numeroOuTexto("g_entrega"),
        observacao: val("g_obs"),
        itens: d.itens.map((i, n) => {
            const p = `it_${n}`;
            const naoTem = document.getElementById(`${p}_naotem`).checked;
            return {
                item: i.item, disponivel: naoTem ? "N" : "S", preco: naoTem ? "" : numeroOuTexto(`${p}_preco`), desconto: naoTem ? "" : numeroOuTexto(`${p}_desconto`),
                perc_ipi: naoTem ? "" : numeroOuTexto(`${p}_ipi`), prazo_entrega_dias: naoTem ? "" : numeroOuTexto(`${p}_prazo`),
                marca: val(`${p}_marca`), codigo_fornecedor: val(`${p}_codigo`), observacao: val(`${p}_obs`),
            };
        }),
        itens_sem_cadastro: (d.itens_sem_cadastro || []).map((i, n) => {
            const p = `ns_${n}`;
            const naoTem = document.getElementById(`${p}_naotem`).checked;
            return {
                item: i.item, disponivel: naoTem ? "N" : "S", preco: naoTem ? "" : numeroOuTexto(`${p}_preco`), desconto: naoTem ? "" : numeroOuTexto(`${p}_desconto`),
                perc_ipi: naoTem || i.tipo === "servico" ? "" : numeroOuTexto(`${p}_ipi`), prazo_entrega_dias: naoTem ? "" : numeroOuTexto(`${p}_prazo`),
                marca: val(`${p}_marca`), modelo: val(`${p}_modelo`), descricao_oferta: val(`${p}_oferta`), codigo_fornecedor: val(`${p}_codigo`), observacao: val(`${p}_obs`),
            };
        }),
        servicos: (d.servicos || []).map((s, n) => {
            const p = `sv_${n}`;
            const naoFaz = document.getElementById(`${p}_naotem`).checked;
            return {
                item: s.item, disponivel: naoFaz ? "N" : "S", preco: naoFaz ? "" : numeroOuTexto(`${p}_preco`), desconto: naoFaz ? "" : numeroOuTexto(`${p}_desconto`),
                prazo_entrega_dias: naoFaz ? "" : numeroOuTexto(`${p}_prazo`), observacao: val(`${p}_obs`),
            };
        }),
    };
}

function totalItem(i, x) {
    if (x.disponivel === "N") return 0;
    const preco = typeof x.preco === "number" ? x.preco : 0;
    const desc = typeof x.desconto === "number" ? x.desconto : 0;
    const ipi = typeof x.perc_ipi === "number" ? x.perc_ipi : 0;
    return Math.max(0, preco - desc) * (1 + ipi / 100) * Number(i.quantidade || 0);
}

function recalcular() {
    const r = coletar();
    let total = 0;
    d.itens.forEach((i, n) => {
        const t = totalItem(i, r.itens[n]);
        total += t;
        const el = document.getElementById(`it_${n}_total`);
        if (el) el.textContent = t > 0 ? `Total do item: ${moeda(t)}` : "";
    });
    (d.servicos || []).forEach((s, n) => {
        const t = totalItem(s, r.servicos[n]);
        total += t;
        const el = document.getElementById(`sv_${n}_total`);
        if (el) el.textContent = t > 0 ? `Total do serviço: ${moeda(t)}` : "";
    });
    (d.itens_sem_cadastro || []).forEach((i, n) => {
        const t = totalItem(i, r.itens_sem_cadastro[n]);
        total += t;
        const el = document.getElementById(`ns_${n}_total`);
        if (el) el.textContent = t > 0 ? `Total do item: ${moeda(t)}` : "";
    });
    const frete = typeof r.valor_frete === "number" ? r.valor_frete : 0;
    document.getElementById("cf-total").textContent = moeda(total + frete);
    return { total: total + frete, itens: total, frete, resposta: r };
}

/* ---------------------------------------------------------------- avisos e estado */

function aviso(tipo, texto, lista = [], recarregar = false) {
    const caixa = document.getElementById("cf-avisos");
    if (!caixa) { telaFim("Atenção", texto); return; }
    caixa.innerHTML = texto ? `<div class="cf-aviso ${tipo}" role="${tipo === "erro" ? "alert" : "status"}">${esc(texto)}
        ${lista.length ? `<ul>${lista.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${recarregar ? '<div><button type="button" class="cf-btn" id="cf-recarregar">Recarregar a página</button></div>' : ""}</div>` : "";
    const b = document.getElementById("cf-recarregar");
    if (b) b.addEventListener("click", () => { alterado = false; location.reload(); });
    if (texto && tipo !== "ok") caixa.scrollIntoView({ behavior: "smooth", block: "center" });
}

function atualizarEstado() {
    const prazo = d.cotacao.prazo_resposta ? `até ${dataHoraBr(d.cotacao.prazo_resposta)}` : "enquanto a cotação estiver aberta";
    const r = d.resposta || {};
    const enviar = document.getElementById("cf-enviar");
    const recusar = document.getElementById("cf-recusar");
    let banner = "";
    let tipo = "ok";
    if (situacao === "C") {
        const porComprador = r.enviada_por === "comprador";
        banner = porComprador
            ? `O comprador já registrou a sua proposta em ${dataHoraBr(r.enviada_em)}. Se quiser mudar algo, ajuste os campos e use "Enviar correção" (${prazo}).`
            : `Proposta enviada em ${dataHoraBr(r.enviada_em)}. Você pode corrigir ${prazo}: ajuste os campos e use "Enviar correção".`;
        enviar.textContent = "Enviar correção";
        recusar.classList.add("cf-oculto");
    } else if (situacao === "D") {
        banner = `Você recusou esta cotação em ${dataHoraBr(r.enviada_em)}${r.motivo_recusa ? ` (${r.motivo_recusa})` : ""}. Se mudar de ideia ${prazo}, preencha os preços e use "Enviar proposta".`;
        tipo = "alerta";
        enviar.textContent = "Enviar proposta";
        recusar.classList.add("cf-oculto");
    } else {
        enviar.textContent = "Enviar proposta";
        recusar.classList.remove("cf-oculto");
    }
    const caixa = document.getElementById("cf-avisos");
    if (banner && caixa && !caixa.querySelector(".erro")) caixa.innerHTML = `<div class="cf-aviso ${tipo}" role="status">${esc(banner)}</div>`;
    mostrarStatus();
}

function mostrarStatus() {
    const el = document.getElementById("cf-status");
    if (!el) return;
    if (salvando) { el.textContent = "Salvando…"; return; }
    if (["C", "D"].includes(situacao)) { el.textContent = alterado ? "Alterações não enviadas" : (situacao === "C" ? "Proposta enviada" : "Cotação recusada"); return; }
    if (alterado) { el.textContent = "Alterações não salvas"; return; }
    el.textContent = salvoEm ? `Rascunho salvo às ${String(salvoEm).slice(11, 16)}` : "O rascunho é salvo sozinho";
}

/* ---------------------------------------------------------------- rascunho */

function agendarRascunho() {
    alterado = true;
    mostrarStatus();
    if (["C", "D"].includes(situacao)) return; // depois de enviada, só "Enviar correção"
    clearTimeout(timer);
    const espera = Math.max(ESPERA_RASCUNHO, INTERVALO_MINIMO - (Date.now() - ultimoSalvo));
    timer = setTimeout(salvarRascunho, espera);
}

async function salvarRascunho() {
    if (!alterado || salvando || ["C", "D"].includes(situacao)) return;
    salvando = true;
    mostrarStatus();
    alterado = false;
    const r = await post("rascunho", { resposta: coletar() });
    salvando = false;
    ultimoSalvo = Date.now();
    if (r.ok) {
        salvoEm = `${hojeIso()} ${r.dados.salvo_em ? String(r.dados.salvo_em).slice(11, 16) : ""}`;
        situacao = "R";
        const caixa = document.getElementById("cf-avisos");
        if (caixa && caixa.querySelector(".erro")) caixa.innerHTML = "";
    } else if (!tratarFalha(r)) {
        alterado = true;
        if (r.status === 409 && r.dados.enviada) { situacao = "C"; atualizarEstado(); }
        else if (r.status === 422) aviso("erro", "Confira estes campos (o rascunho não foi salvo):", r.dados.erros || []);
        else aviso("erro", r.dados.message || "Não foi possível salvar o rascunho agora. Tentaremos de novo.");
    }
    mostrarStatus();
}

/* ---------------------------------------------------------------- envio e recusa */

function marcar(id) { const el = document.getElementById(id); if (el) el.classList.add("invalido"); return el; }

/** Confere no navegador o mesmo que a API confere (a API confere de novo). */
function pendencias(r) {
    raiz.querySelectorAll(".invalido").forEach((x) => x.classList.remove("invalido"));
    const lista = [];
    let primeiro = null;
    const prob = (id, texto) => { lista.push(texto); const el = marcar(id); if (!primeiro && el) primeiro = el; };
    const L = d.limites;
    const faixa = (v, max) => v === "" || (typeof v === "number" && v >= 0 && v <= max);
    if (!r.contato_nome) prob("g_contato", "Informe o seu nome (quem está respondendo).");
    if (r.contato_email && !/^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/.test(r.contato_email)) prob("g_email", "E-mail: informe um e-mail válido.");
    if (r.prazos_dias && !/^[\d\s/,;+-]+$/.test(r.prazos_dias)) prob("g_prazos", "Prazos de pagamento: use só números de dias (ex.: 30/60/90).");
    if (!faixa(r.valor_frete, L.frete)) prob("g_frete_valor", "Valor do frete: informe um valor válido.");
    if (!(r.prazo_entrega_dias === "" || (Number.isInteger(r.prazo_entrega_dias) && r.prazo_entrega_dias >= 0 && r.prazo_entrega_dias <= L.prazo))) prob("g_entrega", `Prazo de entrega: de 0 a ${L.prazo} dias.`);
    if (r.validade_proposta && r.validade_proposta < hojeIso()) prob("g_validade", "Validade da proposta: informe hoje ou uma data futura.");
    let comPreco = 0;
    d.itens.forEach((i, n) => {
        const x = r.itens[n];
        const p = `it_${n}`;
        const nome = `Item ${n + 1} (${i.descricao})`;
        if (x.disponivel === "N") return;
        if (!(typeof x.preco === "number" && x.preco > 0)) { prob(`${p}_preco`, `${nome}: informe o preço ou marque "Não tenho".`); return; }
        if (x.preco > L.preco) prob(`${p}_preco`, `${nome}: preço acima do permitido.`);
        comPreco++;
        if (!faixa(x.perc_ipi, L.ipi)) prob(`${p}_ipi`, `${nome}: IPI de 0 a 100%.`);
        if (!faixa(x.desconto, L.desconto) || (typeof x.desconto === "number" && x.desconto >= x.preco && x.desconto > 0)) prob(`${p}_desconto`, `${nome}: o desconto por unidade precisa ser menor que o preço.`);
        if (!(x.prazo_entrega_dias === "" || (Number.isInteger(x.prazo_entrega_dias) && x.prazo_entrega_dias <= L.prazo && x.prazo_entrega_dias >= 0))) prob(`${p}_prazo`, `${nome}: prazo de entrega de 0 a ${L.prazo} dias.`);
    });
    (d.servicos || []).forEach((s, n) => {
        const x = r.servicos[n];
        const p = `sv_${n}`;
        const nome = `Serviço ${n + 1} (${s.descricao})`;
        if (x.disponivel === "N") return;
        if (!(typeof x.preco === "number" && x.preco > 0)) { prob(`${p}_preco`, `${nome}: informe o preço ou marque "Não faço".`); return; }
        if (x.preco > L.preco) prob(`${p}_preco`, `${nome}: preço acima do permitido.`);
        comPreco++;
        if (!faixa(x.desconto, L.desconto) || (typeof x.desconto === "number" && x.desconto >= x.preco && x.desconto > 0)) prob(`${p}_desconto`, `${nome}: o desconto por unidade precisa ser menor que o preço.`);
        if (!(x.prazo_entrega_dias === "" || (Number.isInteger(x.prazo_entrega_dias) && x.prazo_entrega_dias <= L.prazo && x.prazo_entrega_dias >= 0))) prob(`${p}_prazo`, `${nome}: prazo de execução de 0 a ${L.prazo} dias.`);
    });
    (d.itens_sem_cadastro || []).forEach((i, n) => {
        const x = r.itens_sem_cadastro[n];
        const p = `ns_${n}`;
        const nome = `Item a definir ${n + 1} (${i.descricao})`;
        if (x.disponivel === "N") return;
        if (!(typeof x.preco === "number" && x.preco > 0)) { prob(`${p}_preco`, `${nome}: informe o preço ou marque "Não tenho".`); return; }
        if (x.preco > L.preco) prob(`${p}_preco`, `${nome}: preço acima do permitido.`);
        comPreco++;
        if (!x.marca && !x.modelo && !x.descricao_oferta) prob(`${p}_oferta`, `${nome}: diga o que está oferecendo (marca, modelo ou descrição da oferta).`);
        if (i.tipo !== "servico" && !faixa(x.perc_ipi, L.ipi)) prob(`${p}_ipi`, `${nome}: IPI de 0 a 100%.`);
        if (!faixa(x.desconto, L.desconto) || (typeof x.desconto === "number" && x.desconto >= x.preco && x.desconto > 0)) prob(`${p}_desconto`, `${nome}: o desconto por unidade precisa ser menor que o preço.`);
        if (!(x.prazo_entrega_dias === "" || (Number.isInteger(x.prazo_entrega_dias) && x.prazo_entrega_dias <= L.prazo && x.prazo_entrega_dias >= 0))) prob(`${p}_prazo`, `${nome}: prazo de 0 a ${L.prazo} dias.`);
    });
    if (!lista.length && !comPreco) lista.push('Nenhum item tem preço. Se não vai cotar nenhum item, use "Recusar cotação".');
    return { lista, primeiro };
}

function janela(html, botoes) {
    const dlg = document.createElement("dialog");
    dlg.className = "cf-janela";
    dlg.innerHTML = `<div class="cf-janela-corpo">${html}</div><div class="cf-janela-acoes">${botoes}</div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => dlg.remove());
    dlg.showModal();
    return dlg;
}

async function enviar() {
    clearTimeout(timer);
    const calc = recalcular();
    const r = calc.resposta;
    const { lista, primeiro } = pendencias(r);
    if (lista.length) {
        aviso("erro", "Antes de enviar, confira:", lista);
        if (primeiro) setTimeout(() => primeiro.focus({ preventScroll: false }), 350);
        return;
    }
    const todos = [...r.itens, ...(r.servicos || []), ...(r.itens_sem_cadastro || [])];
    const cotados = todos.filter((x) => x.disponivel !== "N" && x.preco > 0).length;
    const naoTem = todos.filter((x) => x.disponivel === "N").length;
    const totalItens = d.itens.length + (d.servicos || []).length + (d.itens_sem_cadastro || []).length;
    const correcao = situacao === "C";
    const dlg = janela(`<h2>${correcao ? "Enviar a correção da proposta?" : "Enviar a proposta?"}</h2>
        <table class="cf-resumo"><tbody>
            <tr><td>Itens cotados</td><td>${cotados} de ${totalItens}</td></tr>
            ${naoTem ? `<tr><td>Itens que você não tem</td><td>${naoTem}</td></tr>` : ""}
            <tr><td>Total dos itens${(d.servicos || []).length ? " e serviços" : ""} (com desconto e IPI)</td><td>${moeda(calc.itens)}</td></tr>
            ${r.tipo_frete || calc.frete ? `<tr><td>Frete${r.tipo_frete ? ` ${r.tipo_frete === "C" ? "CIF" : "FOB"}` : ""}</td><td>${calc.frete ? moeda(calc.frete) : "—"}</td></tr>` : ""}
            ${r.prazos_dias ? `<tr><td>Pagamento</td><td>${esc(r.prazos_dias)} dias</td></tr>` : ""}
            <tr><td class="cf-total">Total</td><td class="cf-total">${moeda(calc.total)}</td></tr>
        </tbody></table>
        <p class="cf-sub" style="margin:0">Depois de enviada, você ainda pode corrigir até o prazo para resposta.</p>`,
    '<button type="button" class="cf-btn" value="nao">Voltar</button><button type="button" class="cf-btn primario" value="sim">Enviar</button>');
    dlg.querySelector('[value="nao"]').addEventListener("click", () => dlg.close());
    dlg.querySelector('[value="sim"]').addEventListener("click", async (ev) => {
        ev.target.disabled = true;
        const resp = await post("enviar", { resposta: r });
        dlg.close();
        if (resp.ok) {
            alterado = false;
            situacao = "C";
            const anterior = correcao && d.resposta && d.resposta.enviada_por === "fornecedor" ? d.resposta.enviada_em : "";
            d.resposta = { ...(d.resposta || {}), enviada_em: anterior || `${hojeIso()} ${String(resp.dados.enviada_em || "").slice(11, 16)}`, enviada_por: "fornecedor" };
            // As pendências de uma tentativa anterior já foram resolvidas
            document.getElementById("cf-avisos").innerHTML = "";
            atualizarEstado();
            const caixa = document.getElementById("cf-avisos");
            caixa.insertAdjacentHTML("afterbegin", `<div class="cf-aviso ok" role="status"><strong>${esc(resp.dados.message || "Proposta enviada.")}</strong></div>`);
            caixa.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        if (tratarFalha(resp)) return;
        if (resp.status === 422) aviso("erro", "Antes de enviar, confira:", resp.dados.erros || []);
        else aviso("erro", resp.dados.message || "Não foi possível enviar agora. Tente de novo em alguns minutos.");
    });
}

function recusar() {
    const L = d.limites;
    const dlg = janela(`<h2>Recusar a cotação?</h2>
        <p class="cf-sub">O comprador será avisado de que você não vai cotar estes itens.</p>
        <div class="cf-campo" style="margin-top:10px"><label for="rc_motivo">Motivo (opcional)</label>
            <textarea id="rc_motivo" maxlength="${L.motivo}" rows="3" placeholder="Ex.: sem estoque destes itens"></textarea></div>
        <div class="cf-campo" style="margin-top:10px"><label for="rc_nome">Seu nome (opcional)</label>
            <input type="text" id="rc_nome" maxlength="${L.contato}" value="${esc(val("g_contato"))}"></div>`,
    '<button type="button" class="cf-btn" value="nao">Voltar</button><button type="button" class="cf-btn primario" value="sim">Recusar cotação</button>');
    dlg.querySelector('[value="nao"]').addEventListener("click", () => dlg.close());
    dlg.querySelector('[value="sim"]').addEventListener("click", async (ev) => {
        ev.target.disabled = true;
        clearTimeout(timer);
        const motivo = dlg.querySelector("#rc_motivo").value.trim();
        const resp = await post("recusar", { motivo, contato_nome: dlg.querySelector("#rc_nome").value.trim() });
        dlg.close();
        if (resp.ok) {
            alterado = false;
            situacao = "D";
            d.resposta = { ...(d.resposta || {}), enviada_em: `${hojeIso()} ${String(resp.dados.enviada_em || "").slice(11, 16)}`, motivo_recusa: motivo };
            raiz.querySelectorAll('[id$="_naotem"]').forEach((x) => { x.checked = false; });
            atualizarEstado();
            document.getElementById("cf-avisos").insertAdjacentHTML("afterbegin", `<div class="cf-aviso ok" role="status"><strong>${esc(resp.dados.message || "Recusa registrada.")}</strong></div>`);
            return;
        }
        if (tratarFalha(resp)) return;
        aviso("erro", resp.dados.message || "Não foi possível registrar a recusa agora.", resp.dados.erros || []);
    });
}

/* ---------------------------------------------------------------- eventos */

function ligar() {
    raiz.addEventListener("input", (ev) => {
        if (ev.target.matches("input:not([type=file]), textarea")) {
            ev.target.classList.remove("invalido");
            alterado = true;
            mostrarStatus();
            if (/_(preco|desconto|ipi)$|^g_frete_valor$/.test(ev.target.id)) recalcular();
        }
    });
    raiz.addEventListener("change", (ev) => {
        const alvo = ev.target;
        if (alvo.id && alvo.id.endsWith("_naotem")) {
            const item = alvo.closest(".cf-item");
            item.classList.toggle("nao-tenho", alvo.checked);
            item.querySelectorAll(".cf-item-valores input, .cf-item-valores textarea").forEach((x) => { if (!x.id.endsWith("_obs")) x.disabled = alvo.checked; });
        }
        if (alvo.classList.contains("cf-anexo-arquivo")) { enviarArquivo(alvo); return; }
        // Valores: reescreve no formato brasileiro ao sair do campo
        if (/_(preco|desconto)$|^g_frete_valor$/.test(alvo.id)) {
            const n = lerNumero(alvo.value);
            if (typeof n === "number" && !Number.isNaN(n)) alvo.value = numeroTexto(n, alvo.id.endsWith("_preco") && !alvo.id.startsWith("sv_") ? d.cotacao.casas_preco : 2, 2) || (n === 0 ? "0,00" : "");
        }
        recalcular();
        agendarRascunho();
    });
    raiz.addEventListener("click", (ev) => {
        const apagar = ev.target.closest(".cf-anexo-excluir");
        if (apagar) { ev.preventDefault(); excluirArquivo(apagar); return; }
        const a = ev.target.closest(".cf-anexo");
        if (!a) return;
        ev.preventDefault();
        baixarAnexo(a.dataset.anexo, a);
    });
    document.getElementById("cf-enviar").addEventListener("click", enviar);
    document.getElementById("cf-recusar").addEventListener("click", recusar);
    window.addEventListener("beforeunload", (ev) => {
        if (!alterado) return;
        ev.preventDefault();
        ev.returnValue = "";
    });
    // Ao sair/trocar de aba com rascunho pendente, salva em segundo plano
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "hidden" || !alterado || ["C", "D"].includes(situacao) || salvando) return;
        clearTimeout(timer);
        try {
            fetch(endereco("rascunho"), {
                method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
                headers: { "Content-Type": "application/json", "X-Token-Form": formulario },
                body: JSON.stringify({ codigo, resposta: coletar() }),
            }).then((r) => { if (r.ok) { alterado = false; mostrarStatus(); } }).catch(() => {});
        } catch (e) { /* sem keepalive: fica para o próximo campo */ }
    });
}

/** Redesenha só os arquivos do item sem cadastro (o resto do formulário fica como está). */
function redesenharAnexos(n) {
    const caixa = document.getElementById(`ns_${n}_anexos`);
    if (caixa) caixa.innerHTML = htmlAnexosSemCadastro(d.itens_sem_cadastro[n], n);
}

/** Envia a foto/ficha técnica escolhida para o item sem cadastro. */
async function enviarArquivo(input) {
    const n = Number(input.dataset.n);
    const item = d.itens_sem_cadastro[n];
    const arquivo = input.files && input.files[0];
    input.value = "";
    if (!item || !arquivo) return;
    const lim = d.anexo_limites || { tamanho_maximo: 5 * 1024 * 1024, tipos: ["pdf", "jpg", "jpeg", "png", "webp", "gif"] };
    const ext = (arquivo.name.match(/\.([a-z0-9]+)$/i) || [])[1] || "";
    if (!lim.tipos.includes(ext.toLowerCase())) { aviso("erro", `O arquivo ${arquivo.name} não é de um tipo aceito (${lim.tipos.map((t) => t.toUpperCase()).join(", ")}).`); return; }
    if (arquivo.size > lim.tamanho_maximo) { aviso("erro", `O arquivo ${arquivo.name} passa de ${Math.round(lim.tamanho_maximo / 1048576)} MB.`); return; }
    const conteudo = await new Promise((ok) => {
        const leitor = new FileReader();
        leitor.onload = () => ok(String(leitor.result || "").replace(/^data:[^,]*,/, ""));
        leitor.onerror = () => ok("");
        leitor.readAsDataURL(arquivo);
    });
    if (!conteudo) { aviso("erro", "Não foi possível ler o arquivo."); return; }
    const caixa = document.getElementById(`ns_${n}_anexos`);
    if (caixa) caixa.setAttribute("aria-busy", "true");
    const r = await post("anexo_enviar", { item: item.item, anexo: { nome: arquivo.name, conteudo } });
    if (caixa) caixa.removeAttribute("aria-busy");
    if (!r.ok) {
        if (r.status === 413) aviso("erro", r.dados.message || "Arquivo grande demais.");
        else if (!tratarFalha(r)) aviso("erro", r.dados.message || "Não foi possível enviar o arquivo agora.", r.dados.erros && r.dados.erros.length > 1 ? r.dados.erros : []);
        return;
    }
    d.anexos = [...(d.anexos || []), { anexo: r.dados.anexo, nome: r.dados.nome || arquivo.name, tamanho: r.dados.tamanho || arquivo.size, item: item.item, enviado_por_voce: true }];
    redesenharAnexos(n);
    aviso("ok", r.dados.message || "Arquivo enviado.");
}

/** Apaga um arquivo que o próprio fornecedor enviou. */
async function excluirArquivo(botao) {
    const chave = botao.dataset.anexo;
    const dlg = janela(`<h2>Apagar o arquivo?</h2><p class="cf-sub">${esc(botao.dataset.nome || "")}</p>`,
        '<button type="button" class="cf-btn" value="nao">Voltar</button><button type="button" class="cf-btn primario" value="sim">Apagar</button>');
    dlg.querySelector('[value="nao"]').addEventListener("click", () => dlg.close());
    dlg.querySelector('[value="sim"]').addEventListener("click", async (ev) => {
        ev.target.disabled = true;
        const r = await post("anexo_excluir", { anexo: chave });
        dlg.close();
        if (!r.ok && r.status !== 410) { if (!tratarFalha(r)) aviso("erro", r.dados.message || "Não foi possível apagar o arquivo agora."); return; }
        const a = (d.anexos || []).find((x) => x.anexo === chave);
        d.anexos = (d.anexos || []).filter((x) => x.anexo !== chave);
        const n = a ? d.itens_sem_cadastro.findIndex((i) => i.item === a.item) : -1;
        if (n >= 0) redesenharAnexos(n);
        if (r.ok) aviso("ok", r.dados.message || "Arquivo apagado.");
    });
}

/** Baixa o anexo enviado pelo comprador (o conteúdo vem em base64 pela página, nunca direto da API). */
async function baixarAnexo(anexo, link) {
    link.setAttribute("aria-busy", "true");
    const r = await post("anexo", { anexo });
    link.removeAttribute("aria-busy");
    if (!r.ok) {
        if (!tratarFalha(r)) aviso("erro", r.dados.message || "Não foi possível baixar o arquivo agora.");
        return;
    }
    const bytes = Uint8Array.from(atob(r.dados.conteudo || ""), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: r.dados.tipo || "application/octet-stream" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = r.dados.nome || "anexo";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function iniciar() {
    if (!raiz || !codigo) return;
    const r = await post("dados");
    if (!r.ok) {
        if (r.status === 404) return telaFim("Link inválido ou expirado", "Este link de cotação não está mais disponível. Peça um novo link ao comprador.");
        if (r.status === 429) return telaFim("Muitas tentativas", "Foram feitas muitas tentativas seguidas. Aguarde e tente de novo mais tarde.");
        return telaFim("Indisponível no momento", (r.dados && r.dados.message) || "Não foi possível abrir a cotação agora. Tente de novo em alguns minutos.");
    }
    d = r.dados;
    formulario = d.formulario || "";
    montar();
}

iniciar();
