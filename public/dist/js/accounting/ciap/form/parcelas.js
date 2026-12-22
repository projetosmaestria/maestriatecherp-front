import { escapar, moeda, dataBr, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { enviar } from "../utils/acoes.js";

/* Parcelas do bem na visualização: valor, índice e uso no SPED, com alterar, copiar para o mês seguinte e excluir. */

const mesBr = (c) => (c ? c.split("-").reverse().join("/") : "");
const campoValor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
export const lerValor = (t) => {
    const s = String(t || "").trim();
    const v = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(v) ? v : NaN;
};

function botao(acao, permissao, icone, titulo, id) {
    const aviso = avisoPermissao(permissao);
    return `<button type="button" class="btn btn-sm btn-light border" title="${titulo}" aria-label="${titulo}" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-parcela="${acao}" data-id="${id}"`}><i class="fas ${icone}"></i></button>`;
}

export function desenharParcelas(bem) {
    const parcelas = bem.parcelas.filter((p) => !p.baixa);
    $("#resumo_parcelas").text(parcelas.length ? `${bem.usadas} de ${bem.total_parcelas} usadas em SPED, saldo de ${moeda(bem.saldo)}` : "");
    $("#lista_parcelas").html(tabela([["Parcela"], ["Mês"], ["Movimento"], ["ICMS", true], ["DIFAL", true], ["Índice", true], ["Apropriado", true], [""]], bem.parcelas.map((p) => (p.baixa
        ? `<tr><td></td><td class="text-nowrap">${dataBr(p.data)}</td><td colspan="6">${escapar(p.tipo_nome)}${p.numero_nf && p.tipo === "AT" ? `, NF ${p.numero_nf}` : ""}</td></tr>`
        : `<tr><td class="text-nowrap">${p.numero}/${bem.total_parcelas}</td><td class="text-nowrap">${mesBr(p.competencia)}</td>
            <td>${escapar(p.tipo_nome)}${p.usada ? ` <span class="badge badge-success" title="${escapar(p.origem_uso)}">Usada</span>` : ""}${p.manual ? ' <span class="badge badge-light border">Alterada</span>' : ""}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(p.valor_icms)}</td><td class="text-right text-nowrap grid-numero">${moeda(p.valor_difal)}</td>
            <td class="text-right text-nowrap grid-numero">${p.indice === null ? "" : p.indice.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}</td>
            <td class="text-right text-nowrap grid-numero">${p.apropriado === null ? "" : moeda(p.apropriado)}</td>
            <td class="text-right text-nowrap">${p.usada ? "" : `<div class="btn-group">${botao("alterar", "parcela", "fa-pen", "Alterar a parcela", p.id)}${p.numero < bem.total_parcelas ? botao("duplicar", "duplicar", "fa-copy", "Copiar os valores para a parcela seguinte", p.id) : ""}${botao("excluir", "excluir-parcela", "fa-trash-alt", "Excluir a parcela", p.id)}</div>`}</td></tr>`)),
    bem.creditar === "S" ? "As parcelas ainda não foram geradas. Use Mais ações > Gerar as parcelas." : "Ative o crédito em Mais ações para gerar as parcelas."));
}

async function alterar(p) {
    const r = await Swal.fire({
        title: `Parcela ${p.numero} · ${mesBr(p.competencia)}`,
        html: `
            <div class="form-group text-left"><label for="parcela_icms">ICMS</label><input id="parcela_icms" class="form-control text-right" inputmode="decimal" value="${campoValor(p.valor_icms)}"></div>
            <div class="form-group text-left"><label for="parcela_difal">Diferencial de alíquota</label><input id="parcela_difal" class="form-control text-right" inputmode="decimal" value="${campoValor(p.valor_difal)}"></div>
            <div class="form-group text-left mb-0"><label for="parcela_tipo">Movimento</label><select id="parcela_tipo" class="form-control">
                <option value="IM">Imobilização de bem individual</option><option value="SI">Saldo inicial</option><option value="IA">Imobilização em andamento (componente)</option><option value="MC">Imobilização vinda do ativo circulante</option></select></div>`,
        didOpen: () => { document.getElementById("parcela_tipo").value = p.tipo; },
        showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f", focusConfirm: false,
        preConfirm: () => {
            const d = { valor_icms: lerValor(document.getElementById("parcela_icms").value), valor_difal: lerValor(document.getElementById("parcela_difal").value), tipo: document.getElementById("parcela_tipo").value };
            if (!(d.valor_icms >= 0) || !(d.valor_difal >= 0)) { Swal.showValidationMessage("Informe valores válidos, sem sinal negativo."); return false; }
            return d;
        },
    });
    if (!r.isConfirmed) return null;
    const dados = await enviar("PUT", `/contabil_ciap/parcelas/${p.id}`, r.value, "Não foi possível alterar a parcela");
    if (dados) toastr["success"]("Parcela alterada.", "Sucesso");
    return dados;
}

export function ligarParcelas({ bem, aoConcluir }) {
    $("#lista_parcelas").on("click", "[data-parcela]", async function () {
        const p = bem().parcelas.find((x) => String(x.id) === String($(this).attr("data-id")));
        const acao = $(this).attr("data-parcela");
        let feito = null;
        if (acao === "alterar") feito = await alterar(p);
        if (acao === "duplicar") feito = await enviar("POST", `/contabil_ciap/parcelas/${p.id}/duplicar`, {}, "Não foi possível copiar a parcela");
        if (acao === "excluir") {
            const r = await Swal.fire({ icon: "warning", title: `Excluir a parcela ${p.numero}?`, text: "O crédito deste mês não vai para o SPED Fiscal.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b" });
            if (r.isConfirmed) feito = await enviar("DELETE", `/contabil_ciap/parcelas/${p.id}`, undefined, "Não foi possível excluir a parcela");
        }
        if (feito) aoConcluir();
    });
}
