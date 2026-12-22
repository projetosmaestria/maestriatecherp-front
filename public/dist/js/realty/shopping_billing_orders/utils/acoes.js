import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, base, dataBr, escapar, itensMenu as montarItens, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da ordem de faturamento do Shopping (linha da listagem e prévia) e as ações usadas também na tela da
 * ordem: gerar prévia (707.06), faturar definitivo (707.07), estornar (707.08), relatório (707.05), copiar para o próximo
 * mês (707.02) e os atalhos para as notas, os títulos e os extras da ordem. Sem a permissão o item aparece e o clique mostra
 * o aviso (data-aviso-* da .tela, em realty/shopping_billing_orders/avisos.php); a API confere de novo.
 */

const ordens = new Map();
let aoMudar = null;

/** depoisDeMudar(codigo): chamado quando a prévia, o definitivo ou o estorno termina. */
export const configurarAcoes = ({ depoisDeMudar }) => { aoMudar = depoisDeMudar || null; };
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    ordens.set(String(r.codigo), { ...(ordens.get(String(r.codigo)) || {}), ...r });
}

const FATURADA = "A ordem já foi faturada. Para refazer, estorne a ordem.";
const NAO_FATURADA = "A ordem ainda não foi faturada.";
const SEM_PREVIA = "Gere a prévia da ordem primeiro.";

export function itensMenu(r) {
    lembrar(r);
    const se = (condicao, motivo, extras = {}) => ({ ...extras, ...(condicao ? {} : { indisponivel: motivo }) });
    const faturada = r.situacao === "F";
    const comPrevia = r.situacao !== "A";
    return montarItens([
        ["Faturamento", [
            ["previa", "fa-calculator", r.situacao === "P" ? "Refazer prévia" : "Gerar prévia", se(!faturada, FATURADA)],
            ["faturar", "fa-file-invoice-dollar", "Faturar definitivo", se(r.situacao === "P", faturada ? "A ordem já foi faturada." : SEM_PREVIA)],
            ["estornar", "fa-undo", "Estornar ordem", se(faturada, NAO_FATURADA)],
        ]],
        ["Relatório da ordem (PDF)", [
            ["rel-completo", "fa-file-pdf", "Completo, com os serviços", se(comPrevia, SEM_PREVIA, { permissao: "relatorio" })],
            ["rel-simplificado", "fa-file-pdf", "Simplificado", se(comPrevia, SEM_PREVIA, { permissao: "relatorio" })],
        ]],
        ["Consultar", [
            ["notas", "fa-file-invoice", "Ver notas da ordem", se(faturada, NAO_FATURADA)],
            ["titulos", "fa-hand-holding-usd", "Ver títulos da ordem", se(faturada, NAO_FATURADA)],
            ["extras", "fa-plus-circle", "Ver extras da ordem", se(comPrevia, SEM_PREVIA)],
        ]],
        ["Cadastro", [["copiar", "fa-copy", "Copiar para o próximo mês"]]],
    ], { atributo: "acao-ordem", codigo: r.codigo });
}

const url = (r, resto = "") => `/shp_ordem_fatur/${encodeURIComponent(r.codigo)}${resto}`;
const nome = (r) => `Ordem ${escapar(r.numero)}${r.descricao ? ` - ${escapar(r.descricao)}` : ""}`;
/** Lista de textos da API, com rolagem. */
export const listaHtml = (itens) => `<ul class="text-left small mb-2 pl-3" style="max-height:220px;overflow:auto">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;
const contar = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

function terminou(r) {
    if (aoMudar) aoMudar(r.codigo);
}

export async function gerarPrevia(r) {
    const resultado = await api_requisicao("POST", url(r, "/previa"), {});
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível gerar a prévia");
    const p = resultado.dados;
    lembrar(p.ordem);
    const linhas = [...p.pendencias, ...p.avisos];
    if (linhas.length) {
        await Swal.fire({
            icon: p.pendencias.length ? "warning" : "info",
            title: p.pendencias.length ? "Prévia gerada, com pendências" : "Prévia gerada, com avisos",
            html: `${p.pendencias.length ? `<p class="text-left mb-1"><b>Impedem o definitivo:</b></p>${listaHtml(p.pendencias)}` : ""}${p.avisos.length ? `<p class="text-left mb-1"><b>Confira:</b></p>${listaHtml(p.avisos)}` : ""}`,
        });
    } else toastr["success"](p.message, "Sucesso");
    return terminou(r);
}

export async function faturar(r) {
    // Confere a prévia na hora, para mostrar o que será gerado
    const lida = await api_requisicao("GET", url(r, "/previa"));
    if (!lida.ok) return avisarErroApi(lida, "Não foi possível carregar a prévia");
    const p = lida.dados;
    if (p.gerada !== "S") return Swal.fire({ icon: "info", title: "Falta a prévia", text: SEM_PREVIA });
    if (p.desatualizada === "S") {
        const refazer = await Swal.fire({
            icon: "warning", title: "A prévia está desatualizada", text: "As locações, os extras ou os boxes mudaram depois da prévia. Gere de novo e confira antes de faturar.",
            showCancelButton: true, confirmButtonText: "Gerar a prévia", cancelButtonText: "Agora não",
        });
        if (!refazer.isConfirmed) return undefined;
        const aviso = document.querySelector(".tela")?.getAttribute("data-aviso-previa");
        return aviso ? Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonText: "Entendi" }) : gerarPrevia(r);
    }
    if (p.pendencias.length) return Swal.fire({ icon: "warning", title: "A ordem não pode ser faturada", html: `<p class="text-left mb-1">Resolva antes:</p>${listaHtml(p.pendencias)}` });
    const o = p.ordem;
    const confirma = await Swal.fire({
        icon: "question", title: "Faturar definitivo?",
        html: `<p class="mb-2">${nome(o)}<br><span class="text-muted">${escapar(o.empresa_nome)} · vencimento ${dataBr(o.vencimento)}</span></p>
            <p class="mb-2">${p.totais.notas === 1 ? "Será gerada" : "Serão geradas"} <b>${contar(p.totais.notas, "nota", "notas")}</b> na série ${escapar(o.serie_nome)}, com os títulos no contas a receber, no total de <b>${moeda(p.totais.total)}</b>.</p>
            ${p.avisos.length ? `<p class="text-left mb-1"><b>Confira:</b></p>${listaHtml(p.avisos)}` : ""}`,
        showCancelButton: true, confirmButtonText: "Faturar", cancelButtonText: "Cancelar",
    });
    if (!confirma.isConfirmed) return undefined;
    const resultado = await api_requisicao("POST", url(r, "/faturar"), {});
    if (!resultado.ok) {
        await avisarErroApi(resultado, "A ordem não foi faturada");
        return terminou(r);
    }
    const avisos = (resultado.dados.avisos || []).filter((a) => !p.avisos.includes(a));
    await Swal.fire({ icon: "success", title: "Ordem faturada", html: `<p>${escapar(resultado.dados.message)}</p>${avisos.length ? listaHtml(avisos) : ""}` });
    return terminou(r);
}

export async function estornar(r) {
    const confirma = await Swal.fire({
        icon: "warning", title: "Estornar a ordem?",
        html: `<p class="mb-2">${nome(r)}</p><p class="text-left small mb-0">As notas e os títulos da ordem são apagados, a prévia é desfeita e os extras voltam a ficar em aberto. Os números das notas não são reaproveitados. Se algum título já foi recebido, agrupado, enviado ao banco, ou se alguma nota foi transmitida, nada é estornado.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!confirma.isConfirmed) return undefined;
    const resultado = await api_requisicao("POST", url(r, "/estornar"), {});
    if (!resultado.ok) {
        const erros = (resultado.dados && resultado.dados.erros) || [];
        if (resultado.status === 409 && erros.length) return Swal.fire({ icon: "warning", title: "A ordem não pode ser estornada", html: `${listaHtml(erros)}<p class="text-left small text-muted mb-0">Nada foi apagado.</p>` });
        return avisarErroApi(resultado, "Não foi possível estornar a ordem");
    }
    toastr["success"](resultado.dados.message, "Sucesso");
    return terminou(r);
}

export const relatorio = (r, modelo) => window.open(`${base()}/realty/shopping_billing_orders/relatorio/${encodeURIComponent(r.codigo)}?modelo=${modelo}`, "_blank");

/** Abre as notas, os títulos ou os extras já filtrados pela ordem. */
function abrirFiltrada(r, destino) {
    const condicao = (campo) => ({ op: "E", itens: [{ campo, operador: "igual", valor: r.numero }] });
    const telas = {
        notas: { chave: "faturamentos", rota: "financial/billings", condicao: condicao("ordem_shopping"), filtros: { texto: "", ent_sai: "", situacao_nfe: "", data_inicial: "", data_final: "" } },
        titulos: { chave: "recebimentos", rota: "financial/receipts", condicao: condicao("ordem_shopping"), filtros: { situacao: "todos", texto: "", filial: "", tipo_data: "vencimento", data_inicial: "", data_final: "", agrupamento: "gerado" } },
        extras: { chave: "extras_shopping", rota: "realty/shopping_extras", condicao: condicao("ordem"), filtros: { texto: "", situacao: "" } },
    };
    abrirTelaFiltrada(telas[destino]);
}

export function ligarAcoesOrdem() {
    $(document).on("click", "[data-acao-ordem]", function (e) {
        e.preventDefault();
        const r = ordens.get(String($(this).data("codigo")));
        if (!r) return;
        const acao = $(this).data("acao-ordem");
        switch (acao) {
            case "previa": gerarPrevia(r); break;
            case "faturar": faturar(r); break;
            case "estornar": estornar(r); break;
            case "rel-completo": relatorio(r, "completo"); break;
            case "rel-simplificado": relatorio(r, "simplificado"); break;
            case "notas": case "titulos": case "extras": abrirFiltrada(r, acao); break;
            case "copiar": location.href = `${base()}/realty/shopping_billing_orders/create?copiar=${encodeURIComponent(r.codigo)}`; break;
            default: break;
        }
    });
}
