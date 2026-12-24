import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar, moeda, dataBr, tabela, cartao, base } from "../../helpers/acoes_registro.js";
import { API, itensMenu, ligarAcoes, baixar, exportarLote, lancamentos, motivoSemArquivo } from "./utils/acoes.js";
import { blocosResumo, bloco, avisosDoLote } from "./utils/detalhe.js";
import { seloSituacao } from "./utils/listagem.js";

/* Um lote do Cordilheira: resumo, avisos, lançamentos que estão nele agora, resumo por conta e histórico. */

const ID = $("#id").val();
const LIMITE = 50;
let registro = null;
let totalLancamentos = 0;
let pedidoLancamentos = 0;

const consultar = (rota, parametros = {}) => api_requisicao("GET", `${API}/${ID}${rota}?${new URLSearchParams(parametros)}`, null, { silencioso: true });
const busca = () => $("#lancamento_texto").val().trim();
const codigo = (c) => (c.cordilheira ? escapar(c.cordilheira) : '<span class="text-danger">sem código</span>');
const conta = (c) => `<div>${escapar([c.cod_contabil, c.nome].filter(Boolean).join(" "))}</div><div class="grid-subtitulo">Cordilheira: ${codigo(c)}</div>`;

function desenharResumo() {
    $("#selo_situacao").html(seloSituacao(registro));
    $("#subtitulo_lote").text(registro.empresa_texto);
    $("#avisos_lote").html(avisosDoLote(registro));
    $("#resumo_lote").html(blocosResumo(registro).map(([t, html]) => `<div class="col-12 col-md-6">${bloco(t, html)}</div>`).join(""));
    $("#menu_lote").html(itensMenu(registro));
    $("#btnBaixar").prop("disabled", !registro.tem_arquivo).attr("title", motivoSemArquivo(registro));
}

const linhaLancamento = (l) => `<tr><td class="grid-numero">${l.id}<div class="grid-subtitulo">${dataBr(l.data)}</div></td><td class="grid-quebra">${conta(l.conta_debito)}</td><td class="grid-quebra">${conta(l.conta_credito)}</td>
    <td class="grid-quebra">${escapar(l.historico)}<div class="grid-subtitulo">${l.historico_codigo ? `Histórico ${escapar(l.historico_codigo)} · ` : ""}Lote contábil ${l.lote_contabil}</div></td><td class="text-right text-nowrap grid-numero">${moeda(l.valor)}</td></tr>`;
const cartaoLancamento = (l) => cartao(`<div><div class="grid-subtitulo">${l.id} · ${dataBr(l.data)} · Lote contábil ${l.lote_contabil}</div>${escapar(l.historico)}</div><div class="grid-numero"><b>${moeda(l.valor)}</b></div>`,
    `<div class="small"><b>Débito</b> ${conta(l.conta_debito)}<b>Crédito</b> ${conta(l.conta_credito)}</div>`);

/** Lista em tabela e, no celular, em cartões (sem rolagem lateral). Com offset, acrescenta ao fim. */
async function carregarLancamentos(offset = 0) {
    const pedido = ++pedidoLancamentos; // só a resposta da última busca vale
    const r = await consultar("/lancamentos", { ...(busca() ? { texto: busca() } : {}), offset, limit: LIMITE });
    if (pedido !== pedidoLancamentos) return;
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os lançamentos"); return; }
    const { total, totais, data } = r.dados;
    totalLancamentos = total;
    const $lista = $("#lista_lancamentos");
    if (offset) {
        $lista.find("tbody").append(data.map(linhaLancamento).join(""));
        $lista.find(".lista-cartoes").append(data.map(cartaoLancamento).join(""));
    } else {
        const vazio = busca() ? "Nenhum lançamento com esta busca." : "O lote não tem mais lançamentos.";
        const grade = tabela([["Número"], ["Conta a débito"], ["Conta a crédito"], ["Histórico"], ["Valor", true]], data.map(linhaLancamento), vazio);
        $lista.html(data.length ? `<div class="d-none d-md-block">${grade}</div><div class="lista-cartoes d-md-none">${data.map(cartaoLancamento).join("")}</div>` : grade);
    }
    $("#resumo_lancamentos").text(`${lancamentos(total)}, ${moeda(totais.valor)}`);
    $("#btnMais").toggleClass("d-none", offset + data.length >= total).data("offset", offset + data.length);
}

async function carregarContas() {
    const r = await consultar("/contas");
    if (!r.ok) { $("#lista_contas").text("Não foi possível carregar o resumo."); return; }
    const contas = r.dados.data;
    const valor = (v) => (v ? moeda(v) : "");
    const linhas = contas.map((c) => `<tr><td class="grid-quebra">${conta(c)}</td><td class="text-right text-nowrap grid-numero">${valor(c.debito)}</td><td class="text-right text-nowrap grid-numero">${valor(c.credito)}</td></tr>`);
    const cartoes = contas.map((c) => cartao(`<div>${conta(c)}</div>`, `<div class="small">${[c.debito ? `Débito ${moeda(c.debito)}` : "", c.credito ? `Crédito ${moeda(c.credito)}` : ""].filter(Boolean).join(" · ")}</div>`));
    const grade = tabela([["Conta"], ["Débito", true], ["Crédito", true]], linhas, "O lote não tem mais lançamentos.");
    $("#lista_contas").removeClass("text-muted").html(contas.length ? `<div class="d-none d-md-block">${grade}</div><div class="d-md-none">${cartoes.join("")}</div>` : grade);
}

/** Depois de cada ação os dados mudam: o histórico volta ao início, para trazer o registro novo. */
function prepararHistorico() {
    const $secao = $("#secao_historico");
    $secao.off("show.bs.collapse").collapse("hide").find(".historico-lista").empty();
    $secao.find(".historico-mais").off("click").addClass("d-none");
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    iniciarHistorico({ tabela: "contabil_lote_exportacao", registroId: ID });
}

const irParaLista = () => { location.href = `${base()}/accounting/cordilheira`; };

async function carregar() {
    const r = await api_requisicao("GET", `${API}/${ID}`);
    if (!r.ok) {
        await avisarErroApi(r, "Lote não encontrado");
        irParaLista();
        return;
    }
    registro = r.dados;
    desenharResumo();
    prepararHistorico();
    if ($("#secao_contas").hasClass("show")) carregarContas();
    else $("#secao_contas").off("show.bs.collapse").one("show.bs.collapse", carregarContas);
    await carregarLancamentos();
}

$(async function () {
    ligarAcoes("body", { registro: () => registro, aoConcluir: (acao) => (acao === "excluir" ? irParaLista() : carregar()) });
    let temporizador = null;
    $("#lancamento_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregarLancamentos(), 350); });
    $("#btnMais").on("click", function () { carregarLancamentos($(this).data("offset")); });
    $("#btnBaixar").on("click", async function () {
        $(this).prop("disabled", true);
        await baixar([registro.codigo]);
        $(this).prop("disabled", false);
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (registro && !this.hasAttribute("data-sem-permissao")) exportarLote(registro, $(this).data("formato"), { texto: busca(), total: totalLancamentos });
    });
    await carregar();
});
