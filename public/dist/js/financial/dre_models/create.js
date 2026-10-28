import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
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

        const body = {
            nome: nome,
            descricao: $("#descricao").val(),
            ativo: $("#ativo").is(":checked") ? "S" : "N",
            blocos: serializeBlocks()
        };

        // 403 com o caminho da permissão e 422 com os blocos a corrigir vêm da API; os dados ficam na tela
        api_requisicao("POST", "/dre_modelo/", body).then((resultado) => {
            if (!resultado.ok) {
                avisarErroApi(resultado, "Não foi possível salvar o modelo de DRE");
                return;
            }
            if (typeof toastr !== "undefined") {
                toastr.success("Modelo de DRE #" + resultado.dados.codigo + " criado.", "Sucesso");
            }
            window.location.href = (window.base_url || "") + "/financial/dre_models";
        });
    });
});
