import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { executarAcao, alterarStatus, statusDaFase } from "./utils/acoes_vendas.js";
import "./utils/separacao.js";

/*
 * Visualização de pedido, orçamento ou ordem de serviço (Sales::details_view): o formulário sales/budget com os
 * campos bloqueados. Aqui ficam as ações da barra (API /pedidos_venda), impressão/WhatsApp, e-mail, o histórico de
 * alterações e as fotos da OS. As ações recarregam a página para mostrar a nova situação.
 */

const dados = JSON.parse(document.getElementById("dados_visualizacao").textContent);
const recarregar = () => location.reload();
// A separação de produtos recarrega a grid global "table" ao salvar
window.table = { ajax: { reload: recarregar } };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Impressão pelo modelo do desktop (configurações do tipo PV), com opção de enviar por WhatsApp. */
async function imprimir() {
    // Os modelos vêm do SAX desktop pela API; sem resposta em 20 s, avisa em vez de deixar o usuário esperando
    Swal.fire({ title: "Carregando os modelos de impressão…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const limite = new Promise((resolver) => setTimeout(() => resolver("tempo"), 20000));
    const resposta = await Promise.race([api_get("/pedido/imprimir/configuracao").catch(() => null), limite]);
    if (resposta === "tempo" || resposta === null) {
        return Swal.fire({ icon: "error", title: "Impressão indisponível", text: "O SAX não respondeu ao buscar os modelos de impressão. Tente de novo em instantes; se continuar, avise o suporte." });
    }
    const configuracoes = (Array.isArray(resposta.configuracoes) ? resposta.configuracoes : []).filter((c) => c.tipo_documento === "PV");
    if (!configuracoes.length) {
        return Swal.fire({ icon: "warning", title: "Nenhum modelo de impressão", text: "Cadastre um modelo de impressão de pedido (PV) no SAX desktop." });
    }
    const opcoes = configuracoes.map((c) => `<option value="${escapar(c.id)}" ${c.padrao === "X" ? "selected" : ""}>${escapar(c.descricao)}</option>`).join("");
    const escolha = await Swal.fire({
        title: "Imprimir",
        html: `
            <div class="text-left">
                <label for="imprimir_modelo" class="small font-weight-bold">Modelo</label>
                <select id="imprimir_modelo" class="form-control mb-3">${opcoes}</select>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input" id="imprimir_whatsapp">
                    <label class="custom-control-label" for="imprimir_whatsapp">Enviar também por WhatsApp <i class="fab fa-whatsapp text-success"></i></label>
                </div>
            </div>`,
        showCancelButton: true,
        confirmButtonText: "Imprimir",
        cancelButtonText: "Voltar",
        preConfirm: () => ({ modelo: $("#imprimir_modelo").val(), whatsapp: $("#imprimir_whatsapp").is(":checked") }),
    });
    if (!escolha.isConfirmed) return;
    // A impressão abre em outra aba (POST para Sales::print, que monta o HTML pelo SAX)
    const $form = $("<form>", { method: "post", action: `${window.base_url || ""}/sales/print`, target: "_blank" }).appendTo("body");
    $form.append($("<input>", { type: "hidden", name: "sale_id", value: dados.codigo }));
    $form.append($("<input>", { type: "hidden", name: "imprimir_config", value: escolha.value.modelo }));
    $form.append($("<input>", { type: "hidden", name: "whatsapp_option", value: String(escolha.value.whatsapp) }));
    $form.trigger("submit").remove();
}

async function enviarEmail() {
    const escolha = await Swal.fire({
        title: "Enviar por e-mail",
        input: "email",
        inputLabel: "E-mail do cliente",
        inputValue: dados.cliente_email || "",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o e-mail." : undefined),
        validationMessage: "Informe um e-mail válido.",
        showCancelButton: true,
        confirmButtonText: "Enviar",
        confirmButtonColor: "#28a745",
        cancelButtonText: "Voltar",
    });
    if (!escolha.isConfirmed) return;
    const resultado = await api_requisicao("POST", "/pedido/enviar_email", { codigo: dados.codigo, email: escolha.value.trim() });
    if (!resultado.ok || (resultado.dados && resultado.dados.status === false)) {
        return avisarErroApi(resultado.ok ? { ...resultado, ok: false, mensagem: resultado.dados.mensagem } : resultado, "Não foi possível enviar o e-mail");
    }
    toastr["success"]("E-mail enviado.", "Sucesso");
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
        else executarAcao(acao, dados.codigo, dados.tela, recarregar);
    });
    $("#btnImprimir").on("click", (e) => { e.preventDefault(); imprimir(); });
    $("#btnEnviarEmail").on("click", (e) => { e.preventDefault(); enviarEmail(); });

    $(document).on("click", ".foto-os", function () {
        $("#lightbox-img").attr("src", $(this).data("src"));
        $("#lightbox").css("display", "flex").hide().fadeIn();
    });
    $("#lightbox").on("click", function () { $(this).fadeOut(); });

    iniciarHistorico({ tabela: "cad_orca", registroId: dados.codigo });
    carregarFotos();
});
