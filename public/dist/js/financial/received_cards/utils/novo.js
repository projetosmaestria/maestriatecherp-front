import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela, moeda, escapar } from "../../../helpers/acoes_registro.js";
import { campoBusca, ligarBuscas, valorCampo } from "../../issued_checks/utils/campos.js";
import { avisarProblemas, opcoesCartoes } from "./acoes.js";

/*
 * Novo lançamento de cartão feito à mão (CADCARTAO.pas do desktop): conta e cartão, cliente, valor da venda, parcelas,
 * data de crédito da 1ª parcela, NSU, autorização e histórico. A API divide em parcelas pelo intervalo do cartão e
 * aplica a taxa do cartão; aqui só a prévia da taxa.
 */

const decimal = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", "."));

export function abrirNovo({ opcoes, aoConcluir }) {
    if (!opcoes.contas.length) {
        Swal.fire({ icon: "info", title: "Nenhum cartão disponível", text: "Não há cartão ativo nas contas liberadas para você (Cadastros > Contas movimento > Cartões).", confirmButtonColor: "#3d5170" });
        return;
    }
    const $m = janela("Novo lançamento de cartão", "Venda recebida em cartão sem título a receber", "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label class="obrigatorio" for="nv_cartao">Conta e cartão</label>
            <select id="nv_cartao" class="form-control"><option value="">Escolha</option>${opcoesCartoes(opcoes.contas)}</select>
        </div>
        ${campoBusca("nv_cliente", "Cliente", { tipo: "cliente", obrigatorio: true })}
        <div class="form-row">
            <div class="form-group col-sm-4">
                <label class="obrigatorio" for="nv_valor">Valor da venda (R$)</label>
                <input type="text" id="nv_valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
            </div>
            <div class="form-group col-sm-3">
                <label class="obrigatorio" for="nv_parcelas">Parcelas</label>
                <input type="number" id="nv_parcelas" class="form-control text-right" min="1" max="${opcoes.limites.parcelas}" value="1">
            </div>
            <div class="form-group col-sm-5">
                <label class="obrigatorio" for="nv_vencimento">Crédito da 1ª parcela</label>
                <input type="date" id="nv_vencimento" class="form-control" value="${opcoes.hoje}">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group col-sm-6">
                <label for="nv_nsu">NSU</label>
                <input type="text" id="nv_nsu" class="form-control" maxlength="${opcoes.limites.identificacao}" autocomplete="off">
            </div>
            <div class="form-group col-sm-6">
                <label for="nv_autorizacao">Código de autorização</label>
                <input type="text" id="nv_autorizacao" class="form-control" maxlength="${opcoes.limites.identificacao}" autocomplete="off">
            </div>
        </div>
        <div class="form-group">
            <label for="nv_historico">Histórico</label>
            <input type="text" id="nv_historico" class="form-control" maxlength="${opcoes.limites.historico}" placeholder="Opcional (vai junto do texto padrão do desktop)">
        </div>
        <div class="alert alert-light border small mb-0" id="nv_previa">Escolha o cartão e informe o valor para ver a taxa.</div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ac_confirmar"><i class="fas fa-save mr-1"></i> Gravar</button>`);
    ligarBuscas($m);

    const previa = () => {
        const $op = $m.find("#nv_cartao option:selected");
        const valor = decimal($m.find("#nv_valor").val());
        const parcelas = Number($m.find("#nv_parcelas").val()) || 1;
        if (!$op.val() || !(valor > 0)) return $m.find("#nv_previa").text("Escolha o cartão e informe o valor para ver a taxa.");
        const taxa = Number($op.data("taxa")) || 0;
        const valorTaxa = Math.round(valor * taxa) / 100;
        return $m.find("#nv_previa").html(`Taxa do cartão ${taxa.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% = ${moeda(valorTaxa)} · líquido <b>${moeda(valor - valorTaxa)}</b>`
            + `${parcelas > 1 ? ` em ${parcelas} parcelas de cerca de ${moeda(valor / parcelas)} (bruto)` : ""}.`);
    };
    $m.on("change", "#nv_cartao", function () {
        const padrao = Number($(this).find("option:selected").data("parcelas")) || 1;
        $m.find("#nv_parcelas").val($(this).find("option:selected").data("tipo") === "D" ? 1 : padrao);
        previa();
    });
    $m.on("input change", "#nv_valor, #nv_parcelas", previa);
    $m.on("change input", "select, input:not([readonly])", function () { $(this).removeClass("is-invalid"); });

    $m.on("click", "#ac_confirmar", async () => {
        const dados = {
            cartao: Number($m.find("#nv_cartao").val()) || 0,
            cliente: valorCampo($m, "nv_cliente"),
            valor: decimal($m.find("#nv_valor").val()),
            parcelas: Number($m.find("#nv_parcelas").val()) || 0,
            vencimento: $m.find("#nv_vencimento").val(),
            nsu: $m.find("#nv_nsu").val().trim(),
            autorizacao: $m.find("#nv_autorizacao").val().trim(),
            historico: $m.find("#nv_historico").val().trim(),
        };
        const faltam = [];
        const marcar = (seletor, vazio, rotulo) => { $m.find(seletor).toggleClass("is-invalid", vazio); if (vazio) faltam.push(rotulo); };
        marcar("#nv_cartao", !dados.cartao, "conta e cartão");
        marcar("#nv_cliente_texto", !dados.cliente, "cliente");
        marcar("#nv_valor", !(dados.valor > 0), "valor");
        marcar("#nv_parcelas", !(dados.parcelas >= 1 && dados.parcelas <= opcoes.limites.parcelas), "parcelas");
        marcar("#nv_vencimento", !dados.vencimento, "data de crédito");
        if (faltam.length) { toastr["warning"](`Preencha: ${faltam.join(", ")}.`); return; }

        const $b = $m.find("#ac_confirmar");
        $b.prop("disabled", true);
        const r = await api_requisicao("POST", "/cartoes_recebidos/", dados);
        $b.prop("disabled", false);
        if (!r.ok) { avisarProblemas(r, "Não foi possível gravar"); return; }
        $m.modal("hide");
        toastr["success"](escapar(r.dados.message), "Sucesso");
        aoConcluir(r.dados);
    });
}
