import { api_post } from "../../helpers/api/post.js";
import { initBlocksEditor, renderBlocks, serializeBlocks } from "./utils/blocks.js";

$(function () {
    initBlocksEditor({ readonly: false }).then(() => {
        renderBlocks([]);
    });

    $("#formDreModelo").on("submit", function (e) {
        e.preventDefault();
        const nome = ($("#nome").val() || "").trim();
        if (!nome) {
            if (typeof toastr !== "undefined") {
                toastr.warning("Por favor, preencha o nome do modelo.");
            }
            $("#nome").focus();
            return;
        }

        const body = JSON.stringify({
            nome: nome,
            descricao: $("#descricao").val(),
            ativo: $("#ativo").is(":checked") ? "S" : "N",
            blocos: serializeBlocks()
        });

        api_post("/dre_modelo/", body).then((response) => {
            if (typeof toastr !== "undefined") {
                toastr.success("Modelo de DRE #" + response.codigo + " criado.", "Sucesso");
            }
            window.location.href = (window.base_url || "") + "/financial/dre_models";
        }).catch((err) => {
            console.error("Erro ao criar modelo de DRE:", err);
            if (typeof toastr !== "undefined") {
                toastr.error("Erro ao criar o modelo de DRE.");
            }
        });
    });
});
