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
    $('#m_busca-empresas').on('keyup', ()=>{
        ListaEmpresas();
    });

    $('#lista-empresas').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#filial_id").val(lista[0].innerText);
        $("#filial").text(lista[0].innerText + " / " + lista[1].innerText);
        $( "#modal-empresa" ).modal( "hide" );
        
        SetEmpresaDecimal(lista[0].innerText);
        GetTransacao();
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

            if (r.chave_pix) {
              $("#chave_pix").val(r.chave_pix);
              $("#chave_pix").attr("placeholder", "");
            } else {
              $("#chave_pix").val("");
              $("#chave_pix").attr(
                "placeholder",
                "O Fornecedor não possui Chave Pix Cadastrada"
              );
            }
        })
        $('#lista-fornecedores').html(html)
    })

}

function GetFornecedorMobile() {
  $("#modal-fornecedor").modal("show");

  ListaFornecedores();
  $('#m_busca-fornecedores').on('keyup', ()=>{
      ListaFornecedores();
  });

  $('#lista-fornecedores').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#fornecedor_id").val(lista[0].innerText);
      $("#fornecedor").text(lista[0].innerText + " / " + lista[1].innerText);
      $( "#modal-fornecedor" ).modal( "hide" );
  });
}

function SalvarNF() {
  let subregioes = [];
  if ($("#subregiao_id").val() != "")
    subregioes.push({ subregiao_id: $("#subregiao_id").val() });

  let contatos = [];
  let tb_codigo = $(".tb_codigo");
  let tb_nome = $(".tb_nome");
  let tb_telefone = $(".tb_telefone");
  let tb_email = $(".tb_email");
  let tb_observacoes = $(".tb_observacoes");

  for (let i = 0; i < tb_nome.length; i++) {
    contatos.push({
      codigo: tb_codigo[i].innerText,
      nome: tb_nome[i].innerText,
      telefone: tb_telefone[i].innerText,
      email: tb_email[i].innerText,
      observacoes: tb_observacoes[i].innerText,
    });
  }

  var body = {
    codigo: $('input[name="id"]').val(),
    fis_jur: $('input[name="tipo"]').val(),
    razao_social: $('input[name="razao_social"]').val(),
    nome_fantasia: $('input[name="nome_fantasia"]').val(),
    cnpj: $('input[name="cnpj"]').val(),
    inscricao: $('input[name="inscricao"]').val(),
    ativo: "S",
    telefone: $('input[name="telefone"]').val(),
    email: $('input[name="email"]').val(),
    cep: $('input[name="cep"]').val(),
    endereco: $('input[name="logradouro"]').val(),
    numero: $('input[name="numero"]').val(),
    bairro: $('input[name="bairro"]').val(),
    complemento: $('input[name="complemento"]').val(),
    cidade: $('input[name="cidade"]').val(),
    estado: $('select[name="estado"]').val(),
    codigo_ibge: $('input[name="codibge"]').val(),
    chave_pix: $('input[name="chave_pix"').val(),

    pais: 1058,
  };

  api_get("/fornecedor/")
    .then((response) => {
      let fornecedores = response.data || [];

      let docExiste = fornecedores.some(
        (fornecedor) => fornecedor.cnpj === body.cnpj
      );

      if (docExiste) {
        toastr["error"]("Este CPF/CNPJ já está cadastrado.");
        return;
      }

      api_post("/fornecedor/", JSON.stringify(body))
        .then(() => {
          toastr["success"](
            "Fornecedor #" + $("#id").val() + " salvo.",
            "Sucesso"
          );

          console.log(body)
          //location.href = "/financial/billings/entry_note";
        })
        .catch((error) => {
          toastr["error"]("Erro na comunicação com a API.");
        });
    })
    .catch((error) => {
      toastr["error"]("Erro ao verificar documento.");
    });
}

function EdicaoFornecedor(fornecedorId) {
  if (!fornecedorId) {
    Swal.fire({
      title: "Atenção",
      text: "ID do fornecedor não encontrado.",
      icon: "warning",
    });
    return;
  }
  $("#modal-edit_fornecedor").modal("show");

  api_get(`/fornecedor/${fornecedorId}`)
    .then((response) => {
      if (response && response.codigo) {
        $('[name="fornecedor_codigo"]').val(response.codigo);
        $('input[name="fornecedor_tipo"][value="' + response.tipo + '"]').prop(
          "checked",
          true
        );
        $(
          'input[name="fornecedor_ativo"][value="' + response.ativo + '"]'
        ).prop("checked", true);
        $('[name="fornecedor_cnpj"]').val(response.cnpj);
        $('[name="fornecedor_razao_social"]').val(response.razao_social);
        $('[name="fornecedor_nome_fantasia"]').val(response.nome_fantasia);
        $('[name="fornecedor_telefone"]').val(response.telefone);
        $('[name="fornecedor_email"]').val(response.email);
        $('[name="fornecedor_inscricao"]').val(response.inscricao);
        $('[name="fornecedor_cep"]').val(response.cep);
        $('[name="fornecedor_endereco"]').val(response.endereco);
        $('[name="fornecedor_numero"]').val(response.numero);
        $('[name="fornecedor_complemento"]').val(response.complemento);
        $('[name="fornecedor_bairro"]').val(response.bairro);
        $('[name="fornecedor_cidade"]').val(response.cidade);
        $('[name="fornecedor_estado"]').val(response.estado);
        $('[name="fornecedor_codibge"]').val(response.codigo_ibge);
        $('[name="fornecedor_chave_pix"]').val(response.chave_pix);
        $('[name="fornecedor_data_cadastro"]').val(
          moment(response.data_cadastro).isValid()
            ? moment(response.data_cadastro).format("DD/MM/YYYY")
            : ""
        );
      } else {
        console.error("Erro: API retornou sucesso como falso.", response);
        Swal.fire({
          title: "Atenção",
          text: "Erro ao carregar os dados do fornecedor.",
          icon: "warning",
        });
      }
    })
    .catch((error) => {
      console.error("Erro ao buscar detalhes do fornecedor:", error);
    });
}

function SalvarEditForn() {
  let codigo = $('input[name="fornecedor_codigo"]').val();

  if (!codigo) {
    Swal.fire({
      title: "Atenção",
      text: "Código do Fornecedor não encontrado.",
      icon: "warning",
    });
    return;
  }

  var body = {
    codigo: codigo,
    tipo: $('input[name="fornecedor_tipo"]:checked').val(),
    ativo: $('input[name="fornecedor_ativo"]:checked').val(),
    cnpj: $('input[name="fornecedor_doc"]').val(),
    nome: $('input[name="fornecedor_nome"]').val(),
    apelido: $('input[name="fornecedor_apelido"]').val(),
    telefone: $('input[name="fornecedor_telefone"]').val(),
    email: $('input[name="fornecedor_email"]').val() || "",
    inscricao: $('input[name="fornecedor_inscricao"]').val() || "",
    cep: $('input[name="fornecedor_cep"]').val() || "",
    endereco: $('input[name="fornecedor_endereco"]').val() || "",
    numero: $('input[name="fornecedor_numero"]').val() || "",
    complemento: $('input[name="fornecedor_complemento"]').val() || "",
    bairro: $('input[name="fornecedor_bairro"]').val(),
    cidade: $('input[name="fornecedor_cidade"]').val(),
    estado: $('input[name="fornecedor_estado"]').val(),
    codigo_ibge: $('input[name="fornecedor_codibge"]').val(),
    chave_pix: $('textarea[name="fornecedor_chave_pix"]').val(),
  };

  api_put(`/fornecedor/`, codigo, JSON.stringify(body))
    .then((response) => {
      toastr["success"]("Fornecedor #" + numero_nf + " salvo.", "Sucesso");
      $("#modal-edit_fornecedor").modal("hide");
    })
    .catch((error) => {
      toastr["danger"]("Erro na comunicação com a API.");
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
  $('#m_busca-plano_financeiro').on('keyup', ()=>{
      ListaPlanoFinanceiro();
  });

  $('#lista-plano_financeiro').on('click', 'li', function () {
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
  $('#m_busca-forma_pagamento').on('keyup', ()=>{
      ListaFormaPagamento();
  });

  $('#lista-forma_pagamento').on('click', 'li', function () {
      let lista = GetListSpan(this.childNodes)
      
      $("#forma_pagamento_id").val(lista[0].innerText);
      $("#forma_pagamento").text(lista[0].innerText + " / " + lista[1].innerText);
      SetParcelas()
      $( "#modal-forma_pagamento" ).modal( "hide" );
  });
}

function SetEmpresaDecimal(id) {
  api_get("/empresa/" + id, {}).then((response) => {
    if (response != null) {
      $("#decimal_prod_unit").val(response.decimal_prod_unit);
      $("#decimal_prod_qtde").val(response.decimal_prod_qtde);
      $("#decimal_prod_unit_compras").val(response.decimal_prod_unit_compras);
      $("#decimal_prod_qtde_compras").val(response.decimal_prod_qtde_compras);
      $("#decimal_prod_unit_vendas").val(response.decimal_prod_unit_vendas);
      $("#decimal_prod_qtde_vendas").val(response.decimal_prod_qtde_vendas);
      $("#cobranca_frete").val(response.cobranca_frete);
    }
  });
}

function GetTransacao() {
  const filialId = $("#filial_id").val();

  if (!filialId) {
    $("#transacao").html(
      '<option value="">Selecione uma empresa primeiro</option>'
    );
    return;
  }

  const params = {
    filial: filialId,
    ativo: "S",
    ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]),
  };

  api_get("/transacao/", params)
    .then((response) => {
      let html = '<option value="">Selecione...</option>';

      if (response.data && response.data.length > 0) {
        const transacoesEntrada = response.data.filter(
          (item) => item.ent_sai === "E"
        );

        if (transacoesEntrada.length > 0) {
          transacoesEntrada.forEach((item) => {
            const series =
              item.series && Array.isArray(item.series) ? item.series : [];

            const dataAttributes = {
              series: series,
              produtos: item.produtos || "S",
              centro_custo: item.centro_custo || null,
              depart: item.depart || null,
              setor: item.setor || null,
            };

            html += `<option value="${item.codigo}" 
                     data-series='${JSON.stringify(series)}'
                     data-produtos='${dataAttributes.produtos}'
                     data-centro_custo='${JSON.stringify(
                       dataAttributes.centro_custo
                     )}'
                     data-depart='${JSON.stringify(dataAttributes.depart)}'
                     data-setor='${JSON.stringify(dataAttributes.setor)}'>
                     ${item.nome}</option>`;
          });
        } else {
          html +=
            '<option value="" disabled>Nenhuma transação de entrada disponível para esta filial</option>';
        }
      } else {
        html +=
          '<option value="" disabled>Nenhuma transação disponível para esta filial</option>';
      }

      $("#transacao").html(html);
    })
    .catch((error) => {
      console.error("Erro ao carregar transações:", error);
      $("#transacao").html(
        '<option value="" disabled>Erro ao carregar transações</option>'
      );
    });
}

async function atualizarCamposTransacao(transacaoId) {
  if (!transacaoId) {
    $("#plano_financeiro_id").val("");
    $("#plano_financeiro").text("");
    $("#centro_custo_id").val("");
    $("#centro_custo").text("");
    $("#setor_id").val("");
    $("#setor").text("");
    return;
  }

  try {
    const selectedOption = $("#transacao option:selected");
    const transacaoData = selectedOption.data();

    if (transacaoData.centro_custo && transacaoData.centro_custo.codigo) {
      $("#plano_financeiro_id").val(transacaoData.centro_custo.codigo);
      $("#plano_financeiro").text(
        `${transacaoData.centro_custo.codigo} / ${
          transacaoData.centro_custo.nome || ""
        }`
      );
    } else {
      $("#plano_financeiro_id").val("");
      $("#plano_financeiro").text("");
    }

    if (transacaoData.depart && transacaoData.depart.codigo) {
      $("#centro_custo_id").val(transacaoData.depart.codigo);
      $("#centro_custo").text(
        `${transacaoData.depart.codigo} / ${transacaoData.depart.nome || ""}`
      );
    } else {
      $("#centro_custo_id").val("");
      $("#centro_custo").text("");
    }

    if (transacaoData.setor && transacaoData.setor.codigo) {
      $("#setor_id").val(transacaoData.setor.codigo);
      $("#setor").text(
        `${transacaoData.setor.codigo} / ${transacaoData.setor.nome || ""}`
      );
    } else {
      $("#setor_id").val("");
      $("#setor").text("");
    }
  } catch (error) {
    console.error("Erro ao processar dados da transação:", error);
    $("#plano_financeiro_id").val("");
    $("#plano_financeiro").text("");
    $("#centro_custo_id").val("");
    $("#centro_custo").text("");
    $("#setor_id").val("");
    $("#setor").text("");
  }
}

async function carregarSeries(transacaoId) {
  const filialId = $("#filial_id").val(); // Obtém a filial do mesmo select
  
  if (!transacaoId || !filialId) {
    $("#serie").html('<option value="">Selecione uma transação e filial</option>');
    return;
  }

  try {
    // Adiciona a filial como parâmetro na chamada
    const response = await api_get(`/transacao/${transacaoId}/series`, { filial: filialId });

    let html = '<option value="">Selecione uma série...</option>';

    if (response.data && response.data.length > 0) {
      response.data
        .sort((a, b) => a.nome.localeCompare(b.nome))
        .forEach((serie) => {
          html += `<option value="${serie.codigo}">${serie.nome}</option>`;
        });
    } else {
      html += '<option value="" disabled>Nenhuma série disponível para esta filial</option>';
    }

    $("#serie").html(html);
  } catch (error) {
    console.error("Erro ao carregar séries:", error);
    $("#serie").html(
      '<option value="" disabled>Erro ao carregar séries</option>'
    );
  }
}

$("#transacao").on("change", function () {
  const transacaoId = $(this).val();
  carregarSeries(transacaoId);
  atualizarCamposTransacao(transacaoId);
});

$(document).on("change", "#transacao", function () {
  const selectedOption = $(this).find("option:selected");
  const seriesData = selectedOption.data("series");
  const permiteProdutos = selectedOption.data("produtos") === "S";

  const produtosSection = $("#campo_bloco_produtos");
  const parcelasSection = $("#campo_bloco_parcelas");
  const btnAddProduto = $("#btnModalProduto");
  const btnAddPadronizado = $("#btnModalPadronizado");

  if (permiteProdutos) {
    produtosSection.removeClass("disabled-section");
    parcelasSection.removeClass("disabled-section");
    btnAddProduto.prop("disabled", false);
    btnAddPadronizado.prop("disabled", false);
  } else {
    produtosSection.addClass("disabled-section");
    parcelasSection.addClass("disabled-section");
    btnAddProduto.prop("disabled", true);
    btnAddPadronizado.prop("disabled", true);
  }

  let html = '<option value="">Selecione...</option>';

  if (seriesData && Array.isArray(seriesData)) {
    seriesData
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .forEach((serie) => {
        html += `<option value="${serie.codigo}">${serie.nome}</option>`;
      });
  } else {
    html += '<option value="" disabled>Nenhuma série disponível</option>';
  }

  $("#serie").html(html);
});


$(document).ready(() => {

  GetEmpresaId();

  $("#filial_btn").on("click", () => {
    GetEmpresaMobile();
  });

  $("#fornecedor_btn").on("click", () => {
    GetFornecedorMobile();
  });

  $("#novoFornecedor_btn").on("click", () => {
    SalvarNF();
  });

  $(document).on("click", ".btn-edit-forn", function () {
    var fornecedorId = $(this).data("id");
    EdicaoFornecedor(fornecedorId);
  });

  $("#editForn_btn").on("click", () => {
    SalvarEditForn();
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

  document.querySelector('#modal-setEstoque .close').addEventListener('click', function() {
      $('#modal-setEstoque').modal('hide');
  });

  document.querySelector('#modal-setEstoque .btn-default').addEventListener('click', function() {
      $('#modal-setEstoque').modal('hide');
  });

})