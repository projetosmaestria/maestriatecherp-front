import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { GetVendedorId, GetVendedorMobile } from "../../pages/sales_modules/vendedor.js";
import { GetSetorEstoqueMobile } from "../../pages/sales_modules/setor_estoque.js";
import { GetCentroCustoMobile } from "../../pages/sales_modules/centro_custo.js";
import { GetListSpan } from "../../pages/sales_modules/helper.js"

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

    $(".parametro_campo").hide();
    response.parametro_campos.map((r) => {
      if (r.ativo == "S") {
        $("#campo_" + r.campo).show();
      }
    });

    SelectIndicadorPresenca(response.indicador_presenca);
    GetTransacao();
    SetEmpresaDecimal(response.codigo);
    Impostos();
  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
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
        
        SetEmpresaDecimal(lista[0].innerText)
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
  const btnAddProduto = $("#btnModalProduto");
  const btnAddPadronizado = $("#btnModalPadronizado");

  if (permiteProdutos) {
    produtosSection.removeClass("disabled-section");
    btnAddProduto.prop("disabled", false);
    btnAddPadronizado.prop("disabled", false);
  } else {
    produtosSection.addClass("disabled-section");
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

  $("#setor_btn").on("click", () => {
    GetSetorEstoqueMobile();
  });

  $("#centro_custo_btn").on("click", () => {
    GetCentroCustoMobile();
  });

  $("#vendedor_btn").on("click", () => {
    GetVendedorMobile();
  });

    document.querySelector('#modal-setEstoque .close').addEventListener('click', function() {
        $('#modal-setEstoque').modal('hide');
    });

    document.querySelector('#modal-setEstoque .btn-default').addEventListener('click', function() {
        $('#modal-setEstoque').modal('hide');
    });

})