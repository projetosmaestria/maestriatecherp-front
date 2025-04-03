import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { api_post } from "../../helpers/api/post.js";
import { api_delete } from "../../helpers/api/delete.js";
import { api_get } from "../../helpers/api/get.js";
import { datatable as dtVeiculo } from "../vehicles/utils/datatable.js";

$(function () {
  // Função para obter os vínculos atuais do motorista
  async function obterVinculosMotorista(motoristaId) {
    try {
      const response = await api_get(`/motorista_veiculo?motorista_id=${motoristaId}`);
      return response.data || [];
    } catch (error) {
      console.error("Erro ao obter vínculos do motorista:", error);
      throw error;
    }
  }

  // Função para adicionar veículo na tabela
  function adicionarVeiculoNaTabela(veiculo) {
    const codigoVeiculo = parseInt(veiculo.codigo || veiculo.id);
    if (isNaN(codigoVeiculo)) {
      toastr["error"]("Código do veículo inválido", "Erro");
      return false;
    }

    // Verificar se veículo já está na tabela
    const veiculoExistente = $(`#datatable-veiculos tr td:nth-child(2):contains(${codigoVeiculo})`).length > 0;
    if (veiculoExistente) {
      toastr["warning"]("Veículo já adicionado", "Aviso");
      return false;
    }

    var rowId = "veiculos-" + Date.now() + "-" + Math.floor(Math.random() * 1000);

    var newRow = `
      <tr id="${rowId}">
        <td class="sequencia"></td>
        <td>${codigoVeiculo}</td>
        <td>${veiculo.placa}</td>
        <td>${veiculo.modelo.descricao}</td>
        <td>${veiculo.marca.descricao}</td>
        <td>${veiculo.ano}</td>
        <td class="text-center">
          <button type="button" class="btn btn-xs btn-danger btn-remove-veiculo" data-row-id="${rowId}">
            <i class="fas fa-trash"></i>
          </button>
        </td>
        <td class="d-none">
          <input type="hidden" name="veiculos[${codigoVeiculo}][codigo]" value="${codigoVeiculo}">
          <input type="hidden" name="veiculos[${codigoVeiculo}][placa]" value="${veiculo.placa}">
        </td>
      </tr>
    `;

    $("#datatable-veiculos").append(newRow);
    atualizarSequencias();
    return true;
  }

  // Função para atualizar as sequências na tabela
  function atualizarSequencias() {
    $("#datatable-veiculos tr").each(function (index) {
      $(this).find(".sequencia").text(index + 1);
    });
  }

  // Função para abrir o modal de veículos
  function abrirModalVeiculos() {
    $("#datatable-veiculo").DataTable().destroy();
    $("#datatable-veiculo tbody").off("click");

    dtVeiculo(true, "#datatable-veiculo");

    $("#datatable-veiculo tbody").on("click", "tr", function () {
      var rowNodes = this.childNodes;
      var veiculo = {
        codigo: rowNodes[0].textContent,
        placa: rowNodes[1].textContent,
        frota: rowNodes[3].textContent,
        marca: rowNodes[2].textContent.split(" / ")[0],
        modelo: rowNodes[2].textContent.split(" / ")[1],
        ano: rowNodes[4].textContent,
      };

      adicionarVeiculoNaTabela(veiculo);
      $("#modal-veiculo").modal("hide");
    });

    $("#modal-veiculo").modal("show");
  }

  // Função para obter os códigos dos veículos da tabela
  function obterCodigosVeiculosDaTabela() {
    const codigos = [];
    $("#datatable-veiculos tr").each(function () {
      const codigo = $(this).find("td:eq(1)").text().trim();
      if (codigo && !isNaN(parseInt(codigo))) {
        codigos.push(codigo);
      }
    });
    return codigos;
  }

  // Função principal para atualizar os veículos do motorista
  async function atualizarVeiculosDoMotorista(motoristaId) {
    try {
      // Validação do ID do motorista
      motoristaId = parseInt(motoristaId);
      if (isNaN(motoristaId)) {
        throw new Error("ID do motorista inválido");
      }

      // Obter códigos atuais da tabela
      const codigosAtuais = obterCodigosVeiculosDaTabela().map(codigo => parseInt(codigo));
      
      // Obter todos os vínculos atuais do motorista
      const vinculosAtuais = await obterVinculosMotorista(motoristaId);
      const codigosVinculados = vinculosAtuais.map(v => parseInt(v.veiculo_id));

      // Identificar diferenças
      const codigosParaAdicionar = codigosAtuais.filter(codigo => !codigosVinculados.includes(codigo));
      const codigosParaRemover = codigosVinculados.filter(codigo => !codigosAtuais.includes(codigo));

      // 1. Adicionar novos veículos
      const resultadosAdicao = await Promise.all(
        codigosParaAdicionar.map(async (codigo) => {
          try {
            const response = await api_post(
              "/motorista_veiculo/",
              JSON.stringify({
                motorista_id: motoristaId,
                veiculo_id: codigo
              })
            );
            return { success: true, codigo, response };
          } catch (error) {
            console.error(`Falha ao adicionar veículo ${codigo}:`, error);
            return { success: false, codigo, error };
          }
        })
      );

      // 2. Remover veículos desvinculados
      const resultadosRemocao = await Promise.all(
        codigosParaRemover.map(async (codigo) => {
          try {
            // Encontrar o registro de relacionamento específico
            const vinculoParaRemover = vinculosAtuais.find(
              v => v.veiculo_id == codigo && v.motorista_id == motoristaId
            );
            
            if (!vinculoParaRemover) {
              throw new Error(`Registro de vínculo não encontrado para veículo ${codigo}`);
            }

            // Chamar DELETE com o ID do registro de relacionamento
            const response = await api_delete(
              `/motorista_veiculo/${vinculoParaRemover.id}`
            );
            
            return { success: true, id, response };
          } catch (error) {
            console.error(`Falha ao remover veículo ${codigo}:`, error);
            return { success: false, codigo, error };
          }
        })
      );

      // Verificar falhas
      const falhasAdicao = resultadosAdicao.filter(r => !r.success);
      const falhasRemocao = resultadosRemocao.filter(r => !r.success);

      if (falhasAdicao.length > 0 || falhasRemocao.length > 0) {
        const mensagemErro = [
          ...falhasAdicao.map(f => `Adição veículo ${f.codigo}: ${f.error.message}`),
          ...falhasRemocao.map(f => `Remoção veículo ${f.codigo}: ${f.error.message}`)
        ].join('\n');

        throw new Error(`Algumas operações falharam:\n${mensagemErro}`);
      }

      return true;
    } catch (error) {
      console.error("Erro ao atualizar veículos do motorista:", error);
      toastr["error"](error.message || "Erro ao atualizar veículos do motorista", "Erro");
      throw error;
    }
  }

  // Carregar dados do motorista
  api_get_id("/motorista/", $("#id").val()).then((response) => {
    $("input[name='nome']").val(response.nome);
    $("input[name='cpf']").val(response.cpf);
    $("input[name='cnh']").val(response.cnh);
    $("#categoria").val(response.categoria);
    $("input[name='validade']").val(response.validade);
    $("input[name='data_cadastro']").val(response.data_cadastro);

    if (response.veiculos && response.veiculos.length > 0) {
      response.veiculos.forEach((veiculo) => {
        adicionarVeiculoNaTabela({
          codigo: veiculo.codigo,
          placa: veiculo.placa,
          modelo: veiculo.modelo,
          marca: veiculo.marca,
          ano: veiculo.ano
        });
      });
    }
  });

  // Evento para abrir modal de veículos
  $("#btnModalVeiculo").on("click", () => {
    abrirModalVeiculos();
  });

  // Evento para remover veículo da tabela
  $(document).on("click", ".btn-remove-veiculo", function () {
    var rowId = $(this).data("row-id");
    $("#" + rowId).remove();
    atualizarSequencias();
  });

  // Evento de submit do formulário
  $("form").on("submit", function (e) {
    e.preventDefault();

    var bodyMotorista = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      cpf: $('input[name="cpf"]').val(),
      cnh: $('input[name="cnh"]').val(),
      categoria: $("#categoria").val(),
      validade: $('input[name="validade"]').val(),
      data_cadastro: $('input[name="data_cadastro"]').val(),
    });

    api_put("/motorista/", $("#id").val(), bodyMotorista)
      .then((response) => {
        return atualizarVeiculosDoMotorista($("#id").val())
          .then(() => {
            toastr["success"](
              "Motorista #" + $("#id").val() + " editado com sucesso.",
              "Sucesso"
            );
            window.history.back();
          });
      })
      .catch(error => {
        toastr["error"](
          "Erro ao atualizar motorista: " + (error.message || "Erro desconhecido"),
          "Erro"
        );
      });
  });

  // Limpar modal quando fechado
  $("#modal-veiculo").on("hidden.bs.modal", function () {
    $("#datatable-veiculo").DataTable().destroy();
    $("#datatable-veiculo tbody").empty();
  });
});