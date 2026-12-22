import { iniciarMalaDireta } from "../../helpers/mala_direta/pagina.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { opcao, opcoesDe, comSelect2, comSegmentos, dataBr, hoje } from "../../helpers/mala_direta/comum.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros > Mala direta de faturamentos (TForm_EtiqFatur do desktop, Utilitários > Etiquetas > 112 - Faturamentos):
 * notas por emissão, vencimento, expedição e pelo que já foi impresso; etiqueta de envio por volume, DANFE simplificado ou
 * modelo próprio, pelo motor de etiquetas (origem FATURAMENTO).
 * API: GET /mala_direta/faturamentos(/opcoes) e POST /etiquetas/gerar, com a 112.01.
 */

const CHAVE_DANFE = "DANFE_SIMPLIFICADO_ETIQUETA";
// Notas por geração aceitas pela API (POST /etiquetas/gerar)
const MAX_NOTAS = 500;
const simNao = (nome) => (texto, valor) => (valor === "TODOS" ? "" : `${nome}: ${texto.toLowerCase()}`);
const filtroSimNao = (nome, rotulo) => ({ nome, padrao: "TODOS", mais: true, descrever: simNao(rotulo) });

const COLUNAS = [
    { campo: "numero", titulo: "Nota", tipo: "codigo" },
    { campo: "serie", titulo: "Série" },
    { campo: "emissao", titulo: "Emissão", tipo: "data" },
    { campo: "vencimento", titulo: "Vencimento", tipo: "data", dica: "Primeiro vencimento da nota" },
    { campo: "nome", titulo: "Destinatário" },
    { editar: "volumes", dica: "Etiquetas por volume (modelos de uma etiqueta por volume)" },
    { editar: "copias", dica: "Cópias de cada etiqueta da nota" },
    { campo: "cidade_uf", titulo: "Cidade" },
    { campo: "transportadora", titulo: "Transportadora" },
    { campo: "total", titulo: "Total", tipo: "valor" },
    { campo: "danfe_impressa", titulo: "DANFE impresso", tipo: "sim_nao", dica: "DANFE simplificado (etiqueta) já impresso" },
    { campo: "etiqueta_impressa", titulo: "Etiqueta impressa", tipo: "sim_nao", dica: "Etiqueta de marketplace já impressa" },
    { campo: "etiqueta_marketplace", titulo: "Marketplace", tipo: "sim_nao", dica: "Tem etiqueta de marketplace" },
    { campo: "etiqueta_correios", titulo: "Correios impressa", tipo: "sim_nao", dica: "Etiqueta dos Correios já impressa" },
    { campo: "pedido", titulo: "Pedido", tipo: "codigo" },
    { campo: "empresa", titulo: "Empresa" },
    { campo: "codigo", titulo: "Código", tipo: "codigo", dica: "Código interno da nota" },
];

/** Transações e séries da empresa escolhida (o código se repete entre empresas). */
function filtrarPorEmpresa(opcoes) {
    const filial = Number($("#filtro_filial").val()) || 0;
    const nomeEmpresa = (codigo) => (filial || opcoes.empresas.length < 2 ? "" : ` · empresa ${codigo}`);
    const preencher = (seletor, lista, valor) => {
        const atual = $(seletor).val();
        const itens = lista.filter((x) => !filial || Number(x.filial) === filial);
        $(seletor).html(opcao("", "Todas") + itens.map((x) => opcao(valor(x), `${x.nome}${nomeEmpresa(x.filial)}`)).join(""));
        $(seletor).val(itens.some((x) => String(valor(x)) === String(atual)) ? atual : "").trigger("change.select2");
    };
    preencher("#filtro_transacao", opcoes.transacoes, (t) => t.valor);
    preencher("#filtro_serie", opcoes.series, (s) => s.codigo);
}

function preparar(opcoes) {
    $("#filtro_filial").append(opcoesDe(opcoes.empresas));
    $("#filtro_cidade").append(opcoesDe(opcoes.cidades));
    $("#filtro_estado").append(opcoesDe(opcoes.estados));
    $("#filtro_localidade").html(opcoesDe(opcoes.localidades));
    $("#filtro_ordem").html(opcoesDe(opcoes.ordens));
    comSegmentos(".filtro-sim-nao", opcoes.sim_nao);
    comSelect2("#filtro_transacao, #filtro_serie, #filtro_cidade", "Todas");
    campoDeBusca({ nome: "vendedor", titulo: "Notas do vendedor", params: {}, buscar: buscarColaborador, texto: textoColaborador });
    campoDeBusca({ nome: "transportadora", titulo: "Notas da transportadora", params: {}, buscar: buscarFornecedor, texto: textoFornecedor });
}

const campos = (opcoes) => [
    { nome: "emissao_de", padrao: hoje, descrever: (_, valor) => `Emissão desde ${dataBr(valor)}` },
    { nome: "emissao_ate", padrao: hoje, descrever: (_, valor) => `Emissão até ${dataBr(valor)}` },
    { nome: "texto", descrever: (texto) => `Busca: "${texto}"` },
    { nome: "filial", aplicar: () => filtrarPorEmpresa(opcoes), descrever: (texto) => `Empresa ${texto}` },
    { nome: "vencimento_de", mais: true, descrever: (_, valor) => `Vencimento desde ${dataBr(valor)}` },
    { nome: "vencimento_ate", mais: true, descrever: (_, valor) => `Vencimento até ${dataBr(valor)}` },
    { nome: "expedicao", mais: true, descrever: (texto) => `Expedição ${texto}` },
    { nome: "transacao", mais: true, descrever: (texto) => `Transação ${texto}` },
    { nome: "serie", mais: true, descrever: (texto) => `Série ${texto}` },
    { nome: "vendedor", mais: true, descrever: (texto) => `Vendedor ${texto}` },
    { nome: "transportadora", mais: true, descrever: (texto) => `Transportadora ${texto}` },
    { nome: "localidade", padrao: "IGUAL", mais: true, descrever: (texto, valor) => (valor === "DIFERENTE" ? "Fora da cidade/estado:" : "") },
    { nome: "cidade", mais: true, descrever: (texto) => texto },
    { nome: "estado", mais: true, descrever: (texto) => texto },
    filtroSimNao("danfe_impressa", "DANFE impresso"),
    filtroSimNao("etiqueta_impressa", "Etiqueta impressa"),
    filtroSimNao("etiqueta_marketplace", "Etiqueta de marketplace"),
    filtroSimNao("etiqueta_correios", "Etiqueta dos Correios impressa"),
    { nome: "ordem", padrao: "EMISSAO", mais: true },
];

function validar(f) {
    const temRecorte = f.emissao_de || f.emissao_ate || f.vencimento_de || f.vencimento_ate || f.expedicao || f.texto;
    return temRecorte ? "" : "Informe um período de emissão ou vencimento, uma expedição ou uma busca.";
}

$(() => iniciarMalaDireta({
    rota: "faturamentos",
    pagina: "mailing_invoices",
    titulo: "Mala direta de faturamentos",
    nomes: { um: "nota", varios: "notas", artigo: "a", modelo: "faturamentos" },
    preparar,
    campos,
    validar,
    colunas: COLUNAS,
    rotulo: (n) => `nota ${n.numero}${n.serie ? ` série ${n.serie}` : ""} de ${n.nome}`,
    inativo: (n) => (n.tem_chave === "N" ? "Nota sem chave de acesso: o DANFE simplificado não pode ser impresso" : ""),
    vazio: "Nenhuma nota na lista. Informe o período e clique em Pesquisar.",
    semResultado: "Nenhuma nota atende aos filtros.",
    etiquetas: {
        origem: "FATURAMENTO",
        titulo: "Etiquetas de faturamentos",
        limite: MAX_NOTAS,
        ajuda: "Os volumes valem para os modelos de uma etiqueta por volume; as cópias, para todos os modelos.",
        registros: (marcadas) => marcadas.map(({ linha, digitado }) => ({ id: linha.id, volumes: digitado.volumes, copias: digitado.copias })),
        aposGerar: (modelo, grid) => { if (modelo.chave_sistema === CHAVE_DANFE) grid.atualizarMarcadas({ danfe_impressa: "S" }); },
    },
}));
