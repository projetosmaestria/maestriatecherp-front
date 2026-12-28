import { api_get } from "../../helpers/api/get.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { executarAcao, alterarStatus, statusDaFase } from "./utils/acoes_vendas.js";
import { abrirFaturamento } from "./utils/faturar_pedido.js";
import { imprimirVenda } from "./utils/imprimir_venda.js";
import { abrirGeracaoEtiquetas } from "../../helpers/etiquetas.js";
import "./utils/separacao.js";
import { abrirAnexos } from "./utils/anexos_venda.js";
import { abrirAtualizacaoValores } from "./utils/atualizar_valores.js";
import { email as enviarPorEmail, exportarItensRegistro } from "./utils/mais_acoes_vendas.js";

/*
 * Visualização de pedido, orçamento ou ordem de serviço (Sales::details_view): o formulário sales/budget com os
 * campos bloqueados. Aqui ficam as ações da barra (API /pedidos_venda), impressão/WhatsApp, e-mail, o histórico de
 * alterações e as fotos da OS. As ações recarregam a página para mostrar a nova situação.
 */

const dados = JSON.parse(document.getElementById("dados_visualizacao").textContent);
const recarregar = () => location.reload();
// Pedido a faturar logo depois de finalizado (Finalizar e faturar / Salvar, finalizar e faturar)
const CHAVE_FATURAR = "saxweb_faturar_apos_finalizar";
// A separação de produtos recarrega a grid global "table" ao salvar
window.table = { ajax: { reload: recarregar } };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Fotos da ordem de serviço (gravadas pelo aplicativo em cad_orca.CAMINHO_FOTOS). */
async function carregarFotos() {
    if (dados.tipo !== "3") return;
    const pedido = await api_get(`/pedido/${dados.codigo}`).catch(() => null);
    let fotos = [];
    try { fotos = JSON.parse((pedido && pedido.caminho_fotos) || "[]"); } catch (e) { fotos = []; }
    if (!Array.isArray(fotos) || !fotos.length) return;
    $("#div_fotos").show();
    const $grade = $("#caminho_fotos").html('<p class="text-muted mb-0">Carregando fotos…</p>');
    const resposta = await fetch(`${api_url}/searchFotos?files=${encodeURIComponent(JSON.stringify(fotos.map((f) => f.name)))}`, { headers }).then((r) => r.json()).catch(() => null);
    if (!Array.isArray(resposta)) return $grade.html('<p class="text-danger mb-0">Não foi possível carregar as fotos.</p>');
    $grade.html(resposta.map((f) => (f.status === "success"
        ? `<div class="grid-item"><img src="${escapar(f.image)}" alt="${escapar(f.file_name)}" class="img-thumbnail foto-os" style="cursor: pointer" data-src="${escapar(f.image)}"></div>`
        : `<p class="text-danger">Não foi possível carregar ${escapar(f.file_name)}.</p>`)).join(""));
}

/**
 * Campos opcionais do formulário (centro de custo, tipo de pedido, produtos, serviços...) seguem os parâmetros da
 * empresa, como na edição; na visualização aparecem também os que têm conteúdo, para nada gravado ficar escondido.
 */
async function exibirCampos() {
    const empresa = await api_get(`/empresa/${$("#filial_id").val()}`, { situacao: "A" }).catch(() => null);
    (empresa && Array.isArray(empresa.parametro_campos) ? empresa.parametro_campos : [])
        .forEach((p) => { if (p.ativo === "S") $(`#campo_${p.campo}`).show(); });
    $(".parametro_campo").each(function () {
        const $campo = $(this);
        const temConteudo = $campo.find(".produto_tr, .servico_tr").length
            || $campo.find("input[type=hidden][id$=_id]").toArray().some((i) => i.value && i.value !== "0")
            || $campo.find("input[type=text]").toArray().some((i) => i.value.trim());
        if (temConteudo) $campo.show();
    });
}

/** Quantidades do resumo (na edição são calculadas pelo formulário). */
function preencherResumo() {
    const soma = (seletor) => $(seletor).toArray().reduce((t, el) => t + (parseFloat($(el).text().replace(/\./g, "").replace(",", ".")) || 0), 0);
    const casas = Number($("#decimal_prod_qtde_vendas").val()) || 2;
    $("#qtde_produtos").val(soma("#datatable-produtos .produtos_qtd").toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));
    $("#qtde_servicos").val(soma(".servico_tr .servicos_qtd").toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));
}

$(async function () {
    const listaStatus = statusDaFase(dados.tela);
    exibirCampos();
    preencherResumo();

    // Sem a permissão o item mostra o aviso (admin_template trata data-sem-permissao)
    $(document).on("click", ".pedido-acoes [data-acao]", async function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const acao = $(this).data("acao");
        if (acao === "status") alterarStatus(dados.codigo, await listaStatus, recarregar);
        else if (acao === "faturar") abrirFaturamento(dados.codigo, recarregar);
        // Finalizar e faturar: finalizado, a página recarrega já como pedido e abre a janela de faturar (abaixo)
        else if (acao === "finalizar_faturar") executarAcao(acao, dados.codigo, dados.tela, () => { sessionStorage.setItem(CHAVE_FATURAR, String(dados.codigo)); recarregar(); }, null, dados.filial || 0);
        else executarAcao(acao, dados.codigo, dados.tela, recarregar, null, dados.filial || 0);
    });
    // Sem a permissão (017.09 / 019.08) o item continua visível e o clique mostra o aviso (data-sem-permissao)
    $("#btnImprimir").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) imprimirVenda(dados.codigo); });
    // Rota nova (a mesma do "Mais ações" da listagem e do aplicativo), com o PDF anexo quando a empresa pede
    // (RELATORIO_ORCAMENTO_ANEXO_EMAIL); confere a visibilidade e a permissão de imprimir (017.09 / 019.08)
    $("#btnEnviarEmail").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) enviarPorEmail(dados.codigo); });
    $("#btnAnexos").on("click", (e) => { e.preventDefault(); abrirAnexos(dados.codigo); });
    $("[data-exportar-itens]").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) exportarItensRegistro(dados.codigo, dados.tela, $(e.currentTarget).data("exportar-itens")); });
    $("#btnAtualizarValores").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirAtualizacaoValores([dados.codigo], recarregar); });
    // Etiquetas do pedido e das caixas da separação (helpers/etiquetas.js; a API confere 322.01 ou 017.27)
    $("#btnEtiquetas").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirGeracaoEtiquetas({ origem: "PEDIDO", ids: [dados.codigo] }); });
    $("#btnEtiquetaOs").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirGeracaoEtiquetas({ origem: "ORDEM_SERVICO", ids: [dados.codigo] }); });
    $("#btnEtiquetasCaixas").on("click", (e) => { e.preventDefault(); if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirGeracaoEtiquetas({ origem: "CAIXA", ids: [dados.codigo], titulo: "Etiquetas das caixas da separação" }); });

    $(document).on("click", ".foto-os", function () {
        $("#lightbox-img").attr("src", $(this).data("src"));
        $("#lightbox").css("display", "flex").hide().fadeIn();
    });
    $("#lightbox").on("click", function () { $(this).fadeOut(); });

    iniciarHistorico({ tabela: "cad_orca", registroId: dados.codigo });
    carregarFotos();

    // Depois do "Finalizar e faturar" (aqui) ou do "Salvar, finalizar e faturar" (formulário): abre a janela de faturar
    if (sessionStorage.getItem(CHAVE_FATURAR) === String(dados.codigo)) {
        sessionStorage.removeItem(CHAVE_FATURAR);
        abrirFaturamento(dados.codigo, recarregar);
    }
});
