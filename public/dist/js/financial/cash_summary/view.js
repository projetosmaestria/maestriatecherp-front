import { api_requisicao } from "../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { itensMenu, ligarAcoesCaixa, lembrar } from "./utils/acoes.js";
import { seloSituacao, dataHora, htmlSaldos, htmlSecoes } from "./utils/comum.js";

/*
 * Visualização da sessão de caixa (Resumo de caixa/balcão > Ver): saldos calculados na hora, dados da sessão, as seções
 * recolhíveis (recebimentos com os detalhes da baixa, pagamentos, lançamentos, cheques, cartões e faturamentos), o
 * histórico de alterações (tabela mov_caixa) e o menu de ações (GET /caixa_balcao/:id com acoes{}).
 */

const sessao = String($(".tela").data("sessao"));
let historicoIniciado = false;
const linha = (rotulo, valor) => `<div class="col-6 col-md-4 col-xl-3 mb-3"><div class="text-muted small">${rotulo}</div><div>${valor || "—"}</div></div>`;

async function carregar() {
    const r = await api_requisicao("GET", `/caixa_balcao/${encodeURIComponent(sessao)}`);
    if (!r.ok) {
        $("#caixa_saldos").html("");
        $("#caixa_erro").removeClass("d-none").html(r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o caixa agora. Volte e tente novamente."));
        return;
    }
    const d = r.dados;
    const s = d.sessao;
    lembrar({ ...s, saldos: d.saldos });
    document.title = `${s.caixa_nome} · sessão ${s.id}`;
    $("#caixa_titulo").html(`${escapar(s.caixa_nome || "Caixa")} <small class="text-muted">sessão ${escapar(s.id)}</small>`);
    $("#caixa_subtitulo").html(`${escapar(s.operador_nome || "")} · ${seloSituacao(s.situacao)}`);
    $("#caixa_saldos").html(htmlSaldos(d.saldos, d.saldo_total, { todos: true, kpis: true, transferido: d.transferido_encerramento, antes: d.dinheiro_antes_encerramento }));
    const c = d.contagens || {};
    $("#caixa_dados").html(`<div class="row">
        ${linha("Caixa", `${escapar(s.caixa)} - ${escapar(s.caixa_nome)}`)}
        ${linha("Operador", escapar(s.operador_nome))}
        ${linha("Situação", seloSituacao(s.situacao))}
        ${linha("Empresa (filial)", escapar(s.filial))}
        ${linha("Abertura", dataHora(s.data_abertura, s.hora_abertura))}
        ${linha("Fechamento", (s.situacao !== "A" && dataHora(s.data_fechamento, s.hora_fechamento)) || '<span class="text-muted">em aberto</span>')}
        ${linha("Encerramento", dataHora(s.data_encerramento, s.hora_encerramento))}
        ${linha("A prazo (em aberto)", Number(c.saldo_a_prazo) ? moeda(c.saldo_a_prazo) : "")}
    </div>`);
    const estado = {};
    $("#caixa_secoes .collapse.show").each(function () { estado[this.id] = true; });
    $("#caixa_secoes").html(htmlSecoes(d, { prefixo: "cx", abrirRecebimentos: !Object.keys(estado).length }));
    Object.keys(estado).forEach((id) => $(`#${id}`).addClass("show").prev().find("a").attr("aria-expanded", "true"));
    $("#menu_acoes_caixa").html(itensMenu({ ...s, codigo: s.codigo }, d.acoes || {}));
    $("#btnMaisAcoesCaixa").prop("disabled", false);
    // O log de auditoria guarda o código da sessão (s.id), não o código da URL
    if (!historicoIniciado) { historicoIniciado = true; iniciarHistorico({ tabela: "mov_caixa", registroId: s.id }); }
}

$(function () {
    ligarAcoesCaixa({
        aoAlterar: carregar,
        aoExcluir: () => { location.href = `${window.base_url || ""}/financial/cash_summary`; },
    });
    carregar();
});
