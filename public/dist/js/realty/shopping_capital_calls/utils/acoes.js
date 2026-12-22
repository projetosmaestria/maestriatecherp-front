import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, base, dataBr, escapar, itensMenu as montarItens, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da ordem de chamada de capital do Shopping (linha da listagem e prévia) e as ações usadas também na tela
 * da ordem: gerar prévia (719.06), gerar definitivo (719.07), estornar (719.08), relatório em PDF e planilha da cobrança
 * (719.05), copiar (719.02) e o atalho para os títulos da ordem. Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-* da .tela, no controller); a API confere de novo.
 */

const ordens = new Map();
let aoMudar = null;

/** depoisDeMudar(codigo): chamado quando a prévia, o definitivo ou o estorno termina. */
export const configurarAcoes = ({ depoisDeMudar }) => { aoMudar = depoisDeMudar || null; };
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    ordens.set(String(r.codigo), { ...(ordens.get(String(r.codigo)) || {}), ...r });
}

const DEFINITIVA = "A ordem já é definitiva. Para refazer, estorne a ordem.";
const NAO_DEFINITIVA = "Os títulos da ordem ainda não foram gerados.";
const SEM_PREVIA = "Gere a prévia da ordem primeiro.";

export function itensMenu(r) {
    lembrar(r);
    const se = (condicao, motivo, extras = {}) => ({ ...extras, ...(condicao ? {} : { indisponivel: motivo }) });
    const definitiva = r.situacao === "F";
    const comPrevia = r.situacao !== "A";
    return montarItens([
        ["Cobrança", [
            ["previa", "fa-calculator", r.situacao === "P" ? "Refazer prévia" : "Gerar prévia", se(!definitiva, DEFINITIVA)],
            ["definitivo", "fa-file-invoice-dollar", "Gerar definitivo", se(r.situacao === "P", definitiva ? "A ordem já é definitiva." : SEM_PREVIA)],
            ["estornar", "fa-undo", "Estornar ordem", se(definitiva, NAO_DEFINITIVA)],
        ]],
        ["Relatórios", [
            ["rel-pdf", "fa-file-pdf", "Relatório da ordem (PDF)", se(comPrevia, SEM_PREVIA, { permissao: "relatorio" })],
            ["rel-xlsx", "fa-file-excel", "Planilha da cobrança", se(comPrevia, SEM_PREVIA, { permissao: "relatorio" })],
        ]],
        ["Consultar", [["titulos", "fa-hand-holding-usd", "Ver títulos da ordem", se(definitiva, NAO_DEFINITIVA)]]],
        ["Cadastro", [["copiar", "fa-copy", "Copiar a ordem"]]],
    ], { atributo: "acao-ordem", codigo: r.codigo });
}

const url = (r, resto = "") => `/shp_chamada_capital/${encodeURIComponent(r.codigo)}${resto}`;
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

export async function gerarDefinitivo(r) {
    // Confere a prévia na hora, para mostrar o que será gerado
    const lida = await api_requisicao("GET", url(r, "/previa"));
    if (!lida.ok) return avisarErroApi(lida, "Não foi possível carregar a prévia");
    const p = lida.dados;
    if (p.gerada !== "S") return Swal.fire({ icon: "info", title: "Falta a prévia", text: SEM_PREVIA });
    if (p.desatualizada === "S") {
        const refazer = await Swal.fire({
            icon: "warning", title: "A prévia está desatualizada", text: "Os boxes, os proprietários ou os clientes mudaram depois da prévia. Gere de novo e confira antes do definitivo.",
            showCancelButton: true, confirmButtonText: "Gerar a prévia", cancelButtonText: "Agora não",
        });
        if (!refazer.isConfirmed) return undefined;
        const aviso = document.querySelector(".tela")?.getAttribute("data-aviso-previa");
        return aviso ? Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonText: "Entendi" }) : gerarPrevia(r);
    }
    if (p.pendencias.length) return Swal.fire({ icon: "warning", title: "Os títulos não podem ser gerados", html: `<p class="text-left mb-1">Resolva antes:</p>${listaHtml(p.pendencias)}` });
    const o = p.ordem;
    const confirma = await Swal.fire({
        icon: "question", title: "Gerar definitivo?",
        html: `<p class="mb-2">${nome(o)}<br><span class="text-muted">${escapar(o.empresa_nome)} · vencimento ${dataBr(o.vencimento)}</span></p>
            <p class="mb-2">${p.totais.titulos === 1 ? "Será gerado" : "Serão gerados"} <b>${contar(p.totais.titulos, "título", "títulos")}</b> no contas a receber, para ${contar(p.totais.proprietarios, "proprietário", "proprietários")}, no total de <b>${moeda(p.totais.calculado)}</b>.</p>
            ${p.avisos.length ? `<p class="text-left mb-1"><b>Confira:</b></p>${listaHtml(p.avisos)}` : ""}`,
        showCancelButton: true, confirmButtonText: "Gerar títulos", cancelButtonText: "Cancelar",
    });
    if (!confirma.isConfirmed) return undefined;
    const resultado = await api_requisicao("POST", url(r, "/definitivo"), {});
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Os títulos não foram gerados");
        return terminou(r);
    }
    const avisos = (resultado.dados.avisos || []).filter((a) => !p.avisos.includes(a));
    await Swal.fire({ icon: "success", title: "Títulos gerados", html: `<p>${escapar(resultado.dados.message)}</p>${avisos.length ? listaHtml(avisos) : ""}` });
    return terminou(r);
}

export async function estornar(r) {
    const confirma = await Swal.fire({
        icon: "warning", title: "Estornar a ordem?",
        html: `<p class="mb-2">${nome(r)}</p><p class="text-left small mb-0">Os títulos da ordem são apagados e a prévia é desfeita. Se algum título já foi recebido, agrupado, descontado ou enviado ao banco, nada é estornado.</p>`,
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

/** Relatório em PDF (outra aba) ou planilha da cobrança. */
export const relatorio = (r, formato) => window.open(`${base()}/realty/shopping_capital_calls/relatorio/${encodeURIComponent(r.codigo)}?formato=${formato}`, "_blank");

/** Abre os recebimentos já filtrados pela ordem. */
function verTitulos(r) {
    abrirTelaFiltrada({
        chave: "recebimentos", rota: "financial/receipts",
        condicao: { op: "E", itens: [{ campo: "chamada_capital", operador: "igual", valor: r.numero }] },
        filtros: { situacao: "todos", texto: "", filial: "", tipo_data: "vencimento", data_inicial: "", data_final: "", agrupamento: "gerado" },
    });
}

export function ligarAcoesOrdem() {
    $(document).on("click", "[data-acao-ordem]", function (e) {
        e.preventDefault();
        const r = ordens.get(String($(this).data("codigo")));
        if (!r) return;
        switch ($(this).data("acao-ordem")) {
            case "previa": gerarPrevia(r); break;
            case "definitivo": gerarDefinitivo(r); break;
            case "estornar": estornar(r); break;
            case "rel-pdf": relatorio(r, "pdf"); break;
            case "rel-xlsx": relatorio(r, "xlsx"); break;
            case "titulos": verTitulos(r); break;
            case "copiar": location.href = `${base()}/realty/shopping_capital_calls/create?copiar=${encodeURIComponent(r.codigo)}`; break;
            default: break;
        }
    });
}
