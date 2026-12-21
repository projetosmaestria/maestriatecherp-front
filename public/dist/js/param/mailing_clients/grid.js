import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";

/*
 * Grid da mala direta: a lista vinda da API com o que o usuário digita em cada linha (marcação, cópias, quantidade e
 * dados adicionais 1–3, como as colunas editáveis do desktop). O estado fica num Map pelo id da linha (cliente ou
 * sócio), então paginar, buscar na grid ou acrescentar um cliente não perde o que foi digitado.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inteiro = (v, min, max, padrao) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : padrao;
};
export const MAX_COPIAS = 99;

export function criarGrid({ aoMudar }) {
    const estado = new Map();
    let tabela = null;

    const padrao = () => ({ marcado: true, copias: 1, quantidade: 1, dados: ["", "", ""] });
    // Chave sempre texto: o id vem como número (base sem códigos codificados) ou como hash, e o data-id do HTML é texto
    const doId = (id) => {
        const chave = String(id);
        if (!estado.has(chave)) estado.set(chave, padrao());
        return estado.get(chave);
    };

    const texto = (campo) => ({ data: campo, render: (v, tipo) => (tipo === "display" ? escapar(v) : v ?? "") });
    const entrada = (campo, extra) => ({
        data: null, orderable: false, searchable: false,
        render: (_, tipo, r) => {
            if (tipo !== "display") return "";
            const e = doId(r.id);
            const valor = campo.startsWith("dados") ? e.dados[Number(campo.slice(5)) - 1] : e[campo];
            return extra(r, valor);
        },
    });
    const numero = (campo, rotulo) => entrada(campo, (r, v) => `<input type="number" class="form-control form-control-sm mala-num" data-campo="${campo}" data-id="${escapar(r.id)}" value="${escapar(v)}" min="${campo === "copias" ? 1 : 0}" max="${campo === "copias" ? MAX_COPIAS : 9999}" style="width:5rem" aria-label="${rotulo} de ${escapar(r.nome)}">`);
    const dado = (n) => entrada(`dados${n}`, (r, v) => `<input type="text" class="form-control form-control-sm mala-dado" data-n="${n}" data-id="${escapar(r.id)}" value="${escapar(v)}" maxlength="200" style="min-width:9rem" aria-label="Dados adicionais ${n} de ${escapar(r.nome)}">`);

    tabela = $("#grid-mala").DataTable({
        data: [],
        deferRender: true,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]],
        order: [],
        autoWidth: false,
        language: { ...IDIOMA_DATATABLE, search: "Procurar na lista:", emptyTable: "Nenhum cliente na lista. Use os filtros e clique em Pesquisar." },
        dom: "<'row'<'col-sm-6'l><'col-sm-6'f>>t<'row'<'col-sm-5'i><'col-sm-7'p>>",
        columns: [
            { data: null, orderable: false, searchable: false, className: "text-center",
                render: (_, tipo, r) => (tipo === "display" ? `<input type="checkbox" class="mala-marca" data-id="${escapar(r.id)}" ${doId(r.id).marcado ? "checked" : ""} aria-label="Marcar ${escapar(r.nome)}">` : "") },
            { data: "cliente", className: "text-right" },
            texto("nome"), texto("apelido"), texto("socio"),
            numero("copias", "Cópias"), numero("quantidade", "Quantidade"), dado(1), dado(2), dado(3),
            texto("contato"), texto("documento"), texto("ie_rg"), texto("endereco"), texto("complemento"), texto("bairro"), texto("cep"),
            texto("cidade_uf"), texto("pais"), texto("telefone"),
            { data: "vendedor", render: (v, tipo, r) => (tipo === "display" ? escapar(r.vendedor_codigo ? `${r.vendedor_codigo} - ${v}` : "") : v || "") },
            texto("nascimento"), texto("socio_cpf"), texto("socio_nascimento"),
        ],
    });

    const $corpo = $("#grid-mala tbody");
    $corpo.on("change", ".mala-marca", function () {
        doId($(this).attr("data-id")).marcado = this.checked;
        aoMudar();
    });
    $corpo.on("input change", ".mala-num", function () {
        const e = doId($(this).attr("data-id"));
        const campo = $(this).data("campo");
        e[campo] = campo === "copias" ? inteiro(this.value, 1, MAX_COPIAS, 1) : inteiro(this.value, 0, 9999, 0);
        if (this.value !== "" && String(e[campo]) !== this.value) this.value = e[campo];
        aoMudar();
    });
    $corpo.on("input", ".mala-dado", function () {
        doId($(this).attr("data-id")).dados[Number($(this).data("n")) - 1] = this.value.slice(0, 200);
    });
    $("#mala_marcar_todos").on("change", function () {
        // Só as linhas que aparecem com a busca da grid
        tabela.rows({ search: "applied" }).data().each((r) => { doId(r.id).marcado = this.checked; });
        tabela.rows({ page: "current" }).invalidate("data").draw(false);
        aoMudar();
    });

    return {
        /** Troca a lista (nova pesquisa): o que foi digitado antes some, como no desktop. */
        trocar(lista, socios) {
            estado.clear();
            tabela.clear().rows.add(lista).draw();
            tabela.columns(".col-socio").visible(!!socios, false);
            tabela.columns.adjust().draw(false);
            $("#mala_marcar_todos").prop("checked", true);
        },
        /** Acrescenta linhas que ainda não estão na lista; devolve quantas entraram. */
        acrescentar(lista) {
            const ja = new Set(tabela.rows().data().toArray().map((r) => String(r.id)));
            const novas = lista.filter((r) => !ja.has(String(r.id)));
            if (novas.length) tabela.rows.add(novas).draw(false);
            return novas.length;
        },
        linhas: () => tabela.rows().data().toArray(),
        /** Marcados na ordem da lista, já no formato de registros de POST /etiquetas/gerar. */
        registros() {
            return tabela.rows().data().toArray().filter((r) => doId(r.id).marcado).map((r) => {
                const e = doId(r.id);
                return { id: r.id, copias: e.copias, quantidade: e.quantidade, dados: e.dados.slice() };
            });
        },
        /** Preenche nos marcados (campos vazios ficam como estão). */
        preencherMarcados({ copias, quantidade, dados }) {
            tabela.rows().data().toArray().forEach((r) => {
                const e = doId(r.id);
                if (!e.marcado) return;
                if (copias !== null) e.copias = copias;
                if (quantidade !== null) e.quantidade = quantidade;
                dados.forEach((d, i) => { if (d !== null) e.dados[i] = d; });
            });
            tabela.rows().invalidate("data").draw(false);
            aoMudar();
        },
        contagem() {
            const linhas = tabela.rows().data().toArray();
            const marcados = linhas.filter((r) => doId(r.id).marcado);
            return { total: linhas.length, marcados: marcados.length, etiquetas: marcados.reduce((s, r) => s + doId(r.id).copias, 0) };
        },
    };
}
