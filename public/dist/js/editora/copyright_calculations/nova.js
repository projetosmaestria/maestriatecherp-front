import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { moeda } from "../../helpers/acoes_registro.js";
import { contar, mesAnterior, percentual } from "../comum.js";
import { quadros, tabelaDe } from "../relatorio.js";

/* Janela "Nova apuração": calcula sem gravar, mostra por autor e item, e grava. */

const ROTA = "/editora/apuracao_direitos";
const AUTORES = [["Autor", "nome"], ["Itens", "itens", "inteiro"], ["Base", "base", "valor"], ["Direitos", "valor", "valor"]];
const ITENS = [["Nota", "numero_nf", "inteiro"], ["Emissão", "emissao", "data"], ["Produto", "produto_nome"], ["Autor", "autor_nome"], ["Documento", "documento"], ["Parcela", "parcela", "inteiro"], ["Base", "base", "valor"], ["%", "percentual_texto"], ["Direitos", "valor", "valor"]];

const ler = () => ({ empresa: $("#ap_empresa").val(), inicio: $("#ap_inicio").val(), fim: $("#ap_fim").val(), produto: $("#filtro_ap_produto").val() });

function falta({ empresa, inicio, fim }) {
    if (!empresa) return "Escolha a empresa.";
    if (!inicio || !fim) return "Informe o período de emissão das notas.";
    return inicio > fim ? "A data inicial deve ser até a data final." : "";
}

function desenhar(p) {
    if (!p.itens) return '<div class="alert alert-info mb-0">Nenhum item a apurar no período. Entram as notas de saída com títulos, de produtos que têm autor e percentual, e que ainda não foram apuradas.</div>';
    const linhas = p.linhas.map((l) => ({ ...l, percentual_texto: percentual(l.percentual) }));
    return `${quadros([["Notas", p.notas.toLocaleString("pt-BR")], ["Itens", p.itens.toLocaleString("pt-BR")], ["Base de cálculo", moeda(p.base)], ["Direitos", moeda(p.valor)]])}
        <h6>Por autor</h6>${tabelaDe(AUTORES, p.autores)}
        <details class="mt-2"><summary>Itens${p.itens > linhas.length ? ` (os ${linhas.length} primeiros)` : ""}</summary>${tabelaDe(ITENS, linhas)}</details>`;
}

export function iniciarNovaApuracao({ empresas, aoGravar }) {
    const $janela = $("#modal_apuracao");
    let pedido = 0;

    // Mudou o filtro: o que está na tela não é mais o que seria gravado
    const descartar = () => {
        pedido++;
        $("#ap_resultado").empty();
        $("#ap_gravar").prop("disabled", true);
    };

    async function calcular() {
        const filtros = ler();
        const motivo = falta(filtros);
        if (motivo) return toastr["warning"](motivo);
        descartar();
        const meu = pedido;
        $("#ap_resultado").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div>');
        const r = await api_requisicao("GET", `${ROTA}/previa?${new URLSearchParams(filtros)}`);
        if (meu !== pedido) return;
        if (!r.ok) { descartar(); return avisarErroApi(r, "Não foi possível calcular"); }
        $("#ap_resultado").html(desenhar(r.dados));
        $("#ap_gravar").prop("disabled", !r.dados.itens);
        if (r.dados.itens) toastr["info"](`${contar(r.dados.itens, "item calculado", "itens calculados")}. Confira e grave.`);
    }

    async function gravar() {
        $("#ap_gravar").prop("disabled", true);
        const r = await api_requisicao("POST", ROTA, { ...ler(), descricao: $("#ap_descricao").val().trim() });
        if (!r.ok) {
            $("#ap_gravar").prop("disabled", false);
            return avisarErroApi(r, "Não foi possível gravar a apuração");
        }
        toastr["success"](r.mensagem || "Apuração gravada.", "Sucesso");
        $janela.modal("hide");
        aoGravar(r.dados && r.dados.codigo);
    }

    $("#ap_empresa").append(empresas.map((o) => new Option(o.text, o.value)));
    campoDeBusca({ nome: "ap_produto", buscar: buscarProduto, texto: textoProduto, titulo: "Apurar só um produto" });
    $(".ap-filtro, #filtro_ap_produto").on("change", descartar);
    $("#ap_calcular").on("click", calcular);
    $("#ap_gravar").on("click", gravar);
    $("#btnNova").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const { inicio, fim } = mesAnterior();
        $("#ap_inicio").val(inicio);
        $("#ap_fim").val(fim);
        $("#ap_descricao").val("");
        $("#btnLimpar_ap_produto").trigger("click");
        descartar();
        $janela.modal("show");
    });
}
