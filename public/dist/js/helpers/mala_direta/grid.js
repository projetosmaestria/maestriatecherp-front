import { IDIOMA_DATATABLE } from "../datatable_idioma.js";
import { escapar, dinheiro, numeroBr, dataBr, inteiroEntre, decimalOu, MAX_DADOS } from "./comum.js";

/*
 * Grid das telas de mala direta: as linhas da API (e as acrescentadas uma a uma) com o que o usuário digita em cada uma.
 * O mesmo registro pode repetir (dois itens do mesmo pedido), então cada linha recebe uma chave própria (_k) na entrada;
 * o digitado fica num Map por ela e não se perde ao paginar, ordenar ou procurar na lista.
 *
 *   criarGrid({ colunas, vazio, rotulo, inativo, maxCopias, aoMudar })
 *     colunas  { campo, titulo, tipo, dica, montar }  coluna de leitura; tipo: texto (padrão), codigo, valor, numero, data,
 *                                                     sim_nao; montar(linha) devolve o HTML da célula
 *              { editar, titulo, dica }               coluna digitada; editar: copias, volumes, quantidade ou dados
 *     vazio    texto da lista vazia
 *     rotulo   (linha) => nome da linha para leitores de tela
 *     inativo  (linha) => motivo para mostrar a linha apagada, ou ""
 */

const EDITAVEIS = {
    copias: { titulo: "Cópias", dica: "Etiquetas desta linha", tipo: "number", largura: "width:5rem", mostrar: (v) => v, ler: (v, atual, max) => inteiroEntre(v, 1, max, 1) },
    volumes: { titulo: "Volumes", dica: "Volumes desta linha", tipo: "number", largura: "width:5rem", mostrar: (v) => v, ler: (v, atual, max) => inteiroEntre(v, 1, max, 1) },
    quantidade: { titulo: "Quantidade", dica: "Sai na variável Quantidade da etiqueta", tipo: "text", largura: "width:5.5rem", mostrar: numeroBr, ler: (v, atual) => decimalOu(v, atual) },
    dados: { titulo: "Dados adicionais", dica: "Sai na variável Dados adicionais da etiqueta", tipo: "text", largura: "min-width:10rem", mostrar: (v) => v, ler: (v) => String(v).slice(0, MAX_DADOS) },
};

// tipo → { classe, tela (como aparece), ordem (valor usado para ordenar) }
const LEITURA = {
    texto: { classe: "", tela: escapar, ordem: (v) => v ?? "" },
    codigo: { classe: "text-right", tela: (v) => (v ? escapar(v) : ""), ordem: (v) => Number(v) || 0 },
    valor: { classe: "text-right", tela: dinheiro, ordem: (v) => Number(v) || 0 },
    numero: { classe: "text-right", tela: numeroBr, ordem: (v) => Number(v) || 0 },
    data: { classe: "", tela: dataBr, ordem: (v) => v || "" },
    sim_nao: { classe: "text-center", tela: (v) => (v === "S" ? '<span class="badge badge-success">Sim</span>' : '<span class="text-muted">Não</span>'), ordem: (v) => v || "N" },
};

const cabecalho = (titulo, dica) => (dica ? `<span title="${escapar(dica)}">${escapar(titulo)}</span>` : escapar(titulo));

export function criarGrid({ colunas, vazio, rotulo, inativo = () => "", maxCopias = 999, aoMudar }) {
    const estado = new Map();
    let proxima = 1;
    const doK = (k) => estado.get(String(k));

    const colunaMarcar = {
        title: '<input type="checkbox" id="mala_marcar_todos" aria-label="Marcar ou desmarcar todos" checked>',
        data: null, orderable: false, searchable: false, className: "text-center", width: "2rem",
        render: (_, tipo, r) => (tipo === "display" ? `<input type="checkbox" class="mala-marca" data-k="${r._k}" ${doK(r._k).marcado ? "checked" : ""} aria-label="Marcar ${escapar(rotulo(r))}">` : ""),
    };

    function colunaEditavel({ editar, titulo, dica }) {
        const e = EDITAVEIS[editar];
        const nome = titulo || e.titulo;
        const limites = e.tipo === "number" ? `min="1" max="${maxCopias}"` : `maxlength="${editar === "dados" ? MAX_DADOS : 12}" ${editar === "quantidade" ? 'inputmode="decimal"' : ""}`;
        return {
            title: cabecalho(nome, dica || e.dica),
            data: null, orderable: false, searchable: false,
            render: (_, tipo, r) => (tipo === "display"
                ? `<input type="${e.tipo}" class="form-control form-control-sm mala-editar" data-k="${r._k}" data-campo="${editar}" value="${escapar(e.mostrar(doK(r._k)[editar]))}" ${limites} style="${e.largura}" aria-label="${escapar(`${nome} de ${rotulo(r)}`)}">`
                : ""),
        };
    }

    function colunaLeitura({ campo, titulo, tipo = "texto", dica, montar }) {
        const l = LEITURA[tipo];
        return {
            title: cabecalho(titulo, dica), data: campo, defaultContent: "", className: l.classe,
            render: (v, uso, r) => {
                if (uso === "display") return montar ? montar(r) : l.tela(v);
                if (uso === "filter") return montar ? $("<i>").html(montar(r)).text() : $("<i>").html(l.tela(v)).text();
                return l.ordem(v);
            },
        };
    }

    const tabela = $("#grid-mala").DataTable({
        data: [],
        deferRender: true,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]],
        order: [],
        autoWidth: false,
        language: { ...IDIOMA_DATATABLE, search: "Procurar na lista:", emptyTable: vazio },
        dom: "<'row'<'col-sm-6'l><'col-sm-6'f>>t<'row'<'col-sm-5'i><'col-sm-7'p>>",
        createdRow: (tr, r) => { const motivo = inativo(r); if (motivo) $(tr).addClass("text-muted").attr("title", motivo); },
        columns: [colunaMarcar, ...colunas.map((c) => (c.editar ? colunaEditavel(c) : colunaLeitura(c)))],
    });

    const $grid = $("#grid-mala");
    $grid.on("change", ".mala-marca", function () {
        doK($(this).attr("data-k")).marcado = this.checked;
        aoMudar();
    });
    // Enquanto digita só guarda; o texto é acertado ao sair do campo (apagar para redigitar não vira 1 no meio)
    $grid.on("input change", ".mala-editar", function (evento) {
        const campo = $(this).attr("data-campo");
        const e = doK($(this).attr("data-k"));
        e[campo] = EDITAVEIS[campo].ler(this.value, e[campo], maxCopias);
        if (evento.type === "change") this.value = EDITAVEIS[campo].mostrar(e[campo]);
        aoMudar();
    });
    // Só as linhas que aparecem com a busca da grid
    $grid.on("change", "#mala_marcar_todos", function () {
        tabela.rows({ search: "applied" }).data().each((r) => { doK(r._k).marcado = this.checked; });
        redesenhar();
        aoMudar();
    });

    const redesenhar = () => tabela.rows().invalidate("data").draw(false);
    const linhas = () => tabela.rows().data().toArray();
    const marcadas = () => linhas().filter((r) => doK(r._k).marcado);

    /** Dá a chave da linha e guarda o estado inicial calculado pela API. */
    const entrar = (l) => {
        const k = String(proxima++);
        estado.set(k, {
            marcado: true, copias: inteiroEntre(l.copias, 1, maxCopias, 1), volumes: inteiroEntre(l.volumes, 1, maxCopias, 1),
            quantidade: decimalOu(l.quantidade, 1), dados: String(l.dados_adicionais || "").slice(0, MAX_DADOS),
        });
        return { ...l, _k: k };
    };

    return {
        /** Troca a lista (nova pesquisa): o que foi digitado antes some, como no desktop. */
        trocar(lista) {
            estado.clear();
            tabela.clear().rows.add(lista.map(entrar)).draw();
            tabela.columns.adjust();
            $("#mala_marcar_todos").prop("checked", true);
        },
        /** Acrescenta uma linha ao fim e mostra a página dela. */
        acrescentar(linha) {
            tabela.row.add(entrar(linha)).draw(false);
            tabela.page("last").draw(false);
        },
        removerMarcados() {
            const ks = new Set(marcadas().map((r) => r._k));
            tabela.rows((_, r) => ks.has(r._k)).remove().draw(false);
            ks.forEach((k) => estado.delete(k));
        },
        /** Marcadas na ordem da lista: [{ linha, digitado }]. */
        marcadas: () => marcadas().map((linha) => ({ linha, digitado: { ...doK(linha._k) } })),
        /** Grava os valores informados nas marcadas (os null ficam como estão). */
        preencherMarcados(valores) {
            const novos = Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== null));
            marcadas().forEach((r) => Object.assign(doK(r._k), novos));
            redesenhar();
            aoMudar();
        },
        /** Muda dados das linhas marcadas já impressas (ex.: "DANFE impresso") sem perder o que foi digitado. */
        atualizarMarcadas(dados) {
            const ks = new Set(marcadas().map((r) => r._k));
            tabela.rows((_, r) => ks.has(r._k)).every(function () { this.data({ ...this.data(), ...dados }); });
            tabela.draw(false);
        },
        contagem() {
            const m = marcadas();
            return { total: linhas().length, marcados: m.length, copias: m.reduce((s, r) => s + doK(r._k).copias, 0) };
        },
    };
}
