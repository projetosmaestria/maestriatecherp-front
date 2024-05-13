import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_put } from "../helpers/api/put.js";

import { datatable as dtCliente } from "../general/clients/utils/datatable.js";
import { datatable as dtFilial } from "../param/companies/utils/datatable.js";
import { datatable as dtVendedor } from "../general/collaborators/utils/datatable.js";
import { datatable_sector } from "../purchase/sectors/utils/datatable.js";
import { datatable as dtCentroCusto } from "../financial/costs_center/utils/datatable.js";
import { datatable as dtTipo } from "../general/order_types/utils/datatable.js";
import { datatable as dtFornecedor } from "../general/providers/utils/datatable.js";
import { datatable as dtFormaPagamento } from "../financial/payment_form/utils/datatable.js";


function Decimal(valor, decimal = 2){
    valor += ''
    let tmp = ''

    // filtra apenas números
    let remove_zero = true;
    for(let i = 0; i < valor.length; i++){
        if((remove_zero && valor.charAt(i) != 0) || !remove_zero) {
            remove_zero = false;
            if((valor.charCodeAt(i) >= 48 && valor.charCodeAt(i) <= 58)){
                tmp += valor.charAt(i)
            }
        }
    }
    
    // mantém o mínimo de caracteres, conforme  o decimal
    if(tmp == ''){
        tmp = '0';
    }
    
    if(tmp.length < decimal+1){
        let limit = decimal-tmp.length
        for(let i = 0; i <= limit; i++){
            tmp = '0'+tmp
        }
    }

    // adiciona virgula na antipenultima casa
    let casas_ponto = tmp.length-3-decimal
    if(decimal > 0){
        tmp = tmp.substring(0, tmp.length-decimal)+','+tmp.substring(tmp.length-decimal);
    }

    // // adiciona ponto a cada 3 casas
    // for(let i = tmp.indexOf(',')-3; i > 0; i -= 3){
    //     tmp = tmp.substring(0, i)+'.'+tmp.substring(i)
    // }
    // for(let i = casas_ponto; i > 0; i -= 3){
    //     tmp = tmp.substring(0, i)+'.'+tmp.substring(i);
    // }3578122,22

    return tmp
}

function getDecimal(valor){
    return parseFloat(valor).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',',')
}

function DecimalInterno(valor, decimal = 2){
    return valor.toLocaleString('pt-br', {minimumFractionDigits: decimal, maximumFractionDigits: decimal})
}

function SelectIndicadorPresenca(id){
    if(!$('#indicador_presenca').val() || !$('#cliente_id').val()){
        $('#indicador_presenca').val(id)
    }
    // if($('#cliente_id').val() == ''){
    //     let options = $('#indicador_presenca')[0].children
    //     for(let i = 0; i < options.length; i++){
    //         if(options[i].value == id){
    //             options[i].selected = true
    //         }
    //     }
    // }
}



function GetParametros(){
    api_get('/parametros/', {}).then(response => {
        if(parseFloat(response.desconto_maximo) > 0){
            localStorage.setItem('desconto_maximo', parseFloat(response.desconto_maximo))
            let txt = 'Máximo de ' +response.desconto_maximo+ '%'
            $('.per_desc_max').text(txt.replace('.',','))
        }else{
            localStorage.setItem('desconto_maximo', 100)
        }
    })
}

async function GetEmpresaId(){
    let filial_id = $('#filial_id').val()
    $('#filial_spin').show()

    if(!filial_id){
        await api_get('/empresa/', { ativo: 'S' }).then(response => {
            //GetEmpresaIdData(response.data[0])
            filial_id = response.data[0].codigo
        })
    }
    api_get('/empresa/'+filial_id, { ativo: 'S' }).then(response => {
        GetEmpresaIdData(response)
    })
}

function GetEmpresaIdData(response){
    $('#filial_spin').hide()
    
    if(response != null){
        $('#filial_id').val(response.codigo);
        $('#filial').text(response.razao_social);
        $('#empresa_p').text('')

        $('.parametro_campo').hide()
        response.parametro_campos.map(r=>{
            if(r.ativo == 'S'){
                $('#campo_'+r.campo).show()
            }
        })

        SelectIndicadorPresenca(response.indicador_presenca)
        GetSerie()
        SetEmpresaDecimal(response.codigo)
        Impostos()
    }else{
        $('#filial_id').val('')
        $('#filial').text('')
        $('#empresa_p').text('Empresa não encontrada')
    }
}

function getEmpresa() {
    $( "#modal-empresa" ).modal( "show" );

    $('#datatable-empresa').DataTable().destroy();
    dtFilial(true, "#datatable-empresa");

    $('#datatable-empresa tbody').on('click', 'tr', function () {
        $("#filial_id").val(this.childNodes[0].innerText);
        $("#filial").text(this.childNodes[1].innerText);
        $( "#modal-empresa" ).modal( "hide" );
        GetSerie()
        SetEmpresaDecimal(this.childNodes[0].innerText)
        Impostos()
    });
}

function SetEmpresaDecimal(id){
    api_get('/empresa/'+id, { }).then(response => {
        if(response != null){
            $('#decimal_prod_unit').val(response.decimal_prod_unit)
            $('#decimal_prod_qtde').val(response.decimal_prod_qtde)
            $('#decimal_prod_unit_compras').val(response.decimal_prod_unit_compras)
            $('#decimal_prod_qtde_compras').val(response.decimal_prod_qtde_compras)
            $('#decimal_prod_unit_vendas').val(response.decimal_prod_unit_vendas)
            $('#decimal_prod_qtde_vendas').val(response.decimal_prod_qtde_vendas)
        }
    })
}


function GetClienteId(){
    $('#cliente_spin').show()
    api_get('/cliente/'+$('#cliente_id').val(), { ativo: 'S' }).then(response => {
        $('#cliente_spin').hide()
        
        if(response != null){
            let nome = response.apelido
            if(response.apelido !=  response.nome){
                nome = response.apelido + ' / ' +  response.nome
            }
            $('#cliente').text(nome);
            $('#cliente_p').text('')

            // vendedor
            if(response.vendedor != null){
                $('#vendedor_id').val(response.vendedor.codigo)
                $('#vendedor').text(response.vendedor.nome)
                
                // setor de estoque
                if(response.vendedor.setor_obj != null){
                    $('#setor_id').val(response.vendedor.setor_obj.codigo)
                    $('#setor').text(response.vendedor.setor_obj.nome)
                }

                GetVendedorId()
            }
            
            // indicador de presença
            if(response.indicador_presenca >= 0){
                $('#indicador_presenca').val(response.indicador_presenca)
            }

            // transportadora
            if(response.transportadora != null){
                $('#transportadora_id').val(response.transportadora.codigo)
                $('#transportadora').text(response.transportadora.razao_social)
            }

            // frete
            $('#frete').val(response.frete)
            
            // tabela de preços
            let tabelas_id = []
            if(response.tabelas != null && response.tabelas.length > 0){
                let tabOk = false
                for(let i = 0; i < response.tabelas.length; i++){
                    tabelas_id.push(response.tabelas[i].codigo)

                    if(response.tabelas[i].padrao == 'S' && !tabOk){
                        $('#tabela_id').val(response.tabelas[i].codigo)
                        $('#tabela').text(response.tabelas[i].descricao)
                        tabOk = true
                    }
                }

                if(!tabOk && response.tabelas.length > 0){
                    $('#tabela_id').val(response.tabelas[0].codigo)
                    $('#tabela').text(response.tabelas[0].descricao)
                }
            }else{
                // Carrega tabela padrão
                api_get('/tabela_precos/', { padrao: 'S', ordem: { ordem:'asc' }}).then(tabelas => {
                    tabelas_id.push(tabelas.data[0].codigo)

                    $('#tabela_id').val(tabelas.data[0].codigo)
                    $('#tabela').text(tabelas.data[0].descricao)
                })
            }
            ClienteProdutoTabPreco(tabelas_id)

            // forma de pagamento
            if(response.forma_pagamento != null){
                $('#forma_pagamento_id').val(response.forma_pagamento.codigo)
                $('#forma_pagamento').text(response.forma_pagamento.descricao)
                SetParcelas()
            }

            // tipo de recebimento
            if(response.tipo_recebimento != null){
                $('.parcelas_tipo_recebimento').val(response.tipo_recebimento.codigo)
            }

            SelectIndicadorPresenca(response.indicador_presenca)
            Impostos()
        }else{
            $('#cliente_id').val('')
            $('#cliente').text('')
            $('#cliente_p').text('Cliente não encontrado')
        }
    })
}

function getCliente() {
    $("#modal-cliente").modal( "show" );
    $('#datatable-cliente').DataTable().destroy();
    dtCliente(true, "#datatable-cliente");

    $('#datatable-cliente tbody').on('click', 'tr', function () {
        SetCliente(this.childNodes)
        GetTabelaPrecoId()
        Impostos()
        $( "#modal-cliente" ).modal( "hide" );
    });
}

function SetCliente(data){
    $("#cliente_id").val(data[0].innerText);
    $("#cliente").text(data[3].innerText + ' / ' + data[2].innerText);

    GetClienteId()
}

async function ClienteProdutoTabPreco(tabelas){
    var s = '<div class="spinner-border mt-2"><span class="sr-only">Loading...</span></div>';
    $('#datatable-produtos').append('<div class="overlay-spinner text-center">' + s + '</div>');

    let remover = []

    let produtos = $('.produtos_id')
    for(let i = 0; i < produtos.length; i++){
        let tab_prod = []
        let prod = await api_get('/produto/'+produtos[i].value, {})
        
        // tabela padrão
        tab_prod.push(prod.tabela.codigo)
        
        // tabelas relacionadas
        for(let x = 0; x < prod.tabelas.length; x++){
            tab_prod.push(prod.tabelas[x].codigo)
        }
        
        const set1 = new Set(tabelas);
        const commonItems = tab_prod.filter(item => set1.has(item));
        
        if(commonItems.length == 0){
            remover.push(prod.codigo)
        }
    }
    
    if(remover.length > 0){
        //sweetalert informando que os produtos serão removidos
        Swal.fire({
            title: "Remoção de produtos",
            text: "Os produtos que não possuem a mesma tabela de preços serão removidos",
            icon: "warning"
        });
        remover.map(r=>{
            $('#'+r).remove()
            ProdutoTotais()
        })
    }

    $('.overlay-spinner').remove()
}


function GetVendedorId(){
    $('#vendedor_spin').show()
    api_get('/colaborador/'+$('#vendedor_id').val(), { ativo: 'S' }).then(response => {
        $('#vendedor_spin').hide()
        
        if(response != null){
            $('#vendedor').text(response.nome);
            $('#vendedor_p').text('')

            $("#setor_id").val(response.setores[0].codigo)
            $("#setor").text(response.setores[0].nome)

            response.setores.map(r=>{
                if(r.padrao == 'S'){
                    $("#setor_id").val(r.codigo)
                    $("#setor").text(r.nome)
                }
            })
            
        }else{
            $('#vendedor_id').val('')
            $('#vendedor').text('')
            $('#vendedor_p').text('Vendedor não encontrado')
        }
    })
}

function getVendedor() {
    $( "#modal-vendedor" ).modal( "show" );
    $('#datatable-vendedor').DataTable().destroy();
    dtVendedor(true, "#datatable-vendedor");

    $('#datatable-vendedor tbody').on('click', 'tr', function () {
        //SetVendedor(dt_vendedor.row( this ).data())
        SetVendedor(this.childNodes)
        GetTabelaPrecoId()
        $( "#modal-vendedor" ).modal( "hide" );
    });
}

function SetVendedor(data){
    $("#vendedor_id").val(data[0].innerText);
    $("#vendedor").text(data[1].innerText);
    GetVendedorId()
}


function GetSetorEstoqueId(){
    $('#setor_spin').show()
    api_get('/setor/'+$('#setor_id').val(), { ativo: 'S' }).then(response => {
        $('#setor_spin').hide()
        
        if(response != null){
            $('#setor').text(response.nome);
            $('#setor_p').text('')
        }else{
            $('#setor_id').val('')
            $('#setor').text('')
            $('#setor_p').text('Setor não encontrado')
        }
    })
}

function getEstoque() {
    $( "#modal-setEstoque .modal-title" ).html( "Setor Estoque" );
    $( "#modal-setEstoque" ).modal( "show" );

    $('#datatable-dt_setEstoque').DataTable().destroy();
    var dt_setEstoque = datatable_sector(true, "#datatable-dt_setEstoque");

    $('#datatable-dt_setEstoque tbody').on('click', 'tr', function () {
        $("#setor_id").val(this.childNodes[0].innerText);
        $("#setor").text(this.childNodes[1].innerText);
        $( "#modal-setEstoque" ).modal( "hide" );
    });
}


function GetCentroCustoId(){
    $('#centro_custo_spin').show()
    api_get('/centro_custo/'+$('#centro_custo_id').val(), { ativo: 'S' }).then(response => {
        $('#centro_custo_spin').hide()
        
        if(response != null){
            $('#centro_custo').text(response.nome);
            $('#centro_custo_p').text('')
        }else{
            $('#centro_custo_id').val('')
            $('#centro_custo').text('')
            $('#centro_custo_p').text('Centro de custo não encontrado')
        }
    })
}

function getCentroCusto() {
    $( "#modal-centro_custo" ).modal( "show" );
    $('#datatable-centro_custo').DataTable().destroy();
    var dt_centro_custo = dtCentroCusto(true, "#datatable-centro_custo");
    
    $('#datatable-centro_custo tbody').on('click', 'tr', function () {
        $("#centro_custo_id").val(dt_centro_custo.row( this ).data()[0]);
        $("#centro_custo").text(dt_centro_custo.row( this ).data()[1]);
        $( "#modal-centro_custo" ).modal( "hide" );
    });
}


function GetTipoPedidoId(){
    $('#tipo_pedido_spin').show()
    api_get('/tipo_pedido/'+$('#tipo_pedido_id').val(), { ativo: '1' }).then(response => {
        $('#tipo_pedido_spin').hide()
        
        if(response != null){
            $('#tipo_pedido').text(response.tipo);
            $('#tipo_pedido_p').text('')
        }else{
            $('#tipo_pedido_id').val('')
            $('#tipo_pedido').text('')
            $('#tipo_pedido_p').text('Tipo de pedido não encontrado')
        }
    })
}

function getTipoPedido() {
    $( "#modal-tipo_pedido" ).modal( "show" );
    $('#datatable-tipo_pedido').DataTable().destroy();
    var dt_tipo_pedido = dtTipo(true, "#datatable-tipo_pedido");

    $('#datatable-tipo_pedido tbody').on('click', 'tr', function () {
        $("#tipo_pedido_id").val(dt_tipo_pedido.row( this ).data()[0]);
        $("#tipo_pedido").text(dt_tipo_pedido.row( this ).data()[1]);
        $( "#modal-tipo_pedido" ).modal( "hide" );
    });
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


function GetTabelaPrecoId(){
    let params = {
        cliente: $('#cliente_id').val(),
        vendedor: $('#vendedor_id').val(),
        ativo: 'S'
    }

    $('#tabela_spin').show()
    api_get('/tabela_precos/'+$('#tabela_id').val(), params).then(response => {
        $('#tabela_spin').hide()
        
        if(response != null){
            $('#tabela').text(response.descricao);
            $('#tabela_p').text('')
        }else{
            $('#tabela_id').val('')
            $('#tabela').text('')
            $('#tabela_p').text('Tabela não encontrada')
        }
    })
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
            $('#tabela_ref').text(response.descricao);
            $('#m_tabela_p').text('')
        }else{
            $('#m_tabela').val('')
            $('#tabela_ref').text('')
            $('#m_tabela_p').text('Tabela não encontrada')
        }
    })
}

function getTabPreco() {
    $( "#modal-tabela_precos" ).modal( "show" );
    $('#datatable-tabela_precos').DataTable().destroy();
    TabPrecoDatatable("#datatable-tabela_precos")
    
    $('#datatable-tabela_precos tbody').on('click', 'tr', function () {
        $("#tabela_id").val(this.childNodes[0].innerText);
        $("#tabela").text(this.childNodes[1].innerText);
        $( "#modal-tabela_precos" ).modal( "hide" );
        
        SetTabPrecoProduto(this.childNodes)
    });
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
    $("#m_tabela").val(data[0].innerText);
    $("#tabela_ref").text(data[1].innerText);
    $("#modal-tabela_precos").modal( "hide" );
}


function GetProdutoId(override = true){
    let params = {
        tabela: $('#tabela_id').val(),
        ativo: 'S'
    }
    
    $('#produto_spin').show()
    api_get('/produto/'+$('#produto_id').val(), params).then(response => {
        $('#produto_spin').hide()
        
        if(response != null){
            SetProduto(response, override)
            $('#produto_p').text('')

            CalculaValoresProduto()
        }else{
            $('#produto_id').val('')
            $('#produto_ref').text('')
            $('#m_preco').val('')
            $('#m_per_desc').val('')
            $('#m_desconto').val('')
            $('#m_total').val('')
            $('#produto_p').text('Produto não encontrado')
        }
    })
}



function GetSerie() {
    if($('#filial_id').val() != ''){
        let params_get = {
            filial: $('#filial_id').val()
        }

        api_get('/serie/', params_get).then(response => {
            let html = '<option value="">Qualquer</option>'
            response.data.forEach(item=>{
                html += "<option value='"+item.id+"'>"+item.nome+"</option>"
            })
            $('#serie').html(html)
        })
    }
}

function IndicadorPresenca(){
    if($('#indicador_presenca').val() >= 2){
        $('#intermediador_marketplace_span').show()
        $('#intermediador_pagamentos_span').show()
    }else{
        $('#intermediador_marketplace_span').hide()
        $('#intermediador_pagamentos_span').hide()
    }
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
        $("#intermediador_marketplace").text(this.childNodes[2].innerText);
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
        $("#intermediador_pagamento").text(this.childNodes[2].innerText);
        $( "#modal-inter_pagamento" ).modal( "hide" );
    });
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
        $("#transportadora").text(this.childNodes[2].innerText);
        $( "#modal-transportadora" ).modal( "hide" );
    });
}

function GetFormaPagamentoId(){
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
            SetParcelas()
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
    
    $('#datatable-forma_pagamento tbody').on('click', 'tr', function () {
        $("#forma_pagamento_id").val(this.childNodes[0].innerText);
        $("#forma_pagamento").text(this.childNodes[1].innerText);
        $( "#modal-forma_pagamento" ).modal( "hide" );

        SetParcelas()
    });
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

function SetParcelas(){
    $('#tb_parcelas').html('')
    let strct = $('#forma_pagamento').text().split(' ')[0].split('/')
    
    if(strct != 'DIAS'){
        for(let i = 0; i < strct.length; i++){
            let select = "<select id='parcela_tipo_recebimento_"+i+"' class='form-control form-control-sm parcelas_tipo_recebimento'></select>"

            let data = new Date()
            if(strct[i] != 'ENTRADA'){
                data = new Date(Date.now() + strct[i] * 24*60*60*1000)
            }

            let tr = $('<tr>')
            tr.append('<td><input type=hidden class="parcelas_seq" value='+(i+1)+'>'+(i+1)+'</td>')
            tr.append('<td><input id=valor_parcela_'+i+' class="form-control form-control-sm decimalUnitVendas parcelas_valor"></td>')
            tr.append('<td><input id=parcela_vencimento_'+i+' type=date class="form-control form-control-sm parcelas_vencimento" value='+FormatarData(data)+'></td>')
            tr.append('<td><span id=parcela_semana_'+i+'>'+semana[data.getDay()]+'</span></td>')
            tr.append('<td><span id=parcela_span_'+i+'>'+PrazoParcela(data)+'</span></td>')
            tr.append('<td>'+select+'</td>')

            $('#tb_parcelas').append(tr)
        }
    }

    CalculaValorParcelas()
    ParcelasEventos()
}

function CalculaValorParcelas(start = 0){
    let strct = $('#forma_pagamento').text().split(' ')[0].split('/')
    
    if(strct != 'DIAS'){
        let total = $('#total_geral').val().replace('.','').replace(',','.')
        
        if(start < strct.length){
            if(start == 0){
                let valor = parseFloat(total)/(strct.length)
                for(let i = 0; i < strct.length; i++){
                    $('#valor_parcela_'+i).val(valor.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
                }    
            }else{
                let fixos = 0
                for(let i = 0; i < start; i++){
                    fixos += parseFloat($('#valor_parcela_'+i).val().replace('.','').replace(',','.'))
                }

                let valor = parseFloat(total-fixos)/(strct.length - start)
                for(let i = start; i < strct.length; i++){
                    $('#valor_parcela_'+i).val(valor.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
                }

                let ajuste = $('#valor_parcela_'+(start-1)).val()
                ajuste = parseFloat(ajuste.replace('.','').replace(',','.')).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',',')
                
                $('#valor_parcela_'+(start-1)).val(ajuste)
            }
        }
    }
}

async function ParcelasEventos(){
    let tipo_recebimento = await api_get('/tipo_recebimento/', { ativo: 'S', filial: $('#filial_id').val() })
    
    if(tipo_recebimento != null){
        let parcelas = $('.parcelas_seq')
        for(let i = 0; i < parcelas.length; i++){
            let select = ''
            for(let x = 0; x < tipo_recebimento.data.length; x++){
                let selected = ''
                if(tipo_recebimento.data[x].codigo == $('#parcela_tp_receb_'+(i+1)).val()){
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


// Produto
function modalProduto(id = null){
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
        $('#m_quantidade').val(parseFloat(prod_qtd).toFixed($('#decimal_prod_qtde_vendas').val()).replace('.',','))
        $('#m_preco').val(prod_preco)
        $('#m_per_desc').val(0)
        $('#m_desconto').val(prod_desc)
        $('#m_total').val(prod_total)

        $('#position').val(pos)
        
        GetProdutoId(false)
        
        $('#modal-produto').modal('show')
    }else{
        $('#produto_ref').text('')
        $('#preco_ref').text('')
        $('#produto_id').val('')
        $('#m_quantidade').val(parseFloat(1).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#m_preco').val(0)
        $('#m_per_desc').val(0)
        $('#m_desconto').val(0)
        $('#m_total').val(0)
        $('#position').val('')
        
        $('#modal-produto').modal('show')

        $('#modal-produto').on('shown.bs.modal', function () {
            $('#produto_id').focus();
        })
    }

    $("#m_tabela").val($('#tabela_id').val());
    $("#tabela_ref").text($('#tabela').text());

    $('#produto_img').removeAttr('src')
}

async function modalProdutoSalvar(){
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
    Impostos()
    
    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        modalProduto()
    }
}

async function modalImpostosProduto(id){
    let imposto = await getImpostos(id)
    if(imposto){

        // Tributos Federais
        $('#m_base_ipi').text(Decimal(imposto.produtos[0].base_ipi, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_ipi').text(Decimal(imposto.produtos[0].valor_ipi, $('#decimal_prod_valor_vendas').val()))

        $('#m_regra_pis_cofins').text(imposto.produtos[0].regra_pis_cofins)

        $('#m_aliquota_pis').text(Decimal(imposto.produtos[0].aliquota_pis, $('#decimal_prod_valor_vendas').val()))
        $('#m_incidencia_pis').text(Decimal(imposto.produtos[0].incidencia_pis, $('#decimal_prod_valor_vendas').val()))
        $('#m_base_pis').text(Decimal(imposto.produtos[0].base_pis, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_pis').text(Decimal(imposto.produtos[0].valor_pis, $('#decimal_prod_valor_vendas').val()))
        $('#m_cst_pis').text(imposto.produtos[0].cst_pis)
        
        $('#m_aliquota_cofins').text(Decimal(imposto.produtos[0].aliquota_cofins, $('#decimal_prod_valor_vendas').val()))
        $('#m_incidencia_cofins').text(Decimal(imposto.produtos[0].incidencia_cofins, $('#decimal_prod_valor_vendas').val()))
        $('#m_base_cofins').text(Decimal(imposto.produtos[0].base_cofins, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_cofins').text(Decimal(imposto.produtos[0].valor_cofins, $('#decimal_prod_valor_vendas').val()))
        $('#m_cst_cofins').text(imposto.produtos[0].cst_cofins)


        // Tributos Estaduais
        $('#m_regra_icms').text(imposto.produtos[0].regra_icms)
        $('#m_aliquota_icms').text(Decimal(imposto.produtos[0].aliquota_icms, $('#decimal_prod_valor_vendas').val()))
        $('#m_incidencia_icms').text(Decimal(imposto.produtos[0].incidencia_icms, $('#decimal_prod_valor_vendas').val()))
        $('#m_base_icms').text(Decimal(imposto.produtos[0].base_icms, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_icms').text(Decimal(imposto.produtos[0].valor_icms, $('#decimal_prod_valor_vendas').val()))
        $('#m_cst_icms').text(imposto.produtos[0].cst_icms)

        $('#m_aliquota_icms_subtracao').text(Decimal(imposto.produtos[0].aliquota_icms_subtracao, $('#decimal_prod_valor_vendas').val()))
        $('#m_incidencia_icms_subtracao').text(Decimal(imposto.produtos[0].incidencia_icms_subtracao, $('#decimal_prod_valor_vendas').val()))

        $('#m_aliquota_icmsst').text(Decimal(imposto.produtos[0].aliquota_icmsst, $('#decimal_prod_valor_vendas').val()))
        $('#m_incidencia_icmsst').text(Decimal(imposto.produtos[0].incidencia_icmsst, $('#decimal_prod_valor_vendas').val()))
        $('#m_margem_icmsst').text(Decimal(imposto.produtos[0].margem_icmsst, $('#decimal_prod_valor_vendas').val()))
        $('#m_pauta_icmsst').text(Decimal(imposto.produtos[0].pauta_icmsst, $('#decimal_prod_valor_vendas').val()))
        $('#m_base_icmsst').text(Decimal(imposto.produtos[0].base_icmsst, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_icmsst').text(Decimal(imposto.produtos[0].valor_icmsst, $('#decimal_prod_valor_vendas').val()))
        $('#m_cst_icmsst').text(imposto.produtos[0].cst_icmsst)

        $('#m_regra_fcp').text(imposto.produtos[0].regra_fcp)
        $('#m_aliquota_fcp').text(Decimal(imposto.produtos[0].aliquota_fcp, $('#decimal_prod_valor_vendas').val()))
        $('#m_base_fcp').text(Decimal(imposto.produtos[0].base_fcp, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_fcp').text(Decimal(imposto.produtos[0].valor_fcp, $('#decimal_prod_valor_vendas').val()))
        
        $('#m_aliquota_difal').text(Decimal(imposto.produtos[0].aliquota_difal, $('#decimal_prod_valor_vendas').val()))
        $('#m_base_difal').text(Decimal(imposto.produtos[0].base_difal, $('#decimal_prod_valor_vendas').val()))
        $('#m_valor_difal').text(Decimal(imposto.produtos[0].valor_difal, $('#decimal_prod_valor_vendas').val()))

    }

    $('#modal-impostos').modal('show')
}

function produtoRemove(id){
    let strct = id.split('_')
    $('#'+strct[strct.length-1]).remove()
    ProdutoTotais()
}

function produtoMascara(e){
    let tmp = ''
    e.value = e.value.replace('.',',')
    for(let i = 0; i < e.value.length; i++){
        let ch = e.value.charCodeAt(i)
        if((ch >= 48 && ch <= 58) || e.value.charAt(i) == ','){
            tmp += e.value.charAt(i).toString()
        }
    }
    $('#'+e.id).val(tmp)
}

function getProdutos() {
    $( "#modalAddProduct" ).modal( "show" );
    $('#datatable-add_product').DataTable().destroy();
    
    if($('#m_tabela').val() != ''){
        headers.body = { tabela: $('#m_tabela').val() }
    }
    
    var dt_add = $("#datatable-add_product").DataTable({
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
            $('#datatable-add_product_filter label input').focus();
        },
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if(data.order[0].column == 0)
                column_to_order = "codigo";
            if(data.order[0].column == 1)
                column_to_order = "descricao";
            if(data.order[0].column == 2)
                column_to_order = "grade";
            if(data.order[0].column == 3)
                column_to_order = "preco";
            if(data.order[0].column == 4)
                column_to_order = "fracionavel";

            var params_get = { 
                offset: data.start, 
                limit: data.length, 
                ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                texto: data.search.value,
                ativo: 'S'
            };
            
            if($('#m_tabela').val()){
                params_get.tabela = $('#m_tabela').val()
            }

            api_get('/produto/', params_get).then(response => {
                const objs = [];
                
                $.each(response.data, function (index, value) {
                    let preco = null
                    if(value.tabela != undefined){
                        preco = value.tabela.produto.preco
                    }

                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.descricao);
                    obj.push(value.grade);
                    obj.push(preco);
                    obj.push(value.unid_prod?value.unid_prod.fracionavel:'');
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
    
    $('#datatable-add_product tbody').on('click', 'tr', function () {
        $("#m_desconto").val(0);

        let produto = {
            codigo: this.childNodes[0].innerText,
            descricao: this.childNodes[1].innerText,
            fracionavel: this.childNodes[4].innerText,
            tabela: {
                produto: {
                    preco: this.childNodes[3].innerText,
                    preco_minimo: 0,
                    promocional_marcado: 'N',
                    promocao: 0
                }
            }
        }
        
        SetProduto(produto)
        CalculaValoresProduto()

        $( "#modalAddProduct" ).modal( "hide" );
    });

}

function SetProduto(produto, override = true){
    if(produto != undefined){
        let preco = ''
        if(produto.tabela != undefined){
            preco = 'Preço: R$' + parseFloat(produto.tabela.produto.preco).toFixed(2).replace('.',',')
            preco += ' | Preço mínimo: R$' + parseFloat(produto.tabela.produto.preco_minimo).toFixed(2).replace('.',',')
            if(produto.tabela.produto.promocional_marcado == 'S'){
                preco += ' | Preço promocional: R$' + parseFloat(produto.tabela.produto.promocao).toFixed(2).replace('.',',')
            }
            
            if(override){
                $('#m_preco').val(Decimal(parseFloat(produto.tabela.produto.preco),$('#decimal_prod_unit_vendas').val()))
                //$('#m_preco').val(produto.tabela.produto.preco.toLocaleString('pt-BR'))
            }
        }

        let fracionavel = null
        if(produto.fracionavel != null){
            fracionavel = produto.fracionavel
        }else{
            fracionavel = produto.unid_prod?produto.unid_prod.fracionavel:null
        }
        
        if(fracionavel == 'S'){
            $('#m_quantidade').val(Decimal(parseFloat($('#m_quantidade').val().replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_vendas').val()))
            $('#m_quantidade').on('keyup',(e)=>{
                let elem = e.currentTarget
                elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_vendas').val())
            })
        }else{
            $('#m_quantidade').off('keyup')
        }
        
        if(produto.codigo != undefined){
            $("#produto_id").val(produto.codigo)
            $('#produto_ref').text(produto.codigo + ' / ' + produto.descricao);
            $('#produto_img').attr('src', api_url+'/produto/foto/' + produto.codigo)
            if(override){
                $('#preco_ref').text(preco);
            }
        }
    }
}

function CalculaValoresProduto(campo = null){
    let quantidade = $('#m_quantidade').val().replaceAll('.','').replace(',','.')
    let preco = parseFloat($('#m_preco').val().replaceAll('.','').replace(',','.'))
    let per_desc = parseFloat($('#m_per_desc').val().replaceAll('.','').replace(',','.'))
    let desconto = parseFloat($('#m_desconto').val().replaceAll('.','').replace(',','.'))
    let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
    
    if(campo == 'desconto'){
        per_desc = desconto/preco*100
    }

    if(per_desc > desc_max){
        per_desc = desc_max
        $('#m_per_desc').val(DecimalInterno(per_desc, $('#decimal_prod_unit_vendas').val()))
    }
    desconto = (per_desc / 100 * preco)
    
    $('#m_desconto').val(DecimalInterno(desconto, $('#decimal_prod_unit_vendas').val()))
    $('#m_total').val(DecimalInterno((preco - parseFloat(desconto)) * quantidade, $('#decimal_prod_unit_vendas').val()))
}

function ProdutoTotais(loadTotal = true){
    let preco = 0;
    let desconto = 0;
    let quantidade = 0;

    let produtos_qtd = $('.produtos_qtd');
    for(let i = 0; i < produtos_qtd.length; i++){
        quantidade += parseFloat(produtos_qtd[i].innerText.replace('.','').replace(',','.'))
    }
    
    let produtos_preco = $('.produtos_preco');
    for(let i = 0; i < produtos_preco.length; i++){
        preco += parseFloat((
            produtos_preco[i].innerText.replace('.','').replace(',','.') *
            produtos_qtd[i].innerText.replace('.','').replace(',','.')
        ))
    }

    let produtos_desc = $('.produtos_desc');
    for(let i = 0; i < produtos_desc.length; i++){
        desconto += parseFloat(produtos_desc[i].innerText.replace('.','').replace(',','.'))
    }

    let per_desconto_produto = 0
    if(preco > 0){
        per_desconto_produto = desconto/preco*100
    }
    
    $('#produtos_desc').text(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#produtos_total').text(preco.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))

    $('#qtde_produtos').val(quantidade.toFixed($('#decimal_prod_qtde_vendas').val()).replace('.',','))
    $('#total_produtos').val(preco.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#desconto_produto').val(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#per_desconto_produto').val(per_desconto_produto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))

    if(loadTotal){
        TotalGeral()
    }
}

// Padronizado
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
        $('#m_quantidade').val(parseFloat(prod_qtd).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#m_preco').val(prod_preco)
        $('#m_per_desc').val(0)
        $('#m_desconto').val(prod_desc)
        $('#m_total').val(prod_total)

        $('#position').val(pos)
        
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
    })

    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        modalPadronizado()
    }
}



async function ProdutoSalvar(item){
    if(item.id != ''){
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
                    html += '        <a class="dropdown-item remover_produto text-danger" href="javascript:void(0)" id="remover_produto_'+response.codigo+'">Excluir</button>'
                    html += '    </div>'
                    html += '</div>'

                    tr.append(td)
                    tr.append($('<td>').text(response.descricao))
                    tr.append('<td><span class="produtos_qtd">'+item.quantidade+'</span>')
                    tr.append($('<td>').text('UNID'))
                    tr.append('<td><span class="produtos_preco">'+item.preco+'</span>')
                    tr.append('<td><span class="produtos_p_desc">'+item.per_desc+'</span>')
                    tr.append('<td><span class="produtos_desc">'+item.desconto+'</span>')
                    tr.append('<td><span class="produtos_total">'+item.total+'</span>')
                    tr.append($('<td>').append(html))

                    $('#datatable-produtos').append(tr)
                    
                }else{
                    $('.produto_tr')[pos].id = response.codigo
                    $('.produto_img')[pos].src = api_url+"/produto/foto/" + response.codigo
                    $('.produto_span')[pos].innerText = response.codigo
                    $('.produtos_id')[pos].value = response.codigo
                    $('.produtos_qtd')[pos].innerText = item.quantidade
                    $('.produtos_preco')[pos].innerText = item.preco
                    $('.produtos_p_desc')[pos].innerText = item.per_desc
                    $('.produtos_desc')[pos].innerText = item.desconto
                    $('.produtos_total')[pos].innerText = item.total
                    $('.editar_produto')[pos].id = "editar_produto_"+response.codigo
                    $('.remover_produto')[pos].value = "remover_produto"+response.codigo
                }
            }
        })
    }
}


// Serviço
function modalServico(id = null){
    if(id != null){
        let pos = null
        for(let i = 0; i < $('.servicos_seq').length; i++){
            if($('.servicos_seq')[i].value == id){
                pos = i
                break
            }
        }
        
        let serv_id = $('.servicos_id')[pos].value
        let serv_seq = $('.servicos_seq')[pos].value
        let serv_qtd = $('.servicos_qtd')[pos].innerText
        let serv_preco = $('.servicos_preco')[pos].innerText
        let serv_desc = $('.servicos_desc')[pos].innerText
        let serv_total = $('.servicos_total')[pos].innerText

        $('#servico_id').val(serv_id)
        GetServicoId(false)

        $('#servico_ref').text('')
        $('#servico_preco_ref').text('')
        $('#m_servico_qtd').val(parseFloat(serv_qtd).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        $('#m_servico_preco').val(serv_preco)
        $('#m_servico_per_desc').val(0)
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
        $('#servico_ref').val('')
        $('#servico_preco_ref').val('')
        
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
        api_get('/servico/'+id, {}).then(response => {
            if(response.codigo != undefined){
                let pos = $('#position').val()
                
                if(pos == ''){
                    let sequencia = 1
                    if($('.servico_sequencia').length > 0){
                        sequencia = parseInt($('.servico_sequencia')[$('.servico_sequencia').length-1].innerText) + 1
                    }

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
                    html += '        <a class="dropdown-item editar_servico text-primary" href="javascript:void(0)" id="editar_servico_'+sequencia+'">Editar</a>'
                    html += '        <a class="dropdown-item remover_servico text-danger" href="javascript:void(0)" id="remover_servico_'+sequencia+'">Excluir</button>'
                    html += '    </div>'
                    html += '</div>'

                    tr.append(td)
                    tr.append($('<td>').text(response.aplicacao))
                    tr.append('<td><span class="servicos_qtd">'+quantidade+'</span></tr>')
                    tr.append('<td><span class="servicos_preco">'+preco+'</span></tr>')
                    tr.append('<td><span class="servicos_p_desc">'+per_desc+'</span></tr>')
                    tr.append('<td><span class="servicos_desc">'+desconto+'</span></tr>')
                    tr.append('<td><span class="servicos_total">'+total+'</span></tr>')
                    tr.append($('<td>').append(html))

                    $('#datatable-servicos').append(tr)
                }else{
                    $('.servico_tr')[pos].id = response.codigo
                    $('.servicos_id')[pos].innerText = response.codigo
                    $('.servicos_qtd')[pos].innerText = quantidade
                    $('.servicos_preco')[pos].innerText = preco
                    $('.servicos_p_desc')[pos].innerText = per_desc
                    $('.servicos_desc')[pos].innerText = desconto
                    $('.servicos_total')[pos].innerText = total
                    $('.editar_servico')[pos].id = "editar_servico"+response.codigo
                    $('.remover_servico')[pos].value = "remover_servico"+response.codigo

                    $('#modal-servico').modal('hide')
                }

                ServicoTotais()
            }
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

            CalculaValoresServico()
        }else{
            $('#servico_id').val('')
            $('#m_servico_qtd').val(1)
            $('#m_servico_preco').val('')
            $('#m_servico_per_desc').val('')
            $('#m_servico_desconto').val('')
            $('#m_servico_total').val('')
            $('#servico_ref').val('')
            $('#servico_preco_ref').val('')
            $('#servico_p').text('Servico não encontrado')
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
            if(override){
                $('#m_servico_preco').val(0)
                $('#m_servico_per_desc').val(0)
                $("#servico_id").val(servico.codigo)
            }
            $('#servico_ref').text(servico.codigo + ' / ' + servico.aplicacao);
            $('#preco_ref').text('Preço: R$' + parseFloat(servico.valor).toFixed(2).replace('.',','));
        }
    }
}

function CalculaValoresServico(campo = null){
    let quantidade = parseFloat($('#m_servico_qtd').val().replace('.','').replace(',','.'))
    let preco = parseFloat($('#m_servico_preco').val().replace('.','').replace(',','.'))||0
    let per_desc = parseFloat($('#m_servico_per_desc').val().replace('.','').replace(',','.'))
    let desconto = parseFloat($('#m_servico_desconto').val().replace('.','').replace(',','.'))
    let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
    
    if(campo == 'desconto'){
        per_desc = desconto/preco*100
    }

    if(per_desc > desc_max){
        per_desc = desc_max
        $('#m_servico_per_desc').val(DecimalInterno(per_desc, $('#decimal_prod_unit_vendas').val()))
    }
    desconto = (per_desc / 100 * preco)
    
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
    for(let i = 0; i < servicos_qtd.length; i++){
        quantidade += parseFloat(servicos_qtd[i].innerText.replace('.','').replace(',','.'))
    }
    
    let servicos_preco = $('.servicos_preco');
    for(let i = 0; i < servicos_preco.length; i++){
        preco += (
            parseFloat(servicos_preco[i].innerText.replace('.','').replace(',','.')) *
            parseFloat(servicos_qtd[i].innerText.replace('.','').replace(',','.'))
        )
    }

    let servicos_desc = $('.servicos_desc');
    for(let i = 0; i < servicos_desc.length; i++){
        desconto += parseFloat(servicos_desc[i].innerText.replace('.','').replace(',','.'))
    }

    let per_desconto_servico = 0
    if(preco > 0){
        per_desconto_servico = desconto/preco*100
    }
    
    $('#servicos_desc').text(getDecimal(desconto))
    $('#servicos_total').text(getDecimal(preco))

    $('#qtde_servicos').val(quantidade.toFixed($('#decimal_prod_qtde_vendas').val()).replace('.',','))
    $('#total_servico').val(preco.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#desconto_servico').val(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    $('#per_desconto_servico').val(per_desconto_servico.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    
    if(loadTotal){
        TotalGeral()
    }
}




function SomaFreteSeguro(){
    let v_frete = parseFloat($('#valor_frete').val().replace(',','.'))
    let v_seguro = parseFloat($('#valor_seguro').val().replace(',','.'))
    $('#frete_seguro').val((v_frete+v_seguro).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))

    TotalGeral()
}

async function getImpostos(id = null){
    try{
        let produtos = []

        for(let i = 0; i < $('.produtos_id').length; i++){
            if((id && $('.produtos_id')[i].value == id) || !id){
                produtos.push({
                    sequencia:              $('.produtos_seq')[i].value,
                    produto_id:             $('.produtos_id')[i].value,
                    quantidade:             $('.produtos_qtd')[i].innerText.replace('.','').replace(',','.'),
                    valor_unitario:         $('.produtos_preco')[i].innerText.replace('.','').replace(',','.'),
                    valor_frete:            $('#valor_frete').val().replace('.','').replace(',','.'),
                    desconto:               $('.produtos_desc')[i].innerText.replace('.','').replace(',','.'),
                    outras_despesas:        $('#outras_despesas').val().replace('.','').replace(',','.'),
                    valor_total_liquido:    $('.produtos_total')[i].innerText.replace('.','').replace(',','.'),
                    seguro:                 $('#valor_seguro').val().replace('.','').replace(',','.'),
                    lei_400_ipi:            false,
                    incidencia_lei_400_ipi: 0,
                    fator_quantidade:       1
                })
            }
        }
        
        let pedido = {
            filial_id: $('#filial_id').val(),
            cliente_id: $('#cliente_id').val(),
            produtos
        }

        if(pedido.filial_id && pedido.cliente_id && pedido.produtos.length > 0){
            let result = await api_post("/pedido/imposto", JSON.stringify(pedido))
            return result
        }else{
            return null
        }
    }catch(error){
        throw new error
    }
}

async function Impostos(){
    try{
        let result = await getImpostos()
        
        if(result != null){
            if(result.erro == undefined){
                $('#base_ipi').val(getDecimal(result.base_ipi))
                $('#total_ipi').val(getDecimal(result.valor_ipi))
                $('#confins_dest').val(getDecimal(result.valor_cofins))
                $('#pis_dest').val(getDecimal(result.valor_pis))
                $('#base_icms').val(getDecimal(result.base_icms))
                $('#valor_icms').val(getDecimal(result.valor_icms))
                $('#base_icms_sub').val(getDecimal(result.base_icmsst))
                $('#valor_icms_sub').val(getDecimal(result.valor_icmsst))
                $('#valor_icms_rec').val(getDecimal(result.valor_recolhimento))
                $('#base_fcp').val(getDecimal(result.base_fcp))
                $('#valor_fcp').val(getDecimal(result.valor_fcp))
                $('#valor_difal').val(getDecimal(result.valor_difal))
            }else{
                // Swal.fire({
                //     icon: 'error',
                //     title: 'Oops...',
                //     text: 'Erro ao calcular os impostos!',
                //     confirmButtonColor: '#516480'
                // })
                toastr.error('Erro ao calcular os impostos!')
            }
        }
    }catch(error){
        // Swal.fire({
        //     icon: 'error',
        //     title: 'Oops...',
        //     text: 'Erro ao calcular os impostos!',
        //     confirmButtonColor: '#516480'
        // })
        toastr.error('Erro ao calcular os impostos!')
    }
}

function TotalGeral(){
    let frete_seguro = $('#frete_seguro').val().replace('.','').replace(',','.')
    let outras_despesas = $('#outras_despesas').val().replace('.','').replace(',','.')

    let total_produtos = $('#total_produtos').val().replace('.','').replace(',','.') - $('#desconto_produto').val().replace('.','').replace(',','.')
    let total_servicos = $('#total_servico').val().replace('.','').replace(',','.') - $('#desconto_servico').val().replace('.','').replace(',','.')

    let adic_financeiro = $('#adic_financeiro').val().replace('.','').replace(',','.')


    $('#total_geral').val(
        getDecimal(
            parseFloat(frete_seguro) + 
            parseFloat(outras_despesas) + 
            parseFloat(total_produtos) + 
            parseFloat(total_servicos) + 
            parseFloat(adic_financeiro)
        )
    )

    CalculaValorParcelas()
}



function modalProdServCompras(url){
    switch(url){
        case 'produtoscliente': $('#modal_title-produtos_servicos').text('Produtos comprados pelo cliente'); break
        case 'servicoscliente': $('#modal_title-produtos_servicos').text('Serviços comprados pelo cliente'); break
        case 'produtosrede': $('#modal_title-produtos_servicos').text('Produtos comprados pela rede'); break
    }

    $( "#modal-produtos_servicos" ).modal( "show" );

    $('#datatable-produtos_servicos').DataTable().destroy();
    $("#datatable-produtos_servicos").DataTable({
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
              $('#datatable-produtos_servicos_filter label input').focus();
        },
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if(data.order[0].column == 0)
                column_to_order = "codigo";
            if(data.order[0].column == 1)
                column_to_order = "descricao";
            if(data.order[0].column == 2)
                column_to_order = "pedido";
            if(data.order[0].column == 3)
                column_to_order = "data";
            if(data.order[0].column == 4)
                column_to_order = "quantidade";

            api_get('/pedido/'+url, { cliente: $('#cliente_id').val() }).then(response => {
                const objs = [];
                
                $.each(response.data, function (index, value) {
                    let dt = value.data.split('-')
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.descricao);
                    obj.push(value.pedido);
                    obj.push(dt[2]+'/'+dt[1]+'/'+dt[0]);
                    obj.push(parseFloat(value.quantidade).toFixed($('#decimal_prod_qtde_vendas').val()));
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

function SalvarValidaCampos(){
    let erro = false

    $('.form-control').removeClass('is-invalid')

    if($('#filial_id').val() == ''){
        $('#filial_id').addClass('is-invalid')
        erro = true;
    }
    // data_cadastro
    if($('#hora_cadastro').val() == ''){
        $('#hora_cadastro').addClass('is-invalid')
        erro = true;
    }
    if($('#cliente_id').val() == ''){
        //$('#cliente').addClass('is-invalid')
        erro = true;
    }
    if($('#vendedor_id').val() == ''){
        //$('#vendedor').addClass('is-invalid')
        erro = true;
    }
    // if($('#previsao_entrega').val() == ''){
    //     $('#previsao_entrega').addClass('is-invalid')
    //     erro = true;
    // }
    if($('#hora_previsao').val() == ''){
        $('#hora_previsao').addClass('is-invalid')
        erro = true;
    }
    if($('#setor_id').val() == ''){
        //$('#setor').addClass('is-invalid')
        erro = true;
    }
    // if($('#tabela_id').val() == ''){
    //     $('#tabela').addClass('is-invalid')
    //     erro = true;
    // }
    
    if($('#forma_pagamento_id').val() == ''){
        //$('#forma_pagamento').addClass('is-invalid')
        erro = true;
    }

    // setEstoque_id
    // centro_custo_id
    // tipo_pedido_id
    // tabela

    if($('#indicador_presenca').val() >= 2){
        if($('#intermediador_marketplace_id').val() == ''){
            $('#intermediador_marketplace_id').addClass('is-invalid')
            $('#intermediador_marketplace').addClass('is-invalid')
            erro = true;
        }
        if($('#intermediador_pagamento_id').val() == ''){
            $('#intermediador_pagamento_id').addClass('is-invalid')
            $('#intermediador_pagamento').addClass('is-invalid')
            erro = true;
        }
    }
    
    return erro;
}

async function Salvar(situacao = "EA"){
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
            impostos = await getImpostos();
        }catch{}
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
            unidade: '',
            item_unid: 1,
            frete: 0,
            peso: 0
        }

        if(impostos != null && impostos.produtos != undefined){
            let id_produto_imposto = null

            for(let x = 0; x < impostos.produtos.length; x++){
                if(impostos.produtos[x].produto_id == prod_id[i].value){
                    id_produto_imposto = x
                    break
                }
            }

            
            produto_item.regra_pis_cofins = impostos.produtos[id_produto_imposto].regra_pis_cofins||0
            produto_item.aliquota_pis = impostos.produtos[id_produto_imposto].aliquota_pis||0
            produto_item.incidencia_pis = impostos.produtos[id_produto_imposto].incidencia_pis||0
            produto_item.base_pis = impostos.produtos[id_produto_imposto].base_pis||0
            produto_item.valor_pis = impostos.produtos[id_produto_imposto].valor_pis||0
            produto_item.cst_pis = impostos.produtos[id_produto_imposto].cst_pis||0
            produto_item.aliquota_cofins = impostos.produtos[id_produto_imposto].aliquota_cofins||0
            produto_item.incidencia_cofins = impostos.produtos[id_produto_imposto].incidencia_cofins||0
            produto_item.base_cofins = impostos.produtos[id_produto_imposto].base_cofins||0
            produto_item.valor_cofins = impostos.produtos[id_produto_imposto].valor_cofins||0
            produto_item.cst_cofins = impostos.produtos[id_produto_imposto].cst_cofins||0
            produto_item.aliquota_difal = impostos.produtos[id_produto_imposto].aliquota_difal||0
            produto_item.base_difal = impostos.produtos[id_produto_imposto].base_difal||0
            produto_item.valor_difal = impostos.produtos[id_produto_imposto].valor_difal||0
            produto_item.regra_icms = impostos.produtos[id_produto_imposto].regra_icms||0
            produto_item.aliquota_icms = impostos.produtos[id_produto_imposto].aliquota_icms||0
            produto_item.incidencia_icms = impostos.produtos[id_produto_imposto].incidencia_icms||0
            produto_item.base_icms = impostos.produtos[id_produto_imposto].base_icms||0
            produto_item.valor_icms = impostos.produtos[id_produto_imposto].valor_icms||0
            produto_item.cst_icms = impostos.produtos[id_produto_imposto].cst_icms||0
            produto_item.aliquota_icms_subtracao = impostos.produtos[id_produto_imposto].aliquota_icms_subtracao||0
            produto_item.incidencia_icms_subtracao = impostos.produtos[id_produto_imposto].incidencia_icms_subtracao||0
            produto_item.aliquota_icmsst = impostos.produtos[id_produto_imposto].aliquota_icmsst||0
            produto_item.incidencia_icmsst = impostos.produtos[id_produto_imposto].incidencia_icmsst||0
            produto_item.margem_icmsst = impostos.produtos[id_produto_imposto].margem_icmsst||0
            produto_item.pauta_icmsst = impostos.produtos[id_produto_imposto].pauta_icmsst||0
            produto_item.base_icmsst = impostos.produtos[id_produto_imposto].base_icmsst||0
            produto_item.valor_icmsst = impostos.produtos[id_produto_imposto].valor_icmsst||0
            produto_item.regra_ipi = impostos.produtos[id_produto_imposto].regra_ipi||0
            // produto_item.base_ipi = impostos.produtos[id_produto_imposto].base_ipi||0
            // produto_item.valor_ipi = impostos.produtos[id_produto_imposto].valor_ipi||0
            produto_item.cst_ipi = impostos.produtos[id_produto_imposto].cst_ipi||0
            produto_item.tipo_tributo_ipi = 'V'
            produto_item.aliq_val_ipi = impostos.produtos[id_produto_imposto].valor_ipi||0
            produto_item.regra_fcp = impostos.produtos[id_produto_imposto].regra_fcp||0
            produto_item.aliquota_fcp = impostos.produtos[id_produto_imposto].aliquota_fcp||0
            produto_item.base_fcp = impostos.produtos[id_produto_imposto].base_fcp||0
            produto_item.valor_fcp = impostos.produtos[id_produto_imposto].valor_fcp||0
            produto_item.valor_recolhimento = impostos.produtos[id_produto_imposto].valor_recolhimento||0
            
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
            id_interna: $('#id_interna').val(),
            cod_externo: 0,
            filial_id: $('#filial_id').val(),
            data_cadastro: $('#data_cadastro').val(),
            hora_cadastro: $('#hora_cadastro').val(),
            cliente_id: $('#cliente_id').val(),
            vendedor_id: $('#vendedor_id').val(),
            previsao_entrega: $('#previsao_entrega').val(),
            contato: $('#contato').val(),
            setor_id: $('#setor_id').val(),
            centro_custo_id: $('#centro_custo_id').val(),
            tipo_pedido_id: $('#tipo_pedido_id').val()||0,
            tabela_id: $('#tabela_id').val(),
            forma_pagamento_id: $('#forma_pagamento_id').val(),
            lig_id_usuario: 1,

            // OBSERVAÇÕES
            observacoes: $('#observacoes').val(),
            observacoes2: $('#observacoes2').val(),
            complemento: $('#complemento').val(),
            serie_id: $('#serie_id').val(),
            indicador_presenca: $('#indicador_presenca').val(),
            intermediador_marketplace_id: $('#intermediador_marketplace_id').val(),
            intermediador_pagamento_id: $('#intermediador_pagamento_id').val(),
            
            // FRETE
            frete: $('#frete').val(),
            transportadora_id: $('#transportadora_id').val(),
            quantidade: $('#quantidade').val(),
            quantidade_fiscal: $('#quantidade_fiscal').val(),
            especie: $('#especie').val(),
            marca: $('#marca').val(),
            numero: $('#numero').val(),
            valor_frete: $('#valor_frete').val().replace('.','').replace(',','.').replace('.','').replace(',','.'),
            valor_seguro: $('#valor_seguro').val().replace('.','').replace(',','.'),

            // VEÍCULO
            placa_veiculo: $('#placa_veiculo').val(),
            estado_veiculo: $('#estado_veiculo').val(),
            rntc_veiculo: $('#rntc_veiculo').val(),
            placa_reboque_1: $('#placa_reboque_1').val(),
            estado_reboque_1: $('#estado_reboque_1').val(),
            rntc_reboque_1: $('#rntc_reboque_1').val(),
            placa_reboque_2: $('#placa_reboque_2').val(),
            estado_reboque_2: $('#estado_reboque_2').val(),
            rntc_reboque_2: $('#rntc_reboque_2').val(),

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
            data_cancelamento: null,
            
            destacar: "N",
            data_inicio_separacao: null,
            status: 0,
            peso_bruto: 0,
            peso_liquido: 0,
            data_pedido: $('#data_cadastro').val(),
            hora_pedido: $('#hora_cadastro').val(),
            data_aprov: "0000-00-00",
            hora_aprov: "00:00:00",
            data_prazo_faturamento: "1870-01-01",
            ultima_atualizacao: $('#data_cadastro').val()+' '+$('#hora_cadastro').val(),
            data_atualizacao_integracao: "1899-12-30 00:00:00",
            situacao,


            produtos,
            servicos,
            parcelas,
        }
        
        let result = null
        let json = JSON.stringify(pedido)
        if(pedido.codigo == ''){
            result = await api_post('/pedido', json)
        }else{
            result = await api_put('/pedido/', '', json)
        }

        if(result.codigo){
            location.href = '/sales'
            //alert('Salvo')
        }else{
            console.log(result)
            alert('Erro')
        }
    }
}



$(document).ready(function() {
    $('#filial_id').on('blur', ()=>{ GetEmpresaId() })
    $('#filial').on('click',()=>{ getEmpresa() })
    $('#filial_btn').on('click',()=>{ getEmpresa() })
    
    $('#cliente_id').on('blur', ()=>{ GetClienteId() })
    $('#cliente').on('click',()=>{ getCliente() })
    $('#cliente_btn').on('click',()=>{ getCliente() })
    
    $('#vendedor_id').on('blur', ()=>{ GetVendedorId() })
    $('#vendedor').on('click',()=>{ getVendedor() })
    $('#vendedor_btn').on('click',()=>{ getVendedor() })
    
    $('#setor_id').on('blur', ()=>{ GetSetorEstoqueId() })
    $('#setor').on('click',()=>{ getEstoque() })
    $('#setor_btn').on('click',()=>{ getEstoque() })
    
    $('#centro_custo_id').on('blur', ()=>{ GetCentroCustoId() })
    $('#centro_custo').on('click',()=>{ getCentroCusto() })
    $('#centro_custo_btn').on('click',()=>{ getCentroCusto() })
    
    $('#tipo_pedido_id').on('blur', ()=>{ GetTipoPedidoId() })
    $('#tipo_pedido').on('click',()=>{ getTipoPedido() })
    $('#tipo_pedido_btn').on('click',()=>{ getTipoPedido() })
    
    $('#tabela_id').on('blur', ()=>{ GetTabelaPrecoId() })
    $('#tabela').on('click',()=>{ getTabPreco() })
    $('#tabela_btn').on('click',()=>{ getTabPreco() })

    
    $('#indicador_presenca').on('change', ()=>{ IndicadorPresenca() })

    $('#intermediador_marketplace_id').on('blur', ()=>{ GetMarketplaceId() })
    $('#intermediador_marketplace').on('click',()=>{ GetMarketplace() })
    $('#intermediador_marketplace_btn').on('click',()=>{ GetMarketplace() })

    $('#intermediador_pagamento_id').on('blur', ()=>{ GetInterPagamentoId() })
    $('#intermediador_pagamento').on('click',()=>{ GetInterPagamento() })
    $('#intermediador_pagamento_btn').on('click',()=>{ GetInterPagamento() })
    

    GetEmpresaId()
    GetSerie()
    GetParametros()

    
    $('#transportadora_id').on('blur', ()=>{ GetTransportadoraId() })
    $('#transportadora').on('click',()=>{ GetTransportadora() })
    $('#transportadora_btn').on('click',()=>{ GetTransportadora() })
    
    $('#forma_pagamento_id').on('blur', ()=>{ GetFormaPagamentoId() })
    $('#forma_pagamento').on('click',()=>{ GetFormaPagamento() })
    $('#forma_pagamento_btn').on('click',()=>{ GetFormaPagamento() })
    


    // Produto
    $('#btnModalProduto').on('click',()=>{ modalProduto() })
    
    $('#produto_id').on('blur', ()=>{ GetProdutoId() })
    $('#produto_ref').on('click',()=>{ getProdutos() })
    $('#produto_btn').on('click',()=>{ getProdutos() })

    $('#m_tabela').on('blur', ()=>{ GetTabelaPrecoModalId() })
    $('#tabela_ref').on('click',()=>{ getTabPrecoProduto() })
    $('#m_tabela_btn').on('click',()=>{ getTabPrecoProduto() })

    $('#m_quantidade').on('change',()=>{ CalculaValoresProduto() })
    $('#m_preco').on('change',()=>{ CalculaValoresProduto() })
    $('#m_per_desc').on('change',()=>{ CalculaValoresProduto() })
    $('#m_desconto').on('change',()=>{ CalculaValoresProduto('desconto') })

    $('.modalProdutoInput').on('keyup',(e)=>{
        produtoMascara(e.target)
    })
    
    $('#btnProdutoAdd').on('click',()=>{ modalProdutoSalvar() })


    // Padronizado
    $('#btnModalPadronizado').on('click',()=>{ modalPadronizado() })
    
    $('#padronizado_id').on('blur', ()=>{ GetPadronizadoId() })
    $('#padronizado_btn').on('click',()=>{ getPadronizados() })

    $('#btnPadronizadoAdd').on('click',()=>{ modalPadronizadoSalvar() })



    $(document).on('click', '.editar_produto', function (event) {
        let strct = event.target.id.split('_')
        modalProduto(strct[strct.length-1])
    });

    $(document).on('click', '.impostos_produto', function (event) {
        let strct = event.target.id.split('_')
        modalImpostosProduto(strct[strct.length-1])
    });

    $(document).on('click', '.remover_produto', function (event) {
        produtoRemove(event.target.id)
    });


    // Serviço
    $('#btnModalServico').on('click',()=>{ modalServico() })
    $('#servico_id').on('blur', ()=>{ GetServicoId() })
    $('#servico_btn').on('click',()=>{ getServicos() })

    $('#m_servico_qtd').on('change',()=>{ CalculaValoresServico() })
    $('#m_servico_preco').on('change',()=>{ CalculaValoresServico() })
    $('#m_servico_per_desc').on('change',()=>{ CalculaValoresServico() })
    $('#m_servico_desconto').on('change',()=>{ CalculaValoresServico('desconto') })

    $('#btnServicoAdd').on('click',()=>{ modalServicoSalvar() })

    $(document).on('click', '.editar_servico', function (event) {
        let strct = event.target.id.split('_')
        modalServico(strct[strct.length-1])
    });

    $(document).on('click', '.remover_servico', function (event) {
        servicoRemove(event.target.id)
    });


    $('#produtosComprasCliente').on('click',()=>{ 
        modalProdServCompras("produtoscliente")
    })
    $('#produtosComprasRede').on('click',()=>{ 
        modalProdServCompras("produtosrede")
    })
    $('#servicosComprasCliente').on('click',()=>{ 
        modalProdServCompras("servicoscliente")
    })
    


    $('.decimalUnit').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_unit').val())
    })
    $('.decimalQtde').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde').val())
    })
    $('.decimalUnitCompras').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_unit_compras').val())
    })
    $('.decimalQtdeCompras').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_compras').val())
    })
    $('.decimalUnitVendas').on('keyup',(e)=>{
        let elem = e.currentTarget
        console.log(elem.value)
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_unit_vendas').val())
    })
    $('.decimalQtdeVendas').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_vendas').val())
    })


    if($('#frete_seguro').val() == '0,00'){
        SomaFreteSeguro()
    }

    $('.frete_seguro').on('change',()=>{
        SomaFreteSeguro()
    })
    

    $('#tributos').on('change',()=>{
        if($('#tributos')[0].checked){
            Impostos()
            $('#dvTributos').show();
        }else{
            $('#dvTributos').hide();
        }
    })

    $('#subtr_irff').on('change',()=>{
        if($('#subtr_irff')[0].checked){
            $('#irrf').removeAttr('readonly');
        }else{
            $('#irrf').attr('readonly','readonly');
        }
    })

    $('#subtr_inss').on('change',()=>{
        if($('#subtr_inss')[0].checked){
            $('#inss').removeAttr('readonly');
        }else{
            $('#inss').attr('readonly','readonly');
        }
    })

    $('.total_geral').on('change',()=>{
        TotalGeral()
    })

    
    Impostos()

    ProdutoTotais(false)
    ServicoTotais(false)

    //SetParcelas()
    //ParcelasEventos()

    $('#per_desconto_produto').on('change',()=>{
        let perc = $('#per_desconto_produto').val().replace(',','.')
        let total =  $('#total_produtos').val().replace(',','.')
        let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
    
        if(perc > desc_max){
            perc = desc_max
            $('#per_desconto_produto').val(DecimalInterno(desc_max, $('#decimal_prod_unit_vendas').val()))
        }

        $('#desconto_produto').val(((perc/100)*total).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    })
    $('#desconto_produto').on('change',()=>{
        let desc = $('#desconto_produto').val().replace(',','.')
        let total =  $('#total_produtos').val().replace(',','.')
        let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
        let perc = desc/total*100

        if(perc > desc_max){
            perc = desc_max
            $('#per_desconto_produto').val(DecimalInterno(desc_max, $('#decimal_prod_unit_vendas').val()))
            $('#desconto_produto').val(((perc/100)*total).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        }else{
            $('#per_desconto_produto').val(perc.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        }
    })

    $('#per_desconto_servico').on('change',()=>{
        let perc = $('#per_desconto_servico').val().replace(',','.')
        let total =  $('#total_servico').val().replace(',','.')
        let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
    
        if(perc > desc_max){
            perc = desc_max
            $('#per_desconto_servico').val(DecimalInterno(desc_max, $('#decimal_prod_unit_vendas').val()))
        }

        $('#desconto_servico').val(((perc/100)*total).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    })
    $('#desconto_servico').on('change',()=>{
        let desc = $('#desconto_servico').val().replace(',','.')
        let total =  $('#total_servico').val().replace(',','.')
        let desc_max = parseFloat(localStorage.getItem('desconto_maximo'))
        let perc = desc/total*100

        if(perc > desc_max){
            perc = desc_max
            $('#per_desconto_servico').val(DecimalInterno(desc_max, $('#decimal_prod_unit_vendas').val()))
            $('#desconto_servico').val(((perc/100)*total).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        }else{
            $('#per_desconto_servico').val(perc.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
        }

        $('#per_desconto_servico').val((desc/total*100).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    })


    // Collapses
    $("#collapseObservacoes").on("hide.bs.collapse", function(){
        $("#iColObservacoes").html('<i class="fas fa-angle-down"></i>');
    });
    $("#collapseObservacoes").on("show.bs.collapse", function(){
        $("#iColObservacoes").html('<i class="fas fa-angle-up"></i>');
    });

    $("#collapseFrete").on("hide.bs.collapse", function(){
        $("#iColFrete").html('<i class="fas fa-angle-down"></i>');
    });
    $("#collapseFrete").on("show.bs.collapse", function(){
        $("#iColFrete").html('<i class="fas fa-angle-up"></i>');
    });

    $("#collapseTotais").on("hide.bs.collapse", function(){
        $("#iColTotais").html('<i class="fas fa-angle-down"></i>');
    });
    $("#collapseTotais").on("show.bs.collapse", function(){
        $("#iColTotais").html('<i class="fas fa-angle-up"></i>');
    });

    $("#collapseParcelas").on("hide.bs.collapse", function(){
        $("#iColParcelas").html('<i class="fas fa-angle-down"></i>');
    });
    $("#collapseParcelas").on("show.bs.collapse", function(){
        $("#iColParcelas").html('<i class="fas fa-angle-up"></i>');
    });


    $('#salvar_btn').on('click',()=>{ Salvar() })
    $('#salvar_finalizar_btn').on('click',()=>{ Salvar("AI") })
});