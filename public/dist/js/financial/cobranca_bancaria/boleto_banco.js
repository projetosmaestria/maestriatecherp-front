import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, janela, consultar, falhou, tabela } from "../../helpers/acoes_registro.js";

/*
 * Cobrança registrada pelo Maestria ERP (boletos registrados na API do banco): o selo "Boleto no banco" e as ações por
 * título usadas em Recebimentos > Cobranças e em Contas a receber (grid, prévia e "Mais ações").
 * API /cobranca_bancaria: registrar (113.03), histórico e 2ª via do banco (113.01), prorrogar (113.04) e baixar só o
 * boleto (102.34). Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere
 * de novo. Itens que não se aplicam ao título ficam desabilitados com a explicação (não somem).
 *
 * O título traz `boleto_banco` (GET /cobranca, GET /contas_receber e o resumo da prévia):
 *   null      = sem boleto do Maestria ERP;  { situacao, mensagem, nosso_numero, comando_pendente, pagamento_avisado, tem_pix, canal, remessa }
 *   undefined = não informado (a ação confere na API ao clicar).
 * Canal CNAB240 ou CNAB400 (arquivo de remessa): PENDENTE = na fila da remessa (o boleto já tem nosso número e linha digitável),
 * ENVIADO = em remessa, aguardando a confirmação no retorno; prorrogar e baixar vão na próxima remessa (boleto ainda na
 * fila: só é refeito ou cancelado aqui); a 2ª via do banco não existe (usa-se a 2ª via normal do boleto).
 */

export const SITUACOES_BANCO = {
    PENDENTE: ["Na fila", "warning", "Aguardando o envio ao banco."],
    ENVIADO: ["Enviado em remessa", "info", "Na remessa enviada ao banco, aguardando a confirmação no retorno."],
    REGISTRADO: ["Registrado", "info", "Boleto registrado no banco."],
    REJEITADO: ["Rejeitado", "danger", "O banco recusou o boleto."],
    LIQUIDADO: ["Pago no banco", "success", "O banco informou o pagamento do boleto."],
    BAIXADO: ["Baixado no banco", "secondary", "O boleto foi baixado no banco."],
};
const COMANDOS = { REGISTRAR: "registro na fila", ALTERAR: "alteração na fila", BAIXAR: "baixa na fila" };
const COMANDOS_CNAB = { REGISTRAR: "entrada na fila da remessa", ALTERAR: "alteração na fila da remessa", BAIXAR: "baixa na fila da remessa" };

/** Boleto do canal arquivo de remessa (CNAB 240 ou 400)? */
export const ehCnab = (b) => !!b && /^CNAB/.test(b.canal || "");

/** Selo da situação do boleto no banco (vazio para título sem boleto do Maestria ERP). `curto` para a coluna Cobrança. */
export function seloBoletoBanco(b, { curto = false, vazio = "" } = {}) {
    if (!b || !b.situacao) return vazio;
    const cnab = ehCnab(b);
    let [texto, cor, dica] = SITUACOES_BANCO[b.situacao] || [b.situacao, "light border", ""];
    if (cnab && b.situacao === "PENDENTE") [texto, dica] = ["Na fila da remessa", "Boleto já gerado (nosso número e linha digitável): vai ao banco na próxima remessa."];
    if (cnab && b.situacao === "ENVIADO" && b.remessa) dica = `${dica} Remessa ${b.remessa}.`;
    const detalhes = [dica, b.nosso_numero ? `Nosso número ${b.nosso_numero}.` : "", b.mensagem || ""].filter(Boolean).join(" ");
    const CURTOS = { PENDENTE: cnab ? "na fila da remessa" : "na fila", ENVIADO: "enviado em remessa", REGISTRADO: "registrado", REJEITADO: "rejeitado", LIQUIDADO: "pago", BAIXADO: "baixado" };
    const rotulo = curto ? `Banco: ${CURTOS[b.situacao] || texto.toLowerCase()}` : texto;
    let html = `<span class="badge badge-${cor}" title="${escapar(detalhes)}">${b.situacao === "REJEITADO" ? '<i class="fas fa-exclamation-circle mr-1"></i>' : '<i class="fas fa-university mr-1"></i>'}${escapar(rotulo)}</span>`;
    if (b.pagamento_avisado && b.situacao === "REGISTRADO") html += ' <span class="badge badge-success" title="O banco avisou o pagamento; a baixa entra na próxima conferência."><i class="fas fa-bell mr-1"></i>Pagamento avisado</span>';
    const comandos = cnab ? COMANDOS_CNAB : COMANDOS;
    if (b.comando_pendente && comandos[b.comando_pendente] && b.situacao !== "PENDENTE") html += ` <span class="badge badge-light border" title="${cnab ? "Vai ao banco na próxima remessa." : "Comando aguardando o envio ao banco."}">${escapar(comandos[b.comando_pendente])}</span>`;
    if (!curto && b.situacao === "REJEITADO" && b.mensagem) html += `<div class="grid-subtitulo text-danger" style="white-space:normal;max-width:240px">${escapar(b.mensagem)}</div>`;
    return html;
}

const recebido = (t) => t.situacao === "recebido" || Number(t.valor_pago) > 0;

/**
 * Itens do grupo "Boleto no banco" do "Mais ações" (formato de itensMenu de helpers/acoes_registro.js:
 * [ação, ícone, texto, { indisponivel }]). Sem a informação do boleto (undefined), os itens ficam habilitados.
 */
export function itensBoletoBanco(t) {
    const b = t.boleto_banco;
    const conhecido = b !== undefined;
    const sit = b ? b.situacao : "";
    const semBoleto = "Este título não tem boleto registrado pelo Maestria ERP na API do banco.";
    const so = (ok, motivo) => (conhecido && !ok ? { indisponivel: motivo } : {});
    const cnab = ehCnab(b);
    const registrar = recebido(t) ? { indisponivel: "O título já foi recebido." }
        : so(!["REGISTRADO", "PENDENTE", "ENVIADO", "LIQUIDADO"].includes(sit), sit === "PENDENTE"
            ? (cnab ? "O boleto deste título já está na fila da próxima remessa." : "O registro deste título já está na fila para o banco.")
            : sit === "ENVIADO" ? "O boleto deste título já foi enviado em remessa: aguarde o retorno do banco." : "O boleto deste título já está registrado no banco.");
    // No CNAB, o boleto na fila ou já em remessa também pode ser prorrogado ou baixado (vai na próxima remessa)
    const alteravel = cnab ? ["REGISTRADO", "ENVIADO", "PENDENTE"].includes(sit) : sit === "REGISTRADO";
    const motivoRegistrado = b ? `O boleto está "${(SITUACOES_BANCO[sit] || [sit])[0].toLowerCase()}": só boleto ${cnab ? "na fila, em remessa ou registrado" : "registrado"} e em aberto no banco pode ser alterado ou baixado.` : semBoleto;
    const segundaVia = cnab
        ? { indisponivel: "Na cobrança por arquivo de remessa o banco não emite a 2ª via: use a 2ª via normal do boleto (imprimir o boleto), que tem a mesma linha digitável." }
        : b && b.pdf_banco === false
            ? { indisponivel: `A API ${({ 133: "da Cresol", 341: "do Itaú" })[b.banco] || "deste banco"} não emite o PDF do boleto: use a 2ª via normal do boleto (imprimir o boleto), que tem a mesma linha digitável.` }
            : so(["REGISTRADO", "LIQUIDADO"].includes(sit), b ? "O banco só emite a 2ª via de boleto registrado." : semBoleto);
    return [
        ["registrar-banco", "fa-university", sit === "REJEITADO" || sit === "BAIXADO" ? "Registrar de novo no banco" : "Registrar no banco", registrar],
        ["historico-banco", "fa-history", "Histórico no banco", so(!!b, `${semBoleto} O histórico aparece depois do primeiro envio ao banco.`)],
        ["prorrogar-banco", "fa-calendar-plus", "Prorrogar no banco", so(alteravel && b.comando_pendente !== "BAIXAR", motivoRegistrado)],
        ["baixar-banco", "fa-ban", "Baixar boleto no banco", so(alteravel && b.comando_pendente !== "BAIXAR", b && b.comando_pendente === "BAIXAR" ? (cnab ? "A baixa deste boleto já está na fila da próxima remessa." : "A baixa deste boleto já está na fila para o banco.") : motivoRegistrado)],
        ["segunda-via-banco", "fa-file-pdf", "2ª via do banco (PDF)", segundaVia],
    ];
}

export const ACOES_BOLETO_BANCO = new Set(["registrar-banco", "historico-banco", "prorrogar-banco", "baixar-banco", "segunda-via-banco"]);

const titulo = (t) => `Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}`;

/** Registrar no banco (113.03) os títulos informados, com o resultado título a título. */
export async function registrarNoBanco(titulos, aoAlterar) {
    const lista = (titulos || []).filter((t) => t && t.codigo !== undefined);
    if (!lista.length) return;
    const c = await Swal.fire({
        icon: "question",
        title: lista.length === 1 ? "Registrar o boleto no banco?" : `Registrar ${lista.length} boletos no banco?`,
        html: `<p class="mb-2">${lista.length === 1 ? titulo(lista[0]) : `${lista.length} títulos marcados`}</p>
            <p class="small text-muted mb-0">Vão ao banco só os títulos em aberto de tipos de recebimento com a cobrança pelo Maestria ERP ligada. Boleto rejeitado ou baixado no banco ganha um boleto novo. Nos tipos com cobrança por arquivo de remessa, o boleto é gerado agora e vai ao banco na próxima remessa (Recebimentos &gt; Remessas de cobrança).</p>`,
        showCancelButton: true, confirmButtonText: "Registrar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", "/cobranca_bancaria/registrar", { titulos: lista.map((t) => String(t.codigo)) });
    if (!r.ok) return avisarErroApi(r, "Não foi possível registrar no banco");
    const resultado = Array.isArray(r.dados.titulos) ? r.dados.titulos : [];
    const enviados = Number(r.dados.enviados) || 0;
    const porCodigo = new Map(lista.map((t) => [String(t.codigo), t]));
    const linhas = resultado.map((x) => {
        const t = porCodigo.get(String(x.codigo)) || {};
        return `<tr><td class="text-nowrap"><a href="${base()}/financial/receipts/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">Título ${escapar(x.codigo)}</a>
            <div class="grid-subtitulo">${escapar(x.documento || t.documento || "")}</div></td>
            <td class="text-center">${x.ok ? '<i class="fas fa-check text-success" aria-label="enviado"></i>' : '<i class="fas fa-times text-danger" aria-label="não enviado"></i>'}</td>
            <td class="small">${escapar(x.mensagem)}</td></tr>`;
    });
    await Swal.fire({
        icon: enviados === resultado.length ? "success" : enviados ? "warning" : "info",
        title: enviados ? `${enviados} de ${resultado.length} ${resultado.length === 1 ? "título enviado" : "títulos enviados"} para registro` : "Nenhum título enviado ao banco",
        html: `<div class="table-responsive text-left" style="max-height:50vh;overflow:auto"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Título</th><th class="text-center">Enviado</th><th>Resultado</th></tr></thead><tbody>${linhas.join("")}</tbody></table></div>
            ${enviados ? '<p class="small text-muted text-left mt-2 mb-0">O envio ao banco leva alguns segundos (na cobrança por arquivo, o boleto vai na próxima remessa); a coluna "Boleto no banco" mostra a situação de cada um.</p>' : ""}`,
        width: 760, confirmButtonColor: "#1e1d3f",
    });
    if (enviados && aoAlterar) setTimeout(aoAlterar, 1500);
}

const OPERACOES = { REGISTRAR: "Registro", ALTERAR: "Alteração", BAIXAR: "Baixa" };
const SIT_COMANDO = { PENDENTE: ["Na fila", "warning"], PROCESSANDO: ["Enviando", "info"], EM_REMESSA: ["Em remessa", "info"], FEITO: ["Feito", "success"], ERRO: ["Com erro", "danger"], CANCELADO: ["Cancelado", "secondary"] };
const OCORRENCIAS = { LIQUIDACAO: "Pagamento", BAIXA: "Baixa no banco", ALTERACAO: "Alteração", REGISTRO: "Registro", ESTORNO: "Estorno", AVISO: "Aviso de pagamento", ENTRADA: "Entrada confirmada", REJEICAO: "Entrada rejeitada", PROTESTO: "Protesto" };
const ORIGENS = { A: "automático", M: "pelo usuário", D: "do SAX desktop" };
const dataHora = (d) => {
    if (!d) return "";
    const x = new Date(d);
    return Number.isNaN(x.getTime()) ? dataBr(d) : x.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};
const descreverDados = (op, d) => {
    if (!d || typeof d !== "object") return "";
    if (d.vencimento) return `novo vencimento ${dataBr(d.vencimento)}`;
    if (d.valor !== undefined) return `valor ${moeda(d.valor)}`;
    return "";
};

/** Histórico do título no banco (113.01): boletos, comandos enviados e ocorrências. */
export async function historicoNoBanco(t) {
    const $m = janela("Histórico no banco", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/cobranca_bancaria/titulo/${encodeURIComponent(t.codigo)}`); } catch (r) { return falhou($m, r); }
    const boletos = (d.boletos || []).map((x) => `<tr><td>${seloBoletoBanco({ situacao: x.situacao })}<div class="grid-subtitulo">${escapar(ORIGENS[x.origem] || "")}</div></td>
        <td class="grid-numero">${escapar(x.nosso_numero || "—")}</td><td class="text-nowrap">${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${Number(x.valor) ? moeda(x.valor) : ""}</td>
        <td class="small">${[x.registrado_em ? `registrado em ${dataHora(x.registrado_em)}` : `criado em ${dataHora(x.criado_em)}`, x.liquidado_em ? `pago em ${dataBr(x.data_pagamento) || dataHora(x.liquidado_em)}${Number(x.valor_pago) ? ` (${moeda(x.valor_pago)})` : ""}` : "", x.baixado_em ? `baixado em ${dataHora(x.baixado_em)}` : "", x.mensagem ? escapar(x.mensagem) : ""].filter(Boolean).join("<br>")}</td></tr>`);
    const comandos = (d.comandos || []).map((x) => {
        const [texto, cor] = SIT_COMANDO[x.situacao] || [x.situacao, "light border"];
        return `<tr><td class="text-nowrap">${dataHora(x.criado_em)}</td><td>${escapar(OPERACOES[x.operacao] || x.operacao)}<div class="grid-subtitulo">${escapar(descreverDados(x.operacao, x.dados))}</div></td>
            <td><span class="badge badge-${cor}">${escapar(texto)}</span>${Number(x.tentativas) > 1 ? `<div class="grid-subtitulo">${x.tentativas} tentativas</div>` : ""}</td><td class="small">${escapar(x.mensagem || "")}${x.concluido_em ? `<div class="grid-subtitulo">concluído em ${dataHora(x.concluido_em)}</div>` : ""}</td></tr>`;
    });
    const ocorrencias = (d.ocorrencias || []).map((x) => `<tr><td class="text-nowrap">${dataBr(x.data) || dataHora(x.criado_em)}</td><td>${escapar(OCORRENCIAS[x.tipo] || x.tipo)}</td>
        <td class="text-right grid-numero">${Number(x.valor_pago) ? moeda(x.valor_pago) : ""}${Number(x.tarifa) ? `<div class="grid-subtitulo">tarifa ${moeda(x.tarifa)}</div>` : ""}</td>
        <td class="small">${escapar(x.mensagem || "")}${x.situacao === "ERRO" ? ' <span class="badge badge-danger">erro</span>' : ""}</td></tr>`);
    $m.find(".modal-body").html(`
        <h6 class="font-weight-bold">Boletos</h6>${tabela([["Situação"], ["Nosso número"], ["Vencimento"], ["Valor", 1], ["Detalhes"]], boletos, "Este título ainda não teve boleto registrado pelo Maestria ERP.")}
        <h6 class="font-weight-bold mt-3">Comandos enviados ao banco</h6>${tabela([["Quando"], ["Comando"], ["Situação"], ["Resposta do banco"]], comandos, "Nenhum comando enviado.")}
        <h6 class="font-weight-bold mt-3">Ocorrências do banco</h6>${tabela([["Data"], ["Ocorrência"], ["Valor pago", 1], ["Mensagem"]], ocorrencias, "Nenhuma ocorrência recebida do banco.")}`);
}

/** Prorrogar no banco (113.04): grava o vencimento novo no título e manda a alteração ao banco. */
export async function prorrogarNoBanco(t, aoAlterar) {
    const hoje = new Date().toLocaleDateString("sv-SE");
    const atual = String(t.vencimento || "").slice(0, 10);
    const b = t.boleto_banco;
    const cnab = ehCnab(b);
    const naFila = cnab && b.situacao === "PENDENTE";
    const explicacao = !cnab
        ? "O vencimento do título muda agora e a alteração é enviada ao banco, que atualiza o boleto (a linha digitável continua a mesma)."
        : naFila
            ? "O boleto ainda não foi ao banco: o vencimento do título muda agora e o boleto é refeito com a data nova (a linha digitável muda; envie o boleto novo ao cliente). Ele vai ao banco já com o novo vencimento na próxima remessa."
            : "O vencimento do título muda agora e o pedido de prorrogação vai ao banco na <b>próxima remessa</b> (Recebimentos &gt; Remessas de cobrança). Até o banco processar o arquivo, o boleto continua com o vencimento antigo no banco.";
    const r = await Swal.fire({
        icon: "question", title: "Prorrogar no banco",
        html: `<p class="mb-2">${titulo(t)}${atual ? ` · vence em ${dataBr(atual)}` : ""}</p>
            <label for="sw_vencimento" class="d-block text-left small font-weight-bold mb-1">Novo vencimento</label>
            <input type="date" id="sw_vencimento" class="form-control" min="${hoje}" value="${atual && atual > hoje ? atual : ""}">
            <p class="small text-muted text-left mt-2 mb-0">${explicacao}</p>`,
        showCancelButton: true, confirmButtonText: "Prorrogar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        didOpen: () => document.getElementById("sw_vencimento")?.focus(),
        preConfirm: () => {
            const v = document.getElementById("sw_vencimento").value;
            if (!v) { Swal.showValidationMessage("Informe o novo vencimento."); return false; }
            if (v < hoje) { Swal.showValidationMessage("O novo vencimento não pode ser anterior a hoje."); return false; }
            if (v === atual) { Swal.showValidationMessage("Escolha uma data diferente do vencimento atual."); return false; }
            return v;
        },
    });
    if (!r.isConfirmed) return;
    const res = await api_requisicao("POST", `/cobranca_bancaria/titulo/${encodeURIComponent(t.codigo)}/prorrogar`, { vencimento: r.value });
    if (!res.ok) return avisarErroApi(res, "O boleto não foi prorrogado");
    toastr["success"](!cnab ? (res.dados.mensagem || "Vencimento alterado; a prorrogação foi enviada ao banco.")
        : naFila ? "Vencimento alterado e boleto refeito. Ele vai ao banco na próxima remessa." : "Vencimento alterado. A prorrogação vai ao banco na próxima remessa.");
    if (aoAlterar) aoAlterar();
}

/** Baixar só o boleto no banco (102.34): o título continua em aberto. */
export async function baixarNoBanco(t, aoAlterar) {
    const b = t.boleto_banco;
    const cnab = ehCnab(b);
    const naFila = cnab && b.situacao === "PENDENTE";
    const quando = !cnab ? "O boleto deixa de valer no banco (o cliente não consegue mais pagá-lo)."
        : naFila ? "O boleto ainda não foi ao banco: ele é cancelado agora e sai da fila da remessa (não vai ao banco)."
            : "O pedido de baixa vai ao banco na <b>próxima remessa</b> (Recebimentos &gt; Remessas de cobrança); depois que o banco processar o arquivo, o boleto deixa de valer (o cliente não consegue mais pagá-lo).";
    const c = await Swal.fire({
        icon: "warning", title: naFila ? "Cancelar o boleto antes de ir ao banco?" : "Baixar o boleto no banco?",
        html: `<p class="mb-2">${titulo(t)}</p><p class="small text-muted text-left mb-0">${quando} <b>O título continua em aberto</b> no Maestria ERP — use quando o cliente for pagar de outro jeito; depois, receba o título pela baixa normal.</p>`,
        showCancelButton: true, confirmButtonText: "Baixar o boleto", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/cobranca_bancaria/titulo/${encodeURIComponent(t.codigo)}/baixar_banco`, {});
    if (!r.ok) return avisarErroApi(r, "O boleto não foi baixado no banco");
    toastr["success"](!cnab ? (r.dados.mensagem || "A baixa do boleto foi enviada ao banco. O título continua em aberto.")
        : naFila ? "Boleto cancelado antes de ir ao banco. O título continua em aberto." : "A baixa do boleto vai ao banco na próxima remessa. O título continua em aberto.");
    if (aoAlterar) aoAlterar();
}

/** 2ª via do banco (113.01): PDF emitido pelo próprio banco, em outra aba. */
export async function segundaViaDoBanco(t) {
    const aba = window.open("", "_blank");
    if (aba) aba.document.write('<p style="font-family:sans-serif;padding:20px">Buscando a 2ª via no banco...</p>');
    try {
        const resposta = await fetch(`${api_url}/cobranca_bancaria/titulo/${encodeURIComponent(t.codigo)}/segunda_via`, { headers });
        const tipo = resposta.headers.get("Content-Type") || "";
        if (resposta.ok && tipo.includes("pdf")) {
            const url = URL.createObjectURL(await resposta.blob());
            if (aba) aba.location.href = url; else window.open(url, "_blank");
            return;
        }
        if (aba) aba.close();
        const dados = await resposta.json().catch(() => null);
        avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "2ª via não emitida");
    } catch (e) {
        if (aba) aba.close();
        Swal.fire({ icon: "error", title: "2ª via não emitida", text: "Não foi possível falar com o servidor. Tente novamente." });
    }
}

/** Executa uma ação do grupo "Boleto no banco" (devolve false quando a ação não é deste grupo). */
export function executarAcaoBanco(acao, t, aoAlterar) {
    switch (acao) {
        case "registrar-banco": registrarNoBanco([t], aoAlterar); return true;
        case "historico-banco": historicoNoBanco(t); return true;
        case "prorrogar-banco": prorrogarNoBanco(t, aoAlterar); return true;
        case "baixar-banco": baixarNoBanco(t, aoAlterar); return true;
        case "segunda-via-banco": segundaViaDoBanco(t); return true;
        default: return false;
    }
}
