import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { base, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { estornar, faturar, gerarPrevia, lembrar, listaHtml, relatorio } from "../utils/acoes.js";

/*
 * Prévia por box na tela da ordem (visualização): o que cada locatário e proprietário paga, com os serviços de cada box ao
 * clicar na linha, o que impede o definitivo e, na ordem faturada, a nota e o título. Os botões seguem a situação da ordem.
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
    const relatorios = p.gerada === "S" ? botao("completo", "fa-file-pdf", "Relatório completo", "outline-secondary", "relatorio") + botao("simplificado", "fa-file-pdf", "Simplificado", "outline-secondary", "relatorio") : "";
    const acoes = p.ordem.situacao === "F" ? botao("estornar", "fa-undo", "Estornar", "outline-danger")
        : p.gerada === "S" ? botao("previa", "fa-sync-alt", "Refazer prévia", "outline-primary") + botao("faturar", "fa-file-invoice-dollar", "Faturar definitivo", "primary")
            : botao("previa", "fa-calculator", "Gerar prévia", "primary");
    $("#acoes_previa").html(relatorios + acoes);
}

function linhas(l, i, faturada) {
    const nome = l.cliente_nome || l.socio_nome || `Cliente ${l.cliente}`;
    const detalhe = [l.cliente_fantasia && l.cliente_fantasia !== nome ? l.cliente_fantasia : "", l.bloco === "P" ? `Quota ${l.quota.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%` : "", l.agrupada === "S" ? `Nota agrupada${l.nota_total !== null ? ` de ${moeda(l.nota_total)}` : ""}` : ""].filter(Boolean).join(" · ");
    const nota = l.nota ? `<a href="${base()}/financial/billings/view/${encodeURIComponent(l.nota_codigo)}">${escapar(l.nota)}</a><div class="grid-subtitulo">${escapar(l.titulo)}</div>` : "—";
    const itens = l.itens.map((s) => `<div class="d-flex justify-content-between" style="gap:1rem"><span>${escapar(s.servico_nome)}${s.cfop ? ` <span class="text-muted">· CFOP ${escapar(s.cfop)}</span>` : ""}</span><span class="grid-numero text-nowrap${s.valor < 0 ? " text-success" : ""}">${moeda(s.valor)}</span></div>`).join("");
    return `<tr class="linha-box" data-indice="${i}" data-busca="${escapar(semAcento(`${l.box_nome} ${nome} ${l.cliente_fantasia} ${l.nota || ""} ${l.titulo}`))}">
            <td class="align-middle"><button type="button" class="btn btn-sm btn-link px-0 text-left btn-servicos" aria-expanded="false" aria-controls="servicos_${i}" title="Ver os serviços"><i class="fas fa-chevron-right fa-fw"></i> <b>${escapar(l.box_nome)}</b></button></td>
            <td class="grid-quebra"><div>${escapar(nome)}</div><div class="grid-subtitulo">${escapar(detalhe)}</div></td>
            <td class="text-right grid-numero d-none d-md-table-cell">${moeda(l.calculado)}</td>
            <td class="text-right grid-numero d-none d-md-table-cell${l.extra < 0 ? " text-success" : ""}">${l.extra ? moeda(l.extra) : "—"}</td>
            <td class="text-right grid-numero"><b>${moeda(l.total)}</b></td>
            ${faturada ? `<td class="text-right d-none d-sm-table-cell">${nota}</td>` : ""}
        </tr>
        <tr class="linha-servicos d-none" id="servicos_${i}"><td colspan="${faturada ? 6 : 5}" class="small" style="white-space:normal">${itens || '<span class="text-muted">Sem serviços gravados.</span>'}${faturada ? `<div class="d-sm-none mt-1">Nota: ${nota}</div>` : ""}</td></tr>`;
}

function bloco(titulo, b, inicio, faturada) {
    if (!b.linhas.length) return "";
    return `<h3 class="h6 mt-3 mb-2">${titulo} <span class="text-muted font-weight-normal">· ${b.linhas.length} ${b.linhas.length === 1 ? "cobrança" : "cobranças"}, ${b.notas} ${b.notas === 1 ? "nota" : "notas"}</span></h3>
        <table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Box</th><th>Cobrado de</th><th class="text-right d-none d-md-table-cell">Calculado</th><th class="text-right d-none d-md-table-cell">Extras</th><th class="text-right">Total</th>${faturada ? '<th class="text-right d-none d-sm-table-cell">Nota e título</th>' : ""}</tr></thead>
            <tbody>${b.linhas.map((l, i) => linhas(l, inicio + i, faturada)).join("")}</tbody>
            <tfoot><tr><th colspan="2">Total</th><th class="text-right grid-numero d-none d-md-table-cell">${moeda(b.calculado)}</th><th class="text-right grid-numero d-none d-md-table-cell">${moeda(b.extra)}</th><th class="text-right grid-numero">${moeda(b.total)}</th>${faturada ? '<th class="d-none d-sm-table-cell"></th>' : ""}</tr></tfoot>
        </table>`;
}

function desenhar(p) {
    ordem = p.ordem;
    lembrar(ordem);
    const faturada = ordem.situacao === "F";
    $("#titulo_previa").text(faturada ? "Cobrança por box" : "Prévia por box");
    desenharAcoes(p);
    if (p.gerada !== "S") {
        $("#corpo_previa").html(`<p class="text-muted mb-0">${faturada ? "Esta ordem foi faturada sem prévia gravada." : "A prévia mostra quanto cada box vai pagar, com os extras, antes de gerar as notas. Nada é cobrado até o definitivo."}</p>`);
        return;
    }
    const t = p.totais;
    const total = p.locatarios.linhas.length + p.proprietarios.linhas.length;
    $("#corpo_previa").html(`
        ${p.desatualizada === "S" ? '<div class="alert alert-warning py-2"><i class="fas fa-exclamation-triangle mr-1"></i> As locações, os extras ou os boxes mudaram depois desta prévia. Refaça a prévia antes de faturar.</div>' : ""}
        ${p.pendencias.length ? `<div class="alert alert-danger py-2"><b>Impedem o definitivo:</b>${listaHtml(p.pendencias)}</div>` : ""}
        ${p.avisos.length ? `<div class="alert alert-info py-2"><b>Confira:</b>${listaHtml(p.avisos)}</div>` : ""}
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem 1.5rem">
            <span>Calculado <b class="grid-numero">${moeda(t.calculado)}</b></span><span>Extras <b class="grid-numero">${moeda(t.extra)}</b></span><span>Total <b class="grid-numero">${moeda(t.total)}</b></span>
            <span class="text-muted">${t.boxes} ${t.boxes === 1 ? "box" : "boxes"} · ${t.notas} ${t.notas === 1 ? "nota" : "notas"}</span>
            ${total >= BUSCA_A_PARTIR_DE ? '<div class="campo-busca-icone ml-md-auto"><i class="fas fa-search" aria-hidden="true"></i><input type="search" class="form-control" id="busca_previa" placeholder="Box, cliente ou nota" aria-label="Buscar na prévia" autocomplete="off"></div>' : ""}
        </div>
        ${bloco("Locatários", p.locatarios, 0, faturada)}${bloco("Proprietários dos boxes sem locação", p.proprietarios, p.locatarios.linhas.length, faturada)}`);
}

/** Lê e desenha a prévia da ordem. Devolve a ordem, ou null (com o aviso) quando não dá. */
export async function carregarPrevia(id) {
    const r = await api_requisicao("GET", `/shp_ordem_fatur/${encodeURIComponent(id)}/previa`);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível carregar a prévia");
        return null;
    }
    desenhar(r.dados);
    return r.dados.ordem;
}

export function ligarPrevia() {
    const acoes = { previa: gerarPrevia, faturar, estornar, completo: (o) => relatorio(o, "completo"), simplificado: (o) => relatorio(o, "simplificado") };
    $("#acoes_previa").on("click", "[data-previa]", function () { if (ordem) acoes[$(this).data("previa")](ordem); });
    $("#corpo_previa").on("click", ".linha-box", function (e) {
        if ($(e.target).closest("a").length) return;
        const abrir = $(`#servicos_${$(this).data("indice")}`).toggleClass("d-none").is(":not(.d-none)");
        $(this).find(".btn-servicos").attr("aria-expanded", abrir).find("i").toggleClass("fa-chevron-right", !abrir).toggleClass("fa-chevron-down", abrir);
    });
    $("#corpo_previa").on("input", "#busca_previa", function () {
        const termo = semAcento($(this).val().trim());
        $("#corpo_previa .linha-box").each(function () {
            const some = !!termo && !String($(this).attr("data-busca")).includes(termo);
            $(this).toggleClass("d-none", some);
            if (some) {
                $(`#servicos_${$(this).data("indice")}`).addClass("d-none");
                $(this).find(".btn-servicos").attr("aria-expanded", false).find("i").addClass("fa-chevron-right").removeClass("fa-chevron-down");
            }
        });
    });
}
