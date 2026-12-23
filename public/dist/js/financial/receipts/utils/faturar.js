import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, janela, consultar } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { concluido } from "../../../general/sales/utils/faturar_pedido.js";

/*
 * Gerar faturamento de um título recebido e atalho para o contrato de origem (u_consultaReceber.pas popGerarFaturamento
 * e ContratoPedagogico; FuncoesVendas.pas FaturarPeloRecebimento). A nota sai no valor recebido, com os itens da parcela,
 * sem baixar estoque e sem gerar outro título. Só em empresa com "Faturar ao receber a parcela". Permissão 019.16.
 *
 *   abrirFaturarRecebimento(codigo, { aoConcluir })
 *   oferecerFaturamento(oferta, { aoConcluir })    pergunta depois da baixa de um título ({ titulo, pedido, contrato, valor })
 *   abrirContratoOrigem(codigo)
 * API: GET/POST /contas_receber/:id/faturar e GET /contas_receber/:id/origem.
 */

const MODELOS = { 55: "NF-e", 65: "NFC-e", 59: "SAT", "00": "Sem nota fiscal" };
const qtdBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const lista = (itens) => `<ul class="text-left mb-0">${itens.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`;

export async function abrirContratoOrigem(codigo) {
    let d;
    try { d = await consultar(`/contas_receber/${encodeURIComponent(codigo)}/origem`); } catch (r) { return avisarErroApi(r, "Não foi possível abrir o contrato"); }
    if (!d.pedido) return Swal.fire({ icon: "info", title: "Sem contrato de origem", text: d.mensagem, confirmButtonColor: "#375265" });
    location.href = `${base()}/sales/details_view/${encodeURIComponent(d.pedido)}`;
    return undefined;
}

export async function oferecerFaturamento(o, { aoConcluir = () => {} } = {}) {
    const q = await Swal.fire({
        icon: "question", title: "Gerar o faturamento?",
        html: `O título veio ${o.contrato ? "do contrato" : "do pedido"} ${escapar(o.pedido)} e a empresa fatura ao receber a parcela.<br><small class="text-muted">Nota de ${moeda(o.valor)}</small>`,
        showCancelButton: true, confirmButtonText: "Gerar faturamento", cancelButtonText: "Agora não", confirmButtonColor: "#375265",
    });
    if (q.isConfirmed) await abrirFaturarRecebimento(o.titulo, { aoConcluir });
}

export async function abrirFaturarRecebimento(codigo, { aoConcluir = () => {} } = {}) {
    const $m = janela("Gerar faturamento do recebimento", `Título ${escapar(codigo)}`, "modal-lg");
    const estado = { codigo, plano: null, enviando: false, dados: null };
    const rota = `/contas_receber/${encodeURIComponent(codigo)}/faturar`;

    async function carregar(transacao, destinatario) {
        const q = new URLSearchParams();
        if (transacao) q.set("transacao", transacao);
        if (destinatario) q.set("destinatario", destinatario);
        const r = await api_requisicao("GET", `${rota}${q.toString() ? `?${q}` : ""}`);
        if (!r.ok) {
            // A janela fecha depois do aviso: durante a animação de abertura o Bootstrap ignora o "hide"
            await avisarErroApi(r, "Não é possível faturar este título");
            return $m.modal("hide");
        }
        // As observações digitadas continuam ao trocar a transação ou o destinatário
        const observacoes = $m.find("#fr_observacoes").val() || "";
        estado.dados = r.dados;
        const tr = r.dados.transacao;
        estado.plano = tr && tr.plano ? { codigo: tr.plano.codigo, nome: tr.plano.descricao } : null;
        desenhar(observacoes);
        return undefined;
    }

    const serie = () => estado.dados.series.find((s) => String(s.codigo) === String($m.find("#fr_serie").val())) || null;

    function mostrarNumero() {
        const s = serie();
        if (!s) return;
        $m.find("#fr_numero").val(s.numero_obrigatorio ? "" : s.numero).prop("readonly", !s.numero_editavel);
        $m.find("#fr_numero_rotulo").toggleClass("obrigatorio", !!s.numero_obrigatorio);
        $m.find("#fr_numero_ajuda").text(s.numero_obrigatorio ? "Série de numeração digitada: informe o número."
            : s.numero_editavel ? "Número sugerido pela série: pode ser trocado." : "Número automático: confirmado na gravação.");
    }

    function desenhar(observacoes) {
        const d = estado.dados;
        const tr = d.transacao;
        // Série já escolhida, a do contrato ou a de NF-e (nunca a primeira da lista, que pode ser de CT-e)
        const padrao = d.series.find((s) => String(s.codigo) === String(estado.serie)) || d.series.find((s) => Number(s.codigo) === Number(d.pedido.serie)) || d.series.find((s) => String(s.modelo) === "55") || d.series[0];
        const itens = d.itens.map((i) => `<tr><td><div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo">${i.tipo === "S" ? "Serviço" : "Produto"} · item ${escapar(i.sequencia)}</div></td>
            <td class="text-right grid-numero">${qtdBr(i.quantidade)}</td><td class="text-right grid-numero">${moeda(i.valor)}</td></tr>`).join("");
        const t = d.titulo;
        $m.find(".modal-body").html(`
            <div class="pd-indicadores mb-3">
                <div class="pd-indicador"><small>${d.pedido.contrato ? "Contrato" : "Pedido"}</small><strong>${escapar(d.pedido.codigo)}</strong><small>parcela ${escapar(t.parcela)}</small></div>
                <div class="pd-indicador"><small>Recebido em</small><strong>${dataBr(t.data_pagamento)}</strong><small>${t.documento ? `doc. ${escapar(t.documento)}` : ""}</small></div>
                <div class="pd-indicador"><small>Valor da nota</small><strong>${moeda(t.valor)}</strong></div>
            </div>
            <form id="form_faturar_recebimento" novalidate onsubmit="return false">
                <div class="form-row">
                    <div class="form-group col-md-6"><label class="obrigatorio" for="fr_transacao">Transação</label>
                        <select id="fr_transacao" class="form-control">${d.transacoes.map((x) => `<option value="${x.codigo}" ${tr && x.codigo === tr.codigo ? "selected" : ""}>${escapar(x.codigo)} - ${escapar(x.nome)}</option>`).join("")}</select></div>
                    <div class="form-group col-md-6"><label class="obrigatorio" for="fr_destinatario">Destinatário da nota</label>
                        <select id="fr_destinatario" class="form-control">${d.destinatarios.map((x) => `<option value="${x.valor}" ${x.valor === d.destinatario ? "selected" : ""}>${escapar(x.nome)}${x.valor === "RESPONSAVEL" ? " (responsável financeiro)" : ""}</option>`).join("")}</select></div>
                    <div class="form-group col-md-6"><label class="obrigatorio" for="fr_serie">Série</label>
                        <select id="fr_serie" class="form-control">${d.series.map((s) => `<option value="${s.codigo}" ${s === padrao ? "selected" : ""}>${escapar(s.nome)} - série ${escapar(s.serie)} (${escapar(MODELOS[s.modelo] || `modelo ${s.modelo}`)})</option>`).join("")}</select></div>
                    <div class="form-group col-md-6"><label for="fr_numero" id="fr_numero_rotulo">Número da nota</label>
                        <input type="text" inputmode="numeric" id="fr_numero" class="form-control" maxlength="9"><div class="ajuda" id="fr_numero_ajuda"></div></div>
                    ${tr && tr.gera_financeiro ? `<div class="form-group col-12"><label class="obrigatorio" for="fr_plano">Plano financeiro</label>
                        <div class="input-group"><input type="text" id="fr_plano" class="form-control" readonly value="${estado.plano ? escapar(textoPlanoFinanceiro(estado.plano)) : ""}" placeholder="Escolha o plano financeiro">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="fr_plano_buscar" aria-label="Buscar plano financeiro"><i class="fas fa-search"></i></button></div></div></div>` : ""}
                </div>
                ${d.pendencia ? `<div class="alert alert-warning" id="fr_pendencia">${escapar(d.pendencia)}</div>` : `
                <h6>Itens da nota</h6>
                <div class="table-responsive"><table class="table table-sm grid-padrao mb-1"><thead><tr><th>Item</th><th class="text-right">Quantidade</th><th class="text-right">Valor</th></tr></thead><tbody>${itens}</tbody></table></div>`}
                <p class="ajuda">A nota sai no valor recebido. O estoque não é movimentado e nenhum outro título é gerado: este fica ligado à nota.</p>
                <div class="form-group mb-0"><label for="fr_observacoes">Observações da nota</label><textarea id="fr_observacoes" class="form-control" rows="2" maxlength="2000">${escapar(observacoes)}</textarea></div>
            </form>`);
        $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
            <button type="button" class="btn btn-primary" id="fr_gravar" ${d.pendencia ? "disabled" : ""}><i class="fas fa-file-invoice mr-1"></i>Gerar faturamento</button>`);
        mostrarNumero();
    }

    async function enviar(liberarCredito) {
        if (estado.enviando) return undefined;
        const d = estado.dados;
        const s = serie();
        const numero = String($m.find("#fr_numero").val() || "").trim();
        const faltam = [];
        if (!s) faltam.push(["#fr_serie", "Escolha a série."]);
        else if (s.numero_obrigatorio && !(Number(numero) > 0)) faltam.push(["#fr_numero", "Informe o número da nota."]);
        if (d.transacao && d.transacao.gera_financeiro && !estado.plano) faltam.push(["#fr_plano_buscar", "Escolha o plano financeiro."]);
        if (faltam.length) {
            await Swal.fire({ icon: "warning", title: "Confira antes de faturar", html: lista(faltam.map(([, x]) => x)), confirmButtonColor: "#375265" });
            $m.find(faltam[0][0]).trigger("focus");
            return undefined;
        }
        const corpo = { transacao: Number($m.find("#fr_transacao").val()) || 0, serie: s.codigo, destinatario: $m.find("#fr_destinatario").val(), observacoes: String($m.find("#fr_observacoes").val() || "").trim() };
        if (s.numero_editavel && numero) corpo.numero_nf = Number(numero);
        if (estado.plano) corpo.plano = estado.plano.codigo;
        if (liberarCredito) corpo.liberar_credito = true;
        estado.enviando = true;
        const $b = $m.find("#fr_gravar").prop("disabled", true);
        const r = await api_requisicao("POST", rota, corpo);
        estado.enviando = false;
        $b.prop("disabled", false);
        if (r.ok) {
            // Nenhum título é gerado: o recebido aparece só no aviso "foi ligado à nota"
            $m.modal("hide");
            if ((await concluido({ ...r.dados, titulos: [] }, { concluido: "Faturamento gerado" })) !== "navegou") aoConcluir();
            return undefined;
        }
        const e = r.dados || {};
        if (r.status === 409 && e.codigo === "credito") return bloqueio(e);
        if ((r.status === 409 || r.status === 422) && Array.isArray(e.erros) && e.erros.length) {
            return Swal.fire({ icon: "warning", title: r.status === 409 ? "Não foi possível faturar" : "Corrija antes de faturar", html: lista(e.erros), confirmButtonColor: "#375265" });
        }
        return avisarErroApi(r, "Não foi possível gerar o faturamento");
    }

    /** Venda bloqueada para o cliente: quem tem a 017.21 libera e fatura; os demais veem o caminho da permissão. */
    async function bloqueio(e) {
        const p = e.permissao || {};
        const q = await Swal.fire({
            icon: "warning", title: "Venda bloqueada para este cliente",
            html: `${lista(e.motivos || [e.message])}<p class="small text-left mt-3 mb-0">${e.pode_liberar ? "Você pode liberar a venda: a liberação fica registrada no histórico."
                : p.caminho ? `<b>Para liberar, peça a um supervisor a permissão no caminho:</b><br>${p.caminho} &gt; Marcar ${escapar(p.nome || "Liberar venda")} (${escapar(p.codigo)})` : ""}</p>`,
            showCancelButton: !!e.pode_liberar, confirmButtonText: e.pode_liberar ? "Liberar e faturar" : "Entendi", cancelButtonText: "Voltar",
            confirmButtonColor: e.pode_liberar ? "#d97706" : "#758da6", focusCancel: !!e.pode_liberar,
        });
        return q.isConfirmed && e.pode_liberar ? enviar(true) : undefined;
    }

    $m.on("change", "#fr_transacao, #fr_destinatario", () => {
        $m.find("#fr_gravar").prop("disabled", true);
        carregar($m.find("#fr_transacao").val(), $m.find("#fr_destinatario").val());
    });
    $m.on("change", "#fr_serie", function () { estado.serie = this.value; mostrarNumero(); });
    $m.on("click", "#fr_plano_buscar", () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro" }),
        aoSelecionar: (r) => { estado.plano = { codigo: r.codigo, nome: r.nome ?? r.titulo }; $m.find("#fr_plano").val(textoPlanoFinanceiro(estado.plano)); },
    }));
    $m.on("click", "#fr_gravar", () => enviar(false));
    await carregar();
}
