import { api_get_id } from "../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { initBlocksEditor, renderBlocks, serializeBlocks } from "./utils/blocks.js";

$(function () {
    const id = $("#id").val();
    if (!id) return;
    iniciarHistorico({ tabela: "dre_modelo", registroId: id });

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

        const body = {
            nome: nome,
            descricao: $("#descricao").val(),
            ativo: $("#ativo").is(":checked") ? "S" : "N",
            blocos: serializeBlocks()
        };

        // 403 com o caminho da permissão e 422 com os blocos a corrigir vêm da API; os dados ficam na tela
        api_requisicao("PUT", "/dre_modelo/" + id, body).then((resultado) => {
            if (!resultado.ok) {
                avisarErroApi(resultado, "Não foi possível salvar o modelo de DRE");
                return;
            }
            if (typeof toastr !== "undefined") {
                toastr.success("Modelo de DRE #" + id + " editado com sucesso.", "Sucesso");
            }
            window.location.href = (window.base_url || "") + "/financial/dre_models";
        });
    });
});
