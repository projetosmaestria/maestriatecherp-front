import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
    const id = $("#id").val();
    if (!id) return;

    api_get_id("/dre_variavel/", id).then((response) => {
        if (!response) return;

        const isAtiva = response.ativo === "S" || response.ativo === true;
        $("#ativo").prop("checked", isAtiva);

        $("#codigo").val(response.codigo || id);
        $("#nome").val(response.nome || "");
        $("#identificador").val(response.identificador || "");
        $("#descricao").val(response.descricao || "");
    }).catch((err) => {
        console.error("Erro ao carregar variável do DRE:", err);
        if (typeof toastr !== "undefined") {
            toastr.error("Não foi possível carregar os dados da variável do DRE.");
        }
    });
});
