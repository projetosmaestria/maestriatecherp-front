import { iniciarRelatorio, tabelaDe, quadros } from "../relatorio.js";
import { preencherSelect } from "../listagem.js";
import { contar, opcoesDe } from "../comum.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { comSelect2 } from "../../helpers/mala_direta/comum.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Editora > Relatórios > Relatórios de contrato (SAX desktop: u_relatorioContratos.pas). As colunas são as mesmas do PDF
 * (app/Controllers/Editora/Contract_reports.php).
 */

const COLUNAS = {
    ANALITICO: [["Contrato", "codigo", "inteiro"], ["Cliente", "cliente_nome"], ["Periódicos", "periodicos"], ["Situação", "situacao_nome"], ["Status", "status_nome"], ["Vendedor", "vendedor_nome"],
        ["Cadastro", "data_cadastro", "data"], ["Fim no cadastro", "fim_vigencia", "data"], ["Valor", "valor", "valor"], ["Vencido", "vencido", "valor"]],
    PRIMEIRO_ENVIO: [["Contrato", "codigo", "inteiro"], ["Cliente", "cliente_nome"], ["Periódico", "periodico_nome"], ["Edição inicial", "edicao_nome"], ["Situação", "situacao_nome"],
        ["Forma de pagamento", "forma_pagamento"], ["Transportadora", "transportadora"], ["Valor", "valor", "valor"]],
    SINTETICO_DATA: [["Periódico", "periodico_nome"], ["Cadastro", "data_cadastro", "data"], ["Contratos", "contratos", "inteiro"], ["Valor", "valor", "valor"]],
    SINTETICO_CLIENTE: [["Contrato", "codigo", "inteiro"], ["Cliente", "cliente_nome"], ["Periódico", "periodico_nome"], ["Situação", "situacao_nome"], ["Status", "status_nome"], ["Cadastro", "data_cadastro", "data"], ["Valor", "valor", "valor"]],
};
const LISTAS = {
    assinaturas: ["Assinaturas", [["Periódico", "periodico"], ["Edições", "edicoes", "inteiro"], ["Edição inicial", "edicao_inicial"]]],
    edicoes: ["Edições", [["Cód.", "produto", "inteiro"], ["Edição", "nome"], ["Envio", "envio_texto"], ["Quantidade", "quantidade", "quantidade"], ["Total", "total", "valor"]]],
    produtos: ["Produtos", [["Cód.", "produto", "inteiro"], ["Produto", "nome"], ["Quantidade", "quantidade", "quantidade"], ["Unitário", "unitario", "valor"], ["Total", "total", "valor"]]],
    servicos: ["Serviços", [["Cód.", "servico", "inteiro"], ["Serviço", "nome"], ["Quantidade", "quantidade", "quantidade"], ["Unitário", "unitario", "valor"], ["Total", "total", "valor"]]],
    parcelas: ["Parcelas", [["Parcela", "parcela", "inteiro"], ["Vencimento", "vencimento", "data"], ["Valor", "total", "valor"]]],
    vencidos: ["Parcelas vencidas", [["Documento", "documento"], ["Parcela", "parcela", "inteiro"], ["Vencimento", "vencimento", "data"], ["Dias", "dias", "inteiro"], ["Em aberto", "total", "valor"]]],
};
const PERIODOS = { cadastro: "cadastro", aprovacao: "aprovação", cancelamento: "cancelamento", vigencia: "vigência", assinatura: "vigência do periódico" };
const PESSOAS = ["cliente", "responsavel", "vendedor", "captador", "operador"];
const ENVIO = { ENVIADA: "Enviada", PENDENTE: "A enviar" };

const dataCurta = (v) => v.split("-").reverse().join("/");
const camposDoPeriodo = ([nome, rotulo]) => [
    { nome: `${nome}_inicio`, mais: nome !== "cadastro", descrever: (t, v) => `${rotulo} de ${dataCurta(v)}` },
    { nome: `${nome}_fim`, mais: nome !== "cadastro", descrever: (t, v) => `${rotulo} até ${dataCurta(v)}` },
];

function preparar(opcoes) {
    $("#filtro_modelo").append(opcoesDe(opcoes.modelos, "valor", "texto"));
    $("#filtro_agrupar").append(opcoesDe(opcoes.agrupamentos, "valor", "texto"));
    $("#filtro_exibir").append(opcoesDe(opcoes.exibir, "valor", "texto"));
    $("#filtro_situacoes").append(opcoesDe(opcoes.situacoes, "valor", "texto"));
    $("#filtro_status").append(opcoesDe(opcoes.status));
    ["periodico", "empresa"].forEach((nome) => preencherSelect(`#filtro_${nome}`, opcoes[`${nome}s`].map((x) => ({ valor: x.codigo, texto: x.nome }))));
    comSelect2("#filtro_exibir", "Só os dados do contrato");
    comSelect2("#filtro_situacoes", "Todas");
    comSelect2("#filtro_status", "Todos");
    campoDeBusca({ nome: "cliente", buscar: buscarCliente, texto: textoCliente, titulo: "Filtrar pelo cliente" });
    campoDeBusca({ nome: "responsavel", buscar: buscarCliente, texto: textoCliente, titulo: "Filtrar pelo responsável financeiro" });
    ["vendedor", "captador", "operador"].forEach((nome) => campoDeBusca({ nome, buscar: buscarColaborador, texto: textoColaborador, titulo: `Filtrar pelo ${nome}` }));
}

const analitico = () => $("#filtro_modelo").val() === "ANALITICO";
const campos = (opcoes) => [
    { nome: "modelo", padrao: opcoes.modelos[0].valor, descrever: (t) => t, aplicar: () => $("#grupo_exibir").toggleClass("d-none", !analitico()) },
    { nome: "agrupar", padrao: "nenhum", descrever: (t, v) => (v === "nenhum" ? "" : `por ${t.toLowerCase()}`) },
    { nome: "ordenar", padrao: "codigo" },
    { nome: "periodico", descrever: (t) => t },
    { nome: "empresa", padrao: opcoes.filial_inicial ? String(opcoes.filial_inicial) : "", descrever: (t) => t },
    { nome: "exibir", mais: true, ativo: analitico },
    { nome: "situacoes", mais: true, descrever: (t) => t },
    { nome: "status", mais: true, descrever: (t) => t },
    { nome: "inadimplentes", padrao: "N", mais: true, descrever: (t, v) => (v === "S" ? "com parcela vencida" : "") },
    ...Object.entries(PERIODOS).flatMap(camposDoPeriodo),
    ...PESSOAS.map((nome) => ({ nome, mais: true, descrever: (t) => t })),
];

/** Listas marcadas em "Mostrar em cada contrato", numa linha recolhida abaixo dele. */
function listasDoContrato(contrato, colunas) {
    const blocos = Object.entries(LISTAS).filter(([chave]) => (contrato[chave] || []).length).map(([chave, [nome, definicao]]) => {
        const itens = chave === "edicoes" ? contrato.edicoes.map((e) => ({ ...e, envio_texto: ENVIO[e.envio] || e.envio })) : contrato[chave];
        return `<div class="font-weight-bold small mt-2">${nome}</div>${tabelaDe(definicao, itens)}`;
    });
    if (contrato.observacoes) blocos.unshift(`<div style="white-space:pre-line">${escapar(contrato.observacoes)}</div>`);
    return blocos.length ? `<tr><td colspan="${colunas}"><details><summary>Detalhes do contrato ${escapar(contrato.codigo)}</summary>${blocos.join("")}</details></td></tr>` : "";
}

function desenhar(d) {
    const grupos = new Map();
    d.data.forEach((r) => grupos.set(r.grupo, [...(grupos.get(r.grupo) || []), r]));
    const totais = quadros([["Contratos", d.totais.contratos.toLocaleString("pt-BR")], ["Valor", moeda(d.totais.valor)], ["Vencido em aberto", moeda(d.totais.vencido)]]);
    const blocos = [...grupos].map(([nome, registros]) => `${nome ? `<h6 class="mt-3">${escapar(nome)}</h6>` : ""}${tabelaDe(COLUNAS[d.modelo], registros, { complemento: d.modelo === "ANALITICO" ? listasDoContrato : null })}`);
    return d.data.length ? totais + blocos.join("") : '<p class="text-muted mb-0">Nenhum contrato com os filtros escolhidos.</p>';
}

iniciarRelatorio({
    rota: "/editora/relatorio_contratos", pagina: "contract_reports", titulo: "Relatórios de contrato", preparar, campos, desenhar,
    resumo: (d) => contar(d.totais.contratos, "contrato", "contratos"),
    total: (d) => d.data.length,
});
