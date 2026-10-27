// Textos do DataTables (1.11) em português, sem depender do arquivo de tradução do CDN:
// quando o download dele falha, a grid volta ao inglês ("No data available in table").
// Uso: $(tabela).DataTable({ language: IDIOMA_DATATABLE, ... })
const IDIOMA_DATATABLE = {
    emptyTable: "Nenhum registro encontrado",
    info: "Mostrando de _START_ até _END_ de _TOTAL_ registros",
    infoEmpty: "Mostrando 0 até 0 de 0 registros",
    infoFiltered: "(filtrados de _MAX_ registros no total)",
    infoThousands: ".",
    decimal: ",",
    thousands: ".",
    lengthMenu: "Exibir _MENU_ por página",
    loadingRecords: "Carregando...",
    processing: "Carregando...",
    search: "Pesquisar",
    zeroRecords: "Nenhum registro encontrado",
    paginate: { first: "Primeiro", previous: "Anterior", next: "Próximo", last: "Último" },
    aria: { sortAscending: ": ordenar em ordem crescente", sortDescending: ": ordenar em ordem decrescente" },
    select: { rows: { _: "%d selecionados", 0: "", 1: "1 selecionado" } },
};

export { IDIOMA_DATATABLE };
