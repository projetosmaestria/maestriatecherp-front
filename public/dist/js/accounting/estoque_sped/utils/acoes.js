import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, janela, escapar, base } from "../../../helpers/acoes_registro.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";

/*
 * Ações do estoque do bloco K, usadas na listagem, na prévia e na apuração: apurar, fechar, reabrir, escolher correções e
 * exportar os saldos. A API confere a permissão (1067) e devolve o motivo quando não dá.
 */

const COR = "#1e1d3f";
export const API = "/contabil_estoque_sped";
export const mesBr = (periodo) => String(periodo || "").split("-").reverse().join("/");
const inteiro = (v) => (Number(v) || 0).toLocaleString("pt-BR");

/** Envia e avisa; devolve os dados ou null quando a API recusou (o aviso já apareceu). */
export async function enviar(metodo, url, corpo, falha) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) { await avisarErroApi(r, falha); return null; }
    return r.dados || {};
}

/** Resultado do cálculo: com avisos, janela com a lista; sem eles, só a mensagem. */
async function mostrarResultado(r) {
    if (!r.avisos || !r.avisos.length) { toastr["success"](escapar(r.message)); return; }
    await Swal.fire({
        icon: "info", title: "Mês apurado", confirmButtonText: "Entendi", confirmButtonColor: COR,
        html: `<p>${escapar(r.message)}</p><ul class="text-left small mb-0">${r.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`,
    });
}

export async function apurar({ filial, ano, mes, origem }) {
    const r = await enviar("POST", `${API}/apurar`, { filial, ano, mes, origem }, "Não foi possível apurar o mês");
    if (r) await mostrarResultado(r);
    return r;
}

/** Refaz vários meses, do mais antigo para o mais novo, cada um com a sua origem. Para no primeiro erro. */
export async function apurarVarios(registros) {
    const ordenados = [...registros].sort((a, b) => a.periodo.localeCompare(b.periodo) || a.filial - b.filial);
    let feitos = 0;
    for (const x of ordenados) {
        const r = await api_requisicao("POST", `${API}/apurar`, { filial: x.filial, ano: x.ano, mes: x.mes, origem: x.origem });
        if (!r.ok) {
            await avisarErroApi(r, `${feitos ? `${feitos} apurado(s). ` : ""}Parou em ${mesBr(x.periodo)}, empresa ${x.empresa}`);
            return feitos;
        }
        feitos += 1;
    }
    toastr["success"](`${feitos} ${feitos === 1 ? "mês apurado" : "meses apurados"}.`);
    return feitos;
}

/** Janela "Apurar mês": empresa, mês (o anterior, de início) e origem do saldo. Abre a apuração ao terminar. */
export function abrirApurar({ empresas, filial }) {
    const hoje = new Date();
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const ultimo = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, "0")}`;
    const inicial = empresas.find((e) => String(e.valor) === String(filial) && !e.simples) || empresas.find((e) => !e.simples) || {};
    const $m = janela("Apurar mês", "Grava o estoque de cada produto no último dia do mês", "");
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="apurar_filial" class="obrigatorio">Empresa</label>
            <select id="apurar_filial" class="form-control">${empresas.map((e) => `<option value="${escapar(e.valor)}"${e.simples ? " disabled" : ""}${e.valor === inicial.valor ? " selected" : ""}>${escapar(e.texto)}${e.simples ? " (Simples Nacional: dispensada)" : ""}</option>`).join("")}</select>
            <div class="ajuda" id="apurar_leiaute"></div></div>
        <div class="form-group"><label for="apurar_mes" class="obrigatorio">Mês</label>
            <input type="month" id="apurar_mes" class="form-control" min="2009-01" max="${ultimo}" value="${ultimo}">
            <div class="ajuda">Um mês já apurado é calculado de novo.</div></div>
        <div class="form-group mb-0"><label for="apurar_origem">Origem do saldo</label>
            <select id="apurar_origem" class="form-control"><option value="MOVIMENTOS">Estoque com todos os movimentos</option><option value="INVENTARIO">Inventário encerrado</option></select>
            <div class="ajuda" id="ajuda_origem"></div></div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="apurar_gravar">Apurar</button>');
    const $origem = $m.find("#apurar_origem");
    const escolhida = () => empresas.find((e) => String(e.valor) === $m.find("#apurar_filial").val()) || { inventarios: [] };
    const ajustar = () => {
        const e = escolhida();
        const inventario = e.inventarios.find((i) => i.data.startsWith($m.find("#apurar_mes").val() || "-"));
        $m.find("#apurar_leiaute").text(e.sugestao ? `Bloco K nos parâmetros: ${e.leiaute_nome}. ${["SIMPLIFICADO", "COMPLETO"].includes(e.leiaute) ? "As ordens de produção do mês também são lidas. " : ""}${e.sugestao.texto}` : "");
        $origem.find('option[value="INVENTARIO"]').prop("disabled", !inventario).text(inventario ? `Inventário ${inventario.codigo}, encerrado no fim do mês` : "Inventário encerrado (nenhum com a data final do mês)");
        if (!inventario) $origem.val("MOVIMENTOS");
        $m.find("#ajuda_origem").text($origem.val() === "INVENTARIO" ? "Usa as quantidades contadas no inventário." : "Parte do estoque de hoje e desfaz os movimentos posteriores ao fim do mês.");
    };
    $m.on("change", "select, input", ajustar);
    ajustar();
    $m.on("click", "#apurar_gravar", async function () {
        const [ano, mes] = String($m.find("#apurar_mes").val() || "").split("-").map(Number);
        const empresa = Number($m.find("#apurar_filial").val());
        $m.find("#apurar_mes").toggleClass("is-invalid", !mes);
        $m.find("#apurar_filial").toggleClass("is-invalid", !empresa);
        if (!mes || !empresa) return;
        $(this).prop("disabled", true);
        const r = await apurar({ filial: empresa, ano, mes, origem: $origem.val() });
        if (r) location.href = `${base()}/accounting/estoque_sped/view/${encodeURIComponent(r.codigo)}`;
        else $(this).prop("disabled", false);
    });
}

export async function fechar(r) {
    const pontos = [
        r.negativos ? `${inteiro(r.negativos)} ${r.negativos === 1 ? "saldo negativo não vai" : "saldos negativos não vão"} no arquivo.` : "",
        r.producoes_fora ? `${inteiro(r.producoes_fora)} ${r.producoes_fora === 1 ? "ordem de produção não vai" : "ordens de produção não vão"} no arquivo: veja o motivo na apuração.` : "",
        r.correcoes ? `${inteiro(r.correcoes)} ${r.correcoes === 1 ? "diferença" : "diferenças"} em meses já transmitidos: confira na apuração quais vão no arquivo.` : "",
    ].filter(Boolean);
    const d = await Swal.fire({
        icon: pontos.length ? "warning" : "question", title: `Fechar ${mesBr(r.periodo)}?`,
        html: `<p>O SPED Fiscal passa a usar estes saldos, e movimentos lançados depois não os mudam. Dá para reabrir enquanto o arquivo não for transmitido.</p>${pontos.length ? `<ul class="text-left mb-0">${pontos.map((p) => `<li>${p}</li>`).join("")}</ul>` : ""}`,
        showCancelButton: true, confirmButtonText: "Fechar o mês", cancelButtonText: "Cancelar", confirmButtonColor: COR,
    });
    if (!d.isConfirmed) return null;
    const feito = await enviar("POST", `${API}/${encodeURIComponent(r.codigo)}/fechar`, {}, "Não foi possível fechar o mês");
    if (feito) toastr["success"](escapar(feito.message));
    return feito;
}

export async function reabrir(r) {
    const d = await Swal.fire({
        icon: "warning", title: `Reabrir ${mesBr(r.periodo)}?`, text: "O SPED Fiscal do mês não pode ser gerado até você fechar de novo. Um arquivo já gerado com estes saldos precisa ser gerado outra vez.",
        showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Cancelar", confirmButtonColor: COR,
    });
    if (!d.isConfirmed) return null;
    const feito = await enviar("POST", `${API}/${encodeURIComponent(r.codigo)}/reabrir`, {}, "Não foi possível reabrir o mês");
    if (feito) toastr["success"](escapar(feito.message));
    return feito;
}

export function exportarSaldos(r, formato, { filtros = {}, total = null } = {}) {
    const params = new URLSearchParams({ apuracao: r.codigo, ...filtros });
    abrirExportacao({
        url: `${base()}/accounting/estoque_sped/exportar/${formato}?${params}`, formato, titulo: `Estoque do bloco K ${mesBr(r.periodo)}`,
        total: total === null ? Number(r.itens) + Number(r.negativos) : total,
    });
}

/** Ordens do mês com o consumo de cada uma (leiautes simplificado e completo). */
export function exportarProducao(r, formato, { filtros = {}, total = 0 } = {}) {
    const params = new URLSearchParams({ apuracao: r.codigo, dados: "producao", ...filtros });
    abrirExportacao({ url: `${base()}/accounting/estoque_sped/exportar/${formato}?${params}`, formato, titulo: `Produção do bloco K ${mesBr(r.periodo)}`, total });
}

/** Itens do menu "Mais ações" de uma apuração. */
export function itensMenu(r) {
    const fechada = r.situacao === "FECHADA";
    return montarItens([
        ["Mês", [
            ["apurar", "fa-sync-alt", "Apurar de novo", { indisponivel: fechada ? "O mês está fechado. Reabra para apurar de novo." : "" }],
            fechada ? ["reabrir", "fa-lock-open", "Reabrir o mês", { permissao: "fechar" }] : ["fechar", "fa-lock", "Fechar o mês"],
        ]],
        ["Saldos da apuração", [
            ["xlsx", "fa-file-excel", "Exportar para Excel", { permissao: "exportar" }],
            ["csv", "fa-file-csv", "Exportar para CSV", { permissao: "exportar" }],
            ["pdf", "fa-file-pdf", "Relatório em PDF", { permissao: "exportar" }],
        ]],
    ], { atributo: "acao-estoque-sped", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve a apuração. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    $(raiz).on("click", "[data-acao-estoque-sped]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-estoque-sped");
        if (["xlsx", "csv", "pdf"].includes(acao)) { exportarSaldos(r, acao); return; }
        const feito = await { apurar, fechar, reabrir }[acao](r);
        if (feito) aoConcluir();
    });
}
