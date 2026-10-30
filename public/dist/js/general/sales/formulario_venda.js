import { abrirBusca } from "../../helpers/modal_busca.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Complementos do formulário único de Vendas (sales/budget, gravado por pages/sales_new.js em /pedidos_venda):
 *   - seção "Ordem de serviço" (tipo de OS, técnicos e produto do cliente pelo modal de busca padrão);
 *   - pedido aprovado: só os dados gerais ficam editáveis e são gravados aqui (itens e pagamento só estornando);
 *   - aviso de alterações não salvas ao sair.
 */

const ehOs = () => $("#tipo_venda").val() === "3";
const soDadosGerais = () => $("#modo_edicao").val() === "dados_gerais";

// Campos editáveis em pedido aprovado (mesma lista da API: DADOS_GERAIS em pedido_venda_gravacao.js)
const DADOS_GERAIS = [
    "contato", "previsao_entrega", "observacoes", "observacoes2", "complemento", "frete", "transportadora_id", "quantidade", "quantidade_fiscal",
    "especie", "marca", "numero", "placa_veiculo", "estado_veiculo", "rntc_veiculo", "placa_reboque_1", "estado_reboque_1", "rntc_reboque_1",
    "placa_reboque_2", "estado_reboque_2", "rntc_reboque_2",
];

/** Campos da OS enviados junto com o formulário (chamado pelo Salvar de sales_new.js). */
window.camposOrdemServico = () => (ehOs() ? {
    ext_int_os: $("input[name=os_ext_int]:checked").val() || "I",
    tipo_os: $("#os_tipo_id").val() || 0,
    tecnico_orcamento_os_id: $("#os_tecnico_orcamento_id").val() || 0,
    tecnico_execucao_os_id: $("#os_tecnico_execucao_id").val() || 0,
    cod_prod_os: $("#os_produto_cliente_id").val() || 0,
    data_inicio: $("#os_data_inicio").val(),
    hora_inicio: $("#os_hora_inicio").val(),
    data_termino: $("#os_data_termino").val() || null,
    hora_termino: $("#os_hora_termino").val() || null,
} : {});

/** Par campo oculto + texto (formato "código / nome", o mesmo exibido ao abrir um registro salvo). */
function campo(nome, texto) {
    return {
        aoSelecionar: (r) => {
            $(`#${nome}_id`).val(r.codigo).trigger("change");
            $(`#${nome}`).text(`${r.codigo} / ${texto(r)}`);
        },
        aoLimpar: () => {
            $(`#${nome}_id`).val("").trigger("change");
            $(`#${nome}`).text("");
        },
        temValor: () => !!$(`#${nome}_id`).val() && $(`#${nome}_id`).val() !== "0",
    };
}

const BUSCAS = {
    os_tipo: () => ({
        titulo: "Selecionar tipo de OS", endpoint: "/tipo_os/", placeholder: "Descrição ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }),
        ...campo("os_tipo", (r) => r.descricao),
    }),
    os_tecnico_orcamento: () => buscaTecnico("os_tecnico_orcamento", "Selecionar técnico do orçamento"),
    os_tecnico_execucao: () => buscaTecnico("os_tecnico_execucao", "Selecionar técnico da execução"),
    os_produto_cliente: () => ({
        titulo: "Selecionar produto do cliente", endpoint: "/prod_clie/", placeholder: "Descrição, patrimônio, série ou modelo",
        params: () => ({ cliente: $("#cliente_id").val() || "" }),
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo, titulo: r.descricao,
            detalhes: [
                r.patrimonio ? { icone: "fa-barcode", texto: `Patrimônio ${r.patrimonio}` } : null,
                r.serie ? { icone: "fa-hashtag", texto: `Série ${r.serie}` } : null,
                r.modelo ? { icone: "fa-tag", texto: r.modelo } : null,
            ].filter(Boolean),
        }),
        ...campo("os_produto_cliente", (r) => r.descricao),
    }),
};

function buscaTecnico(nome, titulo) {
    return {
        titulo, endpoint: "/colaborador/", placeholder: "Nome, apelido ou código", params: { ativo: "S" },
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome || r.apelido, subtitulo: r.apelido && r.apelido !== r.nome ? r.apelido : "" }),
        ...campo(nome, (r) => r.nome || r.apelido),
    };
}

/** Pedido aprovado: bloqueia tudo menos os dados gerais e grava só eles. */
function prepararDadosGerais() {
    const permitidos = new Set(DADOS_GERAIS.flatMap((c) => [c, c.replace(/_id$/, ""), c.replace(/_id$/, "_btn")]));
    $("#desc-form").find("input, select, textarea, button").each(function () {
        if (!permitidos.has(this.id) && this.type !== "hidden" && !$(this).closest(".pedido-acoes").length) $(this).prop("disabled", true);
    });
    $("#desc-form .campo-busca").each(function () {
        const $span = $(this).find(".span_input");
        if (!permitidos.has($span.attr("id"))) $(this).addClass("campo-bloqueado");
    });

    $("#salvar_btn").on("click", async function () {
        const corpo = {};
        for (const c of DADOS_GERAIS) {
            const $c = $("#" + c);
            if ($c.length) corpo[c] = $c.val();
        }
        const $botao = $(this).prop("disabled", true);
        const resposta = await api_requisicao("PUT", `/pedidos_venda/${$("#codigo").val()}`, corpo);
        $botao.prop("disabled", false);
        if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível salvar");
        window.formularioVendaSalvo = true;
        toastr["success"](resposta.mensagem || "Salvo.", "Sucesso");
        location.href = `${window.base_url || ""}/sales/details_view/${$("#codigo").val()}`;
    });
}

$(function () {
    for (const [nome, config] of Object.entries(BUSCAS)) {
        if (!$(`#${nome}_btn`).length) continue;
        $(`#${nome}_btn`).on("click", () => abrirBusca(config()));
        $(`#${nome}`).on("click", () => abrirBusca(config()));
    }
    if (soDadosGerais()) prepararDadosGerais();

    // Aviso de alterações não salvas ao sair da tela
    let alterado = false;
    // Só conta o que o usuário fez: ao carregar, o formulário dispara "change" por código
    $("#desc-form").on("change input", "input, select, textarea", (e) => { if (e.originalEvent && e.originalEvent.isTrusted) alterado = true; });
    $(document).on("click", "#btnModalProduto, #btnModalServico, .remover_produto, .remover_servico", () => { alterado = true; });
    window.addEventListener("beforeunload", (e) => {
        if (alterado && !window.formularioVendaSalvo) {
            e.preventDefault();
            e.returnValue = "";
        }
    });
});
