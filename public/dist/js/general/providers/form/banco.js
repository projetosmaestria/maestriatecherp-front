import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";

async function CarregaBancos(fornecedor = null) {
    if (fornecedor != null)
    {
        if (fornecedor.banco)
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

export { CarregaBancos, SalvarBancos }
