import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

async function GetFaturamentoId(){
    let faturamento_id = $('#faturamento_id').val()
    $('#faturamento_spin').show()

    if(!faturamento_id){
        await api_get('/faturamentos/', { situacao: 'A' }).then(response => {
            faturamento_id = response.data[0].codigo
        })
    }
    api_get('/faturamentos/'+faturamento_id, { situacao: 'A' }).then(response => {
        $('#faturamento_spin').hide()

        if(response != null){
            $('#faturamento_id').val(response.codigo);
            $('#faturamento').text(response.codigo + " / " + response.razao_social);
            $('#faturamento_p').text('')

            SetFaturamentoDecimal(response.codigo, response)

            $('.parametro_campo').hide()
            response.parametro_campos.map(r=>{
                if(r.ativo == 'S'){
                    $('#campo_'+r.campo).show()
                }
            })

        }else{
            $('#faturamento_id').val('')
            $('#faturamento').text('')
            $('#faturamento_p').text('faturamento não encontrada')
        }
    })
}

function Lista() {
    var params_get = { 
        texto: $('#m_busca-faturamentos').val(),
        situacao: 'A'
    };
    
    // Função para formatar como moeda brasileira
    function formatarMoeda(valor) {
        // Converte para número e formata
        const numero = parseFloat(valor) || 0;
        return numero.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
            minimumFractionDigits: 2
        });
    }
    
    api_get('/faturamentos/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Série:</b> <span>' + r.serie.nome + '</span><br>'
            html += '    <b>Número NF:</b> <span>' + r.numero_nf + '</span><br>'
            html += '    <b>Total:</b> <span>' + formatarMoeda(r.total_nf) + '</span><br>'
            html += '</li>'
        })
        $('#lista-faturamentos').html(html)
    })
}

function GetFaturamentoMobile() {
    $( "#modal-faturamentos" ).modal( "show" );

    Lista();
    $('#m_busca-faturamentos').on('keyup', ()=>{
        Lista();
    });

    $('#lista-faturamentos').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#faturamento_id").val(lista[0].innerText);
        $("#faturamento").text(lista[1].innerText + " / " + lista[2].innerText);
        $( "#modal-faturamentos" ).modal( "hide" );
        
        SetFaturamentoDecimal(lista[0].innerText)
    });
}

async function SetFaturamentoDecimal(id, decimais = null){
    if(!decimais){
        await api_get('/faturamentos/'+id, { }).then(response => {
            if(response != null){
                decimais = response
            }
        })
    }

    $('#decimal_prod_unit').val(decimais.decimal_prod_unit)
    $('#decimal_prod_qtde').val(decimais.decimal_prod_qtde)
    $('#decimal_prod_unit_compras').val(decimais.decimal_prod_unit_compras)
    $('#decimal_prod_qtde_compras').val(decimais.decimal_prod_qtde_compras)
    $('#decimal_prod_unit_vendas').val(decimais.decimal_prod_unit_vendas)
    $('#decimal_prod_qtde_vendas').val(decimais.decimal_prod_qtde_vendas)
}

export { GetFaturamentoId, GetFaturamentoMobile }