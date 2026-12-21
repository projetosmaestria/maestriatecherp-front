import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto } from "../../helpers/buscas/financeiro.js";
import { escapar, moeda, hojeIso, competenciaApi, opcoesDaTela, permitido } from "./comum.js";

/*
 * Pagamento dos holerites (PgtoHolerite.pas e u_PagtoHoleriteLote.pas do desktop): título a pagar no cadastro de
 * fornecedor com o CPF do funcionário. Os campos do título (empresa, série, plano, centro, tipo e vencimento) são os
 * mesmos no pagamento de um holerite e no lote; ficam em .hl-campos-titulo[data-prefixo] e são montados aqui.
 */

// Último título gerado nesta sessão: o próximo pagamento já abre com a mesma empresa, plano, centro e tipo
const CHAVE_ULTIMO = "holerites_ultimo_pagamento";
const lerUltimo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_ULTIMO) || "null") || {}; } catch (e) { return {}; } };
const guardarUltimo = (d) => { try { sessionStorage.setItem(CHAVE_ULTIMO, JSON.stringify(d)); } catch (e) { /* indisponível */ } };

function htmlCamposTitulo(p) {
    const busca = (campo, rotulo, obrigatorio) => `
        <div class="form-group col-md-6">
            <label for="${p}_${campo}_texto">${rotulo}${obrigatorio ? ' <span class="text-danger">*</span>' : ""}</label>
            <div class="input-group">
                <input type="text" id="${p}_${campo}_texto" class="form-control" readonly placeholder="${obrigatorio ? "Escolha" : "Nenhum"}">
                <input type="hidden" id="${p}_${campo}">
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" id="${p}_buscar_${campo}" title="Buscar"><i class="fas fa-search"></i></button>
                    ${obrigatorio ? "" : `<button type="button" class="btn btn-outline-secondary" id="${p}_limpar_${campo}" title="Remover"><i class="fas fa-times"></i></button>`}
                </div>
            </div>
        </div>`;
    return `
        <div class="form-group col-md-6">
            <label for="${p}_empresa">Empresa <span class="text-danger">*</span></label>
            <select id="${p}_empresa" class="form-control"></select>
        </div>
        <div class="form-group col-md-6">
            <label for="${p}_serie">Série</label>
            <select id="${p}_serie" class="form-control"></select>
        </div>
        ${busca("plano", "Plano financeiro (operacional)", true)}
        ${busca("centro", "Centro de custo", false)}
        <div class="form-group col-md-6">
            <label for="${p}_tipo_pagamento">Tipo de pagamento <span class="text-danger">*</span></label>
            <select id="${p}_tipo_pagamento" class="form-control"></select>
        </div>
        <div class="form-group col-md-6">
            <label for="${p}_vencimento">Vencimento <span class="text-danger">*</span></label>
            <input type="date" id="${p}_vencimento" class="form-control">
        </div>`;
}

const opcao = (valor, texto, escolhido) => `<option value="${escapar(valor)}"${String(valor) === String(escolhido) ? " selected" : ""}>${escapar(texto)}</option>`;

/**
 * Monta os campos do título no container do prefixo e devolve { preencher(valores), ler(), validar() }.
 * ler() dá o corpo que a API espera (empresa, serie, plano, centro, tipo_pagamento, vencimento).
 */
function camposTitulo(prefixo, ops) {
    const p = prefixo;
    const $c = $(`.hl-campos-titulo[data-prefixo=${p}]`);
    if (!$c.data("montado")) {
        $c.html(htmlCamposTitulo(p)).data("montado", true);
        $(`#${p}_empresa`).on("change", () => desenharSeries());
        $(`#${p}_buscar_plano`).on("click", () => abrirBusca({
            ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro (operacional)", params: { tipo: "O" } }),
            aoSelecionar: (r) => { $(`#${p}_plano`).val(r.codigo); $(`#${p}_plano_texto`).val(textoPlanoFinanceiro(r)).removeClass("is-invalid"); },
        }));
        $(`#${p}_buscar_centro`).on("click", () => abrirBusca({
            ...configBuscaCentroCusto(),
            aoSelecionar: (r) => { $(`#${p}_centro`).val(r.codigo); $(`#${p}_centro_texto`).val(textoCentroCusto(r)); },
        }));
        $(`#${p}_limpar_centro`).on("click", () => { $(`#${p}_centro`).val(""); $(`#${p}_centro_texto`).val(""); });
    }

    function desenharSeries(escolhida) {
        const empresa = Number($(`#${p}_empresa`).val()) || 0;
        const series = (ops.series || []).filter((s) => s.empresa === empresa);
        $(`#${p}_serie`).html(opcao("", "Nenhuma", escolhida) + series.map((s) => opcao(s.codigo, `${s.codigo} - ${s.nome}`, escolhida)).join(""));
    }

    function preencher(v = {}) {
        const empresas = ops.empresas || [];
        const empresa = v.empresa || (empresas[0] && empresas[0].codigo) || "";
        $(`#${p}_empresa`).html(empresas.map((e) => opcao(e.codigo, `${e.codigo} - ${e.nome}`, empresa)).join(""));
        desenharSeries(v.serie);
        $(`#${p}_tipo_pagamento`).html(opcao("", "Escolha", v.tipo_pagamento)
            + (ops.tipos_pagamento || []).map((t) => opcao(t.codigo, `${t.codigo} - ${t.nome}`, v.tipo_pagamento)).join(""));
        $(`#${p}_plano`).val(v.plano || "");
        $(`#${p}_plano_texto`).val(v.plano_texto || "");
        $(`#${p}_centro`).val(v.centro || "");
        $(`#${p}_centro_texto`).val(v.centro_texto || "");
        $(`#${p}_vencimento`).val(v.vencimento || hojeIso());
        $c.find(".is-invalid").removeClass("is-invalid");
    }

    const ler = () => ({
        empresa: $(`#${p}_empresa`).val(),
        serie: $(`#${p}_serie`).val() || 0,
        plano: $(`#${p}_plano`).val(),
        centro: $(`#${p}_centro`).val() || 0,
        tipo_pagamento: $(`#${p}_tipo_pagamento`).val(),
        vencimento: $(`#${p}_vencimento`).val(),
    });

    /** Marca os obrigatórios vazios; devolve a primeira pendência (ou ""). */
    function validar() {
        const faltas = [
            [`#${p}_empresa`, "Escolha a empresa."],
            [`#${p}_plano_texto`, "Escolha o plano financeiro.", `#${p}_plano`],
            [`#${p}_tipo_pagamento`, "Escolha o tipo de pagamento."],
            [`#${p}_vencimento`, "Informe o vencimento."],
        ].filter(([campo, , valor]) => !$(valor || campo).val());
        faltas.forEach(([campo]) => $(campo).addClass("is-invalid"));
        return faltas.length ? faltas[0][1] : "";
    }

    // Guarda o que o usuário escolheu para o próximo pagamento
    const lembrar = () => guardarUltimo({
        ...ler(), vencimento: "", plano_texto: $(`#${p}_plano_texto`).val(), centro_texto: $(`#${p}_centro_texto`).val(),
    });

    $c.off("change.hl").on("change.hl", "select, input", function () { $(this).removeClass("is-invalid"); });
    return { preencher, ler, validar, lembrar };
}

/* ---------------------------------------------------------------- pagamento de um holerite */

/** Abre o "Gerar o pagamento" do holerite (código codificado). aoGerar() depois do título criado. */
export async function abrirPagamento(codigo, { aoGerar } = {}) {
    const ops = await opcoesDaTela();
    if (!permitido(ops, "gerar")) return;
    const r = await api_requisicao("GET", `/holerite/${encodeURIComponent(codigo)}/pagamento`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gerar o pagamento");
        return;
    }
    const { holerite: h, sugestao: s, aviso } = r.dados;
    const campos = camposTitulo("pg", ops);
    campos.preencher({ ...lerUltimo(), vencimento: s.vencimento });

    $("#pg_subtitulo").text(`Holerite ${h.numero} · ${h.funcionario_nome} · competência ${h.competencia}`);
    $("#pg_aviso").toggleClass("d-none", !aviso).text(aviso || "");
    $("#pg_fornecedor").val(s.fornecedor ? s.fornecedor.id : "");
    $("#pg_fornecedor_texto").val(s.fornecedor ? `${s.fornecedor.codigo} - ${s.fornecedor.nome}` : "").removeClass("is-invalid");
    $("#pg_valor").val(moeda(s.valor));
    $("#pg_documento").val(s.documento).removeClass("is-invalid");
    $("#pg_historico").val(s.historico);

    $("#pg_buscar_fornecedor").off("click").on("click", () => abrirBusca({
        ...configBuscaFornecedor({ titulo: "Fornecedor do pagamento" }),
        aoSelecionar: (f) => {
            $("#pg_fornecedor").val(f.codigo);
            $("#pg_fornecedor_texto").val(textoFornecedor(f)).removeClass("is-invalid");
            $("#pg_aviso").addClass("d-none");
        },
    }));

    $("#pg_gerar").off("click").on("click", async () => {
        const pendencia = campos.validar() || (!$("#pg_fornecedor").val() && "Escolha o fornecedor.") || (!$("#pg_documento").val().trim() && "Informe o documento.");
        if (!$("#pg_fornecedor").val()) $("#pg_fornecedor_texto").addClass("is-invalid");
        if (!$("#pg_documento").val().trim()) $("#pg_documento").addClass("is-invalid");
        if (pendencia) {
            toastr["warning"](pendencia);
            return;
        }
        const corpo = { ...campos.ler(), fornecedor: $("#pg_fornecedor").val(), documento: $("#pg_documento").val().trim(), historico: $("#pg_historico").val().trim() };
        const g = await api_requisicao("POST", `/holerite/${encodeURIComponent(codigo)}/pagamento`, corpo);
        if (!g.ok) {
            avisarErroApi(g, "Não foi possível gerar o pagamento");
            return;
        }
        campos.lembrar();
        $("#modalPagamento").modal("hide");
        toastr["success"](g.dados.message, "Pagamento gerado");
        if (aoGerar) aoGerar(g.dados);
    });
    $("#modalPagamento").modal("show");
}

/** Estorna o pagamento (exclui o título a pagar, se ainda existir e não estiver baixado). */
export async function estornarPagamento(h, { aoEstornar } = {}) {
    const ops = await opcoesDaTela();
    if (!permitido(ops, "estornar")) return;
    const conf = await Swal.fire({
        icon: "question",
        title: "Estornar o pagamento?",
        html: `O título a pagar <b>${escapar(h.titulo)}</b> de ${escapar(moeda(h.valor_titulo || h.liquido))} do holerite ${escapar(h.numero)} (${escapar(h.funcionario_nome)}) será excluído e o holerite volta a ficar sem pagamento.`,
        showCancelButton: true,
        confirmButtonText: "Estornar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#d33",
    });
    if (!conf.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/holerite/${encodeURIComponent(h.codigo)}/pagamento`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível estornar o pagamento");
        return;
    }
    toastr["success"](r.dados.message, "Pagamento estornado");
    if (aoEstornar) aoEstornar();
}

/* ---------------------------------------------------------------- pagamento em lote */

let lote = { holerites: [] };

function desenharLote() {
    const $corpo = $("#lt_holerites tbody");
    if (!lote.holerites.length) {
        $corpo.html('<tr><td colspan="4" class="text-muted">Nenhum holerite sem pagamento nesta competência.</td></tr>');
    } else {
        $corpo.html(lote.holerites.map((h, i) => `
            <tr class="${h.pode_gerar ? "" : "hl-bloqueado"}">
                <td>${h.pode_gerar ? `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input lt-marca" id="lt_h_${i}" data-indice="${i}" checked><label class="custom-control-label" for="lt_h_${i}"><span class="sr-only">Marcar</span></label></div>` : '<i class="fas fa-ban text-muted" aria-hidden="true"></i>'}</td>
                <td><div class="grid-titulo">${escapar(h.funcionario_nome)}</div><div class="grid-subtitulo">Holerite ${h.numero} · Cód. ${h.funcionario}</div></td>
                <td>${h.fornecedor ? `${escapar(h.fornecedor.codigo)} - ${escapar(h.fornecedor.nome)}${h.fornecedor.quantidade > 1 ? ` <span class="badge badge-warning" title="Há ${h.fornecedor.quantidade} fornecedores com o CPF; vai o de menor código ativo">${h.fornecedor.quantidade} com o CPF</span>` : ""}` : ""}
                    ${h.motivo ? `<div class="small text-danger">${escapar(h.motivo)}</div>` : ""}</td>
                <td class="text-right text-nowrap">${moeda(h.liquido)}</td>
            </tr>`).join(""));
    }
    resumirLote();
}

function marcadosLote() {
    return $("#lt_holerites .lt-marca:checked").map((_, el) => lote.holerites[Number(el.dataset.indice)]).get();
}

function resumirLote() {
    const marcados = marcadosLote();
    const aptos = lote.holerites.filter((h) => h.pode_gerar).length;
    const total = marcados.reduce((s, h) => s + h.liquido, 0);
    $("#lt_todos").prop("checked", aptos > 0 && marcados.length === aptos).prop("disabled", aptos === 0);
    $("#lt_resumo").html(lote.holerites.length
        ? `<b>${marcados.length}</b> de ${lote.holerites.length} marcados · <b>${moeda(total)}</b>${aptos < lote.holerites.length ? ` · ${lote.holerites.length - aptos} sem condição de gerar` : ""}`
        : "");
    $("#lt_gerar").prop("disabled", marcados.length === 0).html(`<i class="fas fa-file-invoice-dollar mr-1"></i>Gerar ${marcados.length ? `${marcados.length} ${marcados.length === 1 ? "pagamento" : "pagamentos"}` : "os pagamentos"}`);
}

async function buscarLote() {
    const competencia = competenciaApi($("#lt_competencia").val());
    if (!competencia) {
        $("#lt_competencia").addClass("is-invalid");
        toastr["warning"]("Informe a competência.");
        return;
    }
    const r = await api_requisicao("GET", `/holerite/lote?${new URLSearchParams({ competencia, projeto: $("#lt_projeto").val() || "" })}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível buscar os holerites");
        return;
    }
    lote = r.dados;
    desenharLote();
}

/** Abre o pagamento em lote; competência inicial: a do filtro da tela (aaaa-mm) ou o mês atual. */
export async function abrirLote({ competencia = "", aoGerar } = {}) {
    const ops = await opcoesDaTela();
    if (!permitido(ops, "gerar")) return;
    const campos = camposTitulo("lt", ops);
    campos.preencher(lerUltimo());
    lote = { holerites: [] };
    $("#lt_competencia").val(competencia || hojeIso().slice(0, 7)).removeClass("is-invalid");
    $("#lt_holerites tbody").html('<tr><td colspan="4" class="text-muted">Escolha a competência e clique em "Buscar holerites".</td></tr>');
    resumirLote();

    $("#lt_competencia").off("change").on("change", function () { $(this).removeClass("is-invalid"); });
    $("#lt_filtrar").off("click").on("click", buscarLote);
    $("#lt_buscar_projeto").off("click").on("click", () => abrirBusca({
        ...configBuscaProjeto(),
        aoSelecionar: (p) => { $("#lt_projeto").val(p.id_projeto); $("#lt_projeto_texto").val(`${p.id_projeto} - ${p.descricao}`); },
    }));
    $("#lt_limpar_projeto").off("click").on("click", () => { $("#lt_projeto").val(""); $("#lt_projeto_texto").val(""); });
    $("#lt_holerites").off("change").on("change", ".lt-marca", resumirLote);
    $("#lt_todos").off("change").on("change", function () {
        $("#lt_holerites .lt-marca").prop("checked", this.checked);
        resumirLote();
    });

    $("#lt_gerar").off("click").on("click", async () => {
        const marcados = marcadosLote();
        const pendencia = campos.validar();
        if (pendencia) {
            toastr["warning"](pendencia);
            return;
        }
        if (marcados.length > (ops.max_lote || 500)) {
            toastr["warning"](`Marque até ${ops.max_lote || 500} holerites por vez.`);
            return;
        }
        const total = marcados.reduce((s, h) => s + h.liquido, 0);
        const conf = await Swal.fire({
            icon: "question",
            title: "Gerar os pagamentos?",
            html: `Serão gerados <b>${marcados.length}</b> títulos a pagar da competência ${escapar(lote.competencia)}, somando <b>${escapar(moeda(total))}</b>.<br><small class="text-muted">Tudo ou nada: se algum não puder ser gerado, nenhum é gravado.</small>`,
            showCancelButton: true,
            confirmButtonText: "Gerar",
            cancelButtonText: "Cancelar",
        });
        if (!conf.isConfirmed) return;
        const corpo = { ...campos.ler(), competencia: lote.competencia, holerites: marcados.map((h) => h.codigo) };
        const g = await api_requisicao("POST", "/holerite/lote", corpo);
        if (!g.ok) {
            avisarErroApi(g, "Não foi possível gerar os pagamentos");
            return;
        }
        campos.lembrar();
        $("#modalLote").modal("hide");
        toastr["success"](g.dados.message, "Pagamento em lote");
        if (aoGerar) aoGerar(g.dados);
    });
    $("#modalLote").modal("show");
}
