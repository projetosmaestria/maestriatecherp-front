import { criarListagem, registros } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros > Parâmetros da API: listagem dos tokens (busca por código, descrição, usuário de integração ou o token
 * completo, como o desktop), tipo, situação, filtro avançado (validade, último uso, forma de acesso, IPs...), colunas,
 * exportação e Ver / Alterar / Excluir. O token aparece mascarado. Permissão 470; a API confere de novo.
 */

const CHAVE_FILTROS = "parametros_api_filtros";
const CHAVE_AVANCADO = "parametros_api_filtro_avancado";
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_ativo").val()) f.ativo = $("#filtro_ativo").val();
    if ($("#filtro_tipo").val()) f.tipo = $("#filtro_tipo").val();
    return f;
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function mostrarResumo(total) {
    const f = lerFiltrosRapidos();
    const partes = [
        f.texto && `"${f.texto}"`, f.tipo && (f.tipo === "INTEGRACAO" ? "integração" : "aplicação"),
        f.ativo && (f.ativo === "S" ? "ativos" : "inativos"),
    ].filter(Boolean);
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "token" : "tokens"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

async function excluir(r) {
    const aviso = avisoPermissao("excluir");
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso negado", html: aviso }).then(() => false);
    if (r.fila_integracao) {
        await Swal.fire({ icon: "info", title: "Parâmetro da fila de integração", text: "O parâmetro 1 é o usado pelo Maestria ERP, pelo aplicativo e pela fila de integração e não pode ser excluído. Para bloquear o acesso, edite e desmarque Ativo." });
        return false;
    }
    const ok = await Swal.fire({
        icon: "warning", title: `Excluir o token ${r.id}?`,
        html: `<b>${escapar(r.descricao)}</b><br><small class="text-muted">As integrações que usam este token deixam de acessar a API na hora. O usuário de integração continua cadastrado (inative-o em Cadastros &gt; Colaboradores se não for mais usado).</small>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#c4183c",
    });
    if (!ok.isConfirmed) return false;
    const resposta = await api_requisicao("DELETE", `/parametros_api/${r.id}`);
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível excluir"); return false; }
    toastr["success"](escapar(resposta.dados.message), "Sucesso");
    return true;
}

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_ativo").val(salvo.ativo || "").trigger("change.segmentos");
    $("#filtro_tipo").val(salvo.tipo || "").trigger("change.segmentos");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "parametros_api", catalogo: "/parametros_api/filtros", nomeSingular: "token", nomePlural: "tokens",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/parametros_api/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("parametros_api")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "parametros_api", estado: colunasGrid, aoAplicar: montarGrid }));

    // Clique na linha abre o token (a caixa de seleção e os botões ficam de fora)
    $("#grid-lista").on("click", "#datatable-parametros-api tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, .dropdown-menu, .dtr-control").length) return;
        const id = tabela.row(this).data() ? tabela.row(this).data()[0] : null;
        if (id) location.href = `${base()}/param/api_parameters/view/${id}`;
    });

    $(document).on("click", "[data-acao-token]", async function (e) {
        e.preventDefault();
        const codigo = String($(this).data("codigo"));
        const r = registros.get(codigo) || { id: codigo, descricao: "" };
        switch ($(this).data("acao-token")) {
            case "ver": location.href = `${base()}/param/api_parameters/view/${codigo}`; break;
            case "alterar": {
                const aviso = avisoPermissao("alterar");
                if (aviso) { Swal.fire({ icon: "warning", title: "Acesso negado", html: aviso }); break; }
                location.href = `${base()}/param/api_parameters/edit/${codigo}`;
                break;
            }
            case "excluir":
                if (await excluir(r)) { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); }
                break;
            default:
        }
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_ativo, #filtro_tipo").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_ativo, #filtro_tipo").val("").trigger("change.segmentos");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${base()}/param/api_parameters/exportar/${formato}?${params}`, formato, tabela, titulo: "Parâmetros da API" });
    });
    $("#filtro_texto").trigger("focus");
});
