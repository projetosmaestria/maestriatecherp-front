import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, qtd } from "../../../helpers/acoes_registro.js";
import { engenhariaDaOperacao } from "./engenharia.js";
import { seloSituacao } from "./listagem.js";

/*
 * "Apontar selecionadas": apontamento em lote (POST /operacoes/apontamento_lote, 400.10) de início, pausa ou fim nas
 * operações marcadas, com a máquina de cada uma (troca o recurso só da operação), o motivo da pausa, a observação e, no
 * fim, a perda dos componentes da engenharia e os retalhos. Tudo numa transação na API: se uma operação não aceita o
 * apontamento, nada é gravado. Depois do fim, a API encerra a OP cuja última etapa foi finalizada pela rotina oficial
 * (op_encerradas); faltando lote/série, a OP não é encerrada e a tela oferece abri-la para informar os lotes.
 *
 * operacoes: [{ id, producao, cod_producao, operacao, prioridade, situacao (NAO INICIADA | EM ANDAMENTO | PAUSADA | FINALIZADO) }]
 */

let auxiliares = null;          // máquinas e motivos de perda (GET /operacoes/painel?limit=1) e motivos de pausa
let selecionadas = [];
let aoConcluirAtual = null;
let engenharias = {};
let componentes = [];

async function carregarAuxiliares() {
    if (auxiliares) return auxiliares;
    const [painel, paradas] = await Promise.all([
        api_get("/operacoes/painel", { limit: 1 }).catch(() => null),
        api_get("/apontamento/motivos-parada", {}).catch(() => null),
    ]);
    auxiliares = {
        maquinas: painel && Array.isArray(painel.maquinas) ? painel.maquinas : [],
        motivosPerda: painel && Array.isArray(painel.motivosPerda) ? painel.motivosPerda : [],
        motivosParada: paradas && Array.isArray(paradas.data) ? paradas.data : [],
    };
    return auxiliares;
}

/** Apontamentos aceitos por todas as operações marcadas (as mesmas regras da API). */
function tiposPermitidos(ops) {
    const sit = ops.map((o) => o.situacao);
    const tipos = [];
    if (sit.every((s) => s === "NAO INICIADA" || s === "PAUSADA")) tipos.push(["INICIO", sit.some((s) => s === "PAUSADA") ? "Início (retomar)" : "Início"]);
    if (sit.every((s) => s === "EM ANDAMENTO")) tipos.push(["PAUSA", "Pausa"]);
    if (sit.every((s) => s !== "FINALIZADO")) tipos.push(["FIM", "Fim (conclusão)"]);
    return tipos;
}

const opcoesMotivosPerda = (rotulo) => `<option value="">${rotulo}</option>${auxiliares.motivosPerda.map((m) => `<option value="${escapar(m.CODIGO ?? m.codigo)}">${escapar(m.DESCRICAO ?? m.descricao)}</option>`).join("")}`;

function atualizarVisibilidade() {
    const tipo = $("#modal-tipo").val();
    $(".op-motivo-parada").toggle(tipo === "PAUSA");
    $("#modal-tipo-ajuda").text({
        INICIO: "Grava o início (ou a retomada) agora, com o seu usuário.",
        PAUSA: "Abre uma pausa agora; aponte Início para retomar.",
        FIM: "Finaliza a operação agora. Se for a última etapa da ordem, a ordem é encerrada (estoque, custo e lotes pela rotina do sistema).",
    }[tipo] || "");
    if (tipo !== "FIM") {
        $("#modal-fim-options-wrap, #container-informar-perda, #container-informar-retalho").hide();
        $("#chk-informar-perda, #chk-informar-retalho").prop("checked", false);
        return;
    }
    $("#modal-fim-options-wrap").show();
    const perda = $("#chk-informar-perda").is(":checked");
    const retalho = $("#chk-informar-retalho").is(":checked");
    $("#container-informar-perda").toggle(perda);
    $("#container-informar-retalho").toggle(retalho);
    if (perda && !$("#modal-perda-engenharia-list tr").length) desenharPerdas();
    if (retalho && !$("#modal-retalho-engenharia-list tr").length) desenharRetalhos();
}

async function carregarComponentes() {
    const lista = [];
    for (const op of selecionadas) {
        if (!engenharias[op.id]) engenharias[op.id] = await engenhariaDaOperacao(op.id).catch(() => null);
        const eng = engenharias[op.id];
        if (!eng || !Array.isArray(eng.componentes)) continue;
        const info = eng.operacao || {};
        eng.componentes.forEach((c) => lista.push({
            opId: op.id, opProducao: info.ordemProducao || `OP ${op.producao}`, produtoPai: (eng.produto || {}).codigo || 0,
            produto_id: c.produto_id || c.codigo, codigo: c.codigo || c.produto_id, descricao: c.descricao || `Componente ${c.codigo}`,
            unidade: c.unidade || "UN", qtd_necessaria: parseFloat(c.qtd_necessaria) || 0,
        }));
    }
    componentes = lista;
    return lista;
}

async function desenharPerdas() {
    const $tbody = $("#modal-perda-engenharia-list").empty();
    $("#modal-perda-loading").show();
    $("#modal-perda-empty").hide();
    $("#select-motivo-perda-global").html(opcoesMotivosPerda("Escolha um motivo"));
    const lista = await carregarComponentes();
    $("#modal-perda-loading").hide();
    if (!lista.length) return $("#modal-perda-empty").show();
    const varias = selecionadas.length > 1;
    $tbody.html(lista.map((c) => `
        <tr data-op-id="${escapar(c.opId)}" data-subproduto="${escapar(c.produto_id)}" data-qtd-nec="${c.qtd_necessaria}" data-desc-comp="${escapar(c.descricao)}">
            <td class="grid-numero">${escapar(c.codigo)}</td>
            <td><div class="grid-titulo">${escapar(c.descricao)}</div>${varias ? `<div class="grid-subtitulo">${escapar(c.opProducao)}</div>` : ""}</td>
            <td class="text-center">${escapar(c.unidade)}</td>
            <td class="text-right grid-numero">${qtd(c.qtd_necessaria, 4)}</td>
            <td class="text-center"><input type="number" class="form-control form-control-sm text-center input-perda-qtd" min="0" step="any" placeholder="0" aria-label="Quantidade perdida de ${escapar(c.descricao)}"></td>
            <td><select class="form-control form-control-sm select-perda-motivo" aria-label="Motivo da perda">${opcoesMotivosPerda("Motivo")}</select></td>
        </tr>`).join(""));
}

function linhaRetalho() {
    const varias = selecionadas.length > 1;
    const opcoes = componentes.map((c) => `<option value="${escapar(c.produto_id)}" data-op-id="${escapar(c.opId)}" data-unid="${escapar(c.unidade)}">${escapar(c.codigo)} - ${escapar(c.descricao)} (${escapar(c.unidade)})${varias ? ` [${escapar(c.opProducao)}]` : ""}</option>`).join("");
    const $linha = $(`
        <tr class="retalho-row">
            <td><select class="form-control form-control-sm select-retalho-prod" aria-label="Componente de origem"><option value="">Escolha o componente</option>${opcoes}</select></td>
            <td><div class="d-flex align-items-center"><input type="number" class="form-control form-control-sm text-center input-retalho-qtd" min="0.0001" step="any" placeholder="Qtd" aria-label="Quantidade do retalho"><span class="ml-1 small text-muted span-retalho-unid">UN</span></div></td>
            <td><input type="text" class="form-control form-control-sm input-retalho-dimensoes" maxlength="100" placeholder="Ex.: 500 x 300 mm" aria-label="Dimensões"></td>
            <td><input type="text" class="form-control form-control-sm input-retalho-concatenacao" maxlength="40" placeholder="- Retalho" aria-label="Complemento do nome"></td>
            <td><input type="text" class="form-control form-control-sm input-retalho-obs" maxlength="200" aria-label="Observação do retalho"></td>
            <td class="text-center"><button type="button" class="btn btn-sm btn-light border btn-remove-retalho-row" title="Remover este retalho" aria-label="Remover"><i class="fas fa-trash-alt text-danger"></i></button></td>
        </tr>`);
    $("#modal-retalho-engenharia-list").append($linha);
}

async function desenharRetalhos() {
    $("#modal-retalho-engenharia-list").empty();
    $("#modal-retalho-loading").show();
    $("#modal-retalho-empty").hide();
    const lista = await carregarComponentes();
    $("#modal-retalho-loading").hide();
    if (!lista.length) return $("#modal-retalho-empty").show();
    linhaRetalho();
}

/** Abre o modal com as operações marcadas. aoConcluir() recarrega a lista/quadro e limpa a seleção. */
export async function abrirApontamentoLote(operacoes, { aoConcluir }) {
    if (!operacoes.length) return;
    const tipos = tiposPermitidos(operacoes);
    if (!tipos.length) {
        return Swal.fire({
            icon: "warning", title: "Situações diferentes",
            text: "As operações marcadas não aceitam o mesmo apontamento (ex.: finalizadas junto com outras, ou em andamento junto com não iniciadas). Marque operações na mesma situação ou filtre pela situação.",
            confirmButtonColor: "#758da6",
        });
    }
    selecionadas = operacoes;
    aoConcluirAtual = aoConcluir;
    engenharias = {};
    componentes = [];
    await carregarAuxiliares();

    const opcoesMaquinas = `<option value="">Manter o recurso atual</option>${auxiliares.maquinas.map((m) => {
        const desc = String(m.DESCRICAO || `Máquina ${m.CODIGO}`);
        return `<option value="${escapar(m.CODIGO)}">${escapar(desc.startsWith(String(m.CODIGO)) ? desc : `${m.CODIGO} - ${desc}`)}</option>`;
    }).join("")}`;
    $("#modal-ops-list").html(operacoes.map((o) => `
        <tr data-op-id="${escapar(o.id)}">
            <td><div class="grid-titulo grid-numero">OP ${escapar(o.producao)}</div>${o.cod_producao && String(o.cod_producao) !== String(o.producao) ? `<div class="grid-subtitulo">Prod. ${escapar(o.cod_producao)}</div>` : ""}</td>
            <td><div class="grid-titulo">${o.prioridade ? `${escapar(o.prioridade)}. ` : ""}${escapar(o.operacao || "")}</div><div class="grid-subtitulo">${escapar(o.recurso || "")}</div></td>
            <td>${seloSituacao(o.situacao)}</td>
            <td><select class="form-control form-control-sm modal-op-maquina-select" data-op-id="${escapar(o.id)}" data-maquina="${escapar(o.maquina_id || "")}" aria-label="Máquina da operação">${opcoesMaquinas}</select></td>
        </tr>`).join(""));
    // Como no quadro anterior: a máquina do recurso atual já vem escolhida (mudar troca o recurso da operação)
    $("#modal-ops-list select.modal-op-maquina-select").each(function () {
        const atual = String($(this).data("maquina") || "");
        if (atual && $(this).find(`option[value="${atual}"]`).length) $(this).val(atual);
    });
    $("#modal-tipo").html(tipos.map(([valor, texto], i) => `<option value="${valor}"${i === tipos.length - 1 && valor === "FIM" && tipos.length > 1 && operacoes.every((o) => o.situacao === "EM ANDAMENTO") ? " selected" : ""}>${texto}</option>`).join(""));
    $("#modal-motivo-parada").html(`<option value="">Sem motivo</option>${auxiliares.motivosParada.map((m) => `<option value="${escapar(m.id)}">${escapar(m.descricao)}</option>`).join("")}`);
    $("#modal-obs").val("");
    $("#modal-perda-engenharia-list, #modal-retalho-engenharia-list").empty();
    $("#chk-informar-perda, #chk-informar-retalho").prop("checked", false);
    $("#titulo_apontamento_lote").text(`Apontar ${operacoes.length} operaç${operacoes.length === 1 ? "ão" : "ões"}`);
    atualizarVisibilidade();
    $("#modal_apontamento_lote").modal("show");
}

function coletar() {
    const tipo = $("#modal-tipo").val();
    const maquinasPorOp = {};
    // Só manda a máquina que o usuário trocou (a já escolhida é a do recurso atual e não muda nada)
    $("#modal-ops-list select.modal-op-maquina-select").each(function () {
        const valor = $(this).val() || "";
        maquinasPorOp[$(this).data("op-id")] = valor && valor !== String($(this).data("maquina") || "") ? valor : "";
    });

    const problemas = [];
    const perdasEngenharia = [];
    if (tipo === "FIM" && $("#chk-informar-perda").is(":checked")) {
        $("#modal-perda-engenharia-list tr").each(function () {
            const quantidade = parseFloat($(this).find(".input-perda-qtd").val()) || 0;
            if (!(quantidade > 0)) return;
            const motivo = $(this).find(".select-perda-motivo").val();
            if (!motivo) problemas.push(`motivo da perda de ${$(this).data("desc-comp")}`);
            perdasEngenharia.push({ opId: $(this).data("op-id"), produtoPerda: $(this).data("subproduto"), quantidade, motivoId: parseInt(motivo, 10) || 0 });
        });
    }
    const retalhosEngenharia = [];
    if (tipo === "FIM" && $("#chk-informar-retalho").is(":checked")) {
        $("#modal-retalho-engenharia-list tr").each(function () {
            const $prod = $(this).find(".select-retalho-prod");
            const produto = $prod.val();
            const quantidade = parseFloat($(this).find(".input-retalho-qtd").val()) || 0;
            const dimensoes = String($(this).find(".input-retalho-dimensoes").val() || "").trim();
            if (!produto && !(quantidade > 0) && !dimensoes) return;
            if (!produto) return problemas.push("o componente de origem do retalho");
            if (!(quantidade > 0) && !dimensoes) return problemas.push("a quantidade ou as dimensões do retalho");
            retalhosEngenharia.push({
                opId: $prod.find("option:selected").data("op-id") || selecionadas[0].id,
                produtoEngenharia: parseInt(produto, 10), quantidade: quantidade > 0 ? quantidade : 1,
                unidade: $(this).find(".span-retalho-unid").text() || "UN", dimensoes,
                concatenacao: String($(this).find(".input-retalho-concatenacao").val() || "").trim() || "- Retalho",
                observacao: String($(this).find(".input-retalho-obs").val() || "").trim(),
            });
        });
    }
    return {
        problemas,
        corpo: {
            ids: selecionadas.map((o) => o.id), tipo, observacao: $("#modal-obs").val(), maquinasPorOp,
            motivoParadaId: tipo === "PAUSA" ? parseInt($("#modal-motivo-parada").val(), 10) || 0 : 0,
            perdasEngenharia, retalhosEngenharia,
        },
    };
}

function abrirEtiquetaRetalho(retalhos) {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = `${base()}/ppcp/operations_panel/etiqueta_retalho`;
    form.target = "_blank";
    const campo = document.createElement("input");
    campo.type = "hidden";
    campo.name = "retalhos";
    campo.value = JSON.stringify(retalhos);
    form.appendChild(campo);
    document.body.appendChild(form);
    form.submit();
    form.remove();
}

const linkOp = (producao) => `<a href="${base()}/ppcp/production_orders/view/${encodeURIComponent(producao)}" target="_blank" rel="noopener">abrir a OP ${escapar(producao)}</a>`;

/** Resultado do encerramento automático das OPs (última etapa finalizada). */
async function avisarEncerramentos(encerradas) {
    if (!Array.isArray(encerradas) || !encerradas.length) return;
    const ok = encerradas.filter((e) => e.sucesso);
    const falhas = encerradas.filter((e) => !e.sucesso);
    const itensOk = ok.map((e) => `<li>OP ${escapar(e.producao)} encerrada${e.mensagem ? `: ${escapar(e.mensagem)}` : ""}</li>`).join("");
    const itensFalha = falhas.map((e) => {
        const lotes = Array.isArray(e.lotes_necessarios) && e.lotes_necessarios.length
            ? `<br><small>Falta informar lote/série de: ${e.lotes_necessarios.map((l) => escapar(l.descricao || l.produto)).join(", ")}. Encerre pela ordem informando os lotes: ${linkOp(e.producao)}.</small>`
            : `<br><small>Encerre pela tela de ordens de produção: ${linkOp(e.producao)}.</small>`;
        return `<li>OP ${escapar(e.producao)} <b>não foi encerrada</b>: ${escapar(e.mensagem || "")}${lotes}</li>`;
    }).join("");
    await Swal.fire({
        icon: falhas.length ? "warning" : "success",
        title: falhas.length ? "Última etapa finalizada" : "Ordem de produção encerrada",
        html: `<ul class="text-left mb-0">${itensOk}${itensFalha}</ul>`,
        confirmButtonColor: "#375265",
    });
}

async function confirmar() {
    const { problemas, corpo } = coletar();
    if (problemas.length) {
        return Swal.fire({ icon: "warning", title: "Confira o apontamento", html: `Informe:<ul class="text-left mt-2 mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
    }
    const $botao = $("#btn-confirm-bulk").prop("disabled", true);
    let r;
    try {
        r = await api_requisicao("POST", "/operacoes/apontamento_lote", corpo);
    } finally {
        $botao.prop("disabled", false);
    }
    if (!r.ok) {
        const d = r.dados || {};
        if (r.status === 422 && Array.isArray(d.operacoes_pendentes) && d.operacoes_pendentes.length) {
            return Swal.fire({
                icon: "warning", title: "Siga a ordem das operações",
                html: `${escapar(r.mensagem)}<ul class="text-left mt-2 mb-0">${d.operacoes_pendentes.map((o) => `<li>${escapar(o.prioridade)}ª ${escapar(o.descricao)} · cód. barras ${escapar(o.cod_barras)}</li>`).join("")}</ul>`,
                confirmButtonColor: "#758da6",
            });
        }
        if (r.status === 422 && Array.isArray(d.lotes_necessarios) && d.lotes_necessarios.length) {
            const resposta = await Swal.fire({
                icon: "warning", title: "Informe os lotes", text: r.mensagem,
                showCancelButton: true, confirmButtonText: "Abrir a ordem de produção", cancelButtonText: "Fechar", confirmButtonColor: "#375265",
            });
            if (resposta.isConfirmed && d.producao) window.open(`${base()}/ppcp/production_orders/view/${encodeURIComponent(d.producao)}`, "_blank");
            return null;
        }
        return avisarErroApi(r, "Não foi possível apontar");
    }

    const d = r.dados || {};
    $("#modal_apontamento_lote").modal("hide");
    toastr[d.avisos && d.avisos.length ? "warning" : "success"](d.message || "Apontamento realizado.", "", { timeOut: d.avisos && d.avisos.length ? 12000 : 5000 });
    if (Array.isArray(d.perdas) && d.perdas.length) toastr["info"](`${d.perdas.length} perda(s) gravada(s) e baixada(s) do estoque.`);
    if (aoConcluirAtual) aoConcluirAtual();
    await avisarEncerramentos(d.op_encerradas);
    if (Array.isArray(d.retalhos) && d.retalhos.length) {
        const resposta = await Swal.fire({
            icon: "question", title: "Imprimir a etiqueta do retalho?",
            text: d.retalhos.length === 1 ? "Foi apontado 1 retalho." : `Foram apontados ${d.retalhos.length} retalhos.`,
            showCancelButton: true, confirmButtonText: "Imprimir", cancelButtonText: "Agora não", confirmButtonColor: "#375265",
        });
        if (resposta.isConfirmed) abrirEtiquetaRetalho(d.retalhos);
    }
    return d;
}

export function ligarApontamentoLote() {
    $("#modal-tipo").on("change", atualizarVisibilidade);
    $("#chk-informar-perda, #chk-informar-retalho").on("change", atualizarVisibilidade);
    $("#btn-perder-tudo").on("click", () => {
        let motivo = $("#select-motivo-perda-global").val();
        if (!motivo && auxiliares && auxiliares.motivosPerda.length) {
            motivo = String(auxiliares.motivosPerda[0].CODIGO ?? auxiliares.motivosPerda[0].codigo);
            $("#select-motivo-perda-global").val(motivo);
        }
        $("#modal-perda-engenharia-list tr").each(function () {
            $(this).find(".input-perda-qtd").val($(this).data("qtd-nec"));
            const $motivo = $(this).find(".select-perda-motivo");
            if (!$motivo.val() && motivo) $motivo.val(motivo);
        });
    });
    $("#btn-limpar-perdas").on("click", () => {
        $("#modal-perda-engenharia-list .input-perda-qtd").val("");
        $("#modal-perda-engenharia-list .select-perda-motivo").val("");
    });
    $("#btn-aplicar-motivo-todos").on("click", () => {
        const motivo = $("#select-motivo-perda-global").val();
        if (!motivo) return toastr["warning"]("Escolha o motivo antes de aplicar a todos.");
        $("#modal-perda-engenharia-list .select-perda-motivo").val(motivo);
    });
    $("#btn-add-retalho-row").on("click", () => { if (componentes.length) linhaRetalho(); });
    $(document).on("change", "#modal-retalho-engenharia-list .select-retalho-prod", function () {
        $(this).closest("tr").find(".span-retalho-unid").text($(this).find("option:selected").data("unid") || "UN");
    });
    $(document).on("click", "#modal-retalho-engenharia-list .btn-remove-retalho-row", function () {
        $(this).closest("tr").remove();
        if (!$("#modal-retalho-engenharia-list tr").length) linhaRetalho();
    });
    $("#btn-confirm-bulk").on("click", confirmar);
}
