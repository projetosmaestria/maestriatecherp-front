import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro da tabela de isenção e redução do IR mensal (criar, editar e visualizar), como u_cadastrotabelareducao.pas
 * do desktop: vigência, valor e índice da redução e faixas (renda inicial, renda final e desconto simplificado).
 *   - no máximo 2 faixas: o cálculo do IR usa a 1ª (redução total) e a última (redução parcial);
 *   - o número da faixa é a posição e a renda inicial é automática (zero na 1ª; 0,01 depois do fim da anterior);
 *   - "Duplicar" (create?origem=<código>) abre a tabela nova com os valores e as faixas de outra, sem vigência;
 *   - "Simular o imposto" repete o cálculo das ordens de repasse e de locação (CalculoImposto2026 do desktop).
 * A API confere tudo de novo, inclusive a vigência que coincide com a de outra tabela (422 com a lista dos problemas).
 */

const MAX_FAIXAS = 2;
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
const indiceCampo = (v) => (v === null || v === undefined || v === "" ? "" : Number(v).toFixed(6));

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Campo numérico da faixa; o rótulo aparece só no celular (no desktop há o cabeçalho das colunas). */
function campoFaixa(classe, nome, valor, colunas, { automatico = false } = {}) {
    const bloqueio = leitura || automatico ? "disabled" : "";
    const dica = automatico && !leitura ? ' title="Preenchida automaticamente"' : "";
    return `
        <div class="${colunas}">
            <div class="form-group mb-2">
                <label class="d-md-none small mb-0">${nome}</label>
                <input type="number" class="form-control ${classe}" value="${escapar(valorCampo(valor))}" min="0" step="0.01" inputmode="decimal"
                    aria-label="${escapar(nome)}"${dica} ${bloqueio}>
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
            <div class="${leitura ? "col-12" : "col-10"} col-md-3">
                <div class="form-group mb-2">
                    <span class="badge badge-secondary faixa-numero mt-md-2"></span>
                    <small class="text-muted faixa-tipo ml-1"></small>
                </div>
            </div>
            ${remover}
            ${campoFaixa("faixa-inicial", "Renda inicial (R$)", f.renda_inicial ?? 0, "col-6 col-md-3", { automatico: true })}
            ${campoFaixa("faixa-final", "Renda final (R$)", f.renda_final, "col-6 col-md-2")}
            ${campoFaixa("faixa-desconto", "Desconto simplificado (R$)", f.desconto_simplificado, "col-12 col-md-3")}
        </div>`;
}

/** Número, tipo de redução e renda inicial automática de cada faixa; botão "Adicionar" só até 2 faixas. */
function numerarFaixas() {
    const $linhas = $("#lista_faixas .faixa-linha");
    let finalAnterior = null;
    $linhas.each((i, el) => {
        const $l = $(el);
        $l.find(".faixa-numero").text(`Faixa ${i + 1}`);
        $l.find(".faixa-tipo").text($linhas.length > 1 && i === 0 ? "redução total" : "redução parcial");
        const inicial = i === 0 ? 0 : finalAnterior !== null && finalAnterior !== "" ? (centavos(finalAnterior) + 1) / 100 : "";
        $l.find(".faixa-inicial").val(valorCampo(inicial));
        finalAnterior = $l.find(".faixa-final").val();
    });
    $("#faixas_vazio").toggleClass("d-none", $linhas.length > 0);
    $("#btn_adicionar_faixa").prop("disabled", $linhas.length >= MAX_FAIXAS)
        .attr("title", $linhas.length >= MAX_FAIXAS ? "No máximo 2 faixas: o cálculo usa a 1ª e a última" : null);
}

function desenharFaixas(faixas) {
    $("#lista_faixas").html(faixas.slice(0, MAX_FAIXAS).map(linhaFaixa).join(""));
    numerarFaixas();
}

function lerFaixas() {
    return $("#lista_faixas .faixa-linha").map((i, el) => {
        const $l = $(el);
        const valor = (classe) => $l.find("." + classe).val();
        return { renda_inicial: valor("faixa-inicial"), renda_final: valor("faixa-final"), desconto_simplificado: valor("faixa-desconto") };
    }).get();
}

/** Nova faixa no fim (até 2), já com o desconto simplificado da anterior. */
function adicionarFaixa() {
    const faixas = lerFaixas();
    if (faixas.length >= MAX_FAIXAS) return;
    const ultima = faixas[faixas.length - 1];
    $("#lista_faixas").append(linhaFaixa({ desconto_simplificado: ultima ? ultima.desconto_simplificado : "" }));
    numerarFaixas();
    alterado = true;
    $("#lista_faixas .faixa-linha").last().find(".faixa-final").trigger("focus");
}

// ---------------------------------------------------------------------------------------------------------------
// Simulação: mesma regra de CalculoImposto2026 (IMOBILIARIA/data_module/u_dm_ordensRepasse.pas e u_dm_ordens_locacoes.pas)

const tabelasIrpf = new Map();

/** Tabela do imposto de renda vigente na data (com as faixas), guardada por data; null se não houver. */
async function tabelaIrpfDa(dataIso) {
    if (!tabelasIrpf.has(dataIso)) {
        const busca = api_get("/tabela_irpf/", { texto: dataBr(dataIso), com_faixas: 1, limit: 1, offset: 0 })
            .then((r) => (r && Array.isArray(r.data) && r.data[0] ? r.data[0] : null))
            .catch(() => null);
        tabelasIrpf.set(dataIso, busca);
    }
    return tabelasIrpf.get(dataIso);
}

async function simular() {
    const $saida = $("#simular_resultado");
    const renda = Number($("#simular_renda").val());
    if (!$("#simular_renda").val() || !(renda > 0)) {
        $saida.html('<span class="text-muted">Informe um valor.</span>');
        return;
    }
    const faixas = lerFaixas().map((f) => ({ final: Number(f.renda_final) || 0, desconto: Number(f.desconto_simplificado) || 0 }));
    const valor = Number($("#valor_reducao").val()) || 0;
    const indice = Number($("#indice_reducao").val()) || 0;
    const vigencia = $("#data_vigencia_inicial").val();
    if (!faixas.length || !vigencia) {
        $saida.html('<span class="text-muted">Informe o início da vigência e ao menos uma faixa.</span>');
        return;
    }

    const primeira = faixas[0];
    const ultima = faixas[faixas.length - 1];
    const desconto = renda <= primeira.final ? primeira.desconto : ultima.desconto;
    const redutor = renda >= ultima.final ? 0 : valor - renda * indice;
    const base = renda - desconto;

    const irpf = await tabelaIrpfDa(vigencia);
    if (Number($("#simular_renda").val()) !== renda) return; // outro valor digitado enquanto buscava
    if (!irpf) {
        $saida.html(`<span class="text-danger">Não há tabela do imposto de renda vigente em ${dataBr(vigencia)}: sem ela, o cálculo não gera imposto.</span>`);
        return;
    }
    let faixaIr = null;
    let imposto = 0;
    for (const f of irpf.faixas || []) {
        if (base > f.valor_final) continue;
        faixaIr = f;
        if (f.faixa !== 1 && base >= f.valor_inicial) imposto = Math.max((base * f.aliquota) / 100 - f.deducao, 0);
        break;
    }
    const final = imposto > redutor ? imposto - redutor : 0;
    const linhas = [
        `Renda ${num(renda)} − desconto simplificado ${num(desconto)} = base ${num(base)}`,
        faixaIr && imposto > 0
            ? `Tabela do IR ${escapar(irpf.codigo)}, faixa ${faixaIr.faixa}: ${num(faixaIr.aliquota)}% × ${num(base)} − ${num(faixaIr.deducao)} = ${num(imposto)}`
            : `Tabela do IR ${escapar(irpf.codigo)}: base isenta, imposto 0,00`,
        renda >= ultima.final
            ? `Renda acima de ${num(ultima.final)}: sem redução`
            : `Redução: ${num(valor)} − (${num(renda)} × ${indice.toLocaleString("pt-BR", { minimumFractionDigits: 6 })}) = ${num(Math.max(redutor, 0))}`,
    ];
    $saida.html(`<div class="small">${linhas.map((l) => `<div>${l}</div>`).join("")}</div><strong>Imposto a reter: R$ ${num(final)}</strong>`);
}

// ---------------------------------------------------------------------------------------------------------------

function validar() {
    numerarFaixas();
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const inicial = $("#data_vigencia_inicial").val();
    const final = $("#data_vigencia_final").val();
    if (!inicial) pendentes.push({ campo: "#data_vigencia_inicial", texto: "Início da vigência" });
    if (!final) pendentes.push({ campo: "#data_vigencia_final", texto: "Fim da vigência" });
    if (inicial && final && final < inicial) pendentes.push({ campo: "#data_vigencia_final", texto: "O fim da vigência deve ser igual ou posterior ao início" });
    if (!(Number($("#valor_reducao").val()) > 0)) pendentes.push({ campo: "#valor_reducao", texto: "Valor da redução (maior que zero)" });
    const indice = Number($("#indice_reducao").val());
    if (!(indice > 0)) pendentes.push({ campo: "#indice_reducao", texto: "Índice de redução (maior que zero)" });
    else if (indice >= 1) pendentes.push({ campo: "#indice_reducao", texto: "O índice de redução deve ser menor que 1 (ex.: 0,133145)" });

    const $linhas = $("#lista_faixas .faixa-linha");
    if (!$linhas.length) pendentes.push({ campo: "#btn_adicionar_faixa", texto: "Inclua ao menos uma faixa" });
    $linhas.each((i, el) => {
        const $l = $(el);
        const nome = `Faixa ${i + 1}`;
        const $fim = $l.find(".faixa-final");
        const $desc = $l.find(".faixa-desconto");
        const vIni = Number($l.find(".faixa-inicial").val()) || 0;
        const vFim = Number($fim.val()) || 0;
        if (!(vFim > 0)) pendentes.push({ campo: $fim, texto: `${nome}: renda final` });
        else if (vFim <= vIni) pendentes.push({ campo: $fim, texto: `${nome}: a renda final deve ser maior que ${num(vIni)}` });
        if (!(Number($desc.val()) > 0)) pendentes.push({ campo: $desc, texto: `${nome}: desconto simplificado (maior que zero)` });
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
        valor_reducao: $("#valor_reducao").val(),
        indice_reducao: $("#indice_reducao").val(),
        faixas: lerFaixas(),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tabela_reducao/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/tabela_reducao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a tabela de redução do IR");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Tabela de redução do IR atualizada." : "Tabela de redução do IR cadastrada.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/realty/income_tax_reductions"), 600);
}

async function buscar(codigo) {
    const t = await api_get_id("/tabela_reducao/", codigo);
    return t && typeof t === "object" && Array.isArray(t.faixas) ? t : null;
}

function preencher(t, { comVigencia = true } = {}) {
    if (comVigencia) {
        $("#data_vigencia_inicial").val(t.data_vigencia_inicial || "");
        $("#data_vigencia_final").val(t.data_vigencia_final || "");
    }
    $("#valor_reducao").val(valorCampo(t.valor_reducao));
    $("#indice_reducao").val(indiceCampo(t.indice_reducao));
    desenharFaixas(t.faixas);
}

async function carregar(modo) {
    const t = await buscar($("#id").val());
    if (!t) {
        Swal.fire({ icon: "error", title: "Tabela de redução do IR não encontrada" }).then(() => (location.href = urlBase() + "/realty/income_tax_reductions"));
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
    if (t.faixas.length > MAX_FAIXAS) {
        $("#aviso_em_uso").removeClass("d-none").append(document.createTextNode(
            ` A tabela tinha ${t.faixas.length} faixas gravadas; o cálculo usa só a 1ª e a última. Ao salvar, ficam as 2 primeiras: confira os valores.`
        ));
    }
    return true;
}

/** "Duplicar": valores e faixas da tabela de origem; a vigência fica para o usuário informar. */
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
        `Cópia da <a href="${urlBase()}/realty/income_tax_reductions/view/${encodeURIComponent(t.codigo)}">tabela ${escapar(t.codigo)}</a> ` +
        `(${dataBr(t.data_vigencia_inicial)} a ${dataBr(t.data_vigencia_final)}): ajuste a vigência e os valores antes de salvar.`
    );
}

export function iniciarFormulario(modo) {
    leitura = modo === "view";
    $(async function () {
        if (modo === "create") {
            await carregarOrigem();
            if (!$("#lista_faixas .faixa-linha").length) desenharFaixas([{ renda_inicial: 0 }]);
        } else {
            iniciarHistorico({ tabela: "tabela_reducao", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
        }

        $("#simular_renda").on("input", simular);
        $("#form-tabela-reducao").on("input change", "#valor_reducao, #indice_reducao, #data_vigencia_inicial, #lista_faixas input", simular);
        if (leitura) return;

        $("#btn_adicionar_faixa").on("click", adicionarFaixa);
        $("#lista_faixas").on("click", ".btn-remover-faixa", function () {
            $(this).closest(".faixa-linha").remove();
            numerarFaixas();
            alterado = true;
            simular();
        });
        // A renda inicial da faixa seguinte acompanha a renda final da anterior
        $("#lista_faixas").on("input", ".faixa-final", numerarFaixas);
        // Enter no último campo da 1ª faixa adiciona a 2ª (como o desktop)
        $("#lista_faixas").on("keydown", ".faixa-desconto", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if ($(this).closest(".faixa-linha").is(":last-child")) adicionarFaixa();
        });

        $("#form-tabela-reducao").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#data_vigencia_inicial").trigger("focus");
    });
}
