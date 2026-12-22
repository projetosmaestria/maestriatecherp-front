import { iniciarMalaDireta } from "../../helpers/mala_direta/pagina.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { opcoesDe, comSelect2, comSegmentos } from "../../helpers/mala_direta/comum.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";

/*
 * Parâmetros > Mala direta de veículos (TForm_EtiqVeiculos do desktop, Utilitários > Etiquetas > 318 - Veículos): veículos
 * dos clientes pelos filtros do cliente e do veículo, uma etiqueta × cópias por veículo (origem VEICULO).
 * API: GET /mala_direta/veiculos(/opcoes) e POST /etiquetas/gerar, com a 318.01.
 */

const semTodos = (nome) => (texto, valor) => (valor === "TODOS" || valor === "TODAS" ? "" : `${nome}: ${texto}`);

const COLUNAS = [
    { campo: "codigo", titulo: "Código", tipo: "codigo" },
    { campo: "placa", titulo: "Placa" },
    { campo: "modelo", titulo: "Modelo" },
    { campo: "marca", titulo: "Marca" },
    { campo: "ano", titulo: "Ano" },
    { campo: "combustivel", titulo: "Combustível" },
    { editar: "copias" },
    { campo: "cliente", titulo: "Cliente", tipo: "codigo" },
    { campo: "nome", titulo: "Nome" },
    { campo: "apelido", titulo: "Nome fantasia" },
    { campo: "documento", titulo: "CPF/CNPJ" },
    { campo: "endereco", titulo: "Endereço" },
    { campo: "bairro", titulo: "Bairro" },
    { campo: "cep", titulo: "CEP" },
    { campo: "cidade_uf", titulo: "Cidade" },
    { campo: "telefone", titulo: "Telefone" },
    { campo: "frota", titulo: "Frota" },
];

const CAMPOS = [
    { nome: "texto", descrever: (texto) => `Busca: "${texto}"` },
    { nome: "combustivel", padrao: "TODOS", descrever: semTodos("Combustível") },
    { nome: "ordem", padrao: "CIDADE" },
    { nome: "cliente", mais: true, descrever: (texto) => `Cliente ${texto}` },
    { nome: "vendedor", mais: true, descrever: (texto) => `Vendedor ${texto}` },
    { nome: "cliente_de", mais: true, descrever: (texto) => `Clientes a partir do ${texto}` },
    { nome: "cliente_ate", mais: true, descrever: (texto) => `Clientes até o ${texto}` },
    { nome: "atividade", mais: true, descrever: (texto) => `Atividade ${texto}` },
    { nome: "pessoa", padrao: "TODAS", mais: true, descrever: semTodos("Pessoa") },
    { nome: "ativo", padrao: "TODOS", mais: true, descrever: semTodos("Cliente ativo") },
    { nome: "cidade", mais: true, descrever: (texto) => texto },
    { nome: "estado", mais: true, descrever: (texto) => texto },
];

function preparar(opcoes) {
    $("#filtro_combustivel").html(opcoesDe(opcoes.combustiveis));
    $("#filtro_ordem").html(opcoesDe(opcoes.ordens));
    comSegmentos("#filtro_pessoa", opcoes.pessoas);
    comSegmentos("#filtro_ativo", opcoes.ativos);
    $("#filtro_atividade").append(opcoesDe(opcoes.atividades));
    $("#filtro_cidade").append(opcoesDe(opcoes.cidades));
    $("#filtro_estado").append(opcoesDe(opcoes.estados));
    comSelect2("#filtro_atividade, #filtro_cidade", "Todas");
    campoDeBusca({ nome: "cliente", titulo: "Veículos do cliente", params: {}, buscar: buscarCliente, texto: textoCliente });
    campoDeBusca({ nome: "vendedor", titulo: "Veículos dos clientes do vendedor", params: {}, buscar: buscarColaborador, texto: textoColaborador });
}

$(() => iniciarMalaDireta({
    rota: "veiculos",
    pagina: "mailing_vehicles",
    titulo: "Mala direta de veículos",
    nomes: { um: "veículo", varios: "veículos", artigo: "o", modelo: "veículos (mala direta)" },
    preparar,
    campos: () => CAMPOS,
    colunas: COLUNAS,
    rotulo: (v) => `${v.placa || `veículo ${v.codigo}`} de ${v.nome}`,
    inativo: (v) => (v.cliente_ativo === "N" ? "Cliente inativo" : ""),
    vazio: "Nenhum veículo na lista. Use os filtros e clique em Pesquisar.",
    semResultado: "Nenhum veículo atende aos filtros.",
    etiquetas: {
        origem: "VEICULO",
        titulo: "Etiquetas de veículos",
        ajuda: "As cópias saem de cada linha; os dados do veículo e do cliente são lidos de novo na hora de gerar.",
        registros: (marcadas) => marcadas.map(({ linha, digitado }) => ({ id: linha.id, copias: digitado.copias })),
    },
}));
