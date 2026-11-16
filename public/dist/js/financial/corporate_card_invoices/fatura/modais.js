import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela, moeda } from "../../../helpers/acoes_registro.js";
import { escapar, competenciaBr, dataBr } from "../utils/listagem.js";
import { avisarErro, numeroDigitado, valorTexto, hoje, carregarOpcoes, opcoesHtml } from "./comum.js";

/*
 * Modais da fatura: lançar encargo (juros do rotativo, IOF, multa), tarifa/anuidade ou estorno/crédito na fatura aberta
 * (POST /itens) e pagar a fatura fechada, total ou em parte (POST /pagar). Erro da API mantém o modal aberto com os dados.
 */

function rodape($m, rotulo, aoConfirmar) {
    const $botao = $(`<button type="button" class="btn btn-primary"><i class="fas fa-check mr-1"></i>${rotulo}</button>`);
    $m.find(".modal-footer").append($botao);
    $botao.on("click", async () => {
        $botao.prop("disabled", true);
        try { await aoConfirmar(); } finally { $botao.prop("disabled", false); }
    });
}

function validar($m, erros) {
    if (!erros.length) return true;
    Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${erros.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $m.find(erros[0][0]).trigger("focus"));
    return false;
}

/** Encargo, tarifa ou estorno na fatura aberta. Devolve uma promessa resolvida quando gravar. */
export async function lancarAvulso(f, aoGravar) {
    const $m = janela("Lançar na fatura", `Fatura ${competenciaBr(f.competencia)} · ${escapar((f.cartao_dados || {}).descricao || "")}`, "modal-md");
    const { planos } = await carregarOpcoes();
    $m.find(".modal-body").html(`
        <p class="ajuda">Digite como está na fatura do banco. Encargos e tarifas viram títulos do emissor no contas a pagar (com o plano configurado no cartão);
            estorno ou crédito abate do total da fatura, sem título.</p>
        <div class="form-group">
            <label for="av_tipo" class="obrigatorio">Tipo</label>
            <select id="av_tipo" class="form-control">
                <option value="encargo">Encargo (juros, IOF, multa)</option>
                <option value="tarifa">Tarifa ou anuidade</option>
                <option value="estorno">Estorno ou crédito</option>
            </select>
        </div>
        <div class="form-group" id="av_bloco_encargo">
            <label for="av_encargo" class="obrigatorio">Encargo</label>
            <select id="av_encargo" class="form-control">
                <option value="juros">Juros do rotativo</option>
                <option value="iof">IOF</option>
                <option value="multa">Multa</option>
            </select>
        </div>
        <div class="row">
            <div class="col-6"><div class="form-group">
                <label for="av_valor" class="obrigatorio">Valor (R$)</label>
                <input type="text" id="av_valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
            </div></div>
            <div class="col-6"><div class="form-group">
                <label for="av_data" class="obrigatorio">Data</label>
                <input type="date" id="av_data" class="form-control" value="${hoje()}">
            </div></div>
        </div>
        <div class="form-group">
            <label for="av_descricao">Descrição</label>
            <input type="text" id="av_descricao" class="form-control" maxlength="120" placeholder="Como aparece na fatura do banco">
        </div>
        <div class="form-group mb-0">
            <label for="av_plano">Plano financeiro</label>
            <select id="av_plano" class="form-control">${opcoesHtml(planos, "", "O do cartão para este tipo")}</select>
            <div class="ajuda">Deixe em branco para usar o plano configurado no cartão (juros, IOF, multa ou tarifas).</div>
        </div>`);
    $m.find("#av_tipo").on("change", function () { $m.find("#av_bloco_encargo").toggleClass("d-none", $(this).val() !== "encargo"); });
    $m.find("#av_valor").on("change", function () { const v = numeroDigitado($(this).val()); $(this).val(v ? valorTexto(Math.abs(v)) : ""); });
    $m.on("shown.bs.modal", () => $m.find("#av_valor").trigger("focus"));
    return new Promise((resolver) => {
        rodape($m, "Lançar", async () => {
            const corpo = {
                tipo: $m.find("#av_tipo").val(), encargo: $m.find("#av_encargo").val(), valor: Math.abs(numeroDigitado($m.find("#av_valor").val())),
                data: $m.find("#av_data").val(), descricao: $m.find("#av_descricao").val().trim(), plano: $m.find("#av_plano").val() || undefined,
            };
            const erros = [];
            if (!(corpo.valor > 0)) erros.push(["#av_valor", "Informe o valor (maior que zero)."]);
            if (!corpo.data) erros.push(["#av_data", "Informe a data."]);
            if (!validar($m, erros)) return;
            if (corpo.tipo !== "encargo") delete corpo.encargo;
            const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${f.id}/itens`, corpo);
            if (!r.ok) return avisarErro(r, "Não foi possível lançar na fatura");
            toastr["success"]("Lançamento incluído na fatura.", "Sucesso");
            $m.modal("hide");
            if (aoGravar) aoGravar();
            resolver(r.dados);
        });
    });
}

/** Pagamento da fatura fechada: total ou em parte (o saldo vai para a fatura seguinte), antecipado antes do vencimento. */
export async function pagar(f, aoGravar) {
    const cartao = f.cartao_dados || {};
    const $m = janela("Pagar fatura", `Fatura ${competenciaBr(f.competencia)} · ${escapar(cartao.descricao || "")} · vence ${dataBr(f.vencimento)}`, "modal-md");
    const { contas } = await carregarOpcoes();
    const total = Number(f.total) || 0;
    $m.find(".modal-body").html(`
        <div class="d-flex justify-content-between border rounded p-2 mb-3"><span>Total da fatura</span><b>${moeda(total)}</b></div>
        <div class="form-group">
            <label for="pg_conta" class="obrigatorio">Conta movimento</label>
            <select id="pg_conta" class="form-control">${opcoesHtml(contas, cartao.conta, "Escolha a conta bancária")}</select>
            <div class="ajuda">O débito do pagamento é lançado nesta conta (padrão: a configurada no cartão).</div>
        </div>
        <div class="row">
            <div class="col-6"><div class="form-group">
                <label for="pg_data" class="obrigatorio">Data do pagamento</label>
                <input type="date" id="pg_data" class="form-control" value="${hoje()}">
            </div></div>
            <div class="col-6"><div class="form-group">
                <label for="pg_valor" class="obrigatorio">Valor pago (R$)</label>
                <input type="text" id="pg_valor" class="form-control text-right" inputmode="decimal" value="${valorTexto(total)}" autocomplete="off">
            </div></div>
        </div>
        <div class="form-group">
            <label for="pg_historico">Histórico</label>
            <input type="text" id="pg_historico" class="form-control" maxlength="200" placeholder="Pagamento da fatura do cartão">
        </div>
        <div id="pg_aviso" class="mb-0"></div>`);
    const avisar = () => {
        const valor = numeroDigitado($m.find("#pg_valor").val());
        const data = $m.find("#pg_data").val();
        const avisos = [];
        if (valor > 0 && valor < total - 0.004) {
            avisos.push(`<div class="alert alert-warning py-2 mb-2"><b>Pagamento parcial.</b> O título da fatura fica com ${moeda(valor)} pagos e o saldo de <b>${moeda(total - valor)}</b> vira um título novo,
                que entra na <b>fatura seguinte</b> como "saldo anterior", com o vencimento dela. Juros do rotativo e IOF que o banco cobrar são lançados na fatura seguinte.</div>`);
        }
        if (valor > total + 0.004) avisos.push('<div class="alert alert-danger py-2 mb-2">O valor passa do total da fatura. Lance a diferença como encargo antes de pagar.</div>');
        if (data && data < f.vencimento) avisos.push(`<div class="alert alert-info py-2 mb-2">Pagamento antecipado (antes do vencimento, ${dataBr(f.vencimento)}).</div>`);
        $m.find("#pg_aviso").html(avisos.join(""));
    };
    $m.find("#pg_valor").on("change", function () { $(this).val(valorTexto(numeroDigitado($(this).val()))); avisar(); }).on("input", avisar);
    $m.find("#pg_data").on("change", avisar);
    avisar();
    return new Promise((resolver) => {
        rodape($m, "Pagar", async () => {
            const corpo = {
                conta: $m.find("#pg_conta").val(), data: $m.find("#pg_data").val(), valor: numeroDigitado($m.find("#pg_valor").val()),
                historico: $m.find("#pg_historico").val().trim() || undefined,
            };
            const erros = [];
            if (!corpo.conta) erros.push(["#pg_conta", "Escolha a conta movimento."]);
            if (!corpo.data) erros.push(["#pg_data", "Informe a data do pagamento."]);
            if (!(corpo.valor > 0)) erros.push(["#pg_valor", "Informe o valor pago."]);
            if (corpo.valor > total + 0.004) erros.push(["#pg_valor", "O valor pago passa do total da fatura."]);
            if (!validar($m, erros)) return;
            const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${f.id}/pagar`, corpo);
            if (!r.ok) return avisarErro(r, "Não foi possível pagar a fatura");
            const p = r.dados.pagamento || {};
            toastr["success"](p.parcial
                ? `Pagamento parcial gravado. Saldo de ${moeda(p.parcial.restante)} levado para a fatura ${competenciaBr((p.fatura_seguinte || {}).competencia)}.`
                : "Fatura paga.", "Sucesso");
            $m.modal("hide");
            if (aoGravar) aoGravar();
            resolver(r.dados);
        });
    });
}
