import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { semPermissao, comConfirmacaoSped } from "./acoes.js";
import { seloEntSai } from "./listagem.js";

/*
 * Espelho fiscal, etapa 1b: corrigir a nota (033.35), auditoria do mês e recalcular as notas (382.04).
 * A API decide o que pode ser corrigido (`editavel` na leitura da nota: entradas corrigem chave, transação e data;
 * NF-e própria autorizada só PIS/COFINS e créditos; cancelada não) e confere de novo ao gravar (422 com a lista).
 */

const mesBr = (mes) => (mes ? `${mes.slice(5, 7)}/${mes.slice(0, 4)}` : "");
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const numero = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

/* ------------------------------------------------------------------ corrigir a nota */

// Campos do item na ordem da tela: [chave, rótulo, tipo] (tipo: texto, valor, percentual, sn)
const GRUPOS_ITEM = [
    ["Classificação", [["cfop", "CFOP", "texto"], ["cst", "CST do ICMS", "texto"], ["cst_ipi", "CST do IPI", "texto"], ["cst_pis", "CST do PIS", "texto"], ["cst_cofins", "CST da COFINS", "texto"]]],
    ["ICMS", [["base_icms", "Base", "valor"], ["inci_icms", "Incidência (%)", "percentual"], ["aliq_icms", "Alíquota (%)", "percentual"], ["valor_icms", "Valor", "valor"]]],
    ["ICMS-ST", [["base_st", "Base", "valor"], ["aliq_st", "Alíquota (%)", "percentual"], ["valor_st", "Valor", "valor"]]],
    ["IPI", [["base_ipi", "Base", "valor"], ["aliq_ipi", "Alíquota", "valor"], ["valor_ipi", "Valor", "valor"]]],
    ["PIS", [["base_pis", "Base", "valor"], ["aliq_pis", "Alíquota (%)", "percentual"], ["valor_pis", "Valor", "valor"]]],
    ["COFINS", [["base_cofins", "Base", "valor"], ["aliq_cofins", "Alíquota (%)", "percentual"], ["valor_cofins", "Valor", "valor"]]],
    ["Créditos", [["creditar_icms", "Creditar ICMS", "sn"], ["creditar_icmsst", "Creditar ICMS-ST", "sn"], ["creditar_ipi", "Creditar IPI", "sn"]]],
];

const valorTela = (tipo, v) => (tipo === "valor" || tipo === "percentual" ? String(Number(v || 0)).replace(".", ",") : String(v ?? "").trim());
const valorApi = (tipo, v) => (tipo === "valor" || tipo === "percentual" ? String(v).trim().replace(/\./g, "").replace(",", ".") : String(v).trim());

function campoItem(item, [chave, rotulo, tipo], liberados) {
    const id = `corr_${item.item}_${chave}`;
    const bloqueado = !liberados.includes(chave);
    const atributos = `id="${id}" data-item="${item.item}" data-campo="${chave}" data-tipo="${tipo}" data-original="${escapar(valorTela(tipo, item[chave]))}"${bloqueado ? " disabled" : ""}`;
    const controle = tipo === "sn"
        ? `<select class="form-control form-control-sm" ${atributos}><option value="S"${item[chave] === "S" ? " selected" : ""}>Sim</option><option value="N"${item[chave] !== "S" ? " selected" : ""}>Não</option></select>`
        : `<input type="text" inputmode="${tipo === "texto" ? "numeric" : "decimal"}" class="form-control form-control-sm${tipo !== "texto" ? " text-right" : ""}" value="${escapar(valorTela(tipo, item[chave]))}" ${atributos}>`;
    return `<div class="col-6 col-md-3 col-lg-2 mb-2"><label class="small mb-0" for="${id}">${rotulo}</label>${controle}</div>`;
}

/** Abre a correção da nota (já lida por verNota). Devolve true quando gravou. */
export function corrigirNota(n, { aoGravar }) {
    if (semPermissao("corrigir")) return;
    const ed = n.editavel || {};
    const liberados = ed.campos || [];
    const itens = (n.tributos && n.tributos.itens) || [];
    const $m = janela(`Corrigir a nota ${escapar(n.numero)} no espelho`, `${escapar(n.empresa_texto || "")} · ${escapar(n.participante || "")} · ${dataBr(n.data_saida_entrada)}`);
    const cabecalho = ed.cabecalho ? `
        <div class="card mb-3"><div class="card-body py-2"><h6 class="mb-2">Nota de entrada</h6><div class="form-row">
            <div class="col-12 col-md-6 mb-2"><label class="small mb-0" for="corr_chave">Chave de acesso</label>
                <input type="text" inputmode="numeric" maxlength="54" class="form-control form-control-sm grid-numero" id="corr_chave" value="${escapar(n.chave || "")}" data-original="${escapar(n.chave || "")}"></div>
            <div class="col-12 col-md-4 mb-2"><label class="small mb-0" for="corr_transacao">Transação</label>
                <select class="form-control form-control-sm" id="corr_transacao" data-original="${escapar(n.transacao)}">${(ed.transacoes || []).map((t) => `<option value="${t.valor}"${Number(t.valor) === Number(n.transacao) ? " selected" : ""}>${escapar(t.texto)}</option>`).join("")}</select></div>
            <div class="col-6 col-md-2 mb-2"><label class="small mb-0" for="corr_data">Data de entrada</label>
                <input type="date" class="form-control form-control-sm" id="corr_data" value="${escapar(n.data_saida_entrada || "")}" data-original="${escapar(n.data_saida_entrada || "")}"></div>
        </div></div></div>` : "";
    const cartoes = itens.map((i) => `
        <div class="card mb-2"><div class="card-body py-2">
            <div class="d-flex justify-content-between flex-wrap mb-1" style="gap:.5rem"><div class="grid-titulo">Item ${i.item} · ${escapar(i.descricao)}</div>
                <div class="grid-subtitulo">Total ${moeda(i.total)}${i.desconto ? ` · desconto ${moeda(i.desconto)}` : ""}</div></div>
            ${GRUPOS_ITEM.map(([grupo, campos]) => `<div class="small text-muted mt-1">${grupo}</div><div class="form-row">${campos.map((c) => campoItem(i, c, liberados)).join("")}</div>`).join("")}
        </div></div>`);
    $m.find(".modal-body").html(`
        ${ed.motivo ? `<div class="alert alert-info py-2 small"><i class="fas fa-info-circle mr-1"></i>${escapar(ed.motivo)}</div>` : ""}
        <p class="small text-muted">Os totais da nota são refeitos pela soma dos itens nos impostos alterados; o total da nota acompanha a diferença do IPI e do ICMS-ST. Itens alterados à mão ficam sem regra de tributação.</p>
        ${cabecalho}${cartoes.join("") || '<p class="text-muted">Nota sem produtos no espelho.</p>'}`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btnGravarCorrecao"><i class="fas fa-save mr-1"></i>Gravar a correção</button>');
    $m.find("#btnGravarCorrecao").on("click", async () => {
        const corpo = { itens: [] };
        const porItem = new Map();
        $m.find("[data-campo]:enabled").each((_, el) => {
            const $e = $(el);
            if (String($e.val()).trim() === String($e.data("original")).trim()) return;
            const item = Number($e.data("item"));
            if (!porItem.has(item)) porItem.set(item, { item });
            porItem.get(item)[$e.data("campo")] = valorApi($e.data("tipo"), $e.val());
        });
        corpo.itens = [...porItem.values()];
        if (ed.cabecalho) {
            const nota = {};
            if ($("#corr_chave").val().trim() !== String($("#corr_chave").data("original"))) nota.chave = $("#corr_chave").val().trim();
            if (String($("#corr_transacao").val()) !== String($("#corr_transacao").data("original"))) nota.transacao = Number($("#corr_transacao").val());
            if ($("#corr_data").val() !== String($("#corr_data").data("original"))) nota.data_saida_entrada = $("#corr_data").val();
            if (Object.keys(nota).length) corpo.nota = nota;
        }
        if (!corpo.itens.length && !corpo.nota) {
            toastr["info"]("Nada foi alterado.", "Espelho fiscal");
            return;
        }
        const $b = $m.find("#btnGravarCorrecao").prop("disabled", true);
        const d = await comConfirmacaoSped("PUT", `/contabil_espelho_fiscal/${encodeURIComponent(n.codigo)}`, corpo, "Não foi possível corrigir a nota");
        $b.prop("disabled", false);
        if (!d) return; // erro da API já avisado; os dados continuam na tela
        toastr["success"](d.message, "Espelho fiscal");
        $m.modal("hide");
        aoGravar();
    });
}

/* ------------------------------------------------------------------ auditoria */

export async function verAuditoria({ filiais, mes, aoAbrirNota }) {
    const $m = janela("Auditoria do espelho", `${mesBr(mes)} · notas que o SPED Fiscal leria com problema`);
    try {
        const d = await consultar(`/contabil_espelho_fiscal/auditoria?${new URLSearchParams({ filiais: filiais.join(","), mes })}`);
        const resumo = d.regras.map((r) => `<li class="d-flex justify-content-between"><span>${escapar(r.rotulo)}</span>
            <span class="badge badge-${r.notas ? "warning" : "success"} ml-2">${r.notas ? plural(r.notas, "nota", "notas") : "ok"}</span></li>`).join("");
        const linhas = d.notas.map((n) => `<tr>
            <td><a href="#" data-auditoria-nota="${n.codigo}" class="grid-titulo">Nota <span class="grid-numero">${escapar(n.numero)}</span></a>
                <div class="grid-subtitulo">${escapar(n.participante || "")} · ${dataBr(n.data_saida_entrada)}</div></td>
            <td>${seloEntSai(n)}</td>
            <td><ul class="small mb-0 pl-3">${n.problemas.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul></td></tr>`);
        $m.find(".modal-body").html(`
            <ul class="list-unstyled small mb-3">${resumo}</ul>
            ${d.limitado ? `<p class="small text-muted">Mostrando as primeiras ${d.notas.length} de ${d.total} notas.</p>` : ""}
            ${tabela([["Nota"], ["Tipo"], ["Problemas"]], linhas, "Nenhum problema encontrado nas notas do espelho deste mês.")}`);
        $m.on("click", "[data-auditoria-nota]", function (e) {
            e.preventDefault();
            const codigo = $(this).data("auditoria-nota");
            $m.one("hidden.bs.modal", () => aoAbrirNota(codigo));
            $m.modal("hide");
        });
    } catch (r) {
        falhou($m, r);
    }
}

/* ------------------------------------------------------------------ recalcular */

const listaMudancas = (lista) => `<ul class="small mb-0 pl-3">${lista.map((m) => `<li><b>${escapar(m.rotulo)}</b>: ${typeof m.atual === "number" ? numero(m.atual) : escapar(m.atual || "—")} → ${typeof m.recalculado === "number" ? numero(m.recalculado) : escapar(m.recalculado || "—")}</li>`).join("")}</ul>`;

/** Recalcula as notas escolhidas: mostra atual × recalculado e grava com a confirmação. Devolve true quando gravou. */
export async function recalcular(codigos) {
    const $m = janela(`Recalcular ${plural(codigos.length, "nota", "notas")}`, "Impostos pelas regras atuais de tributação (as mesmas do faturamento), comparados com o espelho");
    const r = await api_requisicao("POST", "/contabil_espelho_fiscal/recalcular", { codigos });
    if (!r.ok) {
        falhou($m, r);
        return false;
    }
    const notas = r.dados.notas;
    const SITUACAO = { igual: ["success", "Igual"], diferente: ["warning", "Muda"], fora: ["secondary", "Fora do recálculo"], erro: ["danger", "Erro no cálculo"] };
    const linhas = notas.map((n) => {
        const [cor, rotulo] = SITUACAO[n.situacao] || SITUACAO.erro;
        const detalhe = n.motivo ? `<span class="small">${escapar(n.motivo)}</span>`
            : `${n.totais.length ? `<div class="small text-muted">Nota</div>${listaMudancas(n.totais)}` : ""}${n.itens.map((i) => `<div class="small text-muted mt-1">Item ${i.item}</div>${listaMudancas(i.mudancas)}`).join("")}`;
        return `<tr><td><div class="grid-titulo">Nota <span class="grid-numero">${escapar(n.numero)}</span></div><div class="grid-subtitulo">empresa ${n.filial} · ${dataBr(n.data)}</div></td>
            <td><span class="badge badge-${cor}">${rotulo}</span></td><td>${detalhe || '<span class="small text-muted">Sem diferença.</span>'}</td></tr>`;
    });
    const mudam = notas.filter((n) => n.situacao === "diferente").length;
    $m.find(".modal-body").html(`<p class="small">${escapar(r.dados.message)}</p>${tabela([["Nota"], ["Resultado"], ["Atual → recalculado"]], linhas, "")}`);
    if (!mudam) return false;
    $m.find(".modal-footer").prepend(`<button type="button" class="btn btn-primary" id="btnGravarRecalculo"><i class="fas fa-calculator mr-1"></i>Gravar o recálculo (${mudam})</button>`);
    return new Promise((resolver) => {
        let gravou = false;
        $m.on("hidden.bs.modal", () => resolver(gravou));
        $m.find("#btnGravarRecalculo").on("click", async () => {
            if (semPermissao("recalcular")) return;
            const ok = await Swal.fire({
                icon: "question", title: `Gravar o recálculo de ${plural(mudam, "nota", "notas")}?`,
                html: "Os itens, os tributos e os totais das notas que mudam são regravados no espelho com os valores recalculados. As correções feitas à mão nelas se perdem.",
                showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
            });
            if (!ok.isConfirmed) return;
            const alvo = notas.filter((n) => n.situacao === "diferente").map((n) => n.codigo);
            const d = await comConfirmacaoSped("POST", "/contabil_espelho_fiscal/recalcular", { codigos: alvo, gravar: true }, "Não foi possível recalcular");
            if (!d) return;
            gravou = true;
            toastr["success"](d.message, "Espelho fiscal");
            $m.modal("hide");
        });
    });
}

export { avisarErroApi };
