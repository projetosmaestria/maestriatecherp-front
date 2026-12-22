import { iniciarMalaDireta } from "../../helpers/mala_direta/pagina.js";
import { opcao, escapar, dataBr } from "../../helpers/mala_direta/comum.js";
import { buscarVenda, textoVenda } from "../../helpers/buscas/venda.js";

/*
 * Parâmetros > Mala direta de pedidos (TForm_EtiqPedidos do desktop, Utilitários > Etiquetas > 322 - Pedidos): os itens de
 * um pedido, com cópias e volumes por item; etiquetas por item, por unidade, por volume ou uma do pedido, conforme o modelo
 * (origem PEDIDO). API: GET /mala_direta/pedidos(/opcoes) e POST /etiquetas/gerar, com a 322.01.
 */

const COLUNAS = [
    { campo: "seq", titulo: "Item", tipo: "codigo" },
    { campo: "codigo", titulo: "Produto", tipo: "codigo" },
    { campo: "descricao", titulo: "Descrição" },
    { campo: "quantidade", titulo: "Quantidade", tipo: "numero" },
    { campo: "unidade", titulo: "Un." },
    { editar: "copias", dica: "Cópias de cada etiqueta do item" },
    { editar: "volumes", dica: "Volumes do item (numerados na etiqueta: 1/3, 2/3…)" },
    { campo: "caracteristicas", titulo: "Características" },
    { campo: "codigo_barras", titulo: "Código de barras" },
    { campo: "referencia", titulo: "Referência" },
    { campo: "outro_codigo", titulo: "Outro código" },
    { campo: "quantidade_separada", titulo: "Separada", tipo: "numero", dica: "Quantidade já separada" },
    { campo: "preco", titulo: "Unitário", tipo: "valor" },
    { campo: "total", titulo: "Total", tipo: "valor" },
    { campo: "grupo", titulo: "Grupo" },
    { campo: "marca", titulo: "Marca" },
    { campo: "local", titulo: "Local" },
    { campo: "complemento", titulo: "Complemento" },
    { campo: "ordem_compra", titulo: "Ordem de compra" },
];

const campos = (opcoes) => [
    { nome: "pedido", descrever: (texto) => (/^\d+$/.test(texto) ? `Pedido ${texto}` : texto) },
    { nome: "setor", padrao: opcoes.setor_padrao || "", descrever: (texto, valor) => (String(valor) === String(opcoes.setor_padrao) ? "" : `Setor ${texto}`) },
];

function definirPedido(codigo, texto) {
    $("#filtro_pedido_texto").val(texto);
    $("#filtro_pedido").val(codigo).trigger("change");
}

function preparar(opcoes) {
    $("#filtro_setor").html(opcao("", "Setor do meu cadastro") + opcoes.setores.map((s) => opcao(s.codigo, `${s.codigo} - ${s.nome}${s.empresa ? ` · empresa ${s.empresa}` : ""}`)).join(""));
    $("#filtro_pedido_texto").on("input", function () {
        this.value = this.value.replace(/\D/g, "").slice(0, 10);
        $("#filtro_pedido").val(this.value).trigger("change");
    });
    $("#btnBuscarPedido").on("click", () => buscarVenda({
        tela: "pedidos",
        titulo: "Etiquetas de qual pedido?",
        aoSelecionar: (r) => {
            definirPedido(r.codigo, textoVenda(r, "pedidos"));
            $("#btnPesquisar").trigger("click");
        },
        aoLimpar: () => definirPedido("", ""),
        temValor: () => !!$("#filtro_pedido").val(),
    }));
}

/** Dados do pedido acima da lista (o cabeçalho da tela do desktop). */
function mostrarPedido({ pedido: p }) {
    const dados = [
        ["Cliente", [p.cliente, p.nome].filter(Boolean).join(" - ")], ["Cidade", p.cidade_uf], ["Data", dataBr(p.data)], ["Vendedor", p.vendedor],
        ["Transportadora", p.transportadora], ["Volumes do pedido", p.volumes || ""], ["Empresa", p.empresa],
    ];
    $("#dados_pedido").html(dados.filter(([, valor]) => valor)
        .map(([rotulo, valor]) => `<div class="col-6 col-md-4 col-xl-3 mb-2"><div class="small text-muted">${rotulo}</div><div>${escapar(valor)}</div></div>`).join(""));
    $("#titulo_pedido").text(`Pedido ${p.codigo}`);
    $("#cartao_pedido").removeClass("d-none");
}

/** Um registro com o pedido e os itens marcados; nos modelos por volume, vale a soma dos volumes deles. */
function registros(marcadas, lista) {
    if (!marcadas.length) return [];
    return [{
        id: lista.resposta.pedido.id,
        copias: 1,
        volumes: marcadas.reduce((soma, { digitado }) => soma + digitado.volumes, 0),
        itens: marcadas.map(({ linha, digitado }) => ({ seq: linha.seq, copias: digitado.copias, volumes: digitado.volumes })),
    }];
}

$(() => iniciarMalaDireta({
    rota: "pedidos",
    pagina: "mailing_orders",
    titulo: "Mala direta de pedidos",
    nomes: { um: "item", varios: "itens", artigo: "o", modelo: "pedidos" },
    preparar,
    campos,
    validar: (f) => (f.pedido ? "" : "Informe o número do pedido."),
    aoListar: mostrarPedido,
    colunas: COLUNAS,
    rotulo: (i) => `item ${i.seq}, ${i.descricao}`,
    vazio: "Nenhum item na lista. Informe o pedido e clique em Pesquisar.",
    semResultado: "O pedido não tem itens para etiquetar.",
    etiquetas: {
        origem: "PEDIDO",
        titulo: "Etiquetas do pedido",
        nomes: { um: "pedido", varios: "pedidos", modelo: "pedidos" },
        ajuda: "Por item: cópias × volumes de cada item marcado. Por volume: a soma dos volumes marcados. Por documento: uma etiqueta do pedido.",
        registros,
        corpoExtra: (lista) => ({ setor: String(lista.resposta.setor || "") }),
    },
}));
