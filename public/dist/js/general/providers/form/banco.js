import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { Datatable } from "./modal_datatable.js";

function ModalBancos(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/banco/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.nome);
                    objs.push(obj);
              });
              var json_data = {
                    "draw"            : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"            : objs
              };
              
              callback(json_data);
        })
    }

    Datatable('banco', 'banco-texto', ajax)
}

async function CarregaBancos(fornecedor = null) {
    if (fornecedor != null)
    {
        if (fornecedor.banco != '')
            api_get_id('/banco/', fornecedor.banco).then(response => {
                if (response) {
                    $('#banco').val(response.codigo)
                    $('#banco-texto').text(response.codigo + ' - ' + response.nome)
                }
            })

        $('#agencia').val(fornecedor.agencia)
        $('#conta').val(fornecedor.conta)
        $('#titular').val(fornecedor.titular)
        $('#chave_pix').val(fornecedor.chave_pix)
    }
}

function SalvarBancos(fornecedor){
    fornecedor.banco = $('#banco').val()
    fornecedor.agencia = $('#agencia').val()
    fornecedor.conta = $('#conta').val()
    fornecedor.titular = $('#titular').val()
    fornecedor.chave_pix = $('#chave_pix').val()

    return fornecedor
}

export { CarregaBancos, SalvarBancos, ModalBancos }