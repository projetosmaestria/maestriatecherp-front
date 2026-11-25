import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Grade da limpeza (a grid com checkboxes do desktop): todos os registros do filtro (até 5.000) numa DataTable sem
 * paginação no servidor, cada linha com a marca. Como no desktop, a lista vem toda marcada; o registro com algo que
 * impede a exclusão aparece em cinza, com o motivo, e não pode ser marcado.
 *
 *   criarGrade({ colunas: [{ titulo, desenhar(r), classe }], aoMudar(selecao) })
 *   .carregar(registros)  .marcados()  .marcarTodos(bool)  .remover(codigos)
 */

export const selosBloqueio = (r) => (r.bloqueios || []).map((m) => `<span class="selo-bloqueio">${escapar(m)}</span>`).join("");

export function criarGrade({ colunas, aoMudar }) {
    let tabela = null;
    let registros = [];
    const marcados = new Set();
    const livre = (r) => !(r.bloqueios && r.bloqueios.length);
    const avisar = () => {
        const sel = registros.filter((r) => marcados.has(r.codigo));
        aoMudar({ total: registros.length, valor: registros.reduce((s, r) => s + r.total, 0), marcados: sel.length, valorMarcado: sel.reduce((s, r) => s + r.total, 0),
            bloqueados: registros.filter((r) => !livre(r)).length });
    };
    const linha = (r) => [
        livre(r) ? `<input type="checkbox" class="marca-limpeza" data-codigo="${r.codigo}" aria-label="Marcar ${r.codigo}"${marcados.has(r.codigo) ? " checked" : ""}>` : '<i class="fas fa-ban text-muted" title="Não pode ser excluído"></i>',
        ...colunas.map((c) => c.desenhar(r)),
        selosBloqueio(r),
    ];

    function montar() {
        if (tabela) { tabela.destroy(); $("#grid-lista").empty(); }
        $("#grid-lista").html(`<table id="grade-limpeza" class="table grid-padrao grade-limpeza">
            <thead><tr><th class="coluna-marca"></th>${colunas.map((c) => `<th${c.classe ? ` class="${c.classe}"` : ""}>${escapar(c.titulo)}</th>`).join("")}<th>Impede excluir</th></tr></thead><tbody></tbody></table>`);
        tabela = $("#grade-limpeza").DataTable({
            data: registros.map(linha), deferRender: true, responsive: true, autoWidth: false, pageLength: 100, lengthMenu: [[50, 100, 300, 1000], [50, 100, 300, 1000]],
            order: [], language: IDIOMA_DATATABLE, searching: true,
            sDom: "<'d-flex justify-content-end mb-1'f>rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [{ targets: 0, orderable: false, className: "coluna-marca", responsivePriority: 1 }, { targets: 1, responsivePriority: 2 },
                ...colunas.map((c, i) => ({ targets: i + 1, className: c.classe || "" }))],
            createdRow: (tr, dados, i) => { if (!livre(registros[i])) tr.classList.add("bloqueado"); },
        });
        avisar();
    }

    $("#grid-lista").on("change", ".marca-limpeza", function () {
        const codigo = Number($(this).data("codigo"));
        if (this.checked) marcados.add(codigo); else marcados.delete(codigo);
        avisar();
    });

    return {
        carregar(lista) {
            registros = lista;
            marcados.clear();
            registros.filter(livre).forEach((r) => marcados.add(r.codigo)); // o desktop abria a lista toda marcada
            montar();
        },
        marcados: () => registros.filter((r) => marcados.has(r.codigo)),
        marcarTodos(marcar) {
            marcados.clear();
            if (marcar) registros.filter(livre).forEach((r) => marcados.add(r.codigo));
            montar();
        },
        resumoTexto: (s, nome) => `${s.total.toLocaleString("pt-BR")} ${nome} · ${moeda(s.valor)} · <b>${s.marcados.toLocaleString("pt-BR")} marcado(s)</b> (${moeda(s.valorMarcado)})${s.bloqueados ? ` · ${s.bloqueados} não pode(m) ser excluído(s)` : ""}`,
    };
}
