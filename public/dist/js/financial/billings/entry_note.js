import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { Decimal, getDecimal, DecimalInterno, DecimalToFloat } from "../../pages/sales_modules/helper.js"
import { GetImpostos, Impostos } from "../../pages/sales_modules/impostos.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtCentroCusto } from "../costs_center/utils/datatable.js";
import { datatable as dtVendedor } from "../../general/collaborators/utils/datatable.js";
import { datatable as dtFornecedor } from "../../general/providers/utils/datatable.js";
import { empresaDoSetor } from "./utils/parametros_nota.js";
import { datatable_sector as dt_setEstoque } from "../../purchase/sectors/utils/datatable.js";
import { datatable_html as datatable_html_finan, datatable as datatable_finan } from "../financial_plan/utils/datatable.js";
import { datatable_html as datatable_html_formapagamento } from "../payment_form/utils/datatable.js";
import { datatable_html_projects, datatable_projects } from "../../general/projects/utils/datatable.js";
import { datatable_html_activities, datatable_activities } from "../../general/projects_ativities/utils/datatable.js";
import { TotalGeral, ProdutoTotais, ServicoTotais, CalculaValorParcelas, SetParcelas,} from "../../pages/sales_modules/helper_form_sale.js";
import { GetTransacao, SetEmpresaDecimal, atualizarEstadoFornecedor } from "./entry_note_helper.js";
import { ehCliente, escolherCliente } from "./utils/cliente_nota.js";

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

    window.empresaVerRepetido = response.ver_repetido;
    if (typeof window.verificarProdutosDuplicadosPorEmpresa === 'function') {
      window.verificarProdutosDuplicadosPorEmpresa();
    }

    SelectIndicadorPresenca(response.indicador_presenca);
    GetTransacao();
    SetEmpresaDecimal(response.codigo);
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
    SetEmpresaDecimal(this.childNodes[0].innerText);
  });
}

function GetFornecedorId() {
  if (ehCliente()) return;
  $("#fornecedor_spin").show();
  api_get("/fornecedor/" + $("#fornecedor_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#fornecedor_spin").hide();

      if (response != null) {
        $("#fornecedor").text(response.codigo + " / " + response.nome_fantasia);
        $("#fornecedor_p").text("");

        // Atualiza o estado do fornecedor no helper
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
  dt_setEstoque(true, "#datatable-sector", { filial: empresaDoSetor });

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
  const codigo = String($("#plano_financeiro_id").val() || "").trim();
  if (!codigo) {
    $("#plano_financeiro").text("");
    $("#plano_financeiro_p").text("");
    return;
  }
  const naoEncontrado = () => {
    $("#plano_financeiro_id").val("");
    $("#plano_financeiro").text("");
    $("#plano_financeiro_p").text("Plano financeiro não encontrado");
  };
  $("#plano_financeiro_spin").show();
  api_get("/plano_financeiro/" + encodeURIComponent(codigo), {
    ativo: "S",
  }).then((response) => {
    $("#plano_financeiro_spin").hide();

    // O plano financeiro tem "nome" (não "nome_fantasia", que é do fornecedor)
    if (response && response.codigo != null) {
      $("#plano_financeiro").text(
        response.codigo + " / " + (response.nome || response.descricao || "")
      );
      $("#plano_financeiro_p").text("");
    } else {
      naoEncontrado();
    }
  }).catch(() => {
    $("#plano_financeiro_spin").hide();
    naoEncontrado();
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
}

function GetProjetoId() {
  if (!$("#projeto_id").val()) {
    $("#projeto").text("");
    $("#projeto_p").text("");
    return;
  }

  $("#projeto_spin").show();
  api_get("/projeto/" + $("#projeto_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#projeto_spin").hide();

      if (response != null) {
        $("#projeto").text(response.id_projeto + " / " + response.descricao);
        $("#projeto_p").text("");
      } else {
        $("#projeto_id").val("");
        $("#projeto").text("");
        $("#projeto_p").text("Projeto não encontrado");
      }
    }
  );
}

function GetProjeto() {
  $("#modal-dt-projects").modal("show");
  $("#datatable-projects").DataTable().destroy();
  var dt_projeto = datatable_projects(true, "#datatable-projects");

  $("#datatable-projects tbody").on("click", "tr", function () {
    $("#projeto_id").val(dt_projeto.row(this).data()[0]);
    $("#projeto").text(
      dt_projeto.row(this).data()[0] +
        " / " +
        dt_projeto.row(this).data()[1]
    );
    $("#atividade_id").val("");
    $("#atividade").text("");
    $("#modal-dt-projects").modal("hide");
  });
}

function GetAtividadeId() {
  if (!$("#atividade_id").val()) {
    $("#atividade").text("");
    $("#atividade_p").text("");
    return;
  }

  $("#atividade_spin").show();
  api_get("/projeto_atividade/" + $("#atividade_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#atividade_spin").hide();

      if (response != null) {
        $("#atividade").text(response.id_atividade + " / " + response.descricao);
        $("#atividade_p").text("");
      } else {
        $("#atividade_id").val("");
        $("#atividade").text("");
        $("#atividade_p").text("Atividade não encontrado");
      }
    }
  );
}

function GetAtividade() {
  $("#atividade_p").text("");
  if (!$("#projeto_id").val()) {
    $("#atividade_p").text("Selecione um projeto");
    return;
  }

  $("#modal-dt-activities").modal("show");
  $("#datatable-activities").DataTable().destroy();
  var dt_atividade = datatable_activities(true, "#datatable-activities");

  $("#datatable-activities tbody").on("click", "tr", function () {
    $("#atividade_id").val(dt_atividade.row(this).data()[0]);
    $("#atividade").text(
      dt_atividade.row(this).data()[0] +
        " / " +
        dt_atividade.row(this).data()[1]
    );
    $("#modal-dt-activities").modal("hide");
  });
}

$(document).ready(function () {

  $(".content-wrapper").append(datatable_html_finan(true));
  $(".content-wrapper").append(datatable_html_formapagamento(true));
  $(".content-wrapper").append(datatable_html_projects(true));
  $(".content-wrapper").append(datatable_html_activities(true));

  GetEmpresaId();

  $("#transacao").select2({
    theme: "bootstrap4",
    language: {
      noResults: function () {
        return "Sem resultado(s)";
      },
    },
    width: "100%",
  });

  // Clique no texto do campo de busca abre a mesma busca da lupa
  $(document).on("click", ".span_input[data-abre-busca]", function () {
    $($(this).data("abre-busca")).trigger("click");
  });

  $("#filial_btn").on("click", () => {
    getEmpresa();
  });

  $("#fornecedor_id").on("blur", () => {
    GetFornecedorId();
  });

  $("#fornecedor_btn").on("click", () => {
    if (ehCliente()) { escolherCliente(); return; }
    getFornecedor();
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

  $('#projeto_id').on('blur', ()=>{ GetProjetoId() })
  $('#projeto').on('click',()=>{ GetProjeto() })
  $('#projeto_btn').on('click',()=>{ GetProjeto() })

  $('#atividade_id').on('blur', ()=>{ GetAtividadeId() })
  $('#atividade').on('click',()=>{ GetAtividade() })
  $('#atividade_btn').on('click',()=>{ GetAtividade() })

  $("#datatable-empresa tbody").on("click", "tr", function () {
    const codigo = this.childNodes[0].innerText;
    const razaoSocial = this.childNodes[1].innerText;

    $("#filial_id").val(codigo);
    $("#filial").text(`${codigo} / ${razaoSocial}`);
    $("#modal-empresa").modal("hide");

    GetEmpresaId();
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

// Manter a estrutura original que funcionava
window.atualizarTabelaProdutos = function() {
  if (typeof window.atualizarTabelaProdutosHelper !== 'undefined') {
    window.atualizarTabelaProdutosHelper();
  }
};