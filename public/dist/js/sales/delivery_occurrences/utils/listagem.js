import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid de Vendas > Ocorrências de entrega com as colunas escolhidas pelo usuário (GET /grid_preferencia/ocorrencias_entrega).
 * Coluna 0: caixa de seleção com o ID da ocorrência (reprocessar as pendentes selecionadas). A API responde 403 com o
 * caminho da permissão quando falta Consultar (486.02): o aviso aparece no lugar da grid.
 *
 * Largura: a situação é só o selo (o motivo da pendência fica na dica do selo, na prévia e na coluna opcional "Aviso /
 * motivo da pendência") — o texto longo alargava a coluna e mandava Cliente e Transportadora para o "+". Ordem em que
 * as colunas ficam quando falta espaço: ocorrência, nota, data/hora, situação, cliente, transportadora. Quando nota,
 * data/hora ou situação vão para o "+" (prévia aberta em tela estreita, celular), a célula da ocorrência mostra essas
 * informações numa linha a mais (.oe-compacto), para a linha continuar identificando o registro.
 */

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const dataHoraBr = (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/.exec(String(v || ""));
    if (!m || m[1] < "1900") return "";
    return `${m[3]}/${m[2]}/${m[1]}${m[4] && `${m[4]}:${m[5]}` !== "00:00" ? ` ${m[4]}:${m[5]}` : ""}`;
};

const SELOS_SITUACAO = { A: "badge-success", N: "badge-warning", M: "badge-warning", E: "badge-secondary" };
export const seloSituacao = (r, dica = "") => `<span class="badge ${SELOS_SITUACAO[r.situacao] || "badge-light border"}"${dica ? ` title="${escapar(dica)}"` : ""}>${escapar(r.situacao_texto || r.situacao)}</span>`;
export const seloEfeito = (efeito, texto) => `<span class="oe-efeito ${escapar(efeito)}"><span class="oe-ponto" aria-hidden="true"></span>${escapar(texto || efeito)}</span>`;
export const textoNota = (r) => (Number(r.numero_nf) ? `${r.numero_nf}${String(r.serie || "").trim() ? `/${String(r.serie).trim()}` : ""}` : "");

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    // Data e hora podem ficar uma sobre a outra quando falta largura (cada parte não quebra)
    datahora: (r, c) => (dataHoraBr(r[c.dado]) ? dataHoraBr(r[c.dado]).split(" ").map((parte) => `<span class="text-nowrap">${escapar(parte)}</span>`).join(" ") : vazio),
    ocorrencia: (r) => `<div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">${seloEfeito(r.efeito, r.efeito_texto)}${r.texto_livre ? ` · ${escapar(r.texto_livre)}` : ""}</div>${compacto(r)}`,
    nota: (r) => `<div class="grid-numero">${escapar(textoNota(r))}</div>${r.pedido_id ? `<div class="grid-subtitulo">Pedido ${escapar(r.pedido_id)}</div>` : r.situacao !== "A" ? '<div class="grid-subtitulo">sem vínculo</div>' : ""}`,
    situacao: (r) => seloSituacao(r, r.situacao !== "A" ? r.mensagem : ""),
};
const PRIORIDADE = { ocorrencia: 1, nota: 4, data_hora: 5, situacao: 6, cliente: 7, transportadora: 8 };

// Linha a mais na célula da ocorrência com o que foi para o "+" (cada parte aparece só se a coluna dela estiver escondida)
const COMPACTAS = ["nota", "data_hora", "situacao"];
function compacto(r) {
    const partes = [
        ["nota", textoNota(r) ? `<span class="grid-numero">NF ${escapar(textoNota(r))}</span>` : ""],
        ["data_hora", escapar(dataHoraBr(r.data_hora))],
        ["situacao", seloSituacao(r)],
    ].filter(([, html]) => html);
    return `<div class="grid-subtitulo oe-compacto d-none">${partes.map(([coluna, html]) => `<span class="d-none mr-2" data-compacta="${coluna}">${html}</span>`).join("")}</div>`;
}

/** Mostra na célula da ocorrência as partes cujas colunas o modo responsivo escondeu (e esconde as demais). */
function ajustarCompacto(tabela, colunas) {
    const visiveis = tabela.columns().responsiveHidden().toArray();
    const escondidas = COMPACTAS.filter((chave) => {
        const i = colunas.findIndex((c) => c.coluna === chave);
        return i >= 0 && visiveis[i + 1] === false;
    });
    const $grid = $("#datatable-ocorrencias-entrega");
    $grid.find(".oe-compacto").toggleClass("d-none", escondidas.length === 0);
    // d-inline-block: cada parte (nota, data e hora, selo) fica inteira na mesma linha
    $grid.find("[data-compacta]").each(function () {
        const mostrar = escondidas.includes($(this).data("compacta"));
        $(this).toggleClass("d-none", !mostrar).toggleClass("d-inline-block", mostrar);
    });
}

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    if (c.coluna === "cliente" && r.cliente_nome) return `<div class="grid-titulo">${escapar(r.cliente_nome)}</div>${r.empresa_nome ? `<div class="grid-subtitulo">${escapar(r.empresa_nome)}</div>` : ""}`;
    if (c.coluna === "mensagem") return r.mensagem ? `<span class="small">${escapar(r.mensagem)}</span>` : vazio;
    return formatarValor(c, r[c.dado]);
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    const nota = r.nota_id
        ? `<a href="${base}/financial/billings/view/${encodeURIComponent(r.nota_id)}" class="btn btn-sm btn-light border" title="Abrir a nota">Nota</a>`
        : `<button type="button" class="btn btn-sm btn-light border" data-acao-ocorrencia="vincular" data-codigo="${escapar(r.id)}" title="Vincular à nota">Vincular</button>`;
    return `<div class="btn-group">${nota}${botaoMaisAcoes(itensMenu(r))}</div>`;
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-ocorrencias-entrega" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${c.tipo === "numero" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API) e lembra as linhas da
 * página em `registros` (id -> ocorrência) para a prévia e as ações.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, registros }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const indiceData = colunas.findIndex((c) => c.coluna === "data_hora");
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-ocorrencias-entrega").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[indiceData >= 0 ? indiceData + 1 : 1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: c.tipo === "numero" ? "text-right" : c.tipo === "datahora" ? "text-wrap" : ["ocorrencia", "cliente", "transportadora", "mensagem", "texto_livre"].includes(c.coluna) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const params = new URLSearchParams({
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data_hora", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            });
            for (const [k, v] of Object.entries(getFiltros())) if (v !== "" && v !== undefined && v !== null) params.set(k, v);
            const r = await api_requisicao("GET", `/ocorrencias_entrega/?${params}`);
            if (!r.ok) {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                // Sem Consultar (486.02): o aviso da API com o caminho da liberação no lugar da grid
                const aviso = r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar as ocorrências. Tente novamente.");
                $("#datatable-ocorrencias-entrega tbody").html(`<tr><td colspan="${ultima + 1}"><div class="alert alert-warning mb-0"><i class="fas fa-lock mr-1"></i>${aviso}</div></td></tr>`);
                if (aoCarregar) aoCarregar(0);
                return;
            }
            const lista = Array.isArray(r.dados.data) ? r.dados.data : [];
            const total = Number(r.dados.total) || 0;
            registros.clear();
            lista.forEach((o) => registros.set(String(o.id), o));
            callback({
                draw: data.draw,
                recordsTotal: total,
                recordsFiltered: total,
                data: lista.map((o) => [o.id, ...colunas.map((c) => desenharCelula(c, o)), colunaAcoes(o)]),
            });
            if (aoCarregar) aoCarregar(total);
        },
    });
    tabela.on("draw responsive-resize", () => ajustarCompacto(tabela, colunas));
    return { tabela, ordenacao };
}
