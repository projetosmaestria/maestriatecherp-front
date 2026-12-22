import { criarFiltros, campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { base } from "../../helpers/acoes_registro.js";

/* Janela do relatório de itens apurados: os filtros viram os parâmetros do arquivo (campos #filtro_rel_<filtro>). */

const PREFIXO = "rel_";
const dataCurta = (v) => v.split("-").reverse().join("/");
const CAMPOS = [
    { nome: "rel_apuracao_inicio", descrever: (t, v) => `apurados de ${dataCurta(v)}` },
    { nome: "rel_apuracao_fim", descrever: (t, v) => `apurados até ${dataCurta(v)}` },
    { nome: "rel_emissao_inicio", descrever: (t, v) => `notas de ${dataCurta(v)}` },
    { nome: "rel_emissao_fim", descrever: (t, v) => `notas até ${dataCurta(v)}` },
    { nome: "rel_autor", descrever: (t) => `autor ${t}` },
    { nome: "rel_produto", descrever: (t) => `produto ${t}` },
    { nome: "rel_cliente", descrever: (t) => `cliente ${t}` },
    { nome: "rel_apuracao", descrever: (t, v) => `apuração ${v}` },
    { nome: "rel_agrupar", padrao: "nenhum", descrever: (t, v) => (v === "nenhum" ? "" : `por ${t.toLowerCase()}`) },
];

export function iniciarRelatorioItens() {
    const filtros = criarFiltros({ chave: "editora_itens_apurados", campos: CAMPOS });
    campoDeBusca({ nome: "rel_autor", buscar: buscarFornecedor, texto: textoFornecedor, titulo: "Filtrar pelo autor" });
    campoDeBusca({ nome: "rel_produto", buscar: buscarProduto, texto: textoProduto, titulo: "Filtrar pelo produto" });
    campoDeBusca({ nome: "rel_cliente", buscar: buscarCliente, texto: textoCliente, titulo: "Filtrar pelo cliente" });

    $("#btnRelatorio").on("click", function () { if (!$(this).is("[data-sem-permissao]")) $("#modal_itens_apurados").modal("show"); });
    $("[data-relatorio]").on("click", function () {
        const formato = this.dataset.relatorio;
        const valores = Object.fromEntries(Object.entries(filtros.ler()).map(([nome, valor]) => [nome.slice(PREFIXO.length), valor]));
        const consulta = new URLSearchParams({ ...valores, filtros_texto: filtros.descrever().join(" · ") });
        abrirExportacao({ url: `${base()}/editora/copyright_calculations/relatorio/${formato}?${consulta}`, formato, titulo: "Itens apurados" });
    });
}
