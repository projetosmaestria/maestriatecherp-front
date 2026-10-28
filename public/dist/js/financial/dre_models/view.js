import { api_get_id } from "../../helpers/api/get_id.js";
import { initBlocksEditor, renderBlocks } from "./utils/blocks.js";
import { iniciarHistorico } from "../../helpers/historico.js";

$(function () {
    const id = $("#id").val();
    if (!id) return;
    iniciarHistorico({ tabela: "dre_modelo", registroId: id });

    Promise.all([
        initBlocksEditor({ readonly: true }),
        api_get_id("/dre_modelo/", id)
    ]).then(([, response]) => {
        $("#ativo").prop("checked", response.ativo === "S");
        $("#nome").val(response.nome || "");
        $("#descricao").val(response.descricao || "");
        renderBlocks(response.blocos || [], { readonly: true });
    }).catch((err) => {
        console.error("Erro ao carregar modelo de DRE para visualização:", err);
        if (typeof toastr !== "undefined") {
            toastr.error("Não foi possível carregar os dados do modelo.");
        }
    });
});
