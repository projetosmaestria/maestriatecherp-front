import { api_put } from "../../helpers/api/put.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { Impostos, GetImpostos } from "./impostos.js"
import { TotalGeral, ProdutoTotais, ServicoTotais, CalculaValorParcelas } from "./helper_form_sale.js";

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

    let prod_id = $('.produtos_id')
    let prod_seq = $('.produtos_seq')
    let prod_qtd = $('.produtos_qtd')
    let prod_preco = $('.produtos_preco')
    let prod_desc = $('.produtos_desc')
    let prod_total = $('.produtos_total')

    let impostos = null

    if(prod_id.length > 0){
        try{
            impostos = await GetImpostos();
        }catch(error){
        	console.log(error)
        }
    }
    
    let total_produtos = 0;
    let produtos = []
    for(let i = 0; i < prod_id.length; i++){
        let produto_item = {
            sequencia: prod_seq[i].value,
            produto: prod_id[i].value,
            quantidade: prod_qtd[i].innerText.replace('.','').replace(',','.'),
            desconto: prod_desc[i].innerText.replace('.','').replace(',','.'),
            unitario: prod_preco[i].innerText.replace('.','').replace(',','.'),
            total_liq: prod_total[i].innerText.replace('.','').replace(',','.'),
            
            grade: 0,
            padronizado: 0,
            complemento: '',
            unidade: 'UND',
            item_unid: 1,
            frete: 0,
            peso: 0,
            // Valores padrão de imposto
            regra_pis_cofins: 0,
            aliquota_pis: 0,
            incidencia_pis: 0,
            base_pis: 0,
            valor_pis: 0,
            cst_pis: "99",
            aliquota_cofins: 0,
            incidencia_cofins: 0,
            base_cofins: 0,
            valor_cofins: 0,
            cst_cofins: "99",
            aliquota_difal: 0,
            base_difal: 0,
            valor_difal: 0,
            regra_icms: 0,
            aliquota_icms: 0,
            incidencia_icms: 0,
            base_icms: 0,
            valor_icms: 0,
            cst: "090",
            aliquota_icms_subtracao: 0,
            incidencia_icms_subtracao: 0,
            aliquota_icmsst: 0,
            incidencia_icmsst: 0,
            margem_icmsst: 0,
            pauta_icmsst: 0,
            base_icmsst: 0,
            valor_icmsst: 0,
            regra_ipi: 0,
            cst_ipi: "",
            tipo_tributo_ipi: "A",
            aliq_val_ipi: 0,
            regra_fcp: 0,
            aliquota_fcp: 0,
            base_fcp: 0,
            valor_fcp: 0,
            valor_recolhimento: 0,
            qtde_separada: 0,
            qtd_separada: 0,
            qtde_faturada: 0,
            qtd_faturada: 0
        }

        if(impostos != null && impostos.produtos && Array.isArray(impostos.produtos)){
            let prodImp = impostos.produtos.find(p => p && p.produto_id == prod_id[i].value);

            if (prodImp) {
                produto_item.regra_pis_cofins = prodImp.regra_pis_cofins||0
                produto_item.aliquota_pis = prodImp.aliquota_pis||0
                produto_item.incidencia_pis = prodImp.incidencia_pis||0
                produto_item.base_pis = prodImp.base_pis||0
                produto_item.valor_pis = prodImp.valor_pis||0
                produto_item.cst_pis = prodImp.cst_pis||"99"
                produto_item.aliquota_cofins = prodImp.aliquota_cofins||0
                produto_item.incidencia_cofins = prodImp.incidencia_cofins||0
                produto_item.base_cofins = prodImp.base_cofins||0
                produto_item.valor_cofins = prodImp.valor_cofins||0
                produto_item.cst_cofins = prodImp.cst_cofins||"99"
                produto_item.aliquota_difal = prodImp.aliquota_difal||0
                produto_item.base_difal = prodImp.base_difal||0
                produto_item.valor_difal = prodImp.valor_difal||0
                produto_item.regra_icms = prodImp.regra_icms||0
                produto_item.aliquota_icms = prodImp.aliquota_icms||0
                produto_item.incidencia_icms = prodImp.incidencia_icms||0
                produto_item.base_icms = prodImp.base_icms||0
                produto_item.valor_icms = prodImp.valor_icms||0
                produto_item.cst = prodImp.cst_icms||"090"
                produto_item.aliquota_icms_subtracao = prodImp.aliquota_icms_subtracao||0
                produto_item.incidencia_icms_subtracao = prodImp.incidencia_icms_subtracao||0
                produto_item.aliquota_icmsst = prodImp.aliquota_icmsst||0
                produto_item.incidencia_icmsst = prodImp.incidencia_icmsst||0
                produto_item.margem_icmsst = prodImp.margem_icmsst||0
                produto_item.pauta_icmsst = prodImp.pauta_icmsst||0
                produto_item.base_icmsst = prodImp.base_icmsst||0
                produto_item.valor_icmsst = prodImp.valor_icmsst||0
                produto_item.regra_ipi = prodImp.regra_ipi||0
                produto_item.cst_ipi = prodImp.cst_ipi||""
                produto_item.tipo_tributo_ipi = prodImp.tipo_tributo_ipi||"A"
                produto_item.aliq_val_ipi = prodImp.aliquota_ipi||prodImp.valor_ipi||0
                produto_item.regra_fcp = prodImp.regra_fcp||0
                produto_item.aliquota_fcp = prodImp.aliquota_fcp||0
                produto_item.base_fcp = prodImp.base_fcp||0
                produto_item.valor_fcp = prodImp.valor_fcp||0
                produto_item.valor_recolhimento = prodImp.valor_recolhimento||0
            }
        }
        
        produtos.push(produto_item)

        total_produtos += prod_total[i].innerText.replace(',','.')
    }

    let serv_id = $('.servicos_id')
    let serv_seq = $('.servicos_seq')
    let serv_qtd = $('.servicos_qtd')
    let serv_preco = $('.servicos_preco')
    let serv_desc = $('.servicos_desc')
    let serv_total = $('.servicos_total')

    let servicos = []
    for(let i = 0; i < serv_id.length; i++){
        servicos.push({
            servico: serv_id[i].value,
            sequencia: serv_seq[i].value,
            quantidade: serv_qtd[i].innerText.replace('.','').replace(',','.'),
            unitario: serv_preco[i].innerText.replace('.','').replace(',','.'),
            desconto: serv_desc[i].innerText.replace('.','').replace(',','.'),
            complemento: ""
        })
    }

    
    let parcelas_seq = $('.parcelas_seq')
    let parcelas_valor = $('.parcelas_valor')
    let parcelas_vencimento = $('.parcelas_vencimento')
    let parcelas_tipo_recebimento = $('.parcelas_tipo_recebimento')

    let parcelas = []
    for(let i = 0; i < parcelas_seq.length; i++){
        parcelas.push({
            parcela: parcelas_seq[i].value,
            valor: parcelas_valor[i].value.replace('.','').replace(',','.'),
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

            // TOTAIS
            tributos: $('#tributos').val()=='on'?'S':'N',
            base_ipi: $('#base_ipi').val().replace('.','').replace(',','.'),
            total_ipi: $('#total_ipi').val().replace('.','').replace(',','.'),
            subtr_irff: $('#subtr_irff').val()=='on'?'S':'N',
            irrf: $('#irrf').val().replace('.','').replace(',','.'),
            subtr_inss: $('#subtr_inss').val()=='on'?'S':'N',
            inss: $('#inss').val().replace('.','').replace(',','.'),
            confins_dest: $('#confins_dest').val().replace('.','').replace(',','.'),
            pis_dest: $('#pis_dest').val().replace('.','').replace(',','.'),
            csll_dest: $('#csll_dest').val().replace('.','').replace(',','.'),
            base_icms_sub: $('#base_icms_sub').val().replace('.','').replace(',','.'),
            valor_icms_sub: $('#valor_icms_sub').val().replace('.','').replace(',','.'),
            valor_icms_rec: $('#valor_icms_rec').val().replace('.','').replace(',','.'),
            base_fcp: $('#base_fcp').val().replace('.','').replace(',','.'),
            valor_fcp: $('#valor_fcp').val().replace('.','').replace(',','.'),
            //valor_difal: $('#valor_difal').val().replace('.','').replace(',','.'),
            base_issqn: $('#base_issqn').val().replace('.','').replace(',','.'),
            issqn: $('#issqn').val().replace('.','').replace(',','.'),
            issqn_retido: $('#issqn_retido').val().replace('.','').replace(',','.'),

            frete_seguro: $('#frete_seguro').val().replace('.','').replace(',','.'),
            outras_despesas: $('#outras_despesas').val().replace('.','').replace(',','.'),
            qtde_produtos: $('#qtde_produtos').val().replace('.','').replace(',','.'),
            total_produtos: $('#total_produtos').val().replace('.','').replace(',','.'),
            per_desconto_produto: $('#per_desconto_produto').val().replace('.','').replace(',','.'),
            desconto_produto: $('#desconto_produto').val().replace('.','').replace(',','.'),
            qtde_servicos: $('#qtde_servicos').val().replace('.','').replace(',','.'),
            per_desconto_produto: $('#per_desconto_produto').val().replace('.','').replace(',','.'),
            per_desconto_servico: $('#per_desconto_servico').val().replace('.','').replace(',','.'),
            desconto_servico: $('#desconto_servico').val().replace('.','').replace(',','.'),
            adic_financeiro: $('#adic_financeiro').val().replace('.','').replace(',','.'),
            total_geral: $('#total_geral').val().replace('.','').replace(',','.'),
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
            'per_desconto_servico', 'desconto_produto', 'desconto_servico', 'tributos', 'subtr_irff', 'subtr_inss', 'base_ipi',
            'total_ipi', 'irrf', 'inss', 'confins_dest', 'pis_dest', 'csll_dest', 'base_icms_sub', 'valor_icms_sub', 'valor_icms_rec',
            'base_fcp', 'valor_fcp', 'base_issqn', 'issqn', 'issqn_retido',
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