import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";

// Campo de ordenação de cada coluna da grid (também usado na exportação)
const COLUNAS_ORDEM = ["codigo", "nome", "identificador", "descricao", "data_cadastro", "ativo", "codigo"];

function montarTabelaHtml() {
    return `
        <table id="datatable-dre_variavel" class="table grid-padrao w-100">
            <thead>
                <tr>
                    <th style="width: 80px;">Cód.</th>
                    <th>Nome da Variável</th>
                    <th style="width: 180px;">Identificador</th>
                    <th>Descrição</th>
                    <th style="width: 130px; text-align: center;">Cadastro</th>
                    <th style="width: 110px; text-align: center;">Situação</th>
                    <th style="width: 80px; text-align: center;">Ações</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>
    `;
}

function inicializarGrid(seletorContainer, obterFiltros, aoAtualizarResumo) {
    const $container = $(seletorContainer);
    $container.html(montarTabelaHtml());

    const urlBase = window.base_url || "";

    const dt = $("#datatable-dre_variavel").DataTable({
        responsive: true,
        lengthChange: true,
        pageLength: 25,
        autoWidth: false,
        ordering: true,
        searching: false,
        processing: true,
        serverSide: true,
        order: [[0, "desc"]],
        dom: "rt<'row align-items-center mt-3'<'col-sm-12 col-md-5 d-flex align-items-center'li><'col-sm-12 col-md-7'p>>",
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        language: {
            ...IDIOMA_DATATABLE,
            lengthMenu: "Mostrar _MENU_ registros por página",
            zeroRecords: "Nenhuma variável do DRE encontrada",
            info: "Mostrando _START_ a _END_ de _TOTAL_ registros",
            infoEmpty: "Mostrando 0 a 0 de 0 registros",
            infoFiltered: "(filtrado de _MAX_ registros no total)",
            processing: "Carregando variáveis...",
            paginate: {
                first: "Primeira",
                last: "Última",
                next: "Próxima",
                previous: "Anterior"
            }
        },
        columnDefs: [
            { targets: 0, className: "grid-numero text-center" },
            { targets: 4, className: "grid-numero text-center" },
            { targets: 5, className: "text-center" },
            { targets: 6, className: "text-center", orderable: false }
        ],
        ajax: async (data, callback) => {
            const filtros = obterFiltros ? obterFiltros() : {};
            const colunasOrdem = COLUNAS_ORDEM;
            const colunaIndex = data.order?.[0]?.column ?? 0;
            const campoOrdem = colunasOrdem[colunaIndex] || "codigo";
            const direcaoOrdem = data.order?.[0]?.dir || "desc";

            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem, ordem: direcaoOrdem }]),
                texto: filtros.texto || "",
                ativo: filtros.ativo !== undefined ? filtros.ativo : "S"
            };

            try {
                const response = await api_get("/dre_variavel/", params);
                const linhas = (response.data || []).map((item) => {
                    const dataFormatada = (typeof moment !== "undefined" && moment(item.data_cadastro).isValid())
                        ? moment(item.data_cadastro).format("DD/MM/YYYY")
                        : (item.data_cadastro ? String(item.data_cadastro).slice(0, 10).split("-").reverse().join("/") : "-");

                    const isAtiva = item.ativo === "S" || item.ativo === true;
                    const badgeSituacao = isAtiva
                        ? `<span class="badge badge-success">Ativa</span>`
                        : `<span class="badge badge-secondary">Inativa</span>`;

                    const acoesHtml = `
                        <a href="${urlBase}/financial/dre_variables/view/${item.codigo}" class="btn btn-sm btn-outline-secondary" title="Visualizar" onclick="event.stopPropagation();">
                            <i class="fas fa-eye"></i>
                        </a>
                    `;

                    return [
                        item.codigo,
                        `<div class="grid-titulo">${item.nome || "(Sem nome)"}</div>`,
                        `<code>${item.identificador || "-"}</code>`,
                        `<div class="grid-subtitulo text-truncate" style="max-width: 350px;">${item.descricao || "-"}</div>`,
                        dataFormatada,
                        badgeSituacao,
                        acoesHtml
                    ];
                });

                if (aoAtualizarResumo) {
                    aoAtualizarResumo(response.total || 0, filtros);
                }

                callback({
                    draw: data.draw,
                    recordsTotal: response.total || 0,
                    recordsFiltered: response.total || 0,
                    data: linhas
                });
            } catch (err) {
                console.error("Erro ao carregar variáveis do DRE:", err);
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            }
        }
    });

    $("#datatable-dre_variavel tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("a, button").length) return;
        const dataLinha = dt.row(this).data();
        if (dataLinha && dataLinha[0]) {
            const codigo = dataLinha[0];
            window.location.href = `${urlBase}/financial/dre_variables/view/${codigo}`;
        }
    });

    return dt;
}

export { inicializarGrid, COLUNAS_ORDEM };
