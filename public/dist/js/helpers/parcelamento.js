import { abrirBusca } from "./modal_busca.js";
import { configBuscaCentroCusto, textoCentroCusto } from "./buscas/financeiro.js";

/*
 * Parcelamento do título novo (botão "Parcelar" do cadastro do desktop: Pagam_Div.pas e Receb_Div.pas), compartilhado por
 * Financeiro > Pagamentos e Financeiro > Contas a receber. Com 2 ou mais parcelas, a tela gera a grade a partir do valor,
 * do vencimento da 1ª parcela e das opções; cada parcela pode ter documento, valor, vencimento, competência e centro de
 * custo próprios. A gravação é única na API (POST /contas_pagar/parcelado ou /contas_receber/parcelado): tudo ou nada.
 *
 * A view tem o card "Parcelamento" (#qtd_parcelas, #parcelamento_detalhe, #grid_parcelas...) e os campos do título
 * #documento, #valor, #vencimento, #centro_custo_id/#centro_custo-texto, #col_parcela e #col_competencia.
 * O que muda entre as telas vem em iniciarParcelamento(): tamanho do documento e nome do campo do centro de custo na API.
 */

export const MAX_PARCELAS = 120;
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

let parcelas = [];
let aoAlterar = () => {};
let opcoes = { tamanhoDocumento: 50, campoCentro: "centro_custo" };

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const dois = (n) => String(n).padStart(2, "0");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// "1.234,56" -> 1234.56
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

const valorTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function dataUtc(iso) {
    const [a, m, d] = String(iso || "").split("-").map(Number);
    return a && m && d ? new Date(Date.UTC(a, m - 1, d)) : null;
}
const isoUtc = (d) => `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;
const diasNoMes = (ano, mes) => new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();

function somarDias(iso, dias) {
    const d = dataUtc(iso);
    d.setUTCDate(d.getUTCDate() + dias);
    return isoUtc(d);
}

// Mês seguinte com o dia pedido; sem esse dia no mês (31 em fevereiro), o último dia
function somarMeses(iso, meses, dia) {
    const d = dataUtc(iso);
    const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1));
    const ultimo = diasNoMes(alvo.getUTCFullYear(), alvo.getUTCMonth());
    alvo.setUTCDate(Math.min(dia, ultimo));
    return isoUtc(alvo);
}

const competenciaDe = (iso) => (dataUtc(iso) ? `${iso.substring(5, 7)}/${iso.substring(0, 4)}` : "");
const diaSemana = (iso) => (dataUtc(iso) ? dataUtc(iso).getUTCDay() : -1);

export const quantidade = () => Math.min(Math.max(parseInt($("#qtd_parcelas").val(), 10) || 1, 1), MAX_PARCELAS);
export const ativo = () => $("#qtd_parcelas").length > 0 && quantidade() > 1;
const dividir = () => $("#distribuicao_parcelas").val() !== "repetir";

/** Valor que a soma das parcelas precisa fechar. */
export function total() {
    const valor = r2(numeroDigitado($("#valor").val()));
    return dividir() ? valor : r2(valor * quantidade());
}

function documentoDa(i, q) {
    const base = $("#documento").val().trim();
    return base ? `${base}/${dois(i + 1)}-${dois(q)}` : "";
}

/** Gera de novo a grade a partir das opções (as edições feitas nela são refeitas). */
export function gerar() {
    const q = quantidade();
    const multiplo = q > 1;
    $("#parcelamento_detalhe").toggleClass("d-none", !multiplo);
    $("#col_parcela, #col_competencia").toggleClass("d-none", multiplo);
    $("label[for=valor]").text(multiplo && !dividir() ? "Valor de cada parcela" : multiplo ? "Valor total" : "Valor");
    $("label[for=vencimento]").text(multiplo ? "Vencimento da 1ª parcela" : "Vencimento");
    if (!multiplo) {
        parcelas = [];
        return;
    }

    const modoDia = $("#modo_parcelas").val() === "dia";
    $("#grupo_intervalo").toggleClass("d-none", modoDia);
    $("#grupo_dia").toggleClass("d-none", !modoDia);

    const vencimento = $("#vencimento").val();
    if (!dataUtc(vencimento)) {
        parcelas = [];
        desenhar();
        return;
    }
    const intervalo = Math.max(parseInt($("#intervalo_parcelas").val(), 10) || 0, 0);
    const dia = Math.min(Math.max(parseInt($("#dia_parcelas").val(), 10) || dataUtc(vencimento).getUTCDate(), 1), 31);
    const valor = r2(numeroDigitado($("#valor").val()));
    const parte = dividir() ? r2(valor / q) : valor;
    const centro = $("#centro_custo_id").val() || "";
    const centroNome = centro ? $("#centro_custo-texto").text() : "";

    parcelas = [];
    let soma = 0;
    for (let i = 0; i < q; i++) {
        const venc = i === 0 ? vencimento : modoDia ? somarMeses(vencimento, i, dia) : somarDias(vencimento, intervalo * i);
        const v = dividir() && i === q - 1 ? r2(valor - soma) : parte;
        soma = r2(soma + v);
        parcelas.push({ documento: documentoDa(i, q), valor: v, vencimento: venc, competencia: competenciaDe(venc), centro, centroNome });
    }
    desenhar();
}

function desenhar() {
    const q = parcelas.length;
    const ultimaFixa = dividir();
    if (!q) {
        $("#grid_parcelas tbody").html(`<tr><td colspan="7" class="text-muted text-center py-3">Informe o vencimento da 1ª parcela para gerar as parcelas.</td></tr>`);
        resumo();
        return;
    }
    $("#grid_parcelas tbody").html(parcelas.map((p, i) => {
        const ds = diaSemana(p.vencimento);
        const fimDeSemana = ds === 0 || ds === 6;
        const fixa = ultimaFixa && i === q - 1;
        return `<tr data-i="${i}">
            <td class="grid-numero">${dois(i + 1)}</td>
            <td><input type="text" class="form-control form-control-sm p-documento" maxlength="${opcoes.tamanhoDocumento}" value="${escapar(p.documento)}" aria-label="Documento da parcela ${i + 1}"></td>
            <td><input type="text" class="form-control form-control-sm text-right p-valor" inputmode="decimal" value="${valorTexto(p.valor)}" aria-label="Valor da parcela ${i + 1}"${fixa ? ' readonly title="A última parcela fecha o valor total"' : ""}></td>
            <td><input type="date" class="form-control form-control-sm p-vencimento" value="${escapar(p.vencimento)}" aria-label="Vencimento da parcela ${i + 1}"></td>
            <td class="text-nowrap p-dia ${fimDeSemana ? "text-danger font-weight-bold" : ""}">${ds >= 0 ? DIAS[ds] : ""}</td>
            <td><input type="text" class="form-control form-control-sm p-competencia" maxlength="7" inputmode="numeric" placeholder="MM/AAAA" value="${escapar(p.competencia)}" aria-label="Competência da parcela ${i + 1}"></td>
            <td><div class="input-group input-group-sm flex-nowrap">
                <span class="form-control form-control-sm text-truncate p-centro" style="min-width:120px">${escapar(p.centroNome || "")}</span>
                <div class="input-group-append"><button type="button" class="btn btn-default p-centro-buscar" title="Centro de custo da parcela ${i + 1}" aria-label="Centro de custo da parcela ${i + 1}"><i class="fa fa-search"></i></button></div>
            </div></td>
        </tr>`;
    }).join(""));
    resumo();
}

function resumo() {
    const soma = r2(parcelas.reduce((s, p) => s + (Number(p.valor) || 0), 0));
    const diferenca = r2(total() - soma);
    const fimDeSemana = parcelas.filter((p) => [0, 6].includes(diaSemana(p.vencimento))).length;
    $("#soma_parcelas").text(moeda(soma)).toggleClass("text-danger", dividir() && Math.abs(diferenca) > 0.009);
    $("#info_parcelas").html([
        parcelas.length ? `${parcelas.length} parcelas` : "",
        dividir() && parcelas.length && Math.abs(diferenca) > 0.009 ? `<span class="text-danger">diferença de ${moeda(diferenca)} para o valor total</span>` : "",
        fimDeSemana ? `<span class="text-danger">${fimDeSemana} vencimento(s) em sábado ou domingo</span>` : "",
    ].filter(Boolean).join(" · "));
}

// Valor editado (dividindo o total): as parcelas seguintes dividem o que falta e a última fecha, como o Grid1CellValidate do desktop
function redistribuir(i, valor) {
    const alvo = total();
    const n = parcelas.length;
    const antes = r2(parcelas.slice(0, i).reduce((s, p) => s + p.valor, 0));
    let atual = r2(Math.max(0, valor));
    if (antes + atual > alvo) atual = r2(alvo - antes);
    parcelas[i].valor = atual;
    const resto = r2(alvo - antes - atual);
    const seguintes = n - i - 1;
    const parte = r2(resto / seguintes);
    let soma = 0;
    for (let k = i + 1; k < n; k++) {
        parcelas[k].valor = k < n - 1 ? parte : r2(resto - soma);
        soma = r2(soma + parcelas[k].valor);
    }
    desenhar();
}

/** Centro de custo do título mudou: as parcelas que estavam com o anterior acompanham. */
export function centroPrincipalMudou(anterior) {
    if (!parcelas.length) return;
    const novo = $("#centro_custo_id").val() || "";
    const nome = novo ? $("#centro_custo-texto").text() : "";
    parcelas.forEach((p) => {
        if (String(p.centro || "") === String(anterior || "")) Object.assign(p, { centro: novo, centroNome: nome });
    });
    desenhar();
}

/** Pendências das parcelas para a validação única do formulário ({ campo, texto }). */
export function pendencias() {
    const lista = [];
    if (!ativo()) return lista;
    if (!$("#documento").val().trim()) lista.push({ campo: "#documento", texto: "Documento (obrigatório para parcelar)" });
    if (!parcelas.length) return lista;
    parcelas.forEach((p, i) => {
        const linha = `#grid_parcelas tr[data-i=${i}]`;
        if (!p.documento.trim()) lista.push({ campo: `${linha} .p-documento`, texto: `Parcela ${i + 1}: documento` });
        if (!(p.valor > 0)) lista.push({ campo: `${linha} .p-valor`, texto: `Parcela ${i + 1}: valor (maior que zero)` });
        if (!dataUtc(p.vencimento)) lista.push({ campo: `${linha} .p-vencimento`, texto: `Parcela ${i + 1}: vencimento` });
        if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(p.competencia)) lista.push({ campo: `${linha} .p-competencia`, texto: `Parcela ${i + 1}: competência (MM/AAAA)` });
    });
    const diferenca = r2(total() - parcelas.reduce((s, p) => s + p.valor, 0));
    if (dividir() && Math.abs(diferenca) > 0.009) lista.push({ campo: "#valor", texto: `Soma das parcelas diferente do valor total (diferença de ${moeda(diferenca)})` });
    return lista;
}

/** Parcelas no formato da gravação parcelada da API (centro de custo no campo `campoCentro`). */
export function paraGravar() {
    return parcelas.map((p) => ({
        documento: p.documento.trim(), valor: p.valor, vencimento: p.vencimento, competencia: p.competencia, [opcoes.campoCentro]: parseInt(p.centro, 10) || 0,
    }));
}

export const resumoGravacao = () => ({ quantidade: parcelas.length, total: r2(parcelas.reduce((s, p) => s + p.valor, 0)) });

/**
 * Liga o card. `alterou`: avisa a tela de alteração não salva; `tamanhoDocumento`: tamanho do documento no banco
 * (ct_pagar 30, ct_receb 50); `campoCentro`: nome do centro de custo na parcela enviada à API (depart ou centro_custo).
 */
export function iniciarParcelamento({ alterou, tamanhoDocumento, campoCentro } = {}) {
    aoAlterar = alterou || aoAlterar;
    opcoes = { tamanhoDocumento: tamanhoDocumento || opcoes.tamanhoDocumento, campoCentro: campoCentro || opcoes.campoCentro };
    let temporizador = null;
    const agendar = () => { clearTimeout(temporizador); temporizador = setTimeout(gerar, 250); };

    $("#qtd_parcelas, #intervalo_parcelas, #dia_parcelas").on("input", agendar);
    $("#qtd_parcelas").on("change", function () { $(this).val(quantidade()); gerar(); });
    $("#distribuicao_parcelas, #modo_parcelas").on("change", function () {
        if (this.id === "modo_parcelas" && !$("#dia_parcelas").val() && dataUtc($("#vencimento").val())) {
            $("#dia_parcelas").val(dataUtc($("#vencimento").val()).getUTCDate());
        }
        gerar();
    });
    $("#valor").on("input", () => { if (ativo()) agendar(); });
    $("#vencimento").on("change", () => { if (ativo()) gerar(); });
    // Documento do título: refaz só o documento das parcelas
    $("#documento").on("input", () => {
        if (!ativo()) return;
        parcelas.forEach((p, i) => { p.documento = documentoDa(i, parcelas.length); });
        $("#grid_parcelas .p-documento").each(function (i) { $(this).val(parcelas[i] ? parcelas[i].documento : ""); });
    });

    const $grade = $("#grid_parcelas");
    $grade.on("input", ".p-documento", function () { parcelas[$(this).closest("tr").data("i")].documento = $(this).val(); aoAlterar(); });
    $grade.on("input", ".p-competencia", function () {
        const d = $(this).val().replace(/\D/g, "").slice(0, 6);
        $(this).val(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
        parcelas[$(this).closest("tr").data("i")].competencia = $(this).val();
        aoAlterar();
    });
    $grade.on("change", ".p-valor", function () {
        const i = $(this).closest("tr").data("i");
        const valor = numeroDigitado($(this).val());
        if (dividir()) redistribuir(i, valor);
        else { parcelas[i].valor = r2(valor); desenhar(); }
        aoAlterar();
    });
    $grade.on("change", ".p-vencimento", function () {
        const p = parcelas[$(this).closest("tr").data("i")];
        p.vencimento = $(this).val();
        p.competencia = competenciaDe(p.vencimento);
        desenhar();
        aoAlterar();
    });
    $grade.on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); $(e.target).trigger("change"); } });
    $grade.on("click", ".p-centro-buscar, .p-centro", function () {
        const i = $(this).closest("tr").data("i");
        abrirBusca({
            ...configBuscaCentroCusto({ titulo: `Centro de custo da parcela ${i + 1}` }),
            aoSelecionar: (r) => { Object.assign(parcelas[i], { centro: r.codigo, centroNome: textoCentroCusto(r) }); desenhar(); aoAlterar(); },
            aoLimpar: () => { Object.assign(parcelas[i], { centro: "", centroNome: "" }); desenhar(); aoAlterar(); },
            temValor: () => !!parcelas[i].centro,
        });
    });
    gerar();
}
