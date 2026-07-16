import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

async function GetEmpresaId(){
    let filial_id = $('#filial_id').val()
    $('#filial_spin').show()

    if(!filial_id){
        await api_get('/empresa/', { situacao: 'A' }).then(response => {
            filial_id = response.data[0].codigo
        })
    }
    api_get('/empresa/'+filial_id, { situacao: 'A' }).then(response => {
        $('#filial_spin').hide()

        if(response != null){
            $('#filial_id').val(response.codigo);
            $('#filial').text(response.codigo + " / " + response.razao_social);
            $('#empresa_p').text('')

            SetEmpresaDecimal(response.codigo, response)

            $('.parametro_campo').hide()
            response.parametro_campos.map(r=>{
                if(r.ativo == 'S'){
                    $('#campo_'+r.campo).show()
                }
            })

            // Indicador de presença
            if(!$('#indicador_presenca').val() || !$('#cliente_id').val()){
                $('#indicador_presenca').val(response.indicador_presenca)
            }
            
            // Carregar séries da empresa
            GetSerie();
        }else{
            $('#filial_id').val('')
            $('#filial').text('')
            $('#empresa_p').text('Empresa não encontrada')
        }
    })
}


function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");

    // Carregar séries da empresa
    GetSerie();
    
    // Ocultar/mostrar campos conforme parâmetros
    $(".parametro_campo").hide();
    if (response.parametro_campos) {
      response.parametro_campos.map((r) => {
        if (r.ativo == "S") {
          $("#campo_" + r.campo).show();
        }
      });
    }
  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
  }
}

function GetSerie() {
  if ($("#filial_id").val() != "") {
    let params_get = {
      filial: $("#filial_id").val(),
    };

    api_get("/serie/", params_get).then((response) => {
      let html = '<option value="">Selecione...</option>';
      
      // Verifique se há dados
      if (response && response.data && response.data.length > 0) {
        response.data.forEach((item) => {
          // Use item.codigo se existir, caso contrário use item.id
          const valor = item.codigo || item.id;
          const texto = item.nome || item.descricao || `Série ${valor}`;
          html += `<option value='${valor}'>${texto}</option>`;
        });
      } else {
        html = '<option value="">Nenhuma série encontrada</option>';
      }
      
      $("#serie").html(html);
      
      // Se estiver em modo de edição, selecione a série correta
      const serieSelecionada = $("#serie_selecionada").val();
      if (serieSelecionada) {
        $("#serie").val(serieSelecionada);
      }
    }).catch((error) => {
      console.error("Erro ao carregar séries:", error);
      $("#serie").html('<option value="">Erro ao carregar séries</option>');
    });
  } else {
    $("#serie").html('<option value="">Selecione uma empresa primeiro</option>');
  }
}

function Lista() {

    var params_get = { 
        //offset: data.start, 
        //limit: data.length, 
        //ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-empresas').val(),
        situacao: 'A'
    };
    
    api_get('/empresa/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Razão social:</b> <span>' + r.razao_social + '</span><br>'
            if(r.razao_social != r.nome_fantasia){
                html += '    <b>Nome fantasía:</b> <span>' + r.nome_fantasia + '</span><br>'
            }
            html += '    <b>CPF/CNPJ:</b> <span>' + r.cnpj + '</span><br>'
            html += '</li>'
        })
        $('#lista-empresas').html(html)
    })

}

function GetEmpresaMobile() {
    $( "#modal-empresa" ).modal( "show" );

    Lista();
    $('#m_busca-empresas').on('keyup', ()=>{
        Lista();
    });

    $('#lista-empresas').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#filial_id").val(lista[0].innerText);
        $("#filial").text(lista[0].innerText + " / " + lista[1].innerText);
        $( "#modal-empresa" ).modal( "hide" );
        
        // Recarrega todas as configurações, decimais, séries e atualiza a visibilidade dos campos parametrizados no mobile
        GetEmpresaId();
    });
}

async function SetEmpresaDecimal(id, decimais = null){
    if(!decimais){
        await api_get('/empresa/'+id, { }).then(response => {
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

// Exportar GetSerie para uso externo
export { GetEmpresaId, GetEmpresaMobile, GetSerie }