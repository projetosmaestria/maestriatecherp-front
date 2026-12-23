import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarVenda, textoVenda } from "../../helpers/buscas/venda.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { perguntarLoteContabil } from "./lote_contabil.js";
import { oferecerFaturamento } from "../receipts/utils/faturar.js";

/*
 * Baixa de títulos a receber com todas as espécies, como o SAX desktop (BAIXAR_RECEBER.pas): dinheiro, Pix (só com o
 * caixa aberto), cheques, cartões e crédito do cliente na mesma baixa, com troco, valor a mais (crédito do cliente),
 * baixa parcial (um título), "Antecipar" (com o pedido de venda da antecipação, para a nota de débito da Reforma
 * Tributária) e juros/multa/desconto conforme as permissões. API: GET /baixa_titulos/preparar,
 * GET /baixa_titulos/credito, POST /baixa_titulos e POST /baixa_titulos/estorno (com simular para a confirmação).
 *
 *   abrirBaixaReceber({ codigos, aoConcluir })
 *   estornarBaixaReceber({ codigo, documento, aoConcluir })
 *
 * Sem permissão, nada some: o campo fica travado e o cadeado mostra o caminho da liberação (data-sem-permissao).
 * Cheques e cartões são digitados dentro da própria janela (sem outro modal por cima).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const num = (v) => {
    if (typeof v === "number") return v;
    const t = String(v ?? "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
};
// Campos de valor em texto no formato brasileiro (1.441.883,52): o type="number" do navegador não mostra o separador de milhar.
const valorCampo = (v) => r2(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
$(document).off("blur.bxMoeda").on("blur.bxMoeda", "input[data-moeda]", function () {
    const t = String($(this).val()).trim();
    if (!t) return;
    const f = valorCampo(num(t));
    if (f !== t) $(this).val(f).trigger("input");
});
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900-01-01" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const somarDias = (iso, dias) => {
    const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + (Number(dias) || 0));
    return d.toISOString().slice(0, 10);
};
const TOL = 0.004;
const cadeado = (aviso) => (aviso ? `<button type="button" class="btn btn-link btn-sm p-0 ml-1 text-muted" data-sem-permissao="${esc(aviso)}" title="Sem permissão: clique para ver como liberar"><i class="fas fa-lock"></i></button>` : "");

/** Recebíveis de um cartão (mesma regra da API, só para a prévia na tela). */
function parcelasCartao(c, { valor, quantidade, vencimento, data }) {
    const bruto = r2(valor);
    const taxa = Number(c.taxa) || 0;
    const venc = vencimento || (c.tipo === "C" ? somarDias(data, c.intervalo) : somarDias(data, 1));
    const n = Math.max(1, Math.floor(Number(quantidade) || 1));
    if (c.tipo === "D" || c.financiamento !== "L") return [{ parcela: c.tipo === "D" ? n : 1, vencimento: venc, bruto, liquido: r2(bruto - (taxa * bruto) / 100) }];
    const totalLiq = r2(bruto - (taxa * bruto) / 100);
    const lista = [];
    let soma = 0;
    for (let k = 1; k <= n; k++) {
        const b = k < n ? r2(bruto / n) : r2(bruto - soma);
        soma = r2(soma + b);
        lista.push({ parcela: k, vencimento: somarDias(venc, (Number(c.intervalo) || 0) * (k - 1)), bruto: b, liquido: n === 1 ? totalLiq : r2(totalLiq / n) });
    }
    return lista;
}

/** Aviso da nota de débito criada pela antecipação (prazo para emitir). */
export const avisoNotaDebito = (nd) => (nd && nd.id
    ? `<div class="alert alert-warning small text-left mt-3 mb-0"><i class="fas fa-file-invoice-dollar mr-1"></i>Recebimento antecipado: emita a <b>nota de débito</b> até <b>${dataBr(nd.prazo)}</b> em Vendas &gt; Faturamento &gt; Notas de débito de antecipações (dispensada se o pedido for faturado em até 5 dias).</div>`
    : "");

const nomeCartao = (c) => `${c.nome} · ${c.tipo === "D" ? "débito" : c.financiamento === "L" ? "crédito parcelado pela loja" : "crédito"} · ${c.conta_nome || `conta ${c.conta}`}`;

/** Janela de baixa de títulos a receber. */
export async function abrirBaixaReceber({ codigos, aoConcluir }) {
    const lista = [...new Set((codigos || []).map(String))].filter(Boolean);
    if (!lista.length) return toastr["info"]("Selecione ao menos um título.");
    if (lista.length > 100) return Swal.fire({ icon: "info", title: "Muitos títulos", text: "Baixe até 100 títulos por vez.", confirmButtonColor: "#3d5170" });
    const r = await api_requisicao("GET", `/baixa_titulos/preparar?codigos=${encodeURIComponent(lista.join(","))}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível preparar a baixa");
    const p = r.dados;
    const bloqueados = p.titulos.filter((t) => t.bloqueio);
    const titulos = p.titulos.filter((t) => !t.bloqueio);
    if (!titulos.length) return Swal.fire({ icon: "info", title: "Nada a baixar", html: bloqueados.map((t) => esc(t.bloqueio)).join("<br>"), confirmButtonColor: "#3d5170" });

    const perm = (c) => !!(p.permissoes[c] && p.permissoes[c].liberado);
    const aviso = (c) => (p.permissoes[c] && p.permissoes[c].aviso) || "";
    const noCaixa = p.destino.tipo === "caixa";
    const clientes = [...new Set(titulos.map((t) => String(t.cliente)))];
    const umCliente = clientes.length === 1;
    const podeCredito = perm("102.37");
    const podeData = perm("102.24");
    const podeJuros = perm("102.22");
    const podeDesconto = perm("102.25") && (perm("102.17") || p.parametros.desc_max > 0);
    const avisoDesconto = !perm("102.25") ? aviso("102.25") : !perm("102.17") && p.parametros.desc_max <= 0 ? aviso("102.17") : "";
    const estado = {
        data: p.data, titulos: titulos.map((t) => ({ ...t, ajusteJuros: false })), cheques: [], cartoes: [],
        credito: p.credito ? { ...p.credito } : null, trocoManual: null,
    };
    const opcoesContas = (lista2, vazio) => `<option value="">${vazio}</option>${lista2.map((c) => `<option value="${esc(c.codigo)}">${esc(c.codigo)} - ${esc(c.nome)}</option>`).join("")}`;
    const antecipadoPadrao = titulos.some((t) => t.antecipado);
    const semMovConta = !noCaixa && titulos[0] && titulos[0].movimento_conta === false;
    // Título com boleto em rateio no banco: a baixa manual não lança a parte dos fornecedores (só a baixa pelo retorno)
    const avisosRateio = titulos.map((t) => t.aviso_rateio).filter(Boolean);
    // Boleto registrado no banco e ainda em aberto: a baixa do boleto é pedida ao banco junto, como no SAX desktop
    const comBoleto = titulos.filter((t) => t.boleto_banco && t.boleto_banco.pelo_saxweb);
    const semBaixaBoleto = titulos.filter((t) => t.boleto_banco && !t.boleto_banco.pelo_saxweb);
    const nomesTitulos = (l) => l.map((t) => esc(t.documento || t.codigo)).join(", ");

    // Título corrigido pelo índice financeiro: o valor já vem corrigido até o mês da data do recebimento
    const valorTitulo = (t) => `${moeda(t.valor)}${t.correcao ? `<div class="grid-subtitulo" title="Corrigido pelo índice ${esc(t.correcao.indice)} em ${t.correcao.meses} mês(es)">original ${moeda(t.correcao.valor_original)}<br>corrigido pelo ${esc(t.correcao.indice)}</div>` : ""}${Number(t.acrescimo) ? `<div class="grid-subtitulo">+ acréscimo ${moeda(t.acrescimo)}</div>` : ""}`;
    const linhaTitulo = (t, i) => {
        const campo = (nome, valor, travado, avisoCampo, extra = "") => `<div class="d-flex align-items-center">
            <input type="text" data-moeda class="form-control form-control-sm text-right bx-ajuste" data-i="${i}" data-campo="${nome}" inputmode="decimal"
                value="${valorCampo(valor)}" ${travado ? "readonly" : ""} ${extra} aria-label="${nome} do título ${esc(t.codigo)}">${travado ? cadeado(avisoCampo) : ""}</div>`;
        const maxDesc = !perm("102.17") && p.parametros.desc_max > 0 ? `max="${r2(t.valor * p.parametros.desc_max / 100)}"` : "";
        return `<tr data-i="${i}">
            <td><div class="grid-titulo">${esc(t.cliente_nome || `Cliente ${t.cliente}`)}</div>
                <div class="grid-subtitulo">Título ${esc(t.codigo)}${t.documento ? ` · doc. ${esc(t.documento)}` : ""} · vence ${dataBr(t.vencimento) || "—"}${t.dias_atraso > 0 ? ` · <span class="text-danger">${t.dias_atraso} dia(s) de atraso</span>` : ""}${t.tipo_recebimento_nome ? ` · ${esc(t.tipo_recebimento_nome)}` : ""}</div>
                ${t.originadores && t.originadores.length ? `<div class="small text-info mt-1"><i class="fas fa-object-group mr-1"></i>Gerado por agrupamento/desmembramento: baixa também, proporcionalmente, ${t.originadores.length === 1 ? "o título original" : `os ${t.originadores.length} títulos originais`} ${t.originadores.map((o) => `${esc(o.documento || o.codigo)} (${moeda(o.valor)})`).join(", ")}.</div>` : ""}</td>
            <td class="text-right grid-numero text-nowrap bx-valor">${valorTitulo(t)}</td>
            <td style="min-width:110px">${campo("desconto", t.desconto, !podeDesconto, avisoDesconto, maxDesc)}</td>
            <td style="min-width:110px">${campo("juros", t.juros, !podeJuros, aviso("102.22"))}</td>
            <td style="min-width:110px">${campo("multa", t.multa, !podeJuros, aviso("102.22"))}</td>
            <td class="text-right grid-numero font-weight-bold text-nowrap bx-devido"></td>
        </tr>`;
    };

    $("#modal-baixa-receber").remove();
    $("body").append(`
    <div class="modal fade" id="modal-baixa-receber" tabindex="-1" role="dialog" aria-labelledby="titulo_baixa_r" aria-hidden="true">
      <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <form class="modal-content" novalidate onsubmit="return false">
          <div class="modal-header">
            <div><h5 class="modal-title" id="titulo_baixa_r">Receber títulos</h5>
              <div class="grid-subtitulo">${titulos.length} ${titulos.length === 1 ? "título" : "títulos"}${umCliente ? ` · ${esc(titulos[0].cliente_nome)}` : " · vários clientes"}</div></div>
            <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
          </div>
          <div class="modal-body">
            ${noCaixa
                ? `<div class="alert alert-success d-flex align-items-start py-2" role="status"><i class="fas fa-cash-register fa-lg mr-2 mt-1"></i><div><b>Vai para o caixa ${esc(p.destino.caixa_nome)} (aberto)</b><div class="small">Dinheiro, Pix, cheques e cartões entram no caixa. Dinheiro no caixa agora: ${moeda(p.destino.saldo_dinheiro)}.</div></div></div>`
                : `<div class="alert alert-info d-flex align-items-start py-2" role="status"><i class="fas fa-university fa-lg mr-2 mt-1"></i><div><b>Você não tem caixa aberto: a baixa vai para a conta escolhida.</b><div class="small">Cheques ficam em carteira e cartões viram recebíveis (entram na conta no depósito e na conciliação do cartão). Pix só é recebido com o caixa aberto (Financeiro &gt; Movimento de caixa/balcão).</div></div></div>`}
            ${bloqueados.length ? `<div class="alert alert-warning small py-2">Ficaram de fora: ${bloqueados.map((t) => esc(t.bloqueio)).join(" ")}</div>` : ""}
            ${avisosRateio.length ? `<div class="alert alert-warning small py-2" role="alert"><i class="fas fa-random mr-1"></i>${avisosRateio.map(esc).join("<br>")}</div>` : ""}
            ${comBoleto.length ? `<div class="alert alert-info small py-2"><i class="fas fa-barcode mr-1"></i>${comBoleto.length === 1 ? "Este título tem" : `${comBoleto.length} títulos têm`} boleto em aberto no banco (${nomesTitulos(comBoleto)}): ao baixar, o Maestria ERP pede ao banco a baixa do boleto, para o cliente não pagar de novo.</div>` : ""}
            ${semBaixaBoleto.length ? `<div class="alert alert-warning small py-2" role="alert"><i class="fas fa-barcode mr-1"></i>O Maestria ERP não consegue baixar no banco o boleto de ${nomesTitulos(semBaixaBoleto)}: baixe o boleto no banco ou pelo SAX desktop. O título pode ser baixado aqui, depois de uma confirmação.</div>` : ""}
            ${semMovConta ? '<div class="alert alert-warning small py-2">O tipo de recebimento deste título não movimenta conta: a baixa não lança dinheiro na conta (como no SAX desktop).</div>' : ""}
            <div class="form-row">
              <div class="form-group col-6 col-lg-3">
                <label for="bxr_data" class="obrigatorio">Data do recebimento</label>
                <div class="d-flex align-items-center"><input type="date" id="bxr_data" class="form-control" value="${esc(p.data)}" ${podeData ? "" : "readonly"}>${podeData ? "" : cadeado(aviso("102.24"))}</div>
              </div>
              ${noCaixa ? "" : `<div class="form-group col-6 col-lg-4">
                <label for="bxr_conta" class="obrigatorio">Conta da baixa</label>
                <select id="bxr_conta" class="form-control">${opcoesContas(p.contas, "Escolha a conta")}</select>
              </div>`}
              <div class="form-group col-12 col-lg-5 d-flex flex-wrap align-items-end">
                ${noCaixa ? "" : `<div class="custom-control custom-checkbox mr-3 mb-2"><input type="checkbox" class="custom-control-input" id="bxr_conciliar" ${p.parametros.conciliacao_baixa ? "checked" : ""}><label class="custom-control-label" for="bxr_conciliar">Já conciliar na conta</label></div>`}
                <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="bxr_antecipar" ${antecipadoPadrao && umCliente ? "checked" : ""} ${umCliente ? "" : "disabled"}>
                  <label class="custom-control-label" for="bxr_antecipar">Antecipar <span class="text-muted small">(o valor pago vira crédito do cliente)</span></label></div>
              </div>
            </div>
            <div class="form-row ${antecipadoPadrao && umCliente ? "" : "d-none"}" id="bxr_pedido_grupo">
              <div class="form-group col-12 col-lg-7">
                <label for="bxr_pedido_texto">Pedido de venda da antecipação</label>
                <div class="input-group">
                  <input type="text" id="bxr_pedido_texto" class="form-control" readonly placeholder="Clique em buscar para escolher o pedido do cliente">
                  <input type="hidden" id="bxr_pedido">
                  <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" id="bxr_pedido_buscar" title="Buscar pedido"><i class="fas fa-search"></i></button>
                    <button type="button" class="btn btn-outline-secondary" id="bxr_pedido_limpar" title="Remover o pedido"><i class="fas fa-times"></i></button>
                  </div>
                </div>
                <div class="small text-muted mt-1">Reforma Tributária: o recebimento antecipado precisa da nota de débito, emitida com os itens do pedido do cliente (aprovado e com saldo a faturar). Obrigatório a partir do início da nota de débito da empresa.</div>
              </div>
            </div>
            <div class="table-responsive">
              <table class="table table-sm grid-padrao mb-1" style="min-width:680px">
                <thead><tr><th>Cliente / título</th><th class="text-right">Valor</th><th>Desconto</th><th>Juros</th><th>Multa</th><th class="text-right">A receber</th></tr></thead>
                <tbody>${estado.titulos.map(linhaTitulo).join("")}</tbody>
                <tfoot><tr><th colspan="5" class="text-right">Total a receber</th><th class="text-right grid-numero" id="bxr_total"></th></tr></tfoot>
              </table>
            </div>
            <p class="small text-muted mb-3">Juros e multa vêm calculados pelo tipo de recebimento para a data do recebimento.${!perm("102.17") && p.parametros.desc_max > 0 ? ` Desconto até ${p.parametros.desc_max}% do valor.` : ""}</p>

            <h6 class="font-weight-bold mb-2">Formas de recebimento</h6>
            <div class="form-row">
              <div class="col-12 col-md-6 col-xl-4 mb-3"><div class="border rounded p-2 h-100">
                <label for="bxr_dinheiro" class="font-weight-bold mb-1"><i class="fas fa-money-bill-wave mr-1"></i>Dinheiro</label>
                <div class="input-group input-group-sm"><input type="text" data-moeda id="bxr_dinheiro" class="form-control text-right bx-forma" inputmode="decimal" placeholder="0,00">
                  <div class="input-group-append"><button type="button" class="btn btn-outline-secondary bx-restante" data-alvo="#bxr_dinheiro" title="Preencher com o que falta">Falta</button></div></div>
              </div></div>
              <div class="col-12 col-md-6 col-xl-4 mb-3"><div class="border rounded p-2 h-100 ${noCaixa ? "" : "bg-light"}">
                <label for="bxr_pix" class="font-weight-bold mb-1"><i class="fas fa-qrcode mr-1"></i>Pix</label>
                ${noCaixa ? `<div class="input-group input-group-sm mb-1"><input type="text" data-moeda id="bxr_pix" class="form-control text-right bx-forma" inputmode="decimal" placeholder="0,00">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary bx-restante" data-alvo="#bxr_pix">Falta</button></div></div>
                  <select id="bxr_conta_pix" class="form-control form-control-sm" aria-label="Conta que recebe o Pix">${opcoesContas(p.contas_pix.filter((c) => c.configurada), p.contas_pix.length ? "Conta que recebe o Pix" : "Nenhuma conta movimenta Pix")}</select>`
                : '<div class="small text-muted">Pix só com o caixa aberto, como no SAX desktop. Sem caixa, lance o valor como dinheiro escolhendo a conta que recebeu o Pix.</div>'}
              </div></div>
              <div class="col-12 col-md-6 col-xl-4 mb-3"><div class="border rounded p-2 h-100">
                <div class="d-flex align-items-center"><span class="font-weight-bold"><i class="fas fa-user-tag mr-1"></i>Crédito do cliente</span>${podeCredito ? "" : cadeado(aviso("102.37"))}</div>
                <div id="bxr_credito_info" class="small text-muted mb-1"></div>
                ${p.parametros.credito_outro_cliente ? `<div class="input-group input-group-sm mb-1"><input type="text" id="bxr_credito_cliente" class="form-control" placeholder="Código de outro cliente" inputmode="numeric" ${podeCredito ? "" : "readonly"}>
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="bxr_credito_buscar" ${podeCredito ? "" : "disabled"}>Usar</button></div></div>` : ""}
                <div class="input-group input-group-sm"><input type="text" data-moeda id="bxr_credito" class="form-control text-right bx-forma" inputmode="decimal" placeholder="0,00" ${podeCredito ? "" : "readonly"}>
                  <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="bxr_credito_tudo" ${podeCredito ? "" : "disabled"}>Usar</button></div></div>
              </div></div>
              <div class="col-12 col-lg-6 mb-3"><div class="border rounded p-2 h-100">
                <div class="d-flex align-items-center"><span class="font-weight-bold"><i class="fas fa-money-check mr-1"></i>Cheques</span><span class="ml-auto font-weight-bold" id="bxr_total_cheques"></span></div>
                <div id="bxr_lista_cheques" class="small"></div>
                <button type="button" class="btn btn-sm btn-outline-secondary mt-1" id="bxr_novo_cheque"><i class="fas fa-plus mr-1"></i>Adicionar cheque</button>
                <div id="bxr_form_cheque" class="d-none mt-2 border-top pt-2">
                  <div class="form-row">
                    <div class="form-group col-4 col-sm-3 mb-2"><label class="small mb-0 obrigatorio" for="chq_banco">Banco</label><input id="chq_banco" class="form-control form-control-sm" maxlength="5" inputmode="numeric"></div>
                    <div class="form-group col-4 col-sm-3 mb-2"><label class="small mb-0 obrigatorio" for="chq_agencia">Agência</label><input id="chq_agencia" class="form-control form-control-sm" maxlength="10"></div>
                    <div class="form-group col-4 col-sm-3 mb-2"><label class="small mb-0 obrigatorio" for="chq_conta">Conta</label><input id="chq_conta" class="form-control form-control-sm" maxlength="20"></div>
                    <div class="form-group col-6 col-sm-3 mb-2"><label class="small mb-0 obrigatorio" for="chq_numero">Número</label><input id="chq_numero" class="form-control form-control-sm" maxlength="20"></div>
                    <div class="form-group col-6 col-sm-4 mb-2"><label class="small mb-0 obrigatorio" for="chq_valor">Valor</label><input id="chq_valor" type="text" data-moeda inputmode="decimal" class="form-control form-control-sm text-right"></div>
                    <div class="form-group col-6 col-sm-4 mb-2"><label class="small mb-0 obrigatorio" for="chq_vencimento">Bom para</label><input id="chq_vencimento" type="date" class="form-control form-control-sm" value="${esc(p.data)}"></div>
                    <div class="form-group col-6 col-sm-4 mb-2"><label class="small mb-0" for="chq_juros">Juros</label><input id="chq_juros" type="text" data-moeda inputmode="decimal" class="form-control form-control-sm text-right" value="0,00"></div>
                    <div class="form-group ${p.parametros.empresa_cheque ? "col-12 col-sm-7" : "col-12"} mb-2"><label class="small mb-0 obrigatorio" for="chq_emitente">Emitente</label><input id="chq_emitente" class="form-control form-control-sm" maxlength="100"></div>
                    ${p.parametros.empresa_cheque ? `<div class="form-group col-12 col-sm-5 mb-2"><label class="small mb-0" for="chq_filial">Empresa de depósito</label><select id="chq_filial" class="form-control form-control-sm"><option value="0">—</option>${(p.empresas || []).map((e) => `<option value="${esc(e.filial)}">${esc(e.filial)} - ${esc(e.nome)}</option>`).join("")}</select></div>` : ""}
                  </div>
                  <div class="d-flex"><button type="button" class="btn btn-sm btn-outline-secondary mr-2" id="chq_cancelar">Cancelar</button><button type="button" class="btn btn-sm btn-primary" id="chq_incluir">Incluir cheque</button></div>
                </div>
              </div></div>
              <div class="col-12 col-lg-6 mb-3"><div class="border rounded p-2 h-100">
                <div class="d-flex align-items-center"><span class="font-weight-bold"><i class="fas fa-credit-card mr-1"></i>Cartões</span><span class="ml-auto font-weight-bold" id="bxr_total_cartoes"></span></div>
                <div id="bxr_lista_cartoes" class="small"></div>
                <button type="button" class="btn btn-sm btn-outline-secondary mt-1" id="bxr_novo_cartao" ${p.cartoes.length ? "" : "disabled"}><i class="fas fa-plus mr-1"></i>Adicionar cartão</button>
                ${p.cartoes.length ? "" : '<div class="small text-muted">Nenhum cartão ativo nas contas das suas empresas (Financeiro &gt; Contas movimento &gt; Cartões).</div>'}
                <div id="bxr_form_cartao" class="d-none mt-2 border-top pt-2">
                  <div class="form-row">
                    <div class="form-group col-12 mb-2"><label class="small mb-0 obrigatorio" for="car_cartao">Cartão</label>
                      <select id="car_cartao" class="form-control form-control-sm">${p.cartoes.map((c) => `<option value="${esc(c.codigo)}">${esc(nomeCartao(c))}</option>`).join("")}</select></div>
                    <div class="form-group col-6 col-sm-4 mb-2"><label class="small mb-0 obrigatorio" for="car_valor">Valor</label><input id="car_valor" type="text" data-moeda inputmode="decimal" class="form-control form-control-sm text-right"></div>
                    <div class="form-group col-6 col-sm-3 mb-2"><label class="small mb-0" for="car_parcelas">Parcelas</label><input id="car_parcelas" type="number" min="1" max="99" step="1" class="form-control form-control-sm text-right" value="1"></div>
                    <div class="form-group col-12 col-sm-5 mb-2"><label class="small mb-0" for="car_vencimento">1º crédito</label><input id="car_vencimento" type="date" class="form-control form-control-sm"></div>
                    <div class="form-group col-6 mb-2"><label class="small mb-0" for="car_doc" id="car_doc_rotulo">DOC (comprovante)</label><input id="car_doc" class="form-control form-control-sm" maxlength="20"></div>
                    <div class="form-group col-6 mb-2"><label class="small mb-0" for="car_autorizacao">Autorização</label><input id="car_autorizacao" class="form-control form-control-sm" maxlength="20"></div>
                  </div>
                  <div class="table-responsive"><table class="table table-sm mb-2 small"><thead><tr><th>Parcela</th><th>Crédito em</th><th class="text-right">Bruto</th><th class="text-right">Líquido</th></tr></thead><tbody id="car_simulacao"></tbody></table></div>
                  <div class="d-flex"><button type="button" class="btn btn-sm btn-outline-secondary mr-2" id="car_cancelar">Cancelar</button><button type="button" class="btn btn-sm btn-primary" id="car_incluir">Incluir cartão</button></div>
                </div>
              </div></div>
            </div>

            <div class="border rounded p-2 mb-3 bg-light" id="bxr_resumo">
              <div class="form-row align-items-end">
                <div class="col-6 col-md-3 mb-2"><div class="small text-muted">Total a receber</div><div class="font-weight-bold" id="bxr_r_total"></div></div>
                <div class="col-6 col-md-3 mb-2"><div class="small text-muted">Informado</div><div class="font-weight-bold" id="bxr_r_informado"></div></div>
                <div class="col-6 col-md-3 mb-2" id="bxr_bloco_troco"><label class="small text-muted mb-0" for="bxr_troco">Troco</label>
                  <input type="text" data-moeda id="bxr_troco" class="form-control form-control-sm text-right" inputmode="decimal" value="0,00"></div>
                <div class="col-6 col-md-3 mb-2"><div class="small text-muted" id="bxr_r_rotulo">Falta</div><div class="font-weight-bold" id="bxr_r_diferenca"></div></div>
              </div>
              <div id="bxr_r_aviso" class="small"></div>
              <div class="custom-control custom-checkbox d-none" id="bxr_bloco_parcial"><input type="checkbox" class="custom-control-input" id="bxr_parcial"><label class="custom-control-label small" for="bxr_parcial" id="bxr_parcial_texto"></label></div>
            </div>

            <div class="form-group mb-0">
              <label for="bxr_historico">Histórico</label>
              <textarea id="bxr_historico" class="form-control" rows="2" maxlength="500" placeholder="Opcional: complementa o histórico padrão da baixa"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-primary" id="bxr_confirmar"><i class="fas fa-check mr-1"></i>Receber&nbsp;<span id="bxr_total_botao"></span></button>
          </div>
        </form>
      </div>
    </div>`);
    const $m = $("#modal-baixa-receber");
    const v = (sel) => r2(num($m.find(sel).val()));

    // ---------- cálculos ----------
    const devido = (t) => r2(t.valor - num(t.desconto) + num(t.juros) + num(t.multa) + num(t.acrescimo));
    const totalTitulos = () => r2(estado.titulos.reduce((s, t) => s + devido(t), 0));
    const totalCheques = () => r2(estado.cheques.reduce((s, c) => s + c.valor, 0));
    const totalCartoes = () => r2(estado.cartoes.reduce((s, c) => s + c.valor, 0));
    const informado = () => r2(v("#bxr_dinheiro") + (noCaixa ? v("#bxr_pix") : 0) + totalCheques() + totalCartoes() + v("#bxr_credito"));

    function mostrarCredito() {
        const c = estado.credito;
        const $info = $m.find("#bxr_credito_info");
        if (!c) {
            $info.text(umCliente ? "Cliente sem crédito." : p.parametros.credito_outro_cliente ? "Baixa de vários clientes: informe o código do cliente de quem vem o crédito." : "Baixa de vários clientes: o crédito só é usado na baixa de títulos de um cliente.");
            return;
        }
        $info.html(`${esc(c.nome || `Cliente ${c.cliente}`)}: disponível <b>${moeda(c.disponivel)}</b>${p.parametros.bloq_cred_cli ? " (só o liberado)" : ""}`);
        $m.find("#bxr_credito").attr("max", r2(c.disponivel));
    }

    function atualizar() {
        $m.find("tbody tr[data-i]").each(function () {
            const t = estado.titulos[Number($(this).data("i"))];
            const d = devido(t);
            $(this).find(".bx-devido").text(moeda(d)).toggleClass("text-danger", d <= 0);
        });
        const total = totalTitulos();
        const inf = informado();
        const antecipar = $m.find("#bxr_antecipar").is(":checked");
        $m.find("#bxr_total, #bxr_r_total").text(moeda(total));
        $m.find("#bxr_r_informado").text(moeda(inf));
        $m.find("#bxr_total_cheques").text(estado.cheques.length ? moeda(totalCheques()) : "");
        $m.find("#bxr_total_cartoes").text(estado.cartoes.length ? moeda(totalCartoes()) : "");
        const sobra = r2(inf - total);
        // Troco: vem com o valor a mais quando o parâmetro manda (ou sem 102.37 / com Antecipar); o usuário pode mudar
        let troco = v("#bxr_troco");
        if (sobra > TOL) {
            if (estado.trocoManual === null) {
                troco = p.parametros.campo_credito === "T" || !podeCredito || antecipar || !umCliente ? sobra : 0;
                $m.find("#bxr_troco").val(valorCampo(troco));
            }
            if (troco > sobra) { troco = sobra; $m.find("#bxr_troco").val(valorCampo(troco)); }
        } else if (troco !== 0) {
            troco = 0; estado.trocoManual = null; $m.find("#bxr_troco").val("0,00");
        }
        $m.find("#bxr_troco").prop("disabled", !(sobra > TOL));
        const pago = r2(inf - troco);
        const credito = r2(pago - total);
        const falta = r2(total - pago);
        const $av = $m.find("#bxr_r_aviso").empty().removeClass("text-danger text-success text-warning");
        $m.find("#bxr_bloco_parcial").addClass("d-none");
        if (falta > TOL) {
            $m.find("#bxr_r_rotulo").text("Falta");
            $m.find("#bxr_r_diferenca").text(moeda(falta)).addClass("text-danger");
            if (inf > 0) {
                if (estado.titulos.length === 1) {
                    $m.find("#bxr_bloco_parcial").removeClass("d-none");
                    const venc = p.parametros.atual_data_receb ? $m.find("#bxr_data").val() : estado.titulos[0].vencimento;
                    $m.find("#bxr_parcial_texto").text(`Baixa parcial: receber ${moeda(pago)} agora; o restante (${moeda(falta)}) fica em um título novo com vencimento em ${dataBr(venc)}${estado.titulos[0].correcao && !p.parametros.atual_data_receb ? ", gravado sem a correção do índice (que é refeita na baixa dele)" : ""}.`);
                } else {
                    $av.addClass("text-danger").text("Baixa parcial só é feita com um título: informe o total ou baixe um título por vez.");
                }
            }
        } else if (credito > TOL) {
            $m.find("#bxr_r_rotulo").text("Vira crédito do cliente");
            $m.find("#bxr_r_diferenca").text(moeda(credito)).removeClass("text-danger");
            if (antecipar) $av.addClass("text-danger").text("Com Antecipar, o valor a mais sai como troco.");
            else if (!podeCredito) $av.addClass("text-danger").html(`Sem permissão para gerar crédito: informe o valor a mais como troco. ${cadeado(aviso("102.37"))}`);
            else if (!umCliente) $av.addClass("text-danger").text("Baixa de vários clientes: o valor a mais precisa sair como troco.");
            else $av.addClass("text-success").text(`Será gerado um crédito de ${moeda(credito)} para o cliente.`);
        } else {
            $m.find("#bxr_r_rotulo").text("Falta");
            $m.find("#bxr_r_diferenca").text(moeda(0)).removeClass("text-danger");
            if (inf > 0) $av.addClass("text-success").text(troco > 0 ? `Valores conferem. Troco: ${moeda(troco)}.` : "Valores conferem.");
        }
        if (antecipar && inf > 0) $av.append(`<div class="text-muted">Antecipar: ${moeda(pago)} vira crédito do cliente.</div>`);
        $m.find("#bxr_total_botao").text(moeda(pago > 0 ? pago : total));
    }

    // ---------- títulos (ajustes e data) ----------
    $m.on("input", ".bx-ajuste", function () {
        const t = estado.titulos[Number($(this).data("i"))];
        t[$(this).data("campo")] = r2(num($(this).val()));
        if ($(this).data("campo") !== "desconto") t.ajusteJuros = true;
        atualizar();
    });
    $m.on("change", "#bxr_data", async () => {
        const data = $m.find("#bxr_data").val();
        if (!data) return;
        const novo = await api_requisicao("GET", `/baixa_titulos/preparar?codigos=${encodeURIComponent(lista.join(","))}&data=${data}`);
        if (!novo.ok) return;
        for (const t of estado.titulos) {
            const n = novo.dados.titulos.find((x) => String(x.codigo) === String(t.codigo));
            if (n) {
                t.valor = n.valor; t.correcao = n.correcao;
                $m.find(`tr[data-i="${estado.titulos.indexOf(t)}"] .bx-valor`).html(valorTitulo(t));
            }
            if (n && !t.ajusteJuros) {
                t.juros = n.juros; t.multa = n.multa; t.dias_atraso = n.dias_atraso;
                const i = estado.titulos.indexOf(t);
                $m.find(`tr[data-i="${i}"] [data-campo="juros"]`).val(valorCampo(n.juros));
                $m.find(`tr[data-i="${i}"] [data-campo="multa"]`).val(valorCampo(n.multa));
            }
        }
        atualizar();
    });

    // ---------- formas ----------
    $m.on("input", ".bx-forma, #bxr_antecipar", () => { estado.trocoManual = null; atualizar(); });
    $m.on("change", "#bxr_antecipar", () => {
        const marcado = $m.find("#bxr_antecipar").is(":checked");
        $m.find("#bxr_pedido_grupo").toggleClass("d-none", !marcado);
        if (marcado) $m.find("#bxr_credito").val("");
        $m.find("#bxr_credito, #bxr_credito_tudo").prop("disabled", marcado || !podeCredito);
        estado.trocoManual = null;
        atualizar();
    });
    $m.on("input", "#bxr_troco", () => { estado.trocoManual = v("#bxr_troco"); atualizar(); });
    $m.on("click", ".bx-restante", function () {
        const alvo = $(this).data("alvo");
        const atual = v(alvo);
        const falta = r2(totalTitulos() - (informado() - atual));
        $m.find(alvo).val(falta > 0 ? valorCampo(falta) : "");
        estado.trocoManual = null;
        atualizar();
    });
    $m.on("click", "#bxr_credito_tudo", () => {
        if (!estado.credito) return toastr["info"]("Sem crédito disponível.");
        const falta = r2(totalTitulos() - (informado() - v("#bxr_credito")));
        $m.find("#bxr_credito").val(valorCampo(Math.max(0, Math.min(estado.credito.disponivel, falta))));
        atualizar();
    });
    $m.on("click", "#bxr_credito_buscar", async () => {
        const cliente = String($m.find("#bxr_credito_cliente").val() || "").trim();
        if (!cliente) return $m.find("#bxr_credito_cliente").trigger("focus");
        const c = await api_requisicao("GET", `/baixa_titulos/credito?cliente=${encodeURIComponent(cliente)}&filial=${encodeURIComponent(titulos[0].filial)}`);
        if (!c.ok) return avisarErroApi(c, "Não foi possível consultar o crédito");
        estado.credito = c.dados;
        mostrarCredito();
        atualizar();
    });

    // Cheques
    const limparCheque = () => { $m.find("#bxr_form_cheque input").not("#chq_vencimento, #chq_juros").val(""); $m.find("#chq_juros").val("0,00"); $m.find("#bxr_form_cheque .is-invalid").removeClass("is-invalid"); };
    const desenharCheques = () => {
        $m.find("#bxr_lista_cheques").html(estado.cheques.map((c, i) => `<div class="d-flex align-items-center border-bottom py-1">
            <div><b>${moeda(c.valor)}</b> · banco ${esc(c.banco)} ag. ${esc(c.agencia)} cc ${esc(c.conta)} nº ${esc(c.numero)}<div class="text-muted">${esc(c.emitente)} · bom para ${dataBr(c.vencimento)}</div></div>
            <button type="button" class="btn btn-link text-danger btn-sm ml-auto bx-tirar-cheque" data-i="${i}" title="Tirar este cheque"><i class="fas fa-trash-alt"></i></button></div>`).join(""));
        atualizar();
    };
    $m.on("click", "#bxr_novo_cheque", () => {
        $m.find("#bxr_form_cheque").removeClass("d-none");
        const falta = r2(totalTitulos() - informado());
        if (falta > 0 && !$m.find("#chq_valor").val()) $m.find("#chq_valor").val(valorCampo(falta));
        $m.find("#chq_banco").trigger("focus");
    });
    $m.on("click", "#chq_cancelar", () => { limparCheque(); $m.find("#bxr_form_cheque").addClass("d-none"); });
    $m.on("click", "#chq_incluir", () => {
        const c = {
            banco: String($m.find("#chq_banco").val() || "").trim(), agencia: String($m.find("#chq_agencia").val() || "").trim(), conta: String($m.find("#chq_conta").val() || "").trim(),
            numero: String($m.find("#chq_numero").val() || "").trim(), valor: v("#chq_valor"), juros: v("#chq_juros"), vencimento: $m.find("#chq_vencimento").val(),
            emitente: String($m.find("#chq_emitente").val() || "").trim(), filial_deposito: Number($m.find("#chq_filial").val()) || 0,
        };
        const faltam = [["#chq_banco", "banco", c.banco], ["#chq_agencia", "agência", c.agencia], ["#chq_conta", "conta", c.conta], ["#chq_numero", "número", c.numero], ["#chq_valor", "valor", c.valor > 0], ["#chq_vencimento", "bom para", c.vencimento], ["#chq_emitente", "emitente", c.emitente]].filter((x) => !x[2]);
        $m.find("#bxr_form_cheque .is-invalid").removeClass("is-invalid");
        if (faltam.length) {
            faltam.forEach((x) => $m.find(x[0]).addClass("is-invalid"));
            toastr["warning"](`Informe ${faltam.map((x) => x[1]).join(", ")} do cheque.`);
            return $m.find(faltam[0][0]).trigger("focus");
        }
        if (estado.cheques.some((x) => `${x.banco}|${x.agencia}|${x.conta}|${x.numero}` === `${c.banco}|${c.agencia}|${c.conta}|${c.numero}`)) return toastr["warning"]("Este cheque já está na lista.");
        estado.cheques.push(c);
        limparCheque();
        $m.find("#bxr_form_cheque").addClass("d-none");
        estado.trocoManual = null;
        desenharCheques();
    });
    $m.on("click", ".bx-tirar-cheque", function () { estado.cheques.splice(Number($(this).data("i")), 1); estado.trocoManual = null; desenharCheques(); });

    // Cartões
    const cartaoEscolhido = () => p.cartoes.find((c) => String(c.codigo) === String($m.find("#car_cartao").val()));
    const simular = () => {
        const c = cartaoEscolhido();
        if (!c) return;
        const lista2 = parcelasCartao(c, { valor: v("#car_valor"), quantidade: $m.find("#car_parcelas").val(), vencimento: $m.find("#car_vencimento").val(), data: $m.find("#bxr_data").val() });
        $m.find("#car_simulacao").html(lista2.map((x) => `<tr><td>${x.parcela}</td><td>${dataBr(x.vencimento)}</td><td class="text-right">${moeda(x.bruto)}</td><td class="text-right">${moeda(x.liquido)}</td></tr>`).join("")
            + `<tr><td colspan="4" class="text-muted">Taxa ${String(c.taxa).replace(".", ",")}%${c.integrar_conciliadora === "S" ? " · integra com a MaestriaTech Conciliação" : ""}</td></tr>`);
    };
    const prepararCartao = () => {
        const c = cartaoEscolhido();
        if (!c) return;
        const data = $m.find("#bxr_data").val();
        $m.find("#car_vencimento").val(c.tipo === "C" ? somarDias(data, c.intervalo) : somarDias(data, 1));
        $m.find("#car_parcelas").val(c.parcelas_padrao || 1).prop("disabled", c.tipo === "D");
        const docObrigatorio = p.parametros.doc_obrigatorio || c.integrar_conciliadora === "S";
        $m.find("#car_doc_rotulo").toggleClass("obrigatorio", docObrigatorio);
        simular();
    };
    const desenharCartoes = () => {
        $m.find("#bxr_lista_cartoes").html(estado.cartoes.map((c, i) => {
            const cad = p.cartoes.find((x) => String(x.codigo) === String(c.cartao)) || {};
            return `<div class="d-flex align-items-center border-bottom py-1"><div><b>${moeda(c.valor)}</b> · ${esc(cad.nome || "")}${c.parcelas > 1 ? ` · ${c.parcelas}x` : ""}
                <div class="text-muted">1º crédito em ${dataBr(c.vencimento)}${c.doc ? ` · DOC ${esc(c.doc)}` : ""}</div></div>
                <button type="button" class="btn btn-link text-danger btn-sm ml-auto bx-tirar-cartao" data-i="${i}" title="Tirar este cartão"><i class="fas fa-trash-alt"></i></button></div>`;
        }).join(""));
        atualizar();
    };
    $m.on("click", "#bxr_novo_cartao", () => {
        $m.find("#bxr_form_cartao").removeClass("d-none");
        const falta = r2(totalTitulos() - informado());
        if (falta > 0 && !$m.find("#car_valor").val()) $m.find("#car_valor").val(valorCampo(falta));
        prepararCartao();
        $m.find("#car_cartao").trigger("focus");
    });
    $m.on("change", "#car_cartao", prepararCartao);
    $m.on("input change", "#car_valor, #car_parcelas, #car_vencimento", simular);
    $m.on("click", "#car_cancelar", () => { $m.find("#bxr_form_cartao").addClass("d-none"); });
    $m.on("click", "#car_incluir", () => {
        const c = cartaoEscolhido();
        const x = { cartao: c && c.codigo, valor: v("#car_valor"), parcelas: Math.max(1, Number($m.find("#car_parcelas").val()) || 1), vencimento: $m.find("#car_vencimento").val(), doc: String($m.find("#car_doc").val() || "").trim(), autorizacao: String($m.find("#car_autorizacao").val() || "").trim() };
        $m.find("#bxr_form_cartao .is-invalid").removeClass("is-invalid");
        const faltam = [];
        if (!c) faltam.push(["#car_cartao", "o cartão"]);
        if (!(x.valor > 0)) faltam.push(["#car_valor", "o valor"]);
        if (c && !x.doc && (p.parametros.doc_obrigatorio || c.integrar_conciliadora === "S")) faltam.push(["#car_doc", "o DOC"]);
        if (faltam.length) {
            faltam.forEach((f) => $m.find(f[0]).addClass("is-invalid"));
            toastr["warning"](`Informe ${faltam.map((f) => f[1]).join(", ")}.`);
            return $m.find(faltam[0][0]).trigger("focus");
        }
        estado.cartoes.push(x);
        $m.find("#car_valor, #car_doc, #car_autorizacao").val("");
        $m.find("#bxr_form_cartao").addClass("d-none");
        estado.trocoManual = null;
        desenharCartoes();
    });
    $m.on("click", ".bx-tirar-cartao", function () { estado.cartoes.splice(Number($(this).data("i")), 1); estado.trocoManual = null; desenharCartoes(); });

    // ---------- pedido da antecipação ----------
    const escolherPedido = (x) => {
        $m.find("#bxr_pedido").val(x ? x.codigo : "");
        $m.find("#bxr_pedido_texto").val(x ? textoVenda(x, "pedidos") : "").removeClass("is-invalid");
    };
    $m.on("click", "#bxr_pedido_buscar, #bxr_pedido_texto", () => buscarVenda({
        tela: "pedidos", titulo: "Pedido da antecipação", params: { cliente: clientes[0], situacao: "AI,AP,FP" },
        aoSelecionar: escolherPedido, aoLimpar: () => escolherPedido(null), temValor: () => !!$m.find("#bxr_pedido").val(),
    }));
    $m.on("click", "#bxr_pedido_limpar", () => escolherPedido(null));

    // ---------- gravar ----------
    $m.find("form").on("submit", async (e) => {
        e.preventDefault();
        const total = totalTitulos();
        const inf = informado();
        const troco = v("#bxr_troco");
        const pago = r2(inf - troco);
        const faltam = [];
        if (!$m.find("#bxr_data").val()) faltam.push(["#bxr_data", "data do recebimento"]);
        if (!noCaixa && !$m.find("#bxr_conta").val()) faltam.push(["#bxr_conta", "conta da baixa"]);
        if (noCaixa && v("#bxr_pix") > 0 && !$m.find("#bxr_conta_pix").val()) faltam.push(["#bxr_conta_pix", "conta que recebe o Pix"]);
        if (!(inf > 0)) faltam.push(["#bxr_dinheiro", "valor recebido (em alguma forma)"]);
        $m.find(".is-invalid").removeClass("is-invalid");
        faltam.forEach(([sel]) => $m.find(sel).addClass("is-invalid"));
        const problemas = [];
        if (faltam.length) problemas.push(`Faltam: <b>${faltam.map((f) => f[1]).join(", ")}</b>.`);
        if (estado.titulos.some((t) => devido(t) <= 0)) problemas.push("Há título com valor a receber zerado ou negativo (desconto maior que o valor).");
        if (total - pago > TOL && inf > 0 && estado.titulos.length > 1) problemas.push("Baixa parcial só é feita com um título.");
        if (total - pago > TOL && inf > 0 && estado.titulos.length === 1 && !$m.find("#bxr_parcial").is(":checked")) problemas.push("O valor informado é menor que o total: marque a confirmação da baixa parcial ou complete o valor.");
        if (estado.credito && v("#bxr_credito") > r2(estado.credito.disponivel) + TOL) problemas.push(`O crédito usado passa do disponível (${moeda(estado.credito.disponivel)}).`);
        if (problemas.length) {
            await Swal.fire({ icon: "warning", title: "Revise a baixa", html: problemas.join("<br>"), confirmButtonColor: "#3d5170" });
            if (faltam.length) $m.find(faltam[0][0]).trigger("focus");
            return;
        }
        const corpo = {
            tipo: "R", data: $m.find("#bxr_data").val(), historico: String($m.find("#bxr_historico").val() || "").trim(),
            titulos: estado.titulos.map((t) => ({ codigo: String(t.codigo), desconto: r2(t.desconto), juros: r2(t.juros), multa: r2(t.multa) })),
            troco, antecipar: $m.find("#bxr_antecipar").is(":checked"), parcial: $m.find("#bxr_parcial").is(":checked"),
            formas: {
                dinheiro: v("#bxr_dinheiro"),
                pix: noCaixa ? { valor: v("#bxr_pix"), conta: Number($m.find("#bxr_conta_pix").val()) || 0 } : { valor: 0, conta: 0 },
                cheques: estado.cheques, cartoes: estado.cartoes,
                credito: { cliente: estado.credito ? String(estado.credito.cliente) : "", valor: v("#bxr_credito") },
            },
        };
        if (!noCaixa) { corpo.conta = Number($m.find("#bxr_conta").val()); corpo.conciliar = $m.find("#bxr_conciliar").is(":checked"); }
        // Antecipação de pedido (nota de débito): a API confere o pedido e, a partir do início da nota de débito, exige-o (422)
        if (corpo.antecipar && Number($m.find("#bxr_pedido").val()) > 0) {
            corpo.orcamento = Number($m.find("#bxr_pedido").val());
            corpo.antecipacao_pedido = "S";
        }
        const $b = $m.find("#bxr_confirmar").prop("disabled", true);
        let resp = await api_requisicao("POST", "/baixa_titulos", corpo);
        // O banco não baixou o boleto: como o SAX desktop, o usuário decide se baixa o título assim mesmo
        if (!resp.ok && resp.status === 409 && resp.dados && resp.dados.boleto_nao_baixado) {
            const boletos = Array.isArray(resp.dados.boletos) ? resp.dados.boletos : [];
            const seguir = await Swal.fire({
                icon: "warning", title: "O boleto não foi baixado no banco",
                html: `<ul class="small text-left mb-2">${boletos.slice(0, 10).map((x) => `<li><b>${esc(x.documento || x.codigo)}</b>: ${esc(x.motivo)}</li>`).join("")}${boletos.length > 10 ? `<li>e mais ${boletos.length - 10}</li>` : ""}</ul>
                    <p class="small mb-0">Nenhum título foi baixado. Confira se o cliente não pagou também o boleto. Se baixar o título mesmo assim e o boleto ainda estiver em aberto, baixe-o no banco ou pelo SAX desktop.</p>`,
                showCancelButton: true, confirmButtonText: "Baixar o título mesmo assim", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
            });
            if (!seguir.isConfirmed) return $b.prop("disabled", false);
            resp = await api_requisicao("POST", "/baixa_titulos", { ...corpo, boleto_em_aberto: true });
        }
        $b.prop("disabled", false);
        if (!resp.ok) {
            if (resp.status === 422 && corpo.antecipar && !corpo.orcamento) $m.find("#bxr_pedido_texto").addClass("is-invalid");
            return avisarErroApi(resp, "Não foi possível baixar");
        }
        $m.modal("hide");
        const d = resp.dados;
        const detalhes = [];
        if (d.cheques && d.cheques.length) detalhes.push(`${d.cheques.length} cheque(s) cadastrado(s)`);
        const originais = (d.titulos || []).reduce((s, t) => s + ((t.originadores || []).length), 0);
        if (originais) detalhes.push(`${originais} título(s) original(is) do agrupamento baixado(s)`);
        if (d.recebiveis && d.recebiveis.length) detalhes.push(`${d.recebiveis.length} recebível(is) de cartão`);
        const nd = d.nota_debito;
        if (aoConcluir) aoConcluir(d);
        const x = await Swal.fire({
            icon: "success", title: d.parcial ? "Baixa parcial feita" : "Baixa feita",
            html: `${esc(d.message)}${detalhes.length ? `<br><small class="text-muted">${detalhes.join(" · ")}</small>` : ""}${avisoNotaDebito(nd)}`,
            confirmButtonColor: "#3d5170", showDenyButton: !!nd, denyButtonText: "Abrir notas de débito", denyButtonColor: "#6c757d",
        });
        if (x.isDenied) window.open(`${window.base_url || ""}/sales/nota_debito_antecipacao?id=${encodeURIComponent(nd.id)}`, "_blank");
        // Integração contábil, como nos pagamentos; depois, a nota da parcela em empresa que fatura ao receber
        if (d.contabil && d.contabil.integrar) await perguntarLoteContabil(d.contabil);
        if (d.faturar && !avisoPermissao("gerar-faturamento")) await oferecerFaturamento(d.faturar, { aoConcluir: () => { if (aoConcluir) aoConcluir(d); } });
    });

    $m.on("hidden.bs.modal", () => $m.remove());
    $m.on("shown.bs.modal", () => $m.find("#bxr_dinheiro").trigger("focus"));
    mostrarCredito();
    if ($m.find("#bxr_antecipar").is(":checked")) $m.find("#bxr_credito, #bxr_credito_tudo").prop("disabled", true);
    atualizar();
    $m.modal("show");
}

/** Estorno da baixa de um título a receber: mostra antes o que será desfeito (títulos baixados juntos, cheques, cartões, crédito). */
export async function estornarBaixaReceber({ codigo, documento, aoConcluir }) {
    const previa = await api_requisicao("POST", "/baixa_titulos/estorno", { tipo: "R", codigo: String(codigo), simular: true });
    if (!previa.ok) return avisarErroApi(previa, "Não é possível estornar esta baixa");
    const p = previa.dados;
    const itens = [];
    if (p.titulos.length > 1) itens.push(`<li><b>${p.titulos.length} títulos</b> baixados juntos voltam a ficar em aberto: ${p.titulos.map((t) => esc(t.documento || t.codigo)).join(", ")}</li>`);
    if (p.sessoes.length) itens.push(`<li>Os lançamentos saem do caixa ${p.sessoes.map(esc).join(", ")}.</li>`);
    if (p.cheques.length) itens.push(`<li>${p.cheques.length} cheque(s) recebido(s) excluído(s): ${p.cheques.map((c) => `nº ${esc(c.numero)} (${moeda(c.valor)})`).join(", ")}</li>`);
    if (p.cartoes.length) itens.push(`<li>${p.cartoes.length} recebível(is) de cartão excluído(s), total ${moeda(p.cartoes.reduce((s, c) => s + c.valor, 0))}</li>`);
    if (p.creditos.length) itens.push(`<li>Crédito do cliente desfeito: ${p.creditos.map((c) => `${c.tipo === "C" ? "gerado" : "usado"} ${moeda(c.valor)}`).join(", ")}</li>`);
    if (p.antecipados.length) itens.push("<li>O crédito do pagamento antecipado é estornado do cliente.</li>");
    if (p.originadores && p.originadores.length) itens.push(`<li>${p.originadores.length === 1 ? "O título original" : `Os ${p.originadores.length} títulos originais`} do agrupamento/desmembramento também voltam a ficar em aberto: ${p.originadores.map((o) => `${esc(o.documento || o.codigo)} (${moeda(o.valor)})`).join(", ")}</li>`);
    const lotes = p.lotes_contabeis || [];
    if (lotes.length) itens.push(`<li>${lotes.length === 1 ? "O lote contábil" : "Os lotes contábeis"} ${lotes.map((l) => `${esc(l.id)} (${moeda(l.total)})`).join(", ")} da baixa ${lotes.length === 1 ? "é excluído" : "são excluídos"}.</li>`);
    const c = await Swal.fire({
        icon: "warning", title: "Estornar a baixa?",
        html: `<p class="mb-2">Título ${esc(codigo)}${documento ? ` · doc. ${esc(documento)}` : ""}</p>
            <p class="small text-muted mb-1">O título volta a ficar em aberto e os lançamentos da baixa são excluídos do caixa ou da conta.</p>
            ${itens.length ? `<ul class="small text-left mb-0">${itens.join("")}</ul>` : ""}`,
        showCancelButton: true, confirmButtonText: "Estornar baixa", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", "/baixa_titulos/estorno", { tipo: "R", codigo: String(codigo) });
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar a baixa");
    toastr["success"](r.dados.message);
    if (aoConcluir) aoConcluir(r.dados);
}
