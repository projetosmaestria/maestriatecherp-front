import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { lerItens, Impostos, totalCalculado, calculoAtivo } from "./impostos.js";
import { DecimalToFloat, getSalesRedirectUrl } from "./helper.js";
import { camposFiscaisGravacao, faltaTransacaoParaFinalizar } from "./campos_fiscais.js";
import { tratarConflitoVenda, versaoDoFormulario } from "../../helpers/conflito_venda.js";
import { extrasDoItem, conferirAntesDeGravar } from "./preco_venda.js";
import { gravarComConfirmacoes } from "../../general/sales/utils/travas_orcamento.js";
import { corpoEntrega } from "../../general/sales/utils/endereco_entrega.js";
import { camposProjeto } from "./projeto.js";

/*
 * Gravação do orçamento do celular (sales/m_budget) pela API /pedidos_venda, como o computador (sales_new.js):
 * transação, permissões, usuário logado, auditoria e impostos recalculados pela API (etapa 6D do cálculo de impostos;
 * o /pedido antigo não gravava transação nem consumidor final). "Salvar e finalizar" vira pedido (017.11).
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const numero = (seletor) => DecimalToFloat($(seletor).val()) || 0;

function restaurarBotoes() {
    $('#salvar_btn').removeAttr('disabled').html('Salvar');
    $('#salvar_finalizar_btn').removeAttr('disabled').html('Salvar e finalizar');
}

async function Salvar(situacao = "EA"){
    const finalizar = situacao === "AI";
    if (finalizar && $('#salvar_finalizar_btn').is('[data-sem-permissao]')) return;
    // Alteração simultânea: depois do 409, o salvar fica bloqueado até recarregar
    if (window.formularioVendaConflito) return;

    $('#salvar_btn, #salvar_finalizar_btn').attr('disabled', true)
        .html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...');

    if (SalvarValidaCampos()) {
        restaurarBotoes();
        return;
    }
    if (finalizar && faltaTransacaoParaFinalizar()) {
        restaurarBotoes();
        await Swal.fire({
            icon: "warning",
            title: "Escolha a transação",
            text: "Para finalizar (virar pedido), escolha a transação no campo Transação, ou preencha a transação padrão em Empresas > Parâmetros da empresa > Vendas.",
        });
        const campo = document.getElementById("transacao");
        if (campo) { campo.scrollIntoView({ behavior: "smooth", block: "center" }); campo.focus(); }
        return;
    }

    // Mudança de último instante (ex.: desconto geral): espera o cálculo, que refaz o total e as parcelas (TotalGeral)
    if (calculoAtivo() && totalCalculado() === null) await Impostos();

    // Itens abaixo do mínimo sem liberação: avisa antes de mandar (a API confere de novo)
    if (!(await conferirAntesDeGravar())) {
        restaurarBotoes();
        return;
    }

    // Itens: desconto do item = quantidade × unitário − total da linha (a mesma leitura do cálculo dos impostos).
    // Sem "complemento": a tela não o edita e mandar "" apagava o do serviço lançado no desktop (a API mantém o gravado)
    const produtos = lerItens('produtos').map((p) => ({
        sequencia: p.sequencia, produto: p.codigo, quantidade: p.quantidade, unitario: p.unitario, desconto: p.desconto,
        // Tabela do item (017.36) e liberação do supervisor guardadas na linha
        ...extrasDoItem(p.sequencia),
    }));
    const servicos = lerItens('servicos').map((s) => ({
        servico: s.codigo, sequencia: s.sequencia, quantidade: s.quantidade, unitario: s.unitario, desconto: s.desconto,
    }));
    const parcelas = [];
    $('.parcelas_seq').each(function (i) {
        parcelas.push({
            parcela: this.value,
            valor: DecimalToFloat($('.parcelas_valor')[i] && $('.parcelas_valor')[i].value) || 0,
            vencimento: $('.parcelas_vencimento')[i] ? $('.parcelas_vencimento')[i].value : '',
            tipo_receb: $('.parcelas_tipo_recebimento')[i] ? $('.parcelas_tipo_recebimento')[i].value : 0,
        });
    });

    const codigo = $('#codigo').val();
    const pedido = {
        id_interna: $('#id_interna').val(),
        filial_id: $('#filial_id').val(),
        cliente_id: $('#cliente_id').val(),
        vendedor_id: $('#vendedor_id').val(),
        previsao_entrega: $('#previsao_entrega').val(),
        // Validade só quando o usuário mudou (017.66); sem ela, a API usa a padrão da empresa ou mantém a gravada
        ...($('#data_validade').attr('data-alterada') ? { data_validade: $('#data_validade').val() } : {}),
        // Endereço de entrega só quando o usuário mudou (017.32; 019.29 no pedido aprovado)
        ...corpoEntrega(),
        contato: $('#contato').val(),
        setor_id: $('#setor_id').val(),
        centro_custo_id: $('#centro_custo_id').val() || 0,
        tipo_pedido_id: $('#tipo_pedido_id').val() || 0,
        ...camposProjeto(),
        tabela_id: $('#tabela_id').val(),
        forma_pagamento_id: $('#forma_pagamento_id').val(),

        observacoes: $('#observacoes').val(),
        observacoes2: $('#observacoes2').val(),
        complemento: $('#complemento').val(),
        serie_id: $('#serie').val() || 0,
        intermediador_marketplace_id: $('#intermediador_marketplace_id').val() || 0,
        intermediador_pagamento_id: $('#intermediador_pagamento_id').val() || 0,

        frete: $('#frete').val() || 'S',
        transportadora_id: $('#transportadora_id').val() || 0,
        quantidade: numero('#quantidade'),
        quantidade_fiscal: numero('#quantidade_fiscal'),
        especie: $('#especie').val() || '',
        marca: $('#marca').val() || '',
        numero: $('#numero').val() || '',
        valor_frete: numero('#valor_frete'),
        valor_seguro: numero('#valor_seguro'),
        placa_veiculo: $('#placa_veiculo').val() || '',
        estado_veiculo: $('#estado_veiculo').val() || '',
        rntc_veiculo: $('#rntc_veiculo').val() || '',

        // Caixas dos tributos; os valores são calculados pela API
        tributos: $('#tributos').is(':checked') ? 'S' : 'N',
        subtr_irff: $('#subtr_irff').is(':checked') ? 'S' : 'N',
        subtr_inss: $('#subtr_inss').is(':checked') ? 'S' : 'N',
        // Transação escolhida, consumidor final e presença (código da NF-e)
        ...camposFiscaisGravacao(),

        outras_despesas: numero('#outras_despesas'),
        per_desconto_produto: numero('#per_desconto_produto'),
        desconto_produto: numero('#desconto_produto'),
        per_desconto_servico: numero('#per_desconto_servico'),
        desconto_servico: numero('#desconto_servico'),
        adic_financeiro: numero('#adic_financeiro'),
        finalizar,

        produtos,
        servicos,
        parcelas,
    };
    if (!codigo) pedido.tipo = $('#tipo_venda').val() || '1';
    if (codigo && versaoDoFormulario()) pedido.versao = versaoDoFormulario();
    // Pedido aprovado: itens e pagamento só estornando (a API responde 409 se vierem as listas)
    if (codigo && $('#modo_edicao').val() === 'dados_gerais') {
        delete pedido.produtos;
        delete pedido.servicos;
        delete pedido.parcelas;
    }
    if ($("#status").val() != undefined) pedido.status = $("#status").val();
    if ($("#tecnico_id").val() != undefined) pedido.tecnico_orcamento_os_id = $("#tecnico_id").val();

    // Autorização do desconto e confirmações das travas (cliente bloqueado, vencido, sem estoque): pergunta e grava de novo
    const resposta = await gravarComConfirmacoes((extras) => (codigo
        ? api_requisicao('PUT', '/pedidos_venda/' + codigo, { ...pedido, ...extras })
        : api_requisicao('POST', '/pedidos_venda', { ...pedido, ...extras })), { filial: $('#filial_id').val() || 0, orcamento: codigo || 0 });
    restaurarBotoes();
    if (!resposta) return;

    if (!resposta.ok) {
        if (await tratarConflitoVenda(resposta)) return;
        const erros = resposta.dados && Array.isArray(resposta.dados.erros) ? resposta.dados.erros : null;
        if (resposta.status === 422 && erros && erros.length) {
            Swal.fire({ icon: "warning", title: finalizar ? "Corrija antes de finalizar" : "Corrija antes de salvar", html: "<ul class='text-left mb-0'>" + erros.map((e) => "<li>" + escapar(e) + "</li>").join("") + "</ul>" });
        } else {
            avisarErroApi(resposta, "Não foi possível salvar");
        }
        return;
    }

    window.formularioVendaSalvo = true;
    const result = resposta.dados || {};
    const codigoGravado = result.codigo || codigo;
    if ($("#tecnico_id").val() != undefined && $("#imprimir").is(":checked") && codigoGravado) {
        window.open("../print_tec/" + codigoGravado, "_blank");
    }
    const avisos = Array.isArray(result.avisos_impostos) ? result.avisos_impostos : [];
    await Swal.fire({
        icon: avisos.length ? "warning" : "success",
        title: avisos.length ? "Gravado. Confira os avisos dos impostos" : "Salvo",
        html: "<p>" + escapar(resposta.mensagem || `Orçamento ${codigoGravado} salvo.`) + "</p>"
            + (avisos.length ? "<ul class='text-left mb-0'>" + avisos.map((e) => "<li>" + escapar(e) + "</li>").join("") + "</ul>" : ""),
        confirmButtonText: "Entendido",
    });
    location.href = getSalesRedirectUrl("sales/details_view/" + codigoGravado);
}

/** Campos obrigatórios: lista todos numa mensagem só e foca o primeiro. */
function SalvarValidaCampos(){
    const pendencias = [];
    $('.form-control').removeClass('is-invalid');
    const exigir = (campo, visivel, rotulo) => {
        if ($(campo).val() == '' || $(campo).val() == null) {
            $(visivel).addClass('is-invalid');
            pendencias.push({ rotulo, elemento: $(visivel) });
        }
    };
    exigir('#filial_id', '#filial', 'Empresa');
    exigir('#cliente_id', '#cliente', 'Cliente');
    exigir('#vendedor_id', '#vendedor', 'Vendedor');
    exigir('#setor_id', '#setor', 'Setor de estoque');
    exigir('#forma_pagamento_id', '#forma_pagamento', 'Forma de pagamento');
    // Projeto e atividade: obrigatórios no orçamento pelos parâmetros da empresa (marcados com * por projeto.js)
    if (!$('#projeto_obrigatorio').hasClass('d-none')) exigir('#projeto_id', '#projeto', 'Projeto');
    if (!$('#atividade_obrigatoria').hasClass('d-none')) exigir('#atividade_id', '#atividade', 'Atividade do projeto');
    // Intermediadores (presença 2 a 9): só quando os campos estão ligados para a empresa
    if ($('#indicador_presenca').val() >= 2) {
        if ($('#campo_intermediador_marketplace').css('display') !== 'none') exigir('#intermediador_marketplace_id', '#intermediador_marketplace', 'Marketplace/Intermediador');
        if ($('#campo_intermediador_pagamento').css('display') !== 'none') exigir('#intermediador_pagamento_id', '#intermediador_pagamento', 'Intermediador de pagamentos');
    }
    if (!pendencias.length) return false;

    pendencias.forEach((p) => p.elemento.closest('.collapse').collapse('show'));
    Swal.fire({
        title: "Preencha os campos obrigatórios",
        html: "<ul class='text-left mb-0'>" + pendencias.map((p) => "<li>" + escapar(p.rotulo) + "</li>").join("") + "</ul>",
        icon: "warning",
    }).then(() => {
        const primeiro = pendencias[0].elemento[0];
        if (primeiro) primeiro.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return true;
}

export { Salvar }
