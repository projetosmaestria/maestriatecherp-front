import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { linkPermitido, avisoPermissao } from "../../helpers/permissao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros > Parâmetros da API: listagem (busca por código, descrição, usuário ou token completo, como o desktop) com
 * Ver, Editar e Excluir. O token aparece mascarado; o completo fica no formulário. Permissão 470; a API confere de novo.
 */

const CHAVE_FILTROS = "parametros_api_filtros";

const lerFiltros = () => {
    const f = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_ativo").val()) f.ativo = $("#filtro_ativo").val();
    return f;
};

const selo = (sim, textoSim, textoNao) => (sim
    ? `<span class="badge badge-success">${textoSim}</span>`
    : `<span class="badge badge-secondary">${textoNao}</span>`);

function acoes(p) {
    const b = base();
    return `<div class="btn-group">
        <a href="${b}/param/api_parameters/view/${p.id}" class="btn btn-sm btn-light border">Ver</a>
        <a ${linkPermitido(`${b}/param/api_parameters/edit/${p.id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        <button type="button" class="btn btn-sm btn-light border text-danger btn-excluir" data-id="${p.id}" data-descricao="${escapar(p.descricao)}" title="Excluir"
            ${p.fila_integracao ? 'data-fila="1"' : ""}><i class="fas fa-trash-alt"></i></button>
    </div>`;
}

function linha(p) {
    return [
        `<span class="grid-numero">${escapar(p.id)}</span>`,
        `<div class="grid-titulo">${escapar(p.descricao)}</div>${p.usuario ? `<div class="grid-subtitulo">Basic Auth: ${escapar(p.usuario)}</div>` : ""}`
            + (p.fila_integracao ? '<div class="grid-subtitulo"><i class="fas fa-stream mr-1"></i>Usado pela fila de integração</div>' : ""),
        `<code class="text-muted">${escapar(p.token)}</code>`,
        selo(p.ativo === "S", "Ativo", "Inativo"),
        p.fila_integracao ? selo(p.fila_ativa === "S", "Fila ativa", "Fila parada") : '<span class="grid-subtitulo">—</span>',
        acoes(p),
    ];
}

function criarGrid() {
    return $("#grid-parametros-api").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "text-nowrap", responsivePriority: 3 },
            { targets: 1, responsivePriority: 1 },
            { targets: [2, 4], responsivePriority: 5 },
            { targets: 3, className: "text-nowrap", responsivePriority: 4 },
            { targets: 5, className: "text-right text-nowrap", responsivePriority: 2 },
        ],
        ajax: (data, callback) => {
            api_get("/parametros_api/", { offset: data.start, limit: data.length, ...lerFiltros() }).then((r) => {
                const lista = r && Array.isArray(r.data) ? r.data : [];
                const total = r && r.total ? Number(r.total) : 0;
                callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map(linha) });
                const f = lerFiltros();
                const partes = [f.texto && `"${f.texto}"`, f.ativo && (f.ativo === "S" ? "ativos" : "inativos")].filter(Boolean);
                $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "parâmetro" : "parâmetros"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar os parâmetros da API. Tente novamente.");
            });
        },
    });
}

async function excluir(grid, $b) {
    const aviso = avisoPermissao("excluir");
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso negado", html: aviso });
    const id = $b.data("id");
    if ($b.data("fila")) {
        return Swal.fire({ icon: "info", title: "Parâmetro da fila de integração", text: "O parâmetro 1 é o usado pela fila de integração do Maestria ERP e não pode ser excluído. Para bloquear o acesso, edite e desmarque Ativo." });
    }
    const ok = await Swal.fire({
        icon: "warning", title: `Excluir o parâmetro ${id}?`,
        html: `<b>${escapar($b.data("descricao"))}</b><br><small class="text-muted">As integrações que usam este token deixam de acessar a API na hora. As liberações e o faturamento do parâmetro saem junto.</small>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#c4183c",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/parametros_api/${id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir");
    toastr["success"](escapar(r.dados.message), "Sucesso");
    grid.ajax.reload(null, false);
}

$(function () {
    try {
        const s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "{}");
        $("#filtro_texto").val(s.texto || "");
        $("#filtro_ativo").val(s.ativo || "").trigger("change.segmentos");
    } catch (e) { /* sem filtros salvos */ }

    const grid = criarGrid();
    const recarregar = () => {
        try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
        grid.ajax.reload();
    };
    let espera = null;
    $("#filtro_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregar, 350); });
    $("#filtro_ativo").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => { $("#filtro_texto").val(""); $("#filtro_ativo").val("").trigger("change.segmentos"); recarregar(); });
    $("#grid-parametros-api").on("click", ".btn-excluir", function () { excluir(grid, $(this)); });
});
