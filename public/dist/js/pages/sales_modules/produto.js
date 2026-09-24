import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

const baseUrlApi = (typeof api_url !== 'undefined' ? api_url : (window.api_url || ''));

function GetProdutoId(){
    $('#produto_spin').show()
    api_get('/produto/'+$('#produto_id').val(), { ativo: 'S' }).then(response => {
        $('#produto_spin').hide()
        
        if(response != null){
            $('#produto').text(response.descricao || response.nome);
            $('#produto_p').text('')
            if (response.codigo) {
                $('#produto_img').attr('src', baseUrlApi + '/produto/foto/' + response.codigo).show();
            }
        }else{
            $('#produto_id').val('')
            $('#produto').text('')
            $('#produto_p').text('Produto não encontrado')
            $('#produto_img').removeAttr('src').hide();
        }
    })
}

function Lista() {
    const isWorkOrderRequest = window.location.pathname.includes('general/sales/work_order');
    
    var params_get = { 
        ...(!isWorkOrderRequest && { tabela: $('#tabela_id').val() }),
        texto: $('#m_busca-addProduto').val(),
        setor: $('#setor_id').val(),
        empresa: $('#filial_id').val()
    }

    api_get('/produto/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            let preco = 0;
            if (!isWorkOrderRequest && r.tabela && r.tabela.produto) {
                preco = r.tabela.produto.preco;
            }
    
            html += '<li class="list-group-item" style="cursor: pointer; overflow: hidden;">'
            html += '    <img src="' + baseUrlApi + '/produto/foto/' + r.codigo + '" class="img-thumbnail float-right ml-2" style="width: 55px; height: 55px; object-fit: contain;" onerror="this.onerror=null; this.src=\'/dist/img/no-image.png\';">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + (r.descricao || r.nome || '') + '</span><br>'
            html += '    <b>Preço:</b> <span>' + preco + '</span><br>'
            if($('#setor_id').val() != "" && $('#filial_id').val() != "")
                html += '    <b>Estoque real:</b> <span>' + r.estoque_real + '</span><br>'
            html += '</li>'
        })
        $('#lista-addProduto').html(html)
    })
}
function GetAddProdutoMobile() {
    // Guarda uma referência ao modal principal (compatível com m_budget e m_work_order)
    const mainModal = $('#modal-produto').length ? $('#modal-produto') : $('#modal-novo_pc');
    
    // Fecha o modal principal de forma limpa
    mainModal.modal('hide');
    
    // Configura o modal de produtos
    $('#modal-addProduto').modal({
        show: true,
        backdrop: 'static',
        keyboard: false
    }).off('shown.bs.modal').on('shown.bs.modal', function() {
        $('#m_busca-addProduto').trigger('focus');
    });
    
    // Carrega a lista de produtos
    Lista();
    
    // Configura a busca
    $('#m_busca-addProduto').off('keyup').on('keyup', function() {
        Lista();
    });

    // Configura a seleção de produto
    $('#lista-addProduto').off('click', 'li').on('click', 'li', function() {
        const lista = GetListSpan(this.childNodes);
        console.log(lista)
        const codigo = lista[0].innerText;
        $("#produto_id").val(codigo);
        $("#produto").text(lista[1].innerText);
        $('[id*="descricao"][id*="desc_prod"]').val(lista[1].innerText);
        $("#m_preco").val(parseFloat(lista[2].innerText).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','));
        
        if (codigo) {
            $('#produto_img').attr('src', baseUrlApi + '/produto/foto/' + codigo).show();
        }
        
        // Fecha o modal de produtos
        $('#modal-addProduto').modal('hide');
        
        // Quando o modal de produtos estiver completamente fechado
        $('#modal-addProduto').one('hidden.bs.modal', function() {
            // Reabre o modal principal
            mainModal.modal({
                show: true,
                backdrop: 'static',
                keyboard: false
            });
            
            // Configura o foco quando o modal principal é reaberto
            mainModal.off('shown.bs.modal').on('shown.bs.modal', function() {
                // Foca no campo de quantidade
                $('#m_quantidade').focus();
                
                // Habilita a rolagem dentro do modal
                $(this).css('overflow-y', 'auto');
            });
        });
        
        CalculaValoresProdutos();
    });
}

function ModalProduto(id = null){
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
        let prod_p_desc = $('.produtos_p_desc')[pos].innerText
        let prod_desc = $('.produtos_desc')[pos].innerText
        let prod_total = $('.produtos_total')[pos].innerText

        $('#produto_ref').text('')
        $('#preco_ref').text('')
        $('#produto_id').val(prod_id)
        //$('#m_quantidade').val(parseFloat(prod_qtd).toFixed($('#decimal_prod_qtde_vendas').val()).replace('.',','))
        $('#m_quantidade').val(parseInt(prod_qtd))
        $('#m_preco').val(prod_preco)
        $('#m_per_desc').val(prod_p_desc)
        $('#m_desconto').val(prod_desc)
        $('#m_total').val(prod_total)

        $('#position').val(pos)
        
        GetProdutoId(false)
        
        if (prod_id) {
            $('#produto_img').attr('src', baseUrlApi + '/produto/foto/' + prod_id).show();
        }
        
        $('#modal-produto').modal('show')
    }else{
        $('#produto_ref').text('')
        $('#preco_ref').text('')
        $('#produto_id').val('')
        $('#produto').text('')
        //$('#m_quantidade').val(parseFloat(1).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#m_quantidade').val(1)
        $('#m_preco').val(0)
        $('#m_per_desc').val(0)
        $('#m_desconto').val(0)
        $('#m_total').val(0)
        $('#position').val('')
        
        $('#produto_img').removeAttr('src').hide();
        
        $('#modal-produto').modal('show')

        $('#modal-produto').on('shown.bs.modal', function () {
            $('#produto_id').focus();
        })
    }

    $("#m_tabela").val($('#tabela_id').val());
    $("#tabela_ref").text($('#tabela').text());
}

function CalculaValoresProdutos(id = null){
    let preco = parseFloat($('#m_preco').val().replaceAll('.','').replaceAll(',','.'));
    let quantidade = parseFloat($('#m_quantidade').val().replaceAll('.','').replaceAll(',','.'));
    let per_desc = parseFloat($('#m_per_desc').val().replaceAll('.','').replaceAll(',','.'));
    let desconto = parseFloat($('#m_desconto').val().replaceAll('.','').replaceAll(',','.'));
    let total = preco * quantidade;

    if (id == 'm_per_desc'){
        desconto = total * per_desc / 100;
        if(desconto == NaN) desconto = 0;
        $('#m_desconto').val(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    }else{
        per_desc = desconto / total * 100;
        if(per_desc == NaN) per_desc = 0;
        $('#m_per_desc').val(per_desc)
    }
    
    total -= desconto;
    
    $('#m_total').val(total.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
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

                    let html = "<li class='list-group-item produto_tr' id='"+response.codigo+"'>"
                    html += "    <input type='hidden' class='produtos_id' value='" + response.codigo + "'>"
                    html += "    <input type='hidden' class='produtos_seq' value='" + sequencia + "'></input>"

                    html += "    <div class='row align-items-center'>"
                    html += "        <div class='col-8 col-sm-9'>"
                    html += "            <b>Código:</b> <span>" + response.codigo + "</span><br>"
                    html += "            <b>Descrição:</b> <span>" + response.descricao + "</span><br>"
                    html += "            <b>Qtd.:</b> <span class='produtos_qtd'>" + item.quantidade + "</span>&nbsp;&nbsp;&nbsp;&nbsp;"
                    html += "            <b>Preço:</b> <span class='produtos_preco'>" + item.preco + "</span><br>"
                    html += "            <b>% desc.:</b> <span class='produtos_p_desc'>" + item.per_desc + "</span>&nbsp;&nbsp;&nbsp;&nbsp;"
                    html += "            <b>Desc.:</b> <span class='produtos_desc'>" + item.desconto + "</span><br>"
                    html += "            <b>Total:</b> <span class='produtos_total'>" + item.total + "</span><br>"
                    html += "        </div>"
                    html += "        <div class='col-4 col-sm-3 text-center'>"
                    html += "            <img class='produto_img img-thumbnail' src='" + baseUrlApi + "/produto/foto/" + response.codigo + "' style='max-height: 70px; max-width: 70px; object-fit: contain;' onerror=\"this.onerror=null; this.src='/dist/img/no-image.png';\">"
                    html += "        </div>"
                    html += "    </div>"

                    html += '    <div class="btn-group mt-2">'
                    html += '        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">'
                    html += '            <span class="sr-only">Toggle Dropdown</span>'
                    html += '        </button>'
                    html += '        <div class="dropdown-menu" role="menu">'
                    html += '            <a class="dropdown-item text-primary" href="javascript:void(0)" id="editar_produto-'+response.codigo+'">Editar</a>'
                    html += '            <a class="dropdown-item text-primary" href="javascript:void(0)" id="impostos_produto-'+response.codigo+'">Impostos</a>'
                    html += '            <a class="dropdown-item text-danger" href="javascript:void(0)" id="remover_produto-'+response.codigo+'">Excluir</a>'
                    html += '        </div>'
                    html += '    </div>'

                    html += "</li>"

                    $('#lista-produtos').append(html)
                    
                }else{
                    $('.produto_tr')[pos].id = response.codigo
                    if ($('.produto_img')[pos]) {
                        $('.produto_img')[pos].src = baseUrlApi + "/produto/foto/" + response.codigo;
                        $('.produto_img')[pos].style.display = '';
                    }
                    $('.produtos_id')[pos].value = response.codigo
                    $('.produtos_qtd')[pos].innerText = item.quantidade
                    $('.produtos_preco')[pos].innerText = item.preco
                    $('.produtos_p_desc')[pos].innerText = item.per_desc
                    $('.produtos_desc')[pos].innerText = item.desconto
                    $('.produtos_total')[pos].innerText = item.total
                }
            }
            
            $("#btnProdutoAdd").html('Adicionar')
            $('#btnProdutoAdd').attr('disabled', false) 
        }) 
    }
}

function ProdutoRemover(id){
    Swal.fire({
        title: "Tem certeza que deseja remover este produto?",
        showCancelButton: true,
        confirmButtonText: "Sim",
        cancelButtonText: `Não`
    }).then((result) => {
        if (result.isConfirmed) {
            $('#'+id).remove()
        }
    });
}

function ProdutoTotais(){
    let qtde = 0;
    let total = 0;
    let produtos = $('.produtos_total')
    let quantidades = $('.produtos_qtd')
    if (produtos.length > 0)
    {
        for (let i = 0; i < quantidades.length; i++)
        {
            qtde += parseFloat(quantidades[i].innerText.replaceAll('.','').replaceAll(',','.'))
        }
        
        for (let i = 0; i < produtos.length; i++)
        {
            total += parseFloat(produtos[i].innerText.replaceAll('.','').replaceAll(',','.'))
        }

        $('#total_produtos_div').show();
        $('#total_produtos_lista').text(total.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))

        $('#qtde_produtos').val(qtde.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#total_produtos').val(total.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    }
    else
    {
        $('#total_produtos_div').hide();
    }
}

async function ModalProdutoSalvar(){
    let item = {
        id: $('#produto_id').val(),
        quantidade: $('#m_quantidade').val(),
        preco: $('#m_preco').val(),
        per_desc: $('#m_per_desc').val(),
        desconto: $('#m_desconto').val(),
        total: $('#m_total').val(),
    }
    
    await ProdutoSalvar(item)
                
    ProdutoTotais()
    // Impostos()
    // TotalGeral()
    
    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        ModalProduto()
    }
}

function TotalGeral(){
    let ipi = $('#total_ipi').val().replace('.','').replace(',','.')
    let frete_seguro = $('#frete_seguro').val().replace('.','').replace(',','.')
    let outras_despesas = $('#outras_despesas').val().replace('.','').replace(',','.')

    let total_produtos = $('#total_produtos').val().replace('.','').replace(',','.') - $('#desconto_produto').val().replace('.','').replace(',','.')
    let total_servicos = $('#total_servico').val().replace('.','').replace(',','.') - $('#desconto_servico').val().replace('.','').replace(',','.')

    let adic_financeiro = $('#adic_financeiro').val().replace('.','').replace(',','.')

    $('#total_geral').val(
        (
            parseFloat(ipi) +
            parseFloat(frete_seguro) + 
            parseFloat(outras_despesas) + 
            parseFloat(total_produtos) + 
            parseFloat(total_servicos) + 
            parseFloat(adic_financeiro)
        ).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',',')
    )

    //CalculaValorParcelas()
}

export {
    GetProdutoId,
    GetAddProdutoMobile,
    ModalProduto,
    ProdutoSalvar,
    CalculaValoresProdutos,
    ProdutoRemover,
    ProdutoTotais,
    ModalProdutoSalvar,
    TotalGeral
}