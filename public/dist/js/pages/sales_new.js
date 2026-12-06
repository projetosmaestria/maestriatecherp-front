import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_put } from "../helpers/api/put.js";
import { tratarConflitoVenda, versaoDoFormulario } from "../helpers/conflito_venda.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { Impostos, lerItens, ativarCalculo } from "./sales_modules/impostos.js";
import {
  iniciarCamposFiscais,
  carregarTransacoes,
  consumidorDoCliente,
  definirPresenca,
  camposFiscaisGravacao,
  faltaTransacaoParaFinalizar,
} from "./sales_modules/campos_fiscais.js";
import { GetVendedorId, GetVendedorMobile } from "./sales_modules/vendedor.js";
import {
  GetTecnicoExId,
  GetTecnicoExMobile,
} from "./sales_modules/tecnicoex.js";
import {
  GetTecnicoOsId,
  GetTecnicoOsMobile,
} from "./sales_modules/tecnicoos.js";
import { buscarCliente } from "../helpers/buscas/cliente.js";
import { datatable as dtFilial } from "../param/companies/utils/datatable.js";
import { datatable as dtVendedor } from "../general/collaborators/utils/datatable.js";
import { datatable as dtTecnicoEx } from "../general/collaborators/utils/datatable.js";
import { datatable as dtTecnicoOs } from "../general/collaborators/utils/datatable.js";
import { datatable_sector } from "../purchase/sectors/utils/datatable.js";
import { datatable as dtCentroCusto } from "../financial/costs_center/utils/datatable.js";
import { datatable as dtTipo } from "../general/order_types/utils/datatable.js";
import { datatable as dtTipoOs } from "../general/type_os/utils/datatable.js";
import { datatable as dtProdClie } from "../general/prod_clie/utils/datatable.js";
import { datatable_brands as dtMarca } from "../general/brands/utils/datatable.js";
import { Decimal, getDecimal, DecimalInterno, DecimalToFloat, getSalesRedirectUrl } from "./sales_modules/helper.js";
import {
  TotalGeral,
  ProdutoTotais,
  ServicoTotais,
  CalculaValorParcelas,
  SetParcelas,
  ligarDescontoGeral,
  conferirParcelasAntesDeGravar,
} from "./sales_modules/helper_form_sale.js";
// Preço de venda do item: tabela do item, liberação do supervisor e aviso de itens abaixo do mínimo
import { extrasDoItem, conferirAntesDeGravar, pedirAutorizacaoDesconto } from "./sales_modules/preco_venda.js";

// Impostos pela API (POST /fiscal/impostos) nesta tela
ativarCalculo();

// Presença padrão (empresa/cliente) no índice do desktop: 6 vira 9 ("outros") no select, que usa o código da NF-e
function SelectIndicadorPresenca(id) {
  if (!$("#indicador_presenca").val() || !$("#cliente_id").val()) {
    definirPresenca(id);
  }
  // if($('#cliente_id').val() == ''){
  //     let options = $('#indicador_presenca')[0].children
  //     for(let i = 0; i < options.length; i++){
  //         if(options[i].value == id){
  //             options[i].selected = true
  //         }
  //     }
  // }
}

function GetParametros() {
  api_get("/parametros/", {}).then((response) => {
    // 100 = sem limite global: o limite é de cada item (POST /pedidos_venda/precos, mostrado no modal do produto)
    if (parseFloat(response.desconto_maximo) > 0 && parseFloat(response.desconto_maximo) < 100) {
      localStorage.setItem(
        "desconto_maximo",
        parseFloat(response.desconto_maximo)
      );
      let txt = "Máximo de " + response.desconto_maximo + "%";
      $(".per_desc_max").text(txt.replace(".", ","));
    } else {
      localStorage.setItem("desconto_maximo", 100);
    }
  });
}

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      //GetEmpresaIdData(response.data[0])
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
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");

    $(".parametro_campo").hide();
    response.parametro_campos.map((r) => {
      if (r.ativo == "S") {
        $("#campo_" + r.campo).show();
      }
    });

    SelectIndicadorPresenca(response.indicador_presenca);
    GetSerie();
    SetEmpresaDecimal(response.codigo);
    // Transações da empresa (e a padrão, que esconde o campo); recalcula os impostos ao terminar
    carregarTransacoes();
    // Projeto/atividade obrigatórios conforme a empresa (general/sales/formulario_venda.js)
    if (typeof window.aoTrocarEmpresaVenda === "function") window.aoTrocarEmpresaVenda(response.codigo);
  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
  }
}

function getEmpresa() {
  $("#modal-empresa").modal("show");

  $("#datatable-empresa").DataTable().destroy();
  dtFilial(true, "#datatable-empresa");

  $("#datatable-empresa tbody").on("click", "tr", function () {
    $("#filial_id").val(this.childNodes[0].innerText);
    $("#filial").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    $("#modal-empresa").modal("hide");
    
    // Recarrega todas as configurações, decimais, séries e atualiza a visibilidade dos campos parametrizados da tela de orçamento
    GetEmpresaId();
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
      // Máscaras do valor unitário e da quantidade com as casas desta empresa (helper_form_sale.js)
      if (typeof window.atualizarMascarasVendas === "function") window.atualizarMascarasVendas();
    }
  });
}

function GetClienteId(aplicarPadroes = true) {
  $("#cliente_spin").show();
  api_get("/cliente/" + $("#cliente_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#cliente_spin").hide();

      if (response != null) {
        let nome = NomeCliente(response);
        $("#cliente").text(response.codigo + " / " + nome);
        $("#cliente_p").text("");

        // Tipo de recebimento padrão do cliente: vale para as parcelas geradas depois (ParcelasEventos), inclusive
        // quando a forma de pagamento é trocada; as parcelas já gravadas mantêm o tipo delas
        $("#tb_parcelas").attr(
          "data-tipo-recebimento-padrao",
          response.tipo_recebimento_padrao ? response.tipo_recebimento_padrao.codigo : ""
        );

        // Pedido já gravado: só exibe o nome, sem trocar vendedor, tabela, pagamento e itens
        if (!aplicarPadroes) return;

        // vendedor
        if (response.vendedor != null) {
          $("#vendedor_id").val(response.vendedor.codigo);
          $("#vendedor").text(
            response.vendedor.codigo + " / " + response.vendedor.nome
          );

          // setor de estoque
          if (response.vendedor.setor_obj != null) {
            $("#setor_id").val(response.vendedor.setor_obj.codigo);
            $("#setor").text(
              response.vendedor.setor_obj.codigo +
                " / " +
                response.vendedor.setor_obj.nome
            );
          }

          GetVendedorId();
        }

        // indicador de presença (índice do desktop → código da NF-e) e consumidor final do cadastro
        if (response.indicador_presenca >= 0) {
          definirPresenca(response.indicador_presenca);
        }
        consumidorDoCliente(response);

        // transportadora
        if (response.transportadora != null) {
          $("#transportadora_id").val(response.transportadora.codigo);
          $("#transportadora").text(
            response.transportadora.codigo +
              " / " +
              response.transportadora.razao_social
          );
        }

        // frete
        $("#frete").val(response.frete);

        // tabela de preços
        let tabelas_id = [];
        if (response.tabelas != null && response.tabelas.length > 0) {
          let tabOk = false;
          for (let i = 0; i < response.tabelas.length; i++) {
            tabelas_id.push(response.tabelas[i].codigo);

            if (response.tabelas[i].padrao == "S" && !tabOk) {
              $("#tabela_id").val(response.tabelas[i].codigo);
              $("#tabela").text(
                response.tabelas[i].codigo +
                  " / " +
                  response.tabelas[i].descricao
              );
              tabOk = true;
            }
          }

          if (!tabOk && response.tabelas.length > 0) {
            $("#tabela_id").val(response.tabelas[0].codigo);
            $("#tabela").text(
              response.tabelas[0].codigo + " / " + response.tabelas[0].descricao
            );
          }
        } else {
          // Carrega tabela padrão
          api_get("/tabela_precos/", { padrao: "S" }).then((tabelas) => {
            tabelas_id.push(tabelas.data[0].codigo);

            $("#tabela_id").val(tabelas.data[0].codigo);
            $("#tabela").text(
              tabelas.data[0].codigo + " / " + tabelas.data[0].descricao
            );
          });
        }
        ClienteProdutoTabPreco(tabelas_id);

        // forma de pagamento
        if (response.forma_pagamento_padrao != null) {
          $("#forma_pagamento_id").val(response.forma_pagamento_padrao.codigo);
          $("#forma_pagamento").text(response.forma_pagamento_padrao.descricao);
          SetParcelas();
        }

        // tipo de recebimento
        if (response.tipo_recebimento_padrao != null) {
          $(".parcelas_tipo_recebimento").val(
            response.tipo_recebimento_padrao.codigo
          );
        }

        SelectIndicadorPresenca(response.indicador_presenca);
        Impostos();
      } else {
        $("#cliente_id").val("");
        $("#cliente").text("");
        $("#cliente_p").text("Cliente não encontrado");
      }
    }
  );
}

// Fantasia preenchida só com símbolos (ex.: "********") é ignorada
function NomeCliente(cliente) {
  const fantasia = /[\p{L}\p{N}]/u.test(cliente.apelido || "") ? cliente.apelido.trim() : "";
  return fantasia && fantasia !== cliente.nome ? fantasia + " / " + cliente.nome : cliente.nome;
}

function SelecionarCliente(cliente) {
  const nome = NomeCliente(cliente);
  $("#cliente_id").val(cliente.codigo);
  $("#cliente").text(cliente.codigo + " / " + nome);
  $("#cliente").removeClass("is-invalid");
  $("#pc_cliente_id").val(cliente.codigo);
  $("#pc_cliente").text(cliente.codigo + " / " + nome);
  GetClienteId();
  GetTabelaPrecoId();
}

// Busca de cliente comum do SAX Web (helpers/buscas/cliente.js): ativos, a carteira do vendedor conferida pela API
// (vendedor_id = o logado, como a busca antiga do lançamento) e o botão de alterar o cadastro sem sair da tela.
// Ao escolher: SelecionarCliente (vendedor, setor, tabela e preços do cliente, como antes).
function getCliente() {
  buscarCliente({
    titulo: "Selecionar cliente",
    params: { ativo: "S", vendedor_id: window.userId },
    aoSelecionar: SelecionarCliente,
    aoEditar: (cliente) => {
      // O modal de edição abre por cima da busca (que fica aberta para escolher o cliente depois)
      $("#modal-edit_cliente")
        .one("shown.bs.modal", function () {
          $(this).css("z-index", 1075);
          $(".modal-backdrop").last().css("z-index", 1070);
        })
        .one("hidden.bs.modal", function () {
          $(this).css("z-index", "");
          if ($(".modal.show").length) $("body").addClass("modal-open");
        });
      EdicaoCliente(cliente.codigo);
    },
  });
}

async function ClienteProdutoTabPreco(tabelas) {
  if ($(".produtos_id").length === 0) return;

  var s =
    '<div class="spinner-border mt-2"><span class="sr-only">Carregando...</span></div>';
  $("#campo_bloco_produtos .card-body").append(
    '<div class="overlay-spinner text-center">' + s + "</div>"
  );

  let remover = [];

  let produtos = $(".produtos_id");
  for (let i = 0; i < produtos.length; i++) {
    let tab_prod = [];
    let prod = await api_get("/produto/" + produtos[i].value, {});

    // tabela padrão
    tab_prod.push(prod.tabela.codigo);

    // tabelas relacionadas
    for (let x = 0; x < prod.tabelas.length; x++) {
      tab_prod.push(prod.tabelas[x].codigo);
    }

    const set1 = new Set(tabelas);
    const commonItems = tab_prod.filter((item) => set1.has(item));

    if (commonItems.length == 0) {
      remover.push(prod.codigo);
    }
  }

  if (remover.length > 0) {
    //sweetalert informando que os produtos serão removidos
    Swal.fire({
      title: "Remoção de produtos",
      text: "Os produtos que não possuem a mesma tabela de preços serão removidos",
      icon: "warning",
    });
    $(".produtos_id")
      .filter((_, el) => remover.includes(el.value) || remover.includes(Number(el.value)))
      .closest(".produto_tr")
      .remove();
    ProdutoTotais();
  }

  $(".overlay-spinner").remove();
}

function getVendedor() {
  $("#modal-vendedor").modal("show");
  $("#datatable-vendedor").DataTable().destroy();
  dtVendedor(true, "#datatable-vendedor");

  $("#datatable-vendedor tbody").on("click", "tr", function () {
    //SetVendedor(dt_vendedor.row( this ).data())
    SetVendedor(this.childNodes);
    GetTabelaPrecoId();
    $("#modal-vendedor").modal("hide");
  });
}

function SetVendedor(data) {
  $("#vendedor_id").val(data[0].innerText);
  $("#vendedor").text(data[0].innerText + " / " + data[1].innerText);
  GetVendedorId();
}

function getTecnicoEx() {
  $("#modal-tecnicoex").modal("show");
  $("#datatable-tecnicoex").DataTable().destroy();
  dtTecnicoEx(true, "#datatable-tecnicoex");

  $("#datatable-tecnicoex tbody").on("click", "tr", function () {
    //SetVendedor(dt_vendedor.row( this ).data())
    SetTecnicoEx(this.childNodes);
    GetTabelaPrecoId();
    $("#modal-tecnicoex").modal("hide");
  });
}

function SetTecnicoEx(data) {
  $("#tecnicoex_id").val(data[0].innerText);
  $("#tecnicoex").text(data[0].innerText + " / " + data[1].innerText);
  GetTecnicoExId();
}

function getTecnicoOs() {
  $("#modal-tecnicoos").modal("show");
  $("#datatable-tecnicoos").DataTable().destroy();
  dtTecnicoOs(true, "#datatable-tecnicoos");

  $("#datatable-tecnicoos tbody").on("click", "tr", function () {
    //SetVendedor(dt_vendedor.row( this ).data())
    SetTecnicoOs(this.childNodes);
    GetTabelaPrecoId();
    $("#modal-tecnicoos").modal("hide");
  });
}

function SetTecnicoOs(data) {
  $("#tecnicoos_id").val(data[0].innerText);
  $("#tecnicoos").text(data[0].innerText + " / " + data[1].innerText);
  GetTecnicoExId();
}

function GetSetorEstoqueId() {
  $("#setor_spin").show();
  api_get("/setor/" + $("#setor_id").val(), { ativo: "S" })
    .then((response) => {
      $("#setor_spin").hide();

      if (response) {
        $("#setor").text(response.codigo + " / " + response.nome);
        $("#setor_p").text("");
      } else {
        $("#setor_id").val("");
        $("#setor").text("");
        $("#setor_p").text("Setor não encontrado");
      }
    })
    .catch((error) => {
      $("#setor_spin").hide();
    });
}

function getEstoque() {
  $("#modal-setEstoque .modal-title").html("Setor Estoque");
  $("#modal-setEstoque").modal("show");

  $("#datatable-dt_setEstoque").DataTable().destroy();
  // Setores só da empresa do registro com o parâmetro SETOR_ESTOQU_FILIAL_SELECIONADA (sem a 050.08); senão, de todas as
  // empresas liberadas, como o desktop (regras lidas por general/sales/formulario_venda.js)
  var dt_setEstoque = datatable_sector(true, "#datatable-dt_setEstoque", {
    filial: () => (window.regrasFormularioVenda && window.regrasFormularioVenda.setor_da_empresa ? $("#filial_id").val() : ""),
  });

  $("#datatable-dt_setEstoque tbody").off("click").on("click", "tr", function () {
    if ($(this).find("td.dataTables_empty").length) return;
    let setorCodigo = this.childNodes[0].innerText.trim();
    let setorNome = this.childNodes[2].innerText.trim();

    $("#setor_id").val(setorCodigo);
    $("#setor").text(setorCodigo + " / " + setorNome);
    $("#modal-setEstoque").modal("hide");
  });
}

function GetCentroCustoId() {
  if (!$("#centro_custo_id").val()) {
    $("#centro_custo").text("");
    $("#centro_custo_p").text("");
    return;
  }

  $("#centro_custo_spin").show();
  api_get("/centro_custo/" + $("#centro_custo_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#centro_custo_spin").hide();

      if (response != null) {
        $("#centro_custo").text(response.codigo + " / " + response.nome);
        $("#centro_custo_p").text("");
      } else {
        $("#centro_custo_id").val("");
        $("#centro_custo").text("");
        $("#centro_custo_p").text("Centro de custo não encontrado");
      }
    }
  );
}

function getCentroCusto() {
  $("#modal-centro_custo").modal("show");
  $("#datatable-centro_custo").DataTable().destroy();
  var dt_centro_custo = dtCentroCusto(true, "#datatable-centro_custo");

  $("#datatable-centro_custo tbody").on("click", "tr", function () {
    $("#centro_custo_id").val(dt_centro_custo.row(this).data()[0]);
    $("#centro_custo").text(
      dt_centro_custo.row(this).data()[0] +
        " / " +
        dt_centro_custo.row(this).data()[1]
    );
    $("#modal-centro_custo").modal("hide");
  });
}

function GetTipoPedidoId() {
  if (!$("#tipo_pedido_id").val()) {
    $("#tipo_pedido").text("");
    $("#tipo_pedido").text("");
    return;
  }

  $("#tipo_pedido_spin").show();
  api_get("/tipo_pedido/" + $("#tipo_pedido_id").val(), { ativo: "1" }).then(
    (response) => {
      $("#tipo_pedido_spin").hide();

      if (response != null) {
        $("#tipo_pedido").text(response.codigo + " / " + response.tipo);
        $("#tipo_pedido_p").text("");
      } else {
        $("#tipo_pedido_id").val("");
        $("#tipo_pedido").text("");
        $("#tipo_pedido_p").text("Tipo de pedido não encontrado");
      }
    }
  );
}

function getTipoPedido() {
  $("#modal-tipo_pedido").modal("show");

  // Destroi o DataTable existente antes de recriá-lo
  $("#datatable-tipo_pedido").DataTable().destroy();
  var dt_tipo_pedido = dtTipo(true, "#datatable-tipo_pedido");

  // Remove eventos anteriores para evitar múltiplas atribuições
  $("#datatable-tipo_pedido tbody")
    .off("click", "tr")
    .on("click", "tr", function () {
      var rowData = dt_tipo_pedido.row(this).data();
      if (rowData) {
        // Verifica se os dados existem
        $("#tipo_pedido_id").val(rowData[0]);
        $("#tipo_pedido").text(rowData[0] + " / " + rowData[1]);
        $("#modal-tipo_pedido").modal("hide");
      }
    });
}

function GetTipoOsId() {
  $("#tipo_os_spin").show();
  api_get("/tipo_os/" + $("#tipo_os_id").val()).then((response) => {
    $("#tipos_os_spin").hide();

    if (response != null) {
      $("#tipo_os").text(response.tipo);
      $("#tipo_os_p").text("");
    } else {
      $("#tipo_os_id").val("");
      $("#tipo_os").text("");
      $("#tipo_os_p").text("Tipo de Ordem de Serviço não encontrado");
    }
  });
}

function getTipoOs() {
  $("#modal-tipo_os").modal("show");

  if ($.fn.dataTable.isDataTable("#datatable-tipo_os")) {
    var dt_tipo_os = $("#datatable-tipo_os").DataTable();
  } else {
    var dt_tipo_os = dtTipoOs(true, "#datatable-tipo_os");
  }

  $("#datatable-tipo_os tbody").on("click", "tr", function () {
    $("#tipo_os_id").val(dt_tipo_os.row(this).data()[0]);
    $("#tipo_os").text(
      dt_tipo_os.row(this).data()[0] + " / " + dt_tipo_os.row(this).data()[1]
    );
    $("#modal-tipo_os").modal("hide");
  });
}

function GetProdClieId() {
  $("#prod_clie_spin").show();
  api_get("/prod_clie/" + $("#prod_clie_id").val()).then((response) => {
    $("#prod_clie_spin").hide();

    if (response != null) {
      $("#prod_clie").text(response.tipo);
      $("#prod_clie_p").text("");
    } else {
      $("#prod_clie_id").val("");
      $("#prod_clie").text("");
      $("#prod_clie_p").text("Produto do Cliente não encontrado");
    }
  });
}

function getProdClie() {
  $("#modal-prod_clie").modal("show");

  if ($.fn.dataTable.isDataTable("#datatable-prod_clie")) {
    $("#datatable-prod_clie").DataTable().destroy();
  }

  var dt_prod_clie = dtProdClie(true, "#datatable-prod_clie");

  $("#datatable-prod_clie tbody")
    .off("click")
    .on("click", "tr", function () {
      $("#prod_clie_id").val(dt_prod_clie.row(this).data()[0]);
      $("#prod_clie").text(
        dt_prod_clie.row(this).data()[0] +
          " / " +
          dt_prod_clie.row(this).data()[2]
      );
      $("#modal-prod_clie").modal("hide");
    });
}

function GetTabelaPrecoId() {
  let params = {
    cliente: $("#cliente_id").val(),
    vendedor: $("#vendedor_id").val(),
    ativo: "S",
  };

  $("#tabela_spin").show();
  api_get("/tabela_precos/" + $("#tabela_id").val(), params).then(
    (response) => {
      $("#tabela_spin").hide();

      if (response != null) {
        $("#tabela").text(response.codigo + " / " + response.descricao);
        $("#tabela_p").text("");
      } else {
        $("#tabela_id").val("");
        $("#tabela").text("");
        $("#tabela_p").text("Tabela não encontrada");
      }
    }
  );
}

function GetSerie() {
  if ($("#filial_id").val() != "") {
    let params_get = {
      filial: $("#filial_id").val(),
    };

    api_get("/serie/", params_get).then((response) => {
      let html = '<option value="">Qualquer</option>';
      response.data.forEach((item) => {
        html += "<option value='" + item.codigo + "'>" + item.nome + "</option>";
      });
      $("#serie").html(html);
      $("#serie").val($("#serie_selecionada").val() || "");
    });
  }
}

function produtoMascara(e) {
  let tmp = "";
  e.value = e.value.replace(".", ",");
  for (let i = 0; i < e.value.length; i++) {
    let ch = e.value.charCodeAt(i);
    if ((ch >= 48 && ch <= 58) || e.value.charAt(i) == ",") {
      tmp += e.value.charAt(i).toString();
    }
  }
  $("#" + e.id).val(tmp);
}

function modalProdServCompras(url) {
  switch (url) {
    case "produtoscliente":
      $("#modal_title-produtos_servicos").text(
        "Produtos comprados pelo cliente"
      );
      break;
    case "servicoscliente":
      $("#modal_title-produtos_servicos").text(
        "Serviços comprados pelo cliente"
      );
      break;
    case "produtosrede":
      $("#modal_title-produtos_servicos").text("Produtos comprados pela rede");
      break;
  }

  $("#modal-produtos_servicos").modal("show");

  $("#datatable-produtos_servicos").DataTable().destroy();
  $("#datatable-produtos_servicos").DataTable({
    responsive: true,
    select: true,
    columnDefs: [
      { responsivePriority: 1, targets: 0 },
      { responsivePriority: 2, targets: 1 },
      { responsivePriority: 3, targets: 2 },
    ],
    lengthChange: true,
    pageLength: 10,
    lengthMenu: [10, 25, 50, 75, 100],
    autoWidth: false,
    ordering: true,
    language: {
      url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
    },
    searching: true,
    aaSorting: [[0, "asc"]],
    processing: true,
    serverSide: true,
    initComplete: function () {
      $("#datatable-produtos_servicos_filter label input").focus();
    },
    ajax: async (data, callback) => {
      var column_to_order = "";
      if (data.order[0].column == 0) column_to_order = "codigo";
      if (data.order[0].column == 1) column_to_order = "descricao";
      if (data.order[0].column == 2) column_to_order = "pedido";
      if (data.order[0].column == 3) column_to_order = "data";
      if (data.order[0].column == 4) column_to_order = "quantidade";

      api_get("/pedido/" + url, { cliente: $("#cliente_id").val() }).then(
        (response) => {
          const objs = [];

          $.each(response.data, function (index, value) {
            let dt = value.data.split("-");
            let obj = [];
            obj.push(value.codigo);
            obj.push(value.descricao);
            obj.push(value.pedido);
            obj.push(dt[2] + "/" + dt[1] + "/" + dt[0]);
            obj.push(
              parseFloat(value.quantidade).toFixed(
                $("#decimal_prod_qtde_vendas").val()
              )
            );
            objs.push(obj);
          });

          var json_data = {
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: objs,
          };

          callback(json_data);
        }
      );
    },
  });
}

function GetMarcaId() {
  $("#marca_spin").show();
  api_get("/marca/" + $("#marca_id").val()).then((response) => {
    $("#marca_spin").hide();

    if (response != null) {
      $("#marca").text(response.tipo);
      $("#marca_p").text("");
    } else {
      $("#marca_id").val("");
      $("#marca").text("");
      $("#marca_p").text("Marca não encontrada");
    }
  });
}

let ultimoModalAberto = null;

$("#marca_btn").on("click", function () {
  ultimoModalAberto = $("#modal-novo_pc");
  ultimoModalAberto.modal("hide");

  setTimeout(() => {
    getMarca();
  }, 100);
});

function getMarca() {
  $("#modal-brands").modal("show");

  var dt_marca;
  if ($.fn.dataTable.isDataTable("#datatable-brands")) {
    dt_marca = $("#datatable-brands").DataTable();
  } else {
    dt_marca = dtMarca(true, "#datatable-brands");
  }

  $("#datatable-brands tbody")
    .off("click")
    .on("click", "tr", function () {
      $("#marca_id").val(
        dt_marca.row(this).data()[0] + " - " + dt_marca.row(this).data()[1]
      );
      $("#marca").val(dt_marca.row(this).data()[0]);

      $("#modal-brands").modal("hide");
    });

  $("#modal-brands").on("hidden.bs.modal", function () {
    if (ultimoModalAberto) {
      ultimoModalAberto.modal("show");
    }
  });
}

function SalvarValidaCampos() {
  const pendencias = [];

  $(".form-control").removeClass("is-invalid");

  const exigir = (idCampo, idTexto, mensagem) => {
    if ($(idCampo).val() == "") {
      $(idTexto).addClass("is-invalid");
      pendencias.push({ mensagem, elemento: $(idTexto) });
    }
  };

  exigir("#filial_id", "#filial", "Empresa");
  exigir("#cliente_id", "#cliente", "Cliente");
  exigir("#vendedor_id", "#vendedor", "Vendedor");
  exigir("#setor_id", "#setor", "Setor de estoque");
  // Projeto e atividade obrigatórios no orçamento pelos parâmetros da empresa (marca * ligada por formulario_venda.js)
  if (!$("#projeto_obrigatorio").hasClass("d-none")) exigir("#projeto_id", "#projeto", "Projeto");
  if (!$("#atividade_obrigatoria").hasClass("d-none")) exigir("#atividade_id", "#atividade", "Atividade do projeto");
  // Ordem de serviço pode ser salva sem pagamento (definido ao finalizar)
  // OS não tem forma de pagamento; o contrato usa a periodicidade (as parcelas vêm da vigência)
  if (!["3", "4"].includes($("#tipo_venda").val())) exigir("#forma_pagamento_id", "#forma_pagamento", "Forma de pagamento");
  // Contrato: vigência, periodicidade, dia de vencimento e tipo de recebimento (general/sales/contrato_form.js)
  if ($("#tipo_venda").val() === "4" && typeof window.pendenciasContrato === "function") pendencias.push(...window.pendenciasContrato());

  // Intermediadores (presença 2 a 9): só quando os campos estão ligados para a empresa (campos parametrizados)
  if ($("#indicador_presenca").val() >= 2) {
    if ($("#campo_intermediador_marketplace").css("display") !== "none") exigir("#intermediador_marketplace_id", "#intermediador_marketplace", "Marketplace/Intermediador");
    if ($("#campo_intermediador_pagamento").css("display") !== "none") exigir("#intermediador_pagamento_id", "#intermediador_pagamento", "Intermediador de pagamentos");
  }

  if (pendencias.length > 0) {
    pendencias.forEach((p) => p.elemento.closest(".collapse").collapse("show"));
    const primeiro = pendencias[0].elemento;

    Swal.fire({
      title: "Preencha os campos obrigatórios",
      html: "<ul class='text-left mb-0'>" + pendencias.map((p) => "<li>" + p.mensagem + "</li>").join("") + "</ul>",
      icon: "warning",
    }).then(() => {
      if (primeiro.length) {
        primeiro[0].scrollIntoView({ behavior: "smooth", block: "center" });
        // Foco no primeiro pendente: o próprio campo ou, nos campos de busca (span), o botão da lupa
        const alvo = primeiro.is("input, select, textarea, button") ? primeiro : primeiro.closest(".input-group").find("button").first();
        setTimeout(() => alvo.trigger("focus"), 300);
      }
    });
  }

  return pendencias.length > 0;
}

function numero(seletor) {
  return DecimalToFloat($(seletor).val()) || 0;
}

function numeroTexto(elemento) {
  return DecimalToFloat(elemento.innerText) || 0;
}

function SalvarOSValidaCampos() {
  let erro = false;

  $(".form-control").removeClass("is-invalid");

  if ($("#filial_id").val() == "") {
    $("#filial_id").addClass("is-invalid");
    erro = true;
    Swal.fire({
      title: "Selecione a filial",
      text: "Nenhum filial selecionada!",
      icon: "warning",
    });
  }
  if ($("#cliente_id").val() == "") {
    erro = true;
    Swal.fire({
      title: "Selecione o Cliente",
      text: "Nenhum cliente selecionado! Por favor selecione um cliente.",
      icon: "warning",
    });
  }
  if ($("#vendedor_id").val() == "") {
    erro = true;
    Swal.fire({
      title: "Selecione o Vendedor",
      text: "Nenhum vendedor selecionado! Por favor selecione um vendedor.",
      icon: "warning",
    });
  }
  if ($("#setor_id").val() == "") {
    erro = true;
    Swal.fire({
      title: "Selecione o Setor de Estoque",
      text: "Nenhum setor de estoque selecionado! Por favor selecione um setor de estoque.",
      icon: "warning",
    });
  }

  return erro;
}

async function SalvarOS(situacao = "EA", tipo = "3") {
  permitirSaida = true;
  // Verifica se há arquivos na fila de espera ou sendo enviados
  let imagensNaFila = myDropzone.getFilesWithStatus(Dropzone.ADDED).length;
  let imagensEnviando = myDropzone.getUploadingFiles().length;

  if (imagensNaFila > 0 || imagensEnviando > 0) {
    Swal.fire({
      title: "Imagens na fila",
      text: "Existem imagens na fila que ainda não foram enviadas. Envie ou remova as imagens antes de salvar.",
      icon: "warning",
    });
    return;
  }

  let erro = SalvarOSValidaCampos();
  if (erro) {
    return;
  }

  const confirmacao = await Swal.fire({
    title: "Deseja realmente gravar a Ordem de Serviço?",
    text: "Os dados da ordem de serviço serão salvos.",
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "Sim, salvar",
    cancelButtonText: "Cancelar",
  });

  if (!confirmacao.isConfirmed) {
    return;
  }

  $("#salvar_os_btn").attr("disabled", true);
  $("#salvar_os_btn").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando Ordem de Serviço...'
  );

  if (!erro) {
    let pedido = {
      codigo: $("#codigo").val(),
      id_interna: $("#id_interna").val(),
      cod_externo: 0,
      filial_id: $("#filial_id").val(),
      data_cadastro: $("#data_cadastro").val(),
      hora_cadastro: $("#hora_cadastro").val(),
      data_inicio: $("#data_inicio").val(),
      hora_inicio: $("#hora_inicio").val(),
      data_termino: $("#data_termino").val() || "",
      hora_termino: $("#hora_termino").val(),
      cliente_id: $("#cliente_id").val(),
      vendedor_id: $("#vendedor_id").val(),
      previsao_entrega: $("#previsao_entrega").val(),
      contato: $("#contato").val(),
      setor_id: $("#setor_id").val(),
      centro_custo_id: $("#centro_custo_id").val(),
      tipo_pedido_id: $("#tipo_pedido_id").val() || 0,
      tabela_id: "",
      forma_pagamento_id: 0,
      lig_id_usuario: 1,
      tipos_os: $("#tipo_os").val(),
      tecnico_execucao_os_id: $("#tecnicoex_id").val() || 0,
      tecnico_orcamento_os_id: $("#tecnicoos_id").val() || 0,
      cod_prod_os: $("#prod_clie_id").val(),
      caminho_fotos: JSON.stringify(imagensTemporarias),

      // OBSERVAÇÕES
      observacoes: $("#observacoes").val(),
      observacoes2: $("#observacoes2").val(),
      complemento: "",
      serie_id: $("#serie_id").val(),
      indicador_presenca: $("#indicador_presenca").val(),
      intermediador_marketplace_id: $("#intermediador_marketplace_id").val(),
      intermediador_pagamento_id: $("#intermediador_pagamento_id").val(),

      // FRETE
      frete: "S",
      transportadora_id: "",
      quantidade: "",
      quantidade_fiscal: "",
      especie: "",
      marca: "",
      numero: 0,
      valor_frete: 0,
      valor_seguro: 0,

      // VEÍCULO
      placa_veiculo: "",
      estado_veiculo: "",
      rntc_veiculo: "",
      placa_reboque_1: "",
      estado_reboque_1: "",
      rntc_reboque_1: "",
      placa_reboque_2: "",
      estado_reboque_2: "",
      rntc_reboque_2: "",

      // TOTAIS
      tributos: "S",
      base_ipi: 0,
      total_ipi: 0,
      subtr_irff: "N",
      irrf: 0,
      subtr_inss: "N",
      inss: 0,
      confins_dest: 0,
      pis_dest: 0,
      csll_dest: 0,
      base_icms_sub: 0,
      valor_icms_sub: 0,
      valor_icms_rec: 0,
      base_fcp: 0,
      valor_fcp: 0,
      //valor_difal: $('#valor_difal').val().replace('.','').replace(',','.'),
      base_issqn: 0,
      issqn: 0,
      issqn_retido: 0,

      frete_seguro: "",
      outras_despesas: 0,
      qtde_produtos: "",
      total_produtos: 0,
      per_desconto_produto: null,
      desconto_produto: 0,
      qtde_servicos: "",
      per_desconto_servico: null,
      desconto_servico: 0,
      adic_financeiro: 0,
      total_geral: 0,
      data_cancelamento: null,

      destacar: "N",
      data_inicio_separacao: null,
      peso_bruto: 0,
      peso_liquido: 0,
      //data_pedido: $('#data_cadastro').val(),
      //hora_pedido: $('#hora_cadastro').val(),
      //data_aprov: $('#data_cadastro').val(),
      //hora_aprov: $('#hora_cadastro').val(),
      data_prazo_faturamento: "1870-01-01",
      ultima_atualizacao:
        $("#data_cadastro").val() + " " + $("#hora_cadastro").val(),
      data_atualizacao_integracao: "1899-12-30 00:00:00",
      situacao: situacao,
      tipo: tipo,

      produtos: [],
      servicos: [],
      parcelas: [],
    };
    if ($("#status").val() != undefined) pedido.status = $("#status").val();
    if ($("#tecnico_id").val() != undefined)
      pedido.tecnico_orcamento_os_id = $("#tecnico_id").val();

    let result = null;
    let json = JSON.stringify(pedido);

    if (pedido.codigo == "") {
      result = await api_post("/pedido", json);
    } else {
      result = await api_put("/pedido/", "", json);
    }

    if (result && result.codigo) {
      toastr["success"](
        "Ordem de Serviço #" + (result.codigo || $("#codigo").val()) + " salva.",
        "Sucesso"
      );
      if (
        $("#tecnico_id").val() != undefined &&
        $("#imprimir")[0]?.checked &&
        result.codigo
      ) {
        window.open("../print_tec/" + result.codigo, "_blank");
      }

      setTimeout(() => {
        $("#salvar_os_btn").html("Salvar");
        $("#salvar_os_btn").removeAttr("disabled");
        location.href = getSalesRedirectUrl("general/sales");
      }, 500);
    } else {
      $("#salvar_os_btn").removeAttr("disabled");
      $("#salvar_os_btn").html("Salvar");
      Swal.fire({
        title: "Atenção",
        text: "O Sax não conseguiu salvar sua Ordem de Serviço, entre em contato com suporte",
        icon: "warning",
      });
    }
  }
  $("#salvar_os_btn").removeAttr("disabled");
  $("#salvar_os_btn").html("Salvar");
  permitirSaida = true;
}

async function Salvar(situacao = "EA", { faturar = false } = {}) {
  // Pedido aprovado: só os dados gerais, gravados por general/sales/formulario_venda.js
  if ($("#modo_edicao").val() === "dados_gerais") return;
  if (situacao === "AI" && $("#salvar_finalizar_btn").is("[data-sem-permissao]")) return;
  if (faturar && $("#salvar_faturar_btn").is("[data-sem-permissao]")) return;
  // Alteração simultânea: depois do 409, o salvar fica bloqueado até recarregar (helpers/conflito_venda.js)
  if (window.formularioVendaConflito) return;
  $("#salvar_btn").attr("disabled", true);
  $("#salvar_btn").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...'
  );
  $("#salvar_finalizar_btn").attr("disabled", true);
  $("#salvar_finalizar_btn").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...'
  );
  $("#salvar_faturar_btn").attr("disabled", true);

  let erro = SalvarValidaCampos();
  if (erro) {
    RestaurarBotoesSalvar();
    return;
  }

  // Sem transação (e sem a transação padrão da empresa) a API não finaliza: avisa antes de mandar
  if (situacao === "AI" && faltaTransacaoParaFinalizar()) {
    RestaurarBotoesSalvar();
    Swal.fire({
      icon: "warning",
      title: "Escolha a transação",
      text: "Para finalizar (virar pedido), escolha a transação no campo Transação, ou preencha a transação padrão em Empresas > Parâmetros da empresa > Vendas.",
    }).then(() => {
      const campo = document.getElementById("transacao");
      if (campo) { campo.scrollIntoView({ behavior: "smooth", block: "center" }); campo.focus(); }
    });
    return;
  }

  // Total e parcelas em dia com o que está na tela (mudança de último instante) antes de montar o corpo
  await conferirParcelasAntesDeGravar();

  // Itens abaixo do mínimo sem liberação: avisa antes de mandar (a API confere de novo, com o desconto geral rateado)
  if (!(await conferirAntesDeGravar())) {
    RestaurarBotoesSalvar();
    return;
  }

  // Itens: desconto total do item = quantidade × unitário − total da linha (a mesma leitura do cálculo dos impostos).
  // Os impostos não vão no corpo: a API recalcula na gravação (POST/PUT /pedidos_venda) e grava regras e alíquotas.
  // Sem "complemento": a tela não edita o complemento do item, e mandar "" apagava o do serviço lançado no desktop
  // (a API mantém o gravado quando ele não vem)
  const produtos = lerItens("produtos").map((p) => ({
    sequencia: p.sequencia,
    produto: p.codigo,
    quantidade: p.quantidade,
    unitario: p.unitario,
    desconto: p.desconto,
    // Tabela do item (017.36) e liberação do supervisor guardadas na linha
    ...extrasDoItem(p.sequencia),
  }));
  const servicos = lerItens("servicos").map((s) => ({
    servico: s.codigo,
    sequencia: s.sequencia,
    quantidade: s.quantidade,
    unitario: s.unitario,
    desconto: s.desconto,
  }));

  let parcelas_seq = $(".parcelas_seq");
  let parcelas_valor = $(".parcelas_valor");
  let parcelas_vencimento = $(".parcelas_vencimento");
  let parcelas_tipo_recebimento = $(".parcelas_tipo_recebimento");

  let parcelas = [];
  for (let i = 0; i < parcelas_seq.length; i++) {
    parcelas.push({
      parcela: parcelas_seq[i].value,
      valor: DecimalToFloat(parcelas_valor[i].value) || 0,
      vencimento: parcelas_vencimento[i].value,
      tipo_receb: parcelas_tipo_recebimento[i].value,
      ordem_fatur: 0,
      faturado: "N",
    });
  }

  if (!erro) {
    let pedido = {
      codigo: $("#codigo").val(),
      id_interna: $("#id_interna").val(),
      cod_externo: 0,
      filial_id: $("#filial_id").val(),
      data_cadastro: $("#data_cadastro").val(),
      hora_cadastro: $("#hora_cadastro").val(),
      cliente_id: $("#cliente_id").val(),
      vendedor_id: $("#vendedor_id").val(),
      previsao_entrega: $("#previsao_entrega").val(),
      contato: $("#contato").val(),
      setor_id: $("#setor_id").val(),
      centro_custo_id: $("#centro_custo_id").val(),
      // Projeto e atividade (general/sales/formulario_venda.js; ausentes no formulário do celular = não mexe)
      projeto_id: $("#projeto_id").val(),
      atividade_id: $("#atividade_id").val(),
      tabela_id: $("#tabela_id").val(),
      tipo_pedido_id: $("#tipo_pedido_id").val() || 0,
      forma_pagamento_id: $("#forma_pagamento_id").val(),

      // OBSERVAÇÕES
      observacoes: $("#observacoes").val(),
      observacoes2: $("#observacoes2").val(),
      complemento: $("#complemento").val(),
      serie_id: $("#serie").val() || 0,
      intermediador_marketplace_id: $("#intermediador_marketplace_id").val(),
      intermediador_pagamento_id: $("#intermediador_pagamento_id").val(),

      // FRETE
      frete: $("#frete").val() || "S",
      transportadora_id: $("#transportadora_id").val(),
      quantidade: $("#quantidade").val(),
      quantidade_fiscal: $("#quantidade_fiscal").val(),
      especie: $("#especie").val(),
      marca: $("#marca").val(),
      numero: $("#numero").val(),
      valor_frete: numero("#valor_frete"),
      valor_seguro: numero("#valor_seguro"),

      // VEÍCULO
      placa_veiculo: $("#placa_veiculo").val(),
      estado_veiculo: $("#estado_veiculo").val(),
      rntc_veiculo: $("#rntc_veiculo").val(),
      placa_reboque_1: $("#placa_reboque_1").val(),
      estado_reboque_1: $("#estado_reboque_1").val(),
      rntc_reboque_1: $("#rntc_reboque_1").val(),
      placa_reboque_2: $("#placa_reboque_2").val(),
      estado_reboque_2: $("#estado_reboque_2").val(),
      rntc_reboque_2: $("#rntc_reboque_2").val(),

      // TRIBUTOS: os valores são calculados pela API na gravação (os da tela são só para conferência)
      tributos: $("#tributos").is(":checked") ? "S" : "N",
      subtr_irff: $("#subtr_irff").is(":checked") ? "S" : "N",
      subtr_inss: $("#subtr_inss").is(":checked") ? "S" : "N",
      // Transação escolhida, consumidor final e presença (código da NF-e)
      ...camposFiscaisGravacao(),

      frete_seguro: numero("#frete_seguro"),
      outras_despesas: numero("#outras_despesas"),
      qtde_produtos: numero("#qtde_produtos"),
      total_produtos: numero("#total_produtos"),
      per_desconto_produto: numero("#per_desconto_produto"),
      desconto_produto: numero("#desconto_produto"),
      qtde_servicos: numero("#qtde_servicos"),
      per_desconto_servico: numero("#per_desconto_servico"),
      desconto_servico: numero("#desconto_servico"),
      adic_financeiro: numero("#adic_financeiro"),
      total_geral: numero("#total_geral"),
      data_cancelamento: null,

      destacar: "N",
      data_inicio_separacao: null,
      peso_bruto: 0,
      peso_liquido: 0,
      //data_pedido: $('#data_cadastro').val(),
      //hora_pedido: $('#hora_cadastro').val(),
      //data_aprov: $('#data_cadastro').val(),
      //hora_aprov: $('#hora_cadastro').val(),
      data_prazo_faturamento: "1870-01-01",
      ultima_atualizacao:
        $("#data_cadastro").val() + " " + $("#hora_cadastro").val(),
      data_atualizacao_integracao: "1899-12-30 00:00:00",
      // A API grava o usuário logado e a situação (em aberto, ou aprovado com "Salvar e finalizar")
      tipo: $("#tipo_venda").val() || "1",
      finalizar: situacao === "AI",
      ...(typeof window.camposOrdemServico === "function" ? window.camposOrdemServico() : {}),
      // Contrato (tipo 4): vigência, cobrança e partes (general/sales/contrato_form.js)
      ...(typeof window.camposContrato === "function" ? window.camposContrato() : {}),

      produtos,
      servicos,
      parcelas,
    };
    // Versão lida ao abrir: a API recusa (409) se outra pessoa alterou o registro enquanto ele estava aberto aqui
    if (pedido.codigo != "" && versaoDoFormulario()) pedido.versao = versaoDoFormulario();
    if ($("#status").val() != undefined) pedido.status = $("#status").val();
    if ($("#tecnico_id").val() != undefined)
      pedido.tecnico_orcamento_os_id = $("#tecnico_id").val();

    // Gravação pela API /pedidos_venda (transação, permissões, auditoria e totais conferidos na API)
    const enviar = () => (pedido.codigo == ""
      ? api_requisicao("POST", "/pedidos_venda", pedido)
      : api_requisicao("PUT", "/pedidos_venda/" + pedido.codigo, pedido));
    let resposta = await enviar();
    // Finalizar acima do desconto máximo do vendedor (parâmetro da empresa): pede a autorização e grava de novo
    const autorizacao = await pedirAutorizacaoDesconto(resposta);
    if (autorizacao === null) { RestaurarBotoesSalvar(); return; }
    if (autorizacao) {
      pedido.autorizacao_desconto = autorizacao;
      resposta = await enviar();
    }
    RestaurarBotoesSalvar();

    if (!resposta.ok) {
      if (await tratarConflitoVenda(resposta)) return;
      const erros = resposta.dados && Array.isArray(resposta.dados.erros) ? resposta.dados.erros : null;
      if (resposta.status === 422 && erros) {
        const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        Swal.fire({ icon: "warning", title: "Corrija antes de salvar", html: "<ul class='text-left mb-0'>" + erros.map((e) => "<li>" + escapar(e) + "</li>").join("") + "</ul>" });
      } else {
        avisarErroApi(resposta, "Não foi possível salvar");
      }
      return;
    }
    window.formularioVendaSalvo = true;
    const result = resposta.dados || {};
    const destino = getSalesRedirectUrl("sales/details_view/" + (result.codigo || pedido.codigo));
    if ($("#tecnico_id").val() != undefined && $("#imprimir").is(":checked")) {
      window.open("../print_tec/" + (result.codigo || pedido.codigo), "_blank");
    }

    // Avisos do cálculo feito na gravação (ex.: sem transação, sem regra de ICMS) e o aviso do pedido (ex.: troca de
    // frete em pedido aprovado, orçamento em aberto do cliente)
    const avisos = [...(Array.isArray(result.avisos_impostos) ? result.avisos_impostos : [])];
    if (avisos.length) {
      const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      await Swal.fire({
        icon: "warning",
        title: "Gravado. Confira os avisos dos impostos",
        html: "<p>" + escapar(resposta.mensagem || "Salvo.") + "</p><ul class='text-left mb-0'>" + avisos.map((e) => "<li>" + escapar(e) + "</li>").join("") + "</ul>",
        confirmButtonText: "Entendido",
      });
    } else {
      toastr["success"](resposta.mensagem || "Salvo.", "Sucesso");
    }
    // Salvar, finalizar e faturar (faturamento de saída, etapa 3): a visualização abre a janela de faturar ao carregar
    if (faturar) sessionStorage.setItem("saxweb_faturar_apos_finalizar", String(result.codigo || pedido.codigo));
    location.href = destino;
  }
}

function RestaurarBotoesSalvar() {
  $("#salvar_btn").removeAttr("disabled").html('<i class="fas fa-save mr-1"></i> Salvar');
  $("#salvar_finalizar_btn").removeAttr("disabled").html('<i class="fas fa-check mr-1"></i> Salvar e finalizar');
  $("#salvar_faturar_btn").removeAttr("disabled");
}

function SalvarNC() {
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
    tipo: $('input[name="tipo"]').val(),
    nome: $('input[name="nome"]').val(),
    apelido: $('input[name="apelido"]').val(),
    doc: $('input[name="doc"]').val(),
    rg: $('input[name="rg"]').val(),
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
    subregioes,
    contatos,

    vendedor_id: 0,
    pais: 1058,
    observacoes: "",
    obs_bancaria: "",
    obs_comercial1: "",
    obs_comercial2: "",
    obs_comercial3: "",
    obs_pessoal: "",
    indicador_presenca: 0,
    rede_grupo_id: 0,
    transportadora_id: 0,
    forma_pagamento_id: 0,
    tipo_recebimento_id: 0,
  };

  api_get("/cliente/")
    .then((response) => {
      let clientes = response.data || [];

      let docExiste = clientes.some((cliente) => cliente.doc === body.doc);

      if (docExiste) {
        toastr["error"]("Este CPF/CNPJ já está cadastrado.");
        return;
      }

      api_post("/cliente/", JSON.stringify(body))
        .then(() => {
          toastr["success"](
            "Cliente #" + $("#id").val() + " salvo.",
            "Sucesso"
          );
          location.href = getSalesRedirectUrl("general/sales/work_order");
        })
        .catch((error) => {
          toastr["error"]("Erro na comunicação com a API.");
        });
    })
    .catch((error) => {
      toastr["error"]("Erro ao verificar documento.");
    });
}

function SalvarPC() {
  var body = {
    cliente: $('input[id="pc_cliente_id"]').val(),
    produto: $('input[id="produto_id"]').val(),
    descricao: $('input[name="descricao"]').val(),
    patrimonio: "",
    serie: $('input[name="serie"]').val() || "",
    modelo: $('input[name="modelo"]').val() || "",
    voltagem: $('input[name="voltagem"]').val() || "",
    cor: $('input[name="cor"]').val() || "",
    acessorio: $('input[name="acessorio"]').val() || "",
    observacao_cliente: $('input[name="observacao_cliente"]').val() || "",
    observacao_oficine: "",
    defeito: $('input[name="defeito"]').val() || "",
    marca: $('input[name="marca"]').val() || null,
  };

  api_post("/prod_clie/", JSON.stringify(body))
    .then((response) => {
      toastr["success"](
        "Produto do Cliente #" + $("#id").val() + " salvo.",
        "Sucesso"
      );
      $("#btnFecharModal").click();
      limparCampos();
      //window.history.back();
      // location.href = "/general/sales/work_order";
    })
    .catch((error) => {
      toastr["error"]("Erro na comunicação com a API.");
    });
}

function limparCampos() {
  $('input[id="produto_id"]').val("");
  $('input[id="marca_id"]').val("");
  $('input[id="marca"]').val("");
  $('input[name="descricao"]').val("");
  $('input[name="serie"]').val("");
  $('input[name="modelo"]').val("");
  $('input[name="voltagem"]').val("");
  $('input[name="cor"]').val("");
  $('input[name="acessorio"]').val("");
  $('textarea[id="defeito"]').val("");
  $('textarea[id="observacao_cliente"]').val("");
}

async function NextBtn() {
  // Desabilita o botão e exibe o texto de carregamento apenas após a validação
  $("#next_btn").attr("disabled", true);

  let erro = await SalvarOSValidaCampos();

  if (erro) {
    // Se houver erro, reabilita o botão e retorna sem avançar
    $("#next_btn").attr("disabled", false);
    $("#next_btn").html("Avançar");
    return;
  }

  // Caso não haja erro, prossegue para a próxima etapa
  $("#next_btn").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Avançando...'
  );
  setTimeout(() => {
    stepper.next();
    $("#next_btn").html("Avançar").attr("disabled", false);
  }, 500);
}

async function EnviarDetalhesCliente() {
  if ($("#codigo").val() == "") {
    Swal.fire({
      title: "Salve o orçamento antes de enviar",
      icon: "info",
    });
    return;
  }
  if ($("#cliente_id").val() != "") {
    api_get("/cliente/" + $("#cliente_id").val(), { ativo: "S" }).then(
      (response) => {
        Swal.fire({
          title: "Enviar detalhes do pedido ao e-mail do cliente",
          input: "text",
          inputValue: response.email,
          showCancelButton: true,
          confirmButtonText: "Enviar",
          confirmButtonColor: "#28a745",
        }).then((result) => {
          if (result.isConfirmed) {
            // Rota nova: confere a visibilidade e a permissão de imprimir do desktop (017.09 / 019.08); sem ela, o
            // aviso "Acesso Negado" com o caminho
            api_requisicao("POST", "/pedidos_venda/" + encodeURIComponent($("#codigo").val()) + "/email", {
              email: String(result.value || "").trim(),
            }).then((resposta) => {
              if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível enviar o e-mail");
              Swal.fire({
                title: resposta.mensagem || "E-mail enviado com sucesso",
                confirmButtonColor: "#28a745",
                icon: "success",
              });
            });
          }
        });
      }
    );
  } else {
    Swal.fire({
      title: "Selecione o cliente",
      confirmButtonColor: "#dc3545",
      icon: "error",
    });
  }
}

async function BuscarFotos() {
  // Formulário refeito (general/sales/formulario_venda.js): fotos com adicionar e remover
  if (typeof window.carregarFotosOs === "function") return window.carregarFotosOs($("#codigo").val());
  let codigoPedido = $("#codigo").val();
  if (!codigoPedido) {
    $("#div_fotos").hide();
    return;
  }

  try {
    // Leitura nova (GET /pedidos_venda/:id?formulario=1): tipo no registro, fotos em formulario.caminho_fotos
    const registro = await api_get("/pedidos_venda/" + codigoPedido, { formulario: 1 });
    const response = { tipo: String(registro.tipo), caminho_fotos: (registro.formulario && registro.formulario.caminho_fotos) || "" };

    if (response.tipo !== "3") {
      $("#caminho_fotos").html(
        "<p>Este pedido não possui fotos associadas, pois não é uma Ordem de Serviço.</p>"
      );
      $("#div_fotos").hide();
      return;
    }

    $("#div_fotos").show();

    if (!response.caminho_fotos || response.caminho_fotos.trim() === "") {
      $("#caminho_fotos").html(
        "<p>Não há fotos vinculadas a esta Ordem de Serviço.</p>"
      );
      return;
    }

    let fotos = JSON.parse(response.caminho_fotos);

    if (!Array.isArray(fotos)) {
      $("#caminho_fotos").html("<p>Erro: dados de fotos inválidos.</p>");
      return;
    }

    let grid = $("#caminho_fotos");
    grid.empty();

    if (fotos.length === 0) {
      grid.append("<p>Nenhuma foto encontrada.</p>");
      return;
    }

    // Enviar nomes dos arquivos como JSON na query string
    const fileNames = fotos.map((foto) => foto.name);
    const fotoResponse = await fetch(
      `${api_url}/searchFotos?files=${encodeURIComponent(
        JSON.stringify(fileNames)
      )}`,
      { headers }
    );
    const fotosData = await fotoResponse.json();

    for (const fotoData of fotosData) {
      if (fotoData.status === "success") {
        let imgElement = `<div class="grid-item">
            <img src="${fotoData.image}" alt="${fotoData.file_name}" class="img-thumbnail img-click" style="cursor: pointer;" data-src="${fotoData.image}">
          </div>`;
        grid.append(imgElement);
      } else {
        grid.append(`<p>Erro ao carregar a imagem ${fotoData.file_name}.</p>`);
      }
    }

    // Adiciona evento de clique para exibir a imagem grande
    $(".img-click").on("click", function () {
      let imgSrc = $(this).data("src");
      $("#lightbox-img").attr("src", imgSrc);
      $("#lightbox").css("display", "flex").fadeIn(); // Exibir a imagem grande
    });

    // Fechar imagem ao clicar fora
    $("#lightbox").on("click", function () {
      $(this).fadeOut(); // Oculta a imagem grande
    });
  } catch (error) {
    $("#caminho_fotos").html("<p>Erro ao carregar as fotos.</p>");
  }
}

function SalvarEditClie() {
  let codigo = $('input[name="cliente_codigo"]').val();

  if (!codigo) {
    Swal.fire({
      title: "Atenção",
      text: "Código do cliente não encontrado",
      icon: "warning",
    });
    return;
  }

  var body = {
    codigo: codigo,
    tipo: $('input[name="cliente_tipo"]:checked').val(),
    ativo: $('input[name="cliente_ativo"]:checked').val(),
    doc: $('input[name="cliente_doc"]').val(),
    nome: $('input[name="cliente_nome"]').val(),
    apelido: $('input[name="cliente_apelido"]').val(),
    telefone: $('input[name="cliente_telefone"]').val(),
    email: $('input[name="cliente_email"]').val() || "",
    rg: $('input[name="cliente_rg"]').val() || "",
    cep: $('input[name="cliente_cep"]').val() || "",
    endereco: $('input[name="cliente_endereco"]').val() || "",
    numero: $('input[name="cliente_numero"]').val() || "",
    complemento: $('input[name="cliente_complemento"]').val() || "",
    bairro: $('input[name="cliente_bairro"]').val(),
    cidade: $('input[name="cliente_cidade"]').val(),
    estado: $('[name="cliente_estado"]').val(),
    codigo_ibge: $('input[name="cliente_codibge"]').val(),
  };

  api_put(`/cliente/`, codigo, JSON.stringify(body)).then((response) => {
    if (response && typeof response === "object") {
      toastr["success"]("Cliente #" + codigo + " salvo.", "Sucesso");
      $("#modal-edit_cliente").modal("hide");
      GetClienteId(false);
    } else {
      toastr["error"]("Não foi possível salvar o cliente. Tente novamente.");
    }
  });
}

function BuscarCepCliente(cep) {
  cep = String(cep || "").replace(/\D/g, "");
  if (cep.length !== 8) return;

  $.getJSON("https://viacep.com.br/ws/" + cep + "/json/").done((r) => {
    if (r.erro) return;
    const modal = $("#modal-edit_cliente");
    modal.find('[name="cliente_endereco"]').val(r.logradouro);
    modal.find('[name="cliente_bairro"]').val(r.bairro);
    modal.find('[name="cliente_complemento"]').val(r.complemento);
    modal.find('[name="cliente_cidade"]').val(r.localidade);
    modal.find('[name="cliente_estado"]').val(r.uf);
    modal.find('[name="cliente_codibge"]').val(r.ibge);
  });
}

function EdicaoCliente(clienteId) {
  if (!clienteId) {
    Swal.fire({
      title: "Atenção",
      text: "Código do cliente não encontrado",
      icon: "warning",
    });
    return;
  }
  $("#modal-edit_cliente").modal("show");

  api_get(`/cliente/${clienteId}`)
    .then((response) => {
      if (response && response.codigo) {
        $('[name="cliente_codigo"]').val(response.codigo);
        $('input[name="cliente_tipo"][value="' + response.tipo + '"]').prop(
          "checked",
          true
        );
        $('input[name="cliente_ativo"][value="' + response.ativo + '"]').prop(
          "checked",
          true
        );
        $('[name="cliente_doc"]').val(response.doc);
        $('[name="cliente_nome"]').val(response.nome);
        $('[name="cliente_apelido"]').val(response.apelido);
        $('[name="cliente_telefone"]').val(response.telefone);
        $('[name="cliente_email"]').val(response.email);
        $('[name="cliente_rg"]').val(response.rg);
        $('[name="cliente_cep"]').val(response.cep);
        $('[name="cliente_endereco"]').val(response.endereco);
        $('[name="cliente_numero"]').val(response.numero);
        $('[name="cliente_complemento"]').val(response.complemento);
        $('[name="cliente_bairro"]').val(response.bairro);
        $('[name="cliente_cidade"]').val(response.cidade);
        $('[name="cliente_estado"]').val(response.estado);
        $('[name="cliente_codibge"]').val(response.codigo_ibge);
        $('[name="cliente_data_cadastro"]').val(
          moment(response.data_cadastro).isValid()
            ? moment(response.data_cadastro).format("DD/MM/YYYY")
            : ""
        );
      } else {
        Swal.fire({
          title: "Atenção",
          text: "Erro ao carregar os dados do cliente.",
          icon: "warning",
        });
      }
    })
    .catch((error) => {
      console.error("Erro ao buscar detalhes do cliente:", error);
    });
}

$(document).ready(function () {
  $(document).on("click", ".btn-edit-cliente", function () {
    var clienteId = $(this).data("id");
    EdicaoCliente(clienteId);
  });

  $("#filial_id").on("blur", () => {
    GetEmpresaId();
  });
  // $("#filial").on("click", () => {
  //   getEmpresa();
  // });
  $("#filial_btn").on("click", () => {
    getEmpresa();
  });

  $("#cliente_id").on("blur", () => {
    GetClienteId();
  });
  // $("#cliente").on("click", () => {
  //   getCliente();
  // });
  $("#cliente_btn").on("click", () => {
    getCliente();
  });

  $("#vendedor_id").on("blur", () => {
    GetVendedorId();
  });
  // $("#vendedor").on("click", () => {
  //   getVendedor();
  // });
  $("#vendedor_btn").on("click", () => {
    getVendedor();
  });

  $("#tecnicoex_id").on("blur", () => {
    GetTecnicoExId();
  });
  // $("#tecnicoex").on("click", () => {
  //   getTecnicoEx();
  // });
  $("#tecnicoex_btn").on("click", () => {
    getTecnicoEx();
  });

  $("#tecnicoos_id").on("blur", () => {
    GetTecnicoOsId();
  });
  // $("#tecnicoos").on("click", () => {
  //   getTecnicoOs();
  // });
  $("#tecnicoos_btn").on("click", () => {
    getTecnicoOs();
  });

  $("#setor_id").on("blur", () => {
    GetSetorEstoqueId();
  });
  // $("#setor").on("click", () => {
  //   getEstoque();
  // });
  $("#setor_btn").on("click", () => {
    getEstoque();
  });

  $("#centro_custo_id").on("blur", () => {
    GetCentroCustoId();
  });
  // $("#centro_custo").on("click", () => {
  //   getCentroCusto();
  // });
  $("#centro_custo_btn").on("click", () => {
    getCentroCusto();
  });

  $("#tipo_pedido_id").on("blur", () => {
    GetTipoPedidoId();
  });
  // $("#tipo_pedido").on("click", () => {
  //   getTipoPedido();
  // });
  $("#tipo_pedido_btn").on("click", () => {
    getTipoPedido();
  });

  $("#tipo_os_id").on("blur", () => {
    GetTipoOsId();
  });
  // $("#tipo_os").on("click", () => {
  //   getTipoOs();
  // });
  $("#tipo_os_btn").on("click", () => {
    getTipoOs();
  });

  $("#marca_id").on("blur", () => {
    GetMarcaId();
  });
  // $("#marca").on("click", () => {
  //   getMarca();
  // });
  $("#marca_btn").on("click", () => {
    getMarca();
  });

  $("#listprod_btn").on("click", () => {
    getListProduto();
  });

  $("#prod_clie_id").on("blur", () => {
    GetProdClieId();
  });
  // $("#prod_clie").on("click", () => {
  //   getProdClie();
  // });
  $("#prod_clie_btn").on("click", () => {
    getProdClie();
  });

  $("#tabela_id").on("blur", () => {
    GetTabelaPrecoId();
  });

  // Transação, consumidor final, presença, frete, despesas, descontos e caixas dos tributos: recalculam os impostos
  iniciarCamposFiscais();

  GetEmpresaId();
  GetSerie();
  GetParametros();
  BuscarFotos();

  const pedidoNovo = $("#codigo").val() == "";

  if ($("#tipo_pedido_id").val() != "") {
    GetTipoPedidoId();
  }
  if ($("#cliente_id").val() != "") {
    GetClienteId(pedidoNovo);
  }
  if ($("#centro_custo_id").val() != "") {
    GetCentroCustoId();
  }
  if ($("#vendedor_id").val() != "") {
    GetVendedorId(pedidoNovo);
  }
  if ($("#tecnicoex_id").val()) {
    GetTecnicoExId();
  }
  if ($("#tecnicoos_id").val()) {
    GetTecnicoOsId();
  }

  // $('.modalProdutoInput').on('keyup',(e)=>{
  //     produtoMascara(e.target)
  // })

  $("#produtosComprasCliente").on("click", () => {
    modalProdServCompras("produtoscliente");
  });
  $("#produtosComprasRede").on("click", () => {
    modalProdServCompras("produtosrede");
  });
  $("#servicosComprasCliente").on("click", () => {
    modalProdServCompras("servicoscliente");
  });

  /*$('.decimalUnit').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_unit').val())
    })
    $('.decimalQtde').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde').val())
    })
    $('.decimalUnitCompras').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_unit_compras').val())
    })
    $('.decimalQtdeCompras').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_compras').val())
    })
    $('.decimalUnitVendas').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_unit_vendas').val())
    })
    $('.decimalQtdeVendas').on('keyup',(e)=>{
        let elem = e.currentTarget
        elem.value = Decimal(parseFloat(elem.value.replaceAll('.','').replace(',','.')), $('#decimal_prod_qtde_vendas').val())
    })*/

  // Os valores de IRRF e INSS vêm do cálculo; as caixas só dizem se saem do total (recalcula em iniciarCamposFiscais).
  // A caixa "Tributos" desmarcada também vai ao cálculo (ICMS, IPI, PIS/COFINS, ISS e retenções zerados; IBS/CBS pela
  // regra), então o quadro continua visível com o que será gravado

  $(".total_geral").on("change", () => {
    TotalGeral();
  });

  Impostos();

  ProdutoTotais(false);
  ServicoTotais(false);

  //SetParcelas()
  //ParcelasEventos()

  // Desconto geral (% ou valor) dos produtos e dos serviços: refaz o total, os impostos e as parcelas
  // (helper_form_sale.js). Antes o % não refazia o total e a gravação recusava as parcelas (422)
  ligarDescontoGeral(TotalGeral);

  document
    .querySelector("#modal-setEstoque .close")
    .addEventListener("click", function () {
      $("#modal-setEstoque").modal("hide");
    });

  document
    .querySelector("#modal-setEstoque .btn-default")
    .addEventListener("click", function () {
      $("#modal-setEstoque").modal("hide");
    });

  // Collapses
  $("#collapseObservacoes").on("hide.bs.collapse", function () {
    $("#iColObservacoes").html('<i class="fas fa-angle-down"></i>');
  });
  $("#collapseObservacoes").on("show.bs.collapse", function () {
    $("#iColObservacoes").html('<i class="fas fa-angle-up"></i>');
  });

  $("#collapseFrete").on("hide.bs.collapse", function () {
    $("#iColFrete").html('<i class="fas fa-angle-down"></i>');
  });
  $("#collapseFrete").on("show.bs.collapse", function () {
    $("#iColFrete").html('<i class="fas fa-angle-up"></i>');
  });

  $("#collapseTotais").on("hide.bs.collapse", function () {
    $("#iColTotais").html('<i class="fas fa-angle-down"></i>');
  });
  $("#collapseTotais").on("show.bs.collapse", function () {
    $("#iColTotais").html('<i class="fas fa-angle-up"></i>');
  });

  $("#collapseParcelas").on("hide.bs.collapse", function () {
    $("#iColParcelas").html('<i class="fas fa-angle-down"></i>');
  });
  $("#collapseParcelas").on("show.bs.collapse", function () {
    $("#iColParcelas").html('<i class="fas fa-angle-up"></i>');
  });

  $("#btnEnviarDetalhes").on("click", () => {
    EnviarDetalhesCliente();
  });

  $("#salvar_btn").on("click", () => {
    Salvar();
  });
  $("#salvar_finalizar_btn").on("click", () => {
    Salvar("AI");
  });
  // Salvar, finalizar e faturar (017.11 + 019.16): sem a 019.16 o template mostra o aviso (data-sem-permissao)
  $("#salvar_faturar_btn").on("click", () => {
    Salvar("AI", { faturar: true });
  });

  $("#salvar_os_btn").on("click", () => {
    SalvarOS();
  });
  $("#novoClie_btn").on("click", () => {
    SalvarNC();
  });
  $("#novoPC_btn").on("click", () => {
    SalvarPC();
  });

  $("#editClie_btn").on("click", () => {
    SalvarEditClie();
  });

  $('#modal-edit_cliente [name="cliente_cep"]').on("blur", function () {
    BuscarCepCliente(this.value);
  });

  $(document).on("click", ".span_input[data-abre-busca]", function () {
    $($(this).data("abre-busca")).trigger("click");
  });

  $("#next_btn").on("click", function () {
    NextBtn();
  });

  $("#previous_btn").on("click", function () {
    $("#next_btn").html("Avançar").attr("disabled", false);
  });
});
