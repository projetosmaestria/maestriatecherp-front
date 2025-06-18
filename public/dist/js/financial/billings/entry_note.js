import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { Decimal, getDecimal, DecimalInterno, DecimalToFloat } from "../../pages/sales_modules/helper.js"
import { GetImpostos, Impostos } from "../../pages/sales_modules/impostos.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtCentroCusto } from "../costs_center/utils/datatable.js";
import { datatable as dtVendedor } from "../../general/collaborators/utils/datatable.js";
import { datatable as dtFornecedor } from "../../general/providers/utils/datatable.js";
import { datatable_sector as dt_setEstoque } from "../../purchase/sectors/utils/datatable.js";
import { datatable_html as datatable_html_finan, datatable as datatable_finan } from "../financial_plan/utils/datatable.js";
import { datatable_html as datatable_html_formapagamento } from "../payment_form/utils/datatable.js";
import {
  TotalGeral,
  ProdutoTotais,
  ServicoTotais,
  CalculaValorParcelas,
  SetParcelas,
} from "../../pages/sales_modules/helper_form_sale.js";

function SelectIndicadorPresenca(id) {
  if (!$("#indicador_presenca").val() || !$("#fornecedor_id").val()) {
    $("#indicador_presenca").val(id);
  }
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

    // $(".parametro_campo").hide();
    // response.parametro_campos.map((r) => {
    //   if (r.ativo == "S") {
    //     $("#campo_" + r.campo).show();
    //   }
    // });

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
    GetTransacao();
    SetEmpresaDecimal(this.childNodes[0].innerText);
    Impostos();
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
    ent_sai: "E"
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

function GetFornecedorId() {
  $("#fornecedor_spin").show();
  api_get("/fornecedor/" + $("#fornecedor_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#fornecedor_spin").hide();

      if (response != null) {
        $("#fornecedor").text(response.codigo + " / " + response.nome_fantasia);
        $("#fornecedor_p").text("");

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
        $("#chave_pix").val("");
        $("#chave_pix").attr(
          "placeholder",
          "O Fornecedor não possui Chave Pix Cadastrada"
        );
      }
    }
  );
}

function getFornecedor() {
  $("#modal-fornecedor").modal("show");
  $("#datatable").DataTable().destroy();
  dtFornecedor(true, "#datatable");

  $("#datatable tbody").on("click", "td", function () {
    var columnIndex = $(this).index();

    if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
      var row = $(this).closest("tr");
      var rowNodes = row[0].childNodes;

      SetFornecedor(rowNodes);

      $("#modal-fornecedor").modal("hide");
    }
  });
}

function SetFornecedor(data) {
  $("#fornecedor_id").val(data[0].innerText);
  $("#fornecedor").text(data[0].innerText + " / " + data[2].innerText);

  GetFornecedorId();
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
          location.href = "/financial/billings/entry_note";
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

function GetVendedorId() {
  $("#vendedor_spin").show();
  api_get("/colaborador/" + $("#vendedor_id").val(), { ativo: "S" })
    .then((response) => {
      $("#vendedor_spin").hide();

      if (response) {
        $("#vendedor").text(response.codigo + " / " + response.nome);
        $("#vendedor_p").text("");
      } else {
        $("#vendedor_id").val("");
        $("#vendedor").text("");
        $("#vendedor_p").text("Vendedor não encontrado");
      }
    })
    .catch((error) => {
      console.error("Erro ao buscar vendedor:", error);
      $("#vendedor_spin").hide();
    });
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
  $("#modal-setEstoque").modal("show");
  $("#datatable-sector").DataTable().destroy();
  dt_setEstoque(true, "#datatable-sector");

  $("#datatable-sector tbody").on("click", "tr", function () {
    let setorCodigo = this.childNodes[0].innerText.trim();
    let setorNome = this.childNodes[1].innerText.trim();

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

function GetPlanoFinId() {
  $("#plano_financeirospin").show();
  api_get("/plano_financeiro/" + $("#plano_financeiro_id").val(), {
    ativo: "S",
  }).then((response) => {
    $("#plano_financeiro_spin").hide();

    if (response != null) {
      $("#plano_financeiro").text(
        response.codigo + " / " + response.nome_fantasia
      );
      $("#plano_financeiro_p").text("");
    } else {
      $("#plano_financeiro_id").val("");
      $("#plano_financeiro").text("");
      $("#plano_financeiro_p").text("Plano Financeiro não encontrado");
    }
  });
}

function getPlanoFin() {
  $("#modal-dt-plano_financeiro").modal("show");
  
  if ( ! $.fn.DataTable.isDataTable( '#datatable-plano_financeiro' ) ) {
        var dt_finan = datatable_finan(true);
  }

  $("#datatable-plano_financeiro tbody").on("click", "td", function () {
    var columnIndex = $(this).index();
    
    if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
      var row = $(this).closest("tr");
      var rowNodes = row[0].childNodes;

      SetPlanoFin(rowNodes);

      $("#modal-dt-plano_financeiro").modal("hide");
    }
  });
}

function SetPlanoFin(data) {
  $("#plano_financeiro_id").val(data[0].innerText);
  $("#plano_financeiro").text(data[0].innerText + " / " + data[2].innerText);
  //GetPlanoFinId();
}

$(document).ready(function () {

  $(".content-wrapper").append(datatable_html_finan(true));
  $(".content-wrapper").append(datatable_html_formapagamento(true));

  $(document).on("click", ".btn-edit-forn", function () {
    var fornecedorId = $(this).data("id");
    EdicaoFornecedor(fornecedorId);
  });

  GetEmpresaId();

  $("#filial_id").on("blur", () => {
    GetEmpresaId();
  });

  $("#filial_btn").on("click", () => {
    getEmpresa();
  });

  $("#fornecedor_id").on("blur", () => {
    GetFornecedorId();
  });

  $("#fornecedor_btn").on("click", () => {
    getFornecedor();
  });

  $("#novoFornecedor_btn").on("click", () => {
    SalvarNF();
  });

  $("#setor_id").on("blur", () => {
    GetSetorEstoqueId();
  });

  $("#setor_btn").on("click", () => {
    getEstoque();
  });

  $("#plano_financeiro_id").on("blur", () => {
    GetPlanoFinId();
  });

  $("#plano_financeiro_btn").on("click", () => {
    getPlanoFin();
  });

  $("#centro_custo_id").on("blur", () => {
    GetCentroCustoId();
  });

  $("#centro_custo_btn").on("click", () => {
    getCentroCusto();
  });

  $("#vendedor_id").on("blur", () => {
    GetVendedorId();
  });

  $("#vendedor_btn").on("click", () => {
    getVendedor();
  });

  $("#editForn_btn").on("click", () => {
    SalvarEditForn();
  });

  $("#tabela_id").on("blur", () => {
    GetTabelaPrecoId();
  });

  if ($("#fornecedor_id").val() != "") {
    GetFornecedorId();
  }

  if ($("#centro_custo_id").val() != "") {
    GetCentroCustoId();
  }

  if ($("#vendedor_id").val() != "") {
    GetVendedorId();
  }

  $("#datatable-empresa tbody").on("click", "tr", function () {
    const codigo = this.childNodes[0].innerText;
    const razaoSocial = this.childNodes[1].innerText;

    $("#filial_id").val(codigo);
    $("#filial").text(`${codigo} / ${razaoSocial}`);
    $("#modal-empresa").modal("hide");

    // Atualiza os campos dependentes da empresa
    GetTransacao();
    SetEmpresaDecimal(codigo);
    Impostos();
  });

  $("#datatable-forma_pagamento tbody").on("click", "td", function () {
    var row = $(this).closest("tr");
    var rowNodes = row[0].childNodes;

    $("#forma_pagamento_id").val(rowNodes[0].innerText);
    $("#forma_pagamento").text(rowNodes[1].innerText);
    SetParcelas()

    $("#modal-forma_pagamento").modal("hide");
  });
});