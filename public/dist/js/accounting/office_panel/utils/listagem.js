import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid do Painel do escritório. As células já vêm prontas do servidor (App\Libraries\PainelEscritorio::linha, a mesma da
 * exportação): t (texto), s (situação do selo), sub (segunda linha), o (ordenação), d (tela que o clique abre), f (filtro dela)
 * e aviso (sem permissão naquela empresa). Todo texto é escapado: parte dele vem da API de clientes com servidor próprio.
 */

const CORES = { OK: "success", PENDENTE: "warning", ATENCAO: "danger", ANDAMENTO: "info", NEUTRO: "secondary" };
const PRIORIDADE = { empresa: 1, pendencias: 4, proximo_prazo: 5, sped_fiscal: 6, sped_contribuicoes: 7, documentos: 8, guias: 9, fechamento: 10, validades: 11 };

function celula(linha, coluna, indice) {
    const c = linha.celulas[coluna];
    const sub = c.sub ? `<div class="grid-subtitulo">${escapar(c.sub)}</div>` : "";
    if (coluna === "empresa") {
        const nome = `<span class="grid-titulo">${escapar(c.t)}</span>`;
        const titulo = c.d ? `<button type="button" class="btn btn-link border-0 p-0 text-left" data-abrir="${indice}" data-coluna="${coluna}">${nome}</button>` : nome;
        return `${titulo}${c.selo ? `<div><span class="badge badge-secondary">${escapar(c.selo)}</span></div>` : ""}${sub}`;
    }
    if (!c.t) return '<span class="grid-subtitulo">—</span>';
    if (c.aviso) {
        const aviso = `Na empresa <b>${escapar(linha.nome)}</b>:<br>${c.aviso}`;
        return `<button type="button" class="btn btn-link border-0 p-0 grid-subtitulo" data-sem-permissao="${escapar(aviso)}"><i class="fas fa-lock mr-1" aria-hidden="true"></i>${escapar(c.t)}</button>`;
    }
    const texto = c.s ? `<span class="badge m-0 badge-${CORES[c.s] || "secondary"}">${escapar(c.t)}</span>` : `<span class="${c.destaque ? "font-weight-bold" : ""}">${escapar(c.t)}</span>`;
    return `${c.d ? `<button type="button" class="btn btn-link border-0 p-0 text-left" data-abrir="${indice}" data-coluna="${coluna}">${texto}</button>` : texto}${sub}`;
}

export function criarGrade({ colunas, aoAbrir }) {
    const $area = $("#datatable-list-painel");
    let linhas = [];
    $area.html(`<table id="datatable-painel" class="table grid-padrao"><thead><tr>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    const tabela = $("#datatable-painel").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, -1], [25, 50, 100, "Todas"]],
        order: [], // a do servidor: primeiro quem precisa de atenção
        language: { ...IDIOMA_DATATABLE },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columns: colunas.map((c, i) => ({
            data: null,
            responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
            render: (indice, tipo) => {
                const valor = linhas[indice].celulas[c.coluna];
                return tipo === "display" ? `<div class="${c.coluna === "empresa" || c.coluna === "motivos" ? "grid-celula-media" : "grid-celula-curta"}">${celula(linhas[indice], c.coluna, indice)}</div>` : valor.o;
            },
        })),
    });
    $area.off("click.painel").on("click.painel", "[data-abrir]", function () {
        const linha = linhas[Number($(this).data("abrir"))];
        const c = linha.celulas[$(this).data("coluna")];
        aoAbrir(linha, c.d, c.f);
    });
    return {
        mostrar(novas, vazio) {
            const pagina = tabela.page();
            linhas = novas;
            tabela.settings()[0].oLanguage.sEmptyTable = vazio;
            tabela.clear().rows.add(novas.map((l, i) => i)).draw();
            if (pagina > 0 && pagina < tabela.page.info().pages) tabela.page(pagina).draw("page");
            tabela.columns.adjust().responsive.recalc();
        },
        /** Ordem escolhida no cabeçalho; sem ela, a exportação segue a do servidor */
        ordem() {
            const [indice, direcao] = tabela.order()[0] || [];
            return indice === undefined ? {} : { ordem: colunas[indice].coluna, direcao };
        },
        destruir() { tabela.destroy(); $area.empty(); },
    };
}
