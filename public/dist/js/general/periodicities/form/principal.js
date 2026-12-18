import { iniciarFormularioEditora, escapar } from "../../editora/formulario.js";

/* Editora > Cadastro > Periodicidades: criar, editar e visualizar (GET/POST/PUT /editora/periodicidade). */

export function iniciarFormulario(modo) {
    iniciarFormularioEditora(modo, {
        rota: "periodicities", endpoint: "/editora/periodicidade", tabela: "editora_periodicidade", nome: "periodicidade", feminino: true,
        obrigatorios: [["#nome", "Periodicidade"], ["#periodo_dias", "Período em dias"]],
        validar: () => {
            const dias = Number($("#periodo_dias").val());
            if ($("#periodo_dias").val() && !(Number.isInteger(dias) && dias >= 1 && dias <= 99999)) {
                $("#periodo_dias").addClass("is-invalid");
                return ["O período em dias vai de 1 a 99999"];
            }
            return [];
        },
        preencher: (d) => {
            $("#nome").val(d.nome || "");
            $("#periodo_dias").val(d.periodo_dias || "");
        },
        coletar: () => ({ nome: $("#nome").val().trim(), periodo_dias: $("#periodo_dias").val() }),
        // Onde a periodicidade é usada (o que impede a exclusão)
        aoCarregar: (d) => {
            const uso = d.uso || [];
            if (!uso.length) return $("#lista_status").text("Não é usada em nenhum cadastro: pode ser excluída.");
            $("#lista_status").text("Usada em:");
            $("#lista_vinculos").html(`<ul class="mb-0 mt-1">${uso.map((u) => `<li>${u.qtd} ${escapar(u.rotulo)}</li>`).join("")}</ul>`);
        },
    });
}
