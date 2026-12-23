import { api_get } from "../../helpers/api/get.js";
import { Decimal, getDecimal, DecimalInterno, DecimalToFloat } from "./helper.js"
import { Impostos, totalCalculado, agendarImpostos, definirTotal, modalImpostosProduto, lerItens, calculoAtivo } from "./impostos.js"
import { datatable as dtFornecedor } from "../../general/providers/utils/datatable.js";
import { datatable as dtFormaPagamento } from "../../financial/payment_form/utils/datatable.js";
// Preço de venda do item para o cliente (POST /pedidos_venda/precos): unitário, desconto automático, mínimo e liberação
import { limparUnidade, gravarUnidadeNaLinha, precoNoModal, conferirModal, dadosDaLinha, ligarReprecificacao } from "./preco_venda.js";

$('#btnModalProduto').on('click',()=>{ modalProduto() })
$('#m_tabela').on('blur', ()=>{ GetTabelaPrecoModalId() })
$('#tabela_ref').on('click',()=>{ getTabPrecoProduto() })
$('#m_tabela_btn').on('click',()=>{ getTabPrecoProduto() })
$('#produto_id').on('blur', ()=>{ GetProdutoId() })
$('#produto_ref').on('click',()=>{ getProdutos() })
$('#produto_btn').on('click',()=>{ getProdutos() })
$('#btnProdutoAdd').on('click',()=>{ modalProdutoSalvar() })
$('#btnModalPadronizado').on('click',()=>{ modalPadronizado() })
$('#padronizado_id').on('blur', ()=>{ GetPadronizadoId() })
$('#padronizado_btn').on('click',()=>{ getPadronizados() })
$('#btnPadronizadoAdd').on('click',()=>{ modalPadronizadoSalvar() })
$(document).on('click', '.editar_produto', function () {
    modalProduto($('.produto_tr').index($(this).closest('.produto_tr')))
});
$(document).on('click', '.remover_produto', function () {
    $(this).closest('.produto_tr').remove()
    ProdutoTotais()
    Impostos()
});
$('#btnModalServico').on('click',()=>{ modalServico() })
$('#servico_id').on('blur', ()=>{ GetServicoId() })
$('#servico_btn').on('click',()=>{ getServicos() })
$('#m_servico_qtd').on('change',()=>{ CalculaValoresServico() })
$('#m_servico_preco').on('change',()=>{ CalculaValoresServico() })
$('#m_servico_per_desc').on('change',()=>{ CalculaValoresServico() })
$('#m_servico_desconto').on('change',()=>{ CalculaValoresServico('desconto') })
$('#btnServicoAdd').on('click',()=>{ modalServicoSalvar() })
$(document).on('click', '.editar_servico', function (event) {
    let target = event.target.closest ? event.target.closest('.editar_servico') : event.target;
    let strct = target.id.split('_')
    modalServico(strct[strct.length-1])
});
$(document).on('click', '.remover_servico', function (event) {
    let target = event.target.closest ? event.target.closest('.remover_servico') : event.target;
    servicoRemove(target.id)
});
// Impostos do item pela sequência (o mesmo produto pode estar em mais de uma linha)
$(document).on('click', '.impostos_produto', function () {
    modalImpostosProduto($(this).closest('.produto_tr').find('.produtos_seq').val())
});

$('#tabela').on('click',()=>{ getTabPreco() })
$('#tabela_btn').on('click',()=>{ getTabPreco() })

$('#transportadora_id').on('blur', ()=>{ GetTransportadoraId() })
$('#transportadora').on('click',()=>{ GetTransportadora() })
$('#transportadora_btn').on('click',()=>{ GetTransportadora() })

$('#m_quantidade').on('change',()=>{ CalculaValoresProduto() })
$('#m_preco').on('change',()=>{ CalculaValoresProduto() })
$('#m_per_desc').on('change',()=>{ CalculaValoresProduto() })
$('#m_desconto').on('change',()=>{ CalculaValoresProduto('desconto') })

$('#indicador_presenca').on('change', ()=>{ IndicadorPresenca() })

$('#intermediador_marketplace_id').on('blur', ()=>{ GetMarketplaceId() })
$('#intermediador_marketplace').on('click',()=>{ GetMarketplace() })
$('#intermediador_marketplace_btn').on('click',()=>{ GetMarketplace() })

$('#intermediador_pagamento_id').on('blur', ()=>{ GetInterPagamentoId() })
$('#intermediador_pagamento').on('click',()=>{ GetInterPagamento() })
$('#intermediador_pagamento_btn').on('click',()=>{ GetInterPagamento() })

// Pedido já gravado: mantém as parcelas salvas em vez de regerá-las ao abrir a tela
GetFormaPagamentoId($('.parcelas_seq').length === 0)

$('#forma_pagamento_id').on('blur', ()=>{ GetFormaPagamentoId() })
$('#forma_pagamento').on('click',()=>{ GetFormaPagamento() })
$('#forma_pagamento_btn').on('click',()=>{ GetFormaPagamento() })

/* adicionado inputmask nos campos com decimal 23/05/2024 */
$('.decimalUnit').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         $('#decimal_prod_unit').val(),
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
});
$('.decimalQtde').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         $('#decimal_prod_qtde').val(),
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
});
$('.decimalUnitCompras').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         $('#decimal_prod_unit_compras').val(),
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
});
$('.decimalQtdeCompras').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         $('#decimal_prod_qtde_compras').val(),
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
});
// Valor unitário e quantidade de venda: casas da empresa (empresas.DECIMAL_PROD_*_VENDAS). O inputmask arredonda o valor
// colocado no campo para as casas da máscara: montada só ao abrir, ficava com as 2 casas iniciais do orçamento novo e
// 1580,525 virava 1580,53 (a API calcula com as casas da empresa e recusava a gravação sem a 017.61). Por isso a
// máscara é refeita sempre que as casas mudam (atualizarMascarasVendas, chamada ao carregar a empresa).
const mascaraVendas = (campoCasas) => ({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true,
    'digits':         $(campoCasas).val(),
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
});
$('.decimalUnitVendas').inputmask(mascaraVendas('#decimal_prod_unit_vendas'));
$('.decimalQtdeVendas').inputmask(mascaraVendas('#decimal_prod_qtde_vendas'));

/** Refaz as máscaras de venda com as casas atuais (só nos campos que já tinham máscara, como ao abrir a tela). */
function atualizarMascarasVendas() {
    [['.decimalUnitVendas', '#decimal_prod_unit_vendas'], ['.decimalQtdeVendas', '#decimal_prod_qtde_vendas']].forEach(([classe, campoCasas]) => {
        const casas = String($(campoCasas).val() || '');
        $(classe).filter((_, el) => el.inputmask && String(el.inputmask.option('digits')) !== casas).each((_, el) => {
            const valor = DecimalToFloat(el.value);
            $(el).inputmask(mascaraVendas(campoCasas));
            if (Number.isFinite(valor)) el.value = valor.toFixed(parseInt(casas, 10) || 2).replace('.', ',');
        });
    });
}
window.atualizarMascarasVendas = atualizarMascarasVendas;

// Valores monetários (totais, descontos, despesas, parcelas): sempre 2 casas, independente da precisão de preço unitário
$('.decimalMoeda').inputmask({
    'alias':          'decimal',
    'groupSeparator': '.',
    'autoGroup':      true,
    'digits':         2,
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint':     ','
});

if ($("#frete_seguro").val() == "0,00") {
    SomaFreteSeguro();
}

$(".frete_seguro").on("change", () => {
    SomaFreteSeguro();
});

function modalProduto(pos = null){
    if(pos != null && pos >= 0){
        let prod_id = $('.produtos_id')[pos].value
        let prod_seq = $('.produtos_seq')[pos].value
        let prod_qtd = $('.produtos_qtd')[pos].innerText
        let prod_preco = $('.produtos_preco')[pos].innerText
        let prod_desc = $('.produtos_desc')[pos].innerText
        let prod_total = $('.produtos_total')[pos].innerText

        $('#produto_ref').text('')
        $('#preco_ref').text('')
        $('#produto_id').val(prod_id)
        $('#m_quantidade').val(prod_qtd.trim())
        $('#m_preco').val(prod_preco)
        // Edição: mantém o desconto da linha (antes o % ia a zero e o recálculo de GetProdutoId zerava o desconto)
        $('#m_per_desc').val($('.produtos_p_desc')[pos] ? $('.produtos_p_desc')[pos].innerText : 0)
        $('#m_desconto').val(prod_desc)
        $('#m_total').val(prod_total)

        $('#position').val(pos)
        // Tabela do item e liberação do supervisor guardadas na linha (preco_venda.js)
        limparUnidade()
        const trEdicao = $($('.produto_tr')[pos])
        linhaEmEdicao = { tabela: trEdicao.find('.produtos_tabela').val() || '', itemUnid: trEdicao.find('.produtos_item_unid').val() || '', liberacao: trEdicao.find('.produtos_liberacao').val() || '', liberado: trEdicao.find('.produtos_liberado').val() || '' }
        produtoCarregadoNoModal = String(prod_id)
        $('#preco_origem').empty(); $('#preco_alerta').hide().empty()
        
        GetProdutoId(false)
        
        $('#modal-produto').modal('show')
    }else{
        $('#produto_ref').text('')
        $('#preco_ref').text('')
        $('#estoque_real_ref').text('')
        $('#produto_id').val('')
        //$('#m_quantidade').val(parseFloat(1).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#m_quantidade').val(1)
        $('#m_preco').val(0)
        $('#m_per_desc').val(0)
        $('#m_desconto').val(0)
        $('#m_total').val(0)
        $('#position').val('')
        
        $('#produto_img').removeAttr('src').hide()
        limparUnidade(); linhaEmEdicao = null
        produtoCarregadoNoModal = ''
        $('#preco_origem').empty(); $('#preco_alerta').hide().empty()
        
        $('#modal-produto').modal('show')

        $('#modal-produto').on('shown.bs.modal', function () {
            $('#produto_id').focus();
        })
    }

    $("#m_tabela").val($('#tabela_id').val());
    $("#tabela_ref").text($('#tabela').text());
    // Item com tabela própria (017.36): a do item
    if (linhaEmEdicao && linhaEmEdicao.tabela && String(linhaEmEdicao.tabela) !== String($('#tabela_id').val())) {
        $("#m_tabela").val(linhaEmEdicao.tabela);
        $("#tabela_ref").text(linhaEmEdicao.tabela);
    }
}

// Linha do item aberto no modal (null = item novo) e o produto já carregado nele
let linhaEmEdicao = null;
let produtoCarregadoNoModal = '';
ligarReprecificacao();

function GetProdutoId(override = true){
    let rawId = $('#produto_id').val();
    if (!rawId) return;
    rawId = String(rawId).trim();
    // Sair do campo sem trocar o produto não busca de novo: o preço e o desconto digitados ficam
    if (override && rawId === produtoCarregadoNoModal) return;
    produtoCarregadoNoModal = rawId;

    let params = {
        tabela: $('#m_tabela').val() || $('#tabela_id').val(),
        setor: $('#setor_id').val(),
        empresa: $('#filial_id').val(),
        ativo: 'S'
    }
    
    $('#produto_spin').show()
    api_get('/produto/' + encodeURIComponent(rawId), params).then(response => {
        $('#produto_spin').hide()
        
        if(response != null && response.codigo){
            $('#produto_id').val(response.codigo);
            SetProduto(response, override)
            $('#produto_p').text('')

            // Edição (override = false): o preço digitado fica e o recálculo parte do desconto em R$ da linha
            CalculaValoresProduto(override ? null : 'desconto')
        }else{
            $('#produto_id').val('')
            $('#produto_ref').text('')
            $('#preco_ref').text('')
            $('#estoque_real_ref').text('')
            $('#m_preco').val('')
            $('#m_per_desc').val('')
            $('#m_desconto').val('')
            $('#m_total').val('')
            $('#produto_p').text('Produto não encontrado')
            $('#produto_img').removeAttr('src').hide()
        }
    }).catch(err => {
        console.error("Erro ao buscar produto por ID:", err);
        $('#produto_spin').hide();
        $('#produto_id').val('');
        $('#produto_ref').text('');
        $('#preco_ref').text('');
        $('#estoque_real_ref').text('');
        $('#m_preco').val('');
        $('#m_per_desc').val('');
        $('#m_desconto').val('');
        $('#m_total').val('');
        $('#produto_p').text('Produto não encontrado');
        $('#produto_img').removeAttr('src').hide();
    })
}

function CalculaValoresProduto(campo = null){
    let quantidade = DecimalToFloat($('#m_quantidade').val())
    let preco = DecimalToFloat($('#m_preco').val())
    let per_desc = DecimalToFloat($('#m_per_desc').val())
    let desconto = DecimalToFloat($('#m_desconto').val())
    
    if(campo == 'desconto'){
        per_desc = preco > 0 ? desconto/preco*100 : 0
        $('#m_per_desc').val(DecimalInterno(per_desc || 0, 2))
    }

    // Desconto máximo e preço mínimo do item (antes um % único de bloq_venda que cortava sem avisar): o aviso
    // aparece no modal e a inclusão espera a correção ou a liberação do supervisor (preco_venda.js)
    desconto = (per_desc / 100 * preco) || 0;
    $('#m_desconto').val(DecimalInterno(desconto, $('#decimal_prod_unit_vendas').val()))
    $('#m_total').val(DecimalInterno((preco - parseFloat(desconto)) * quantidade, $('#decimal_prod_unit_vendas').val()))
    conferirModal()
}

function GetTabelaPrecoModalId(){
    let params = {
        cliente: $('#cliente_id').val(),
        vendedor: $('#vendedor_id').val(),
        ativo: 'S'
    }

    $('#m_tabela_spin').show()
    api_get('/tabela_precos/'+$('#m_tabela').val(), params).then(response => {
        $('#m_tabela_spin').hide()
        if(response != null){
            $('#tabela_ref').text(response.codigo + " / " + response.descricao);
            $('#m_tabela_p').text('')
        }else{
            $('#m_tabela').val('')
            $('#tabela_ref').text('')
            $('#m_tabela_p').text('Tabela não encontrada')
        }
    })
}

function getTabPrecoProduto() {
    $( "#modal-tabela_precos" ).modal( "show" );
    $('#datatable-tabela_precos').DataTable().destroy();
    TabPrecoDatatable("#datatable-tabela_precos")

    $('#datatable-tabela_precos tbody').on('click', 'tr', function () {
        SetTabPrecoProduto(this.childNodes)
    });
}

function SetTabPrecoProduto(data){
    $("#tabela_m").text(data[0].innerText + " / " + data[1].innerText);
    $("#tabela_ref").text(data[0].innerText + " / " + data[1].innerText);
    $("#m_tabela").val(data[0].innerText);
    $("#modal-tabela_precos").modal( "hide" );
    // Produto já escolhido no modal: preço na tabela nova
    if ($('#produto_id').val() && $('#modal-produto').hasClass('show')) precoNoModal({ override: true, aoAplicar: CalculaValoresProduto });
}

function TabPrecoDatatable(id){
    return $(id).DataTable({
        "responsive": true, 
        "select": true,
        "columnDefs": [
            { "responsivePriority": 1, "targets": 0 },
            { "responsivePriority": 2, "targets": 1 },
            { "responsivePriority": 3, "targets": 2 }
        ],
        "lengthChange": true, 
        "pageLength" : 10,
        "lengthMenu": [ 10, 25, 50, 75, 100 ],
        "autoWidth": false,
        "ordering": true,
        "language": {
            "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        "searching": true,
        "aaSorting": [ [0,'asc'] ],
        "processing": true,
        "serverSide": true,
        "initComplete": function () {
              $(id+'_filter label input').focus();
        },
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if(data.order[0].column == 0)
                column_to_order = "codigo";
            if(data.order[0].column == 1)
                column_to_order = "descricao";
            if(data.order[0].column == 2)
                column_to_order = "padrao";

            var params_get = { 
                offset: data.start, 
                limit: data.length, 
                ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                texto: data.search.value,
                cliente: $('#cliente_id').val(),
                vendedor: $('#vendedor_id').val(),
                ativo: 'S'
          };

            var url = '/tabela_precos'
            api_get(url, params_get).then(response => {
                const objs = [];
                $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.descricao);
                    obj.push((value.padrao == "S") ? "Sim" : "Não");
                    objs.push(obj);
                });

                var json_data = {
                    "draw"        : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"        : objs
                };
                
                callback(json_data);
            })
        }
    });
}

function getTabPreco() {
    $( "#modal-tabela_precos" ).modal( "show" );
    $('#datatable-tabela_precos').DataTable().destroy();
    TabPrecoDatatable("#datatable-tabela_precos")
    
    $('#datatable-tabela_precos tbody').on('click', 'tr', function () {
        $("#tabela_id").val(this.childNodes[0].innerText);
        $("#tabela").text(this.childNodes[0].innerText + " / " + this.childNodes[1].innerText);
        $( "#modal-tabela_precos" ).modal( "hide" );
        
        SetTabPrecoProduto(this.childNodes)
    });
}

function SetProduto(produto, override = true){
    if(produto != undefined){
        let preco = ''
        
        if(produto.tabela != undefined){
            preco = 'Preço: R$' + getDecimal(produto.tabela.produto.preco)
            preco += ' | Preço mínimo: R$' + getDecimal(produto.tabela.produto.preco_minimo)
            if(produto.tabela.produto.promocional_marcado == 'S'){
                preco += ' | Preço promocional: R$' + getDecimal(produto.tabela.produto.promocao)
            }
            
            if(override){
                $('#m_preco').val(getDecimal(produto.tabela.produto.preco))
            }
        }

        let fracionavel = null
        if(produto.fracionavel != null){
            fracionavel = produto.fracionavel
        }else{
            fracionavel = produto.unid_prod?produto.unid_prod.fracionavel:null
        }
        
        if(fracionavel == 'S'){
            //$('#m_quantidade').val(Decimal(parseFloat($('#m_quantidade').val().replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_vendas').val()))
            //$('#m_quantidade').val(parseInt($('#m_quantidade').val()))
            //$('#m_quantidade').on('keyup',(e)=>{
            //    let elem = e.currentTarget
            //    elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_vendas').val())
            //});
            $('#m_quantidade').inputmask({
                'alias':          'decimal',
                'groupSeparator': ',',
                'autoGroup':      true, 
                'digits':         $('#decimal_prod_qtde_vendas').val(),
                'digitsOptional': false,
                'placeholder':    '0,00',
                'radixPoint': ','
            });
        }else{
            $('#m_quantidade').off('keyup')
        }
        
        if(produto.codigo != undefined){
            $("#produto_id").val(produto.codigo)
            $('#produto_ref').text(produto.codigo + ' / ' + produto.descricao);
            $('#produto_img').attr('src', api_url+'/produto/foto/' + produto.codigo).show()
            // "De onde veio o preço" e o mínimo ficam em #preco_origem (preco_venda.js); aqui só o produto
            $('#preco_ref').text('');
            precoNoModal({ override, linha: override ? null : linhaEmEdicao, aoAplicar: CalculaValoresProduto });
            if(produto.estoque_real !== undefined && produto.estoque_real !== null && produto.estoque_real !== ''){
                $('#estoque_real_ref').html('Estoque real: ' + produto.estoque_real);
            } else {
                $('#estoque_real_ref').text('');
            }
        }
    }
}

let ultimoModalAberto = null;


$('#produto_btn').on('click', function () {
    ultimoModalAberto = $("#modal-novo_pc"); 
    ultimoModalAberto.modal("hide");

    setTimeout(() => {
        getProdutos();
    }, 100);
});


function getProdutos() {
    $("#modalAddProduct").modal("show");
    $('#datatable-add_product').DataTable().destroy();

    const baseUrlApi = (typeof api_url !== 'undefined' ? api_url : (window.api_url || ''));

    var dt_add = $("#datatable-add_product").DataTable({
        "responsive": true,
        "lengthChange": true,
        "pageLength": 10,
        "lengthMenu": [10, 25, 50, 75, 100],
        "autoWidth": false,
        "ordering": true,
        "language": {
            "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        "columnDefs": [
            { targets: [0], orderable: false, className: 'text-center' },
            { targets: [4], className: 'text-center' },
            { targets: [5], className: 'text-right' }
        ],
        "searching": true,
        "aaSorting": [[2, 'asc']],
        "processing": true,
        "serverSide": true,
        "initComplete": function () {
            let filterInput = $('#datatable-add_product_filter label input');
            filterInput.attr('placeholder', 'Código, descrição, cód. barras, marca...');
            filterInput.focus();
        },
        "ajax": async (data, callback) => {
            let orderCol = data.order && data.order.length ? data.order[0].column : null;
            let orderDir = data.order && data.order.length ? data.order[0].dir : 'asc';
            let orderCampo = 'descricao';
            if (orderCol === 1) orderCampo = 'codigo';
            else if (orderCol === 2) orderCampo = 'descricao';

            var params_get = { 
                offset: data.start, 
                limit: data.length, 
                texto: data.search.value,
                tabela: $('#m_tabela').val() || $('#tabela_id').val(),
                setor: $('#setor_id').val(),
                empresa: $('#filial_id').val(),
                ativo: 'S',
                ordem: JSON.stringify([{ campo: orderCampo, ordem: orderDir }])
            };

            api_get('/produto/', params_get).then(response => {
                const objs = [];
                const produtosList = response.data || [];
                
                $.each(produtosList, function (index, value) {
                    let preco = value.tabela?.produto?.preco ?? 0;

                    let imgHtml = '<img src="' + baseUrlApi + '/produto/foto/' + value.codigo + '" style="width: 44px; height: 44px; object-fit: contain;" class="img-thumbnail" onerror="this.onerror=null; this.src=\'/dist/img/no-image.png\';">';

                    let codHtml = '<b>' + value.codigo + '</b>';
                    if (value.outro_cod && String(value.outro_cod).trim() !== '') {
                        codHtml += '<br><small class="text-muted" title="Cód. Interno">CI: ' + value.outro_cod + '</small>';
                    }
                    if (value.num_fabricante && String(value.num_fabricante).trim() !== '') {
                        codHtml += '<br><small class="text-muted" title="Cód. Barras">CB: ' + value.num_fabricante + '</small>';
                    }

                    let marcaTexto = value.marca_nome || (value.marca ? value.marca.descricao : '') || '-';
                    let estqReal = (value.estoque_real !== undefined && value.estoque_real !== null && value.estoque_real !== '-') 
                        ? value.estoque_real 
                        : (value.estoque !== undefined ? value.estoque : '0');

                    let obj = [];
                    obj.push(imgHtml);
                    obj.push(codHtml);
                    obj.push(value.descricao);
                    obj.push(marcaTexto);
                    obj.push('<span class="badge badge-info p-1 font-weight-normal">' + estqReal + '</span>');
                    obj.push(parseFloat(preco).toFixed(2).replace('.', ','));
                    obj.push(value.unid_prod ? value.unid_prod.fracionavel : '');
                    objs.push(obj);
                });

                var json_data = {
                    "draw": data.draw,
                    "recordsTotal": response.total,
                    "recordsFiltered": response.total,
                    "data": objs
                };

                $('#datatable-add_product').data('produtos-pagina', produtosList);

                callback(json_data);
            });
        }
    });

    $('#datatable-add_product tbody').off('click', 'tr').on('click', 'tr', function () {
        const produtosPagina = $('#datatable-add_product').data('produtos-pagina') || [];
        const rowIndex = dt_add.row(this).index();
        let value = produtosPagina[rowIndex];

        let produto;
        if (value) {
            let preco = value.tabela?.produto?.preco ?? 0;
            let estqReal = (value.estoque_real !== undefined && value.estoque_real !== null && value.estoque_real !== '-') 
                ? value.estoque_real 
                : (value.estoque !== undefined ? value.estoque : '0');

            produto = {
                codigo: value.codigo,
                descricao: value.descricao,
                marca: value.marca_nome || (value.marca ? value.marca.descricao : ''),
                estoque_real: estqReal,
                fracionavel: value.unid_prod ? value.unid_prod.fracionavel : '',
                tabela: {
                    produto: {
                        preco: parseFloat(preco) || 0,
                        preco_minimo: 0,
                        promocional_marcado: 'N',
                        promocao: 0
                    }
                }
            };
        } else {
            produto = {
                codigo: this.childNodes[1].innerText.split('\n')[0].trim(),
                descricao: this.childNodes[2].innerText,
                marca: this.childNodes[3].innerText,
                estoque_real: this.childNodes[4].innerText,
                fracionavel: this.childNodes[6].innerText,
                tabela: {
                    produto: {
                        preco: DecimalToFloat(this.childNodes[5].innerText),
                        preco_minimo: 0,
                        promocional_marcado: 'N',
                        promocao: 0
                    }
                }
            };
        }

        $("#descricao\\ desc_prod").val(produto.descricao);

        produtoCarregadoNoModal = String(produto.codigo);
        SetProduto(produto);
        CalculaValoresProduto();

        $("#modalAddProduct").modal("hide");
    });

    $('#modalAddProduct').on('hidden.bs.modal', function () {
        if (ultimoModalAberto) {
            ultimoModalAberto.modal("show");
        }
    });
}


async function modalProdutoSalvar(){
    if (!conferirModal()) {
        Swal.fire({ icon: 'warning', title: 'Abaixo do mínimo', html: $('<div>').text($('#preco_alerta').text()).html() + '<br><br>Reduza o desconto ou peça a liberação do supervisor (botão no aviso do produto).' })
        return
    }
    let item = {
        id: $('#produto_id').val(),
        quantidade: $('#m_quantidade').val(),
        preco: $('#m_preco').val(),
        per_desc: $('#m_per_desc').val(),
        desconto: $('#m_desconto').val(),
        total: $('#m_total').val(),
        ...dadosDaLinha(),
    }

    await ProdutoSalvar(item)
                
    ProdutoTotais()
    Impostos()
    
    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        modalProduto()
    }
}

async function ProdutoSalvar(item){
    if(item.id != ''){
        $("#btnProdutoAdd").html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')
        $('#btnProdutoAdd').attr('disabled', true)
        await api_get('/produto/'+item.id, {}).then(response => {
            if(response.codigo != undefined){
                let pos = $('#position').val()

                if(pos == ''){
                    let sequencia = 1
                    
                    if($('.produto_sequencia').length > 0){
                        sequencia = parseInt($('.produto_sequencia')[$('.produto_sequencia').length-1].innerText) + 1
                    }

                    let tr = $("<tr class='produto_tr' id='"+response.codigo+"'>")
                    
                    tr.append("<td width='60px'><img class='produto_img' src='"+api_url+"/produto/foto/" + response.codigo + "' width='100%'></td>")
                    tr.append($('<td class="produto_sequencia">').text(sequencia))

                    let td = $('<td>')
                    td.append("<span class='produto_span'>"+response.codigo+"</span>")
                    td.append($("<input type='hidden' class='produtos_id'>").val(response.codigo))
                    td.append($("<input type='hidden' class='produtos_seq'>").val(sequencia))
                    td.append($("<input type='hidden' class='produtos_tabela'>").val(item.tabela || ''))
                    td.append($("<input type='hidden' class='produtos_liberacao'>").val(item.liberacao || ''))
                    td.append($("<input type='hidden' class='produtos_liberado'>").val(item.liberado || ''))
                    td.append($("<input type='hidden' class='produtos_item_unid'>").val(item.item_unid || ''))
                    //td.append($("<input type='hidden' class='produtos_qtd'>").val(quantidade.replace('.','').replace(',','.')))
                    //td.append($("<input type='hidden' class='produtos_preco'>").val(preco.replace('.','').replace(',','.')))
                    //td.append($("<input type='hidden' class='produtos_p_desc'>").val(per_desc.replace('.','').replace(',','.')))
                    //td.append($("<input type='hidden' class='produtos_desc'>").val(desconto.replace('.','').replace(',','.')))
                    //td.append($("<input type='hidden' class='produtos_total'>").val(total.replace('.','').replace(',','.')))

                    let html = '<div class="btn-group">'
                    html += '    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">'
                    html += '        <span class="sr-only">Toggle Dropdown</span>'
                    html += '    </button>'
                    html += '    <div class="dropdown-menu" role="menu">'
                    html += '        <a class="dropdown-item editar_produto text-primary" href="javascript:void(0)" id="editar_produto_'+response.codigo+'">Editar</a>'
                    html += '        <a class="dropdown-item impostos_produto text-primary" href="javascript:void(0)" id="impostos_produto_'+response.codigo+'">Impostos</a>'
                    html += '        <a class="dropdown-item remover_produto text-danger" href="javascript:void(0)" id="remover_produto_'+response.codigo+'">Excluir</a>'
                    html += '    </div>'
                    html += '</div>'

                    tr.append(td)
                    tr.append($('<td>').text(response.descricao))
                    tr.append('<td><span class="produtos_qtd">'+item.quantidade+'</span>')
                    tr.append($('<td>').append($("<span class='produtos_unidade'>").text(item.unidade || '')))
                    tr.append('<td><span class="produtos_preco">'+item.preco+'</span>')
                    tr.append('<td><span class="produtos_p_desc">'+item.per_desc+'</span>')
                    tr.append('<td><span class="produtos_desc">'+item.desconto+'</span>')
                    tr.append('<td><span class="produtos_total">'+DecimalInterno(DecimalToFloat(item.total) || 0, 2)+'</span></td>')
                    tr.append($('<td>').append(html))

                    $('#datatable-produtos').append(tr)
                    
                }else{
                    $('.produto_tr')[pos].id = response.codigo
                    $('.produto_img')[pos].src = api_url+"/produto/foto/" + response.codigo
                    $('.produto_span')[pos].innerText = response.codigo
                    item.produto_anterior = $('.produtos_id')[pos].value // a unidade gravada só vale para o mesmo produto
                    $('.produtos_id')[pos].value = response.codigo
                    $('.produtos_qtd')[pos].innerText = item.quantidade
                    $('.produtos_preco')[pos].innerText = item.preco
                    $('.produtos_p_desc')[pos].innerText = item.per_desc
                    $('.produtos_desc')[pos].innerText = item.desconto
                    $('.produtos_total')[pos].innerText = DecimalInterno(DecimalToFloat(item.total) || 0, 2)
                    // Tabela do item e liberação do supervisor (linhas carregadas de um orçamento gravado não tinham os campos)
                    const celula = $($('.produtos_id')[pos]).parent()
                    celula.next().text(response.descricao) // produto trocado na janela: a linha mostrava a descrição do anterior
                    gravarUnidadeNaLinha($($('.produto_tr')[pos]), item)
                    for (const [classe, valor] of [['produtos_tabela', item.tabela], ['produtos_liberacao', item.liberacao], ['produtos_liberado', item.liberado]]) {
                        if (!celula.find('.' + classe).length) celula.append($("<input type='hidden'>").addClass(classe))
                        celula.find('.' + classe).val(valor || '')
                    }
                    $('.editar_produto')[pos].id = "editar_produto_"+response.codigo
                    $('.remover_produto')[pos].id = "remover_produto_"+response.codigo
                }
            }
            
            $("#btnProdutoAdd").html('Adicionar')
            $('#btnProdutoAdd').attr('disabled', false) 
        }) 
    }
}

function ProdutoTotais(loadTotal = true){
    let preco = 0;
    let desconto = 0;
    let quantidade = 0;

    // Telas de venda: desconto do item = quantidade × unitário − total da linha (no checklist a coluna de desconto já é a
    // do item); as demais (ex.: nota de entrada) seguem com o desconto unitário × quantidade
    let produtos_qtd = $('.produtos_qtd');
    if (calculoAtivo()) {
        for (const item of lerItens('produtos')) {
            quantidade += item.quantidade
            preco += item.bruto
            desconto += item.desconto
        }
    } else {
        let produtos_preco = $('.produtos_preco');
        let produtos_desc = $('.produtos_desc');
        for(let i = 0; i < produtos_qtd.length; i++){
            let qtd = DecimalToFloat(produtos_qtd[i].innerText) || 0
            quantidade += qtd
            preco += (DecimalToFloat(produtos_preco[i].innerText) || 0) * qtd
            desconto += (DecimalToFloat(produtos_desc[i].innerText) || 0) * qtd
        }
    }

    let per_desconto_produto = 0
    if(preco > 0){
        per_desconto_produto = desconto/preco*100
    }
    
    $('#produtos_desc').text(DecimalInterno(desconto, 2))
    $('#produtos_total').text(DecimalInterno(preco - desconto, 2))

    $('#qtde_produtos').val(quantidade.toFixed($('#decimal_prod_qtde_vendas').val()).replace('.',','))
    $('#itens_produtos_count').text(produtos_qtd.length)
    $('#total_produtos').val(preco.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#desconto_produto').val(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#per_desconto_produto').val(per_desconto_produto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))

    if(loadTotal){
        TotalGeral()
    }
}

function TotalGeral(){
    // Pedido aprovado (só dados gerais): itens, impostos e total ficam como foram gravados
    if ($('#modo_edicao').val() === 'dados_gerais') return
    const valor = (seletor) => DecimalToFloat($(seletor).val()) || 0

    // Total do cálculo da API (POST /fiscal/impostos: produtos, serviços, IPI, ICMS ST, FCP-ST, ICMS recolhido,
    // retenções, frete, seguro e outras), o mesmo que a API grava em TOTAL_GERAL, + o acréscimo financeiro.
    // Enquanto o cálculo não volta (ou sem "Calcular tributos"), a soma simples, sem impostos.
    let calculado = totalCalculado()
    let semImpostos = valor('#total_produtos') - valor('#desconto_produto') +
        valor('#total_servico') - valor('#desconto_servico') +
        valor('#valor_frete') +
        valor('#valor_seguro') +
        valor('#outras_despesas') +
        // Previsão de viagem CIF: o frete entra no unitário dos produtos ao gravar (general/sales/previsao_viagem.js)
        (window.previsaoViagem ? window.previsaoViagem.freteCif() : 0)
    let total
    if (!calculoAtivo()) {
        // Telas sem o cálculo da API (ex.: nota de entrada): IPI digitado + itens + despesas, como antes
        total = semImpostos + valor('#total_ipi') + valor('#adic_financeiro')
    } else if (calculado !== null) {
        total = calculado + valor('#adic_financeiro')
    } else {
        total = semImpostos + valor('#adic_financeiro')
        agendarImpostos()
    }
    $('#impostos_total').val(DecimalInterno(calculado !== null ? calculado - semImpostos : 0, 2))

    $('#total_geral').val(getDecimal(total))
    $('#total_geral_barra').text(DecimalInterno(total, 2))

    return CalculaValorParcelas()
}

/**
 * Antes de montar o corpo da gravação: se algo mudou no último instante (ex.: desconto geral digitado e "Salvar"
 * clicado em seguida), espera o cálculo dos impostos e, se as parcelas não somam o total, refaz as parcelas — senão a
 * API recusa (422). Parcelas acertadas à mão que já fecham com o total ficam como estão.
 */
async function conferirParcelasAntesDeGravar() {
    if ($('#modo_edicao').val() === 'dados_gerais' || !$('#forma_pagamento_id').val() || !$('.parcelas_valor').length) return
    if (calculoAtivo() && totalCalculado() === null) await Impostos()
    const total = DecimalToFloat($('#total_geral').val()) || 0
    const soma = $('.parcelas_valor').toArray().reduce((t, e) => t + (DecimalToFloat(e.value) || 0), 0)
    if (Math.abs(soma - total) > 0.005) await TotalGeral()
}

function CalculaValorParcelas(start = 0) {
    let formaPagamentoId = $('#forma_pagamento_id').val();

    if (!formaPagamentoId) {
        return Promise.resolve();
    }

    return api_get(`/forma_pagamento/${formaPagamentoId}`, {}).then(formaPagamento => {
        if (!formaPagamento) {
            console.error("Forma de pagamento não encontrada para o ID:", formaPagamentoId);
            return;
        }

        let numParcelas = parseInt(formaPagamento.num_parcelas) || 1;
        let intervalo = parseInt(formaPagamento.intervalo) || 30;
        let diasEntrada = parseInt(formaPagamento.dias_entrada) || 0;

        let total = totalDasParcelas();
        let cobranca_frete = $('#cobranca_frete').val();
        let primeira_parcela = 0;

        let valor_frete = parseFloat($('#valor_frete').val().replace(/\./g, '').replace(',', '.')) || 0;
        let valor_outras_despesas = parseFloat($('#outras_despesas').val().replace(/\./g, '').replace(',', '.')) || 0;
        let valor_seguro = parseFloat($('#valor_seguro').val().replace(/\./g, '').replace(',', '.')) || 0;
        let valor_tributos = (parseFloat($('#total_ipi').val().replace(/\./g, '').replace(',', '.')) || 0) +
                             (parseFloat($('#valor_icms_sub').val().replace(/\./g, '').replace(',', '.')) || 0);

        // Aplica a regra de cobrança dos adicionais na primeira parcela
        if (cobranca_frete == 0) {
            total -= (valor_frete + valor_outras_despesas + valor_seguro + valor_tributos);
            primeira_parcela = valor_frete + valor_outras_despesas + valor_seguro + valor_tributos;
        } else if (cobranca_frete == 2) {
            total -= valor_frete;
            primeira_parcela = valor_frete;
        } else if (cobranca_frete == 3) {
            total -= valor_outras_despesas;
            primeira_parcela = valor_outras_despesas;
        } else if (cobranca_frete == 4) {
            total -= valor_seguro;
            primeira_parcela = valor_seguro;
        } else if (cobranca_frete == 5) {
            total -= valor_tributos;
            primeira_parcela = valor_tributos;
        }

        if (start < numParcelas) {
            // Parcela é valor monetário: sempre em centavos, independente da precisão de preço unitário da empresa
            const casas = 2;
            const fator = Math.pow(10, casas);
            const arredonda = (v) => Math.round(v * fator) / fator;
            const formata = (v) => v.toFixed(casas).replace('.', ',');

            // A última parcela absorve a diferença de arredondamento para a soma bater com o total
            const distribuir = (valorTotal, inicio) => {
                const quantidade = numParcelas - inicio;
                const valorParcela = arredonda(valorTotal / quantidade);
                let acumulado = 0;
                for (let i = inicio; i < numParcelas; i++) {
                    let parcelaValor = (i === numParcelas - 1) ? arredonda(valorTotal - acumulado) : valorParcela;
                    acumulado += parcelaValor;
                    $('#valor_parcela_' + i).val(formata(parcelaValor));
                }
            };

            if (start > 0) {
                let fixos = 0;
                for (let i = 0; i < start; i++) {
                    fixos += DecimalToFloat($('#valor_parcela_' + i).val()) || 0;
                }
                distribuir(total + primeira_parcela - fixos, start);
            } else {
                distribuir(total, 0);
                if (primeira_parcela) {
                    let primeira = (DecimalToFloat($('#valor_parcela_0').val()) || 0) + primeira_parcela;
                    $('#valor_parcela_0').val(formata(arredonda(primeira)));
                }
            }
        }
    }).catch(error => {
        console.error("Erro ao buscar forma de pagamento:", error);
    });
}

function modalPadronizado(id = null){
    if(id != null){
        let pos = null
        for(let i = 0; i < $('.produtos_id').length; i++){
            if($('.produtos_id')[i].value == id){
                pos = i
                break
            }
        }

        let prod_id = $('.produtos_id')[pos].value
        let prod_seq = $('.produtos_seq')[pos].value
        let prod_qtd = $('.produtos_qtd')[pos].innerText
        let prod_preco = $('.produtos_preco')[pos].innerText
        let prod_desc = $('.produtos_desc')[pos].innerText
        let prod_total = $('.produtos_total')[pos].innerText

        $('#produto_ref').text('')
        $('#preco_ref').text('')
        $('#produto_id').val(prod_id)
        //$('#m_quantidade').val(parseFloat(prod_qtd).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#m_quantidade').val(parseInt(prod_qtd))
        $('#m_preco').val(prod_preco)
        $('#m_per_desc').val(0)
        $('#m_desconto').val(prod_desc)
        $('#m_total').val(prod_total)

        $('#position').val(pos)
        // Tabela do item e liberação do supervisor guardadas na linha (preco_venda.js)
        limparUnidade()
        const trEdicao = $($('.produto_tr')[pos])
        linhaEmEdicao = { tabela: trEdicao.find('.produtos_tabela').val() || '', itemUnid: trEdicao.find('.produtos_item_unid').val() || '', liberacao: trEdicao.find('.produtos_liberacao').val() || '', liberado: trEdicao.find('.produtos_liberado').val() || '' }
        produtoCarregadoNoModal = String(prod_id)
        $('#preco_origem').empty(); $('#preco_alerta').hide().empty()
        
        GetProdutoId(false)
        
        $('#modal-produto').modal('show')
    }else{
        $('#padronizado_id').val('')
        $('#mp_quantidade').val(1)

        $('#padronizado_ref').text('')
        $('#mp_preco_ref').text('')

        // $('#mp_preco').val(0)
        // $('#mp_per_desc').val(0)
        // $('#mp_desconto').val(0)
        // $('#mp_total').val(0)
        
        $('#position').val('')
        
        $('#modal-padronizado').modal('show')

        $('#modal-padronizado').on('shown.bs.modal', function () {
            $('#padronizado_id').focus();
        })
    }

    // $("#m_tabela").val($('#tabela_id').val());
    // $("#tabela_ref").text($('#tabela').text());

}

function GetPadronizadoId() {
    $('#padronizado_spin').show()
    if($('#forma_pagamento_id').val() != ''){
        api_get('/padronizado/'+$('#padronizado_id').val(), {}).then(response => {
            $('#padronizado_spin').hide()
            
            if(response != null){
                $('#padronizado_ref').text(response.descricao);
                $('#mp_preco_ref').text('R$ '+getDecimal(response.valor_total));
                $('#padronizado_p').text('')
            }else{
                $('#padronizado_id').val('')
                $('#mp_preco_ref').text('')
                $('#padronizado_p').text('Padronizado não encontrado')
            }
        })
    }else{
        $('#padronizado_ref').text('')
        $('#mp_preco_ref').text('')
    }
    //$('#padronizado_spin').hide()
}

function getPadronizados() {
    $( "#modalAddPadronizado" ).modal( "show" );
    $('#datatable-add_padronizado').DataTable().destroy();
    
    // if($('#m_tabela').val() != ''){
    //     headers.body = { tabela: $('#m_tabela').val() }
    // }
    
    var dt_add = $("#datatable-add_padronizado").DataTable({
        "responsive": true, 
        "lengthChange": true, 
        "pageLength" : 10,
        "lengthMenu": [ 10, 25, 50, 75, 100 ],
        "autoWidth": false,
        "ordering": true,
        "language": {
            "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        'columnDefs': [
            { "responsivePriority": 1, "targets": 1 },
            { "responsivePriority": 2, "targets": 2 },
            //{ "responsivePriority": 3, "targets": 3 }
        ],
        "searching": true,
        "aaSorting": [ [1,'asc'] ],
        "processing": true,
        "serverSide": true,
        "initComplete": function () {
            $('#datatable-add_padronizado_filter label input').focus();
        },
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if(data.order[0].column == 0)
                column_to_order = "codigo";
            if(data.order[0].column == 1)
                column_to_order = "descricao";
            if(data.order[0].column == 2)
                column_to_order = "preco";

            var params_get = {
                prod_serv: 'P',
                ativo: 'S'
            };

            api_get('/padronizado/', params_get).then(response => {
                const objs = [];
                
                $.each(response.data, function (index, value) {
                    // let preco = null
                    // if(value.tabela != undefined){
                    //     preco = value.tabela.produto.preco
                    // }

                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.descricao);
                    obj.push(getDecimal(value.valor_total));
                    objs.push(obj);
                });
                var json_data = {
                    "draw"        : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"        : objs
                };
                
                callback(json_data);
            })
        }
    });
    
    $('#datatable-add_padronizado tbody').on('click', 'tr', function () {
    //     $("#m_desconto").val(0);

    //     let produto = {
    //         codigo: this.childNodes[0].innerText,
    //         descricao: this.childNodes[1].innerText,
    //         tabela: {
    //             produto: {
    //                 preco: this.childNodes[3].innerText,
    //                 preco_minimo: 0,
    //                 promocional_marcado: 'N',
    //                 promocao: 0
    //             }
    //         }
    //     }
        SetPadronizado(this.childNodes)
    //     // CalculaValoresProduto()
        $( "#modalAddPadronizado" ).modal( "hide" );
    });

}

function SetPadronizado(padronizado){
    $("#padronizado_id").val(padronizado[0].innerText);
    $("#padronizado_ref").text(padronizado[1].innerText);
    $("#mp_preco").val(padronizado[2].innerText);
    $("#mp_preco_ref").text('R$ '+padronizado[2].innerText);
    
}

function modalPadronizadoSalvar(){

    $("#btnPadronizadoAdd").html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')
    $('#btnPadronizadoAdd').attr('disabled', true)  

    api_get('/padronizado/'+$('#padronizado_id').val(), {}).then(async response => {
        for(let i = 0; i < response.itens.length; i++){
            let mp_quantidade = $('#mp_quantidade').val().replace('.','').replace(',','.')
            let per_desc = response.itens[i].valor_desconto / response.itens[i].valor_total * 100

            let item = {
                id: response.itens[i].produto.codigo,
                quantidade: getDecimal(response.itens[i].quantidade * mp_quantidade),
                preco: getDecimal(response.itens[i].valor_unitario),
                per_desc: getDecimal(per_desc),
                desconto: getDecimal(response.itens[i].valor_desconto),
                total: getDecimal(response.itens[i].valor_total * mp_quantidade),
            }

            await ProdutoSalvar(item)
        }

        ProdutoTotais()
        Impostos()

        $("#btnPadronizadoAdd").html('Adicionar')
        $('#btnPadronizadoAdd').attr('disabled', false)  
    })

    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        modalPadronizado()
    }
}

function produtoRemove(id){
    let strct = id.split('_')
    $('#'+strct[strct.length-1]).remove()
    ProdutoTotais()
}

function modalServico(id = null){
    if(id != null){
        let pos = null
        for(let i = 0; i < $('.servicos_seq').length; i++){
            if($('.servicos_seq')[i].value == id){
                pos = i
                break
            }
        }
        
        let serv_id = $('.servicos_id')[pos] ? ($('.servicos_id')[pos].value || $('.servicos_id')[pos].innerText) : ''
        let serv_seq = $('.servicos_seq')[pos] ? ($('.servicos_seq')[pos].value || $('.servicos_seq')[pos].innerText) : ''
        let serv_qtd = $('.servicos_qtd')[pos] ? $('.servicos_qtd')[pos].innerText : '1'
        let serv_preco = $('.servicos_preco')[pos] ? $('.servicos_preco')[pos].innerText : '0'
        let serv_desc = $('.servicos_desc')[pos] ? $('.servicos_desc')[pos].innerText : '0'
        let serv_total = $('.servicos_total')[pos] ? $('.servicos_total')[pos].innerText : '0'

        $('#servico_id').val(serv_id)
        GetServicoId(false)

        $('#servico_ref').text('')
        $('#servico_preco_ref').text('')
        let qtdParsed = parseFloat(serv_qtd.replace(/\./g, '').replace(',', '.')) || 0
        let decQtde = $('#decimal_prod_qtde_vendas').val() || 2
        $('#m_servico_qtd').val(qtdParsed.toFixed(decQtde).replace('.',','))
        $('#m_servico_preco').val(serv_preco)
        $('#m_servico_per_desc').val($('.servicos_p_desc')[pos] ? $('.servicos_p_desc')[pos].innerText : 0)
        $('#m_servico_desconto').val(serv_desc)
        $('#m_servico_total').val(serv_total)

        $('#position').val(pos)

        $('#modal-servico').modal('show')
    }else{
        $('#position').val('')

        $('#servico_id').val('')
        $('#m_servico_qtd').val('1,00')
        $('#m_servico_preco').val('')
        $('#m_servico_per_desc').val('0,00')
        $('#m_servico_desconto').val('0,00')
        $('#m_servico_total').val('')
        $('#servico_ref').text('')
        $('#servico_preco_ref').text('')
        
        $('#modal-servico').modal('show')

        $('#modal-servico').on('shown.bs.modal', function () {
            $('#servico_id').focus();
        })
    }
}

function modalServicoSalvar(){
    let id = $('#servico_id').val()
    let quantidade = $('#m_servico_qtd').val()
    let preco = $('#m_servico_preco').val()
    let per_desc = $('#m_servico_per_desc').val()
    let desconto = $('#m_servico_desconto').val()
    let total = $('#m_servico_total').val()

    if(id != ''){
        $("#btnServicoAdd").html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')
        $('#btnServicoAdd').attr('disabled', true)
        api_get('/servico/'+encodeURIComponent(id), {}).then(response => {
            if(response && response.codigo != undefined){
                let pos = $('#position').val()
                let descServico = response.aplicacao || response.descricao || response.nome || ''
                if(pos == ''){
                    let sequencia = 1
                    if($('.servico_sequencia').length > 0){
                        sequencia = parseInt($('.servico_sequencia')[$('.servico_sequencia').length-1].innerText) + 1
                    } else if($('.servicos_seq').length > 0) {
                        let maxSeq = 0
                        $('.servicos_seq').each(function() {
                            let val = parseInt($(this).val()) || 0
                            if(val > maxSeq) maxSeq = val
                        })
                        sequencia = maxSeq + 1
                    }

                    if ($('#lista-servicos').length > 0) {
                        let html = "<li class='list-group-item p-3 mb-2 shadow-sm rounded border servico_tr' id='" + sequencia + "' style='background: #fff;'>";
                        html += "    <input type='hidden' class='servicos_id' value='" + response.codigo + "'>";
                        html += "    <input type='hidden' class='servicos_seq' value='" + sequencia + "'>";

                        html += "    <div class='d-flex align-items-start justify-content-between'>";
                        html += "        <div class='d-flex align-items-start' style='gap: 12px; flex: 1; min-width: 0; margin-right: 8px;'>";
                        html += "            <div class='d-flex align-items-center justify-content-center bg-light text-secondary rounded flex-shrink-0 border' style='width: 60px; height: 60px; border-radius: 8px;'>";
                        html += "                <i class='fas fa-tools fa-2x text-secondary'></i>";
                        html += "            </div>";
                        html += "            <div style='flex: 1; min-width: 0;'>";
                        html += "                <div class='text-muted small'>Cód: <span class='servico_cod_span font-weight-bold text-dark'>" + response.codigo + "</span></div>";
                        html += "                <div class='font-weight-bold servico_desc_span' style='font-size: 0.95rem; line-height: 1.3; word-break: break-word; overflow-wrap: break-word; white-space: normal;'>" + descServico + "</div>";
                        html += "                <div class='mt-1 d-flex flex-wrap align-items-center' style='gap: 4px;'>";
                        html += "                    <span class='badge badge-light border text-muted px-2 py-1' style='font-size: 0.75rem;'>Seq: <b class='servico_sequencia'>" + sequencia + "</b></span>";
                        html += "                </div>";
                        html += "            </div>";
                        html += "        </div>";

                        html += "        <div class='dropdown'>";
                        html += "            <button type='button' class='btn btn-sm btn-light text-muted border-0 shadow-none' data-toggle='dropdown' aria-haspopup='true' aria-expanded='false' style='padding: 4px 8px;'>";
                        html += "                <i class='fas fa-ellipsis-v'></i>";
                        html += "            </button>";
                        html += "            <div class='dropdown-menu dropdown-menu-right shadow-sm border' role='menu'>";
                        html += "                <a class='dropdown-item editar_servico text-primary' href='javascript:void(0)' id='editar_servico_" + sequencia + "'><i class='fas fa-edit mr-2'></i>Editar</a>";
                        html += "                <div class='dropdown-divider my-1'></div>";
                        html += "                <a class='dropdown-item remover_servico text-danger' href='javascript:void(0)' id='remover_servico_" + sequencia + "'><i class='fas fa-trash-alt mr-2'></i>Excluir</a>";
                        html += "            </div>";
                        html += "        </div>";
                        html += "    </div>";

                        html += "    <hr class='my-2' style='border-top: 1px dashed #e9ecef;'>";

                        html += "    <div class='row text-center no-gutters pt-1'>";
                        html += "        <div class='col-3 border-right pr-1'>";
                        html += "            <span class='text-muted d-block small' style='font-size: 0.75rem;'>Qtd</span>";
                        html += "            <span class='font-weight-bold text-dark servicos_qtd' style='font-size: 0.85rem;'>" + quantidade + "</span>";
                        html += "        </div>";
                        html += "        <div class='col-3 border-right px-1'>";
                        html += "            <span class='text-muted d-block small' style='font-size: 0.75rem;'>Unitário</span>";
                        html += "            <span class='servicos_preco' style='font-size: 0.85rem;'>" + preco + "</span>";
                        html += "        </div>";
                        html += "        <div class='col-3 border-right px-1' style='overflow: hidden;'>";
                        html += "            <span class='text-muted d-block small text-truncate' style='font-size: 0.75rem;'>Desc.</span>";
                        html += "            <span class='text-danger d-block' style='font-size: 0.82rem; line-height: 1.2;'>";
                        html += "                <span class='servicos_desc font-weight-bold d-block text-truncate'>" + desconto + "</span>";
                        html += "                <span class='d-block text-muted text-truncate' style='font-size: 0.72rem;'>(<span class='servicos_p_desc'>" + per_desc + "</span>%)</span>";
                        html += "            </span>";
                        html += "        </div>";
                        html += "        <div class='col-3 pl-1'>";
                        html += "            <span class='text-muted d-block small' style='font-size: 0.75rem;'>Total</span>";
                        html += "            <span class='font-weight-bold text-success servicos_total' style='font-size: 0.9rem;'>" + total + "</span>";
                        html += "        </div>";
                        html += "    </div>";
                        html += "</li>";

                        $('#lista-servicos').append(html);
                        $('#total_servicos_div').show();
                    } else {
                        let tr = $("<tr class='servico_tr' id='"+sequencia+"'>")
                        tr.append($('<td class="servico_sequencia">').text(sequencia))
                        let td = $('<td>').text(response.codigo)
                        td.append($("<input type='hidden' class='servicos_id'>").val(response.codigo))
                        td.append($("<input type='hidden' class='servicos_seq'>").val(sequencia))
                        
                        let html = '<div class="btn-group">'
                        html += '    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">'
                        html += '        <span class="sr-only">Toggle Dropdown</span>'
                        html += '    </button>'
                        html += '    <div class="dropdown-menu" role="menu">'
                        html += '        <a class="dropdown-item editar_servico text-primary" href="javascript:void(0)" id="editar_servico_'+sequencia+'"><i class="fas fa-edit mr-2"></i>Editar</a>'
                        html += '        <a class="dropdown-item remover_servico text-danger" href="javascript:void(0)" id="remover_servico_'+sequencia+'"><i class="fas fa-trash-alt mr-2"></i>Excluir</a>'
                        html += '    </div>'
                        html += '</div>'

                        tr.append(td)
                        tr.append($('<td>').text(descServico))
                        tr.append('<td><span class="servicos_qtd">'+quantidade+'</span></td>')
                        tr.append('<td><span class="servicos_preco">'+preco+'</span></td>')
                        tr.append('<td><span class="servicos_p_desc">'+per_desc+'</span></td>')
                        tr.append('<td><span class="servicos_desc">'+desconto+'</span></td>')
                        tr.append('<td><span class="servicos_total">'+total+'</span></td>')
                        tr.append($('<td>').append(html))

                        $('#datatable-servicos').append(tr)
                    }
                    $('#modal-servico').modal('hide')
                } else {
                    let elItem = $('.servico_tr').eq(pos)
                    elItem.find('.servicos_id').val(response.codigo)
                    elItem.find('.servico_cod_span').text(response.codigo)
                    elItem.find('.servico_desc_span').removeClass('text-truncate').css({ 'word-break': 'break-word', 'overflow-wrap': 'break-word', 'white-space': 'normal' }).text(descServico)

                    $('.servicos_qtd')[pos].innerText = quantidade
                    $('.servicos_preco')[pos].innerText = preco
                    if ($('.servicos_p_desc')[pos]) {
                        $('.servicos_p_desc')[pos].innerText = per_desc
                    }
                    $('.servicos_desc')[pos].innerText = desconto
                    $('.servicos_total')[pos].innerText = total

                    $('#modal-servico').modal('hide')
                }

                ServicoTotais()
            }

            $("#btnServicoAdd").html('Adicionar')
            $('#btnServicoAdd').attr('disabled', false)
        })
    }
}

function GetServicoId(override = true){
    let params = {
        ativo: 'S'
    }
    
    $('#servico_spin').show()
    api_get('/servico/'+$('#servico_id').val(), params).then(response => {
        $('#servico_spin').hide()
        
        if(response != null){
            SetServico(response, override)
            $('#servico_p').text('')

            // Edição (override = false): o preço digitado fica e o recálculo parte do desconto em R$ da linha
            CalculaValoresServico(override ? null : 'desconto')
        }else{
            $('#servico_id').val('')
            $('#m_servico_qtd').val(1)
            $('#m_servico_preco').val('')
            $('#m_servico_per_desc').val('')
            $('#m_servico_desconto').val('')
            $('#m_servico_total').val('')
            $('#servico_ref').text('')
            $('#servico_preco_ref').text('')
            $('#servico_p').text('Serviço não encontrado')
        }
    })
}

function getServicos() {
    $( "#modalAddServico" ).modal( "show" );
    $('#datatable-add_servico').DataTable().destroy();
    
    var dt_add = $("#datatable-add_servico").DataTable({
        "responsive": true, 
        "lengthChange": true, 
        "pageLength" : 10,
        "lengthMenu": [ 10, 25, 50, 75, 100 ],
        "autoWidth": false,
        "ordering": true,
        "language": {
            "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        'columnDefs': [
            { "responsivePriority": 1, "targets": 1 },
            { "responsivePriority": 2, "targets": 2 },
            { "responsivePriority": 3, "targets": 3 }
        ],
        "searching": true,
        "aaSorting": [ [1,'asc'] ],
        "processing": true,
        "serverSide": true,
        "initComplete": function () {
            $('#datatable-add_servico_filter label input').focus();
        },
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if(data.order[0].column == 0)
                column_to_order = "codigo";
            if(data.order[0].column == 1)
                column_to_order = "aplicacao";
            if(data.order[0].column == 2)
                column_to_order = "tipo_serv";
            if(data.order[0].column == 3)
                column_to_order = "valor";

            var params_get = {
                ativo: 'S'
            };

            api_get('/servico/', params_get).then(response => {
                const objs = [];
                
                $.each(response.data, function (index, value) {
                    let preco = null
                    if(value.tabela != undefined){
                        preco = value.tabela.produto.preco
                    }

                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.aplicacao);
                    obj.push(value.tipo_serv);
                    obj.push(value.valor);
                    objs.push(obj);
                });
                var json_data = {
                    "draw"        : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"        : objs
                };
                
                callback(json_data);
            })
        }
    });

    $('#datatable-add_servico tbody').on('click', 'tr', function () {
        $("#m_servico_desconto").val(0);
        let servico = {
            codigo: this.childNodes[0].innerText,
            aplicacao: this.childNodes[1].innerText,
            valor: this.childNodes[3].innerText,
        }
        SetServico(servico)
        CalculaValoresServico()
        $( "#modalAddServico" ).modal( "hide" );
    });

}

function SetServico(servico, override = true){
    if(servico != undefined){
        if(servico.codigo != undefined){
            const valor = parseFloat(servico.valor) || 0 // valor do cadastro (API: "750.00")
            if(override){
                // Preço do cadastro do serviço (antes ficava zerado); acréscimo/desconto do cliente e da forma: etapa de preços
                $('#m_servico_preco').val(getDecimal(valor))
                $('#m_servico_per_desc').val(0)
                $('#m_servico_desconto').val(0)
                $("#servico_id").val(servico.codigo)
            }
            $('#servico_ref').text(servico.codigo + ' / ' + servico.aplicacao);
            $('#servico_preco_ref').text('Preço: R$ ' + DecimalInterno(valor, 2));
        }
    }
}

function CalculaValoresServico(campo = null){
    let quantidade = DecimalToFloat($('#m_servico_qtd').val()) || 0
    let preco = DecimalToFloat($('#m_servico_preco').val()) || 0
    let per_desc = DecimalToFloat($('#m_servico_per_desc').val()) || 0
    let desconto = DecimalToFloat($('#m_servico_desconto').val()) || 0
    let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
    
    if(campo == 'desconto'){
        per_desc = preco > 0 ? desconto/preco*100 : 0
        $('#m_servico_per_desc').val(DecimalInterno(per_desc, 2))
    }

    if(per_desc > desc_max){
        per_desc = desc_max
        $('#m_servico_per_desc').val(DecimalInterno(per_desc, $('#decimal_prod_unit_vendas').val()))
    }
    desconto = (per_desc / 100 * preco) || 0
    
    $('#m_servico_desconto').val(DecimalInterno(desconto, $('#decimal_prod_unit_vendas').val()))
    $('#m_servico_total').val(DecimalInterno((preco - parseFloat(desconto)) * quantidade, $('#decimal_prod_unit_vendas').val()))
}

function servicoRemove(id){
    let strct = id.split('_')
    $('#'+strct[strct.length-1]).remove()
    ServicoTotais()
}

function ServicoTotais(loadTotal = true){
    let preco = 0;
    let desconto = 0;
    let quantidade = 0;

    let servicos_qtd = $('.servicos_qtd');
    if (calculoAtivo()) {
        for (const item of lerItens('servicos')) {
            quantidade += item.quantidade
            preco += item.bruto
            desconto += item.desconto
        }
    } else {
        let servicos_preco = $('.servicos_preco');
        let servicos_desc = $('.servicos_desc');
        for(let i = 0; i < servicos_qtd.length; i++){
            let qtd = DecimalToFloat(servicos_qtd[i].innerText) || 0
            quantidade += qtd
            preco += (DecimalToFloat(servicos_preco[i] && servicos_preco[i].innerText) || 0) * qtd
            desconto += (DecimalToFloat(servicos_desc[i] && servicos_desc[i].innerText) || 0) * qtd
        }
    }

    let per_desconto_servico = 0;
    if(preco > 0){
        per_desconto_servico = desconto/preco*100;
    }
    
    $('#servicos_desc').text(DecimalInterno(desconto, 2));
    $('#servicos_total').text(DecimalInterno(preco - desconto, 2));
    $('#itens_servicos_count').text(servicos_qtd.length);

    if ($('#total_servicos_lista').length > 0) {
        $('#total_servicos_lista').html('R$ <span id="servicos_total">' + getDecimal(preco - desconto) + '</span>');
    }
    if ($('#total_servicos_div').length > 0) {
        if ($('.servicos_seq').length > 0) {
            $('#total_servicos_div').show();
        } else {
            $('#total_servicos_div').hide();
        }
    }

    $('#qtde_servicos').val(quantidade.toFixed($('#decimal_prod_qtde_vendas').val()).replace('.',','));
    $('#total_servico').val(preco.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','));
    $('#desconto_servico').val(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','));
    $('#per_desconto_servico').val(per_desconto_servico.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','));
    
    if(loadTotal){
        TotalGeral();
    }
}

function GetTransportadoraId(){
    $('#transportadora_spin').show()

    if($('#transportadora_id').val() != ''){
        api_get('/fornecedor/'+$('#transportadora_id').val(), { ativ_empr: 'P' }).then(response => {
            if(response != null){
                $('#transportadora').text(response.nome_fantasia);
                $('#transportadora_p').text('')
            }else{
                $('#transportadora_id').val('')
                $('#transportadora').text('')
                $('#transportadora_p').text('Transportadora não encontrada')
            }
        })
    }else{
        $('#transportadora').text('')
    }

    $('#transportadora_spin').hide()
}

function GetTransportadora() {
    $( "#modal-transportadora" ).modal( "show" );

    $('#datatable-transportadora').DataTable().destroy();
    $("#datatable-transportadora").DataTable({
        "responsive": true, 
        "select": true,
        "columnDefs": [
            { "responsivePriority": 1, "targets": 0 },
            { "responsivePriority": 2, "targets": 1 },
            { "responsivePriority": 3, "targets": 2 }
        ],
        "lengthChange": true, 
        "pageLength" : 10,
        "lengthMenu": [ 10, 25, 50, 75, 100 ],
        "autoWidth": false,
        "ordering": true,
        "language": {
            "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        "searching": true,
        "aaSorting": [ [0,'asc'] ],
        "processing": true,
        "serverSide": true,
        "initComplete": function () {
              $('#datatable-transportadora_filter label input').focus();
        },
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if(data.order[0].column == 0)
                column_to_order = "codigo";
            if(data.order[0].column == 1)
                column_to_order = "razao_social";
            if(data.order[0].column == 2)
                column_to_order = "nome_fantasia";

            var params_get = { 
                offset: data.start, 
                limit: data.length, 
                ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                texto: data.search.value,
                ativ_empr: 'P'
            };

            api_get('/fornecedor', params_get).then(response => {
                const objs = [];
                
                $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.razao_social);
                    obj.push(value.nome_fantasia);
                    objs.push(obj);
                });

                var json_data = {
                    "draw"        : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"        : objs
                };
                
                callback(json_data);
            })
        }
    });

    $('#datatable-transportadora tbody').on('click', 'tr', function () {
        $("#transportadora_id").val(this.childNodes[0].innerText);
        $("#transportadora").text(this.childNodes[0].innerText + " / s" + this.childNodes[2].innerText);
        $( "#modal-transportadora" ).modal( "hide" );
    });
}

function GetMarketplaceId(){
    $('#intermediador_marketplace_spin').show()
    if($('#intermediador_marketplace_id').val() != ''){
        api_get('/fornecedor/'+$('#intermediador_marketplace_id').val(), { ativo: 'S' }).then(response => {
            $('#intermediador_marketplacespin').hide()
            
            if(response != null){
                $('#intermediador_marketplace').text(response.nome_fantasia);
                $('#intermediador_marketplace_p').text('')
            }else{
                $('#intermediador_marketplace_id').val('')
                $('#intermediador_marketplace').text('')
                $('#intermediador_marketplace_p').text('Marketplace não encontrado')
            }
        })
    }else{
        $('#intermediador_marketplace').text('')
    }
    $('#intermediador_marketplace_spin').hide()
}

function GetMarketplace() {
    $( "#modal-marketplace" ).modal( "show" );

    $('#datatable-marketplace').DataTable().destroy();
    dtFornecedor(true, "#datatable-marketplace");
    
    $('#datatable-marketplace tbody').on('click', 'tr', function () {
        $("#intermediador_marketplace_id").val(this.childNodes[0].innerText);
        $("#intermediador_marketplace").text(this.childNodes[0].innerText + " / " + this.childNodes[2].innerText);
        $( "#modal-marketplace" ).modal( "hide" );
    });
}

function GetInterPagamentoId(){
    $('#intermediador_pagamento_spin').show()
    api_get('/fornecedor/'+$('#intermediador_pagamento_id').val(), { ativo: 'S' }).then(response => {
        $('#intermediador_pagamento_spin').hide()
        
        if(response != null){
            $('#intermediador_pagamento').text(response.nome_fantasia);
            $('#intermediador_pagamento_p').text('')
        }else{
            $('#intermediador_pagamento_id').val('')
            $('#intermediador_pagamento').text('')
            $('#intermediador_pagamento_p').text('Marketplace não encontrado')
        }
    })
}

function GetInterPagamento() {
    $( "#modal-inter_pagamento" ).modal( "show" );

    $('#datatable-inter_pagamento').DataTable().destroy();
    dtFornecedor(true, "#datatable-inter_pagamento");
    
    $('#datatable-inter_pagamento tbody').on('click', 'tr', function () {
        $("#intermediador_pagamento_id").val(this.childNodes[0].innerText);
        $("#intermediador_pagamento").text(this.childNodes[0].innerText + " / " + this.childNodes[2].innerText);
        $( "#modal-inter_pagamento" ).modal( "hide" );
    });
}

function GetFormaPagamentoId(regerarParcelas = true){
    $('#forma_pagamento_spin').show()
    if($('#forma_pagamento_id').val() != ''){
        api_get('/forma_pagamento/'+$('#forma_pagamento_id').val(), {}).then(response => {
            $('#forma_pagamento_spin').hide()
            
            if(response != null){
                $('#forma_pagamento').text(response.descricao);
                $('#forma_pagamento_p').text('')
            }else{
                $('#forma_pagamento_id').val('')
                $('#forma_pagamento').text('')
                $('#forma_pagamento_p').text('Forma de pagamento não encontrado')
            }
            if (regerarParcelas) {
                SetParcelas()
            }
        })
    }else{
        $('#forma_pagamento').text('')
    }
    $('#forma_pagamento_spin').hide()
}

function GetFormaPagamento() {
    $( "#modal-forma_pagamento" ).modal( "show" );

    $('#datatable-forma_pagamento').DataTable().destroy();
    dtFormaPagamento(true, "#datatable-forma_pagamento");
    
    
}
$('#datatable-forma_pagamento tbody').on('click', 'tr', function () {
    $("#forma_pagamento_id").val(this.childNodes[0].innerText);
    $("#forma_pagamento").text(this.childNodes[1].innerText);
    $( "#modal-forma_pagamento" ).modal( "hide" );

    SetParcelas()
});

function IndicadorPresenca(){
    if($('#indicador_presenca').val() >= 2){
        $('#intermediador_marketplace_span').show()
        $('#intermediador_pagamentos_span').show()
    }else{
        $('#intermediador_marketplace_span').hide()
        $('#intermediador_pagamentos_span').hide()
    }
}

function FormatarData(data){
    const yyyy = data.getFullYear();
    let mm = data.getMonth() + 1; // Months start at 0!
    let dd = data.getDate()

    if (dd < 10) dd = '0' + dd;
    if (mm < 10) mm = '0' + mm;

    //return dd + '/' + mm + '/' + yyyy;
    return [yyyy,mm,dd].join('-')
}

// Geração das parcelas em andamento: SetParcelas limpa a tabela na hora e só desenha quando a API devolve a forma de
// pagamento; duas chamadas seguidas desenhavam as duas respostas e duplicavam as parcelas (na edição do orçamento este
// arquivo é carregado duas vezes, pelo controller e pelo import de sales_new.js, e cada cópia trata o clique da busca).
// Agora cada resposta limpa a tabela antes de desenhar, e dentro da mesma cópia só a última chamada desenha.
let geracaoParcelas = 0;

/** Total a dividir nas parcelas: o da tela ou, na nota de entrada que parcela só os produtos ou só os serviços, o do atributo. */
function totalDasParcelas() {
    const parte = $('#total_geral').attr('data-total-parcelas');
    if (parte) return Number(parte) || 0;
    return parseFloat($('#total_geral').val().replace(/\./g, '').replace(',', '.')) || 0;
}

function SetParcelas() {
    const geracao = ++geracaoParcelas;
    var tabName = $('#tb_parcelas').prop("tagName");

    $('#tb_parcelas').html(''); // Limpa a tabela/lista

    let formaPagamentoId = $('#forma_pagamento_id').val(); // Obtém o ID da forma de pagamento selecionada

    if (!formaPagamentoId) {
        console.error("ID da forma de pagamento não encontrado.");
        return;
    }

    api_get(`/forma_pagamento/${formaPagamentoId}`, {}).then(formaPagamento => {
        if (geracao !== geracaoParcelas) return; // outra chamada mais nova vai desenhar
        $('#tb_parcelas').html('');
        if (!formaPagamento) {
            console.error("Forma de pagamento não encontrada para o ID:", formaPagamentoId);
            return;
        }

        let numParcelas = parseInt(formaPagamento.num_parcelas) || 1;
        let intervalo = parseInt(formaPagamento.intervalo) || 30;
        let diasEntrada = parseInt(formaPagamento.dias_entrada) || 0;

        let valorTotal = 0;
        if ($('#total_geral').length && $('#total_geral').val()) {
            valorTotal = totalDasParcelas();
        } else {
            valorTotal = parseFloat($('#m_total').val()) || 0;
        }
        let valorParcela = (valorTotal / numParcelas).toFixed(2); // Divide igualmente entre as parcelas

        let data = new Date();
        data.setDate(data.getDate() + diasEntrada); // Ajusta data da primeira parcela

        for (let i = 0; i < numParcelas; i++) {
            let select = "<select id='parcela_tipo_recebimento_" + i + "' class='form-control form-control-sm parcelas_tipo_recebimento'></select>";

            let el;
            if (tabName === 'TBODY') {
                el = $('<tr>');
                el.append('<td><input type=hidden class="parcelas_seq" value=' + (i + 1) + '>' + (i + 1) + '</td>');
                el.append('<td><input id=valor_parcela_' + i + ' class="form-control form-control-sm decimalMoeda parcelas_valor" value="' + valorParcela + '"></td>');
                el.append('<td><input id=parcela_vencimento_' + i + ' type=date class="form-control form-control-sm parcelas_vencimento" value=' + FormatarData(data) + '></td>');
                el.append('<td><span id=parcela_semana_' + i + '>' + semana[data.getDay()] + '</span></td>');
                el.append('<td><span id=parcela_span_' + i + '>' + PrazoParcela(data) + '</span></td>');
                el.append('<td>' + select + '</td>');
            } else {
                let html = '<li class="list-group-item p-3 mb-2 shadow-sm rounded border parcelas_item" style="background: #fff;">';
                html += '<input type="hidden" class="parcelas_seq" value="' + (i + 1) + '">';

                html += '<div class="d-flex align-items-center justify-content-between mb-2">';
                html += '    <span class="badge badge-primary px-2 py-1" style="font-size: 0.82rem; font-weight: 600;">';
                html += '        <i class="fas fa-file-invoice-dollar mr-1"></i> Parcela ' + (i + 1);
                html += '    </span>';
                html += '    <span class="text-muted small">';
                html += '        <i class="far fa-clock mr-1 text-secondary"></i>Prazo: <b id="parcela_span_' + i + '" class="text-dark">' + PrazoParcela(data) + '</b> dias';
                html += '    </span>';
                html += '</div>';

                html += '<div class="form-row">';
                html += '    <div class="col-6">';
                html += '        <label class="small text-muted mb-1 font-weight-bold">Valor</label>';
                html += '        <div class="input-group input-group-sm">';
                html += '            <div class="input-group-prepend"><span class="input-group-text bg-light font-weight-bold">R$</span></div>';
                html += '            <input id="valor_parcela_' + i + '" class="form-control form-control-sm decimalMoeda parcelas_valor font-weight-bold text-dark" value="' + valorParcela + '">';
                html += '        </div>';
                html += '    </div>';
                html += '    <div class="col-6">';
                html += '        <label class="small text-muted mb-1 font-weight-bold">Vencimento</label>';
                html += '        <div class="input-group input-group-sm">';
                html += '            <div class="input-group-prepend"><span class="input-group-text bg-light"><i class="far fa-calendar-alt text-primary"></i></span></div>';
                html += '            <input id="parcela_vencimento_' + i + '" type="date" class="form-control form-control-sm parcelas_vencimento" value="' + FormatarData(data) + '">';
                html += '        </div>';
                html += '    </div>';
                html += '</div>';

                html += '<div class="form-row mt-2 align-items-end">';
                html += '    <div class="col-7">';
                html += '        <label class="small text-muted mb-1 font-weight-bold">Tipo de Recebimento</label>';
                html += '        <div class="input-group input-group-sm">';
                html += '            <div class="input-group-prepend"><span class="input-group-text bg-light"><i class="fas fa-money-check-alt text-secondary"></i></span></div>';
                html += '            ' + select;
                html += '        </div>';
                html += '    </div>';
                html += '    <div class="col-5">';
                html += '        <div class="p-1 px-2 rounded bg-light border text-truncate" style="height: 31px; display: flex; align-items: center;">';
                html += '            <span class="small text-muted text-truncate" style="font-size: 0.78rem;">';
                html += '                <i class="far fa-calendar-check text-info mr-1"></i><span id="parcela_semana_' + i + '" class="font-weight-bold text-dark">' + semana[data.getDay()] + '</span>';
                html += '            </span>';
                html += '        </div>';
                html += '    </div>';
                html += '</div>';

                html += '</li>';
                el = $(html);
            }

            $('#tb_parcelas').append(el);

            // Adiciona intervalo de dias para a próxima parcela (exceto na última)
            if (i < numParcelas - 1) {
                data.setDate(data.getDate() + intervalo);
            }
        }

        CalculaValorParcelas();
        ParcelasEventos();
    }).catch(error => {
        console.error("Erro ao buscar forma de pagamento:", error);
    });
}

let semana = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado']
function PrazoParcela(data, id){
    let dia = data.getDay()+1<=6?data.getDay()+1:0
    $('#parcela_semana_'+id).text(semana[dia])

    let agora = new Date()
    agora.setDate(agora.getDate()-1)
    let prazo = Math.round((data - agora) / (1000 * 60 * 60 * 24))
    let valor = prazo < 0 ? 0 : prazo
    $('#parcela_span_'+id).text(valor)

    return valor
}

async function ParcelasEventos(){
    let tipo_recebimento = await api_get('/tipo_recebimento/', { ativo: 'S', filial: $('#filial_id').val(), cliente: $('#cliente_id').val() })
   
    if(tipo_recebimento != null){
        let parcelas = $('.parcelas_seq')
        // Parcela gravada: o tipo dela; parcela nova: o tipo de recebimento padrão do cliente (data-tipo-recebimento-padrao,
        // preenchido ao escolher o cliente), como o desktop. Sem nenhum, a primeira opção, como antes.
        const padrao = $('#tb_parcelas').attr('data-tipo-recebimento-padrao') || ''
        for(let i = 0; i < parcelas.length; i++){
            let select = ''
            const escolhido = $('#parcela_tp_receb_'+(i+1)).val() || padrao
            for(let x = 0; x < tipo_recebimento.data.length; x++){
                let selected = ''
                if(tipo_recebimento.data[x].codigo == escolhido){
                    selected = ' selected'
                }
                select += "<option value='"+tipo_recebimento.data[x].codigo+"'"+selected+">"+tipo_recebimento.data[x].nome+"</option>"
            }
            $('#parcela_tipo_recebimento_'+i).html(select)


            $('#parcela_vencimento_'+i).on('change',(e)=>{
                PrazoParcela(new Date(e.currentTarget.value), i)
            })
            $('#valor_parcela_'+i).on('change',()=>{
                CalculaValorParcelas(i+1)
            })
        }
    }
}

/**
 * Desconto geral do cabeçalho (produtos e serviços): % ↔ valor, limitado ao desconto máximo e ao total dos itens, com
 * 2 casas. Ao mudar, refaz o total, os impostos e as parcelas (aoMudar = TotalGeral da tela). Antes o % só trocava o
 * valor, sem refazer o total, e a gravação recusava as parcelas (422: "as parcelas somam ... e o total é ...").
 */
function ligarDescontoGeral(aoMudar) {
    const arred2 = (v) => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100
    const ligar = (perc, valor, total) => {
        const calcular = (origem) => {
            const base = DecimalToFloat($(total).val()) || 0
            const maximo = parseFloat(localStorage.getItem('desconto_maximo'))
            let p, d
            if (origem === 'percentual') {
                p = Math.max(DecimalToFloat($(perc).val()) || 0, 0)
                if (p > maximo) p = maximo
                if (p > 100) p = 100
                d = arred2(base * p / 100)
            } else {
                d = Math.min(Math.max(DecimalToFloat($(valor).val()) || 0, 0), base)
                p = base > 0 ? d / base * 100 : 0
                if (p > maximo) { p = maximo; d = arred2(base * p / 100) }
            }
            $(perc).val(DecimalInterno(p, 2))
            $(valor).val(DecimalInterno(d, 2))
            if (aoMudar) aoMudar()
        }
        $(perc).off('change.descontoGeral').on('change.descontoGeral', () => calcular('percentual'))
        $(valor).off('change.descontoGeral').on('change.descontoGeral', () => calcular('valor'))
    }
    ligar('#per_desconto_produto', '#desconto_produto', '#total_produtos')
    ligar('#per_desconto_servico', '#desconto_servico', '#total_servico')
}

function SomaFreteSeguro() {
  let v_frete = parseFloat($('#valor_frete').val().replace('.', '').replace(',', '.'));
  let v_seguro = parseFloat($('#valor_seguro').val().replace('.', '').replace(',', '.'));
  $("#frete_seguro").val(
    (v_frete + v_seguro)
      .toFixed($("#decimal_prod_unit_vendas").val())
      .replace(".", ",")
  );

  TotalGeral();
}

function sincronizarFotosProdutosTabela() {
  if (typeof api_url !== 'undefined') {
    $('.produto_tr').each(function () {
      let prodId = $(this).find('.produtos_id').val() || $(this).attr('id');
      if (prodId) {
        $(this).find('.produto_img').attr('src', api_url + '/produto/foto/' + prodId);
      }
    });
  }
}

$(document).ready(function () {
  sincronizarFotosProdutosTabela();
});
setTimeout(sincronizarFotosProdutosTabela, 300);

definirTotal(TotalGeral)

// Depois de reprecificar os itens (preco_venda.js): totais e impostos de novo
window.aposReprecificar = () => { ProdutoTotais(); Impostos(); };

export { TotalGeral, ProdutoTotais, ServicoTotais, CalculaValorParcelas, SetParcelas, SetProduto, CalculaValoresProduto, ligarDescontoGeral, conferirParcelasAntesDeGravar }