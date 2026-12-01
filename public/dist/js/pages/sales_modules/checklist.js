import { api_put } from "../../helpers/api/put.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { Impostos, lerItens, ativarCalculo } from "./impostos.js"
import { DecimalToFloat } from "./helper.js"
import { TotalGeral, ProdutoTotais, ServicoTotais, CalculaValorParcelas } from "./helper_form_sale.js";

// Impostos pela API (POST /fiscal/impostos), com a transação gravada no pedido
ativarCalculo()

$(document).ready(()=>{
	Impostos()
	ProdutoTotais(false)
    ServicoTotais(false)
})

$('#salvar_btn').on('click', function() {
	Salvar()
})

$(".checklist_item").change(function() {

	if($(this).hasClass('checklist_produto'))
		var class_check = 'produto';
	else
		var class_check = 'servico';

    if(this.checked) {
		var ps = $(this).closest('tr').find('.'+class_check+'_sequencia_none');
    	ps.removeClass(''+class_check+'_sequencia_none');
    	ps.addClass(''+class_check+'_sequencia');
    	var pi = $(this).closest('tr').find('.'+class_check+'s_id_none');
    	pi.removeClass(''+class_check+'s_id_none');
    	pi.addClass(''+class_check+'s_id');
    	var pseq = $(this).closest('tr').find('.'+class_check+'s_seq_none');
    	pseq.removeClass(''+class_check+'s_seq_none');
    	pseq.addClass(''+class_check+'s_seq');
    	var pq = $(this).closest('tr').find('.'+class_check+'s_qtd_none');
    	pq.removeClass(''+class_check+'s_qtd_none');
    	pq.addClass(''+class_check+'s_qtd');
    	var pp = $(this).closest('tr').find('.'+class_check+'s_preco_none');
    	pp.removeClass(''+class_check+'s_preco_none');
    	pp.addClass(''+class_check+'s_preco');
    	var pd = $(this).closest('tr').find('.'+class_check+'s_desc_none');
    	pd.removeClass(''+class_check+'s_desc_none');
    	pd.addClass(''+class_check+'s_desc');
    	var pt = $(this).closest('tr').find('.'+class_check+'s_total_none');
    	pt.removeClass(''+class_check+'s_total_none');
    	pt.addClass(''+class_check+'s_total');
    } else {
		var ps = $(this).closest('tr').find('.'+class_check+'_sequencia');
    	ps.removeClass(''+class_check+'_sequencia');
    	ps.addClass(''+class_check+'_sequencia_none');
    	var pi = $(this).closest('tr').find('.'+class_check+'s_id');
    	pi.removeClass(''+class_check+'s_id');
    	pi.addClass(''+class_check+'s_id_none');
    	var pseq = $(this).closest('tr').find('.'+class_check+'s_seq');
    	pseq.removeClass(''+class_check+'s_seq');
    	pseq.addClass(''+class_check+'s_seq_none');
    	var pq = $(this).closest('tr').find('.'+class_check+'s_qtd');
    	pq.removeClass(''+class_check+'s_qtd');
    	pq.addClass(''+class_check+'s_qtd_none');
    	var pp = $(this).closest('tr').find('.'+class_check+'s_preco');
    	pp.removeClass(''+class_check+'s_preco');
    	pp.addClass(''+class_check+'s_preco_none');
    	var pd = $(this).closest('tr').find('.'+class_check+'s_desc');
    	pd.removeClass(''+class_check+'s_desc');
    	pd.addClass(''+class_check+'s_desc_none');
    	var pt = $(this).closest('tr').find('.'+class_check+'s_total');
    	pt.removeClass(''+class_check+'s_total');
    	pt.addClass(''+class_check+'s_total_none');
    }

    Impostos()

	if($(this).hasClass('checklist_produto'))
    	ProdutoTotais()
    else
    	ServicoTotais()

});

function SalvarValidaCampos(){
    let erro = false
    return erro;
}

async function Salvar(){
	$("#salvar_btn").attr('disabled', true)
	$("#salvar_btn").html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')

    let erro = SalvarValidaCampos()

    // Itens marcados: desconto do item = quantidade × unitário − total da linha (a coluna de desconto do checklist já é
    // a do item; antes o cálculo multiplicava de novo pela quantidade). Os impostos não vão: a API recalcula na gravação.
    // Sem "complemento": mandar "" apagava o complemento do serviço lançado no desktop (a API mantém o gravado)
    let produtos = lerItens('produtos').map((p) => ({
        sequencia: p.sequencia, produto: p.codigo, quantidade: p.quantidade, unitario: p.unitario, desconto: p.desconto,
    }))
    let servicos = lerItens('servicos').map((s) => ({
        servico: s.codigo, sequencia: s.sequencia, quantidade: s.quantidade, unitario: s.unitario, desconto: s.desconto,
    }))

    let parcelas_seq = $('.parcelas_seq')
    let parcelas_valor = $('.parcelas_valor')
    let parcelas_vencimento = $('.parcelas_vencimento')
    let parcelas_tipo_recebimento = $('.parcelas_tipo_recebimento')

    let parcelas = []
    for(let i = 0; i < parcelas_seq.length; i++){
        parcelas.push({
            parcela: parcelas_seq[i].value,
            valor: DecimalToFloat(parcelas_valor[i].value) || 0,
            vencimento: parcelas_vencimento[i].value,
            tipo_receb: parcelas_tipo_recebimento[i].value,
            ordem_fatur: 0,
            faturado: 'N'
        })
    }
       
    if(!erro){
        let pedido = {
            codigo: $('#codigo').val(),
            
            observacoes: $('#observacoes').val(),
            observacoes2: $('#observacoes2').val(),
            lig_id_usuario: 1,

            // Caixas (checkbox: .is(':checked')); os valores dos impostos são calculados pela API
            tributos: $('#tributos').is(':checked') ? 'S' : 'N',
            subtr_irff: $('#subtr_irff').is(':checked') ? 'S' : 'N',
            subtr_inss: $('#subtr_inss').is(':checked') ? 'S' : 'N',
            outras_despesas: DecimalToFloat($('#outras_despesas').val()) || 0,
            per_desconto_produto: DecimalToFloat($('#per_desconto_produto').val()) || 0,
            desconto_produto: DecimalToFloat($('#desconto_produto').val()) || 0,
            per_desconto_servico: DecimalToFloat($('#per_desconto_servico').val()) || 0,
            desconto_servico: DecimalToFloat($('#desconto_servico').val()) || 0,
            adic_financeiro: DecimalToFloat($('#adic_financeiro').val()) || 0,
            status: 4,
            tecnico_execucao_os_id: $('#tecnico_id').val(),
            
            produtos,
            servicos,
            parcelas,
        }

        if($('.checklist_item').not(':checked').length || $('.produto_tr').length > 0 || $('.servico_tr').length > 0) {
        	pedido.itens_historico = true;
        }

        // Grava pela API nova (/pedidos_venda: transação, permissões, usuário logado e auditoria — a auditoria guarda
        // os itens de antes e de depois). Lista vazia não vai (na API nova apagaria os itens; o /pedido antigo também
        // não apagava). Os totais são recalculados pela API; o status vai pelo endpoint próprio (histórico de status).
        const CABECALHO = [
            'observacoes', 'observacoes2', 'tecnico_execucao_os_id', 'outras_despesas', 'adic_financeiro', 'per_desconto_produto',
            'per_desconto_servico', 'desconto_produto', 'desconto_servico', 'tributos', 'subtr_irff', 'subtr_inss',
        ]
        const corpo = Object.fromEntries(CABECALHO.filter((c) => pedido[c] !== undefined && pedido[c] !== '').map((c) => [c, pedido[c]]))
        for (const lista of ['produtos', 'servicos', 'parcelas']) {
            if (Array.isArray(pedido[lista]) && pedido[lista].length) corpo[lista] = pedido[lista]
        }
        const resposta = await api_requisicao('PUT', `/pedidos_venda/${pedido.codigo}`, corpo)
        if (resposta.ok) {
            const st = await api_requisicao('PUT', `/pedidos_venda/${pedido.codigo}/status`, { status: pedido.status })
            if (!st.ok) await avisarErroApi(st, 'O checklist foi salvo, mas o status não foi alterado')
        }

		$("#salvar_btn").html('Salvar')
		$("#salvar_btn").attr('disabled', false)

        if (resposta.ok) {
            window.history.back();
        } else {
            avisarErroApi(resposta, 'Não foi possível salvar o checklist')
        }
    }
}