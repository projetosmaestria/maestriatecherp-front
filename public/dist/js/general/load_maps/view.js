import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "./utils/acoes.js";
import { seloSituacao } from "./utils/listagem.js";
import { moeda, num, dataBr } from "./utils/detalhe.js";

/*
 * Tela do mapa de carga (Ver): dados da entrega, resumo, os pedidos na ordem de entrega e a impressão (Visualizar/
 * imprimir do desktop: Detalhado ou Simples), com as ações que a situação do mapa permite.
 */

let mapa = null;
const $tela = () => $(".tela").first();
const AJUDA = {
    A: "Aguardando entrega: dá para alterar os pedidos e a ordem de entrega. Depois da entrega, marque como entregue.",
    E: "Entregue: o mapa não pode ser alterado nem excluído. Para mudar, volte para \"Aguardando entrega\".",
};

function desenharDados(d) {
    const item = (rotulo, valor, classe = "col-12 col-md-6") => (valor ? `<dt class="${classe}">${rotulo}</dt><dd class="${classe}">${valor}</dd>` : "");
    $("#dados_mapa").html([
        item("Responsável", escapar(d.texto_responsavel)), item("Cadastro", dataBr(d.cadastro)),
        item("Transportadora", escapar(d.texto_transportadora)), item("Veículo", escapar(d.texto_veiculo)), item("Vendedor", escapar(d.texto_vendedor)),
        item("Característica de peso", d.caracteristica_peso ? escapar(d.texto_caracteristica_peso) : ""),
        item("Característica de volume", d.caracteristica_volume ? escapar(d.texto_caracteristica_volume) : ""),
        d.observacao ? `<dt class="col-12">Observação</dt><dd class="col-12" style="white-space: pre-line">${escapar(d.observacao)}</dd>` : "",
    ].join(""));
    $("#numeros_mapa").html(`
        <div><span class="small text-muted">Pedidos</span><b>${d.qtd_pedidos}</b></div>
        <div><span class="small text-muted">Total</span><b>${moeda(d.total)}</b></div>
        <div><span class="small text-muted">Peso líquido</span><b>${num(d.peso)} kg</b></div>
        <div><span class="small text-muted">Volume</span><b>${num(d.volume)}</b></div>`);
    $("#ajuda_situacao").text(AJUDA[d.situacao] || "");
}

function desenharPedidos(d) {
    if (!d.pedidos.length) { $("#lista_pedidos").html('<tr><td colspan="9" class="text-muted small">Nenhum pedido no mapa.</td></tr>'); return; }
    $("#lista_pedidos").html(d.pedidos.map((p) => {
        const extra = [p.endereco, [p.regiao, p.subregiao].filter(Boolean).join(" · ")].filter(Boolean).map((x) => `<div class="small text-muted">${escapar(x)}</div>`).join("");
        return `<tr><td class="grid-numero">${p.sequencia || ""}</td><td class="small text-nowrap">${escapar(p.empresa)}</td><td class="grid-numero">${escapar(p.codigo)}</td>
            <td class="text-nowrap">${dataBr(p.data)}</td><td>${escapar(p.cliente)}${extra}</td><td class="small">${escapar(p.texto_situacao)}</td>
            <td class="text-right grid-numero">${num(p.peso)}</td><td class="text-right grid-numero">${num(p.volume)}</td><td class="text-right grid-numero">${num(p.total)}</td></tr>`;
    }).join(""));
}

/* ---------- impressão ---------- */

function abrirImpressao() {
    $("#modal_imprimir").modal("show");
    $("#imp_modelo").trigger("change");
}

function gerarImpressao() {
    const sim = (id) => ($(id).is(":checked") ? "S" : "N");
    const params = new URLSearchParams({
        modelo: $("#imp_modelo").val(), endereco_cliente: sim("#imp_endereco_cliente"), endereco_transportadora: sim("#imp_endereco_transportadora"), ordenar_sequencia: sim("#imp_ordenar_sequencia"),
    });
    window.open(`${base()}/general/load_maps/imprimir/${mapa.codigo}?${params}`, "_blank");
    $("#modal_imprimir").modal("hide");
}

/* ---------- tela ---------- */

async function carregar() {
    const r = await api_requisicao("GET", `/mapa_carga/${$tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Mapa de carga não encontrado." }, "Mapa de carga não disponível");
        location.href = `${base()}/general/load_maps`;
        return false;
    }
    mapa = r.dados;
    $("#titulo_codigo").text(`nº ${mapa.codigo}`);
    $("#selos_mapa").html(seloSituacao(mapa));
    desenharDados(mapa);
    desenharPedidos(mapa);
    $("#menu_mapa").html(menuAcoes(mapa));
    $("#btn_alterar").toggleClass("d-none", !mapa.acoes.includes("alterar"));
    return true;
}

$(async function () {
    if (!await carregar()) return;
    iniciarHistorico({ tabela: "mapa_carga", registroId: mapa.historico_id });
    ligarAcoes({
        registro: () => mapa, imprimir: abrirImpressao,
        aoConcluir: ({ excluido } = {}) => (excluido ? (location.href = `${base()}/general/load_maps`) : carregar()),
    });
    $("#btn_imprimir").on("click", abrirImpressao);
    $("#imp_modelo").on("change", function () { $("#grupo_opcoes_detalhado").toggle($(this).val() === "detalhado"); });
    $("#btn_gerar_impressao").on("click", gerarImpressao);
    // Ação pedida pela listagem (?acao=imprimir)
    if (new URLSearchParams(location.search).get("acao") === "imprimir") abrirImpressao();
});
