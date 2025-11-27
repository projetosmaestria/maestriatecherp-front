import { api_post } from "../../helpers/api/post.js";
import { getDecimal } from "./helper.js"
import { TotalGeral } from "./helper_form_sale.js";

async function GetImpostos(id = null){
    try{
        let produtos = []

        for(let i = 0; i < $('.produtos_id').length; i++){
            if((id && $('.produtos_id')[i].value == id) || !id){
                var desc = $('.produtos_desc')[i].innerText.replace('.','').replace(',','.');
                var qtd = $('.produtos_qtd')[i].innerText.replace('.','').replace(',','.');
                var desc_qtd = desc * qtd;
                produtos.push({
                    sequencia:              $('.produtos_seq')[i].value,
                    produto_id:             $('.produtos_id')[i].value,
                    quantidade:             $('.produtos_qtd')[i].innerText.replace('.','').replace(',','.'),
                    valor_unitario:         $('.produtos_preco')[i].innerText.replace('.','').replace(',','.'),
                    valor_frete:            $('#valor_frete').val().replace('.','').replace(',','.'),
                    desconto:               desc_qtd,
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
            produtos,
            // Adicionar o valor total do frete para cálculo de impostos
            valor_frete_total: $('#valor_frete').val().replace('.','').replace(',','.') || 0,
            valor_seguro_total: $('#valor_seguro').val().replace('.','').replace(',','.') || 0
        }

        if(pedido.filial_id && pedido.cliente_id && pedido.produtos.length > 0){
            let result = await api_post("/pedido/imposto", JSON.stringify(pedido))
            return result
        }else{
            return null
        }
    }catch(error){
        throw error
    }
}

async function Impostos(){
    try{
        let result = await GetImpostos()
        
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
                TotalGeral();
                console.log(TotalGeral);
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

export { GetImpostos, Impostos }