import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { escapar, dataBr, tabela, cartao, janela } from "../../../helpers/acoes_registro.js";
import { enviar } from "./acoes.js";
import { LIMITE, mostrarLista, quantidade, linkProduto, produto } from "./lista.js";

/*
 * Produção no bloco K, na página da apuração (leiautes simplificado e completo): as ordens e os lotes de montagem do mês,
 * com o consumo de cada um e o motivo de ficar de fora, e as reclassificações de produto, informadas pelo usuário.
 */

const COR = "#375265";
const CASAS = 6; // as quantidades da produção vão no arquivo com 6 casas
const FORA = '<span class="badge badge-warning">Fora do arquivo</span>';
/** "1.234,5" ou "1234.5" → número; vazio ou inválido → 0. */
const lerQuantidade = (t) => { const s = String(t || "").trim(); return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0; };

/**
 * consultar(url, parametros): GET da apuração; registro(): a apuração aberta; url(): endereço dela na API; aoMudar(): depois de
 * incluir ou excluir uma reclassificação. Devolve { carregar, filtros, total }.
 */
export function iniciarProducao({ consultar, registro, url, aoMudar }) {
    const ordens = new Map();
    let pedido = 0;
    let total = 0;
    const filtros = () => Object.fromEntries(Object.entries({ texto: $("#producao_texto").val().trim(), situacao: $("#producao_situacao").val() }).filter(([, v]) => v));

    /* ---------------- ordens */
    const documento = (o) => `<div class="grid-titulo">${o.origem === "MONTAGEM" ? `Lote de montagem ${escapar(o.documento.replace(/^LM/, ""))}` : `Ordem ${escapar(o.documento)}`}</div>`;
    const conclusao = (o) => (o.conclusao ? dataBr(o.conclusao) : '<span class="text-muted">Em andamento</span>');
    const consumo = (o) => (o.consumos.length
        ? `<button type="button" class="btn btn-sm btn-light border btn-consumo" data-codigo="${o.codigo}">${o.consumos.length} ${o.consumos.length === 1 ? "consumo" : "consumos"}</button>`
        : '<span class="text-muted small">Sem consumo no mês</span>');
    const motivo = (o) => (o.no_arquivo ? "" : `<div>${FORA} <span class="small">${escapar(o.motivo_nome)}</span></div>`);

    async function carregarOrdens(offset = 0) {
        const atual = ++pedido; // só a resposta do último filtro vale
        const r = await consultar("/producao", { ...filtros(), offset, limit: LIMITE });
        if (atual !== pedido) return;
        if (!r.ok) { avisarErroApi(r, "Não foi possível carregar a produção"); return; }
        const { data } = r.dados;
        total = r.dados.total;
        if (!offset) ordens.clear();
        data.forEach((o) => ordens.set(String(o.codigo), o));
        mostrarLista("#lista_producao", {
            cabecalho: [["Ordem"], ["Produto"], ["Início"], ["Conclusão"], ["Produzido no mês", true], ["Componentes"]], offset,
            linhas: data.map((o) => `<tr><td>${documento(o)}</td><td>${produto(o)}${motivo(o)}</td><td class="text-nowrap">${dataBr(o.inicio)}</td><td class="text-nowrap">${conclusao(o)}</td><td class="text-right">${quantidade(o.quantidade, o.unidade, CASAS)}</td><td class="text-nowrap">${consumo(o)}</td></tr>`),
            cartoes: data.map((o) => cartao(`<div style="flex:1 1 0;min-width:0">${documento(o)}</div><div>${quantidade(o.quantidade, o.unidade, CASAS)}</div>`,
                `${produto(o)}${motivo(o)}<div class="small my-1">De ${dataBr(o.inicio)} · ${o.conclusao ? `concluída em ${dataBr(o.conclusao)}` : "em andamento"}</div>${consumo(o)}`)),
            vazio: Object.keys(filtros()).length ? "Nenhuma ordem com estes filtros." : "Nenhuma ordem de produção ou lote de montagem no mês.",
        });
        $("#resumo_producao").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "ordem" : "ordens"}`);
        $("#btnMaisProducao").toggleClass("d-none", offset + data.length >= total).data("offset", offset + data.length);
    }

    function verConsumo(o) {
        const $m = janela(`Componentes ${o.origem === "MONTAGEM" ? `do lote ${escapar(o.documento.replace(/^LM/, ""))}` : `da ordem ${escapar(o.documento)}`}`, escapar(o.produto_nome), "modal-lg");
        const completo = registro().leiaute === "COMPLETO";
        $m.find(".modal-body").html(`${completo ? "" : '<p class="ajuda mt-0">No leiaute simplificado, o consumo não vai no arquivo.</p>'}${tabela([["Data"], ["Componente"], ["Consumido", true]],
            o.consumos.map((c) => `<tr><td class="text-nowrap">${dataBr(c.data)}</td><td>${produto(c)}</td><td class="text-right">${quantidade(c.quantidade, c.unidade, CASAS)}</td></tr>`), "")}`);
    }

    /* ---------------- reclassificações */
    const lado = (p) => `<div class="grid-titulo">${linkProduto(p.produto, p.nome || `Produto ${p.produto}`)}</div><div class="grid-subtitulo">Código ${p.produto}</div>`;

    function botaoExcluir(l) {
        const aviso = avisoPermissao("apurar");
        const fechada = registro().situacao === "FECHADA";
        return `<button type="button" class="btn btn-sm btn-light border btn-excluir-reclassificacao" data-codigo="${l.codigo}" title="${fechada ? "O mês está fechado" : "Excluir"}" aria-label="Excluir a reclassificação"${fechada ? " disabled" : ""}${aviso ? ` data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-trash-alt"></i></button>`;
    }

    async function carregarReclassificacoes() {
        const r = await consultar("/reclassificacoes");
        if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as reclassificações"); return; }
        const { data } = r.dados;
        const fechada = registro().situacao === "FECHADA";
        $("#btnReclassificar").prop("disabled", fechada).attr("title", fechada ? "O mês está fechado. Reabra para incluir." : "");
        mostrarLista("#lista_reclassificacoes", {
            cabecalho: [["Data"], ["Saiu de"], ["Quantidade", true], ["Entrou em"], ["Quantidade", true], [""]],
            linhas: data.map((l) => `<tr><td class="text-nowrap">${dataBr(l.data)}</td><td>${lado(l.origem)}</td><td class="text-right">${quantidade(l.origem.quantidade, l.origem.unidade, CASAS)}</td><td>${lado(l.destino)}</td><td class="text-right">${quantidade(l.destino.quantidade, l.destino.unidade, CASAS)}</td><td class="text-right">${botaoExcluir(l)}</td></tr>`),
            cartoes: data.map((l) => cartao(`<b>${dataBr(l.data)}</b>${botaoExcluir(l)}`, `<div class="small text-muted">Saiu de</div>${lado(l.origem)}${quantidade(l.origem.quantidade, l.origem.unidade, CASAS)}<div class="small text-muted mt-1">Entrou em</div>${lado(l.destino)}${quantidade(l.destino.quantidade, l.destino.unidade, CASAS)}`)),
            vazio: "Nenhuma reclassificação informada.",
        });
    }

    function abrirReclassificacao() {
        const { periodo, data_estoque: fim } = registro();
        const escolhidos = {};
        const campo = (id, rotulo, rotuloQtd) => `
            <div class="form-row">
                <div class="form-group col-12 col-md-8"><label for="${id}_texto" class="obrigatorio">${rotulo}</label>
                    <div class="input-group"><button type="button" id="${id}_texto" class="form-control text-left text-truncate text-muted campo-busca" data-busca="${id}">Selecionar produto</button>
                        <div class="input-group-append"><button type="button" class="btn btn-default campo-busca" data-busca="${id}" title="Buscar" aria-label="Buscar: ${rotulo}"><i class="fa fa-search"></i></button></div></div></div>
                <div class="form-group col-12 col-md-4"><label for="${id}_quantidade" class="obrigatorio">${rotuloQtd}</label>
                    <input type="text" inputmode="decimal" id="${id}_quantidade" class="form-control" autocomplete="off"></div>
            </div>`;
        const $m = janela("Incluir reclassificação", "Parte do estoque de um código passou para outro", "modal-lg");
        $m.find(".modal-body").html(`
            <div class="form-group"><label for="reclassificacao_data" class="obrigatorio">Data</label>
                <input type="date" id="reclassificacao_data" class="form-control" style="max-width:14rem" min="${periodo}-01" max="${fim}" value="${fim}"></div>
            ${campo("origem", "Produto que saiu", "Quantidade que saiu")}${campo("destino", "Produto que entrou", "Quantidade que entrou")}
            <p class="ajuda mb-0">Quantidades na unidade base de cada produto. Esta tela só informa ao SPED: a saída e a entrada no estoque são feitas no acerto de estoque.</p>`);
        $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="reclassificacao_gravar">Incluir</button>');
        $m.on("click", ".campo-busca", function () {
            const id = $(this).data("busca");
            const mostrar = (p) => {
                escolhidos[id] = p ? p.codigo : null;
                $m.find(`#${id}_texto`).text(p ? textoProduto(p) : "Selecionar produto").toggleClass("text-muted", !p).removeClass("is-invalid");
            };
            buscarProduto({ titulo: id === "origem" ? "Produto que saiu" : "Produto que entrou", aoSelecionar: mostrar, aoLimpar: () => mostrar(null), temValor: () => !!escolhidos[id] });
        });
        $m.on("input", "input", function () { $(this).removeClass("is-invalid"); });
        $m.on("click", "#reclassificacao_gravar", async function () {
            const corpo = { data: $m.find("#reclassificacao_data").val(), produto_origem: escolhidos.origem, produto_destino: escolhidos.destino, quantidade_origem: lerQuantidade($m.find("#origem_quantidade").val()), quantidade_destino: lerQuantidade($m.find("#destino_quantidade").val()) };
            const pendentes = [["#reclassificacao_data", corpo.data, "Data"], ["#origem_texto", corpo.produto_origem, "Produto que saiu"], ["#origem_quantidade", corpo.quantidade_origem > 0, "Quantidade que saiu"],
                ["#destino_texto", corpo.produto_destino, "Produto que entrou"], ["#destino_quantidade", corpo.quantidade_destino > 0, "Quantidade que entrou"]].filter(([sel, ok]) => { $m.find(sel).toggleClass("is-invalid", !ok); return !ok; });
            if (pendentes.length) {
                toastr["warning"](`Preencha: ${pendentes.map(([, , nome]) => nome).join(", ")}.`);
                $m.find(pendentes[0][0]).trigger("focus");
                return;
            }
            $(this).prop("disabled", true);
            const r = await enviar("POST", `${url()}/reclassificacoes`, corpo, "Não foi possível incluir a reclassificação");
            if (!r) { $(this).prop("disabled", false); return; }
            toastr["success"](escapar(r.message));
            $m.modal("hide");
            await Promise.all([carregarReclassificacoes(), aoMudar()]);
        });
    }

    async function excluirReclassificacao(codigo) {
        const d = await Swal.fire({
            icon: "warning", title: "Excluir a reclassificação?", text: "Ela deixa de ir no SPED Fiscal deste mês. O estoque não muda.",
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: COR,
        });
        if (!d.isConfirmed) return;
        const r = await enviar("DELETE", `${url()}/reclassificacoes/${encodeURIComponent(codigo)}`, null, "Não foi possível excluir a reclassificação");
        if (!r) return;
        toastr["success"](escapar(r.message));
        await Promise.all([carregarReclassificacoes(), aoMudar()]);
    }

    /* ---------------- eventos */
    let temporizador = null;
    $("#producao_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregarOrdens(), 350); });
    $("#producao_situacao").on("change", () => carregarOrdens());
    $("#btnMaisProducao").on("click", function () { carregarOrdens($(this).data("offset")); });
    $("#lista_producao").on("click", ".btn-consumo", function () { verConsumo(ordens.get(String($(this).data("codigo")))); });
    $("#btnReclassificar").on("click", function () { if (!this.hasAttribute("data-sem-permissao")) abrirReclassificacao(); });
    $("#lista_reclassificacoes").on("click", ".btn-excluir-reclassificacao:not([data-sem-permissao])", function () { excluirReclassificacao($(this).data("codigo")); });

    return {
        filtros,
        total: () => total,
        async carregar() {
            const tem = registro().leiaute !== "SALDOS";
            $("#card_producao, #card_reclassificacoes, .exportar-producao").toggleClass("d-none", !tem);
            if (tem) await Promise.all([carregarOrdens(), carregarReclassificacoes()]);
        },
    };
}
