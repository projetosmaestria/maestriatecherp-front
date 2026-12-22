import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarMalaDireta } from "../../helpers/mala_direta/pagina.js";
import { prepararOrigem, camposDaOrigem, validarOrigem, registrosDaOrigem, celulaDocumento, camposAvulsos, lerAvulsos } from "../../helpers/mala_direta/origem.js";
import { escapar, dinheiro, dataBr, COR_CONFIRMAR } from "../../helpers/mala_direta/comum.js";
import { buscarGrade, textoGrade } from "../../helpers/buscas/grade.js";

/*
 * Parâmetros > Mala direta de grades (TForm_EtiqGrades do desktop, Utilitários > Etiquetas > 018 - Grades): grades do
 * cadastro ou de um orçamento, pedido ou nota de saída, com o preço da tabela padrão do
 * colaborador e das duas de consulta; grade acrescentada uma a uma; impressão pelo motor de etiquetas (origem GRADE).
 * API: GET /mala_direta/grades(/opcoes|/linha) e POST /etiquetas/gerar, com a 018.01.
 */

function celulaVigente(g) {
    const promocao = Number(g.promocao) > 0 && Number(g.preco_vigente) === Number(g.promocao);
    const validade = g.validade_promocao ? ` até ${dataBr(g.validade_promocao)}` : "";
    return `<b>${dinheiro(g.preco_vigente)}</b>${promocao ? ` <span class="badge badge-warning" title="Promoção${validade}">promo</span>` : ""}`;
}

const COLUNAS = [
    { campo: "codigo", titulo: "Código", tipo: "codigo" },
    { campo: "descricao", titulo: "Descrição" },
    { campo: "referencia", titulo: "Referência" },
    { campo: "marca", titulo: "Marca" },
    { editar: "copias" },
    { editar: "quantidade" },
    { editar: "dados" },
    { campo: "preco", titulo: "Preço", tipo: "valor", dica: "Preço da sua tabela padrão" },
    { campo: "promocao", titulo: "Promoção", tipo: "valor" },
    { campo: "preco_vigente", titulo: "Vigente", tipo: "valor", dica: "A promoção dentro da validade; senão, o preço", montar: celulaVigente },
    { campo: "preco_consulta1", titulo: "Consulta 1", tipo: "valor", dica: "Preço da tabela marcada como Consulta 1" },
    { campo: "preco_consulta2", titulo: "Consulta 2", tipo: "valor", dica: "Preço da tabela marcada como Consulta 2" },
    { campo: "grupo", titulo: "Grupo" },
    { campo: "local", titulo: "Local" },
    { campo: "documento", titulo: "Documento", montar: celulaDocumento },
];

function descreverTabelas({ padrao, consulta1, consulta2 } = {}) {
    const nome = (rotulo, t) => (t && t.codigo ? `${rotulo}: ${t.codigo} - ${t.nome || ""}` : "");
    return [nome("Preço", padrao), nome("consulta 1", consulta1), nome("consulta 2", consulta2)].filter(Boolean).join(" · ") || "Não há tabela de preços padrão: os preços saem em branco.";
}

/** "Acrescentar grade": escolhe a grade, a quantidade, as cópias e os dados adicionais. */
function acrescentarGrade(tela) {
    buscarGrade({
        titulo: "Acrescentar grade à lista",
        aoSelecionar: async (g) => {
            const escolha = await Swal.fire({
                title: escapar(textoGrade(g)),
                html: `<div class="form-row text-left">${camposAvulsos(tela.opcoes)}</div>`,
                focusConfirm: false, showCancelButton: true, confirmButtonText: "Acrescentar", cancelButtonText: "Cancelar", confirmButtonColor: COR_CONFIRMAR,
                preConfirm: () => lerAvulsos(tela.opcoes) || false,
            });
            if (!escolha.isConfirmed) return;
            const r = await api_requisicao("GET", `/mala_direta/grades/linha?${new URLSearchParams({ grade: g.codigo, ...escolha.value })}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível acrescentar a grade");
            tela.acrescentar(r.dados);
            toastr["success"](`${escapar(textoGrade(g))} acrescentada à lista.`);
        },
    });
}

$(async () => {
    const tela = await iniciarMalaDireta({
        rota: "grades",
        pagina: "mailing_grids",
        titulo: "Mala direta de grades",
        nomes: { um: "grade", varios: "grades", artigo: "a", modelo: "grades (mala direta)" },
        preparar: (opcoes) => {
            prepararOrigem(opcoes);
            $("#ajuda_tabelas").text(descreverTabelas(opcoes.tabelas));
        },
        campos: camposDaOrigem,
        validar: validarOrigem,
        colunas: COLUNAS,
        rotulo: (g) => `${g.codigo} - ${g.descricao}`,
        inativo: (g) => (g.ativo === "N" ? "Grade inativa" : ""),
        vazio: "Nenhuma grade na lista. Use os filtros e clique em Pesquisar, ou acrescente uma grade.",
        semResultado: "Nenhuma grade encontrada com esses filtros.",
        etiquetas: {
            origem: "GRADE",
            titulo: "Etiquetas de grades",
            ajuda: "Cópias, quantidade e dados adicionais saem de cada linha; os preços são lidos de novo na hora de gerar.",
            registros: registrosDaOrigem,
        },
    });
    if (tela) $("#btnAcrescentar").on("click", () => acrescentarGrade(tela));
});
