import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela } from "../../helpers/acoes_registro.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../helpers/buscas/financeiro.js";

/*
 * Ações do título descontado no contas a receber (CancelarDescDuplicata.pas e ppEstornarClick do desktop):
 *   cancelarDesconto(t)        o banco devolveu o título: débito do valor na conta e dos juros cobrados, e o título volta
 *                              a não descontado (API POST /desconto_duplicata/titulo/:id/cancelar);
 *   estornarCancelamento(t)    desfaz o cancelamento: o título volta descontado e o valor volta para a conta.
 * Permissão 102.10 (Recebimentos > Cancelar desconto); a API confere de novo e responde 409 quando não se aplica.
 */

const titulo = (t) => `Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}`;

function campoBusca(id, rotulo, valor, texto, obrigatorio) {
    return `
        <div class="form-group col-md-6">
            <label class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
            <div class="input-group">
                <input type="text" class="form-control" id="cd_${id}_texto" readonly value="${escapar(texto || "")}">
                <input type="hidden" id="cd_${id}" value="${escapar(valor || "")}">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}" title="Escolher"><i class="fas fa-search"></i></button></div>
            </div>
        </div>`;
}

export async function cancelarDesconto(t, aoAlterar = () => {}) {
    const prev = await api_requisicao("GET", `/desconto_duplicata/titulo/${encodeURIComponent(t.codigo)}/cancelamento`);
    if (!prev.ok) return avisarErroApi(prev, "Cancelar desconto");
    const { titulo: tit, desconto: d, historico } = prev.dados;
    const $m = janela("Cancelamento do desconto da duplicata", titulo(t), "modal-lg");
    $m.find(".modal-body").html(`
        <div class="border rounded p-2 mb-3 bg-light">
            <div><b>${d ? `Desconto ${escapar(d.desconto)}` : "Desconto não encontrado"}</b>${d ? ` · desconto em ${dataBr(d.data_desconto)} · efetivado em ${dataBr(d.data_efetivacao)}` : ""}</div>
            <div class="grid-subtitulo">Valor da duplicata: <b>${moeda(tit.valor)}</b>. O valor é debitado da conta e os juros cobrados pelo banco viram um pagamento já pago.</div>
        </div>
        <div class="form-row">
            <div class="form-group col-md-6">
                <label for="cd_conta" class="obrigatorio">Conta (código)</label>
                <input type="number" id="cd_conta" class="form-control" value="${escapar(d ? d.conta : "")}" min="1">
                <small class="ajuda">${d ? escapar(`${d.conta_nome} (${d.agencia}/${d.numero})`) : ""}</small>
            </div>
            <div class="form-group col-md-6">
                <label for="cd_juros">Valor dos juros</label>
                <input type="text" id="cd_juros" class="form-control text-right" inputmode="decimal" placeholder="0,00">
            </div>
            ${campoBusca("plano", "Plano financeiro do valor da duplicata", d ? d.plano_dinheiro : "", d && d.plano_dinheiro ? String(d.plano_dinheiro) : "", true)}
            ${campoBusca("plano_juros", "Plano financeiro dos juros", d ? d.plano_juros : "", d && d.plano_juros ? String(d.plano_juros) : "", false)}
            ${campoBusca("centro", "Centro de custo", d ? d.centro || "" : "", d && d.centro ? String(d.centro) : "", false)}
            <div class="form-group col-12">
                <label for="cd_historico" class="obrigatorio">Histórico</label>
                <textarea id="cd_historico" class="form-control" rows="2" maxlength="250">${escapar(historico)}</textarea>
            </div>
        </div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-danger" id="cd_confirmar"><i class="fas fa-ban mr-1"></i>Cancelar o desconto</button>`);
    const definir = (id, v, txt) => { $m.find(`#cd_${id}`).val(v || ""); $m.find(`#cd_${id}_texto`).val(txt || ""); };
    const BUSCAS = {
        plano: () => ({ ...configBuscaPlanoFinanceiro({ titulo: "Plano do valor da duplicata" }), aoSelecionar: (x) => definir("plano", x.codigo, textoPlanoFinanceiro(x)) }),
        plano_juros: () => ({ ...configBuscaPlanoFinanceiro({ titulo: "Plano dos juros" }), aoSelecionar: (x) => definir("plano_juros", x.codigo, textoPlanoFinanceiro(x)) }),
        centro: () => ({ ...configBuscaCentroCusto(), aoSelecionar: (x) => definir("centro", x.codigo, textoCentroCusto(x)), aoLimpar: () => definir("centro", "", ""), temValor: () => !!$m.find("#cd_centro").val() }),
    };
    $m.on("click", "[data-buscar]", function () { abrirBusca(BUSCAS[$(this).data("buscar")]()); });
    const valor = (s) => { const l = String(s || "").replace(/[^\d,.]/g, ""); return l ? parseFloat(l.includes(",") ? l.replace(/\./g, "").replace(",", ".") : l) || 0 : 0; };
    $m.find("#cd_confirmar").on("click", async () => {
        const corpo = {
            conta: Number($m.find("#cd_conta").val()) || 0, juros: valor($m.find("#cd_juros").val()), plano: Number($m.find("#cd_plano").val()) || 0,
            plano_juros: Number($m.find("#cd_plano_juros").val()) || 0, centro: Number($m.find("#cd_centro").val()) || 0, historico: $m.find("#cd_historico").val().trim(),
        };
        const ok = await Swal.fire({ icon: "question", title: "Cancelar o desconto", text: `Confirma o cancelamento do desconto do título ${t.documento || t.codigo}?`, showCancelButton: true, confirmButtonText: "Cancelar o desconto", cancelButtonText: "Voltar", confirmButtonColor: "#dc3545" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `/desconto_duplicata/titulo/${encodeURIComponent(t.codigo)}/cancelar`, corpo);
        if (!r.ok) return avisarErroApi(r, "Cancelar desconto");
        $m.modal("hide");
        toastr["success"](r.dados.message);
        aoAlterar();
    });
}

export async function estornarCancelamento(t, aoAlterar = () => {}) {
    const ok = await Swal.fire({
        icon: "question", title: "Estornar o cancelamento do desconto", showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        html: `O título ${escapar(t.documento || t.codigo)} volta a ficar descontado, o valor volta a entrar na conta do desconto e o pagamento dos juros do cancelamento é excluído.`,
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", `/desconto_duplicata/titulo/${encodeURIComponent(t.codigo)}/estornar_cancelamento`, {});
    if (!r.ok) return avisarErroApi(r, "Estornar cancelamento do desconto");
    toastr["success"](r.dados.message);
    aoAlterar();
}
