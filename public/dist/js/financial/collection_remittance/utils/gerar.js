import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela, base, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, plural, avisarErro, carregarTipos, nomeTipo, avisoSemScript, baixarArquivoRemessa } from "./comum.js";

/*
 * Gerar remessa (113.03): escolhe o tipo de recebimento com cobrança por arquivo (CNAB 240), mostra a prévia da fila
 * (GET /cobranca_bancaria/convenio/:tipo/remessa: entradas, alterações e pedidos de baixa, e o número da remessa) e gera
 * (POST na mesma rota). Depois oferece baixar o arquivo (a primeira baixa marca "arquivo baixado").
 * "Buscar títulos novos agora" roda a varredura (POST /cobranca_bancaria/rotina, 113.05), que põe na fila os títulos
 * novos, alterados e baixados sem esperar a rotina automática (a cada 5 minutos).
 */

const OPERACOES = { REGISTRAR: ["Entrada", "primary"], ALTERAR: ["Alteração", "info"], BAIXAR: ["Pedido de baixa", "secondary"] };
const LIMITE_LISTA = 50;

function descreverAlteracao(dados) {
    let d = dados;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!d || typeof d !== "object") return "";
    const partes = [];
    if (d.vencimento) partes.push(`novo vencimento ${dataBr(d.vencimento)}`);
    if (d.valor !== undefined) partes.push(`novo valor ${moeda(d.valor)}`);
    return partes.join(" · ");
}

/** Abre o modal; aoGerar(remessa) depois de gerar (recarrega as grids). tipoInicial: tipo já escolhido. */
export async function abrirGerarRemessa({ aoGerar, tipoInicial = "" }) {
    const lista = await carregarTipos(true);
    const $m = janela("Gerar remessa", "Boletos na fila de um tipo de recebimento com cobrança por arquivo (CNAB 240)", "modal-lg");
    if (!lista.length) {
        $m.find(".modal-body").html(avisoSemScript()
            ? `<p class="mb-0">${escapar(avisoSemScript())}</p>`
            : `<p class="mb-2">Nenhum tipo de recebimento usa a cobrança registrada por arquivo de remessa (CNAB 240).</p>
               <p class="small text-muted mb-0">Para usar, abra o tipo de recebimento do boleto em <a href="${base()}/financial/receipt_type" target="_blank" rel="noopener">Tipos de recebimento</a> e, no quadro <b>Cobrança registrada</b>, escolha o canal <b>Arquivo de remessa (CNAB 240)</b> e ligue a cobrança pelo Maestria ERP.</p>`);
        return;
    }
    const opcoes = lista.map((t) => `<option value="${escapar(t.tipo)}">${escapar(nomeTipo(t))}${t.na_fila ? ` — ${plural(t.na_fila, "comando", "comandos")} na fila` : ""}</option>`).join("");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="gerar_tipo" class="obrigatorio">Tipo de recebimento</label>
            <select id="gerar_tipo" class="form-control"><option value="">Escolha o tipo de recebimento</option>${opcoes}</select>
        </div>
        <div id="gerar_previa" aria-live="polite"></div>
        <p class="ajuda form-text text-muted small mb-0">Vão na remessa todos os comandos da fila do tipo: boletos novos (entradas), alterações de vencimento ou valor e pedidos de baixa. Os boletos já têm nosso número e linha digitável desde que entraram na fila, então podem ser impressos e enviados ao cliente antes da remessa. O banco só passa a cobrar depois de receber o arquivo.</p>`);
    const rotina = avisoPermissao("rotina");
    $m.find(".modal-footer").prepend(`
        <button type="button" class="btn btn-outline-secondary mr-auto" ${rotina ? `data-sem-permissao="${escapar(rotina)}"` : 'id="btn_buscar_novos"'} title="Põe na fila agora os títulos novos, alterados e baixados (a rotina automática faz isso a cada 5 minutos)"><i class="fas fa-sync-alt mr-1"></i>Buscar títulos novos agora</button>
        <button type="button" class="btn btn-primary" id="btn_confirmar_gerar" disabled><i class="fas fa-file-export mr-1"></i>Gerar remessa</button>`);

    let previa = null;
    async function carregarPrevia() {
        const tipo = $m.find("#gerar_tipo").val();
        previa = null;
        $m.find("#btn_confirmar_gerar").prop("disabled", true);
        if (!tipo) return $m.find("#gerar_previa").html("");
        const t = lista.find((x) => String(x.tipo) === String(tipo)) || {};
        $m.find("#gerar_previa").html('<p class="text-muted"><span class="spinner-border spinner-border-sm mr-1"></span>Lendo a fila…</p>');
        const r = await api_requisicao("GET", `/cobranca_bancaria/convenio/${encodeURIComponent(tipo)}/remessa`);
        if (!r.ok || !r.dados) {
            $m.find("#gerar_previa").html(`<div class="alert alert-warning small">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível ler a fila agora.")}</div>`);
            return;
        }
        previa = r.dados;
        const itens = Array.isArray(previa.itens) ? previa.itens : [];
        const conta = (op) => itens.filter((i) => i.operacao === op).length;
        const valor = itens.filter((i) => i.operacao === "REGISTRAR").reduce((s, i) => s + (Number(i.valor) || 0), 0);
        const avisos = [];
        if (t.ativo === "N") avisos.push('<div class="alert alert-warning small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>A cobrança pelo Maestria ERP está desligada neste tipo de recebimento: ligue-a no quadro <b>Cobrança registrada</b> do tipo para gerar remessas.</div>');
        if (t.teste === "S") avisos.push('<div class="alert alert-info small mb-2"><i class="fas fa-flask mr-1"></i>O tipo está com <b>remessa de teste (homologação)</b> ligada: o banco não registra os boletos deste arquivo. Desligue no tipo de recebimento quando a homologação terminar.</div>');
        const linhas = itens.slice(0, LIMITE_LISTA).map((i) => {
            const [rotulo, cor] = OPERACOES[i.operacao] || [i.operacao, "light border"];
            return `<tr><td class="text-nowrap"><a href="${base()}/financial/receipts/view/${encodeURIComponent(i.titulo)}" target="_blank" rel="noopener">Título ${escapar(i.titulo)}</a><div class="grid-subtitulo">${escapar(i.documento || "")}</div></td>
                <td><span class="badge badge-${cor}">${escapar(rotulo)}</span>${i.operacao === "ALTERAR" ? `<div class="grid-subtitulo">${escapar(descreverAlteracao(i.dados))}</div>` : ""}</td>
                <td class="grid-numero text-nowrap">${escapar(i.nosso_numero || "")}</td>
                <td class="text-nowrap">${dataBr(i.vencimento)}</td>
                <td class="text-right grid-numero text-nowrap">${Number(i.valor) ? moeda(i.valor) : ""}</td></tr>`;
        });
        $m.find("#gerar_previa").html(`
            ${avisos.join("")}
            <div class="pd-indicadores mb-2">
                <div class="pd-indicador"><small>Remessa nº</small><strong>${escapar(previa.proxima_remessa)}</strong></div>
                <div class="pd-indicador"><small>Entradas</small><strong>${conta("REGISTRAR")}</strong><small>${moeda(valor)}</small></div>
                <div class="pd-indicador"><small>Alterações</small><strong>${conta("ALTERAR")}</strong></div>
                <div class="pd-indicador"><small>Pedidos de baixa</small><strong>${conta("BAIXAR")}</strong></div>
            </div>
            ${itens.length ? `<details class="mb-2"><summary class="small font-weight-bold">${itens.length === 1 ? "Ver o comando da fila" : `Ver os ${plural(itens.length, "comando", "comandos")} da fila`}${itens.length > LIMITE_LISTA ? ` (os ${LIMITE_LISTA} primeiros)` : ""}</summary>
                ${tabela([["Título"], ["Movimento"], ["Nosso número"], ["Vencimento"], ["Valor", 1]], linhas, "")}</details>`
                : '<div class="alert alert-light border small mb-2">Não há títulos na fila deste tipo de recebimento. Os títulos novos entram na fila sozinhos (a cada 5 minutos) ou em <b>Buscar títulos novos agora</b>.</div>'}`);
        $m.find("#btn_confirmar_gerar").prop("disabled", !itens.length || t.ativo === "N");
    }
    $m.on("change", "#gerar_tipo", carregarPrevia);
    const inicial = tipoInicial || (lista.length === 1 ? lista[0].tipo : "");
    if (inicial) { $m.find("#gerar_tipo").val(String(inicial)); carregarPrevia(); }
    $m.on("shown.bs.modal", () => $m.find("#gerar_tipo").trigger("focus"));

    $m.on("click", "#btn_buscar_novos", async function () {
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Buscando…');
        const r = await api_requisicao("POST", "/cobranca_bancaria/rotina", {});
        $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i>Buscar títulos novos agora');
        if (!r.ok) return avisarErro(r, "Não foi possível buscar os títulos agora");
        const d = r.dados || {};
        const partes = [];
        if (d.novos) partes.push(plural(d.novos, "título novo", "títulos novos"));
        if (d.alterar) partes.push(plural(d.alterar, "alteração", "alterações"));
        if (d.baixar) partes.push(plural(d.baixar, "baixa", "baixas"));
        toastr[partes.length ? "success" : "info"](partes.length ? `Fila atualizada: ${partes.join(", ")}.` : "Nenhum título novo, alterado ou baixado para a fila.");
        carregarPrevia();
    });

    $m.on("click", "#btn_confirmar_gerar", async function () {
        const tipo = $m.find("#gerar_tipo").val();
        if (!tipo) return $m.find("#gerar_tipo").addClass("is-invalid").trigger("focus");
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Gerando…');
        const r = await api_requisicao("POST", `/cobranca_bancaria/convenio/${encodeURIComponent(tipo)}/remessa`, {});
        $b.prop("disabled", false).html('<i class="fas fa-file-export mr-1"></i>Gerar remessa');
        if (!r.ok) {
            await avisarErro(r, "Não foi possível gerar a remessa");
            return carregarPrevia();
        }
        const rem = r.dados || {};
        $m.modal("hide");
        if (aoGerar) aoGerar(rem);
        const ignorados = Array.isArray(rem.ignorados) ? rem.ignorados : [];
        const c = await Swal.fire({
            icon: ignorados.length ? "warning" : "success", title: `Remessa nº ${rem.nsa} gerada`,
            html: `<p class="mb-1"><strong>${escapar(rem.nome)}</strong></p>
                <p class="mb-2">${plural(rem.titulos, "título", "títulos")} · entradas ${moeda(rem.valor)}</p>
                ${ignorados.length ? `<div class="text-left small"><p class="mb-1 text-danger">${plural(ignorados.length, "título ficou", "títulos ficaram")} de fora:</p><ul class="mb-2">${ignorados.map((i) => `<li>Título ${escapar(i.titulo)}: ${escapar(i.motivo)}</li>`).join("")}</ul></div>` : ""}
                <p class="small text-muted mb-0">Baixe o arquivo e envie ao banco pelo Internet Banking. Quando o banco devolver o retorno, importe-o nesta tela.</p>`,
            showCancelButton: true, confirmButtonText: "Baixar o arquivo agora", cancelButtonText: "Depois", confirmButtonColor: "#1e1d3f",
        });
        if (c.isConfirmed && await baixarArquivoRemessa(rem.id, rem.nome)) {
            toastr["success"]("Arquivo baixado. Envie-o ao banco pelo Internet Banking.");
            if (aoGerar) aoGerar(rem);
        }
    });
}
