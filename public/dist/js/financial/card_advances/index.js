import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { botaoMaisAcoes, itensMenu, escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarAcoes } from "./utils/acoes.js";
import { seloSituacao } from "./utils/comum.js";

/*
 * Antecipação de cartões recebidos (CadAntecipaCartao.pas do desktop): listagem com os filtros (situação, busca,
 * conta, cartão e período), os totais do filtro e o menu de cada antecipação (detalhes, alterar, efetuar, estornar,
 * excluir — ver utils/acoes.js). Os filtros ficam guardados na sessão do navegador.
 */

const CHAVE_FILTROS = "antecipacao_cartoes_filtros";
const ORDENACAO = { 0: "situacao", 1: "codigo", 2: "conta", 3: "antecipacao", 4: "efetivacao", 6: "bruto", 7: "juros", 8: "recebido" };
const PADRAO = { texto: "", situacao: "abertas", conta: "", cartao: "", periodo: "antecipacao", inicial: "", final: "" };
const CAMPOS = Object.keys(PADRAO);
let opcoes = { contas: [] };

const lerCampos = () => Object.fromEntries(CAMPOS.map((c) => [c, String($(`#filtro_${c}`).val() || "").trim()]));
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerCampos())); } catch (e) { /* armazenamento indisponível */ } };

function preencherCartoes(conta, cartao = "") {
    const contas = opcoes.contas.filter((c) => !conta || String(c.codigo) === String(conta));
    $("#filtro_cartao").html('<option value="">Todos os cartões</option>' + contas.map((c) => c.cartoes.map((ca) => `<option value="${ca.cartao}">${escapar(ca.nome)}</option>`).join("")).join(""));
    $("#filtro_cartao").val(cartao);
    if ($("#filtro_cartao").val() === null) $("#filtro_cartao").val("");
}

function aplicarCampos(f) {
    CAMPOS.filter((c) => c !== "cartao").forEach((c) => {
        $(`#filtro_${c}`).val(f[c] ?? "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val(PADRAO[c]);
    });
    preencherCartoes($("#filtro_conta").val(), f.cartao);
}

/** Itens do menu "Mais ações": o que não vale pela situação aparece esmaecido com o motivo. */
function menuAcoes(r) {
    const aberta = r.situacao === "A";
    const efetuada = "Já efetuada: estorne antes.";
    return itensMenu([
        ["Antecipação", [["detalhes", "fa-list-ul", "Detalhes", { permissao: "detalhes" }]]],
        ["Ações", [
            ["alterar", "fa-pen", "Alterar", { indisponivel: aberta ? "" : efetuada }],
            ["efetuar", "fa-check", "Efetuar...", { indisponivel: aberta ? "" : "A antecipação já foi efetuada." }],
            ["estornar", "fa-undo-alt", "Estornar...", { indisponivel: aberta ? "Ainda não foi efetuada." : "" }],
            ["excluir", "fa-trash-alt", "Excluir", { indisponivel: aberta ? "" : efetuada }],
        ]],
    ], { atributo: "acao-antecipacao", codigo: r.codigo });
}

const linha = (r) => [
    seloSituacao(r),
    `<span class="grid-numero">${r.codigo}</span>`,
    `<div class="grid-titulo">${escapar(r.cartao_nome)}</div><div class="grid-subtitulo">${r.conta} - ${escapar(r.conta_nome)}</div>`,
    dataBr(r.antecipacao) || '<span class="grid-subtitulo">—</span>',
    dataBr(r.efetivacao) || '<span class="grid-subtitulo">—</span>',
    `<span class="grid-numero">${r.quantidade}</span>`,
    `<span class="grid-numero">${moeda(r.bruto)}</span>`,
    `<span class="grid-numero text-danger">${moeda(r.total_juros)}</span>`,
    `<span class="grid-numero font-weight-bold">${moeda(r.recebido)}</span>`,
    `<div class="btn-group">
        <button type="button" class="btn btn-sm btn-light border" data-acao-antecipacao="detalhes" data-codigo="${r.codigo}">Detalhes</button>
        ${botaoMaisAcoes(menuAcoes(r))}
    </div>`,
];

function mensagemErro(erro) {
    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
    if (status === "403") return "Você não tem permissão para consultar as antecipações de cartões.";
    if (status === "503") return "O banco de dados está ocupado. Tente novamente em instantes.";
    return "Não foi possível carregar as antecipações. Tente novamente.";
}

function mostrarTotais(t) {
    $("#tot_qtd").text(Number(t.quantidade || 0).toLocaleString("pt-BR"));
    $("#tot_bruto").text(moeda(t.bruto));
    $("#tot_juros").text(moeda(t.juros));
    $("#tot_recebido").text(moeda(t.recebido));
}

function criarTabela() {
    return $("#datatable-antecipacoes").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: [5, 9], orderable: false },
            { targets: [5, 6, 7, 8, 9], className: "text-right text-nowrap" },
            { targets: [3, 4], className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 8, responsivePriority: 2 },
            { targets: 9, responsivePriority: 3 },
        ],
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const params = { offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "codigo", ordem: ordem.dir }]) };
            Object.entries(lerCampos()).forEach(([k, v]) => { if (v !== "") params[k] = v; });
            api_get("/antecipacao_cartao/", params)
                .then((r) => {
                    if (typeof r === "string") throw new Error(r);
                    mostrarTotais(r.resumo || {});
                    callback({ draw: data.draw, recordsTotal: r.total || 0, recordsFiltered: r.total || 0, data: (r.data || []).map(linha) });
                })
                .catch((erro) => {
                    mostrarTotais({});
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](mensagemErro(erro));
                });
        },
    });
}

$(async function () {
    const r = await api_get("/antecipacao_cartao/opcoes", {}).catch(() => null);
    if (r && typeof r !== "string") opcoes = r;
    else toastr["error"]("Não foi possível carregar as contas e os cartões. Recarregue a página.");
    $("#filtro_conta").append((opcoes.contas || []).map((c) => `<option value="${c.codigo}">${c.codigo} - ${escapar(c.nome)}</option>`).join(""));
    aplicarCampos({ ...PADRAO, ...(lerSalvo() || {}) });

    const tabela = criarTabela();
    const recarregar = () => { guardar(); tabela.ajax.reload(null, false); };
    ligarAcoes({ aoConcluir: () => tabela.ajax.reload(null, false) });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_conta").on("change", () => { preencherCartoes($("#filtro_conta").val()); recarregar(); });
    $("#filtro_cartao, #filtro_situacao, #filtro_inicial, #filtro_final").on("change", recarregar);
    $("#filtro_periodo").on("change", () => { if ($("#filtro_inicial").val() || $("#filtro_final").val()) recarregar(); });
    $("#btnLimparFiltros").on("click", () => { aplicarCampos(PADRAO); recarregar(); $("#filtro_texto").trigger("focus"); });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const texto = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "");
        const filtros = Object.fromEntries(Object.entries(lerCampos()).filter(([, v]) => v !== ""));
        const params = new URLSearchParams({ ...filtros, ordem: ORDENACAO[coluna] || "codigo", direcao, conta_texto: texto("filtro_conta"), cartao_texto: texto("filtro_cartao") });
        abrirExportacao({ url: `${base()}/financial/card_advances/exportar/${formato}?${params}`, formato, tabela, titulo: "Antecipação de cartões" });
    });

    $("#filtro_texto").trigger("focus");
});
