import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, qtd, dataBr, tabela, cartao, base } from "../../helpers/acoes_registro.js";
import { API, apurar, fechar, reabrir, enviar, exportarSaldos, mesBr } from "./utils/acoes.js";
import { blocosResumo, bloco } from "./utils/detalhe.js";
import { seloSituacao } from "./utils/listagem.js";

/* Uma apuração do estoque do bloco K: resumo, avisos, correções de meses já transmitidos, saldos e o histórico. */

const URL_API = () => `${API}/${encodeURIComponent($("#id").val())}`;
const LIMITE = 50;
const semPermissao = (el) => el.hasAttribute("data-sem-permissao");
let registro = null;
let totalSaldos = 0;
let pedidoSaldos = 0;

/** Lista em tabela e, no celular, em cartões (sem rolagem lateral). Com offset, acrescenta ao fim. */
function mostrarLista(sel, { cabecalho, linhas, cartoes, vazio, offset = 0 }) {
    if (offset) {
        $(sel).find("tbody").append(linhas.join(""));
        $(sel).find(".lista-cartoes").append(cartoes.join(""));
        return;
    }
    $(sel).html(linhas.length ? `<div class="d-none d-md-block">${tabela(cabecalho, linhas, vazio)}</div><div class="lista-cartoes d-md-none">${cartoes.join("")}</div>` : tabela(cabecalho, [], vazio));
}
const consultar = (url, parametros = {}) => api_requisicao("GET", `${URL_API()}${url}?${new URLSearchParams(parametros)}`, null, { silencioso: true });
const quantidade = (v, unidade) => `<span class="text-nowrap grid-numero${v < 0 ? " text-danger" : ""}">${qtd(v, 3)} ${escapar(unidade)}</span>`;
const produto = (l) => `<div class="grid-titulo"><a href="${base()}/general/products/view/${l.produto}" target="_blank" rel="noopener">${escapar(l.produto_nome)}</a></div><div class="grid-subtitulo">Código ${l.produto} · ${escapar(l.tipo_item)} ${escapar(l.tipo_item_nome)}</div>`;
const local = (l) => `${escapar(l.tipo_estoque_nome)}${l.participante ? `<div class="grid-subtitulo">${escapar(l.participante_nome || l.participante)}</div>` : ""}`;

/* ---------------- resumo */
function desenharResumo() {
    const r = registro;
    const fechada = r.situacao === "FECHADA";
    $("#titulo_mes").text(mesBr(r.periodo));
    $("#subtitulo_apuracao").text(`${r.empresa} · estoque de ${dataBr(r.data_estoque)}`);
    $("#selo_situacao").html(seloSituacao(r));
    $("#avisos_apuracao").html(r.avisos.map((a) => `<div class="alert alert-warning py-2"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join(""));
    $("#resumo_apuracao").html(blocosResumo(r).map(([t, html]) => `<div class="col-12 col-md-6 col-xl-3">${bloco(t, html)}</div>`).join(""));
    $("#btnApurarDeNovo").prop("disabled", fechada).attr("title", fechada ? "O mês está fechado. Reabra para apurar de novo." : "Refaz os saldos com os movimentos atuais");
    $("#btnFechar").prop("disabled", false).html(fechada ? '<i class="fas fa-lock-open mr-1"></i> Reabrir o mês' : '<i class="fas fa-lock mr-1"></i> Fechar o mês');
}

/* ---------------- saldos */
const filtrosSaldos = () => Object.fromEntries(Object.entries({ texto: $("#saldo_texto").val().trim(), situacao: $("#saldo_situacao").val(), tipo_estoque: $("#saldo_estoque").val(), tipo_item: $("#saldo_item").val() }).filter(([, v]) => v));

async function carregarSaldos(offset = 0) {
    const pedido = ++pedidoSaldos; // só a resposta do último filtro vale
    const r = await consultar("/saldos", { ...filtrosSaldos(), offset, limit: LIMITE });
    if (pedido !== pedidoSaldos) return;
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os saldos"); return; }
    const { total, data } = r.dados;
    totalSaldos = total;
    const fora = '<span class="badge badge-warning">Fora do arquivo</span>';
    mostrarLista("#lista_saldos", {
        cabecalho: [["Produto"], ["Onde está"], ["Quantidade", true]], offset,
        linhas: data.map((l) => `<tr><td>${produto(l)}</td><td>${local(l)}</td><td class="text-right">${quantidade(l.quantidade, l.unidade)}${l.no_arquivo ? "" : `<div>${fora}</div>`}</td></tr>`),
        cartoes: data.map((l) => cartao(`<div style="flex:1 1 0;min-width:0">${produto(l)}</div><div>${quantidade(l.quantidade, l.unidade)}</div>`, `<div class="small">${local(l)}</div>${l.no_arquivo ? "" : fora}`)),
        vazio: Object.keys(filtrosSaldos()).length ? "Nenhum saldo com estes filtros." : "Nenhum produto do bloco K com estoque no fim do mês.",
    });
    $("#resumo_saldos").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "saldo" : "saldos"}`);
    $("#btnMaisSaldos").toggleClass("d-none", offset + data.length >= total).data("offset", offset + data.length);
}

/* ---------------- correções de meses transmitidos */
function escolha(l, sufixo) {
    const aviso = avisoPermissao("apurar");
    const id = `correcao_${sufixo}_${l.codigo}`;
    return `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input correcao" id="${id}" data-codigo="${l.codigo}"${l.incluir === "S" ? " checked" : ""}${registro.situacao === "FECHADA" ? " disabled" : ""}${aviso ? ` data-sem-permissao="${escapar(aviso)}"` : ""}><label class="custom-control-label" for="${id}">${sufixo === "t" ? '&nbsp;<span class="sr-only">No arquivo</span>' : "No arquivo"}</label></div>`;
}

async function carregarCorrecoes(offset = 0) {
    $("#card_correcoes").toggleClass("d-none", !registro.correcoes);
    if (!registro.correcoes) return;
    $("#resumo_correcoes").text(`${registro.correcoes_incluidas} de ${registro.correcoes} no arquivo`);
    $(".btn-todas").prop("disabled", registro.situacao === "FECHADA");
    const r = await consultar("/correcoes", { offset, limit: LIMITE });
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as correções"); return; }
    const { total, data } = r.dados;
    const diferenca = (l) => `<b class="text-nowrap grid-numero">${l.diferenca > 0 ? "+" : ""}${qtd(l.diferenca, 3)} ${escapar(l.unidade)}</b>`;
    mostrarLista("#lista_correcoes", {
        cabecalho: [["Estoque de"], ["Produto"], ["Informado", true], ["Agora", true], ["Correção", true], ["No arquivo"]], offset, vazio: "",
        linhas: data.map((l) => `<tr><td class="text-nowrap">${dataBr(l.data)}</td><td>${produto(l)}<div class="small">${local(l)}</div></td><td class="text-right grid-numero">${qtd(l.informada, 3)}</td><td class="text-right grid-numero">${qtd(l.atual, 3)}</td><td class="text-right">${diferenca(l)}</td><td class="text-nowrap">${escolha(l, "t")}</td></tr>`),
        cartoes: data.map((l) => cartao(`<div style="flex:1 1 0;min-width:0">${produto(l)}</div><div>${diferenca(l)}</div>`, `<div class="small">${dataBr(l.data)} · informado ${qtd(l.informada, 3)}, agora ${qtd(l.atual, 3)}</div><div class="small mb-1">${local(l)}</div>${escolha(l, "c")}`)),
    });
    $("#btnMaisCorrecoes").toggleClass("d-none", offset + data.length >= total).data("offset", offset + data.length);
}

async function incluir(corpo) {
    const r = await enviar("PUT", `${URL_API()}/correcoes`, corpo, "Não foi possível gravar a escolha");
    if (r) toastr["success"](escapar(r.message));
    return r;
}

/* ---------------- página */
/** A página recarrega os dados depois de cada ação: o histórico volta ao início, para trazer o registro novo. */
function prepararHistorico() {
    const $secao = $("#secao_historico");
    $secao.off("show.bs.collapse").collapse("hide").find(".historico-lista").empty();
    $secao.find(".historico-mais").off("click").addClass("d-none");
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    iniciarHistorico({ tabela: "sped_estoque_apuracao", registroId: $("#id").val() });
}

async function carregarResumo() {
    const r = await api_requisicao("GET", URL_API());
    if (!r.ok) {
        await avisarErroApi(r, "Apuração não encontrada");
        location.href = `${base()}/accounting/estoque_sped`;
        return false;
    }
    registro = r.dados;
    desenharResumo();
    prepararHistorico();
    return true;
}

async function carregar() {
    if (await carregarResumo()) await Promise.all([carregarCorrecoes(), carregarSaldos()]);
}

$(async function () {
    await carregar();
    let temporizador = null;
    $("#saldo_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregarSaldos(), 350); });
    $("#saldo_situacao, #saldo_estoque, #saldo_item").on("change", () => carregarSaldos());
    $("#btnMaisSaldos").on("click", function () { carregarSaldos($(this).data("offset")); });
    $("#btnMaisCorrecoes").on("click", function () { carregarCorrecoes($(this).data("offset")); });

    $(document).on("click", ".correcao[data-sem-permissao]", (e) => e.preventDefault());
    $(document).on("change", ".correcao:not([data-sem-permissao])", async function () {
        const incluida = this.checked;
        const codigo = Number($(this).data("codigo"));
        const r = await incluir({ incluir: incluida ? "S" : "N", correcoes: [codigo] });
        if (!r) { this.checked = !incluida; return; }
        $(`.correcao[data-codigo="${codigo}"]`).prop("checked", incluida);
        await carregarResumo();
        $("#resumo_correcoes").text(`${registro.correcoes_incluidas} de ${registro.correcoes} no arquivo`);
    });
    $(".btn-todas").on("click", async function () {
        if (semPermissao(this)) return;
        if (await incluir({ incluir: $(this).data("incluir"), todas: true }) && await carregarResumo()) carregarCorrecoes();
    });
    $("#btnApurarDeNovo").on("click", async function () {
        if (!semPermissao(this) && await apurar(registro)) carregar();
    });
    $("#btnFechar").on("click", async function () {
        if (!semPermissao(this) && await (registro.situacao === "FECHADA" ? reabrir : fechar)(registro)) carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!semPermissao(this)) exportarSaldos(registro, $(this).data("formato"), { filtros: filtrosSaldos(), total: totalSaldos });
    });
});
