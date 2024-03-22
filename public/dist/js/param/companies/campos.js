import { api_get } from "../../helpers/api/get.js"
import { api_put } from "../../helpers/api/put.js"

$(function () {
    api_get('/empresa/'+$('#id_empresa').val(), {ativo:'S'}).then(result=>{
        $('#titulo_empresa').html("<h2>"+result.razao_social+"</h2>")
        
        let modulo = null
        let div = $('<div>')
        let div_row = $('<div class="row">')
        for(let i = 0; i < result.parametro_campos.length; i++){
            let r = result.parametro_campos[i]

            if(modulo != r.modulo){
                if(modulo){
                    div.append(div_row)
                    div_row = $('<div class="row">')
                }

                modulo = r.modulo
                switch(r.modulo){
                    case 'sales': div.append('<h4>Pedidos</h4>'); break
                }
            }

            let html = '<div class="col-sm-4">'
            +   '<div class="form-check my-2">'
            +       '<label class="form-check-label">'
            +            '<input type="checkbox" class="form-check-input" value="' + r.id + '" ' + (r.ativo=='S'?'checked':'') + '>' + r.descricao
            +        '</label>'
            +   '</div>'
            +'</div>'

            div_row.append(html)
        }
        div.append(div_row)
        $('#campos').html(div)
        
        // salvar
        $('input[type="checkbox"]').change(e=>{
            console.log(e.currentTarget.value, e.currentTarget.checked)

            let param = {
                id: e.currentTarget.value,
                ativo: e.currentTarget.checked?'S':'N'
            }
            api_put('/campos/', '', JSON.stringify(param))
        })
    })
});