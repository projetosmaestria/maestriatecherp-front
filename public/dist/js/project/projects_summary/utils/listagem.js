import { consultar } from "../../../helpers/tela_inicial.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { corParaHex, corDoTexto } from "../../../general/status/utils/cores.js";
import { itensMenu } from "../../../financial/projects/utils/acoes.js";
import { SAUDE, seloSaude, percentualComBarra, diasComSinal } from "../../projeto_saude.js";

/*
 * Grid do Resumo dos projetos (GET /projeto/resumo_projetos), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/resumo_projetos) e a linha de totais de todos os projetos filtrados (como o painel de totais
 * do resumo do desktop). Colunas de um bloco sem a permissão da tela de origem não vêm no catálogo; a tela avisa.
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const vazio = '<span class="grid-subtitulo">—</span>';
export const PAPEL = { responsavel: "Responsável", interessado: "Interessado", ambos: "Responsável e interessado" };

function seloPapel(papel) {
    if (!PAPEL[papel]) return "";
    return `<span class="badge badge-light border" title="Seu papel neste projeto"><i class="fas ${papel === "interessado" ? "fa-eye" : "fa-user-check"} mr-1" aria-hidden="true"></i>${PAPEL[papel]}</span>`;
}

function seloStatus(r) {
    if (!r.status_codigo) return '<span class="badge badge-warning">Sem status</span>';
    const nome = escapar(textoValido(r.status_nome) || `Status ${r.status_codigo}`);
    if (r.status_cor === null || r.status_cor === undefined) return `<span class="badge badge-light border">${nome}</span>`;
    const fundo = corParaHex(r.status_cor);
    return `<span class="badge" style="background:${fundo};color:${corDoTexto(fundo)}">${nome}</span>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    // Descrição em destaque com o papel do usuário e o cliente abaixo
    projeto: (r) => `<div class="grid-titulo">${escapar(r.descricao)}</div>`
        + `<div class="grid-subtitulo">${[seloPapel(r.papel), r.cliente_codigo ? escapar(textoValido(r.cliente_nome)) : ""].filter(Boolean).join(" ")}</div>`,
    status: seloStatus,
    papel: (r) => seloPapel(r.papel) || vazio,
    prazo: (r) => {
        if (!r.fim_estimado) return vazio;
        const data = r.fim_estimado.split("-").reverse().join("/");
        return r.atrasado === "S" ? `${data}<div><span class="badge badge-danger">${r.dias_atraso} dia${r.dias_atraso === 1 ? "" : "s"} de atraso</span></div>` : data;
    },
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
// Colunas da etapa 6 (portfólio), pela chave da coluna: o `dado` do catálogo (ou col_<chave>)
const val = (r, c, chave = c.coluna) => {
    const k = chave === c.coluna ? c.dado : `col_${chave}`;
    return r[k] !== undefined ? r[k] : r[chave];
};
const dataBr = (v) => (v && !String(v).startsWith("0000") ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const COLUNAS_SAUDE = {
    saude: (r, c) => {
        // A API devolve o código em `saude` (o `dado` da coluna é o rótulo, saude_nome) e o motivo em saude_motivo
        const s = [r.saude, r.col_saude, val(r, c)].find((x) => SAUDE[x]);
        if (!s) return vazio;
        return seloSaude(s, r.saude_motivo || r.col_saude_motivo || "");
    },
    saude_motivo: (r, c) => (textoValido(val(r, c)) ? `<span class="saude-motivo">${escapar(val(r, c))}</span>` : vazio),
    fisico: (r, c) => percentualComBarra(val(r, c)) || vazio,
    financeiro: (r, c) => percentualComBarra(val(r, c), true) || vazio,
    proximo_marco: (r, c) => {
        const titulo = val(r, c);
        const data = dataBr(val(r, c, "proximo_marco_data"));
        if (!textoValido(titulo) && !data) return vazio;
        return `${textoValido(titulo) ? `<div>${escapar(titulo)}</div>` : ""}${data ? `<div class="grid-subtitulo">${data}</div>` : ""}`;
    },
    proximo_marco_data: (r, c) => dataBr(val(r, c)) || vazio,
    horas_mes: (r, c) => {
        const v = val(r, c);
        return v === null || v === undefined || v === "" ? vazio : `<span class="grid-numero">${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h</span>`;
    },
    tarefas_vencidas: (r, c) => contagem(val(r, c)),
    marcos_vencidos: (r, c) => contagem(val(r, c)),
    desvio_base: (r, c) => diasComSinal(val(r, c)) || vazio,
};
function contagem(v) {
    if (v === null || v === undefined || v === "") return vazio;
    const n = Number(v) || 0;
    return `<span class="grid-numero${n ? " text-danger font-weight-bold" : ""}">${n.toLocaleString("pt-BR")}</span>`;
}
const DIREITA_SAUDE = new Set(["fisico", "financeiro", "horas_mes", "tarefas_vencidas", "marcos_vencidos", "desvio_base"]);

// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { projeto: 1, saude: 3, saldo: 4, status: 5, codigo: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const aDireita = (c) => (DIREITA.has(c.tipo) || DIREITA_SAUDE.has(c.coluna)) && c.coluna !== "codigo";

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (COLUNAS_SAUDE[c.coluna]) return COLUNAS_SAUDE[c.coluna](r, c);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return vazio;
    if (c.tipo === "texto") return textoValido(valor) ? escapar(textoValido(valor)) : vazio;
    if (c.tipo === "moeda" && Number(valor) < 0) return `<span class="grid-numero text-danger">${Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
    return formatarValor(c, valor);
}

function colunaAcoes(r) {
    const base = `${window.base_url || ""}/project/projects`;
    return `
        <div class="btn-group">
            <a href="${base}/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu({ codigo: r.codigo, descricao: r.descricao }))}
        </div>`;
}

function htmlTabela(colunas) {
    const alinhar = (c) => (aDireita(c) ? ' class="text-right"' : "");
    return `
        <table id="datatable-resumo-projetos" class="table grid-padrao">
            <thead>
                <tr><th></th>${colunas.map((c) => `<th${alinhar(c)}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr>
            </thead>
            <tbody></tbody>
            <tfoot>
                <tr><th></th>${colunas.map((c) => `<th${alinhar(c)} data-total="${escapar(c.dado)}"></th>`).join("")}<th></th></tr>
            </tfoot>
        </table>`;
}

/** Linha de totais (todos os projetos filtrados): soma das colunas numéricas que a API totaliza. */
function desenharTotais(colunas, totais) {
    const primeira = colunas.find((c) => !aDireita(c)) || colunas[0];
    colunas.forEach((c) => {
        const $th = $(`#datatable-resumo-projetos tfoot th[data-total="${c.dado}"]`);
        if (c === primeira) return $th.html(`Total <span class="grid-subtitulo">(${Number(totais.projetos || 0).toLocaleString("pt-BR")})</span>`);
        const valor = totais[c.dado];
        $th.html(valor === undefined || valor === null || c.coluna === "codigo" ? "" : formatarValor(c, valor));
    });
}

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/resumo_projetos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> chave da coluna para a API.
 * aoCarregar(resposta) recebe a resposta inteira (total, totais e bloqueios).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.coluna; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;

    const tabela = $("#datatable-resumo-projetos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: aDireita(c) ? "text-right text-nowrap" : ["data", "prazo"].includes(c.tipo) || c.coluna === "saude" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = new URLSearchParams({
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                // A API só calcula as colunas de andamento pedidas (saúde, físico, marcos...)
                colunas: colunas.map((c) => c.coluna).join(","),
            });
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== null && v !== undefined) params.set(k, v); });

            // Sem o spinner de tela cheia (a grid mostra o "processando"); a resposta traz o status e a mensagem da API
            consultar(`/projeto/resumo_projetos?${params}`).then((r) => {
                const lista = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
                const total = r.ok && r.dados ? Number(r.dados.total) || 0 : 0;
                callback({
                    draw: data.draw,
                    recordsTotal: total,
                    recordsFiltered: total,
                    data: lista.map((x) => [x.codigo, ...colunas.map((c) => desenharCelula(c, x)), colunaAcoes(x)]),
                });
                if (r.ok && r.dados) desenharTotais(colunas, r.dados.totais || {});
                if (aoCarregar) aoCarregar(r);
            });
        },
    });
    return { tabela, ordenacao };
}
