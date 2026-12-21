import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";

/*
 * Grid da mala direta de produtos: as linhas vindas da API (cadastro ou itens de um documento) e as acrescentadas uma
 * a uma, com o que o usuário digita em cada linha (marcação, cópias, quantidade e dados adicionais, as colunas
 * editáveis do desktop). O mesmo produto pode repetir (outra unidade, série/lote ou tabela), então cada linha recebe
 * uma chave própria (_k) na entrada; o estado digitado fica num Map por ela e não se perde ao paginar ou buscar na grid.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dinheiro = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "");
const numeroBr = (v) => (v === null || v === undefined || v === "" ? "" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 }));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const inteiro = (v, min, max, padrao) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : padrao;
};
const decimal = (v, padrao) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? Math.min(n, 999999) : padrao;
};

export const MAX_DADOS = 200;
const NOME_DOC = { ORCAMENTO: "Orçamento", PEDIDO: "Pedido", FATURAMENTO: "NF", LOTE_MONTAGEM: "Lote" };

export function criarGrid({ aoMudar, maxCopias = 999 }) {
    const estado = new Map();
    let proxima = 1;

    const doK = (k) => estado.get(String(k));
    const texto = (campo) => ({ data: campo, defaultContent: "", render: (v, tipo) => (tipo === "display" ? escapar(v) : v ?? "") });
    const valor = (campo) => ({ data: campo, className: "text-right", render: (v, tipo) => (tipo === "display" ? dinheiro(v) : Number(v) || 0) });
    const entrada = (montar) => ({
        data: null, orderable: false, searchable: false,
        render: (_, tipo, r) => (tipo === "display" ? montar(r, doK(r._k)) : ""),
    });
    const rotulo = (r) => escapar(`${r.codigo} - ${r.descricao}`);

    const tabela = $("#grid-mala").DataTable({
        data: [],
        rowId: (r) => `linha-${r._k}`,
        deferRender: true,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]],
        order: [],
        autoWidth: false,
        language: { ...IDIOMA_DATATABLE, search: "Procurar na lista:", emptyTable: "Nenhum produto na lista. Use os filtros e clique em Pesquisar, ou acrescente um produto." },
        dom: "<'row'<'col-sm-6'l><'col-sm-6'f>>t<'row'<'col-sm-5'i><'col-sm-7'p>>",
        createdRow: (tr, r) => { if (r.ativo === "N") $(tr).addClass("text-muted").attr("title", "Produto inativo"); },
        columns: [
            entrada((r, e) => `<input type="checkbox" class="mala-marca" data-k="${r._k}" ${e.marcado ? "checked" : ""} aria-label="Marcar ${rotulo(r)}">`),
            { data: "codigo", className: "text-right" },
            texto("descricao"), texto("codigo_barras"), texto("referencia"), texto("unidade"),
            entrada((r, e) => `<input type="number" class="form-control form-control-sm mala-copias" data-k="${r._k}" value="${e.copias}" min="1" max="${maxCopias}" style="width:5rem" aria-label="Cópias de ${rotulo(r)}">`),
            entrada((r, e) => `<input type="text" class="form-control form-control-sm mala-quantidade" data-k="${r._k}" value="${escapar(numeroBr(e.quantidade))}" inputmode="decimal" style="width:5.5rem" aria-label="Quantidade de ${rotulo(r)}">`),
            entrada((r, e) => `<input type="text" class="form-control form-control-sm mala-dados" data-k="${r._k}" value="${escapar(e.dados)}" maxlength="${MAX_DADOS}" style="min-width:10rem" aria-label="Dados adicionais de ${rotulo(r)}">`),
            valor("preco"), valor("promocao"),
            { data: "preco_vigente", className: "text-right font-weight-bold", render: (v, tipo, r) => {
                if (tipo !== "display") return Number(v) || 0;
                const promo = Number(r.promocao) > 0 && Number(v) === Number(r.promocao);
                return `${dinheiro(v)}${promo ? ` <span class="badge badge-warning" title="Promoção${r.validade_promocao ? ` até ${dataBr(r.validade_promocao)}` : ""}">promo</span>` : ""}`;
            } },
            { data: "tabela", render: (v, tipo, r) => (tipo === "display" ? escapar(v ? `${v}${r.tabela_nome ? ` - ${r.tabela_nome}` : ""}` : "") : v || 0) },
            texto("local"),
            { data: "lote", render: (v, tipo) => escapar(v ? v.texto : "") },
            { data: "estoque", className: "text-right", render: (v, tipo) => (tipo === "display" ? numeroBr(v) : Number(v) || 0) },
            texto("grade"),
            { data: "documento", render: (v, tipo) => escapar(v ? `${NOME_DOC[v.origem] || v.origem} ${v.numero ?? ""} · item ${v.item}` : "") },
            texto("complemento"),
        ],
    });

    const $corpo = $("#grid-mala tbody");
    $corpo.on("change", ".mala-marca", function () {
        doK($(this).attr("data-k")).marcado = this.checked;
        aoMudar();
    });
    $corpo.on("input change", ".mala-copias", function () {
        const e = doK($(this).attr("data-k"));
        e.copias = inteiro(this.value, 1, maxCopias, 1);
        if (this.value !== "" && String(e.copias) !== this.value) this.value = e.copias;
        aoMudar();
    });
    $corpo.on("change", ".mala-quantidade", function () {
        const e = doK($(this).attr("data-k"));
        e.quantidade = decimal(this.value, e.quantidade);
        this.value = numeroBr(e.quantidade);
    });
    $corpo.on("input", ".mala-dados", function () {
        doK($(this).attr("data-k")).dados = this.value.slice(0, MAX_DADOS);
    });
    $("#mala_marcar_todos").on("change", function () {
        // Só as linhas que aparecem com a busca da grid
        tabela.rows({ search: "applied" }).data().each((r) => { doK(r._k).marcado = this.checked; });
        tabela.rows({ page: "current" }).invalidate("data").draw(false);
        aoMudar();
    });

    /** Dá a chave da linha e guarda o estado inicial (cópias e quantidade calculadas pela API). */
    const entrar = (l) => {
        const k = String(proxima++);
        estado.set(k, { marcado: true, copias: inteiro(l.copias, 1, maxCopias, 1), quantidade: decimal(l.quantidade, 1), dados: "" });
        return { ...l, _k: k };
    };
    const todas = () => tabela.rows().data().toArray();
    const marcadas = () => todas().filter((r) => doK(r._k).marcado);

    return {
        /** Troca a lista (nova pesquisa): o que foi digitado antes some, como no desktop. */
        trocar(lista) {
            estado.clear();
            tabela.clear().rows.add(lista.map(entrar)).draw();
            tabela.columns.adjust().draw(false);
            $("#mala_marcar_todos").prop("checked", true);
        },
        /** Acrescenta linhas ao fim (o mesmo produto pode repetir) e mostra a última. */
        acrescentar(lista, extra = {}) {
            const novas = lista.map(entrar);
            novas.forEach((l) => Object.assign(doK(l._k), extra));
            tabela.rows.add(novas).draw(false);
            tabela.page("last").draw(false);
            return novas.length;
        },
        removerMarcados() {
            const ks = new Set(marcadas().map((r) => r._k));
            tabela.rows((_, r) => ks.has(r._k)).remove().draw(false);
            ks.forEach((k) => estado.delete(k));
            return ks.size;
        },
        linhas: todas,
        /** Marcados na ordem da lista, já no formato de registros de POST /etiquetas/gerar (origem PRODUTO). */
        registros() {
            return marcadas().map((r) => {
                const e = doK(r._k);
                return {
                    id: r.id, copias: e.copias, quantidade: e.quantidade, dados_adicionais: e.dados,
                    tabela: r.tabela || 0, unidade: r.unidade || "", lote: r.lote ? r.lote.id : "",
                    referencia: r.referencia_produto ? r.referencia_produto.id : 0,
                    documento: r.documento ? { origem: r.documento.origem, id: r.documento.id, item: r.documento.item } : null,
                };
            });
        },
        /** Preenche nos marcados (campos vazios ficam como estão). */
        preencherMarcados({ copias, quantidade, dados }) {
            marcadas().forEach((r) => {
                const e = doK(r._k);
                if (copias !== null) e.copias = copias;
                if (quantidade !== null) e.quantidade = quantidade;
                if (dados !== null) e.dados = dados;
            });
            tabela.rows().invalidate("data").draw(false);
            aoMudar();
        },
        contagem() {
            const linhas = todas();
            const m = linhas.filter((r) => doK(r._k).marcado);
            return { total: linhas.length, marcados: m.length, etiquetas: m.reduce((s, r) => s + doK(r._k).copias, 0) };
        },
    };
}
