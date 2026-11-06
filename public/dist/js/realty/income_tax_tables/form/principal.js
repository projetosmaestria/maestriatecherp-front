import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro da tabela do imposto de renda - pessoa física (criar, editar e visualizar), como u_cadastrotabelairpf.pas
 * do desktop: vigência, dedução por dependente e faixas (base inicial, base final, alíquota e parcela a deduzir).
 *   - o número da faixa é a posição na lista (o "Renumerar" do desktop fica automático);
 *   - cada faixa começa 0,01 depois do fim da anterior (a próxima já vem com a base inicial sugerida);
 *   - "Duplicar" (create?origem=<código>) abre a tabela nova com a dedução e as faixas de outra, sem vigência.
 * A API confere tudo de novo, inclusive a vigência que coincide com a de outra tabela (422 com a lista dos problemas).
 */

const SELOS = {
    V: '<span class="badge badge-success">Vigente</span>',
    F: '<span class="badge badge-info">Futura</span>',
    E: '<span class="badge badge-light border">Encerrada</span>',
};

let alterado = false;
let leitura = false;

const urlBase = () => window.base_url || "";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const num = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const centavos = (v) => Math.round(Number(v) * 100);
const valorCampo = (v) => (v === null || v === undefined || v === "" ? "" : Number(v).toFixed(2));

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Campo numérico da faixa; o rótulo aparece só no celular (no desktop há o cabeçalho das colunas). */
function campoFaixa(classe, nome, valor, colunas, extra = "") {
    return `
        <div class="${colunas}">
            <div class="form-group mb-2">
                <label class="d-md-none small mb-0">${nome}</label>
                <input type="number" class="form-control ${classe}" value="${escapar(valorCampo(valor))}" min="0" step="0.01" inputmode="decimal"
                    aria-label="${escapar(nome)}" ${extra} ${leitura ? "disabled" : ""}>
            </div>
        </div>`;
}

function linhaFaixa(f = {}) {
    // No celular o botão de remover fica ao lado do número da faixa; no desktop, no fim da linha
    const remover = leitura ? "" : `
        <div class="col-2 col-md-1 order-md-last text-right">
            <button type="button" class="btn btn-light border btn-sm btn-remover-faixa mt-md-1" title="Remover a faixa"><i class="fas fa-trash-alt"></i></button>
        </div>`;
    return `
        <div class="row faixa-linha align-items-start border-bottom mb-2">
            <div class="${leitura ? "col-12" : "col-10"} col-md-1"><div class="form-group mb-2"><span class="badge badge-secondary faixa-numero mt-md-2"></span></div></div>
            ${remover}
            ${campoFaixa("faixa-inicial", "Base de cálculo inicial (R$)", f.valor_inicial ?? 0, "col-6 col-md-3")}
            ${campoFaixa("faixa-final", "Base de cálculo final (R$)", f.valor_final, "col-6 col-md-3")}
            ${campoFaixa("faixa-aliquota", "Alíquota (%)", f.aliquota ?? 0, "col-6 col-md-2", 'max="99.99"')}
            ${campoFaixa("faixa-deducao", "Parcela a deduzir (R$)", f.deducao ?? 0, "col-6 col-md-2")}
        </div>`;
}

function numerarFaixas() {
    const $linhas = $("#lista_faixas .faixa-linha");
    $linhas.each((i, el) => $(el).find(".faixa-numero").text(`Faixa ${i + 1}`));
    $("#faixas_vazio").toggleClass("d-none", $linhas.length > 0);
}

function desenharFaixas(faixas) {
    $("#lista_faixas").html(faixas.map(linhaFaixa).join(""));
    numerarFaixas();
}

function lerFaixas() {
    return $("#lista_faixas .faixa-linha").map((i, el) => {
        const $l = $(el);
        const valor = (classe) => $l.find("." + classe).val();
        return {
            valor_inicial: valor("faixa-inicial"),
            valor_final: valor("faixa-final"),
            aliquota: valor("faixa-aliquota"),
            deducao: valor("faixa-deducao"),
        };
    }).get();
}

/** Nova faixa no fim, já começando 0,01 depois do fim da anterior. */
function adicionarFaixa() {
    const faixas = lerFaixas();
    const ultima = faixas[faixas.length - 1];
    const inicial = ultima && ultima.valor_final !== "" ? (centavos(ultima.valor_final) + 1) / 100 : 0;
    $("#lista_faixas").append(linhaFaixa({ valor_inicial: inicial }));
    numerarFaixas();
    alterado = true;
    $("#lista_faixas .faixa-linha").last().find(".faixa-final").trigger("focus");
}

/** Mesma regra das rotinas de IR do desktop (holerite, IRPF da imobiliária, ordens de repasse e locação). */
function simular() {
    const $saida = $("#simular_resultado");
    const base = Number($("#simular_base").val());
    if (!$("#simular_base").val() || !(base >= 0)) {
        $saida.html('<span class="text-muted">Informe um valor.</span>');
        return;
    }
    const faixas = lerFaixas().map((f) => ({
        valor_inicial: Number(f.valor_inicial) || 0, valor_final: Number(f.valor_final) || 0, aliquota: Number(f.aliquota) || 0, deducao: Number(f.deducao) || 0,
    }));
    const indice = faixas.findIndex((f) => base <= f.valor_final);
    if (indice < 0) {
        $saida.html('<span class="text-danger">O valor passa da base final da última faixa: nenhuma faixa se aplica.</span>');
        return;
    }
    const f = faixas[indice];
    if (indice === 0 || base < f.valor_inicial || f.aliquota === 0) {
        const motivo = base < f.valor_inicial ? ` (o valor fica no intervalo antes da faixa ${indice + 1})` : "";
        $saida.html(`<strong>Faixa ${indice + 1}</strong> · isento: imposto R$ 0,00${motivo}`);
        return;
    }
    const bruto = (base * f.aliquota) / 100;
    const imposto = Math.max(bruto - f.deducao, 0);
    $saida.html(`<strong>Faixa ${indice + 1}</strong> · ${num(f.aliquota)}% × ${num(base)} = ${num(bruto)} − ${num(f.deducao)} = <strong>imposto R$ ${num(imposto)}</strong>`);
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const inicial = $("#data_vigencia_inicial").val();
    const final = $("#data_vigencia_final").val();
    if (!inicial) pendentes.push({ campo: "#data_vigencia_inicial", texto: "Início da vigência" });
    if (!final) pendentes.push({ campo: "#data_vigencia_final", texto: "Fim da vigência" });
    if (inicial && final && final < inicial) pendentes.push({ campo: "#data_vigencia_final", texto: "O fim da vigência deve ser igual ou posterior ao início" });
    if (!(Number($("#deducao_dependente").val()) > 0)) pendentes.push({ campo: "#deducao_dependente", texto: "Dedução por dependente (maior que zero)" });

    const $linhas = $("#lista_faixas .faixa-linha");
    if (!$linhas.length) pendentes.push({ campo: "#btn_adicionar_faixa", texto: "Inclua ao menos uma faixa" });
    let finalAnterior = null;
    $linhas.each((i, el) => {
        const $l = $(el);
        const nome = `Faixa ${i + 1}`;
        const $ini = $l.find(".faixa-inicial");
        const $fim = $l.find(".faixa-final");
        const $aliq = $l.find(".faixa-aliquota");
        const $ded = $l.find(".faixa-deducao");
        const vIni = Number($ini.val()) || 0;
        const vFim = Number($fim.val()) || 0;
        const vAliq = Number($aliq.val()) || 0;
        const vDed = Number($ded.val()) || 0;
        if (!(vFim > 0)) pendentes.push({ campo: $fim, texto: `${nome}: base final` });
        else if (vFim <= vIni) pendentes.push({ campo: $fim, texto: `${nome}: a base final deve ser maior que a base inicial` });
        if (vAliq < 0 || vAliq > 99.99) pendentes.push({ campo: $aliq, texto: `${nome}: alíquota entre 0 e 99,99%` });
        if (vIni > 0 && vAliq === 0) pendentes.push({ campo: $aliq, texto: `${nome}: com base inicial maior que zero, a alíquota deve ser maior que zero` });
        if (vAliq > 0 && vDed === 0) pendentes.push({ campo: $ded, texto: `${nome}: com alíquota maior que zero, informe a parcela a deduzir` });
        if (finalAnterior !== null) {
            const diferenca = centavos(vIni) - centavos(finalAnterior);
            if (diferenca <= 0) pendentes.push({ campo: $ini, texto: `${nome}: a base inicial deve ser maior que ${num(finalAnterior)} (fim da faixa ${i})` });
            else if (diferenca > 1) pendentes.push({ campo: $ini, texto: `${nome}: a base inicial deve ser ${num((centavos(finalAnterior) + 1) / 100)} (sem intervalo depois da faixa ${i})` });
        }
        finalAnterior = vFim;
    });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        data_vigencia_inicial: $("#data_vigencia_inicial").val(),
        data_vigencia_final: $("#data_vigencia_final").val(),
        deducao_dependente: $("#deducao_dependente").val(),
        faixas: lerFaixas(),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tabela_irpf/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/tabela_irpf/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a tabela do imposto de renda");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Tabela do imposto de renda atualizada." : "Tabela do imposto de renda cadastrada.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/realty/income_tax_tables"), 600);
}

async function buscar(codigo) {
    const t = await api_get_id("/tabela_irpf/", codigo);
    return t && typeof t === "object" && Array.isArray(t.faixas) ? t : null;
}

function preencher(t, { comVigencia = true } = {}) {
    if (comVigencia) {
        $("#data_vigencia_inicial").val(t.data_vigencia_inicial || "");
        $("#data_vigencia_final").val(t.data_vigencia_final || "");
    }
    $("#deducao_dependente").val(valorCampo(t.deducao_dependente));
    desenharFaixas(t.faixas);
}

async function carregar(modo) {
    const t = await buscar($("#id").val());
    if (!t) {
        Swal.fire({ icon: "error", title: "Tabela do imposto de renda não encontrada" }).then(() => (location.href = urlBase() + "/realty/income_tax_tables"));
        return false;
    }
    preencher(t);
    $("#situacao").html(SELOS[t.situacao] || escapar(t.situacao_nome));
    $("#data_cadastro").text(dataBr(t.data_cadastro));
    $("#data_alteracao").text(dataBr(t.data_alteracao));
    if (modo === "edit" && t.situacao !== "F") {
        $("#aviso_em_uso").removeClass("d-none").text(t.situacao === "V"
            ? "Esta tabela está em vigor: a alteração vale para os próximos cálculos de IR (e para os recálculos de períodos dentro da vigência)."
            : "A vigência desta tabela já terminou: a alteração afeta os recálculos de períodos dentro da vigência.");
    }
    return true;
}

/** "Duplicar": dedução e faixas da tabela de origem; a vigência fica para o usuário informar. */
async function carregarOrigem() {
    const codigo = $("#origem").val();
    if (!codigo) return;
    const t = await buscar(codigo);
    if (!t) {
        toastr["warning"]("A tabela de origem não foi encontrada: a nova tabela começa vazia.");
        return;
    }
    preencher(t, { comVigencia: false });
    if (t.data_vigencia_final) {
        // Sugestão: começar no dia seguinte ao fim da tabela de origem
        const d = new Date(t.data_vigencia_final + "T12:00:00");
        d.setDate(d.getDate() + 1);
        $("#data_vigencia_inicial").val(d.toISOString().slice(0, 10));
    }
    $("#aviso_duplicada").removeClass("d-none").html(
        `Cópia da <a href="${urlBase()}/realty/income_tax_tables/view/${encodeURIComponent(t.codigo)}">tabela ${escapar(t.codigo)}</a> ` +
        `(${dataBr(t.data_vigencia_inicial)} a ${dataBr(t.data_vigencia_final)}): ajuste a vigência e os valores antes de salvar.`
    );
}

export function iniciarFormulario(modo) {
    leitura = modo === "view";
    $(async function () {
        if (modo === "create") {
            await carregarOrigem();
            if (!$("#lista_faixas .faixa-linha").length) desenharFaixas([{ valor_inicial: 0 }]);
        } else {
            iniciarHistorico({ tabela: "tabela_irpf", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
        }

        $("#simular_base").on("input", simular);
        $("#lista_faixas").on("input", "input", simular);
        if (leitura) return;

        $("#btn_adicionar_faixa").on("click", adicionarFaixa);
        $("#lista_faixas").on("click", ".btn-remover-faixa", function () {
            $(this).closest(".faixa-linha").remove();
            numerarFaixas();
            alterado = true;
            simular();
        });
        // Enter no último campo da faixa adiciona a próxima (como o desktop)
        $("#lista_faixas").on("keydown", ".faixa-deducao", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if ($(this).closest(".faixa-linha").is(":last-child")) adicionarFaixa();
        });

        $("#form-tabela-irpf").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#data_vigencia_inicial").trigger("focus");
    });
}
