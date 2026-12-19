import { api_get } from "../../../helpers/api/get.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Impressão de pedido, orçamento ou ordem de serviço pelo modelo do desktop (configurações do tipo PV, em
 * GET /pedido/imprimir/configuracao), com opção de enviar também por WhatsApp. Usada na visualização
 * (botão "Imprimir / enviar por WhatsApp") e no menu "Mais ações" da listagem de vendas.
 */
export async function imprimirVenda(codigo) {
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
        title: `Imprimir ${escapar(codigo)}`,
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
    const $form = $("<form>", { method: "post", action: `${base()}/sales/print`, target: "_blank" }).appendTo("body");
    $form.append($("<input>", { type: "hidden", name: "sale_id", value: codigo }));
    $form.append($("<input>", { type: "hidden", name: "imprimir_config", value: escolha.value.modelo }));
    $form.append($("<input>", { type: "hidden", name: "whatsapp_option", value: String(escolha.value.whatsapp) }));
    $form.trigger("submit").remove();
}

/*
 * Relatórios fixos do menu de contexto do SAX desktop (ORCAMENTOS.pas), impressos para um registro só com os relatórios
 * da Impressão de pedidos em lote (POST general/order_batch_print/imprimir com avulso=S, sem marcar como impresso):
 *   completo      "Relatório Padrão" (sem modelo de documento padrão) e "Relatório sem valores" (valores=N)
 *   simplificado  "Imprimir 80 colunas" (bobina de 80 mm)
 * A permissão é a de imprimir (017.09 em aberto, 019.08 pedido), conferida no SAX Web e na API.
 */
export function imprimirRelatorio(codigo, { modelo = "completo", valores = true } = {}) {
    const $form = $("<form>", { method: "post", action: `${base()}/general/order_batch_print/imprimir`, target: "_blank" }).appendTo("body");
    const campos = { pedidos: codigo, modelo, valores: valores ? "S" : "N", totais: "S", marcar: "N", avulso: "S" };
    Object.entries(campos).forEach(([nome, valor]) => $form.append($("<input>", { type: "hidden", name: nome, value: String(valor) })));
    $form.trigger("submit").remove();
}

/**
 * "Relatório Padrão" do desktop: com um modelo de documento padrão liberado ao usuário para o tipo do registro
 * (Parâmetros > Modelos de documentos), abre o PDF desse modelo direto; sem ele, o relatório completo do registro.
 */
export async function relatorioPadrao(codigo) {
    let padrao = null;
    try {
        const r = await api_get("/documento_modelo/disponiveis", { registro: codigo });
        padrao = ((r && r.data) || []).find((m) => m.padrao) || null;
    } catch (e) {
        padrao = null;
    }
    if (padrao) {
        const url = `${base()}/param/document_models/imprimir?registro=${encodeURIComponent(codigo)}&modelo=${encodeURIComponent(padrao.codigo)}`;
        const aba = window.open(url, "_blank");
        if (!aba) location.href = url;
        return;
    }
    imprimirRelatorio(codigo, { modelo: "completo" });
}
