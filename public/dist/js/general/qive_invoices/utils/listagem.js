import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid das Notas Fiscais Qive (GET /notas_qive), com as colunas escolhidas pelo usuário (GET /grid_preferencia/notas_qive).
 * A API guarda a consulta da Qive por alguns minutos: as páginas, a busca e a ordem não chamam a Qive de novo.
 * A 1ª coluna (escondida) é a chave de acesso, que abre a prévia.
 */

export const registros = new Map();

/** GET na API sem o aviso de "carregando" da tela toda; devolve { ok, status, dados, mensagem }. */
export async function consultarApi(endpoint, params = {}) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) busca.append(k, v); });
    try {
        const resposta = await fetch(`${api_url}${endpoint}?${busca}`, { method: "GET", headers });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

export const seloSax = (r) => (r.nota_sax
    ? `<span class="selo-sax" title="Já lançada no SAX">${escapar(r.nota_sax)}</span>`
    : '<span class="selo-sax selo-fora">Fora do SAX</span>');

const DESENHOS = {
    regra: (r) => `<div class="grid-titulo">${escapar(r.emitente)}</div><div class="grid-subtitulo">${escapar(r.emitente_doc)}</div>`,
    pessoa: (r) => `<div>${escapar(r.destinatario)}</div><div class="grid-subtitulo">${escapar(r.destinatario_doc)}</div>`,
    nota_sax: (r) => seloSax(r),
};
const VALORES = {
    numero: (r) => `<span class="grid-numero">${escapar(r.numero)}</span>${r.serie ? `<div class="grid-subtitulo">série ${escapar(r.serie)}</div>` : ""}`,
    fornecedor: (r) => (r.fornecedor ? escapar(r.texto_fornecedor) : '<span class="text-muted">Não cadastrado</span>'),
    chave: (r) => `<span class="small chave-acesso">${escapar(r.chave)}</span>`,
};
const PRIORIDADE = { emitente: 1, valor: 2, numero: 3, emissao: 4, nota_sax: 5, destinatario: 6 };
const DIREITA = new Set(["numero", "moeda"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

/**
 * Cria a grid. getFiltros() devolve os filtros da consulta e da lista; atualizar() diz (uma vez) se a Qive deve ser
 * consultada de novo. aoCarregar(resposta) e aoFalhar(resultado) atualizam o resumo e os avisos da tela.
 */
export function criarListagem({ getFiltros, atualizar, aoCarregar, aoFalhar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-notas-qive" class="table grid-padrao">
            <thead><tr><th>Chave</th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-notas-qive").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, visible: false, orderable: false },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" || c.tipo === "nota_sax" ? "text-nowrap" : "",
            })),
        ],
        createdRow: (linha, dados) => { const r = registros.get(String(dados[0])); if (r && r.nota_sax) linha.classList.add("nota-no-sax"); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            if (atualizar()) params.atualizar = 1;
            const pedido = ++ultimoPedido;
            consultarApi("/notas_qive/", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    aoFalhar(r);
                    return;
                }
                const itens = Array.isArray(r.dados.data) ? r.dados.data : [];
                itens.forEach((n) => registros.set(String(n.chave), n));
                callback({ draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total, data: itens.map((n) => [n.chave, ...colunas.map((c) => desenharCelula(c, n))]) });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}
