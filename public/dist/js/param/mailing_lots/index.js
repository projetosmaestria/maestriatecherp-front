import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarMalaDireta } from "../../helpers/mala_direta/pagina.js";
import { prepararOrigem, camposDaOrigem, validarOrigem, registrosDaOrigem, celulaDocumento, camposAvulsos, lerAvulsos } from "../../helpers/mala_direta/origem.js";
import { escapar, opcao, COR_CONFIRMAR } from "../../helpers/mala_direta/comum.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";

/*
 * Parâmetros > Mala direta de séries/lotes (TForm_EtiqSeriesLotes do desktop, Utilitários > Etiquetas > 349 -
 * Série/Lotes): séries/lotes do cadastro ou de um orçamento, pedido, nota de saída ou lote de montagem, com o local no
 * setor escolhido; série/lote acrescentado um a um pelo produto; impressão pelo motor de etiquetas (origem SERIE_LOTE).
 * API: GET /mala_direta/series_lotes(/opcoes|/produto/:id/opcoes|/linha) e POST /etiquetas/gerar, com a 349.01.
 */

const COLUNAS = [
    { campo: "codigo", titulo: "Produto", tipo: "codigo" },
    { campo: "descricao", titulo: "Descrição" },
    { campo: "lote", titulo: "Lote" },
    { campo: "serie", titulo: "Série" },
    { campo: "validade", titulo: "Validade", tipo: "data" },
    { campo: "fabricacao", titulo: "Fabricação", tipo: "data" },
    { editar: "copias" },
    { editar: "quantidade" },
    { editar: "dados" },
    { campo: "codigo_barras", titulo: "Código de barras" },
    { campo: "referencia", titulo: "Referência" },
    { campo: "unidade", titulo: "Un." },
    { campo: "preco_vigente", titulo: "Preço", tipo: "valor", dica: "Preço vigente na sua tabela padrão" },
    { campo: "local", titulo: "Local" },
    { campo: "fornecedor", titulo: "Fornecedor" },
    { campo: "documento", titulo: "Documento", montar: celulaDocumento },
];

const setorEscolhido = (lista) => String((lista && lista.resposta.setor) || $("#filtro_setor").val() || "");

function preparar(opcoes) {
    prepararOrigem(opcoes);
    $("#filtro_setor").html(opcao("", "Setor do meu cadastro") + opcoes.setores.map((s) => opcao(s.codigo, `${s.codigo} - ${s.nome}${s.empresa ? ` · empresa ${s.empresa}` : ""}`)).join(""));
}

const campos = (opcoes) => [
    ...camposDaOrigem(opcoes),
    { nome: "setor", padrao: opcoes.setor_padrao || "", mais: true, descrever: (texto, valor) => (String(valor) === String(opcoes.setor_padrao) ? "" : `Setor ${texto}`) },
];

/** "Acrescentar série/lote": escolhe o produto e depois uma das séries/lotes dele. */
function acrescentarLote(tela) {
    buscarProduto({
        titulo: "Série/lote de qual produto?",
        aoSelecionar: async (p) => {
            const o = await api_requisicao("GET", `/mala_direta/series_lotes/produto/${encodeURIComponent(p.codigo)}/opcoes`);
            if (!o.ok) return avisarErroApi(o, "Não foi possível abrir as séries/lotes do produto");
            if (!o.dados.lotes.length) return toastr["info"]("Este produto não tem série/lote cadastrado.");
            const escolha = await Swal.fire({
                title: escapar(textoProduto(p)),
                html: `
                    <div class="form-row text-left">
                        <div class="form-group col-12"><label for="la_lote">Série/lote</label><select id="la_lote" class="form-control">${o.dados.lotes.map((l) => opcao(l.id, l.texto)).join("")}</select></div>
                        ${camposAvulsos(tela.opcoes)}
                    </div>`,
                focusConfirm: false, showCancelButton: true, confirmButtonText: "Acrescentar", cancelButtonText: "Cancelar", confirmButtonColor: COR_CONFIRMAR,
                preConfirm: () => {
                    const valores = lerAvulsos(tela.opcoes);
                    return valores ? { ...valores, lote: $("#la_lote").val() } : false;
                },
            });
            if (!escolha.isConfirmed) return;
            const r = await api_requisicao("GET", `/mala_direta/series_lotes/linha?${new URLSearchParams({ ...escolha.value, setor: setorEscolhido(tela.listaAtual()) })}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível acrescentar a série/lote");
            tela.acrescentar(r.dados);
            toastr["success"]("Série/lote acrescentado à lista.");
        },
    });
}

$(async () => {
    const tela = await iniciarMalaDireta({
        rota: "series_lotes",
        pagina: "mailing_lots",
        titulo: "Mala direta de séries/lotes",
        nomes: { um: "série/lote", varios: "séries/lotes", artigo: "a", modelo: "séries/lotes (mala direta)" },
        preparar,
        campos,
        validar: validarOrigem,
        colunas: COLUNAS,
        rotulo: (l) => `${l.descricao}, lote ${l.lote || "sem número"}${l.serie ? `, série ${l.serie}` : ""}`,
        inativo: (l) => (l.ativo === "N" ? "Produto inativo" : ""),
        vazio: "Nenhuma série/lote na lista. Use os filtros e clique em Pesquisar, ou acrescente uma série/lote.",
        semResultado: "Nenhuma série/lote encontrada com esses filtros.",
        etiquetas: {
            origem: "SERIE_LOTE",
            titulo: "Etiquetas de séries/lotes",
            ajuda: "Cópias, quantidade e dados adicionais saem de cada linha; o local sai do setor escolhido.",
            registros: registrosDaOrigem,
            corpoExtra: (lista) => ({ setor: setorEscolhido(lista) }),
        },
    });
    if (tela) $("#btnAcrescentar").on("click", () => acrescentarLote(tela));
});
