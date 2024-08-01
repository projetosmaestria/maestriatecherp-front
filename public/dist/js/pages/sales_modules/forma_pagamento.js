import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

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

function FormatarData(data){
    const yyyy = data.getFullYear();
    let mm = data.getMonth() + 1; // Months start at 0!
    let dd = data.getDate()

    if (dd < 10) dd = '0' + dd;
    if (mm < 10) mm = '0' + mm;

    //return dd + '/' + mm + '/' + yyyy;
    return [yyyy,mm,dd].join('-')
}

function Lista(){
    var params_get = { 
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        // texto : data.search.value,
        texto: $('#m_busca-forma_pagamento').val()
    }

    api_get('/forma_pagamento/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + r.descricao + '</span><br>'
            html += '    <b>Prazo médio:</b> <span>' + r.prazo_medio + '</span><br>'
            html += '    <b>Acréscimo:</b> <span>' + r.acrescimo + '</span><br>'
            html += '    <b>Desconto:</b> <span>' + r.desconto + '</span><br>'
            html += '    <b>Desc. máximo:</b> <span>' + r.desc_maximo + '</span><br>'
            html += '</li>'
        })

        $('#lista-forma_pagamento').html(html)
    })
}

function GetFormaPagamento() {
    $( "#modal-forma_pagamento" ).modal( "show" );

    Lista();
    $('#m_busca-forma_pagamento').on('keyup', ()=>{
        Lista();
    });

    $('#lista-forma_pagamento').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#forma_pagamento_id").val(lista[0].innerText);
        $("#forma_pagamento").text(lista[1].innerText);
        $( "#modal-forma_pagamento" ).modal( "hide" );

        SetParcelas()
    });
}

function SetParcelas(){
    var tabName = $('#tb_parcelas').prop("tagName");
    
    $('#tb_parcelas').html('')
    let strct = $('#forma_pagamento').text().split(' ')[0].split('/')
    
    if(strct != 'DIAS'){
        for(let i = 0; i < strct.length; i++){
            
            let data = new Date()
            if(strct[i] != 'ENTRADA'){
                data = new Date(Date.now() + strct[i] * 24*60*60*1000)
            }

            let html = '<li class="list-group-item">'
            html += '<input type=hidden class="parcelas_seq" value='+(i+1)+'>'

            html += '<b>Parcela:</b> '+(i+1)
            html += '<div class="input-group input-group-sm my-1">'
            html += '    <div class="input-group-prepend">'
            html += '        <span class="input-group-text">R$</span>'
            html += '    </div>'
            html += '   <input id=valor_parcela_'+i+' class="form-control form-control-sm decimalUnitVendas parcelas_valor">'
            html += '</div>'
            
            html += '<div class="input-group input-group-sm my-1">'
            html += '    <div class="input-group-prepend">'
            html += '        <span class="input-group-text"><i class="far fa-calendar"></i></span>'
            html += '    </div>'
            html += '   <input id=parcela_vencimento_'+i+' type=date class="form-control form-control-sm parcelas_vencimento" value='+FormatarData(data)+'>'
            html += '</div>'
            
            html += '<div class="input-group input-group-sm my-1">'
            html += '    <div class="input-group-prepend">'
            html += '        <span class="input-group-text">Tipo</span>'
            html += '    </div>'
            html += "   <select id='parcela_tipo_recebimento_"+i+"' class='form-control form-control-sm parcelas_tipo_recebimento'></select>"
            html += '</div>'

            html += '<b>Dia:</b> &nbsp; <span id="parcela_semana_'+i+'">'+semana[data.getDay()]+'</span><br>'
            html += '<b>Prazo:</b> &nbsp; <span id="parcela_span_'+i+'">'+PrazoParcela(data)+'</span>'

            html += '</li>'

            $('#tb_parcelas').append(html)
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

export { GetFormaPagamento }