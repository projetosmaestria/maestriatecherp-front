import { iniciarRelatorio, tabelaDe } from "../relatorio.js";
import { preencherSelect } from "../listagem.js";
import { contar } from "../comum.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { selecaoMultipla } from "../../helpers/buscas/financeiro.js";
import { configBuscaProduto } from "../../helpers/buscas/produto.js";
import { configBuscaServico } from "../../helpers/buscas/servico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";

/* Editora > Relatórios > Exportar contratos (SAX desktop: uFrmExportarContratosAssinaturas.pas): amostra e planilha. */

const LARGAS = ["email_fiscal", "telefone_comercial", "telefone_residencial", "curso_codigo", "vendedor_cliente"]; // só na planilha
const dataCurta = (v) => v.split("-").reverse().join("/");
let colunas = [];

function preparar(opcoes) {
    colunas = Object.entries(opcoes.colunas).filter(([campo]) => !LARGAS.includes(campo)).map(([campo, c]) => [c.rotulo, campo, c.tipo === "numero" ? "inteiro" : c.tipo]);
    const lista = (itens) => itens.map((x) => ({ valor: x.codigo, texto: x.nome }));
    preencherSelect("#filtro_periodico", lista(opcoes.periodicos));
    preencherSelect("#filtro_status", lista(opcoes.status));
    preencherSelect("#filtro_curso", lista(opcoes.cursos));
    $("#grupo_curso").toggleClass("d-none", !opcoes.cursos.length); // sem o Pedagógico não há cursos
    selecaoMultipla($("#filtro_produtos"), configBuscaProduto(), { placeholder: "Todos" });
    selecaoMultipla($("#filtro_servicos"), configBuscaServico(), { placeholder: "Todos" });
    campoDeBusca({ nome: "vendedor_contrato", buscar: buscarColaborador, texto: textoColaborador, titulo: "Vendedor do contrato" });
    campoDeBusca({ nome: "vendedor_cliente", buscar: buscarColaborador, texto: textoColaborador, titulo: "Vendedor do cliente" });
}

const campos = () => [
    { nome: "cadastro_inicio", descrever: (t, v) => `cadastro de ${dataCurta(v)}` },
    { nome: "cadastro_fim", descrever: (t, v) => `cadastro até ${dataCurta(v)}` },
    { nome: "periodico", descrever: (t) => t },
    { nome: "status", descrever: (t) => t },
    { nome: "curso", mais: true, descrever: (t) => t },
    { nome: "vendedor_contrato", mais: true, descrever: (t) => `vendedor ${t}` },
    { nome: "vendedor_cliente", mais: true, descrever: (t) => `vendedor do cliente ${t}` },
    { nome: "produtos", mais: true, descrever: (t) => t },
    { nome: "servicos", mais: true, descrever: (t) => t },
];

iniciarRelatorio({
    rota: "/editora/exportar_contratos", pagina: "contract_export", titulo: "Exportar contratos", preparar, campos,
    // A tela traz uma amostra; o arquivo sai com tudo
    resumo: (d) => `${contar(d.total, "linha", "linhas")}${d.total > d.data.length ? ` · as ${d.data.length} primeiras na tela, todas no arquivo` : ""}`,
    desenhar: (d) => tabelaDe(colunas, d.data, { vazio: "Nenhum contrato no período." }),
    total: (d) => d.total,
    corte: false,
});
