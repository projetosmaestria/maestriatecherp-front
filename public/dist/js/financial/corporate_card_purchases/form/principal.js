import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto } from "../../../helpers/buscas/financeiro.js";
import { escapar, competenciaBr, seloSituacao } from "../utils/listagem.js";
import { situacaoParcela, linksComprovantes } from "../utils/detalhe.js";
import { avisarComLista, excluirCompras } from "../utils/acoes.js";

/*
 * Compra no cartão corporativo (lançar, editar, visualizar). A cada mudança de cartão, portador, data, valor ou
 * parcelas a API simula (POST /cartao_corporativo/compras/simular) em que fatura cai cada parcela e mostra o limite do
 * cartão e do portador: acima do limite o cartão só avisa (pede confirmação ao gravar) ou bloqueia (409 da API).
 * Na edição, parcela em fatura fechada ou paga trava valor, data, parcelas e cartão; compra vinda de nota de entrada
 * só muda portador, descrição e classificação. Comprovantes (prestação de contas) em PDF ou imagem até 5 MB.
 */

let alterado = false;
let registro = null;
let cartaoAtual = null;
let simulacao = null;
let pendentes = []; // comprovantes escolhidos antes de lançar (create)
const base = () => window.base_url || "";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const hoje = () => new Date().toLocaleDateString("sv-SE");
const TAMANHO_MAX = 5 * 1024 * 1024;

function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const valorTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- cartão e portadores ----------

async function carregarCartoes() {
    const r = await api_requisicao("GET", "/cartao_corporativo/?limit=-1");
    const lista = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    const $sel = $("#cartao");
    lista.forEach((c) => {
        const op = new Option(`${c.descricao}${c.final ? ` • final ${c.final}` : ""}${c.ativo === "N" ? " (inativo)" : ""}`, c.id);
        if (c.ativo === "N") op.disabled = true;
        $sel.append(op);
    });
    if (!lista.length) $("#ajuda_cartao").html('Nenhum cartão cadastrado. Cadastre em <a href="' + base() + '/financial/corporate_cards">Cartões</a>.');
}

/** Lê o cartão (portadores, plano padrão) e monta o select de portador. */
async function escolherCartao(id, { portador = "", sugerirPlano = false } = {}) {
    cartaoAtual = null;
    const $p = $("#portador").empty().append(new Option("Sem portador", ""));
    if (!id) return mostrarAjudaCartao();
    const r = await api_requisicao("GET", `/cartao_corporativo/${id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar o cartão");
    cartaoAtual = r.dados;
    (cartaoAtual.portadores || []).forEach((p) => {
        const op = new Option(`${p.nome || `Colaborador ${p.colaborador}`} (${p.titular === "S" ? "titular" : "adicional"}${p.final ? ` • ${p.final}` : ""})${p.ativo === "N" ? " — inativo" : ""}`, p.id);
        if (p.ativo === "N" && String(p.id) !== String(portador)) op.disabled = true;
        $p.append(op);
    });
    $p.val(String(portador || ""));
    if ($p.val() === null) $p.val("");
    // Sugestão do titular quando o cartão tem um só portador ativo
    const ativos = (cartaoAtual.portadores || []).filter((p) => p.ativo !== "N");
    if (!portador && ativos.length === 1 && !registro) $p.val(String(ativos[0].id));
    if (sugerirPlano && !$("#plano").val() && Number(cartaoAtual.plano_compras) > 0) await preencherPlano(cartaoAtual.plano_compras);
    if (sugerirPlano && !$("#centro").val() && Number(cartaoAtual.centro_custo) > 0) await preencherCentro(cartaoAtual.centro_custo);
    mostrarAjudaCartao();
}

function mostrarAjudaCartao() {
    const c = cartaoAtual;
    if (!c) return $("#ajuda_cartao").text("");
    $("#ajuda_cartao").text(`Fecha dia ${c.dia_fechamento} e vence dia ${c.dia_vencimento}.${c.comprovante_obrigatorio === "S" ? " Exige comprovante." : ""}${c.limite_acao === "B" ? " Bloqueia compra acima do limite." : ""}`);
    avisarComprovante();
}

// ---------- campos de busca ----------

async function preencherPlano(codigo) {
    if (!Number(codigo)) { $("#plano").val(""); $("#plano_texto").val(""); return; }
    const r = await api_requisicao("GET", `/plano_financeiro/${codigo}`);
    $("#plano").val(codigo);
    $("#plano_texto").val(r.ok ? textoPlanoFinanceiro(r.dados) : String(codigo));
}
async function preencherCentro(codigo) {
    if (!Number(codigo)) { $("#centro").val(""); $("#centro_texto").val(""); return; }
    const r = await api_requisicao("GET", `/centro_custo/${codigo}`);
    $("#centro").val(codigo);
    $("#centro_texto").val(r.ok ? textoCentroCusto(r.dados) : String(codigo));
}
async function preencherProjeto(codigo) {
    if (!Number(codigo)) { $("#projeto").val(""); $("#projeto_texto").val(""); return; }
    const r = await api_requisicao("GET", `/projeto/${codigo}`);
    $("#projeto").val(codigo);
    $("#projeto_texto").val(r.ok ? textoProjeto(r.dados) : String(codigo));
}
async function preencherFornecedor(codigo) {
    if (!Number(codigo)) { $("#fornecedor").val(""); $("#fornecedor_texto").val(""); return; }
    const r = await api_requisicao("GET", `/fornecedor/${codigo}`);
    $("#fornecedor").val(codigo);
    $("#fornecedor_texto").val(r.ok ? textoFornecedor(r.dados) : String(codigo));
}

function ligarBusca(botao, campo, texto, config, formatar) {
    $(`${botao}, ${texto}`).on("click", function () {
        if ($(texto).is(":disabled") || $(botao).is(":disabled")) return;
        abrirBusca({
            ...config,
            aoSelecionar: (r) => { $(campo).val(r.codigo ?? r.id_projeto); $(texto).val(formatar(r)).removeClass("is-invalid"); alterado = true; },
            aoLimpar: () => { $(campo).val(""); $(texto).val(""); alterado = true; },
            temValor: () => !!$(campo).val(),
        });
    });
}

function ligarBuscas() {
    ligarBusca("#btnBuscarPlano", "#plano", "#plano_texto", { ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro da compra" }), params: { ativo: "S", tipo: "O" } }, textoPlanoFinanceiro);
    ligarBusca("#btnBuscarCentro", "#centro", "#centro_texto", configBuscaCentroCusto(), textoCentroCusto);
    ligarBusca("#btnBuscarProjeto", "#projeto", "#projeto_texto", configBuscaProjeto(), textoProjeto);
}

// ---------- simulação: parcelas e limite ----------

function coletar() {
    return {
        cartao: $("#cartao").val() || "",
        portador: $("#portador").val() || "",
        data: $("#data").val() || "",
        fornecedor: $("#fornecedor").val() || "",
        descricao: String($("#descricao").val() || "").trim(),
        documento: String($("#documento").val() || "").trim(),
        valor: numeroDigitado($("#valor").val()),
        parcelas: Number($("#parcelas").val()) || 1,
        plano: $("#plano").val() || "",
        centro: $("#centro").val() || "",
        projeto: $("#projeto").val() || "",
        observacao: String($("#observacao").val() || "").trim(),
    };
}

function barra(rotulo, l) {
    if (!l || !(Number(l.limite) > 0)) return "";
    const pct = Math.max(0, Math.min(100, (Number(l.usado) / Number(l.limite)) * 100));
    const cor = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warning" : "bg-success";
    return `<div class="mb-2">
        <div class="d-flex justify-content-between small"><b>${rotulo}</b><span>Disponível <b class="${l.disponivel < 0 ? "text-danger" : ""}">${moeda(l.disponivel)}</b></span></div>
        <div class="progress" style="height:8px" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar ${cor}" style="width:${pct}%"></div></div>
        <div class="grid-subtitulo">Limite ${moeda(l.limite)} · usado ${moeda(l.usado)}</div>
    </div>`;
}

function desenharSimulacao(s, d) {
    simulacao = s;
    const parcelas = s && Array.isArray(s.parcelas) ? s.parcelas : [];
    if (!parcelas.length) {
        $("#painel_parcelas").html('<p class="text-muted small">Escolha o cartão, a data e o valor para ver em que fatura cai cada parcela.</p>');
    } else {
        $("#painel_parcelas").html(`
            <div class="table-responsive"><table class="table table-sm mb-2">
                <thead><tr><th>Parcela</th><th>Fatura</th><th>Vence</th><th class="text-right">Valor</th></tr></thead>
                <tbody>${parcelas.map((p) => `<tr>
                    <td>${p.parcelas > 1 ? `${p.parcela}/${p.parcelas}` : "Única"}</td>
                    <td>${competenciaBr(p.competencia)}${p.fatura_fechada ? ' <span class="badge badge-warning" title="A fatura desta competência já está fechada: a parcela entra na próxima fatura aberta">vai para a próxima</span>' : ""}</td>
                    <td>${dataBr(p.vencimento)}</td>
                    <td class="text-right text-nowrap">${moeda(p.valor)}</td></tr>`).join("")}</tbody>
            </table></div>`);
    }
    const l = s && s.limite;
    $("#painel_limite").html(l ? `${barra("Limite do cartão", l)}${l.portador ? barra("Limite do portador", l.portador) : ""}`
        + (l && !(Number(l.limite) > 0) ? '<p class="text-muted small mb-2">Cartão sem limite cadastrado.</p>' : "") : "");
    const avisos = s && Array.isArray(s.avisos) ? s.avisos : [];
    $("#avisos_simulacao").toggleClass("d-none", !avisos.length)
        .html(avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}${/limite/.test(a) ? (s.bloqueia ? " <b>Este cartão bloqueia a compra.</b>" : " O cartão só avisa: dá para gravar confirmando.") : ""}</div>`).join(""));
}

let temporizador = null;
let sequencia = 0;
function simular() {
    clearTimeout(temporizador);
    temporizador = setTimeout(async () => {
        const d = coletar();
        if (!d.cartao) return desenharSimulacao(null, d);
        const minha = ++sequencia;
        const corpo = { cartao: d.cartao, portador: d.portador, data: d.data, valor: d.valor, parcelas: d.parcelas };
        if (registro) corpo.compra = registro.id;
        // fetch direto (sem o spinner da tela): a simulação roda a cada digitação
        const r = await fetch(api_url + "/cartao_corporativo/compras/simular", { method: "POST", headers, body: JSON.stringify(corpo) })
            .then(async (x) => ({ ok: x.ok, dados: await x.json().catch(() => null) })).catch(() => ({ ok: false }));
        if (minha !== sequencia) return;
        desenharSimulacao(r.ok ? r.dados : null, d);
    }, 400);
}

// ---------- comprovantes ----------

function avisarComprovante() {
    const exige = cartaoAtual && cartaoAtual.comprovante_obrigatorio === "S";
    const tem = (registro && registro.anexos && registro.anexos.length) || pendentes.length;
    $("#aviso_comprovante").toggleClass("d-none", !(exige && !tem))
        .html('<i class="fas fa-exclamation-triangle mr-1"></i>Este cartão exige comprovante: a fatura só fecha com o comprovante de todas as compras.');
}

function desenharComprovantes() {
    const $l = $("#lista_comprovantes").empty();
    const podeMexer = $("#btn_salvar").length > 0 || $("#btn_excluir").length > 0;
    if (registro) {
        (registro.anexos || []).forEach((a) => $l.append(`<li class="d-flex align-items-center justify-content-between py-1 border-bottom" style="gap:.5rem">
            <span>${linksComprovantes(registro.id, [a])} <span class="grid-subtitulo">· ${(a.tamanho / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB · ${dataBr(a.criado_em)}</span></span>
            ${podeMexer ? `<button type="button" class="btn btn-sm btn-light border btn-remover-anexo" data-anexo="${a.id}" title="Remover comprovante"><i class="fas fa-times"></i></button>` : ""}</li>`));
    }
    pendentes.forEach((a, i) => $l.append(`<li class="d-flex align-items-center justify-content-between py-1 border-bottom" style="gap:.5rem">
        <span><i class="fas fa-paperclip mr-1"></i>${escapar(a.nome)} <span class="grid-subtitulo">· anexado ao lançar</span></span>
        <button type="button" class="btn btn-sm btn-light border btn-remover-pendente" data-indice="${i}" title="Tirar da lista"><i class="fas fa-times"></i></button></li>`));
    if (!$l.children().length) $l.append('<li class="text-muted small">Nenhum comprovante anexado.</li>');
    avisarComprovante();
}

function escolherArquivo() {
    return new Promise((resolve) => {
        const $input = $('<input type="file" accept="application/pdf,image/*" class="d-none">').appendTo("body");
        $input.on("change", () => {
            const arquivo = $input[0].files[0];
            $input.remove();
            if (!arquivo) return resolve(null);
            if (arquivo.size > TAMANHO_MAX) {
                Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "O comprovante pode ter até 5 MB (PDF ou imagem)." });
                return resolve(null);
            }
            const leitor = new FileReader();
            leitor.onload = () => resolve({ nome: arquivo.name, conteudo: String(leitor.result).replace(/^data:[^,]*,/, "") });
            leitor.onerror = () => resolve(null);
            leitor.readAsDataURL(arquivo);
        });
        $input.trigger("click");
    });
}

async function enviarComprovante(compra, arquivo) {
    const r = await api_requisicao("POST", `/cartao_corporativo/compras/${compra}/comprovantes`, arquivo);
    if (!r.ok) avisarErroApi(r, `Não foi possível anexar ${arquivo.nome}`);
    return r.ok;
}

async function anexar() {
    const arquivo = await escolherArquivo();
    if (!arquivo) return;
    if (!registro) {
        pendentes.push(arquivo);
        alterado = true;
        return desenharComprovantes();
    }
    if (await enviarComprovante(registro.id, arquivo)) {
        toastr["success"](`Comprovante "${escapar(arquivo.nome)}" anexado.`, "Sucesso");
        await recarregarRegistro();
    }
}

async function removerAnexo(anexo) {
    const a = (registro.anexos || []).find((x) => String(x.id) === String(anexo));
    const ok = await Swal.fire({
        icon: "warning", title: "Remover comprovante", text: `Remover "${a ? a.nome : "o comprovante"}" da compra?`,
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/cartao_corporativo/compras/${registro.id}/comprovantes/${anexo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível remover o comprovante");
    toastr["success"]("Comprovante removido.", "Sucesso");
    await recarregarRegistro();
}

async function recarregarRegistro() {
    const r = await api_requisicao("GET", `/cartao_corporativo/compras/${registro.id}`);
    if (r.ok) { registro = r.dados; desenharComprovantes(); }
}

// ---------- gravação ----------

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const p = [];
    if (!d.cartao) p.push({ campo: "#cartao", texto: "Cartão" });
    if (!d.data) p.push({ campo: "#data", texto: "Data da compra" });
    if (!d.descricao) p.push({ campo: "#descricao", texto: "Descrição (o que foi comprado)" });
    if (!(d.valor > 0)) p.push({ campo: "#valor", texto: "Valor (maior que zero; estorno é lançado na fatura)" });
    else if (d.valor > 99999999.99) p.push({ campo: "#valor", texto: "Valor (até 99.999.999,99)" });
    if (!d.plano) p.push({ campo: "#plano_texto", texto: "Plano financeiro" });
    if (!p.length) return true;
    p.forEach((x) => $(x.campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>` })
        .then(() => $(p[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;
    const dados = coletar();
    // Acima do limite num cartão que só avisa: confirma antes (o que bloqueia, a API recusa com 409)
    if (simulacao && simulacao.acima && !simulacao.bloqueia) {
        const ok = await Swal.fire({
            icon: "question", title: "Compra acima do limite",
            html: `<ul class="text-left">${simulacao.avisos.filter((a) => /limite/.test(a)).map((a) => `<li>${escapar(a)}</li>`).join("")}</ul><p class="mb-0">Este cartão só avisa. Gravar mesmo assim?</p>`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit"
        ? await api_requisicao("PUT", `/cartao_corporativo/compras/${registro.id}`, dados)
        : await api_requisicao("POST", "/cartao_corporativo/compras", dados);
    $botao.prop("disabled", false).html(`<i class="fas fa-save mr-1"></i> ${modo === "edit" ? "Salvar" : "Lançar compra"}`);
    if (!r.ok) {
        // 409 (limite que bloqueia, parcela em fatura fechada) e 422 com a lista; os dados continuam na tela
        await avisarComLista(r, "Não foi possível gravar a compra");
        return;
    }
    const id = r.dados.id;
    for (const arquivo of pendentes) await enviarComprovante(id, arquivo);
    pendentes = [];
    alterado = false;
    const parcelas = (r.dados.parcelas || []).length;
    toastr["success"](modo === "edit" ? "Compra atualizada." : `Compra ${id} lançada${parcelas > 1 ? ` em ${parcelas} parcelas` : ""}.`, "Sucesso");
    (r.dados.avisos || []).forEach((a) => toastr["warning"](a));
    setTimeout(() => (location.href = `${base()}/financial/corporate_card_purchases/view/${id}`), 800);
}

async function excluir() {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir compra",
        html: `Excluir a compra ${escapar(registro.id)} (${escapar(registro.descricao)}, ${moeda(registro.valor)})? As parcelas saem junto do contas a pagar.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    if (await excluirCompras([registro.id])) setTimeout(() => (location.href = `${base()}/financial/corporate_card_purchases`), 600);
}

// ---------- carregar ----------

async function carregar(modo) {
    const r = await api_requisicao("GET", `/cartao_corporativo/compras/${$("#id").val()}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Compra não encontrada." }, "Compra não disponível");
        location.href = `${base()}/financial/corporate_card_purchases`;
        return false;
    }
    const d = registro = r.dados;
    $("#cartao").val(String(d.cartao));
    if ($("#cartao").val() === null) $("#cartao").append(new Option(d.cartao_dados ? d.cartao_dados.descricao : `Cartão ${d.cartao}`, d.cartao)).val(String(d.cartao));
    await escolherCartao(d.cartao, { portador: d.portador || "" });
    $("#data").val(d.data);
    $("#descricao").val(d.descricao);
    $("#documento").val(d.documento || "");
    $("#valor").val(valorTexto(d.valor));
    $("#parcelas").val(String(d.qtd_parcelas || 1));
    $("#observacao").val(d.observacao || "");
    await Promise.all([preencherFornecedor(d.fornecedor), preencherPlano(d.plano), preencherCentro(d.centro), preencherProjeto(d.projeto)]);

    const selos = [];
    const situacoes = new Set((d.parcelas || []).map((p) => (Number(p.valor_pago) > 0 ? "paga" : p.situacao_fatura === "F" || Number(p.agrupado) > 0 ? "fechada" : "aberta")));
    if (situacoes.size === 1) selos.push(seloSituacao([...situacoes][0]));
    if (d.origem === "N") selos.push('<span class="badge badge-primary">Nota de entrada / título</span>');
    if (d.origem === "A") selos.push('<span class="badge badge-dark">Arquivo da fatura</span>');
    $("#selos_compra").html(selos.join(" "));

    // Parcelas gravadas (com a situação de cada uma) no lugar da simulação, na visualização
    if (modo === "view") {
        $("#painel_parcelas").html(`<div class="table-responsive"><table class="table table-sm mb-2">
            <thead><tr><th>Parcela</th><th>Fatura</th><th>Vence</th><th class="text-right">Valor</th><th>Situação</th><th>Título</th></tr></thead>
            <tbody>${(d.parcelas || []).map((p) => `<tr><td>${p.parcelas > 1 ? `${p.parcela}/${p.parcelas}` : "Única"}</td>
                <td><a href="${base()}/financial/corporate_card_invoices/view/${escapar(p.fatura)}">${competenciaBr(p.competencia)}</a></td><td>${dataBr(p.vencimento)}</td>
                <td class="text-right text-nowrap">${moeda(p.valor)}</td><td>${situacaoParcela(p)}</td><td class="grid-numero">${escapar(p.titulo || "")}</td></tr>`).join("")}</tbody>
        </table></div>`);
        const lim = await api_requisicao("GET", `/cartao_corporativo/${d.cartao}/limite${d.portador ? `?portador=${d.portador}` : ""}`);
        if (lim.ok) $("#painel_limite").html(`${barra("Limite do cartão", lim.dados)}${lim.dados.portador ? barra("Limite do portador", lim.dados.portador) : ""}`);
    }

    // Travas da edição (a API confere de novo)
    if (modo === "edit") {
        const travadas = (d.parcelas || []).filter((p) => !p.aberta);
        if (d.origem === "N") {
            $(".campo-financeiro, #documento, #btnBuscarFornecedor").prop("disabled", true);
            $("#aviso_travada").removeClass("d-none").html('<i class="fas fa-lock mr-1"></i>Compra vinda de nota de entrada ou de título do contas a pagar: valor, data, parcelas, cartão e loja vêm do documento de origem. Aqui mudam portador, descrição e classificação.');
        } else if (travadas.length) {
            $(".campo-financeiro").prop("disabled", true);
            $("#aviso_travada").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>Há parcela em fatura fechada ou paga (${travadas.map((p) => competenciaBr(p.competencia)).join(", ")}): valor, data, parcelas e cartão não mudam. Para corrigir, lance um estorno/crédito na fatura aberta.`);
        }
    }
    desenharComprovantes();
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarCartoes();
        if (modo !== "view") ligarBuscas();
        $("#btnBuscarFornecedor, #fornecedor_texto").on("click", () => {
            if (modo === "view" || $("#btnBuscarFornecedor").is(":disabled")) return;
            buscarFornecedor({
                titulo: "Loja da compra",
                aoSelecionar: (f) => { $("#fornecedor").val(f.codigo); $("#fornecedor_texto").val(textoFornecedor(f)); alterado = true; },
                aoLimpar: () => { $("#fornecedor").val(""); $("#fornecedor_texto").val(""); alterado = true; },
                temValor: () => !!$("#fornecedor").val(),
            });
        });
        $("#btnAnexar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) anexar(); });
        $("#lista_comprovantes").on("click", ".btn-remover-anexo", function () { removerAnexo($(this).data("anexo")); });
        $("#lista_comprovantes").on("click", ".btn-remover-pendente", function () { pendentes.splice(Number($(this).data("indice")), 1); desenharComprovantes(); });

        if (modo !== "create") {
            if (!(await carregar(modo))) return;
            iniciarHistorico({ tabela: "cartao_compra", registroId: $("#id").val() });
        }
        if (modo === "view") {
            $("#btn_excluir").on("click", function () { if (!$(this).is("[data-sem-permissao]")) excluir(); });
            return;
        }

        if (modo === "create") {
            $("#data").val(hoje());
            const inicial = $("#form-cadastro").data("cartao-inicial");
            if (inicial) $("#cartao").val(String(inicial));
            // Um cartão só: já escolhido
            const ativos = $("#cartao option").filter((i, o) => o.value && !o.disabled);
            if (!$("#cartao").val() && ativos.length === 1) $("#cartao").val(ativos[0].value);
            if ($("#cartao").val()) await escolherCartao($("#cartao").val(), { sugerirPlano: true });
            desenharComprovantes();
        }

        $("#cartao").on("change", async () => { await escolherCartao($("#cartao").val(), { sugerirPlano: true }); simular(); });
        $("#portador, #data, #parcelas").on("change", simular);
        $("#valor").on("input", simular).on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        simular();
        alterado = false;
        $(modo === "create" && !$("#cartao").val() ? "#cartao" : "#descricao").trigger("focus");
    });
}
