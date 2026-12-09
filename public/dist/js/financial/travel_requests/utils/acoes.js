import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaContaMovimento, textoContaMovimento } from "../../../helpers/buscas/conta_movimento.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";

/*
 * Ações da solicitação de viagem (linha da grid, prévia e cadastro), as da consulta do desktop: Alterar (só
 * aguardando; as demais abrem para consulta), Aprovar (com o pagamento do adiantamento), Rejeitar (com o motivo),
 * Estornar a rejeição e, novo na web, Excluir (aguardando ou rejeitada). Sem a permissão (data-aviso-<ação> na .tela)
 * o item mostra o aviso "Acesso Negado"; a API confere de novo.
 */

const AGUARDANDO = "AGUARDANDO";

/** HTML dos itens do menu para uma solicitação (linha da API). */
export function menuAcoes(r) {
    const aguardando = r.status === AGUARDANDO;
    const naoAguarda = "Só a solicitação que aguarda aprovação pode ser alterada, aprovada ou rejeitada.";
    return itensMenu([
        ["Solicitação", [
            aguardando ? ["alterar", "fa-pen", "Alterar", { permissao: "solicitar" }] : ["ver", "fa-eye", "Ver solicitação", { permissao: "ver" }],
        ]],
        ["Aprovação", [
            ["aprovar", "fa-check", r.solicita_adiantamento === "S" ? "Aprovar e gerar o adiantamento" : "Aprovar", aguardando ? {} : { indisponivel: naoAguarda }],
            ["rejeitar", "fa-times", "Rejeitar", { permissao: "aprovar", ...(aguardando ? {} : { indisponivel: naoAguarda }) }],
            ["estornar", "fa-undo", "Voltar para Aguardando", { permissao: "aprovar", ...(r.status === "REJEITADA" ? {} : { indisponivel: "Só a solicitação rejeitada volta para Aguardando (estorno da rejeição)." }) }],
            ...(r.pagamento ? [["pagamento", "fa-file-invoice-dollar", `Ver o pagamento ${r.pagamento}`, { permissao: "ver" }]] : []),
        ]],
        ["Exclusão", [
            ["excluir", "fa-trash-alt", "Excluir", { permissao: "solicitar", ...(r.status === "APROVADA" ? { indisponivel: "Solicitação aprovada não é excluída." } : {}) }],
        ]],
    ], { atributo: "acao-viagem", codigo: r.codigo });
}

/** Recusas da API: 409/422 com a lista de motivos. */
export function avisarRecusa(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![409, 422].includes(r.status) || itens.length < 2) return avisarErroApi(r, titulo);
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `<p class="mb-2">${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

const resumoSolicitacao = (s) => `N.º ${s.codigo} · ${s.colaborador_nome || ""} · ${s.destino || ""}`;

/** Exclui as solicitações (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir solicitação de viagem",
        html: `Excluir definitivamente ${escapar(descricao)}? As despesas dela também são excluídas. Se alguma não puder ser excluída, nenhuma é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/solicitacao_viagem/${codigos.join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhuma solicitação foi excluída"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Rejeita com o motivo (MotivoRejeicaoSolicitacaoViagem do desktop). */
export async function rejeitar(s) {
    const { value: motivo, isConfirmed } = await Swal.fire({
        icon: "question", title: "Rejeitar solicitação",
        html: `<p class="mb-2 small text-muted">${escapar(resumoSolicitacao(s))}</p>`,
        input: "textarea", inputLabel: "Motivo da rejeição", inputPlaceholder: "Explique por que a viagem não foi aprovada",
        inputAttributes: { maxlength: "4000", "aria-label": "Motivo da rejeição" },
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo da rejeição." : undefined),
        showCancelButton: true, confirmButtonText: "Rejeitar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!isConfirmed) return false;
    const r = await api_requisicao("POST", `/solicitacao_viagem/${s.codigo}/rejeitar`, { motivo });
    if (!r.ok) { avisarRecusa(r, "A solicitação não foi rejeitada"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Volta a rejeitada para Aguardando (o motivo é apagado). */
export async function estornar(s) {
    const ok = await Swal.fire({
        icon: "question", title: "Voltar para Aguardando",
        html: `A solicitação ${escapar(resumoSolicitacao(s))} volta a aguardar a aprovação e o motivo da rejeição é apagado.`,
        showCancelButton: true, confirmButtonText: "Voltar para Aguardando", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/solicitacao_viagem/${s.codigo}/estornar`);
    if (!r.ok) { avisarRecusa(r, "A solicitação não foi estornada"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

// ---------- aprovação ----------

function campoBusca(id, rotulo, obrigatorio) {
    return `
        <div class="form-group">
            <label for="ap_${id}_texto"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
            <div class="input-group">
                <input type="text" id="ap_${id}_texto" class="form-control" readonly placeholder="Clique para escolher">
                <input type="hidden" id="ap_${id}">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-ap-buscar="${id}" title="Escolher"><i class="fas fa-search"></i></button></div>
            </div>
        </div>`;
}

const linhaResumo = (rotulo, valor) => `<dt>${rotulo}</dt><dd class="mb-0">${valor}</dd>`;

function htmlAprovacao(s, adiantamento) {
    return `
        <div class="modal fade" id="modal-aprovar-viagem" tabindex="-1" role="dialog" aria-labelledby="titulo_aprovar_viagem" aria-hidden="true">
            <div class="modal-dialog modal-lg" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_aprovar_viagem">Aprovar solicitação de viagem</h5><div class="grid-subtitulo">N.º ${escapar(s.codigo)}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <dl class="viagem-aprovacao-resumo mb-3" style="display:grid;grid-template-columns:max-content 1fr;gap:.2rem .75rem">
                            ${linhaResumo("Solicitante", escapar(s.colaborador_nome))}
                            ${linhaResumo("Empresa", escapar(s.empresa_nome || s.empresa))}
                            ${linhaResumo("Destino", escapar(s.destino))}
                            ${linhaResumo("Viagem", `${dataBr(s.data_saida)} ${escapar(s.hora_saida || "")} a ${dataBr(s.data_retorno)} ${escapar(s.hora_retorno || "")}`)}
                            ${linhaResumo("Valor das despesas", `<b>${moeda(s.valor_total)}</b>`)}
                        </dl>
                        ${adiantamento ? `
                            <div class="alert alert-light border small">Com o adiantamento, a aprovação lança um título no contas a pagar para o solicitante (como fornecedor),
                                já pago e conciliado na conta escolhida hoje. Se o solicitante ainda não for fornecedor, ele é cadastrado com os dados do colaborador.</div>
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="ap_tipo_pagamento" class="obrigatorio">Tipo de pagamento</label>
                                        <select id="ap_tipo_pagamento" class="form-control"><option value="">Carregando…</option></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">${campoBusca("conta", "Conta de saída", true)}</div>
                                <div class="col-12 col-md-6">${campoBusca("plano", "Plano financeiro", true)}</div>
                                <div class="col-12 col-md-6">${campoBusca("centro", "Centro de custo", false)}</div>
                            </div>`
        : '<p class="mb-0">A solicitação não pede adiantamento: a aprovação só muda a situação para <b>Aprovada</b>.</p>'}
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
                        <button type="button" class="btn btn-success" id="btnConfirmarAprovacao"><i class="fas fa-check mr-1"></i> Aprovar${adiantamento ? " e gerar o pagamento" : ""}</button>
                    </div>
                </div>
            </div>
        </div>`;
}

/** Carrega os tipos de pagamento da empresa da solicitação (o cadastro é por empresa). */
async function carregarTipos(empresa, atual) {
    const r = await api_get("/tipo_recebimento/", { ativo: "S", limit: 300, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    const lista = (r && Array.isArray(r.data) ? r.data : []).filter((t) => !t.filial || !empresa || String(t.filial) === String(empresa) || String(t.codigo) === String(atual));
    $("#ap_tipo_pagamento").html('<option value="">Selecione</option>' + lista.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join(""));
    if (atual) $("#ap_tipo_pagamento").val(String(atual));
}

const BUSCAS = {
    conta: () => ({ ...configBuscaContaMovimento({ titulo: "Conta de saída do adiantamento" }), texto: textoContaMovimento }),
    plano: () => ({ ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro do adiantamento" }), texto: textoPlanoFinanceiro }),
    centro: () => ({ ...configBuscaCentroCusto({ titulo: "Centro de custo do adiantamento" }), texto: textoCentroCusto }),
};

function preencher(id, codigo, texto) {
    $(`#ap_${id}`).val(codigo || "");
    $(`#ap_${id}_texto`).val(codigo ? texto : "").removeClass("is-invalid");
}

/**
 * Aprova a solicitação. Com adiantamento, pede tipo de pagamento, conta, plano (sugerido da solicitação) e centro.
 * Devolve uma promessa de true quando aprovou.
 */
export async function aprovar(codigo) {
    const lido = await api_requisicao("GET", `/solicitacao_viagem/${codigo}`);
    if (!lido.ok) { avisarRecusa(lido, "Não foi possível abrir a solicitação"); return false; }
    const s = lido.dados;
    if (s.status !== AGUARDANDO) { toastr.warning(`A solicitação ${codigo} já está ${String(s.status_texto || "").toLowerCase()}.`); return false; }
    const adiantamento = s.solicita_adiantamento === "S" && Number(s.valor_total) > 0;

    $("#modal-aprovar-viagem").remove();
    $("body").append(htmlAprovacao(s, adiantamento));
    const $m = $("#modal-aprovar-viagem");
    if (adiantamento) {
        carregarTipos(s.empresa, s.tipo_pagamento);
        $m.on("change", "#ap_tipo_pagamento", function () { $(this).toggleClass("is-invalid", !$(this).val()); });
        if (s.conta) preencher("conta", s.conta, `${s.conta} - ${s.conta_nome || ""}`);
        if (s.plano) preencher("plano", s.plano, `${s.plano} - ${s.plano_nome || ""}`);
        if (s.centro) preencher("centro", s.centro, `${s.centro} - ${s.centro_nome || ""}`);
        $m.on("click", "[data-ap-buscar], [id^=ap_][id$=_texto]", function () {
            const id = $(this).data("ap-buscar") || this.id.replace(/^ap_|_texto$/g, "");
            const cfg = BUSCAS[id] && BUSCAS[id]();
            if (!cfg) return;
            abrirBusca({
                ...cfg,
                aoSelecionar: (r) => preencher(id, r.codigo, cfg.texto(r)),
                aoLimpar: id === "centro" ? () => preencher(id, "", "") : undefined,
                temValor: () => !!$(`#ap_${id}`).val(),
            });
        });
    }

    return new Promise((resolve) => {
        let aprovou = false;
        $m.on("hidden.bs.modal", () => { $m.remove(); resolve(aprovou); });
        $m.on("click", "#btnConfirmarAprovacao", async function () {
            const corpo = adiantamento ? {
                tipo_pagamento: $("#ap_tipo_pagamento").val() || "", conta: $("#ap_conta").val() || "", plano: $("#ap_plano").val() || "", centro: $("#ap_centro").val() || "",
            } : {};
            if (adiantamento) {
                const faltam = [["tipo_pagamento", "o tipo de pagamento"], ["conta", "a conta de saída"], ["plano", "o plano financeiro"]].filter(([c]) => !corpo[c]);
                $("#ap_tipo_pagamento").toggleClass("is-invalid", !corpo.tipo_pagamento);
                $("#ap_conta_texto").toggleClass("is-invalid", !corpo.conta);
                $("#ap_plano_texto").toggleClass("is-invalid", !corpo.plano);
                if (faltam.length) { toastr.warning(`Escolha ${faltam.map(([, t]) => t).join(", ")}.`); return; }
            }
            const $b = $(this).prop("disabled", true);
            const r = await api_requisicao("POST", `/solicitacao_viagem/${codigo}/aprovar`, corpo);
            $b.prop("disabled", false);
            if (!r.ok) { avisarRecusa(r, "A solicitação não foi aprovada"); return; }
            aprovou = true;
            toastr["success"](r.dados.message, "Aprovada");
            $m.modal("hide");
        });
        $m.modal("show");
    });
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a linha (para os textos); aoConcluir({ excluido }) roda depois de
 * gravar (recarregar a grid ou a tela).
 */
export function ligarAcoes({ registro, aoConcluir }) {
    $(document).on("click", "[data-acao-viagem]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-viagem");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || { codigo };
        switch (acao) {
            case "alterar": location.href = `${base()}/financial/travel_requests/edit/${codigo}`; return;
            case "ver": location.href = `${base()}/financial/travel_requests/view/${codigo}`; return;
            case "pagamento": window.open(`${base()}/financial/payments/view/${r.pagamento}`, "_blank", "noopener"); return;
            case "aprovar": if (await aprovar(codigo)) aoConcluir({}); return;
            case "rejeitar": if (await rejeitar(r)) aoConcluir({}); return;
            case "estornar": if (await estornar(r)) aoConcluir({}); return;
            case "excluir":
                if (await excluir([codigo], `a solicitação ${codigo}${r.colaborador_nome ? ` (${r.colaborador_nome})` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
