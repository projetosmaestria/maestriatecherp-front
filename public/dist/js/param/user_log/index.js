import { api_get } from "../../helpers/api/get.js";
import { renderizar, dataHora } from "../../helpers/historico.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const CHAVE_FILTROS = "log_usuario_filtros";
const ACOES = { I: ["Inclusão", "success"], A: ["Alteração", "primary"], E: ["Exclusão", "danger"] };
// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 0: "data_hora", 1: "apelido", 2: "acao", 3: "tabela" };

const cadastros = JSON.parse(document.getElementById("tela-log").dataset.cadastros || "{}");
let registros = [];

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function hojeMenos(dias) {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    return d.toISOString().slice(0, 10);
}

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
        usuario_id: $("#filtro_usuario").val(),
        tabela: $("#filtro_tabela").val(),
        acao: $("#filtro_acao").val(),
    };
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    $("#filtro_data_inicio").val(hojeMenos(30));
    $("#filtro_data_fim").val("");
    $("#filtro_usuario, #filtro_tabela, #filtro_acao").val("");
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_data_inicio").val(salvos.data_inicio ?? hojeMenos(30));
        $("#filtro_data_fim").val(salvos.data_fim || "");
        $("#filtro_usuario").data("restaurar", salvos.usuario_id || "");
        $("#filtro_tabela").val(salvos.tabela || "");
        $("#filtro_acao").val(salvos.acao || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function nomeCadastro(tabela) {
    return cadastros[tabela] ? cadastros[tabela].nome : tabela;
}

// "Fornecedor 5 (MARINGA EPI) alterado: ..." ou "Tipo de pedido 5 (VENDA) alterado" -> nome entre parênteses
function descricao(resumo) {
    const m = String(resumo || "").match(/^[^(]+ \((.*)\) (incluído|alterado|excluído)/);
    return m ? m[1] : "";
}

function colunaAlteracoes(l) {
    if (l.acao === "I") return '<span class="grid-subtitulo">Novo cadastro</span>';
    if (l.acao === "E") return '<span class="grid-subtitulo">Cadastro excluído</span>';
    const campos = (l.alteracoes || []).map((c) => c.rotulo);
    const visiveis = campos.slice(0, 4).map(escapar).join(", ");
    return campos.length > 4 ? `${visiveis} <span class="grid-subtitulo">e mais ${campos.length - 4}</span>` : visiveis;
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    const br = (d) => d.split("-").reverse().join("/");
    if (f.data_inicio || f.data_fim) partes.push(`${f.data_inicio ? br(f.data_inicio) : "início"} a ${f.data_fim ? br(f.data_fim) : "hoje"}`);
    if (f.usuario_id) partes.push($("#filtro_usuario option:selected").text());
    if (f.tabela) partes.push(nomeCadastro(f.tabela).toLowerCase());
    if (f.acao) partes.push(ACOES[f.acao][0].toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "registro" : "registros";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

function criarListagem() {
    $("#datatable-list-log").html(`
        <table id="datatable-log" class="table grid-padrao">
            <thead>
                <tr><th>Data/hora</th><th>Usuário</th><th>Ação</th><th>Cadastro</th><th>O que mudou</th><th></th></tr>
            </thead>
            <tbody></tbody>
        </table>`);

    return $("#datatable-log").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[0, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, responsivePriority: 2, className: "text-nowrap" },
            { targets: 1, responsivePriority: 4, className: "grid-quebra" },
            { targets: 2, responsivePriority: 5 },
            { targets: 3, responsivePriority: 1 },
            { targets: 4, orderable: false, responsivePriority: 6, className: "grid-quebra" },
            { targets: 5, orderable: false, responsivePriority: 3, className: "text-right" },
        ],
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 0, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "data_hora", ordem: ordem.dir }]),
                ...lerFiltros(),
            };

            api_get("/log_alteracao/", params)
                .then((response) => {
                    registros = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: registros.map((l, i) => {
                            const [acao, cor] = ACOES[l.acao] || [l.acao, "secondary"];
                            const nome = descricao(l.resumo);
                            return [
                                `<span class="grid-numero">${escapar(dataHora(l.data_hora))}</span>`,
                                `<div class="grid-titulo">${escapar(l.apelido || "usuário " + l.usuario_id)}</div>${l.nota_acesso ? `<div class="small text-warning font-weight-bold">${escapar(l.nota_acesso)}</div>` : ""}${l.ip ? `<div class="grid-subtitulo">IP ${escapar(l.ip)}</div>` : ""}`,
                                `<span class="badge badge-${cor}">${acao}</span>`,
                                `<div class="grid-titulo">${escapar(nomeCadastro(l.tabela))} nº ${escapar(l.registro_id)}</div>${nome ? `<div class="grid-subtitulo">${escapar(nome)}</div>` : ""}`,
                                colunaAlteracoes(l),
                                `<button type="button" class="btn btn-sm btn-light border btn-detalhe" data-indice="${i}">Ver</button>`,
                            ];
                        }),
                    });
                    descreverFiltros(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o log. Tente novamente.");
                });
        },
    });
}

function abrirDetalhe(l) {
    if (!l) return;
    $("#modal_log_titulo").text(`${nomeCadastro(l.tabela)} nº ${l.registro_id}${descricao(l.resumo) ? " · " + descricao(l.resumo) : ""}`);
    $("#log_detalhe").html(renderizar(l));
    const tela = cadastros[l.tabela] && l.acao !== "E" ? cadastros[l.tabela].tela : null;
    $("#log_abrir_registro").toggleClass("d-none", !tela).attr("href", tela ? `${window.base_url || ""}/${tela}${l.registro_id}` : "#");
    $("#modal-log-detalhe").modal("show");
}

async function carregarUsuarios() {
    const resposta = await api_get("/log_alteracao/filtros", {}).catch(() => null);
    const $usuario = $("#filtro_usuario");
    (resposta && resposta.usuarios ? resposta.usuarios : []).forEach((u) => {
        $usuario.append(new Option(u.apelido || `Usuário ${u.usuario_id}`, u.usuario_id));
    });
    const restaurar = $usuario.data("restaurar");
    if (restaurar) $usuario.val(String(restaurar));
}

$(async function () {
    restaurarFiltros();
    await carregarUsuarios();

    const tabela = criarListagem();
    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_data_inicio, #filtro_data_fim, #filtro_usuario, #filtro_tabela, #filtro_acao").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtrosPadrao();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha (ou em "Ver") abre o detalhe com campo, antes e depois
    $("#datatable-log tbody").on("click", "tr", function (e) {
        if ($(e.target).closest(".dtr-control").length) return;
        const botao = $(this).find(".btn-detalhe");
        if (botao.length) abrirDetalhe(registros[parseInt(botao.data("indice"), 10)]);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const usuario = $("#filtro_usuario").val() ? $("#filtro_usuario option:selected").text() : "";
        const params = new URLSearchParams({ ...lerFiltros(), usuario, ordem: ORDENACAO[coluna] || "data_hora", direcao });
        const url = `${window.base_url || ""}/param/user_log/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
