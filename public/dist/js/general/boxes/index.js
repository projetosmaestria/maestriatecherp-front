import { criarListagem, carregarEmpresas, SITUACOES, ORDENACAO } from "./utils/listagem.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";

const CHAVE_FILTROS = "caixas_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        empresa_id: $("#filtro_empresa").val(),
        situacao: $("#filtro_situacao").val(),
        ativo: $("#filtro_ativo").val(),
    };
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_empresa").val(salvos.empresa_id || "");
        $("#filtro_situacao").val(salvos.situacao || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.empresa_id) partes.push($("#filtro_empresa option:selected").text());
    if (f.situacao) partes.push(SITUACOES[f.situacao][0].toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "caixa/carrinho" : "caixas/carrinhos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    const empresas = await carregarEmpresas();
    empresas.forEach((e) => $("#filtro_empresa").append(new Option(e.nome, e.codigo)));
    restaurarFiltros();

    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, empresas });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_empresa, #filtro_situacao, #filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_empresa, #filtro_situacao").val("");
        $("#filtro_ativo").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o caixa; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-caixas-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/boxes/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-ban mr-1"></i> Inativar${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-caixas-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // A API devolve o motivo (403 com o caminho da permissão, 409 com os vínculos)
        const resultado = await api_requisicao("DELETE", "/caixa_carrinho/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) tabela.ajax.reload(null, false);
            avisarErroApi(resultado, "Não foi possível inativar");
            return;
        }
        toastr["success"]("Caixa(s)/carrinho(s) inativado(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Liberar manualmente o carrinho em uso no celular ou aguardando conferência (motivo obrigatório; fica no histórico
    // do carrinho, nas observações do pedido e no log). Sem a 1001.07 mostra o aviso com o caminho da permissão.
    $("#datatable-caixas-lista").on("click", ".btn-liberar-caixa", async function (e) {
        e.stopPropagation();
        const aviso = avisoPermissao("liberar");
        if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
        const b = $(this).data();
        const esc = (v) => $("<div>").text(String(v ?? "")).html();
        const estado = b.situacao === "AC"
            ? `está <b>aguardando a conferência</b>${b.pedido ? ` do pedido <b>${esc(b.pedido)}</b>` : ""}. Liberar sem conferir faz o pedido sair da fila da conferência pelo carrinho.`
            : `está <b>em uso no celular</b>${b.usuario ? ` por <b>${esc(b.usuario)}</b>` : ""}${b.pedido ? ` (pedido <b>${esc(b.pedido)}</b>)` : ""}. A separação continua no celular, mas sem este carrinho.`;
        const r = await Swal.fire({
            icon: "warning",
            title: `Liberar ${esc(b.nome)}?`,
            html: `O carrinho <b>${esc(b.codigo)}</b> ${estado}<div class="text-left mt-3"><label for="motivo_liberacao" class="obrigatorio small mb-1">Motivo</label></div>`,
            input: "text",
            inputAttributes: { id: "motivo_liberacao", maxlength: 200, autocomplete: "off" },
            inputPlaceholder: "Ex.: pedido cancelado, carrinho esvaziado sem conferir",
            showCancelButton: true, confirmButtonText: "Liberar", cancelButtonText: "Cancelar",
            inputValidator: (v) => (String(v || "").trim().length < 3 ? "Informe o motivo da liberação." : undefined),
        });
        if (!r.isConfirmed) return;
        const resultado = await api_requisicao("POST", `/caixa_carrinho/${b.id}/liberar`, { motivo: String(r.value).trim() });
        if (!resultado.ok) {
            if (resultado.status === 409 || resultado.status === 422) tabela.ajax.reload(null, false);
            avisarErroApi(resultado, "Não foi possível liberar o carrinho");
            return;
        }
        toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Carrinho liberado.", "Caixas / carrinhos");
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os caixas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const empresa = $("#filtro_empresa").val() ? $("#filtro_empresa option:selected").text() : "";
        const params = new URLSearchParams({ ...lerFiltros(), empresa, ordem: ORDENACAO[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/general/boxes/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
