import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { efetuar, estornar, excluir, imprimir } from "../utils/acoes.js";

/*
 * Formulário do desconto de duplicatas (CadDescDuplicatas.pas do desktop), um módulo para os três modos:
 *   novo / editar: dados do desconto, escolha dos títulos (busca, tipo de recebimento, período, só marcados), juros por título
 *                  (valor ou %) ou pelo % mensal aplicado aos marcados, IOF/contrato/documento, planos, centros e fornecedor;
 *   ver: tudo só leitura, com os pagamentos gerados e as ações (editar, efetuar, estornar, excluir, borderô, relatório).
 * Totais como o desktop: dinheiro = duplicatas − juros − IOF − contrato − documento. A API confere tudo de novo.
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const r4 = (v) => Math.round((Number(v) || 0) * 10000) / 10000;
const numero = (s) => { const l = String(s ?? "").trim().replace(/[^\d,.-]/g, ""); if (!l) return 0; return parseFloat(l.includes(",") ? l.replace(/\./g, "").replace(",", ".") : l) || 0; };
const fmt = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dias = (venc, data) => Math.trunc((Date.parse(`${venc}T00:00:00Z`) - Date.parse(`${data}T00:00:00Z`)) / 86400000) || 0;

let modo = "novo";
let id = 0;
let detalhe = null;
let alterado = false;
const titulos = new Map();     // codigo -> título (com marcado, valor_juros, percentual)
let visiveis = [];              // códigos da última pesquisa

// ---------- campos de busca (planos, centros, fornecedor, conta) ----------

const textoConta = (c) => `${c.codigo} - ${c.nome}${c.agencia ? ` (ag. ${c.agencia}${c.conta_corrente ? `, c/c ${c.conta_corrente}` : ""})` : ""}`;
const BUSCAS = {
    conta: { titulo: "Conta do banco", endpoint: "/desconto_duplicata/contas", placeholder: "Nome, agência, conta ou código",
        item: (c) => ({ titulo: c.nome, subtitulo: [c.banco && `Banco ${c.banco}`, c.agencia && `Ag. ${c.agencia}`, c.conta_corrente && `C/C ${c.conta_corrente}`].filter(Boolean).join(" · "), detalhes: [{ icone: "fa-building", texto: c.empresa }, { icone: "fa-hashtag", texto: `cód. ${c.codigo}` }] }),
        texto: textoConta },
    plano: { ...configBuscaPlanoFinanceiro(), params: { ativo: "S", tipo: "O" }, texto: textoPlanoFinanceiro },
    centro: { ...configBuscaCentroCusto(), texto: textoCentroCusto },
    fornecedor: { ...configBuscaFornecedor({ titulo: "Fornecedor (o banco)" }), texto: textoFornecedor },
};

function campoBusca(idCampo, rotulo, tipo, { obrigatorio = false, col = "col-md-6", ajuda = "" } = {}) {
    return `
        <div class="form-group ${col}" data-grupo="${idCampo}">
            <label for="${idCampo}_texto" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
            <div class="input-group">
                <input type="hidden" id="${idCampo}">
                <input type="text" id="${idCampo}_texto" class="form-control" readonly placeholder="${obrigatorio ? "Clique para escolher" : "Opcional"}" data-busca="${tipo}" data-campo="${idCampo}">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="${tipo}" data-campo="${idCampo}" aria-label="Buscar ${escapar(rotulo)}"><i class="fas fa-search"></i></button></div>
            </div>
            ${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
        </div>`;
}
function definir(idCampo, valor, texto) {
    $(`#${idCampo}`).val(valor || "");
    $(`#${idCampo}_texto`).val(valor ? texto || String(valor) : "").removeClass("is-invalid");
}
const valorCampo = (idCampo) => Number($(`#${idCampo}`).val()) || 0;

function ligarBuscas() {
    $(document).on("click", "[data-busca]", function () {
        if (modo === "ver") return;
        const $g = $(this).closest("[data-grupo]");
        if ($g.hasClass("desabilitado")) return;
        const tipo = $(this).data("busca");
        const campo = $(this).data("campo");
        const cfg = BUSCAS[tipo];
        abrirBusca({
            ...cfg,
            aoSelecionar: (r) => { definir(campo, r.codigo, cfg.texto(r)); alterado = true; },
            aoLimpar: () => { definir(campo, "", ""); alterado = true; },
            temValor: () => !!$(`#${campo}`).val(),
        });
    });
}

// ---------- títulos ----------

const dataDesconto = () => $("#data_desconto").val() || hojeIso();

function totais() {
    const marcados = [...titulos.values()].filter((t) => t.marcado);
    const duplicatas = r2(marcados.reduce((s, t) => s + t.valor, 0));
    const juros = r2(marcados.reduce((s, t) => s + (t.valor_juros || 0), 0));
    const iof = r2(numero($("#valor_iof").val()));
    const contrato = r2(numero($("#valor_contrato").val()));
    const documento = r2(numero($("#valor_documento").val()));
    return { marcados, duplicatas, juros, iof, contrato, documento, dinheiro: r2(duplicatas - juros - iof - contrato - documento) };
}

function atualizarTotais() {
    const t = totais();
    $("#v_duplicatas").val(fmt(t.duplicatas));
    $("#v_juros").val(fmt(t.juros));
    $("#v_perc_juros").text(t.duplicatas > 0 ? `(${fmt((t.juros / t.duplicatas) * 100, 4)}%)` : "");
    $("#v_dinheiro").val(fmt(t.dinheiro)).toggleClass("is-invalid", t.marcados.length > 0 && t.dinheiro <= 0);
    $("#resumo_titulos").text(`${t.marcados.length} título(s) marcado(s) · ${moeda(t.duplicatas)} · juros ${moeda(t.juros)}`);
    // Plano/centro/fornecedor só valem com o valor (como o desktop, que desabilitava os campos)
    const habilitar = (campo, sim) => {
        $(`[data-grupo=${campo}]`).toggleClass("desabilitado", !sim).find("input, button").prop("disabled", !sim || modo === "ver");
        if (!sim && modo !== "ver") definir(campo, "", "");
    };
    habilitar("plano_juros", t.juros > 0);
    habilitar("centro_juros", t.juros > 0);
    habilitar("plano_iof", t.iof > 0);
    habilitar("centro_iof", t.iof > 0);
    habilitar("plano_contrato", t.contrato > 0);
    habilitar("plano_documento", t.documento > 0);
    habilitar("fornecedor", t.juros + t.iof + t.contrato + t.documento > 0);
}

function linhaTitulo(t) {
    const leitura = modo === "ver";
    const situacao = t.data_cancel ? `<span class="badge badge-secondary" title="Desconto cancelado em ${dataBr(t.data_cancel)}">Cancelado ${dataBr(t.data_cancel)}</span>`
        : t.valor_pago > 0 ? `<span class="badge badge-success">Recebido</span>` : "";
    return `<tr data-codigo="${t.codigo}" class="${t.marcado && !leitura ? "table-active" : ""}">
        <td>${leitura ? "" : `<input type="checkbox" class="marcar-titulo" ${t.marcado ? "checked" : ""} aria-label="Marcar o título ${escapar(t.documento)}">`}</td>
        <td><a href="${base()}/financial/receipts/view/${t.codigo}" target="_blank" rel="noopener" class="grid-titulo">${escapar(t.documento || t.codigo)}</a>
            <div class="grid-subtitulo">Título ${t.codigo}${t.bloqueto ? ` · bloqueto ${escapar(t.bloqueto)}` : ""}${t.tipo_nome ? ` · ${escapar(t.tipo_nome)}` : ""}</div></td>
        <td>${escapar(t.cliente_nome || "")}</td>
        <td class="text-nowrap">${dataBr(t.vencimento)}</td>
        <td class="text-right">${dias(t.vencimento, dataDesconto())}</td>
        <td class="text-right grid-numero">${fmt(t.valor)}</td>
        <td class="text-right">${leitura ? fmt(t.percentual, 4) : `<input type="text" class="form-control form-control-sm text-right perc-titulo" value="${fmt(t.percentual, 4)}" ${t.marcado ? "" : "disabled"} inputmode="decimal">`}</td>
        <td class="text-right">${leitura ? fmt(t.valor_juros) : `<input type="text" class="form-control form-control-sm text-right juros-titulo" value="${fmt(t.valor_juros)}" ${t.marcado ? "" : "disabled"} inputmode="decimal">`}</td>
        <td class="col-situacao-titulo">${situacao}</td>
    </tr>`;
}

function desenharTitulos() {
    const soMarcados = $("#t_so_marcados").is(":checked");
    const marcados = [...titulos.values()].filter((t) => t.marcado).map((t) => t.codigo);
    const codigos = modo === "ver" ? [...titulos.keys()] : soMarcados ? marcados : [...new Set([...marcados, ...visiveis])];
    const lista = codigos.map((c) => titulos.get(c)).filter(Boolean).sort((a, b) => (a.vencimento > b.vencimento ? 1 : a.vencimento < b.vencimento ? -1 : a.codigo - b.codigo));
    $("#tabela_titulos tbody").html(lista.length ? lista.map(linhaTitulo).join("") : `<tr><td colspan="9" class="text-muted">${modo === "ver" ? "Desconto sem títulos." : "Nenhum título disponível com estes filtros."}</td></tr>`);
    $("#marcar_todos").prop("checked", lista.length > 0 && lista.every((t) => t.marcado));
    atualizarTotais();
}

let pedido = 0;
async function pesquisar() {
    if (modo === "ver") return;
    const meu = ++pedido;
    const r = await api_get("/desconto_duplicata/titulos", {
        data_desconto: dataDesconto(), desconto: id || "", texto: $("#t_texto").val().trim(), tipo_recebimento: $("#t_tipo").val() || "",
        campo_data: $("#t_campo_data").val(), data_inicial: $("#t_data_inicial").val() || "", data_final: $("#t_data_final").val() || "",
    }).catch(() => null);
    if (meu !== pedido) return;
    if (!r || !Array.isArray(r.data)) { toastr["error"]("Não foi possível carregar os títulos."); return; }
    visiveis = r.data.map((t) => t.codigo);
    for (const t of r.data) {
        const atual = titulos.get(t.codigo);
        titulos.set(t.codigo, atual ? { ...t, marcado: atual.marcado, valor_juros: atual.valor_juros, percentual: atual.percentual } : { ...t, marcado: t.no_desconto });
    }
    if (r.mais) toastr["info"]("Há mais títulos do que os 3.000 mostrados: refine a busca ou o período.");
    desenharTitulos();
}

// ---------- carga ----------

async function carregarListas() {
    const [empresas, tipos, padroes] = await Promise.all([
        api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null),
        api_get("/tipo_recebimento/", { ativo: "S", limit: 300, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/desconto_duplicata/padroes").catch(() => null),
    ]);
    const le = empresas && Array.isArray(empresas.data) ? empresas.data : [];
    $("#filial").html('<option value="">Selecione</option>' + le.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.nome_reduz || e.razao_social}`)}</option>`).join(""));
    const lt = tipos && Array.isArray(tipos.data) ? tipos.data : [];
    $("#t_tipo").append(lt.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join(""));
    return padroes || {};
}

function preencher(d) {
    $("#codigo").val(d.codigo);
    $("#data_cadastro").val(d.data_cadastro);
    $("#data_desconto").val(d.data_desconto);
    $("#situacao").val(d.situacao_descricao + (d.data_efetivacao ? ` em ${dataBr(d.data_efetivacao)}` : ""));
    if (d.filial && !$(`#filial option[value="${d.filial}"]`).length) $("#filial").append(`<option value="${d.filial}">${escapar(`${d.filial} - ${d.empresa_nome || ""}`)}</option>`);
    $("#filial").val(String(d.filial || ""));
    $("#historico").val(d.historico);
    definir("conta", d.conta, `${d.conta} - ${d.conta_nome || ""}`);
    ["valor_iof", "valor_contrato", "valor_documento"].forEach((c) => $(`#${c}`).val(d[c] ? fmt(d[c]) : ""));
    const nomeDe = (c, n) => (c ? `${c} - ${n || ""}` : "");
    definir("plano_dinheiro", d.plano_dinheiro, nomeDe(d.plano_dinheiro, d.plano_dinheiro_nome));
    definir("plano_juros", d.plano_juros, nomeDe(d.plano_juros, d.plano_juros_nome));
    definir("plano_iof", d.plano_iof, nomeDe(d.plano_iof, d.plano_iof_nome));
    definir("plano_contrato", d.plano_contrato, nomeDe(d.plano_contrato, d.plano_contrato_nome));
    definir("plano_documento", d.plano_documento, nomeDe(d.plano_documento, d.plano_documento_nome));
    definir("centro", d.centro, nomeDe(d.centro, d.centro_nome));
    definir("centro_juros", d.centro_juros, nomeDe(d.centro_juros, d.centro_juros_nome));
    definir("centro_iof", d.centro_iof, nomeDe(d.centro_iof, d.centro_iof_nome));
    definir("fornecedor", d.fornecedor, nomeDe(d.fornecedor, d.fornecedor_nome));
    for (const t of d.titulos) titulos.set(t.codigo, { ...t, marcado: !t.data_cancel || modo === "ver" });
    if (d.pagamentos && d.pagamentos.length) {
        $("#card_pagamentos").removeClass("d-none");
        $("#lista_pagamentos").html(`<table class="table table-sm grid-padrao mb-0"><thead><tr><th>Encargo</th><th>Título a pagar</th><th>Pago em</th><th class="text-right">Valor</th></tr></thead><tbody>${
            d.pagamentos.map((p) => `<tr><td>${escapar(p.tipo)}</td><td>${p.existe ? `<a href="${base()}/financial/payments/view/${p.codigo}" target="_blank" rel="noopener">${p.codigo}</a>` : `${p.codigo} <span class="badge badge-warning">excluído</span>`}</td><td>${dataBr(p.data_pagamento)}</td><td class="text-right grid-numero">${moeda(p.valor)}</td></tr>`).join("")}</tbody></table>`);
    }
}

function montarAcoes() {
    const d = detalhe;
    if (modo === "ver") {
        // permissao: ação do data-aviso-* (o relatório usa a mesma do borderô, 129.07)
        const botao = (acao, icone, texto, classe = "btn-light border", permissao = acao) => {
            const aviso = avisoPermissao(permissao);
            return `<button type="button" class="btn ${classe}" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-form="${acao}"`}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
        };
        $("#acoes_topo").html(`${botao("imprimir", "fa-file-pdf", "Borderô", "btn-outline-secondary")} ${botao("relatorio", "fa-list", "Relatório", "btn-outline-secondary", "imprimir")}`);
        $("#barra_acoes").html(`
            <a href="${base()}/financial/bill_discounts" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            ${d.pode.excluir ? botao("excluir", "fa-trash-alt", "Excluir", "btn-outline-danger") : ""}
            ${d.pode.estornar ? botao("estornar", "fa-undo", "Estornar") : ""}
            ${d.pode.efetuar ? botao("efetuar", "fa-check-double", "Efetuar desconto", "btn-success") : ""}
            ${d.pode.alterar ? `<a ${linkPermitido(`${base()}/financial/bill_discounts/edit/${d.codigo}`, "alterar")} class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>` : ""}`);
    } else {
        $("#barra_acoes").html(`
            <a href="${base()}/financial/bill_discounts${id ? `/view/${id}` : ""}" class="btn btn-outline-secondary" id="btnCancelar">Cancelar</a>
            <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>`);
    }
}

// ---------- gravação ----------

function pedidoGravacao() {
    const t = totais();
    return {
        data_desconto: $("#data_desconto").val(), filial: Number($("#filial").val()) || 0, conta: valorCampo("conta"), historico: $("#historico").val().trim(),
        valor_iof: t.iof, valor_contrato: t.contrato, valor_documento: t.documento,
        plano_dinheiro: valorCampo("plano_dinheiro"), plano_juros: valorCampo("plano_juros"), plano_iof: valorCampo("plano_iof"),
        plano_contrato: valorCampo("plano_contrato"), plano_documento: valorCampo("plano_documento"),
        centro: valorCampo("centro"), centro_juros: valorCampo("centro_juros"), centro_iof: valorCampo("centro_iof"), fornecedor: valorCampo("fornecedor"),
        titulos: t.marcados.map((x) => ({ codigo: x.codigo, valor_juros: r2(x.valor_juros) })),
    };
}

function pendencias(p) {
    const t = totais();
    const faltam = [];
    const marcar = (sel, rotulo) => { $(sel).addClass("is-invalid"); faltam.push(rotulo); };
    $(".is-invalid").removeClass("is-invalid");
    if (!p.data_desconto) marcar("#data_desconto", "Data do desconto");
    if (!p.filial) marcar("#filial", "Empresa");
    if (!p.conta) marcar("#conta_texto", "Conta");
    if (!p.historico) marcar("#historico", "Histórico");
    if (!p.titulos.length) faltam.push("ao menos um título");
    if (!p.plano_dinheiro) marcar("#plano_dinheiro_texto", "Plano do dinheiro");
    if (t.juros > 0 && !p.plano_juros) marcar("#plano_juros_texto", "Plano dos juros");
    if (t.iof > 0 && !p.plano_iof) marcar("#plano_iof_texto", "Plano do IOF");
    if (t.contrato > 0 && !p.plano_contrato) marcar("#plano_contrato_texto", "Plano do contrato");
    if (t.documento > 0 && !p.plano_documento) marcar("#plano_documento_texto", "Plano do documento");
    if (t.juros + t.iof + t.contrato + t.documento > 0 && !p.fornecedor) marcar("#fornecedor_texto", "Fornecedor");
    if (p.titulos.length && t.dinheiro <= 0) faltam.push("valor em dinheiro maior que zero");
    return faltam;
}

async function salvar() {
    const p = pedidoGravacao();
    const faltam = pendencias(p);
    if (faltam.length) {
        toastr["warning"](`Preencha: ${faltam.join(", ")}.`);
        $(".is-invalid").first().trigger("focus");
        return;
    }
    const $b = $("#btnSalvar").prop("disabled", true);
    const r = await api_requisicao(id ? "PUT" : "POST", id ? `/desconto_duplicata/${id}` : "/desconto_duplicata", p);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Salvar desconto");
    alterado = false;
    toastr["success"](id ? "Desconto alterado." : `Desconto ${r.dados.codigo} cadastrado.`);
    location.href = `${base()}/financial/bill_discounts/view/${r.dados.codigo}`;
}

// ---------- início ----------

export async function iniciarFormulario(m) {
    modo = m;
    id = Number($(".tela").data("id")) || 0;
    $("#campo_conta").replaceWith(campoBusca("conta", "Conta do banco", "conta", { obrigatorio: true, col: "col-md-6", ajuda: "A conta que recebe o dinheiro do desconto (não pode ser caixa)." }));
    $("#campos_planos").html([
        campoBusca("plano_dinheiro", "Plano do dinheiro (duplicatas)", "plano", { obrigatorio: true }),
        campoBusca("centro", "Centro de custo das duplicatas", "centro"),
        campoBusca("plano_juros", "Plano dos juros", "plano"), campoBusca("centro_juros", "Centro de custo dos juros", "centro"),
        campoBusca("plano_iof", "Plano do IOF", "plano"), campoBusca("centro_iof", "Centro de custo do IOF", "centro"),
        campoBusca("plano_contrato", "Plano do contrato", "plano"), campoBusca("plano_documento", "Plano do documento", "plano"),
        campoBusca("fornecedor", "Fornecedor (o banco)", "fornecedor", { col: "col-12", ajuda: "Obrigatório quando há juros, IOF, contrato ou documento: os pagamentos desses encargos são gerados em nome dele." }),
    ].join(""));
    ligarBuscas();
    const padroes = await carregarListas();
    if (modo === "novo") {
        $("#titulo_tela").text("Novo desconto de duplicatas");
        $("#data_cadastro").val(hojeIso());
        $("#data_desconto").val(hojeIso());
        if (padroes.filial) $("#filial").val(String(padroes.filial));
        if (padroes.tipo_recebimento) $("#t_tipo").val(String(padroes.tipo_recebimento));
    } else {
        const r = await api_requisicao("GET", `/desconto_duplicata/${id}`);
        if (!r.ok) { await avisarErroApi(r, "Desconto de duplicatas"); location.href = `${base()}/financial/bill_discounts`; return; }
        detalhe = r.dados;
        $("#titulo_tela").text(`Desconto de duplicatas nº ${detalhe.codigo}`);
        $("#subtitulo_tela").text(`${detalhe.situacao_descricao} · ${detalhe.conta_nome || ""}${detalhe.fornecedor_nome ? ` · ${detalhe.fornecedor_nome}` : ""}`);
        if (modo === "editar" && detalhe.situacao === "D") {
            await Swal.fire({ icon: "info", title: "Desconto efetuado", text: "Não é possível alterar um desconto efetuado. Estorne o desconto antes.", confirmButtonColor: "#1e1d3f" });
            location.href = `${base()}/financial/bill_discounts/view/${id}`;
            return;
        }
        preencher(detalhe);
        iniciarHistorico({ tabela: "desc_duplic", registroId: id });
    }
    if (modo === "ver") {
        $("#form_desconto").find("input, select, textarea").prop("disabled", true);
        $("#area_escolha").addClass("d-none");
        $("#marcar_todos").addClass("d-none");
        $("[data-busca]").filter("button").addClass("d-none");
    }
    montarAcoes();
    if (modo === "ver") desenharTitulos(); else await pesquisar();

    // Eventos
    let temporizador = null;
    $("#t_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(pesquisar, 400); });
    $("#t_tipo, #t_campo_data, #t_data_inicial, #t_data_final").on("change", pesquisar);
    $("#t_so_marcados").on("change", desenharTitulos);
    $("#data_desconto").on("change", async () => {
        alterado = true;
        await Swal.fire({ icon: "info", title: "Juros", text: "Os juros de cada título dependem da diferença entre o vencimento e a data do desconto. Ao mudar a data do desconto, aplique de novo os juros aos títulos.", confirmButtonColor: "#1e1d3f" });
        await pesquisar();
    });
    $("#tabela_titulos").on("change", ".marcar-titulo", function () {
        const t = titulos.get(Number($(this).closest("tr").data("codigo")));
        t.marcado = $(this).is(":checked");
        alterado = true;
        $(this).closest("tr").toggleClass("table-active", t.marcado).find(".perc-titulo, .juros-titulo").prop("disabled", !t.marcado);
        atualizarTotais();
    });
    $("#marcar_todos").on("change", function () {
        const sim = $(this).is(":checked");
        $("#tabela_titulos tbody tr[data-codigo]").each((_, tr) => { const t = titulos.get(Number($(tr).data("codigo"))); if (t) t.marcado = sim; });
        alterado = true;
        desenharTitulos();
    });
    $("#tabela_titulos").on("change", ".perc-titulo", function () {
        const t = titulos.get(Number($(this).closest("tr").data("codigo")));
        t.percentual = Math.max(r4(numero($(this).val())), 0);
        t.valor_juros = Math.min(r2(t.valor * t.percentual / 100), t.valor);
        $(this).val(fmt(t.percentual, 4)).closest("tr").find(".juros-titulo").val(fmt(t.valor_juros));
        alterado = true;
        atualizarTotais();
    });
    $("#tabela_titulos").on("change", ".juros-titulo", function () {
        const t = titulos.get(Number($(this).closest("tr").data("codigo")));
        t.valor_juros = Math.min(Math.max(r2(numero($(this).val())), 0), t.valor);
        t.percentual = t.valor > 0 ? r4((t.valor_juros / t.valor) * 100) : 0;
        $(this).val(fmt(t.valor_juros)).closest("tr").find(".perc-titulo").val(fmt(t.percentual, 4));
        alterado = true;
        atualizarTotais();
    });
    $("#btnAplicarJuros").on("click", () => {
        const mensal = numero($("#t_mensal").val());
        const marcados = [...titulos.values()].filter((t) => t.marcado);
        if (!marcados.length) return toastr["info"]("Marque os títulos para aplicar o % mensal.");
        for (const t of marcados) {
            t.percentual = r4((mensal / 30) * dias(t.vencimento, dataDesconto()));
            t.valor_juros = Math.min(r2(t.valor * t.percentual / 100), t.valor);
        }
        $("#t_mensal").val(fmt(mensal, 4));
        alterado = true;
        desenharTitulos();
    });
    $(".valor").on("change", function () { const v = r2(numero($(this).val())); $(this).val(v ? fmt(v) : ""); alterado = true; atualizarTotais(); });
    $("#form_desconto").on("change", ".campo-editavel", () => { alterado = true; });
    $(document).on("click", "#btnSalvar", salvar);
    $(document).on("click", "[data-acao-form]", async function () {
        const acao = $(this).data("acao-form");
        const recarregar = () => location.reload();
        if (acao === "efetuar") { if (await efetuar(detalhe)) recarregar(); }
        if (acao === "estornar") { if (await estornar(detalhe)) recarregar(); }
        if (acao === "excluir") { if (await excluir([detalhe.codigo], `o desconto ${detalhe.codigo}`, detalhe.situacao === "D")) location.href = `${base()}/financial/bill_discounts`; }
        if (acao === "imprimir") imprimir(detalhe.codigo, "bordero");
        if (acao === "relatorio") imprimir(detalhe.codigo, "relatorio");
    });
    window.addEventListener("beforeunload", (e) => { if (alterado && modo !== "ver") { e.preventDefault(); e.returnValue = ""; } });
    $(document).on("click", "#btnCancelar", () => { alterado = false; });
}
