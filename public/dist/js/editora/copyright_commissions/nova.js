import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { configBuscaProjeto, configBuscaAtividade, textoProjeto, textoAtividade } from "../../helpers/buscas/financeiro.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";
import { buscaDe, contar, mesAnterior, percentual } from "../comum.js";
import { quadros, tabelaDe } from "../relatorio.js";

/* Janela "Nova comissão": calcula as comissões dos itens apurados, mostra o que será gravado e grava o lote. */

const ROTA = "/editora/comissao_direitos";
const FILTROS = ["empresa", "inicio", "fim", "recebidos", "autor", "produto", "projeto", "atividade"];
const COLUNAS = [["Autor", "autor"], ["Produto", "produto"], ["%", "percentual_texto"], ["Vendas", "vendas", "valor"], ["Despesas", "despesas", "valor"], ["Comissão", "comissao", "valor"],
    ["IRRF", "irrf", "valor"], ["PIS", "pis", "valor"], ["COFINS", "cofins", "valor"], ["CSLL", "csll", "valor"], ["A pagar", "pagar", "valor"]];

const $filtro = (nome) => $(`#filtro_co_${nome}`);
const ler = () => Object.fromEntries(FILTROS.map((nome) => [nome, String($filtro(nome).val() || "").trim()]));

function falta({ empresa, inicio, fim }) {
    if (!empresa) return "Escolha a empresa.";
    if (!fim) return "Informe até que vencimento calcular.";
    return inicio && inicio > fim ? "A data inicial deve ser até a data final." : "";
}

function desenhar({ comissoes, totais, aviso, repetidos }) {
    const avisos = [
        aviso ? `<div class="alert alert-warning py-2">${escapar(aviso)}</div>` : "",
        repetidos.length ? `<div class="alert alert-warning py-2">${contar(repetidos.length, "item repetido ficou", "itens repetidos ficaram")} fora do cálculo. Veja em Apuração, botão Itens repetidos.</div>` : "",
    ].join("");
    if (!comissoes.length) return `${avisos}<div class="alert alert-info mb-0">Nenhum item apurado sem comissão com esses filtros.</div>`;
    const linhas = comissoes.map((c) => ({ ...c, percentual_texto: percentual(c.percentual), produto: [c.produto, c.projeto, c.atividade].filter(Boolean).join(" · ") }));
    return `${avisos}${quadros([["Vendas", moeda(totais.vendas)], ["Comissões", moeda(totais.comissao)], ["Retenções", moeda(totais.irrf + totais.pis + totais.cofins + totais.csll)], ["A pagar", moeda(totais.pagar)]])}${tabelaDe(COLUNAS, linhas)}`;
}

export function iniciarNovaComissao({ empresas, pagamento, aoGravar }) {
    const $janela = $("#modal_comissao");
    let total = null; // total a pagar do cálculo na tela: a API recusa se mudou até gravar
    let pedido = 0;

    const descartar = () => {
        pedido++;
        total = null;
        $("#co_resultado").empty();
        $("#co_pagamento").addClass("d-none");
        $("#co_gravar").prop("disabled", true);
    };

    async function calcular() {
        const filtros = ler();
        const motivo = falta(filtros);
        if (motivo) return toastr["warning"](motivo);
        descartar();
        const meu = pedido;
        $("#co_resultado").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div>');
        const r = await api_requisicao("GET", `${ROTA}/previa?${new URLSearchParams(filtros)}`);
        if (meu !== pedido) return;
        if (!r.ok) { descartar(); return avisarErroApi(r, "Não foi possível calcular"); }
        const ha = r.dados.comissoes.length > 0;
        total = ha ? r.dados.totais.pagar : null;
        $("#co_resultado").html(desenhar(r.dados));
        $("#co_pagamento").toggleClass("d-none", !ha);
        $("#co_gravar").prop("disabled", !ha);
    }

    async function gravar() {
        const motivo = pagamento.falta();
        if (motivo) return toastr["warning"](motivo);
        $("#co_gravar").prop("disabled", true);
        const r = await api_requisicao("POST", ROTA, { ...ler(), ...pagamento.ler(), total });
        if (!r.ok) {
            if (r.status === 409) descartar(); // os itens mudaram: calcular de novo
            else $("#co_gravar").prop("disabled", false);
            return avisarErroApi(r, "Não foi possível gravar o lote");
        }
        toastr["success"](r.mensagem || "Lote gravado.", "Sucesso");
        $janela.modal("hide");
        aoGravar(r.dados || {});
    }

    function buscarAtividade(opcoes) {
        const projeto = $filtro("projeto").val();
        if (!projeto) return toastr["info"]("Escolha primeiro o projeto.");
        return buscaDe(configBuscaAtividade(projeto), "id_atividade")(opcoes);
    }

    $filtro("empresa").append(empresas.map((o) => new Option(o.text, o.value)));
    campoDeBusca({ nome: "co_autor", buscar: buscarFornecedor, texto: textoFornecedor, titulo: "Calcular só um autor" });
    campoDeBusca({ nome: "co_produto", buscar: buscarProduto, texto: textoProduto, titulo: "Calcular só um produto" });
    campoDeBusca({ nome: "co_projeto", buscar: buscaDe(configBuscaProjeto(), "id_projeto"), texto: textoProjeto });
    campoDeBusca({ nome: "co_atividade", buscar: buscarAtividade, texto: textoAtividade });
    $filtro("projeto").on("change", () => { if ($filtro("atividade").val()) $("#btnLimpar_co_atividade").trigger("click"); });
    $(FILTROS.map((nome) => `#filtro_co_${nome}`).join(", ")).on("change", descartar);
    $("#co_calcular").on("click", calcular);
    $("#co_gravar").on("click", gravar);
    $("#btnNova").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const { inicio, fim } = mesAnterior();
        $filtro("inicio").val(inicio);
        $filtro("fim").val(fim);
        $filtro("recebidos").val("S").trigger("change.segmentos");
        ["autor", "produto", "projeto", "atividade"].forEach((nome) => $(`#btnLimpar_co_${nome}`).trigger("click"));
        pagamento.preencher();
        descartar();
        $janela.modal("show");
    });
}
