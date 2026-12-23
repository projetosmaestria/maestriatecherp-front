import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, janela, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Situação da SEFAZ: mostra se o serviço que recebe a NF-e e a NFC-e está no ar para uma empresa (desktop: "Verificar status dos Web
 * Services"). Só consulta. Aberta pelo cabeçalho do Gerenciador, pelo "Mais ações" da nota e pelo card "Documento fiscal" (033.20).
 * API: GET /sysnf/sefaz/situacao?filial= (api/docs/sysnf/situacao_sefaz.md). A empresa sem o SysNF recebe a orientação de ativá-lo.
 */

const SELOS = {
    operando: ["success", "fa-check-circle"], paralisada: ["danger", "fa-times-circle"], recusada: ["warning", "fa-exclamation-circle"],
    sem_resposta: ["warning", "fa-exclamation-circle"], nao_consultada: ["secondary", "fa-minus-circle"],
};
const AMBIENTES = { producao: "Produção", homologacao: "Homologação (testes)" };

function dataHora(valor) {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? String(valor || "") : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function cartao(d) {
    const [cor, icone] = SELOS[d.situacao] || SELOS.nao_consultada;
    const linhas = [
        ["Ambiente", AMBIENTES[d.ambiente] || d.ambiente],
        ["Previsão de volta", d.situacao !== "operando" && d.previsao_retorno && dataHora(d.previsao_retorno)],
        ["Aviso da SEFAZ", d.observacao],
        ["Resposta recebida", d.motivo && `${d.cstat ? `${d.cstat} - ` : ""}${d.motivo}`],
        ["Consultado em", dataHora(d.consultado_em)],
    ].filter(([, v]) => v);
    return `<div class="card mb-3" data-documento="${escapar(d.tipo)}"><div class="card-body py-3">
        <div class="d-flex justify-content-between align-items-center mb-2"><strong>${escapar(d.nome)}</strong>
            <span class="badge badge-${cor}"><i class="fas ${icone} mr-1" aria-hidden="true"></i>${escapar(d.situacao_texto)}</span></div>
        <p class="mb-2">${escapar(d.mensagem)}</p>
        <dl class="row small mb-0">${linhas.map(([r, v]) => `<dt class="col-5 col-sm-4 font-weight-normal text-muted">${r}</dt><dd class="col-7 col-sm-8 mb-1">${escapar(v)}</dd>`).join("")}</dl>
    </div></div>`;
}

function desenhar($m, d) {
    const varias = d.empresas.length > 1;
    $m.find(".modal-body").html(`
        ${varias ? `<div class="form-group"><label for="sefaz_empresa">Empresa</label><select id="sefaz_empresa" class="form-control">${d.empresas.map((e) => `<option value="${e.filial}"${e.filial === d.filial ? " selected" : ""}>${escapar(`${e.filial} - ${e.nome}${e.uf ? ` (${e.uf})` : ""}`)}</option>`).join("")}</select></div>` : ""}
        <div id="sefaz_resultado" aria-live="polite">${d.usa_sysnf ? d.documentos.map(cartao).join("") : `<div class="alert alert-info">${escapar(d.mensagem)}</div>`}</div>
        <p class="small text-muted mb-0">A NFS-e não passa pela SEFAZ: ela é recebida pela prefeitura ou pelo portal nacional.${d.usa_sysnf ? " A resposta da SEFAZ vale por 1 minuto; antes disso, a nova consulta mostra a mesma." : ""}</p>`);
    $m.find(".modal-header .grid-subtitulo").text(varias ? "" : `${d.empresa}${d.uf ? ` (${d.uf})` : ""}`);
    $m.find("#btnConsultarSefaz").toggleClass("d-none", !d.usa_sysnf);
}

/** Abre a janela e consulta. Sem `filial`, a API escolhe a primeira empresa liberada que usa o SysNF. */
export async function abrirSituacaoSefaz(filial) {
    const $m = janela("Situação da SEFAZ", "", "modal-md");
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary d-none" id="btnConsultarSefaz"><i class="fas fa-sync-alt mr-1"></i> Consultar de novo</button>');
    let pedido = 0; // só a última consulta desenha (troca rápida de empresa)
    let atual = filial;
    let desenhado = false;

    async function consultar() {
        const numero = ++pedido;
        const $botao = $m.find("#btnConsultarSefaz").prop("disabled", true);
        const espera = '<div class="text-muted py-3"><span class="spinner-border spinner-border-sm mr-2"></span>Consultando a SEFAZ…</div>';
        if (desenhado) $m.find("#sefaz_resultado").html(espera);
        else $m.find(".modal-body").html(espera);
        const r = await api_requisicao("GET", `/sysnf/sefaz/situacao${atual ? `?filial=${encodeURIComponent(atual)}` : ""}`);
        if (numero !== pedido) return;
        $botao.prop("disabled", false);
        if (!r.ok) {
            if (!desenhado) falhou($m, r);
            else $m.find("#sefaz_resultado").html(`<div class="alert alert-warning">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível consultar agora. Tente novamente.")}</div>`);
            $botao.removeClass("d-none");
            return;
        }
        atual = r.dados.filial;
        desenhado = true;
        desenhar($m, r.dados);
    }
    $m.on("click", "#btnConsultarSefaz", consultar);
    $m.on("change", "#sefaz_empresa", function () { atual = $(this).val(); consultar(); });
    await consultar();
}
