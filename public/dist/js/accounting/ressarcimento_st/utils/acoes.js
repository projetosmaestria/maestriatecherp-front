import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, janela, escapar, moeda, qtd, dataBr, base } from "../../../helpers/acoes_registro.js";
import { lerNumero, formatarNumero } from "../../../general/products/form/numeros.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";

/*
 * Ações do ressarcimento de ST, usadas na listagem, na prévia e na apuração: apurar, fechar, reabrir, informar o valor
 * de uma compra e exportar os itens. A API confere a permissão (1066) e devolve o motivo quando não dá.
 */

const COR = "#375265";
const API = "/contabil_ressarcimento_st";
export const mesBr = (periodo) => String(periodo || "").split("-").reverse().join("/");

/** Envia e avisa; devolve os dados ou null quando a API recusou (o aviso já apareceu). */
async function enviar(metodo, url, corpo, falha) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) { await avisarErroApi(r, falha); return null; }
    return r.dados || {};
}

/** Resultado do cálculo: com avisos, janela com a lista; sem eles, só a mensagem. */
async function mostrarResultado(r) {
    if (!r.avisos || !r.avisos.length) { toastr[r.pendentes ? "warning" : "success"](escapar(r.message)); return; }
    await Swal.fire({
        icon: "info", title: "Mês apurado", confirmButtonText: "Entendi", confirmButtonColor: COR,
        html: `<p>${escapar(r.message)}</p><ul class="text-left small mb-0">${r.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`,
    });
}

export async function apurar({ filial, ano, mes }) {
    const r = await enviar("POST", `${API}/`, { filial, ano, mes }, "Não foi possível apurar o mês");
    if (r) await mostrarResultado(r);
    return r;
}

/** Refaz vários meses, do mais antigo para o mais novo (o saldo de um entra no seguinte). Para no primeiro erro. */
export async function apurarVarios(registros) {
    const ordenados = [...registros].sort((a, b) => a.periodo.localeCompare(b.periodo) || a.filial - b.filial);
    let feitos = 0;
    let pendentes = 0;
    for (const x of ordenados) {
        const r = await api_requisicao("POST", `${API}/`, { filial: x.filial, ano: x.ano, mes: x.mes });
        if (!r.ok) {
            await avisarErroApi(r, `${feitos ? `${feitos} apurado(s). ` : ""}Parou em ${mesBr(x.periodo)}, empresa ${x.empresa}`);
            return feitos;
        }
        feitos += 1;
        if (r.dados.pendentes) pendentes += 1;
    }
    toastr[pendentes ? "warning" : "success"](`${feitos} ${feitos === 1 ? "mês apurado" : "meses apurados"}${pendentes ? `, ${pendentes} com pendências` : ""}.`);
    return feitos;
}

/** Janela "Apurar mês": empresa e mês (o anterior, de início). Abre a apuração ao terminar. */
export function abrirApurar({ empresas, filial }) {
    const hoje = new Date();
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const inicial = empresas.find((e) => String(e.valor) === String(filial) && e.atende) || empresas.find((e) => e.atende) || {};
    const $m = janela("Apurar mês", "Calcula o ST a recuperar com as notas do espelho fiscal", "");
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="apurar_filial" class="obrigatorio">Empresa</label>
            <select id="apurar_filial" class="form-control">${empresas.map((e) => `<option value="${escapar(e.valor)}"${e.atende ? "" : " disabled"}${e.valor === inicial.valor ? " selected" : ""}>${escapar(e.texto)}${e.atende ? "" : ` (${escapar(e.uf || "sem UF")}: ainda não atendida)`}</option>`).join("")}</select>
            <div class="ajuda">O cálculo atende empresas do Paraná, de Santa Catarina e do Rio Grande do Sul.</div></div>
        <div class="form-group mb-0"><label for="apurar_mes" class="obrigatorio">Mês</label>
            <input type="month" id="apurar_mes" class="form-control" min="2000-01" max="2099-12" value="${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, "0")}">
            <div class="ajuda">Sincronize antes o espelho fiscal do mês. Um mês já apurado é calculado de novo.</div></div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="apurar_gravar">Apurar</button>');
    $m.on("click", "#apurar_gravar", async function () {
        const [ano, mes] = String($m.find("#apurar_mes").val() || "").split("-").map(Number);
        const empresa = Number($m.find("#apurar_filial").val());
        $m.find("#apurar_mes").toggleClass("is-invalid", !mes);
        $m.find("#apurar_filial").toggleClass("is-invalid", !empresa);
        if (!mes || !empresa) return;
        $(this).prop("disabled", true);
        const r = await apurar({ filial: empresa, ano, mes });
        if (r) location.href = `${base()}/accounting/ressarcimento_st/view/${encodeURIComponent(r.codigo)}`;
        else $(this).prop("disabled", false);
    });
}

// Número pedido ao fechar: no PR e em SC ele vai para o SPED Fiscal junto com o crédito
const VAI_PARA_O_SPED = "Obrigatório para o SPED Fiscal lançar o crédito com o cálculo do SAX Web.";
const NUMERO_DO_PEDIDO = {
    PR: { rotulo: "Protocolo do ADRC-ST", ajuda: VAI_PARA_O_SPED },
    SC: { rotulo: "Número da AUC (autorização de utilização de crédito)", ajuda: VAI_PARA_O_SPED },
};

export async function fechar(r) {
    const numero = NUMERO_DO_PEDIDO[r.uf] || { rotulo: "Protocolo do pedido (se houver)" };
    const d = await Swal.fire({
        title: `Fechar ${mesBr(r.periodo)}?`,
        html: `<p>O valor de <b>${moeda(r.valor_total)}</b> fica travado: as compras usadas não mudam mais. Dá para reabrir enquanto o SPED Fiscal do mês não for transmitido.</p>
            <div class="form-group text-left mb-0"><label for="fechar_protocolo">${numero.rotulo}</label><input id="fechar_protocolo" class="form-control" maxlength="60" autocomplete="off">${numero.ajuda ? `<small class="ajuda">${numero.ajuda}</small>` : ""}</div>`,
        showCancelButton: true, confirmButtonText: "Fechar o mês", cancelButtonText: "Cancelar", confirmButtonColor: COR, focusConfirm: false,
        preConfirm: () => ({ protocolo: document.getElementById("fechar_protocolo").value.trim() }),
    });
    if (!d.isConfirmed) return null;
    const feito = await enviar("POST", `${API}/${encodeURIComponent(r.codigo)}/fechar`, d.value, "Não foi possível fechar o mês");
    if (feito) toastr["success"](escapar(feito.message));
    return feito;
}

export async function reabrir(r) {
    const d = await Swal.fire({
        icon: "warning", title: `Reabrir ${mesBr(r.periodo)}?`, text: "O mês volta a poder ser apurado de novo. O valor pode mudar se as notas mudaram.",
        showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Cancelar", confirmButtonColor: COR,
    });
    if (!d.isConfirmed) return null;
    const feito = await enviar("POST", `${API}/${encodeURIComponent(r.codigo)}/reabrir`, {}, "Não foi possível reabrir o mês");
    if (feito) toastr["success"](escapar(feito.message));
    return feito;
}

/**
 * Janela com a base e a alíquota do ST da compra. `fila` = compras ainda sem valor: "Salvar e próxima" passa por elas.
 * aoConcluir é chamado ao fechar a janela, se alguma foi gravada.
 */
export function informarValor({ compra, fila = [], aoConcluir }) {
    let atual = compra;
    let gravou = false;
    const restantes = fila.filter((c) => c.codigo !== compra.codigo);
    const $m = janela("Valor do ST da compra", "", "");
    const desenhar = () => {
        $m.find(".modal-header .grid-subtitulo").text(`NF ${atual.numero_nf} de ${dataBr(atual.data)} · ${atual.fornecedor}`);
        const v = (campo) => (atual[campo] ? formatarNumero(atual[campo]) : "");
        $m.find(".modal-body").html(`
            <div class="mb-3"><div class="grid-titulo">${escapar(atual.produto_nome)}</div><div class="grid-subtitulo">Item ${atual.item} · ${qtd(atual.quantidade, 4)} na unidade base · ${moeda(atual.total)}</div></div>
            ${atual.so_aliquota ? `<div class="form-group"><label>ICMS ST da compra</label><div class="form-control-plaintext py-0">Já conhecido (destacado na nota ou pago em guia). Falta só a alíquota.</div></div>`
        : `<div class="form-group"><label for="compra_base" class="obrigatorio">Base de cálculo do ST retido</label><input id="compra_base" class="form-control text-right" inputmode="decimal" autocomplete="off" value="${v("base_st")}"><div class="ajuda">Total do item, não por unidade. Costuma estar nas informações complementares da nota.</div></div>`}
            <div class="form-group${atual.so_aliquota ? " mb-0" : ""}"><label for="compra_aliquota" class="obrigatorio">Alíquota interna do produto (%)</label><input id="compra_aliquota" class="form-control text-right" inputmode="decimal" autocomplete="off" value="${v("aliquota_st")}"></div>
            ${atual.so_aliquota ? "" : `<div class="form-group mb-0"><label for="compra_fcp">FCP retido por ST</label><input id="compra_fcp" class="form-control text-right" inputmode="decimal" autocomplete="off" value="${v("valor_fcp_st")}"><div class="ajuda">No PR e em SC, só para conferência: fica fora do total. No RS, soma ao ICMS ST.</div></div>`}`);
        $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">${gravou ? "Fechar" : "Cancelar"}</button>
            ${restantes.length ? `<button type="button" class="btn btn-outline-primary compra-gravar" data-proxima="1">Salvar e próxima (${restantes.length})</button>` : ""}
            <button type="button" class="btn btn-primary compra-gravar">Salvar</button>`);
        $m.find("input").first().trigger("focus");
    };
    $m.one("shown.bs.modal", () => $m.find("input").first().trigger("focus"));
    $m.on("input", "input.is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("click", ".compra-gravar", async function () {
        const ler = (id) => lerNumero($m.find(id).val());
        const corpo = { base_st: ler("#compra_base"), aliquota_st: ler("#compra_aliquota"), valor_fcp_st: ler("#compra_fcp") };
        const invalidos = { "#compra_base": !atual.so_aliquota && !(corpo.base_st > 0), "#compra_aliquota": !(corpo.aliquota_st > 0 && corpo.aliquota_st < 100), "#compra_fcp": !(corpo.valor_fcp_st >= 0) };
        Object.entries(invalidos).forEach(([id, ruim]) => $m.find(id).toggleClass("is-invalid", ruim));
        const primeiro = Object.keys(invalidos).find((id) => invalidos[id]);
        if (primeiro) { $m.find(primeiro).trigger("focus"); return; }
        const $botoes = $m.find(".compra-gravar").prop("disabled", true);
        const r = await enviar("PUT", `${API}/compras/${encodeURIComponent(atual.codigo)}`, corpo, "Não foi possível gravar o valor");
        $botoes.prop("disabled", false);
        if (!r) return;
        gravou = true;
        toastr["success"](`NF ${atual.numero_nf}: ICMS próprio ${moeda(r.valor_icms)} e ICMS ST ${moeda(r.valor_st)}.`);
        if ($(this).data("proxima") && restantes.length) { atual = restantes.shift(); desenhar(); } else $m.modal("hide");
    });
    $m.on("hidden.bs.modal", () => { if (gravou && aoConcluir) aoConcluir(); });
    desenhar();
}

export function exportarItens(r, formato, { filtros = {}, total = null } = {}) {
    const params = new URLSearchParams({ apuracao: r.codigo, ...filtros });
    abrirExportacao({
        url: `${base()}/accounting/ressarcimento_st/exportar/${formato}?${params}`, formato, titulo: `Ressarcimento de ST ${mesBr(r.periodo)}`,
        total: total === null ? Number(r.itens) + Number(r.pendentes) : total,
    });
}

/** Por que o mês não pode ser fechado agora; vazio quando pode. */
export const impedeFechar = (r) => ({
    PENDENTE: `Há ${r.pendentes} ${Number(r.pendentes) === 1 ? "item" : "itens"} com pendência. Resolva e apure de novo antes de fechar.`,
    DESATUALIZADA: "Um mês anterior ou uma compra mudou. Apure de novo antes de fechar.",
}[r.situacao] || "");

/** Itens do menu "Mais ações" de uma apuração. */
export function itensMenu(r) {
    const fechada = r.situacao === "FECHADA";
    return montarItens([
        ["Mês", [
            ["apurar", "fa-sync-alt", "Apurar de novo", { indisponivel: fechada ? "O mês está fechado. Reabra para apurar de novo." : "" }],
            fechada ? ["reabrir", "fa-lock-open", "Reabrir o mês", { permissao: "fechar" }] : ["fechar", "fa-lock", "Fechar o mês", { indisponivel: impedeFechar(r) }],
        ]],
        ["Itens da apuração", [
            ["xlsx", "fa-file-excel", "Exportar para Excel", { permissao: "exportar" }],
            ["csv", "fa-file-csv", "Exportar para CSV", { permissao: "exportar" }],
            ["pdf", "fa-file-pdf", "Relatório em PDF", { permissao: "exportar" }],
        ]],
    ], { atributo: "acao-ressarcimento", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve a apuração. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    $(raiz).on("click", "[data-acao-ressarcimento]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-ressarcimento");
        if (["xlsx", "csv", "pdf"].includes(acao)) { exportarItens(r, acao); return; }
        const feito = await { apurar, fechar, reabrir }[acao](r);
        if (feito) aoConcluir();
    });
}
