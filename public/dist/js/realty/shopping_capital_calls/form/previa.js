import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { base, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { estornar, gerarDefinitivo, gerarPrevia, lembrar, listaHtml, relatorio } from "../utils/acoes.js";

/*
 * Prévia na tela da ordem (visualização): o que cada proprietário paga, com os boxes dele ao clicar na linha, o que impede o
 * definitivo e, na ordem definitiva, os títulos. Os botões seguem a situação da ordem.
 */

const BUSCA_A_PARTIR_DE = 12;
let ordem = null;

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Botão da prévia: sem a permissão, o clique mostra o aviso. */
function botao(acao, icone, texto, cor, permissao = acao) {
    const aviso = avisoPermissao(permissao);
    return `<button type="button" class="btn btn-sm btn-${cor}" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-previa="${acao}"`}><i class="fas ${icone} mr-1"></i> ${texto}</button>`;
}

function desenharAcoes(p) {
    const relatorios = p.gerada === "S" ? botao("pdf", "fa-file-pdf", "Relatório", "outline-secondary", "relatorio") + botao("xlsx", "fa-file-excel", "Planilha", "outline-secondary", "relatorio") : "";
    const acoes = p.ordem.situacao === "F" ? botao("estornar", "fa-undo", "Estornar", "outline-danger")
        : p.gerada === "S" ? botao("previa", "fa-sync-alt", "Refazer prévia", "outline-primary") + botao("definitivo", "fa-file-invoice-dollar", "Gerar definitivo", "primary")
            : botao("previa", "fa-calculator", "Gerar prévia", "primary");
    $("#acoes_previa").html(relatorios + acoes);
}

const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const decimal = (v, casas) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas });

function tituloDoBox(l) {
    if (!l.titulo_codigo) return "—";
    return `<a href="${base()}/financial/receipts/view/${encodeURIComponent(l.titulo_codigo)}">${escapar(l.titulo)}</a>${l.titulo_pago === "S" ? ' <span class="badge badge-success">Recebido</span>' : ""}`;
}

function linhas(p, i, definitiva) {
    const detalhe = [p.cliente ? `Cliente ${p.cliente}${p.cliente_nome && p.cliente_nome !== p.nome ? ` - ${p.cliente_nome}` : ""}` : "Sem cliente vinculado", p.agrupado === "S" ? "um título só" : ""].filter(Boolean).join(" · ");
    const boxes = p.linhas.map((l) => `<tr>
            <td>${escapar(l.box_nome)}<div class="grid-subtitulo d-sm-none">Coef. ${decimal(l.coeficiente, 7)} · quota ${decimal(l.quota, 2)}%</div>${definitiva ? `<div class="d-md-none">${tituloDoBox(l)}</div>` : ""}</td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${decimal(l.coeficiente, 7)}</td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${decimal(l.quota, 2)}%</td>
            <td class="text-right grid-numero">${moeda(l.calculado)}</td>
            ${definitiva ? `<td class="d-none d-md-table-cell">${tituloDoBox(l)}</td>` : ""}
        </tr>`).join("");
    const busca = semAcento(`${p.nome} ${p.cliente_nome} ${p.cliente_documento} ${p.linhas.map((l) => `${l.box_nome} ${l.titulo}`).join(" ")}`);
    return `<tr class="linha-dono" data-indice="${i}" data-busca="${escapar(busca)}">
            <td class="grid-quebra"><button type="button" class="btn btn-sm btn-link px-0 text-left btn-boxes" style="white-space:normal" aria-expanded="false" aria-controls="boxes_${i}" title="Ver os boxes"><i class="fas fa-chevron-right fa-fw"></i> <b>${escapar(p.nome)}</b></button><div class="grid-subtitulo">${escapar(detalhe)}</div></td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${p.linhas.length}</td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${p.titulos}</td>
            <td class="text-right grid-numero"><b>${moeda(p.total)}</b></td>
        </tr>
        <tr class="linha-boxes d-none" id="boxes_${i}"><td colspan="4" class="small" style="white-space:normal">
            <table class="table table-sm mb-0"><thead><tr><th>Box</th><th class="text-right d-none d-sm-table-cell">Coeficiente</th><th class="text-right d-none d-sm-table-cell">Quota</th><th class="text-right">Valor</th>${definitiva ? '<th class="d-none d-md-table-cell">Título</th>' : ""}</tr></thead><tbody>${boxes}</tbody></table>
        </td></tr>`;
}

function desenhar(p) {
    ordem = p.ordem;
    lembrar(ordem);
    const definitiva = ordem.situacao === "F";
    $("#titulo_previa").text(definitiva ? "Cobrança por proprietário" : "Prévia por proprietário");
    desenharAcoes(p);
    if (p.gerada !== "S") {
        $("#corpo_previa").html(`<p class="text-muted mb-0">${definitiva ? "Esta ordem é definitiva e não tem prévia gravada." : "A prévia mostra quanto cada proprietário vai pagar, box a box. Nada é cobrado até o definitivo."}</p>`);
        return;
    }
    const t = p.totais;
    $("#corpo_previa").html(`
        ${p.desatualizada === "S" ? '<div class="alert alert-warning py-2"><i class="fas fa-exclamation-triangle mr-1"></i> Os boxes, os proprietários ou os clientes mudaram depois desta prévia. Refaça a prévia antes do definitivo.</div>' : ""}
        ${p.pendencias.length ? `<div class="alert alert-danger py-2"><b>Impedem o definitivo:</b>${listaHtml(p.pendencias)}</div>` : ""}
        ${p.avisos.length ? `<div class="alert alert-info py-2"><b>Confira:</b>${listaHtml(p.avisos)}</div>` : ""}
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem 1.5rem">
            <span>Calculado <b class="grid-numero">${moeda(t.calculado)}</b></span>
            <span class="text-muted">${contar(t.proprietarios, "proprietário", "proprietários")} · ${contar(t.boxes, "box", "boxes")} · ${contar(t.titulos, "título", "títulos")}</span>
            ${p.proprietarios.length >= BUSCA_A_PARTIR_DE ? '<div class="campo-busca-icone ml-md-auto"><i class="fas fa-search" aria-hidden="true"></i><input type="search" class="form-control" id="busca_previa" placeholder="Proprietário, box ou título" aria-label="Buscar na prévia" autocomplete="off"></div>' : ""}
        </div>
        <table class="table table-sm grid-padrao mt-3 mb-0">
            <thead><tr><th>Proprietário</th><th class="text-right d-none d-sm-table-cell">Boxes</th><th class="text-right d-none d-sm-table-cell">Títulos</th><th class="text-right">Total</th></tr></thead>
            <tbody>${p.proprietarios.map((d, i) => linhas(d, i, definitiva)).join("")}</tbody>
            <tfoot><tr><th>Total</th><th class="d-none d-sm-table-cell"></th><th class="text-right grid-numero d-none d-sm-table-cell">${t.titulos}</th><th class="text-right grid-numero">${moeda(t.calculado)}</th></tr></tfoot>
        </table>`);
}

/** Lê e desenha a prévia da ordem. Devolve a ordem, ou null (com o aviso) quando não dá. */
export async function carregarPrevia(id) {
    const r = await api_requisicao("GET", `/shp_chamada_capital/${encodeURIComponent(id)}/previa`);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível carregar a prévia");
        return null;
    }
    desenhar(r.dados);
    return r.dados.ordem;
}

export function ligarPrevia() {
    const acoes = { previa: gerarPrevia, definitivo: gerarDefinitivo, estornar, pdf: (o) => relatorio(o, "pdf"), xlsx: (o) => relatorio(o, "xlsx") };
    $("#acoes_previa").on("click", "[data-previa]", function () { if (ordem) acoes[$(this).data("previa")](ordem); });
    $("#corpo_previa").on("click", ".linha-dono", function (e) {
        if ($(e.target).closest("a").length) return;
        const abrir = $(`#boxes_${$(this).data("indice")}`).toggleClass("d-none").is(":not(.d-none)");
        $(this).find(".btn-boxes").attr("aria-expanded", abrir).find("i").toggleClass("fa-chevron-right", !abrir).toggleClass("fa-chevron-down", abrir);
    });
    $("#corpo_previa").on("input", "#busca_previa", function () {
        const termo = semAcento($(this).val().trim());
        $("#corpo_previa .linha-dono").each(function () {
            const some = !!termo && !String($(this).attr("data-busca")).includes(termo);
            $(this).toggleClass("d-none", some);
            if (some) {
                $(`#boxes_${$(this).data("indice")}`).addClass("d-none");
                $(this).find(".btn-boxes").attr("aria-expanded", false).find("i").addClass("fa-chevron-right").removeClass("fa-chevron-down");
            }
        });
    });
}
