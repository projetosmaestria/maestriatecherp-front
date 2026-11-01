import { api_get_id } from "../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

$(function () {
  let userId = $("#id").val().trim();
  let selectedPhoto = null;
  let currentPhoto = null;
  const MAX_FILE_SIZE = 2 * 1024 * 1024;

  const photoInput = $('#userPhoto');
  const photoPreview = $('#photoPreview');
  const btnChangePhoto = $('#btnChangePhoto');
  const sizeWarning = $('<div class="text-danger small mt-2"></div>').insertAfter(btnChangePhoto);

  btnChangePhoto.click(function() {
    photoInput.val('');
    photoInput.click();
  });

  photoInput.change(async function(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      sizeWarning.text("A imagem deve ter no máximo 2MB");
      photoInput.val('');
      return;
    } else {
      sizeWarning.text("");
    }

    if (!file.type.match('image.*')) {
      toastr.error("Por favor, selecione um arquivo de imagem válido", "Erro");
      photoInput.val('');
      return;
    }

    try {
      const optimizedFile = await compressImage(file);
      selectedPhoto = optimizedFile;

      const reader = new FileReader();
      reader.onload = function(event) {
        photoPreview.attr('src', event.target.result);
      };
      reader.readAsDataURL(optimizedFile);
    } catch (error) {
      console.error("Erro ao processar imagem:", error);
      toastr.error("Erro ao processar a imagem", "Erro");
    }
  });

  function compressImage(file) {
    return new Promise((resolve) => {
      if (file.size <= 500 * 1024) {
        resolve(file);
        return;
      }

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = function(event) {
        const img = new Image();
        img.src = event.target.result;
        
        img.onload = function() {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          let width = img.width;
          let height = img.height;
          const maxDimension = 1024;

          if (width > height && width > maxDimension) {
            height *= maxDimension / width;
            width = maxDimension;
          } else if (height > maxDimension) {
            width *= maxDimension / height;
            height = maxDimension;
          }
          
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);
          
          canvas.toBlob((blob) => {
            const compressedFile = new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now()
            });
            resolve(compressedFile);
          }, 'image/jpeg', 0.7);
        };
      };
    });
  }

  if (userId) {
    api_get_id("/colaborador/", $("#id").val()).then((response) => {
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
      $('input[name="data_nasc"]').val(response.data_nasc);
      $("#supervisor").prop("checked", response.supervisor === "S");

      // Foto: arquivo na pasta da empresa (o cadastro guarda só o nome)
      if (response.foto_perfil) {
        currentPhoto = response.foto_perfil;
        photoPreview.attr('src', `${window.base_url || ""}/users/foto/${encodeURIComponent(userId)}?v=${encodeURIComponent(response.foto_perfil)}`);
      }
    });
  }

  // Envia a foto escolhida (o front grava o arquivo e a API guarda o nome)
  async function enviarFoto() {
    const dados = new FormData();
    dados.append("foto", selectedPhoto, selectedPhoto.name || "foto.jpg");
    const resposta = await fetch(`${window.base_url || ""}/users/foto`, { method: "POST", body: dados, headers: { "X-Requested-With": "XMLHttpRequest" } });
    const json = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(json.message || "Não foi possível gravar a foto.");
    return json.foto;
  }

  // O próprio usuário altera só a foto e os dados pessoais de contato e endereço (PUT /colaborador/perfil);
  // nome, documentos, tipo e situação ficam em Parâmetros > Colaboradores
  $("#save-btn").click(async function() {
    if (!userId) {
      toastr.error("ID do usuário não disponível para salvar", "Erro");
      return;
    }
    if (selectedPhoto && selectedPhoto.size > MAX_FILE_SIZE) {
      toastr.error("A imagem selecionada é muito grande (máximo 2MB)", "Erro");
      return;
    }

    const btnOriginalText = $("#save-btn").html();
    $("#save-btn").prop('disabled', true).html('<i class="fas fa-spinner fa-spin"></i> Salvando...');
    try {
      if (selectedPhoto) {
        currentPhoto = await enviarFoto();
        selectedPhoto = null;
      }
      const corpo = {
        telefone: $('input[name="telefone"]').val(),
        celular: $('input[name="celular"]').val(),
        cep: $('input[name="cep"]').val(),
        endereco: $('input[name="endereco"]').val(),
        numero: $('input[name="numero"]').val(),
        bairro: $('input[name="bairro"]').val(),
        complemento: $('input[name="complemento"]').val(),
        cidade: $('input[name="cidade"]').val(),
        estado: $('select[name="estado"]').val(),
        data_nasc: $('input[name="data_nasc"]').val(),
      };
      const resultado = await api_requisicao("PUT", "/colaborador/perfil", corpo);
      if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível atualizar o perfil");
        return;
      }
      toastr.success("Perfil atualizado.", "Sucesso");
      setTimeout(() => location.reload(), 1200);
    } catch (error) {
      toastr.error(error.message || "Erro ao atualizar o perfil", "Erro");
    } finally {
      $("#save-btn").prop('disabled', false).html(btnOriginalText);
    }
  });
});
