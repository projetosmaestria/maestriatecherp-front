import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  let userId = $("#id").val().trim();

  if (userId) {
    api_get_id("/colaborador/", $("#id").val()).then((response) => {
      console.log(response);
      if (response.ativo == "S") {
        $("input[data-bootstrap-switch]").bootstrapSwitch("state", true);
      } else {
        $("input[data-bootstrap-switch]").bootstrapSwitch("state", false);
      }
      $("input[name=nome]").val(response.nome);
      $("input[name=apelido]").val(response.apelido);
      $("select[name=tipo]").val(response.tipo);
      $("input[name=cpf]").val(response.cpf);
      $("input[name=rg]").val(response.rg);
      $('input[name="telefone"]').val(response.telefone);
      $('input[name="celular"]').val(response.celular);
      $('input[name="cep"]').val(response.cep);
      $('input[name="endereco"]').val(response.endereco);
      $('input[name="numero"]').val(response.numero);
      $('input[name="bairro"]').val(response.bairro);
      $('input[name="complemento"]').val(response.complemento);
      $('input[name="cidade"]').val(response.cidade);
      $('select[name="estado"]').val(response.estado);
      $('input[name="data_ativacao"]').val(response.data_ativacao);
      $('input[name="data_nasc"]').val(response.data_nasc);
      $("#supervisor").prop("checked", response.supervisor === "S");
    });
  } else {
    console.error("ID do usuário não encontrado ou vazio");
  }

  $("#save-btn").click(function() {
    if (!userId) {
        console.error("ID do usuário não disponível para salvar");
        return;
    }

    var body = JSON.stringify ({
        tipo: $("select[name=tipo]").val(),
        nome: $('input[name="nome"]').val(),
        apelido: $('input[name="apelido"]').val(),
        cpf: $('input[name="cpf"]').val(),
        rg: $('input[name="rg"]').val(),
        ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
        telefone: $('input[name="telefone"]').val(),
        celular: $('input[name="celular"]').val(),
        cep: $('input[name="cep"]').val(),
        endereco: $('input[name="endereco"]').val(),
        numero: $('input[name="numero"]').val(),
        bairro: $('input[name="bairro"]').val(),
        complemento: $('input[name="complemento"]').val(),
        cidade: $('input[name="cidade"]').val(),
        estado: $('select[name="estado"]').val(),
        data_ativacao: $('input[name="data_ativacao"]').val(),
        data_nasc: $('input[name="data_nasc"]').val(),
        supervisor: $("#supervisor").is(":checked") ? 'S' : 'N',
    });

    api_put('/colaborador/', userId, body)
        .then(response => {
            toastr.success(`Colaborador #${userId} editado.`, "Sucesso");
            location.reload();
        })
        .catch(error => {
            console.error("Erro na requisição:", error);
            toastr.error("Erro ao atualizar colaborador", "Erro");
        });
  });
});
