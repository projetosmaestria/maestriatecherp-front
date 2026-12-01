import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { distribuirLotes, lotesConferem, resumoLotes } from "../../../helpers/buscas/lote_serie.js";

/*
 * Engenharia do produto da operação (GET /operacoes/engenharia/:id) com o estoque dos componentes por setor, e as duas
 * ações que saem dela: solicitar transferência dos componentes para o setor da produção (POST /movinterno/transferencia,
 * 424.05; lotes/séries pelo modal compartilhado helpers/buscas/lote_serie.js) e substituir um componente da OP por
 * outro do mesmo grupo (GET /operacoes/produtos-substitutos + POST /operacoes/substituir-produto, 1038.03).
 * Modais em app/Views/ppcp/operations_panel_modais.php (Bootstrap).
 */

const $eng = () => $("#modal_engenharia");
const $transf = () => $("#modal_transferencia");
const $subst = () => $("#modal_substituir");
const numeroBr = (v, min = 0) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: min, maximumFractionDigits: 4 });

let opAtual = null;
let setorAtual = null;
let resposta = null;
let substOriginal = null;
let voltarParaEngenharia = true;
let temporizadorBusca = null;
const transfLoteSerie = new Set();   // produtos que controlam lote (POST /operacoes/estoque-setor → lote_serie)
const transfLotes = new Map();       // produto -> lotes escolhidos [{ lote_serie_id, lote, serie, quantidade }]

async function obterJson(endpoint, params = {}) {
    const r = await api_get(endpoint, params);
    if (typeof r === "string") throw new Error("Não foi possível consultar agora. Tente novamente.");
    return r;
}

async function enviar(endpoint, corpo, titulo) {
    const r = await api_requisicao("POST", endpoint, corpo);
    if (!r.ok) {
        await avisarErroApi(r, titulo);
        return null;
    }
    return r.dados;
}

/** Troca um modal por outro esperando o primeiro sumir (o Bootstrap 4 não empilha modais). */
function trocarModal($de, $para) {
    if (!$de.hasClass("show")) return $para.modal("show");
    $de.one("hidden.bs.modal", () => $para.modal("show")).modal("hide");
}

function select2Em($select, $modal) {
    if ($select.data("select2")) $select.select2("destroy");
    $select.select2({ theme: "bootstrap4", width: "100%", dropdownParent: $modal, language: "pt-BR", placeholder: "Selecione o setor" });
}

/* ================================================================== engenharia */

/**
 * Abre a engenharia da operação. { transferencia: true } já abre a solicitação de transferência;
 * { substituir: true } avisa para escolher o componente.
 */
export async function abrirEngenharia(opId, opcoes = {}, setorId = null) {
    if (!opId) return;
    opAtual = opId;
    $("#modal-eng-loading").show();
    $("#modal-eng-content-wrap, #modal-eng-empty").hide();
    $("#modal-eng-status-resumo").empty();
    if (!$eng().hasClass("show")) $eng().modal("show");

    try {
        const r = await obterJson(`/operacoes/engenharia/${encodeURIComponent(opId)}`, setorId ? { setorId } : {});
        if (!r || !r.success) throw new Error((r && r.message) || "Não foi possível carregar a engenharia.");
        resposta = r;
        desenharEngenharia(r);
        if (opcoes.transferencia) abrirTransferencia();
        if (opcoes.substituir) toastr["info"]("Escolha o componente na lista e clique em Substituir.", "Substituir produto");
    } catch (erro) {
        toastr["error"](erro.message || "Erro ao consultar a engenharia do produto.");
        $eng().modal("hide");
    } finally {
        $("#modal-eng-loading").hide();
    }
}

function desenharEngenharia(r) {
    const op = r.operacao || {};
    const prod = r.produto || {};
    $("#modal-eng-prod-desc").text(prod.descricao || "Produto sem descrição");
    $("#modal-eng-prod-code").text(prod.num_original ? `(Ref. ${prod.num_original})` : "");
    $("#modal-eng-op").text(op.ordemProducao || "OP");
    $("#modal-eng-pedido").text(`Pedido ${op.pedido || "—"}`);
    $("#modal-eng-qtd-op").text(`Quantidade da OP: ${numeroBr(op.quantidade || 1)}`);
    if (r.celula && r.celula.nome) {
        const estoque = r.celula.setor_estoque ? ` · estoque ${r.celula.setor_estoque.nome}` : "";
        $("#modal-eng-celula").text(`Célula ${r.celula.nome}${estoque}`).show();
    } else {
        $("#modal-eng-celula").hide();
    }

    // Setor de estoque
    const setores = r.setores || [];
    setorAtual = r.setorAtivo;
    const $setor = $("#modal-eng-setor-select");
    const $selo = $("#modal-eng-setor-badge");
    if ($setor.data("select2")) $setor.select2("destroy");
    if (setores.length > 1) {
        $setor.html(setores.map((s) => `<option value="${s.codigo}"${s.codigo === setorAtual ? " selected" : ""}>${escapar(s.nome)}</option>`).join("")).show();
        $selo.hide();
        select2Em($setor, $eng());
    } else if (setores.length === 1) {
        $setor.hide();
        $selo.text(setores[0].nome).removeClass("badge-warning").addClass("badge-primary").show();
    } else {
        $setor.hide();
        $selo.text("Sem permissão de acesso a setores de estoque").removeClass("badge-primary").addClass("badge-warning").show();
    }

    // Componentes
    const componentes = r.componentes || [];
    if (!componentes.length) {
        $("#modal-eng-content-wrap").hide();
        $("#modal-eng-empty").show();
        return;
    }
    const avisoSubst = avisoPermissao("substituir");
    let emFalta = 0;
    $("#modal-eng-tbody").html(componentes.map((c, i) => {
        const suficiente = c.status === "SUFICIENTE";
        if (!suficiente) emFalta++;
        const atributosSubst = avisoSubst
            ? `data-sem-permissao="${escapar(avisoSubst)}"`
            : `data-id="${c.codigo}" data-desc="${escapar(c.descricao || "")}" data-grupo="${c.grupo_id || 0}" data-grupo-nome="${escapar(c.grupo_nome || "")}"`;
        return `
            <tr>
                <td class="text-center text-muted">${i + 1}</td>
                <td class="grid-numero">${escapar(c.codigo)}</td>
                <td><div class="grid-titulo">${escapar(c.descricao || "")}</div><div class="grid-subtitulo">${[c.num_original ? `Ref. ${escapar(c.num_original)}` : "", escapar(c.grupo_nome || "")].filter(Boolean).join(" · ")}</div></td>
                <td class="text-center">${escapar(c.unidade || "UN")}</td>
                <td class="text-right grid-numero">${numeroBr(c.qtd_unitaria)}</td>
                <td class="text-right grid-numero">${numeroBr(c.qtd_necessaria)}</td>
                <td class="text-right grid-numero">${numeroBr(c.estoque)}</td>
                <td class="text-right grid-numero ${suficiente ? "text-success" : "text-danger"}">${numeroBr(c.saldo)}</td>
                <td class="text-center"><span class="badge ${suficiente ? "badge-success" : "badge-danger"}">${suficiente ? "Disponível" : "Falta"}</span></td>
                <td class="small text-muted">${escapar(c.localizacao || "—")}</td>
                <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-substituir-componente" ${atributosSubst} title="Substituir este componente na ordem de produção"><i class="fas fa-exchange-alt mr-1"></i>Substituir</button></td>
            </tr>`;
    }).join(""));
    $("#modal-eng-content-wrap").show();
    $("#modal-eng-status-resumo").html(emFalta
        ? `<span class="text-danger"><i class="fas fa-exclamation-triangle mr-1"></i>${emFalta} componente(s) com estoque insuficiente no setor</span>`
        : '<span class="text-success"><i class="fas fa-check-circle mr-1"></i>Estoque disponível para toda a engenharia</span>');
}

/* ================================================================== transferência */

function desenharLotesTransf($row) {
    const prodId = Number($row.data("id"));
    const $cel = $row.find(".transf-lotes");
    if (!transfLoteSerie.has(prodId)) { $cel.empty(); return; }
    const quantidade = parseFloat($row.find(".input-transf-qtd").val()) || 0;
    const lotes = transfLotes.get(prodId) || [];
    const ok = lotesConferem(lotes, quantidade);
    $cel.html(`
        <button type="button" class="btn btn-sm btn-light border mt-1 btn-transf-lotes" data-id="${prodId}" title="Lotes e séries do item (saem do setor de origem)">
            <i class="fas fa-layer-group mr-1"></i>${ok ? "Lotes" : "Escolher lotes"}
        </button>
        <div class="small ${ok ? "text-muted" : "text-danger"}">${ok ? escapar(resumoLotes(lotes)) : (lotes.length ? "a soma dos lotes não confere" : "obrigatório: controla lote/série")}</div>`);
}

async function escolherLotesTransf(prodId) {
    const $row = $(`#modal-transf-tbody tr.transf-row[data-id="${prodId}"]`);
    const origemId = parseInt($("#modal-transf-setor-origem").val(), 10);
    const quantidade = parseFloat($row.find(".input-transf-qtd").val()) || 0;
    if (!origemId) return toastr["warning"]("Escolha o setor de origem antes dos lotes.");
    if (!(quantidade > 0)) return toastr["warning"]("Informe a quantidade a transferir antes dos lotes.");
    // O modal de lotes não empilha sobre este: esconde a transferência enquanto escolhe
    voltarParaEngenharia = false;
    await new Promise((ok) => $transf().one("hidden.bs.modal", ok).modal("hide"));
    try {
        const lotes = await distribuirLotes({
            produto: { codigo: prodId, descricao: $row.data("desc") || $row.find(".transf-item-desc").text() },
            quantidade, unidade: $row.find(".input-transf-qtd").data("unid") || "", setor: origemId, entSai: "S",
            lotes: transfLotes.get(prodId) || [],
        });
        if (lotes) transfLotes.set(prodId, lotes);
    } finally {
        voltarParaEngenharia = true;
        $transf().modal("show");
        desenharLotesTransf($row);
    }
}

async function atualizarEstoquesOrigem() {
    if (!resposta || !(resposta.componentes || []).length) return;
    const origemId = parseInt($("#modal-transf-setor-origem").val(), 10);
    if (!origemId) return;
    $(".transf-col-est-origem, .transf-col-saldo-origem").html('<span class="spinner-border spinner-border-sm text-muted"></span>');
    const r = await api_requisicao("POST", "/operacoes/estoque-setor", { setorId: origemId, produtos: resposta.componentes.map((c) => c.codigo) });
    if (!r.ok) {
        $(".transf-col-est-origem, .transf-col-saldo-origem").text("—");
        return;
    }
    const estoques = (r.dados && r.dados.estoques) || {};
    transfLoteSerie.clear();
    ((r.dados && r.dados.lote_serie) || []).forEach((id) => transfLoteSerie.add(Number(id)));
    $("#modal-transf-tbody tr.transf-row").each(function () {
        const est = estoques[$(this).data("id")] !== undefined ? Number(estoques[$(this).data("id")]) : 0;
        $(this).attr("data-estoque-origem", est);
        $(this).find(".transf-col-est-origem").html(`<span class="${est <= 0 ? "text-danger" : "text-success"}">${numeroBr(est, 2)}</span>`);
        atualizarSaldo($(this));
        desenharLotesTransf($(this));
    });
}

function atualizarSaldo($row) {
    const est = parseFloat($row.attr("data-estoque-origem")) || 0;
    const saldo = est - (parseFloat($row.find(".input-transf-qtd").val()) || 0);
    $row.attr("data-saldo-origem", saldo);
    $row.find(".transf-col-saldo-origem").html(`<span class="${saldo <= 0 ? "text-danger" : "text-success"}">${numeroBr(saldo, 2)}${saldo <= 0 ? ' <span class="badge badge-danger">Falta</span>' : ""}</span>`);
}

function atualizarContador() {
    const total = $(".chk-transf-item").length;
    const marcados = $(".chk-transf-item:checked").length;
    $("#modal-transf-selected-count").text(`${marcados} de ${total} componente(s) marcado(s)`);
    $("#chk-transf-select-all").prop("checked", total > 0 && marcados === total);
}

function abrirTransferencia() {
    const aviso = avisoPermissao("transferencia");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6" });
    if (!resposta || !(resposta.componentes || []).length) return toastr["warning"]("Não há componentes na engenharia para transferir.");

    const op = resposta.operacao || {};
    $("#modal-transf-op-badge").text(op.ordemProducao || "OP");
    $("#modal-transf-prod-desc").text((resposta.produto || {}).descricao || "");

    const origens = (resposta.todosSetores && resposta.todosSetores.length) ? resposta.todosSetores : (resposta.setores || []);
    const celulaComEstoque = !!(resposta.celula && resposta.celula.estoque_id && resposta.celula.setor_estoque);
    const destinos = celulaComEstoque ? [resposta.celula.setor_estoque] : (resposta.setoresDestino && resposta.setoresDestino.length ? resposta.setoresDestino : origens);
    const destinoPadrao = celulaComEstoque ? resposta.celula.estoque_id : (setorAtual || (destinos[0] ? destinos[0].codigo : null));
    const origemPadrao = origens.some((s) => s.codigo === 1) ? 1 : (origens[0] ? origens[0].codigo : 1);
    $("#modal-transf-setor-origem").html(origens.map((s) => `<option value="${s.codigo}"${s.codigo === origemPadrao ? " selected" : ""}>${escapar(s.nome)}</option>`).join(""));
    $("#modal-transf-setor-destino").html(destinos.map((s) => `<option value="${s.codigo}"${s.codigo === destinoPadrao || destinos.length === 1 ? " selected" : ""}>${escapar(s.nome)}</option>`).join(""));
    $("#modal-transf-destino-label").text(celulaComEstoque && resposta.celula.nome ? `Setor de destino (célula ${resposta.celula.nome})` : "Setor de destino (produção)");

    $("#modal-transf-tbody").html(resposta.componentes.map((c) => {
        const falta = c.status !== "SUFICIENTE";
        const sugerida = falta && c.saldo < 0 ? Math.abs(c.saldo) : (c.qtd_necessaria || 1);
        return `
            <tr class="transf-row" data-id="${c.codigo}" data-desc="${escapar(c.descricao || "")}" data-estoque-origem="0" data-saldo-origem="0">
                <td class="text-center"><input type="checkbox" class="chk-transf-item" data-id="${c.codigo}" checked aria-label="Transferir ${escapar(c.descricao || "")}"></td>
                <td class="grid-numero">${escapar(c.codigo)}</td>
                <td><div class="grid-titulo transf-item-desc">${escapar(c.descricao || "")}</div>${c.num_original ? `<div class="grid-subtitulo">Ref. ${escapar(c.num_original)}</div>` : ""}</td>
                <td class="text-center">${escapar(c.unidade || "UN")}</td>
                <td class="text-right grid-numero">${numeroBr(c.qtd_necessaria)}</td>
                <td class="text-right transf-col-est-origem"><span class="spinner-border spinner-border-sm text-muted"></span></td>
                <td class="text-right transf-col-saldo-origem"><span class="spinner-border spinner-border-sm text-muted"></span></td>
                <td class="text-right">
                    <input type="number" step="any" min="0.0001" class="form-control form-control-sm text-right input-transf-qtd" value="${Number(sugerida).toFixed(4)}" data-id="${c.codigo}" data-unid="${escapar(c.unidade || "UN")}" aria-label="Quantidade a transferir">
                    <div class="transf-lotes"></div>
                </td>
            </tr>`;
    }).join(""));
    atualizarContador();
    transfLotes.clear();
    voltarParaEngenharia = true;
    trocarModal($eng(), $transf());
    $transf().one("shown.bs.modal", () => {
        select2Em($("#modal-transf-setor-origem"), $transf());
        select2Em($("#modal-transf-setor-destino"), $transf());
    });
    atualizarEstoquesOrigem();
}

async function confirmarTransferencia() {
    const origemId = parseInt($("#modal-transf-setor-origem").val(), 10);
    const destinoId = parseInt($("#modal-transf-setor-destino").val(), 10);
    if (!origemId || !destinoId) return toastr["warning"]("Escolha os setores de origem e de destino.");
    if (origemId === destinoId) return toastr["warning"]("O setor de origem e o de destino não podem ser iguais.");

    const itens = [];
    const criticos = [];
    const semLotes = [];
    $(".chk-transf-item:checked").each(function () {
        const prodId = $(this).data("id");
        const $row = $(this).closest("tr");
        const desc = $row.find(".transf-item-desc").text() || `Produto ${prodId}`;
        const $input = $row.find(".input-transf-qtd");
        const quantidade = parseFloat($input.val());
        const unidade = $input.data("unid") || "UN";
        const estoque = parseFloat($row.attr("data-estoque-origem")) || 0;
        const saldo = estoque - quantidade;
        if (!prodId || !(quantidade > 0)) return;
        const item = { produto_id: prodId, quantidade, unidade };
        if (transfLoteSerie.has(Number(prodId))) {
            const lotes = transfLotes.get(Number(prodId)) || [];
            if (!lotesConferem(lotes, quantidade)) semLotes.push(`${prodId} - ${desc}`);
            item.lotes = lotes.map((l) => ({ lote_serie_id: l.lote_serie_id, quantidade: l.quantidade }));
        }
        itens.push(item);
        if (estoque <= 0 || saldo <= 0) criticos.push({ codigo: prodId, desc, estoque, saldo, quantidade, unidade });
    });
    if (!itens.length) return toastr["warning"]("Marque ao menos um componente com quantidade maior que zero.");
    if (semLotes.length) {
        return Swal.fire({
            icon: "warning", title: "Escolha os lotes",
            html: `Estes produtos controlam lote/série: use <b>Escolher lotes</b> em cada um para dizer de quais lotes do setor de origem eles saem.<ul class="text-left mt-2 mb-0">${semLotes.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
            confirmButtonText: "Entendi",
        });
    }
    if (criticos.length) {
        const setor = $("#modal-transf-setor-origem option:selected").text() || "setor de origem";
        const lista = criticos.map((c) => `<li><b>${escapar(c.codigo)} - ${escapar(c.desc)}</b>: estoque ${numeroBr(c.estoque)} ${escapar(c.unidade)}, pedido ${numeroBr(c.quantidade)}, saldo ${numeroBr(c.saldo)}</li>`).join("");
        const confirmacao = await Swal.fire({
            icon: "warning", title: "Saldo zerado ou negativo",
            html: `<div class="text-left">No setor <b>${escapar(setor)}</b>:<ul class="mt-2">${lista}</ul>Solicitar a transferência mesmo assim?</div>`,
            showCancelButton: true, confirmButtonText: "Sim, solicitar", cancelButtonText: "Cancelar", focusCancel: true, confirmButtonColor: "#375265",
        });
        if (!confirmacao.isConfirmed) return;
    }

    const $botao = $("#btn-confirmar-transf").prop("disabled", true);
    try {
        const op = (resposta && resposta.operacao) || {};
        const r = await enviar("/movinterno/transferencia", {
            opId: opAtual, origemSetorId: origemId, destinoSetorId: destinoId,
            pedido_id: op.pedido_id || op.num_pedido || 0, producao_id: op.producao_id || 0, itens,
        }, "Não foi possível gerar a transferência");
        if (!r) return;
        transfLotes.clear();
        (r.avisos || []).forEach((aviso) => toastr["warning"](aviso, "Lotes e séries", { timeOut: 10000 }));
        voltarParaEngenharia = false;
        $transf().modal("hide");
        await Swal.fire({ icon: "success", title: "Transferência solicitada", text: r.message || "A pendência de movimentação interna foi registrada.", confirmButtonColor: "#375265" });
        abrirEngenharia(opAtual, {}, setorAtual);
    } finally {
        $botao.prop("disabled", false);
    }
}

/* ================================================================== substituição */

function abrirSubstituicao(componente) {
    substOriginal = componente;
    $("#modal-subst-orig-desc").text(componente.desc || `Produto ${componente.id}`);
    $("#modal-subst-orig-cod").text(`Cód. ${componente.id}`);
    $("#modal-subst-grupo-badge").text(componente.grupoNome || `Grupo ${componente.grupo}`);
    $("#modal-subst-busca").val("");
    voltarParaEngenharia = true;
    trocarModal($eng(), $subst());
    carregarSubstitutos("");
}

async function carregarSubstitutos(busca) {
    if (!substOriginal || !substOriginal.grupo) return;
    $("#modal-subst-loading").show();
    $("#modal-subst-table-wrap, #modal-subst-empty").hide();
    try {
        const r = await obterJson("/operacoes/produtos-substitutos", { grupo_id: substOriginal.grupo, exclude_id: substOriginal.id, setor_id: setorAtual || "", busca });
        const produtos = (r && r.produtos) || [];
        if (!produtos.length) return $("#modal-subst-empty").show();
        $("#modal-subst-tbody").html(produtos.map((p) => `
            <tr>
                <td class="grid-numero">${escapar(p.codigo)}</td>
                <td class="grid-titulo">${escapar(p.descricao)}</td>
                <td class="small text-muted">${escapar(p.num_original || "—")}</td>
                <td class="text-center">${escapar(p.unidade || "UN")}</td>
                <td class="text-right"><span class="badge ${Number(p.estoque) > 0 ? "badge-success" : "badge-light border"}">${numeroBr(p.estoque)}</span></td>
                <td class="text-right"><button type="button" class="btn btn-sm btn-primary btn-escolher-substituto" data-id="${p.codigo}" data-desc="${escapar(p.descricao)}"><i class="fas fa-check mr-1"></i>Usar este</button></td>
            </tr>`).join(""));
        $("#modal-subst-table-wrap").show();
    } catch (erro) {
        toastr["error"](erro.message || "Erro ao consultar os produtos do grupo.");
    } finally {
        $("#modal-subst-loading").hide();
    }
}

async function substituir(novoId, novoDesc) {
    if (!substOriginal || !opAtual) return;
    const op = (resposta && resposta.operacao && resposta.operacao.ordemProducao) || "OP";
    const confirmacao = await Swal.fire({
        icon: "question", title: "Substituir o componente?",
        html: `<div class="text-left">Na <b>${escapar(op)}</b>:<br>Sai <b>${escapar(substOriginal.desc)}</b> (cód. ${escapar(substOriginal.id)})<br>Entra <b>${escapar(novoDesc)}</b> (cód. ${escapar(novoId)})</div>`,
        showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await enviar("/operacoes/substituir-produto", { opId: opAtual, produtoOriginalId: substOriginal.id, produtoNovoId: novoId }, "Não foi possível substituir o componente");
    if (!r) return;
    toastr["success"](r.message || "Componente substituído na ordem de produção.");
    voltarParaEngenharia = false;
    $subst().one("hidden.bs.modal", () => abrirEngenharia(opAtual, {}, setorAtual)).modal("hide");
}

/* ================================================================== eventos */

export function ligarEngenharia() {
    $("#modal-eng-setor-select").on("change", function () {
        const novo = $(this).val();
        if (opAtual && novo && String(novo) !== String(setorAtual)) abrirEngenharia(opAtual, {}, novo);
    });
    $("#btn-abrir-solicitacao-transf").on("click", abrirTransferencia);

    // Transferência e substituição voltam para a engenharia ao fechar (Voltar, X ou Esc)
    $transf().on("hidden.bs.modal", () => { if (voltarParaEngenharia && opAtual) $eng().modal("show"); });
    $subst().on("hidden.bs.modal", () => { if (voltarParaEngenharia && opAtual) $eng().modal("show"); substOriginal = null; });

    $("#btn-transf-marcar-todos").on("click", () => { $(".chk-transf-item").prop("checked", true); atualizarContador(); });
    $("#btn-transf-marcar-falta").on("click", () => {
        const falta = ((resposta && resposta.componentes) || []).filter((c) => c.status !== "SUFICIENTE").map((c) => String(c.codigo));
        $(".chk-transf-item").each(function () { $(this).prop("checked", falta.includes(String($(this).data("id")))); });
        atualizarContador();
    });
    $("#chk-transf-select-all").on("change", function () { $(".chk-transf-item").prop("checked", $(this).is(":checked")); atualizarContador(); });
    $(document).on("change", ".chk-transf-item", atualizarContador);
    $("#modal-transf-setor-origem").on("change", () => { transfLotes.clear(); atualizarEstoquesOrigem(); });
    $(document).on("click", ".btn-transf-lotes", function () { escolherLotesTransf(Number($(this).data("id"))); });
    $(document).on("input change", ".input-transf-qtd", function () {
        const $row = $(this).closest("tr");
        atualizarSaldo($row);
        desenharLotesTransf($row);
    });
    $("#btn-confirmar-transf").on("click", confirmarTransferencia);

    $(document).on("click", ".btn-substituir-componente[data-id]", function () {
        abrirSubstituicao({ id: $(this).data("id"), desc: $(this).data("desc"), grupo: $(this).data("grupo"), grupoNome: $(this).data("grupo-nome") });
    });
    $("#modal-subst-busca").on("input", function () {
        clearTimeout(temporizadorBusca);
        const termo = $(this).val();
        temporizadorBusca = setTimeout(() => carregarSubstitutos(termo), 300);
    });
    $(document).on("click", ".btn-escolher-substituto", function () { substituir($(this).data("id"), $(this).data("desc")); });
}

/** Engenharia das operações (perdas e retalhos do apontamento em lote), sem abrir o modal. */
export async function engenhariaDaOperacao(opId) {
    const r = await api_get(`/operacoes/engenharia/${encodeURIComponent(opId)}`, {});
    return r && typeof r === "object" && r.success ? r : null;
}
