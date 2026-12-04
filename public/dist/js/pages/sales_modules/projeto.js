import { abrirBusca } from "../../helpers/modal_busca.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade } from "../../helpers/buscas/financeiro.js";

/*
 * Projeto e atividade do projeto no formulário do celular (sales/m_budget), com as mesmas regras do computador
 * (general/sales/formulario_venda.js): aparecem com o módulo Projetos liberado (ou quando o registro já tem projeto),
 * trocar o projeto limpa a atividade e, no orçamento, ficam obrigatórios pelos parâmetros da empresa
 * (GET /pedidos_venda/parametros?filial=). A API confere de novo ao gravar.
 */

const temCodigo = (nome) => !!$(`#${nome}_id`).val() && $(`#${nome}_id`).val() !== "0";
const orcamento = () => !["3", "4"].includes($("#tipo_venda").val());
let regras = {};

function campoTexto(nome, codigo, texto, aoMudar) {
    return {
        aoSelecionar: (r) => {
            const mudou = String($(`#${nome}_id`).val()) !== String(codigo(r));
            $(`#${nome}_id`).val(codigo(r));
            $(`#${nome}`).text(texto(r)).removeClass("is-invalid");
            if (mudou && aoMudar) aoMudar();
        },
        aoLimpar: () => {
            $(`#${nome}_id`).val("");
            $(`#${nome}`).text("");
            if (aoMudar) aoMudar();
        },
        temValor: () => temCodigo(nome),
    };
}

const limparAtividade = () => {
    $("#atividade_id").val("");
    $("#atividade").text("");
};

function aplicarRegras() {
    const mostrar = !!regras.projeto_ativo || temCodigo("projeto");
    $("#campo_projeto, #campo_atividade").toggleClass("d-none", !mostrar);
    $("#projeto_obrigatorio").toggleClass("d-none", !(mostrar && orcamento() && regras.projeto_obrigatorio));
    $("#atividade_obrigatoria").toggleClass("d-none", !(mostrar && orcamento() && regras.atividade_obrigatoria));
}

async function carregarRegrasProjeto(filial = $("#filial_id").val()) {
    const r = await api_requisicao("GET", `/pedidos_venda/parametros?filial=${encodeURIComponent(filial || "")}`);
    if (!r.ok || !r.dados) return;
    regras = r.dados;
    aplicarRegras();
}

/** Valores para o corpo da gravação (0 = sem projeto/atividade). */
function camposProjeto() {
    if (!$("#campo_projeto").length) return {};
    return { projeto_id: $("#projeto_id").val() || 0, atividade_id: $("#atividade_id").val() || 0 };
}

$(function () {
    if (!$("#campo_projeto").length) return;
    $("#projeto_btn, #projeto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Selecionar projeto" }),
        ...campoTexto("projeto", (r) => r.id_projeto, textoProjeto, limparAtividade),
    }));
    $("#atividade_btn, #atividade").on("click", () => {
        if (!temCodigo("projeto")) {
            Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida entre as do projeto: informe o projeto primeiro." });
            return;
        }
        abrirBusca({
            ...configBuscaAtividade($("#projeto_id").val()),
            ...campoTexto("atividade", (r) => r.id_atividade, textoAtividade),
        });
    });
    // A obrigatoriedade é da empresa: relê ao trocar a empresa do registro (chamado por sales_modules/empresa.js)
    window.aoTrocarEmpresaVenda = (filial) => carregarRegrasProjeto(filial);
    carregarRegrasProjeto();
});

export { carregarRegrasProjeto, camposProjeto };
