import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { seloAlcada, subtituloAlcada } from "./alcada.js";
import { preencherSelosBanco } from "./banco.js";

/*
 * Listagem de Pagamentos (contas a pagar): grade (DataTables) e cards com o essencial para pagar.
 * A versão antiga (utils/datatable.js) continua disponível para quem a usa como modal.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function data(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "";
}

function dataHora(d) {
    const [dia, hora = ""] = String(d || "").replace("T", " ").split(" ");
    const texto = data(dia);
    return texto ? `${texto}${hora ? " " + hora.slice(0, 5) : ""}` : "";
}

function moeda(valor) {
    return (parseFloat(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Nome em destaque conforme o parâmetro do sistema EXIBIR_NOME_CLI_FOR (vem na resposta da listagem): R = razão social, F = fantasia
let nomeExibido = "F";

function fornecedor(t) {
    const fantasia = textoValido(t.fornecedor_nome) || textoValido(t.fornecedor && t.fornecedor.nome_fantasia);
    const razao = textoValido(t.fornecedor_razao_social) || textoValido(t.fornecedor && t.fornecedor.razao_social);
    const codigo = t.fornecedor && typeof t.fornecedor === "object" ? t.fornecedor.codigo : t.fornecedor;
    const [principal, outro] = nomeExibido === "R" ? [razao, fantasia] : [fantasia, razao];
    return { titulo: principal || outro || (codigo ? `Fornecedor ${codigo}` : "—"), subtitulo: principal && outro && principal !== outro ? outro : "" };
}

/** Situação do título: pago, perdido, vencido, vence hoje ou a vencer (classe do card e cor do selo). */
function situacao(t) {
    if (parseFloat(t.valor_pago) > 0 || data(t.data_pagamento)) return { texto: "Pago", cor: "success", classe: "pago" };
    if (data(t.inadimplencia)) return { texto: "Perdido", cor: "dark", classe: "perdido" };
    const venc = String(t.vencimento || "").slice(0, 10);
    if (venc && venc < hoje()) return { texto: "Vencido", cor: "danger", classe: "vencido" };
    if (venc === hoje()) return { texto: "Vence hoje", cor: "warning", classe: "vence-hoje" };
    return { texto: "A vencer", cor: "light border", classe: "" };
}

const pago = (t) => situacao(t).classe === "pago";
const filialCodigo = (t) => (t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial);

// Título na aprovação por alçada (t.alcada): selo da cadeia no lugar de Aprovado/Aguardando
function seloAprovacao(t) {
    if (t.alcada) return seloAlcada(t.alcada);
    return t.aprovado
        ? '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Aprovado</span>'
        : '<span class="badge badge-warning">Aguardando aprovação</span>';
}

function quemAprovou(t) {
    if (t.alcada) return subtituloAlcada(t.alcada, t);
    if (!t.aprovado) return "";
    const nome = t.aprovador ? t.aprovador.nome || `usuário ${t.aprovador.codigo}` : "";
    return [nome ? "por " + nome : "", t.data_aprovacao ? "em " + dataHora(t.data_aprovacao) : ""].filter(Boolean).join(" ");
}

/** Botão Aprovar / Retirar aprovação (115.16). Sem a permissão, o clique mostra o aviso. */
function botaoAprovacao(t, classe = "btn-sm") {
    // Na alçada a liberação é da cadeia: o botão abre o painel da aprovação (Mais ações > Aprovação por alçada)
    if (t.alcada) return `<button type="button" class="btn ${classe} btn-outline-primary" data-acao-pagar="alcada" data-codigo="${t.codigo}"><i class="fas fa-sitemap mr-1"></i>Ver aprovação</button>`;
    if (t.aprovado && pago(t)) return "";
    const aviso = avisoPermissao("aprovar");
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-codigo="${t.codigo}" data-aprovar="${t.aprovado ? 0 : 1}"`;
    return t.aprovado
        ? `<button type="button" class="btn ${classe} btn-outline-secondary btn-aprovacao" ${atributos}>Retirar aprovação</button>`
        : `<button type="button" class="btn ${classe} btn-success btn-aprovacao" ${atributos}><i class="fas fa-check mr-1"></i>Aprovar</button>`;
}

function documentoParcela(t) {
    return [t.documento ? `doc. ${t.documento}` : "", t.parcela ? `parcela ${t.parcela}` : "", filialCodigo(t) ? `empresa ${filialCodigo(t)}` : ""].filter(Boolean).join(" · ");
}

function linkFaturamento(t, classe) {
    if (!t.cad_nf) return "";
    return `<a href="${window.base_url || ""}/financial/billings/view/${t.cad_nf}" class="${classe}" title="Abrir o faturamento de origem"><i class="fas fa-file-invoice mr-1"></i>Abrir faturamento${t.numero_nf ? " nº " + escapar(t.numero_nf) : ""}</a>`;
}

// Selo da situação no banco (Pagamentos por remessa): preenchido depois do desenho, com uma consulta por página
const seloBancoVazio = (t) => `<span class="selo-banco" data-codigo="${escapar(t.codigo)}"></span>`;

// ---------- Grade ----------

function colunaAcoes(t) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/payments/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/payments/edit/${t.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(t))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    fornecedor: (t) => {
        const f = fornecedor(t);
        return `<div class="grid-titulo">${escapar(f.titulo)}</div><div class="grid-subtitulo">${escapar(documentoParcela(t))}</div>`;
    },
    vencimento: (t) => {
        const s = situacao(t);
        return `<div class="grid-numero">${data(t.vencimento)}</div><span class="badge badge-${s.cor}">${s.texto}</span>`;
    },
    valor: (t) => `<span class="grid-numero font-weight-bold">${moeda(t.valor)}</span>`,
    aprovacao: (t) => `${seloAprovacao(t)} ${seloBancoVazio(t)}<div class="grid-subtitulo">${escapar(quemAprovou(t))}</div>`,
    faturamento: (t) => (t.cad_nf ? `<a href="${window.base_url || ""}/financial/billings/view/${t.cad_nf}">NF ${escapar(t.numero_nf || t.cad_nf)}</a>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { fornecedor: 1, valor: 2, vencimento: 3, codigo: 5, aprovacao: 6, faturamento: 8 };
const DIREITA = new Set(["moeda", "quantidade", "valor"]);

function desenharCelula(c, t) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(t.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t);
    return formatarValor(c, t[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-pagamentos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function params(getFiltros, extras) {
    const f = getFiltros();
    const p = { ...extras };
    Object.entries(f).forEach(([k, v]) => { if (v !== "") p[k] = v; });
    if (f.data_inicial || f.data_final) p.tipo_data = "vencimento";
    return p;
}

/**
 * Grade com as colunas escolhidas (metadados de GET /grid_preferencia/contas_pagar, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarGrade({ getFiltros, aoCarregar, aoResponder, colunas }) {
    $("#datatable-list-pagamentos").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "vencimento") + 1 || 1;

    const tabela = $("#datatable-pagamentos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        deferLoading: 0,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "vencimento"].includes(c.tipo) || c.coluna === "codigo" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: inicial, dir: "asc" };
            const p = params(getFiltros, {
                offset: dt.start, limit: dt.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "vencimento", ordem: ordem.dir }]),
            });

            api_get("/contas_pagar/", p)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    mostrarAviso(resposta);
                    if (resposta && resposta.nome_exibido) nomeExibido = resposta.nome_exibido;
                    if (aoResponder) aoResponder(resposta);
                    callback({
                        draw: dt.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((t) => [t.codigo, ...colunas.map((c) => desenharCelula(c, t)), colunaAcoes(t)]),
                    });
                })
                .catch(() => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os pagamentos. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    tabela.on("draw", () => preencherSelosBanco("#datatable-list-pagamentos"));
    return { tabela, ordenacao };
}

// ---------- Cards ----------

function card(t) {
    const f = fornecedor(t);
    const s = situacao(t);
    const pix = textoValido(t.chave_pix);
    return `
        <article class="pagamento-card ${s.classe}" data-codigo="${t.codigo}">
            <div class="pc-topo">
                <div class="grid-subtitulo">Título <strong class="grid-numero">${escapar(t.codigo)}</strong> · ${escapar(documentoParcela(t))}</div>
                <span class="badge badge-${s.cor}">${s.texto}</span>
            </div>
            <div>
                <div class="grid-titulo">${escapar(f.titulo)}</div>
                ${f.subtitulo ? `<div class="grid-subtitulo">${escapar(f.subtitulo)}</div>` : ""}
            </div>
            <div class="pc-valores">
                <div><div class="grid-subtitulo">Vencimento</div><div class="pc-vencimento">${data(t.vencimento) || "—"}</div></div>
                <div class="text-right"><div class="grid-subtitulo">Valor</div><div class="pc-valor">${moeda(t.valor)}</div></div>
            </div>
            ${pix ? `
            <div class="pc-pix">
                <i class="fas fa-qrcode text-muted" aria-hidden="true"></i>
                <code title="Chave PIX do fornecedor">${escapar(pix)}</code>
                <button type="button" class="btn btn-sm btn-outline-primary btn-copiar-pix" data-pix="${escapar(pix)}"><i class="far fa-copy mr-1"></i>Copiar</button>
            </div>` : '<div class="grid-subtitulo"><i class="fas fa-qrcode mr-1"></i>Fornecedor sem chave PIX no cadastro</div>'}
            <div class="pc-aprovacao">
                ${seloAprovacao(t)} ${seloBancoVazio(t)}
                <span class="grid-subtitulo">${escapar(quemAprovou(t))}</span>
                <span class="ml-auto">${botaoAprovacao(t)}</span>
            </div>
            <div class="pc-acoes">
                <a href="${window.base_url || ""}/financial/payments/view/${t.codigo}" class="btn btn-sm btn-light border"><i class="fas fa-external-link-alt mr-1"></i>Abrir título</a>
                ${linkFaturamento(t, "btn btn-sm btn-light border")}
                <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false">Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(t)}</div>
                </div>
            </div>
        </article>`;
}

/** Aviso da API sobre o resultado (ex.: usuário sem empresa vinculada, por isso nenhum título aparece). */
function mostrarAviso(resposta) {
    const aviso = resposta && resposta.aviso ? String(resposta.aviso) : "";
    $("#aviso_listagem").toggleClass("d-none", !aviso).text(aviso);
}

/** Cards em sequência, ordenados pelo vencimento, com "Carregar mais". */
function criarCards({ getFiltros, aoCarregar, aoResponder }) {
    const POR_PAGINA = 24;
    let carregados = 0;
    let total = 0;
    let versao = 0;

    async function carregar(reiniciar) {
        const minha = ++versao;
        if (reiniciar) {
            carregados = 0;
            $("#lista_cards").html('<div class="text-muted py-4"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando...</div>');
        }
        $("#cards_mais").prop("disabled", true);
        const p = params(getFiltros, { offset: carregados, limit: POR_PAGINA, ordem: JSON.stringify([{ campo: "vencimento", ordem: "asc" }]) });
        const resposta = await api_get("/contas_pagar/", p).catch(() => null);
        if (minha !== versao) return;
        if (resposta && resposta.nome_exibido) nomeExibido = resposta.nome_exibido;
        $("#cards_mais").prop("disabled", false);
        if (!resposta || !Array.isArray(resposta.data)) {
            if (reiniciar) $("#lista_cards").html("");
            toastr["error"]("Não foi possível carregar os pagamentos. Tente novamente.");
            return;
        }
        total = parseInt(resposta.total, 10) || 0;
        mostrarAviso(resposta);
        if (aoResponder) aoResponder(resposta);
        const html = resposta.data.map(card).join("");
        if (reiniciar) $("#lista_cards").html(html); else $("#lista_cards").append(html);
        carregados += resposta.data.length;
        $("#cards_vazio").toggleClass("d-none", total > 0);
        $("#cards_mais").toggleClass("d-none", carregados >= total).text(`Carregar mais (${(total - carregados).toLocaleString("pt-BR")} restantes)`);
        if (aoCarregar) aoCarregar(total, resposta.data);
        preencherSelosBanco("#lista_cards");
    }

    /** Recarrega só um card (depois de aprovar), sem perder a posição da lista. */
    async function atualizarCard(t) {
        $(`#lista_cards .pagamento-card[data-codigo="${t.codigo}"]`).replaceWith(card(t));
        preencherSelosBanco("#lista_cards");
    }

    return { carregar, atualizarCard };
}

export { criarGrade, criarCards, params as paramsFiltros };
