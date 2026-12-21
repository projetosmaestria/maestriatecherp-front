import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * Cotação de frete na Datafrete (API: POST /datafrete/cotar), comum às telas que cotam:
 *   - datafreteAtiva(): { ativa, empresas, valor_no_frete } (GET /datafrete/ativa, sem spinner; falha = desligada);
 *   - cotarFrete(corpo, { url }): chama a API e trata os avisos (empresa a escolher, campos a corrigir, sem opções);
 *     devolve o resultado da cotação ou null (url: outro endpoint de cotação, ex.: a dos volumes do pedido);
 *   - escolherOpcaoFrete(cotacao): modal com as opções em cartões; devolve a opção escolhida ou null.
 * A opção da transportadora sem vínculo (campo "Código no Datafrete" do fornecedor) aparece, mas não pode ser escolhida.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

let situacao = null;

async function datafreteAtiva() {
    if (situacao) return situacao;
    situacao = (async () => {
        try {
            const r = await fetch(api_url + "/datafrete/ativa", { headers });
            if (!r.ok) return { ativa: false, empresas: [], valor_no_frete: true };
            return await r.json();
        } catch (e) {
            return { ativa: false, empresas: [], valor_no_frete: true };
        }
    })();
    return situacao;
}

async function escolherEmpresa(empresas) {
    const opcoes = {};
    (empresas || []).forEach((e) => { opcoes[e.codigo] = `${e.codigo} - ${e.nome}`; });
    const r = await Swal.fire({
        icon: "question",
        title: "De qual empresa sai a mercadoria?",
        text: "A Datafrete está ativa em mais de uma empresa e a empresa do pedido não tem a integração. Escolha a empresa de origem do frete.",
        input: "select",
        inputOptions: opcoes,
        showCancelButton: true,
        confirmButtonText: "Cotar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
    });
    return r.isConfirmed ? Number(r.value) : null;
}

/** Cota o frete; corpo como o POST /datafrete/cotar. Devolve a cotação ou null (o aviso já foi mostrado). */
async function cotarFrete(corpo, { url = "/datafrete/cotar" } = {}) {
    let resultado = await api_requisicao("POST", url, corpo);
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.codigo === "escolher_empresa") {
        const empresa = await escolherEmpresa(resultado.dados.empresas);
        if (!empresa) return null;
        resultado = await api_requisicao("POST", url, { ...corpo, empresa_escolhida: empresa });
    }
    if (resultado.ok) return resultado.dados;
    const d = resultado.dados || {};
    if (resultado.status === 422 && Array.isArray(d.campos) && d.campos.length) {
        await Swal.fire({
            icon: "warning",
            title: "Não foi possível cotar o frete",
            html: `<p class="text-left">Corrija antes de cotar:</p><ul class="text-left small">${d.campos.map((c) => `<li>${escapar(c)}</li>`).join("")}</ul>`,
            confirmButtonColor: "#375265",
        });
        return null;
    }
    if ([404, 409, 502, 503].includes(resultado.status) && resultado.mensagem) {
        await Swal.fire({ icon: "warning", title: "Cotação de frete", text: resultado.mensagem, confirmButtonColor: "#375265" });
        return null;
    }
    await avisarErroApi(resultado, "Não foi possível cotar o frete");
    return null;
}

function cartao(o, indice) {
    const vinculada = !!o.transportadora;
    const titulo = vinculada ? `${o.transportadora.codigo} - ${o.transportadora.nome}` : (o.transportador || "Transportadora");
    const detalhes = [
        o.tipo_texto ? `<span><i class="fas fa-truck" aria-hidden="true"></i>${escapar(o.tipo_texto)}</span>` : "",
        `<span><i class="far fa-clock" aria-hidden="true"></i>${escapar(o.prazo)} dia(s)</span>`,
        o.previsao ? `<span><i class="far fa-calendar" aria-hidden="true"></i>Previsão ${escapar(dataBr(o.previsao))}</span>` : "",
        o.cnpj ? `<span><i class="far fa-id-card" aria-hidden="true"></i>${escapar(o.cnpj)}</span>` : "",
    ].join("");
    const aviso = vinculada ? ""
        : `<div class="modal-busca-subtitulo text-danger"><i class="fas fa-unlink mr-1" aria-hidden="true"></i>Sem fornecedor com o código ${escapar(o.cod_tabela)} no campo "Código no Datafrete" (Cadastros &gt; Fornecedores): não pode ser escolhida.</div>`;
    return `
        <li class="modal-busca-item${vinculada ? "" : " text-muted"}" role="option" data-indice="${indice}" aria-disabled="${!vinculada}" tabindex="${vinculada ? 0 : -1}" style="${vinculada ? "" : "cursor:not-allowed;opacity:.75"}">
            <div class="modal-busca-dados">
                <div class="modal-busca-titulo">${escapar(titulo)}</div>
                ${o.descricao ? `<div class="modal-busca-subtitulo">${escapar(o.descricao)}${vinculada && o.transportador ? ` · ${escapar(o.transportador)}` : ""}</div>` : ""}
                <div class="modal-busca-detalhes">${detalhes}</div>
                ${aviso}
            </div>
            <div class="modal-busca-lateral"><strong class="grid-numero" style="font-size:1.05rem">${escapar(moeda(o.valor))}</strong></div>
        </li>`;
}

/** Modal com as opções da cotação; devolve a opção escolhida (com transportadora) ou null. */
function escolherOpcaoFrete(cotacao) {
    return new Promise((resolver) => {
        $("#modal-datafrete-opcoes").remove();
        const opcoes = cotacao.opcoes || [];
        const html = `
            <div class="modal fade modal-busca" id="modal-datafrete-opcoes" tabindex="-1" role="dialog" aria-labelledby="modal_datafrete_titulo" aria-hidden="true">
                <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title" id="modal_datafrete_titulo">Opções de frete (Datafrete)</h5>
                            <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                        </div>
                        <div class="modal-busca-campo">
                            <small class="text-muted">Cotação nº ${escapar(cotacao.id_cotacao)} · saindo de ${escapar(cotacao.empresa ? cotacao.empresa.nome : "")}
                                · ordem: ${cotacao.ordem === "MENOR_PRAZO" ? "menor prazo" : "menor valor"} · ${opcoes.length} opção(ões)</small>
                            ${cotacao.aviso ? `<div class="campo-alerta mt-1">${escapar(cotacao.aviso)}</div>` : ""}
                        </div>
                        <div class="modal-body p-0">
                            <ul class="modal-busca-lista" role="listbox">${opcoes.map(cartao).join("")}</ul>
                        </div>
                    </div>
                </div>
            </div>`;
        $("body").append(html);
        const $modal = $("#modal-datafrete-opcoes");
        let escolhida = null;
        const escolher = (el) => {
            const o = opcoes[Number($(el).data("indice"))];
            if (!o || !o.transportadora) return;
            escolhida = o;
            $modal.modal("hide");
        };
        $modal.on("click", ".modal-busca-item", function () { escolher(this); });
        $modal.on("keydown", ".modal-busca-item", function (e) { if (e.key === "Enter") escolher(this); });
        $modal.on("shown.bs.modal", () => $modal.find('.modal-busca-item[aria-disabled="false"]').first().trigger("focus"));
        $modal.on("hidden.bs.modal", () => {
            $modal.remove();
            if ($(".modal.show").length) $("body").addClass("modal-open");
            resolver(escolhida);
        });
        $modal.modal("show");
    });
}

export { datafreteAtiva, cotarFrete, escolherOpcaoFrete, moeda as moedaDatafrete, dataBr as dataDatafrete };
