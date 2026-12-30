import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { base } from "../../../helpers/acoes_registro.js";
import { escapar, moeda, dataBr, seloTitulo, seloForma, avisarErro, linhasErro, plural, carregarConvenios, nomeConvenio, baixarTexto, resultadoBanco } from "./comum.js";
import { botaoConferir } from "./acoes.js";

/*
 * "Títulos a enviar" (GET /pagamento_remessa/titulos): títulos a pagar em aberto dos tipos de pagamento ligados aos
 * convênios, com a forma (boleto, PIX, TED, crédito em conta do mesmo banco), a data de pagamento, a situação no banco e as pendências
 * que impedem o envio. Ações em lote: "Enviar selecionados" (POST /gerar por convênio, 1024.02; "pagar hoje" para os
 * vencidos) e "Cancelar envio" (POST /cancelar, 1024.05) dos já enviados/agendados: remessa de cancelamento no Sicredi, na hora no
 * Sicoob (canal API).
 */

const ENVIAVEIS = ["NE", "ER", "CA"];
const ENVIADOS = ["RE", "AG"];
const titulos = new Map();

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function celulaFornecedor(t) {
    const nome = textoValido(t.fornecedor_nome) || textoValido(t.fornecedor_razao) || `Fornecedor ${t.fornecedor}`;
    const razao = textoValido(t.fornecedor_razao);
    return `<div class="grid-titulo">${escapar(nome)}</div>${razao && razao !== nome ? `<div class="grid-subtitulo">${escapar(razao)}</div>` : ""}`;
}

function celulaTitulo(t) {
    return `<div class="grid-numero">Título ${escapar(t.codigo)}</div>
        <div class="grid-subtitulo">${[t.documento ? `doc. ${escapar(t.documento)}` : "", t.parcela ? `parcela ${escapar(t.parcela)}` : "", t.filial ? `empresa ${escapar(t.filial)}` : ""].filter(Boolean).join(" · ")}</div>
        <div class="grid-subtitulo">${escapar(t.tipo_pagamento_nome || "")}${t.conta_nome ? ` · ${escapar(t.conta_nome)}` : ""}</div>`;
}

function celulaPagamento(t) {
    const ag = t.data_agendada && ENVIADOS.includes(t.situacao) ? `<div class="grid-subtitulo">agendado para ${dataBr(t.data_agendada)}</div>` : "";
    const outra = t.data_pagamento && t.data_pagamento !== t.vencimento ? '<div class="grid-subtitulo">próximo dia útil</div>' : "";
    return `<div class="grid-numero">${dataBr(t.data_pagamento) || "—"}</div>${ag || outra}`;
}

function celulaSituacao(t) {
    const extra = t.cancelar === "S" ? '<div class="grid-subtitulo text-warning">cancelamento pedido ao banco</div>' : "";
    const conferir = botaoConferir(t.item_id, t.andamento, `Título ${t.codigo} · ${t.fornecedor_nome || ""} · ${moeda(t.valor)}`);
    return `${seloTitulo(t.situacao, t.situacao_nome, "", t.andamento)}${t.motivo ? `<div class="grid-subtitulo">${escapar(t.motivo)}</div>` : ""}${extra}${conferir}`;
}

function celulaPendencias(t) {
    if (!t.pendencias || !t.pendencias.length) {
        return ENVIAVEIS.includes(t.situacao) ? '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Pronto para enviar</span>' : '<span class="grid-subtitulo">—</span>';
    }
    return `<ul class="pr-pendencias">${t.pendencias.map((p) => `<li>${escapar(p.mensagem)}</li>`).join("")}</ul>`;
}

const celulaAcoes = (t) => `<a ${linkPermitido(`${base()}/financial/payments/view/${encodeURIComponent(t.codigo)}`, "abrir-pagamento")} class="btn btn-sm btn-light border text-nowrap" target="_blank" rel="noopener" title="Abrir o título em Pagamentos (outra aba)"><i class="fas fa-external-link-alt mr-1"></i>Abrir pagamento</a>`;

/**
 * Grid dos títulos. getParams() devolve os filtros da barra; aoCarregar(resumo, total) atualiza o resumo.
 * A API devolve todos os títulos e pagina na resposta (offset/limit), sem ordenação própria (vencimento, código).
 */
export function criarGradeTitulos({ getParams, aoCarregar }) {
    $("#datatable-list-titulos").html(`
        <table id="datatable-titulos" class="table grid-padrao">
            <thead><tr><th></th><th>Fornecedor</th><th>Título</th><th>Vencimento</th><th>Pagamento</th><th class="text-right">Valor</th><th>Forma</th><th>No banco</th><th>Pendências</th><th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const tabela = $("#datatable-titulos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false,
        deferLoading: 0,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, checkboxes: { selectRow: true }, responsivePriority: 1 },
            { targets: 1, responsivePriority: 1 },
            { targets: 2, responsivePriority: 8 },
            { targets: 3, responsivePriority: 5, className: "text-nowrap" },
            { targets: 4, responsivePriority: 7, className: "text-nowrap" },
            { targets: 5, responsivePriority: 2, className: "text-right text-nowrap" },
            { targets: 6, responsivePriority: 9 },
            { targets: 7, responsivePriority: 3 },
            { targets: 8, responsivePriority: 6, className: "pr-col-pendencias" },
            { targets: 9, responsivePriority: 10, className: "text-right" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (dt, callback) => {
            const p = { ...getParams(), offset: dt.start, limit: dt.length };
            const r = await api_requisicao("GET", `/pagamento_remessa/titulos?${new URLSearchParams(p)}`);
            if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
                callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar os títulos. Tente novamente.");
                return;
            }
            const total = Number(r.dados.total) || 0;
            r.dados.data.forEach((t) => titulos.set(String(t.codigo), t));
            callback({
                draw: dt.draw, recordsTotal: total, recordsFiltered: total,
                data: r.dados.data.map((t) => [
                    t.codigo, celulaFornecedor(t), celulaTitulo(t), `<span class="grid-numero">${dataBr(t.vencimento)}</span>`, celulaPagamento(t),
                    `<span class="grid-numero font-weight-bold">${moeda(t.valor)}</span>`, seloForma(t.forma, t.forma_nome),
                    celulaSituacao(t), celulaPendencias(t), celulaAcoes(t),
                ]),
            });
            if (aoCarregar) aoCarregar(r.dados.resumo || {}, total);
        },
    });
    return tabela;
}

/** Títulos selecionados (os já carregados em alguma página; a seleção vale entre páginas). */
export function selecionados(tabela) {
    return tabela.column(0).checkboxes.selected().toArray().map((c) => titulos.get(String(c)) || { codigo: c });
}

const somar = (lista) => lista.reduce((s, t) => s + (Number(t.valor) || 0), 0);

/** Mostra o resultado da geração: remessas criadas e os erros por convênio. */
async function mostrarGeradas(geradas, erros) {
    const html = `
        ${geradas.length ? `<p class="mb-2">${geradas.length === 1 ? "Remessa gerada:" : "Remessas geradas:"}</p>
            <ul class="text-left mb-2">${geradas.map(({ conv, r }) => `<li><strong>${escapar(r.remessa.nome_arquivo)}</strong> · ${escapar(conv)}<br>
                <small>${plural(r.remessa.qtd, "pagamento", "pagamentos")} · ${moeda(r.remessa.valor)} · ${r.remessa.situacao !== "L" ? "aguardando liberação" : (r.remessa.canal_api ? "liberada e enviada ao banco" : "liberada (pode baixar o arquivo)")}${r.ignorados ? ` · ${plural(r.ignorados, "título ficou", "títulos ficaram")} de fora` : ""}</small>${r.envio ? `<div class="small mt-1">${resultadoBanco(r.envio).html}</div>` : ""}</li>`).join("")}</ul>` : ""}
        ${erros.length ? `<p class="mb-1 text-danger">${geradas.length ? "Não foram enviados:" : "Nenhuma remessa foi gerada:"}</p>
            <ul class="text-left small mb-0">${erros.map(({ conv, linhas }) => `<li><strong>${escapar(conv)}</strong><ul>${linhas.map((l) => `<li>${escapar(l)}</li>`).join("")}</ul></li>`).join("")}</ul>` : ""}`;
    const liberadas = geradas.filter(({ r }) => r.remessa.situacao === "L" && !r.remessa.canal_api);
    const c = await Swal.fire({
        icon: erros.length ? (geradas.length ? "warning" : "error") : "success",
        title: geradas.length ? "Remessa gerada" : "Nada foi enviado",
        html,
        showCancelButton: liberadas.length === 1,
        confirmButtonText: liberadas.length === 1 ? "Baixar o arquivo agora" : "OK",
        cancelButtonText: "Depois",
        confirmButtonColor: "#1e1d3f",
    });
    if (c.isConfirmed && liberadas.length === 1) {
        const id = liberadas[0].r.remessa.id;
        const res = await api_requisicao("GET", `/pagamento_remessa/${encodeURIComponent(id)}/arquivo?formato=json`);
        if (!res.ok || !res.dados) return avisarErro(res, "Não foi possível baixar o arquivo");
        baixarTexto(res.dados.nome, res.dados.conteudo);
        toastr["success"]("Arquivo baixado: envie-o pelo Internet Banking do Sicredi.");
    }
}

/**
 * Gera a remessa de cada convênio dos títulos escolhidos (POST /pagamento_remessa/gerar). Todos os títulos de um
 * convênio precisam estar prontos (senão a API devolve 422 com as pendências e nada é enviado daquele convênio).
 */
export async function enviarSelecionados(tabela, { pagarHoje, aoConcluir }) {
    const lista = selecionados(tabela).filter((t) => ENVIAVEIS.includes(t.situacao));
    const fora = selecionados(tabela).length - lista.length;
    if (!lista.length) return toastr["info"]("Selecione títulos ainda não enviados ao banco (não enviados, recusados ou com o envio cancelado).");
    const convs = new Map((await carregarConvenios()).map((c) => [Number(c.id), c]));
    const porConvenio = new Map();
    lista.forEach((t) => {
        const id = Number(t.convenio_id) || 0;
        if (!porConvenio.has(id)) porConvenio.set(id, []);
        porConvenio.get(id).push(t);
    });
    const vencidos = lista.filter((t) => (t.pendencias || []).some((p) => p.codigo === "VENCIDO")).length;
    const c = await Swal.fire({
        icon: "question",
        title: `Enviar ${plural(lista.length, "título", "títulos")} ao banco?`,
        html: `<p class="mb-2">${moeda(somar(lista))} em ${plural(porConvenio.size, "remessa", "remessas")} (uma por convênio).</p>
            <ul class="text-left small mb-2">${[...porConvenio].map(([id, ts]) => `<li>${escapar(convs.get(id) ? nomeConvenio(convs.get(id)) : `Convênio ${id}`)}: ${plural(ts.length, "título", "títulos")} · ${moeda(somar(ts))}</li>`).join("")}</ul>
            ${vencidos ? `<p class="small mb-1">${pagarHoje ? `${plural(vencidos, "título vencido vai", "títulos vencidos vão")} com pagamento hoje (ou no próximo dia útil, depois do horário de corte).` : `<span class="text-danger">${plural(vencidos, "título está vencido", "títulos estão vencidos")}: marque "Pagar hoje os vencidos selecionados" para incluí-los.</span>`}</p>` : ""}
            ${fora ? `<p class="small text-muted mb-0">${plural(fora, "selecionado já enviado fica", "selecionados já enviados ficam")} de fora.</p>` : ""}
            <p class="small text-muted mb-0">Se algum título de um convênio tiver pendência, nada é enviado desse convênio: a lista mostra o que corrigir ou desmarcar.</p>`,
        showCancelButton: true, confirmButtonText: "Gerar remessa", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const geradas = [];
    const erros = [];
    for (const [id, ts] of porConvenio) {
        const nome = convs.get(id) ? nomeConvenio(convs.get(id)) : `Convênio ${id}`;
        const r = await api_requisicao("POST", "/pagamento_remessa/gerar", { convenio: id, codigos: ts.map((t) => t.codigo), pagar_hoje: !!pagarHoje });
        if (r.ok && r.dados && r.dados.remessa) geradas.push({ conv: nome, r: r.dados });
        else if ([403, 409, 422].includes(r.status)) {
            if (r.status === 403) return avisarErro(r, "Não foi possível gerar a remessa");
            erros.push({ conv: nome, linhas: linhasErro(r) });
        } else return avisarErro(r, "Não foi possível gerar a remessa");
    }
    if (geradas.length) {
        tabela.column(0).checkboxes.deselectAll();
        if (aoConcluir) aoConcluir();
    }
    mostrarGeradas(geradas, erros);
}

/** Remessa de cancelamento dos selecionados já enviados ou agendados (POST /pagamento_remessa/cancelar). */
export async function cancelarEnvio(tabela, { aoConcluir }) {
    const lista = selecionados(tabela).filter((t) => ENVIADOS.includes(t.situacao));
    if (!lista.length) return toastr["info"]("Selecione títulos enviados ou agendados no banco (filtro \"Enviados\").");
    const daApi = lista.filter((t) => t.canal === "API").length;
    const doArquivo = lista.length - daApi;
    const c = await Swal.fire({
        icon: "warning",
        title: `Cancelar o envio de ${plural(lista.length, "título", "títulos")}?`,
        html: `<p class="mb-2">${moeda(somar(lista))}</p>
            ${daApi ? '<p class="small text-muted mb-2"><strong>Sicoob:</strong> o cancelamento é na hora, para o que está na fila e para boleto e TED já agendados. PIX e transferência que já foram ao banco não têm cancelamento; o que espera assinatura é recusado no aplicativo do Sicoob.</p>' : ""}
            ${doArquivo ? '<p class="small text-muted mb-2"><strong>Sicredi:</strong> é gerada uma remessa de cancelamento, que precisa ser liberada, baixada e enviada ao banco como as outras. Quando o retorno confirmar, os títulos voltam a poder ser enviados.</p>' : ""}
            <p class="small text-muted mb-0">Título em remessa ainda não liberada não é cancelado: descarte a remessa.</p>`,
        showCancelButton: true, confirmButtonText: doArquivo ? "Gerar o cancelamento" : "Cancelar o envio", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", "/pagamento_remessa/cancelar", { codigos: lista.map((t) => t.codigo) });
    if (!r.ok) return avisarErro(r, "Não foi possível cancelar o envio");
    const d = r.dados || {};
    tabela.column(0).checkboxes.deselectAll();
    if (aoConcluir) aoConcluir();
    const remessas = (d.remessas || []).length;
    const errosApi = d.erros_api || [];
    Swal.fire({
        icon: errosApi.length ? "warning" : "success", title: remessas ? "Cancelamento gerado" : "Envio cancelado",
        html: `${(d.cancelados || []).length ? `<p class="mb-1">${plural(d.cancelados.length, "título cancelado", "títulos cancelados")} no Sicoob: já ${d.cancelados.length === 1 ? "pode" : "podem"} ser ${d.cancelados.length === 1 ? "enviado" : "enviados"} de novo.</p>` : ""}
            ${errosApi.length ? `<p class="mb-1 text-danger">Não foram cancelados:</p><ul class="text-left small mb-2">${errosApi.map((e) => `<li>Título ${escapar(e.codigo)}: ${escapar(e.mensagem)}</li>`).join("")}</ul>` : ""}
            ${(d.remessas || []).map((x) => `<p class="mb-1"><strong>${escapar(x.nome_arquivo)}</strong> · ${plural(x.qtd, "pagamento", "pagamentos")}</p>`).join("")}
            ${(d.ja_pedidos || []).length ? `<p class="small text-muted mb-1">Já tinham o cancelamento pedido: títulos ${escapar(d.ja_pedidos.join(", "))}.</p>` : ""}
            ${remessas ? '<p class="small text-muted mb-0">Libere e envie a remessa de cancelamento ao banco (aba Remessas).</p>' : ""}`,
    });
}

export { ENVIAVEIS, ENVIADOS };
