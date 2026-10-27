import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { initBlocksEditor, renderBlocks, serializeBlocks } from "./utils/blocks.js";

$(function () {
    const id = $("#id").val();
    if (!id) return;

    Promise.all([
        initBlocksEditor({ readonly: false }),
        api_get_id("/dre_modelo/", id)
    ]).then(([, response]) => {
        $("#ativo").prop("checked", response.ativo === "S");
        $("#nome").val(response.nome || "");
        $("#descricao").val(response.descricao || "");
        renderBlocks(response.blocos || []);
    }).catch((err) => {
        console.error("Erro ao carregar modelo de DRE:", err);
        if (typeof toastr !== "undefined") {
            toastr.error("Erro ao carregar os dados do modelo.");
        }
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

        api_put("/dre_modelo/", id, body).then(() => {
            if (typeof toastr !== "undefined") {
                toastr.success("Modelo de DRE #" + id + " editado com sucesso.", "Sucesso");
            }
            window.location.href = (window.base_url || "") + "/financial/dre_models";
        }).catch((err) => {
            console.error("Erro ao editar modelo de DRE:", err);
            if (typeof toastr !== "undefined") {
                toastr.error("Erro ao salvar as alterações do modelo.");
            }
        });
    });
});
