import { api_requisicao } from "../../helpers/api/requisicao.js";
import { Impostos, presencaNfe } from "./impostos.js";

/*
 * Campos fiscais do orçamento/pedido/OS (computador e celular), etapa 6D do cálculo de impostos
 * (api/docs/fiscal/08_etapa6_proposta.md, decisões 4 a 6, 8 e 10):
 * - Transação: lista de GET /pedidos_venda/transacoes?filial= (saída para cliente, ativas, liberadas ao vendedor como
 *   no desktop; supervisor vê todas). Com a transação padrão da empresa preenchida (Empresas > Parâmetros da empresa >
 *   Vendas) o campo fica oculto e vale ela; na edição, vale a gravada no pedido.
 * - Consumidor final: padrão do cadastro do cliente.
 * - Presença: código da NF-e (o desktop grava o índice do combo: 6 = 9 "outros").
 * Qualquer troca recalcula os impostos (POST /fiscal/impostos).
 *
 * Marcação esperada na view: select#transacao dentro de #grupo_transacao (com .ajuda#transacao_ajuda), inputs ocultos
 * #transacao_parametro, #transacao_gravada e #filial_gravada, select#consumidor_final (S/N) e select#indicador_presenca.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let filialCarregada = null;
let carregando = null;

function ajuda(texto, alerta = false) {
    $("#transacao_ajuda").html(texto || "").toggleClass("text-danger", !!alerta);
}

/** Carrega a lista de transações da empresa da tela (uma vez por empresa) e ajusta o campo. */
async function carregarTransacoes(forcar = false) {
    const filial = String($("#filial_id").val() || "");
    // Pedido aprovado (só dados gerais): a transação fica a gravada, bloqueada como os demais campos fiscais
    if (!$("#transacao").length || $("#modo_edicao").val() === "dados_gerais") return;
    if (!filial) {
        $("#transacao_parametro").val("");
        $("#grupo_transacao").addClass("d-none");
        filialCarregada = null;
        return;
    }
    if (!forcar && filial === filialCarregada) return carregando;
    filialCarregada = filial;
    carregando = (async () => {
        const r = await api_requisicao("GET", `/pedidos_venda/transacoes?filial=${encodeURIComponent(filial)}`);
        if (String($("#filial_id").val() || "") !== filial) return; // trocou de empresa enquanto carregava
        const $sel = $("#transacao");
        const gravada = Number($("#transacao_gravada").val()) || 0;
        const mesmaEmpresa = String($("#filial_gravada").val() || "") === filial;
        const atual = Number($sel.val()) || (mesmaEmpresa ? gravada : 0);
        $("#grupo_transacao").removeClass("d-none");

        if (!r.ok || !r.dados) {
            $("#transacao_parametro").val("");
            $sel.html('<option value="">Sem transação</option>');
            ajuda(r.status === 404
                ? "Empresa não liberada para você em Colaboradores &gt; Liberação de filial."
                : "Não foi possível carregar as transações agora. Tente de novo em instantes.", true);
            Impostos();
            return;
        }
        const { parametro, transacoes = [], restrita_ao_vendedor: restrita } = r.dados;
        const codigoParametro = parametro && Number(parametro.codigo) > 0 ? Number(parametro.codigo) : 0;
        $("#transacao_parametro").val(codigoParametro || "");

        // Com a transação padrão da empresa o campo some (vale ela). Pedido já gravado com outra transação: mostra a
        // gravada, sem trocar (a API mantém a transação gravada na edição).
        const editando = !!$("#codigo").val() && mesmaEmpresa && gravada > 0;
        if (codigoParametro && !(editando && gravada !== codigoParametro)) {
            $sel.html(`<option value="">${escapar(`${codigoParametro} - ${parametro.nome || ""}`)}</option>`);
            $("#grupo_transacao").addClass("d-none");
            ajuda("");
            Impostos();
            return;
        }

        const opcoes = transacoes.map((t) => ({ codigo: Number(t.codigo), texto: `${t.codigo} - ${t.nome}${t.tributa === false ? " (não calcula tributos)" : ""}` }));
        if (atual && !opcoes.some((o) => o.codigo === atual)) {
            opcoes.unshift({ codigo: atual, texto: `${atual} - ${$("#transacao_gravada").data("nome") || "transação gravada no pedido"} (gravada)` });
        }
        $sel.html(`<option value="">Sem transação (escolha antes de finalizar)</option>`
            + opcoes.map((o) => `<option value="${o.codigo}" ${o.codigo === atual ? "selected" : ""}>${escapar(o.texto)}</option>`).join(""));
        $sel.prop("disabled", !!codigoParametro);
        if (codigoParametro) {
            ajuda("Pedido gravado com esta transação: ela é mantida na alteração, mesmo com a transação padrão da empresa preenchida.");
        } else if (!transacoes.length && restrita) {
            ajuda("Nenhuma transação de venda liberada para você. Peça a liberação no SAX desktop (Colaboradores, botão direito, Transações...).", true);
        } else {
            ajuda("Define o CFOP e as regras dos impostos. Obrigatória para finalizar (virar pedido).");
        }
        Impostos();
    })();
    return carregando;
}

/** Consumidor final do cadastro do cliente (S/N), usado ao escolher o cliente. */
function consumidorDoCliente(cliente) {
    if (!cliente || !$("#consumidor_final").length) return;
    const cf = String(cliente.consumidor_final || "").trim().toUpperCase();
    $("#consumidor_final").val(cf === "S" ? "S" : "N");
}

/** Grava no select de presença o valor do cadastro (índice do desktop → código da NF-e). */
function definirPresenca(valor) {
    const nfe = presencaNfe(valor);
    if (nfe !== null) $("#indicador_presenca").val(String(nfe));
}

/** Campos que mudam o cálculo: recalcula ao trocar. Chamar uma vez, no carregamento da tela. */
function iniciarCamposFiscais() {
    const campos = "#transacao, #consumidor_final, #indicador_presenca, #frete, #valor_frete, #valor_seguro, #outras_despesas, "
        + "#desconto_produto, #desconto_servico, #adic_financeiro, #tributos, #subtr_inss, #subtr_irff";
    $(document).on("change", campos, () => Impostos());
    carregarTransacoes();
}

/** Corpo fiscal da gravação (POST/PUT /pedidos_venda): transação escolhida, consumidor final e presença (NF-e). */
function camposFiscaisGravacao() {
    const corpo = {};
    if ($("#transacao").length && !$("#transacao").prop("disabled")) corpo.transacao = $("#transacao").val() || "";
    const cf = $("#consumidor_final").val();
    if (cf === "S" || cf === "N") corpo.consumidor_final = cf;
    const presenca = presencaNfe($("#indicador_presenca").val());
    if (presenca !== null) corpo.indicador_presenca = presenca;
    return corpo;
}

/** Para "Salvar e finalizar": sem transação (e sem a padrão da empresa) a API responde 422; avisa antes. */
function faltaTransacaoParaFinalizar() {
    if (!$("#transacao").length) return false;
    if (Number($("#transacao_parametro").val()) > 0) return false;
    if (Number($("#transacao").val()) > 0) return false;
    const gravada = Number($("#transacao_gravada").val()) || 0;
    return !(gravada > 0 && $("#codigo").val() && String($("#filial_gravada").val() || "") === String($("#filial_id").val() || ""));
}

export { iniciarCamposFiscais, carregarTransacoes, consumidorDoCliente, definirPresenca, camposFiscaisGravacao, faltaTransacaoParaFinalizar };
