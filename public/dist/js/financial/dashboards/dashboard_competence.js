import { api_get } from "../../helpers/api/get.js";

function GetEmpresa() {
  api_get("/empresa/", { situacao: "A" }).then((response) => {
    const filialSelect = document.getElementById("filial");

    if (filialSelect) {
      filialSelect._defaultHTML = '<option value="">Todas as filiais</option>';
      filialSelect.innerHTML = filialSelect._defaultHTML;

      const empresasOrdenadas = response.data.sort(
        (a, b) => a.codigo - b.codigo
      );

      empresasOrdenadas.forEach((empresa) => {
        const option = document.createElement("option");
        option.value = empresa.codigo;
        option.textContent = empresa.nome_reduz || empresa.razao_social;
        filialSelect.appendChild(option);
      });
    }
  });
}

function GetProjeto() {
  api_get("/projeto/", { ativo: "S" }).then((response) => {
    const projetoSelect = document.getElementById("projeto");

    if (projetoSelect) {
      projetoSelect._defaultHTML =
        '<option value="">Todos os Projetos</option>';
      projetoSelect.innerHTML = projetoSelect._defaultHTML;

      const projetoOrdenados = response.data.sort(
        (a, b) => a.id_projeto - b.id_projeto
      );

      projetoOrdenados.forEach((projeto) => {
        const option = document.createElement("option");
        option.value = projeto.id_projeto;
        option.textContent = projeto.descricao;
        projetoSelect.appendChild(option);
      });
    }
  });
}




$(document).ready(function () {
    
    GetEmpresa();
    GetProjeto();

});