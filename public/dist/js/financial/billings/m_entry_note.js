import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { GetVendedorId, GetVendedorMobile } from "../../pages/sales_modules/vendedor.js";
import { GetSetorEstoqueMobile } from "../../pages/sales_modules/setor_estoque.js";
import { GetCentroCustoMobile } from "../../pages/sales_modules/centro_custo.js";
import { GetListSpan } from "../../pages/sales_modules/helper.js";
import { Decimal, getDecimal, DecimalInterno, DecimalToFloat } from "../../pages/sales_modules/helper.js";
import {
  TotalGeral,
  ProdutoTotais,
  ServicoTotais,
  CalculaValorParcelas,
  SetParcelas,
} from "../../pages/sales_modules/helper_form_sale.js";
import { GetTransacao, SetEmpresaDecimal, atualizarEstadoFornecedor } from "./entry_note_helper.js";
import { ehCliente, escolherCliente } from "./utils/cliente_nota.js";

function GetFornecedorId() {
  if (ehCliente()) return;
  const fornecedorId = $("#fornecedor_id").val();
  if (!fornecedorId) return;

  $("#fornecedor_spin").show();
  api_get("/fornecedor/" + fornecedorId, { ativo: "S" }).then(
    (response) => {
      $("#fornecedor_spin").hide();

      if (response != null) {
        $("#fornecedor").text(response.codigo + " / " + (response.nome_fantasia || response.razao_social));
        $("#fornecedor_p").text("");

        // Atualiza o estado do fornecedor no helper para o cálculo de CFOP
        if (response.estado) {
          atualizarEstadoFornecedor(response.estado);
        }

        if (response.chave_pix) {
          $("#chave_pix").val(response.chave_pix);
          $("#chave_pix").attr("placeholder", "");
        } else {
          $("#chave_pix").val("");
          $("#chave_pix").attr(
            "placeholder",
            "O Fornecedor não possui Chave Pix Cadastrada"
          );
        }
      } else {
        $("#fornecedor_id").val("");
        $("#fornecedor").text("");
        $("#fornecedor_p").text("Fornecedor não encontrado");
        atualizarEstadoFornecedor(null);
        $("#chave_pix").val("");
        $("#chave_pix").attr(
          "placeholder",
          "O Fornecedor não possui Chave Pix Cadastrada"
        );
      }
    }
  );
}

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      filial_id = response.data[0].codigo;
    });
  }
  api_get("/empresa/" + filial_id, { situacao: "A" }).then((response) => {
    GetEmpresaIdData(response);
  });
}

function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(
      response.codigo + " / " + response.nome_reduz || response.razao_social
    );
    $("#empresa_p").text("");

    window.empresaVerRepetido = response.ver_repetido;
    if (typeof window.verificarProdutosDuplicadosPorEmpresa === 'function') {
      window.verificarProdutosDuplicadosPorEmpresa();
    }

    // $(".parametro_campo").hide();
    // response.parametro_campos.map((r) => {
    //   if (r.ativo == "S") {
    //     $("#campo_" + r.campo).show();
    //   }
    // });

    //SelectIndicadorPresenca(response.indicador_presenca);
    GetTransacao();
    SetEmpresaDecimal(response.codigo);
    //Impostos();
  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
  }
}

function ListaEmpresas() {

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

    ListaEmpresas();
    $('#m_busca-empresas').off('keyup').on('keyup', ()=>{
        ListaEmpresas();
    });

    $('#lista-empresas').off('click').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#filial_id").val(lista[0].innerText);
        $("#filial").text(lista[0].innerText + " / " + lista[1].innerText);
        $( "#modal-empresa" ).modal( "hide" );
        
        GetEmpresaId();
    });
}

function ListaFornecedores() {
    var params_get = { 
        //offset: data.start, 
        //limit: data.length, 
        //ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-fornecedores').val(),
        ativo: 'S'
    };
    
    api_get('/fornecedor/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Razão social:</b> <span>' + r.razao_social + '</span><br>'
            if(r.razao_social != r.nome_fantasia){
                html += '    <b>Nome fantasía:</b> <span>' + r.nome_fantasia + '</span><br>'
            }
            html += '    <b>Pessoa:</b> <span>' + ((r.fis_jur == "F") ? "Física" : "Jurídica") + '</span><br>'
            html += '</li>'
        })
        $('#lista-fornecedores').html(html)
    })

}

function GetFornecedorMobile() {
  $("#modal-fornecedor").modal("show");

  ListaFornecedores();
  $('#m_busca-fornecedores').off('keyup').on('keyup', ()=>{
      ListaFornecedores();
  });

  $('#lista-fornecedores').off('click').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#fornecedor_id").val(lista[0].innerText);
      // $("#fornecedor").text(lista[0].innerText + " / " + lista[1].innerText); // Removido pois GetFornecedorId atualizará
      GetFornecedorId();
      $( "#modal-fornecedor" ).modal( "hide" );
  });
}

function ListaPlanoFinanceiro() {
    var params_get = { 
        //offset: data.start, 
        //limit: data.length, 
        //ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-plano_financeiro').val(),
        ativo: 'S'
    };
    
    api_get('/plano_financeiro/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Cód. Contábil:</b> <span>' + r.cod_contabil + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + r.nome + '</span><br>'
            html += '    <b>Tipo Conta:</b> <span>' + r.tipo_conta + '</span><br>'
            html += '</li>'
        })
        $('#lista-plano_financeiro').html(html)
    })

}

function GetPlanoFinanceiroMobile() {
  $("#modal-plano_financeiro").modal("show");

  ListaPlanoFinanceiro();
  $('#m_busca-plano_financeiro').off('keyup').on('keyup', ()=>{
      ListaPlanoFinanceiro();
  });

  $('#lista-plano_financeiro').off('click').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#plano_financeiro_id").val(lista[0].innerText);
      $("#plano_financeiro").text(lista[0].innerText + " / " + lista[1].innerText);
      $( "#modal-plano_financeiro" ).modal( "hide" );
  });
}

function ListaFormaPagamento() {
    var params_get = { 
        //offset: data.start, 
        //limit: data.length, 
        //ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-forma_pagamento').val(),
        ativo: 'S'
    };
    
    api_get('/forma_pagamento/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + r.descricao + '</span><br>'
            html += '    <b>Prazo médio:</b> <span>' + r.prazo_medio + '</span><br>'
            html += '</li>'
        })
        $('#lista-forma_pagamento').html(html)
    })

}

function GetFormaPagamentoMobile() {
  $("#modal-forma_pagamento").modal("show");

  ListaFormaPagamento();
  $('#m_busca-forma_pagamento').off('keyup').on('keyup', ()=>{
      ListaFormaPagamento();
  });

  $('#lista-forma_pagamento').off('click').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#forma_pagamento_id").val(lista[0].innerText);
      $("#forma_pagamento").text(lista[0].innerText + " / " + lista[1].innerText);
      SetParcelas()
      $( "#modal-forma_pagamento" ).modal( "hide" );
  });
}

function ListaProjeto() {
    var params_get = { 
        //offset: data.start, 
        //limit: data.length, 
        //ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-projeto').val(),
        ativo: 'S'
    };
    
    api_get('/projeto/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.id_projeto + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + r.descricao + '</span><br>'
            //html += '    <b>Receita Estimada:</b> <span>' + r.rece_estimado + '</span><br>'
            //html += '    <b>Início Estimado:</b> <span>' + (moment(r.data_inicio_estimado).isValid()) ? moment(r.data_inicio_estimado).format('DD/MM/YYYY') : "" + '</span><br>'
            //html += '    <b>Fim Estimado:</b> <span>' + (moment(r.data_fim_estimado).isValid()) ? moment(r.data_fim_estimado).format('DD/MM/YYYY') : "" + '</span><br>'
            html += '</li>'
        })
        $('#lista-projeto').html(html)
    })

}

function GetProjetoMobile() {
  $("#modal-projeto").modal("show");

  ListaProjeto();
  $('#m_busca-projeto').off('keyup').on('keyup', ()=>{
      ListaProjeto();
  });

  $('#lista-projeto').off('click').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#projeto_id").val(lista[0].innerText);
      $("#projeto").text(lista[0].innerText + " / " + lista[1].innerText);
      $( "#modal-projeto" ).modal( "hide" );
      $("#atividade_id").val("");
      $("#atividade").text("");
  });
}

function ListaAtividade() {
    var params_get = { 
        //offset: data.start, 
        //limit: data.length, 
        //ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        id_projeto: $("input[name='id_projeto']").val(),
        texto: $('#m_busca-atividade').val(),
    };
    
    api_get('/projeto_atividade/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.id_atividade + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + r.descricao + '</span><br>'
            //html += '    <b>Esforço Estimada:</b> <span>' + r.esforco_estimado + '</span><br>'
            //html += '    <b>Receita Estimada:</b> <span>' + r.recebimento_estimado + '</span><br>'
            //html += '    <b>Início Estimado:</b> <span>' + (moment(r.data_inicio_estimado).isValid()) ? moment(r.data_inicio_estimado).format('DD/MM/YYYY') : "" + '</span><br>'
            //html += '    <b>Fim Estimado:</b> <span>' + (moment(r.data_fim_estimado).isValid()) ? moment(r.data_fim_estimado).format('DD/MM/YYYY') : "" + '</span><br>'
            html += '</li>'
        })
        $('#lista-atividade').html(html)
    })

}

function GetAtividadeMobile() {
  $("#modal-atividade").modal("show");

  ListaAtividade();
  $('#m_busca-atividade').off('keyup').on('keyup', ()=>{
      ListaAtividade();
  });

  $('#lista-atividade').off('click').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#atividade_id").val(lista[0].innerText);
      $("#atividade").text(lista[0].innerText + " / " + lista[1].innerText);
      $( "#modal-atividade" ).modal( "hide" );
  });
}


$(document).ready(() => {

  GetEmpresaId();

  $("#filial_btn").on("click", () => {
    GetEmpresaMobile();
  });

  $("#fornecedor_btn").on("click", () => {
    if (ehCliente()) { escolherCliente(); return; }
    GetFornecedorMobile();
  });

  $("#plano_financeiro_btn").on("click", () => {
    GetPlanoFinanceiroMobile();
  });

  $("#setor_btn").on("click", () => {
    GetSetorEstoqueMobile();
  });

  $("#centro_custo_btn").on("click", () => {
    GetCentroCustoMobile();
  });

  $("#vendedor_btn").on("click", () => {
    GetVendedorMobile();
  });

  $("#forma_pagamento_btn").on("click", () => {
    GetFormaPagamentoMobile();
  });

  $("#projeto_btn").on("click", () => {
    GetProjetoMobile();
  });

  $("#atividade_btn").on("click", () => {
    GetAtividadeMobile();
  });

  if ($("#fornecedor_id").val() != "") {
    GetFornecedorId();
  }

  document.querySelector('#modal-setEstoque .close').addEventListener('click', function() {
      $('#modal-setEstoque').modal('hide');
  });

  document.querySelector('#modal-setEstoque .btn-default').addEventListener('click', function() {
      $('#modal-setEstoque').modal('hide');
  });

})