import { api_get } from "../../../helpers/api/get.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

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
        return Swal.fire({ icon: "error", title: "Impressão indisponível", text: "O Maestria ERP não respondeu ao buscar os modelos de impressão. Tente de novo em instantes; se continuar, avise o suporte." });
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
    // A impressão abre em outra aba (POST para Sales::print, que monta o HTML pelo Maestria ERP)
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
 * A permissão é a de imprimir (017.09 em aberto, 019.08 pedido), conferida no Maestria ERP e na API.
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

/*
 * "Por ambiente / contato (PDF)" do Mais ações: o "Visualizar (Ambiente/Contato)" do desktop (RelOrcAmbiente.pas).
 * Pergunta como agrupar (ambiente, produto ou contato), a ordem (nome, código ou a ordem dos ambientes escolhida aqui)
 * e o que mostrar (valores, marca e identificação); o PDF sai em general/order_batch_print/ambiente/:codigo.
 */
const ESCOLHAS_AMBIENTE = "saxweb_relatorio_ambiente";

export async function relatorioAmbiente(codigo) {
    Swal.fire({ title: "Carregando os itens…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("GET", `/pedidos_venda/${encodeURIComponent(codigo)}/relatorio_ambiente`);
    if (!r.ok) {
        Swal.close();
        return avisarErroApi(r, "Relatório por ambiente / contato");
    }
    const ambientes = (r.dados && r.dados.ambientes) || [];
    const reais = ambientes.filter((a) => a.codigo > 0);
    let salvo = {};
    try { salvo = JSON.parse(localStorage.getItem(ESCOLHAS_AMBIENTE) || "{}") || {}; } catch (e) { salvo = {}; }
    const marcado = (v, padrao) => ((v === undefined ? padrao : v) ? "checked" : "");
    const opcao = (valor, texto, atual) => `<option value="${valor}" ${valor === atual ? "selected" : ""}>${texto}</option>`;
    const agrupar = ["ambiente", "produto", "contato"].includes(salvo.agrupar) ? salvo.agrupar : "ambiente";
    const ordem = ["nome", "codigo", "personalizado"].includes(salvo.ordem) ? salvo.ordem : "nome";
    const itemLista = (a) => `<li class="list-group-item d-flex align-items-center py-1 px-2" data-codigo="${a.codigo}">
            <span class="flex-grow-1 text-left">${escapar(a.descricao)}</span>
            <button type="button" class="btn btn-sm btn-link px-1" data-mover="-1" aria-label="Subir ${escapar(a.descricao)}"><i class="fas fa-arrow-up"></i></button>
            <button type="button" class="btn btn-sm btn-link px-1" data-mover="1" aria-label="Descer ${escapar(a.descricao)}"><i class="fas fa-arrow-down"></i></button>
        </li>`;

    const escolha = await Swal.fire({
        title: "Relatório por ambiente / contato",
        width: 560,
        showCancelButton: true,
        confirmButtonText: "Gerar PDF",
        cancelButtonText: "Cancelar",
        focusConfirm: false,
        html: `<div class="text-left" id="ra_form">
            <div class="form-group mb-2"><label for="ra_agrupar" class="mb-1">Agrupar por</label>
                <select id="ra_agrupar" class="form-control" data-segmentos>${opcao("ambiente", "Ambiente", agrupar)}${opcao("produto", "Produto", agrupar)}${opcao("contato", "Contato", agrupar)}</select></div>
            <div class="form-group mb-2" id="ra_ordem_grupo"><label for="ra_ordem" class="mb-1">Ordem</label>
                <select id="ra_ordem" class="form-control" data-segmentos>${opcao("nome", "Nome", ordem)}${opcao("codigo", "Código", ordem)}${opcao("personalizado", "Personalizada", ordem)}</select></div>
            <div class="form-group mb-2" id="ra_lista_grupo"><div class="ajuda mb-1">Ordem dos ambientes no relatório (use as setas):</div>
                <ul class="list-group" id="ra_lista">${ambientes.map(itemLista).join("")}</ul></div>
            <div class="form-group mb-0"><div class="mb-1">Mostrar</div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="ra_valores" ${marcado(salvo.valores, true)}><label class="custom-control-label" for="ra_valores">Valor unitário e total</label></div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="ra_marca" ${marcado(salvo.marca, false)}><label class="custom-control-label" for="ra_marca">Marca</label></div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="ra_referencia" ${marcado(salvo.referencia, false)}><label class="custom-control-label" for="ra_referencia">Identificação (referência)</label></div>
            </div>
        </div>`,
        didOpen: (popup) => {
            if (window.iniciarSegmentos) window.iniciarSegmentos(popup);
            const $p = $(popup);
            // Por produto ou contato não há ordem personalizada (como no desktop, volta para o código)
            const ajustar = () => {
                const ag = $p.find("#ra_agrupar").val();
                const $ordem = $p.find("#ra_ordem");
                $ordem.find('option[value="personalizado"]').prop("disabled", ag !== "ambiente");
                if (ag !== "ambiente" && $ordem.val() === "personalizado") $ordem.val("codigo").trigger("change");
                $p.find("#ra_ordem_grupo").toggle(ag !== "produto");
                $p.find("#ra_lista_grupo").toggle(ag === "ambiente" && $ordem.val() === "personalizado");
                if (window.iniciarSegmentos) window.iniciarSegmentos(popup);
            };
            $p.on("change", "#ra_agrupar, #ra_ordem", ajustar);
            $p.on("click", "[data-mover]", function () {
                const $li = $(this).closest("li");
                if (Number($(this).data("mover")) < 0) $li.prev().before($li); else $li.next().after($li);
                $(this).trigger("focus");
            });
            ajustar();
        },
        preConfirm: () => {
            const $p = $(Swal.getPopup());
            const dados = {
                agrupar: $p.find("#ra_agrupar").val(),
                ordem: $p.find("#ra_ordem").val(),
                valores: $p.find("#ra_valores").is(":checked"),
                marca: $p.find("#ra_marca").is(":checked"),
                referencia: $p.find("#ra_referencia").is(":checked"),
                ambientes: $p.find("#ra_lista li").map((i, li) => $(li).data("codigo")).get(),
            };
            if (dados.agrupar === "ambiente" && dados.ordem === "personalizado" && !reais.length) {
                Swal.showValidationMessage("Não existem ambientes neste registro.");
                return false;
            }
            return dados;
        },
    });
    if (!escolha.isConfirmed) return;
    const d = escolha.value;
    try { localStorage.setItem(ESCOLHAS_AMBIENTE, JSON.stringify({ agrupar: d.agrupar, ordem: d.ordem, valores: d.valores, marca: d.marca, referencia: d.referencia })); } catch (e) { /* sem armazenamento */ }
    const params = new URLSearchParams({ agrupar: d.agrupar, ordem: d.agrupar === "produto" ? "codigo" : d.ordem, valores: d.valores ? "S" : "N", marca: d.marca ? "S" : "N", referencia: d.referencia ? "S" : "N" });
    if (d.ordem === "personalizado") params.set("ambientes", d.ambientes.join(","));
    const url = `${base()}/general/order_batch_print/ambiente/${encodeURIComponent(codigo)}?${params}`;
    const aba = window.open(url, "_blank");
    if (!aba) location.href = url;
}
