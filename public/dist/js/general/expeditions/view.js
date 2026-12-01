import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "./utils/acoes.js";
import { seloSituacao } from "./utils/listagem.js";
import { moeda, num, dataBr } from "./utils/detalhe.js";

/*
 * Tela da expedição (Ver): dados da entrega, resumo, as notas na ordem de entrega (com a situação da NF-e e da
 * expedição da nota) e as ações que a situação permite: alterar, entregar, voltar a aguardar, romaneio, roteirização,
 * etiquetas e excluir.
 */

let expedicao = null;
const $tela = () => $(".tela").first();
const AJUDA = {
    A: "Aguardando entrega: dá para alterar as notas e a ordem de entrega. Depois da entrega, use Mais ações > Entregue.",
    E: "Entregue: a expedição não pode ser alterada nem excluída. Para mudar, volte para \"Aguardando entrega\".",
};
const EXPEDICAO_NOTA = { N: "Não expedida", P: "Parcial", I: "Integral" };

function desenharDados(d) {
    const item = (rotulo, valor, classe = "col-12 col-md-6") => (valor ? `<dt class="${classe}">${rotulo}</dt><dd class="${classe}">${valor}</dd>` : "");
    $("#dados_expedicao").html([
        item("Responsável", escapar(d.texto_responsavel)), item("Cadastro", dataBr(d.cadastro)),
        item("Transportadora", escapar(d.texto_transportadora)), item("Veículo", escapar(d.texto_veiculo)), item("Vendedor", escapar(d.texto_vendedor)),
        item("Característica de peso", d.caracteristica_peso ? escapar(d.texto_caracteristica_peso) : ""),
        item("Característica de volume", d.caracteristica_volume ? escapar(d.texto_caracteristica_volume) : ""),
    ].join(""));
    $("#numeros_expedicao").html(`
        <div><span class="small text-muted">Notas</span><b>${d.qtd_notas}</b></div>
        <div><span class="small text-muted">Total</span><b>${moeda(d.total)}</b></div>
        <div><span class="small text-muted">Peso líquido</span><b>${num(d.peso)} kg</b></div>`);
    $("#ajuda_situacao").text(AJUDA[d.situacao] || "");
}

function desenharNotas(d) {
    if (!d.notas.length) { $("#lista_notas").html('<tr><td colspan="10" class="text-muted small">Nenhuma nota na expedição.</td></tr>'); return; }
    $("#lista_notas").html(d.notas.map((n) => {
        const extra = [n.cidade, [n.regiao, n.subregiao].filter(Boolean).join(" · ")].filter(Boolean).map((x) => `<div class="small text-muted">${escapar(x)}</div>`).join("");
        return `<tr><td class="grid-numero">${n.sequencia || ""}</td><td class="small text-nowrap">${escapar(n.empresa)}</td><td class="grid-numero text-nowrap">${escapar(n.numero)}</td>
            <td class="text-nowrap">${dataBr(n.emissao)}</td><td class="grid-numero">${n.pedido || ""}</td><td>${escapar(n.cliente)}${extra}</td><td class="small">${escapar(n.texto_situacao_nfe)}</td>
            <td class="small">${escapar(EXPEDICAO_NOTA[n.expedicao_nota] || "")}</td><td class="text-right grid-numero">${num(n.peso)}</td><td class="text-right grid-numero">${num(n.total)}</td></tr>`;
    }).join(""));
}

async function carregar() {
    const r = await api_requisicao("GET", `/expedicoes/${$tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Expedição não encontrada." }, "Expedição não disponível");
        location.href = `${base()}/general/expeditions`;
        return false;
    }
    expedicao = r.dados;
    $("#titulo_codigo").text(`nº ${expedicao.codigo}`);
    $("#selos_expedicao").html(seloSituacao(expedicao));
    desenharDados(expedicao);
    desenharNotas(expedicao);
    $("#menu_expedicao").html(menuAcoes(expedicao));
    $("#btn_alterar").toggleClass("d-none", !expedicao.acoes.includes("alterar"));
    return true;
}

$(async function () {
    if (!await carregar()) return;
    iniciarHistorico({ tabela: "expedicoes", registroId: expedicao.historico_id });
    ligarAcoes({ registro: () => expedicao, aoConcluir: ({ excluido } = {}) => (excluido ? (location.href = `${base()}/general/expeditions`) : carregar()) });
    $("#btn_imprimir").on("click", () => window.open(`${base()}/general/expeditions/imprimir/${expedicao.codigo}`, "_blank"));
});
