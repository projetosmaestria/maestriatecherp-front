import { iniciarEventos, dataHora, preencherSelect } from "../events/listagem.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { carregarEvento, desenharEvento, enderecoDoProduto, decimal } from "./detalhe.js";

/*
 * Parâmetros > Eventos de custos e preços (desktop: _Shared/LogProd.pas): só consulta. O clique na linha abre a prévia
 * com o evento anterior e os detalhes do custo médio; duplo clique ou Enter abre o produto.
 */

let casas = 2; // casas decimais do valor unitário (GET /eventos_custos/filtros)
const produtos = new Map(); // evento -> produto, para abrir o cadastro

const numero = (v, casasDoValor) => `<span class="grid-numero">${decimal(v, casasDoValor)}</span>`;
const promocao = (r) => (Number(r.promocao) > 0 ? `<div class="grid-subtitulo">Promoção ${decimal(r.promocao, casas)}</div>` : "");

const DESENHOS = {
    produto: (r) => {
        produtos.set(String(r.codigo), r.produto);
        return `<div class="grid-titulo">${escapar(r.produto_nome || "Produto não encontrado")}</div><div class="grid-subtitulo">Cód. ${escapar(r.produto)}</div>`;
    },
    data_hora: (r) => escapar(dataHora(r.data)),
    origem: (r) => `<div>${escapar(r.origem_nome)}</div>${r.documento ? `<div class="grid-subtitulo">${escapar(r.documento)}</div>` : ""}`,
    tabela: (r) => escapar(`${r.tabela} - ${r.tabela_nome}`),
    valor: (r, c) => numero(r[c.dado], casas) + (c.coluna === "preco" ? promocao(r) : ""),
    percentual: (r, c) => numero(r[c.dado], 3),
};

$(() => iniciarEventos({
    tela: "eventos_custos",
    pagina: "cost_events",
    filtros: ["origem", "tabela", "usuario"],
    preencher: (opcoes, resposta) => {
        casas = Number(resposta.casas) || 2;
        preencherSelect("#filtro_origem", opcoes.origens);
        preencherSelect("#filtro_tabela", opcoes.tabelas);
        preencherSelect("#filtro_usuario", opcoes.usuarios);
    },
    desenhos: DESENHOS,
    direita: ["valor", "percentual"],
    prioridades: { produto: 1, preco: 2, data: 3, custo_medio: 4 },
    previa: {
        painel: criarPainelDetalhe({ chave: "eventos_custos", carregar: carregarEvento, desenhar: (evento) => desenharEvento(evento, casas) }),
        abrir: (codigo) => { if (produtos.has(String(codigo))) location.href = enderecoDoProduto(produtos.get(String(codigo))); },
    },
}));
