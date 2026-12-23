import { escapar } from "../../../helpers/modal_busca.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * IBS/CBS digitado na nota de entrada (api/docs/nota_entrada/07_complementos.md): uma janela só para o produto, as ações
 * em lote e o serviço. O valor é o do POST /faturamentos e do POST /fiscal/impostos:
 *   { cst, classificacao, ibs_estadual | ibs_municipal | cbs: { aliquota, reducao, diferimento, devolucao }, regular }
 * A API confere o CST e a classificação de novo.
 */

const num = (v) => Number(v) || 0;
const lerNum = (v) => { const t = String(v ?? "").trim(); return t === "" ? 0 : Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t); };
const fmt = (v) => num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TRIBUTOS = [["ibs_estadual", "ibsEstadual", "IBS estadual"], ["ibs_municipal", "ibsMunicipal", "IBS municipal"], ["cbs", "cbs", "CBS"]];

let listas = null;
async function carregarListas() {
    if (listas) return true;
    const r = await api_requisicao("GET", "/fiscal/impostos/ibscbs");
    if (!r.ok) { avisarErroApi(r, "Não foi possível abrir o IBS/CBS"); return false; }
    listas = r.dados;
    return true;
}

/** IBS/CBS calculado (regra ou XML) no formato do digitado, para a janela abrir preenchida. Pura. */
export function digitadoDoCalculo(c) {
    if (!c || !c.cst) return null;
    const r = c.regular || {};
    const d2 = (v) => Math.round(num(v) * 100) / 100;
    return {
        cst: c.cst, classificacao: c.classificacaoTributaria,
        ...Object.fromEntries(TRIBUTOS.map(([k, chave]) => { const t = c[chave] || {}; return [k, { aliquota: d2(t.aliquota), reducao: d2(t.reducao), diferimento: d2(t.diferimento), devolucao: t.devolucao === "S" ? "S" : "N" }]; })),
        // A coluna do CST regular vem 000 mesmo sem tributação regular: só vale com a classificação
        ...(r.cst && r.classificacaoTributaria ? { regular: { cst: r.cst, classificacao: r.classificacaoTributaria, ...Object.fromEntries(TRIBUTOS.map(([k, chave]) => [k, d2(r[chave] && r[chave].aliquota)])) } } : {}),
    };
}

/** Etiqueta do item ou serviço com IBS/CBS digitado. */
export const linhaIbsCbs = (v) => (v ? `<span class="badge badge-light border mr-1">IBS/CBS digitado</span><span class="grid-subtitulo">CST ${escapar(v.cst)} · ${escapar(v.classificacao)}</span>` : "");

const opcao = (valor, texto, atual) => `<option value="${escapar(valor)}" ${valor === atual ? "selected" : ""}>${escapar(texto)}</option>`;
const opcoesClasse = (cst, atual) => {
    const lista = listas.classificacoes.filter((c) => c.cst === cst);
    return (lista.length === 1 ? "" : opcao("", cst ? "Escolha" : "Escolha antes o CST", atual)) + lista.map((c) => opcao(c.codigo, `${c.codigo} - ${c.descricao}`, atual)).join("");
};
const seletor = (id, rotulo, html, col) => `<div class="form-group ${col}"><label for="${id}" class="obrigatorio">${rotulo}</label><select id="${id}" class="form-control">${html}</select></div>`;
const campo = (id, rotulo, v) => `<div class="form-group col-4 mb-2"><label for="${id}" class="small mb-0">${rotulo}</label><input type="text" inputmode="decimal" autocomplete="off" class="form-control text-right" id="${id}" value="${fmt(v)}"></div>`;

/**
 * Abre a janela. opcoes: titulo, descricao, valor (digitado ou o calculado), extra (HTML no fim), voltar (texto do botão
 * que desfaz a digitação; sem ele, o botão não aparece) e aoAplicar(valor | null, $janela).
 */
export async function abrirIbsCbs({ titulo, descricao, valor, extra = "", voltar = "", aoAplicar }) {
    if (!(await carregarListas())) return;
    const v = valor || {};
    const r = v.regular || {};
    const csts = (soRegular) => listas.csts.filter((c) => !soRegular || c.regular);
    const opcoesCst = (soRegular, atual) => opcao("", "Escolha", atual) + csts(soRegular).map((c) => opcao(c.cst, `${c.cst} - ${c.descricao}`, atual)).join("");
    const $m = janela(titulo, escapar(descricao), "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-row">${seletor("ic_cst", "CST", opcoesCst(false, v.cst), "col-12 col-md-5")}${seletor("ic_classe", "Classificação tributária", opcoesClasse(v.cst, v.classificacao), "col-12 col-md-7")}</div>
        ${TRIBUTOS.map(([k, , nome]) => { const t = v[k] || {}; return `<fieldset class="mb-1"><legend class="h6 font-weight-bold mb-0">${nome}</legend><div class="form-row">
            ${campo(`ic_${k}_aliquota`, "Alíquota (%)", t.aliquota)}${campo(`ic_${k}_reducao`, "Redução (%)", t.reducao)}${campo(`ic_${k}_diferimento`, "Diferimento (%)", t.diferimento)}</div></fieldset>`; }).join("")}
        <div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="ic_regular" ${r.cst ? "checked" : ""}><label class="custom-control-label" for="ic_regular">Informar a tributação regular</label></div>
        <div id="ic_bloco_regular" class="mt-2">
            <div class="form-row">${seletor("ic_r_cst", "CST regular", opcoesCst(true, r.cst), "col-12 col-md-5")}${seletor("ic_r_classe", "Classificação regular", opcoesClasse(r.cst, r.classificacao), "col-12 col-md-7")}
                ${TRIBUTOS.map(([k, , nome]) => campo(`ic_r_${k}`, `${nome} (%)`, r[k])).join("")}</div>
        </div>
        <div class="ajuda mt-2">Substitui a regra fiscal só no IBS/CBS. A base continua a do cálculo, e o CST sem tributação zera os valores.</div>
        ${extra}<div class="campo-alerta text-danger mt-2" id="ic_erro" role="alert" style="white-space:pre-line"></div>`);
    const val = (id) => String($m.find(`#${id}`).val() || "");
    const exige = () => (listas.classificacoes.find((c) => c.codigo === val("ic_classe")) || {}).exige_regular;
    const mostrarRegular = () => {
        if (exige()) $m.find("#ic_regular").prop("checked", true);
        $m.find("#ic_regular").prop("disabled", !!exige());
        $m.find("#ic_bloco_regular").toggleClass("d-none", !$m.find("#ic_regular").is(":checked"));
    };
    $m.on("change", "#ic_cst", () => { $m.find("#ic_classe").html(opcoesClasse(val("ic_cst"), "")); mostrarRegular(); });
    $m.on("change", "#ic_r_cst", () => $m.find("#ic_r_classe").html(opcoesClasse(val("ic_r_cst"), "")));
    $m.on("change", "#ic_classe, #ic_regular", mostrarRegular);
    $m.on("input change", "input, select", () => $m.find("#ic_erro").text(""));
    mostrarRegular();

    const aplicar = () => {
        const faltas = [];
        const perc = (id, nome) => {
            const n = lerNum(val(id));
            if (!Number.isFinite(n) || n < 0 || n > 100 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) faltas.push([id, `${nome}: de 0 a 100, com até 2 casas decimais`]);
            return n;
        };
        const escolha = (id, nome) => { if (!val(id)) faltas.push([id, `escolha ${nome}`]); return val(id); };
        const novo = { cst: escolha("ic_cst", "o CST"), classificacao: escolha("ic_classe", "a classificação tributária") };
        for (const [k, , nome] of TRIBUTOS) {
            novo[k] = {
                aliquota: perc(`ic_${k}_aliquota`, `alíquota do ${nome}`), reducao: perc(`ic_${k}_reducao`, `redução do ${nome}`), diferimento: perc(`ic_${k}_diferimento`, `diferimento do ${nome}`),
                devolucao: (v[k] || {}).devolucao === "S" ? "S" : "N",
            };
        }
        if ($m.find("#ic_regular").is(":checked")) {
            novo.regular = { cst: escolha("ic_r_cst", "o CST regular"), classificacao: escolha("ic_r_classe", "a classificação regular") };
            for (const [k, , nome] of TRIBUTOS) novo.regular[k] = perc(`ic_r_${k}`, `alíquota regular do ${nome}`);
        }
        $m.find("#ic_erro").text(faltas.length ? `Corrija: ${faltas.map((f) => f[1]).join("; ")}.` : "");
        if (faltas.length) { $m.find(`#${faltas[0][0]}`).trigger("focus"); return; }
        aoAplicar(novo, $m);
        $m.modal("hide");
    };
    const $rodape = $m.find(".modal-footer");
    $rodape.find("[data-dismiss]").text("Cancelar");
    if (voltar) $('<button type="button" class="btn btn-outline-secondary mr-auto"></button>').text(voltar).on("click", () => { aoAplicar(null, $m); $m.modal("hide"); }).prependTo($rodape);
    $('<button type="button" class="btn btn-primary">Aplicar</button>').on("click", aplicar).appendTo($rodape);
    $m.on("keydown", "input[type=text]", (e) => { if (e.key === "Enter") { e.preventDefault(); aplicar(); } });
    $m.on("shown.bs.modal", () => $m.find("#ic_cst").trigger("focus"));
}
