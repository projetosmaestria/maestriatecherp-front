import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarNota, textoNota } from "../../../helpers/buscas/nota.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { estado, lerNum, arred, fmt, reais, escapar, mudou, semPermissao, editar, guardarNome, nomeDe } from "./util.js";

/*
 * Financeiro, vendedores e notas referenciadas da nota de saída manual:
 *  - parcelas: as da forma de pagamento (calculadas pela prévia da API) ou digitadas. Editar as da forma exige 031.19
 *    (ou 031.12); sem forma (personalizada), 031.11; o rateio das contas a pagar (destinatário fornecedor), 115.21;
 *  - vendedores: o padrão vem da prévia (cliente ou quem lança, pelo parâmetro); trocar exige 031.03;
 *  - referenciadas: notas do Maestria ERP pela busca de notas compartilhada.
 */

let tipos = [];
export function definirTipos(lista) { tipos = lista; }
const nomeTipo = (codigo) => (tipos.find((t) => Number(t.codigo) === Number(codigo)) || {}).nome || (codigo ? `Tipo ${codigo}` : "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/* ---------- parcelas ---------- */

function parcelasDaTela() {
    if (estado.parcelas) return estado.parcelas;
    return (estado.previa && Array.isArray(estado.previa.parcelas)) ? estado.previa.parcelas : [];
}

const historicoDe = (n) => estado.historicos[n] || estado.historicos.todas || "";

/** Ações da parcela (▾): histórico sempre; rateio e remover só com as parcelas digitadas. */
function menuParcela(p, n, { editando, fornecedor }) {
    const item = (classe, icone, texto) => `<a class="dropdown-item ${classe}" href="#"><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    return `<div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Ações da parcela"><span class="sr-only">Ações da parcela ${n + 1}</span></button>
            <div class="dropdown-menu dropdown-menu-right">
                ${item("ns-p-historico", "fa-comment-alt", "Histórico desta parcela")}${item("ns-p-historico-todas", "fa-comments", "Histórico de todas as parcelas")}
                ${editando && fornecedor ? item("ns-p-ratear", "fa-sitemap", `Ratear em planos financeiros${p.rateio && p.rateio.length ? ` (${p.rateio.length})` : ""}`) : ""}
                ${editando ? `<div class="dropdown-divider"></div>${item("ns-p-remover", "fa-trash-alt", '<span class="text-danger">Remover a parcela</span>')}` : ""}
            </div>
        </div>`;
}
const linhaHistorico = (n) => (historicoDe(n + 1) ? `<div class="grid-subtitulo text-truncate" title="${escapar(historicoDe(n + 1))}">${escapar(historicoDe(n + 1))}</div>` : "");

/** Histórico do título: de uma parcela ou de todas (NF.pas l. 54738 e 54757). */
function editarHistorico(n) {
    const todas = n === null;
    editar({
        titulo: todas ? "Histórico de todas as parcelas" : `Histórico da parcela ${n + 1}`,
        corpo: `<div class="form-group"><label for="ns_p_historico">Histórico</label><textarea id="ns_p_historico" class="form-control" rows="4" maxlength="500">${escapar(todas ? estado.historicos.todas || "" : historicoDe(n + 1))}</textarea></div>
            <div class="ajuda">Vai para o título no ${estado.destinatario && estado.destinatario.tipo === "F" ? "contas a pagar. Em branco, o título fica sem histórico." : "contas a receber. Em branco, o título leva as observações da nota."}${todas ? " Troca também o histórico das parcelas que já tinham um próprio." : ""}</div>`,
        aoConfirmar: ($m) => {
            const v = String($m.find("#ns_p_historico").val() || "").trim();
            if (todas) estado.historicos = v ? { todas: v } : {};
            else if (v && v !== estado.historicos.todas) estado.historicos[n + 1] = v;
            else delete estado.historicos[n + 1];
            desenharParcelas();
            mudou();
            return true;
        },
    });
}

export function desenharParcelas() {
    const editando = Array.isArray(estado.parcelas);
    const fornecedor = estado.destinatario && estado.destinatario.tipo === "F";
    const lista = parcelasDaTela();
    const $tb = $("#ns_tabela_parcelas tbody");
    if (!lista.length && !editando) {
        $tb.html(`<tr><td colspan="5" class="text-muted">${estado.previa ? "Sem parcelas: confira o total da nota e a forma de pagamento." : "As parcelas aparecem com o total da nota."}</td></tr>`);
    } else if (!editando) {
        $tb.html(lista.map((p, n) => `<tr data-indice="${n}"><td>${escapar(p.parcela)}</td><td>${dataBr(p.vencimento)}${linhaHistorico(n)}</td><td class="text-right grid-numero">${fmt(p.valor)}</td><td class="d-none d-md-table-cell">${escapar(nomeTipo(p.tipo))}</td><td class="ns-col-acoes">${menuParcela(p, n, { editando, fornecedor })}</td></tr>`).join(""));
    } else {
        $tb.html(lista.map((p, n) => `
            <tr data-indice="${n}">
                <td>${n + 1}</td>
                <td><input type="date" class="form-control form-control-sm ns-p-venc" value="${escapar(p.vencimento || "")}" aria-label="Vencimento da parcela ${n + 1}">${linhaHistorico(n)}</td>
                <td class="text-right"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right ns-p-valor" value="${fmt(p.valor)}" aria-label="Valor da parcela ${n + 1}"></td>
                <td class="d-none d-md-table-cell"><select class="form-control form-control-sm ns-p-tipo" aria-label="Tipo da parcela ${n + 1}"><option value="">-</option>${tipos.map((t) => `<option value="${t.codigo}" ${Number(t.codigo) === Number(p.tipo) ? "selected" : ""}>${escapar(t.nome)}</option>`).join("")}</select></td>
                <td class="ns-col-acoes">
                    ${menuParcela(p, n, { editando, fornecedor })}
                </td>
            </tr>`).join("") + `<tr><td colspan="5"><button type="button" class="btn btn-sm btn-outline-secondary" id="ns_parcela_incluir"><i class="fas fa-plus mr-1"></i> Incluir parcela</button></td></tr>`);
    }
    const soma = arred(lista.reduce((s, p) => s + (Number(p.valor) || 0), 0));
    const total = estado.previa && estado.previa.totais ? estado.previa.totais.total : 0;
    $("#ns_parcelas_editar").toggleClass("d-none", editando);
    $("#ns_parcelas_refazer").toggleClass("d-none", !editando || !Number($("#ns_forma").val()));
    $("#ns_parcelas_ajuda").html(editando
        ? `Parcelas digitadas: a soma (${reais(soma)}) tem de bater com o total a cobrar${total ? ` (${reais(total)} na nota)` : ""}.`
        : "As parcelas seguem a forma de pagamento e o total da nota.");
}

function editarParcelas() {
    const forma = Number($("#ns_forma").val()) || 0;
    if (forma && estado.destinatario && estado.destinatario.tipo === "C" && semPermissao("vencimentos")) return;
    const atuais = parcelasDaTela();
    estado.parcelas = atuais.map((p) => ({ parcela: p.parcela, valor: p.valor, vencimento: p.vencimento, tipo: p.tipo, rateio: p.rateio || null }));
    if (!estado.parcelas.length) estado.parcelas.push({ parcela: 1, valor: estado.previa && estado.previa.totais ? estado.previa.totais.total : 0, vencimento: $("#ns_data_emissao").val(), tipo: 0 });
    desenharParcelas();
    mudou();
}

function ratear(indice) {
    if (semPermissao("ratear")) return;
    const p = estado.parcelas[indice];
    const linhas = (p.rateio || []).map((l) => ({ ...l }));
    if (!linhas.length) linhas.push({ plano: estado.plano ? estado.plano.codigo : 0, plano_texto: estado.plano ? estado.plano.texto : "", centro: estado.centro ? estado.centro.codigo : 0, centro_texto: estado.centro ? estado.centro.texto : "", percentual: 100 });
    const desenhar = ($m) => {
        $m.find("#ns_rateio_linhas").html(linhas.map((l, n) => `
            <div class="form-row align-items-end border-bottom pb-2 mb-2" data-n="${n}">
                <div class="form-group col-12 col-md-5 mb-1"><label class="small mb-0">Plano financeiro</label>
                    <div class="input-group input-group-sm"><input type="text" class="form-control" readonly value="${escapar(l.plano_texto || (l.plano ? l.plano : ""))}" placeholder="Escolha"><div class="input-group-append"><button type="button" class="btn btn-outline-secondary ns-r-plano"><i class="fas fa-search"></i><span class="sr-only">Buscar plano</span></button></div></div></div>
                <div class="form-group col-12 col-md-4 mb-1"><label class="small mb-0">Centro de custo</label>
                    <div class="input-group input-group-sm"><input type="text" class="form-control" readonly value="${escapar(l.centro_texto || (l.centro ? l.centro : ""))}" placeholder="Opcional"><div class="input-group-append"><button type="button" class="btn btn-outline-secondary ns-r-centro"><i class="fas fa-search"></i><span class="sr-only">Buscar centro de custo</span></button></div></div></div>
                <div class="form-group col-8 col-md-2 mb-1"><label class="small mb-0">%</label><input type="text" inputmode="decimal" class="form-control form-control-sm text-right ns-r-perc" value="${fmt(l.percentual)}"></div>
                <div class="form-group col-4 col-md-1 mb-1 text-right"><button type="button" class="btn btn-sm btn-light border ns-r-remover" title="Remover"><i class="fas fa-times"></i><span class="sr-only">Remover</span></button></div>
            </div>`).join(""));
    };
    editar({
        titulo: `Rateio da parcela ${indice + 1}`, subtitulo: `Valor ${reais(p.valor)} · a soma dos percentuais tem de dar 100%`, tamanho: "modal-lg",
        corpo: '<div id="ns_rateio_linhas"></div><button type="button" class="btn btn-sm btn-outline-secondary" id="ns_rateio_incluir"><i class="fas fa-plus mr-1"></i> Incluir linha</button>',
        remover: p.rateio && p.rateio.length ? { rotulo: "Tirar o rateio", acao: () => { p.rateio = null; desenharParcelas(); mudou(); } } : null,
        aoAbrir: ($m) => {
            desenhar($m);
            const n = (el) => Number($(el).closest("[data-n]").data("n"));
            $m.on("input", ".ns-r-perc", function () { linhas[n(this)].percentual = lerNum($(this).val()) || 0; });
            $m.on("click", ".ns-r-remover", function () { linhas.splice(n(this), 1); desenhar($m); });
            $m.on("click", "#ns_rateio_incluir", () => { linhas.push({ plano: 0, centro: 0, percentual: 0 }); desenhar($m); });
            $m.on("click", ".ns-r-plano", function () {
                const l = linhas[n(this)];
                abrirBusca({ ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro do rateio" }), aoSelecionar: (r) => { l.plano = r.codigo; l.plano_texto = textoPlanoFinanceiro({ codigo: r.codigo, nome: r.nome ?? r.titulo }); desenhar($m); } });
            });
            $m.on("click", ".ns-r-centro", function () {
                const l = linhas[n(this)];
                abrirBusca({ ...configBuscaCentroCusto({ titulo: "Centro de custo do rateio" }), aoSelecionar: (r) => { l.centro = r.codigo; l.centro_texto = textoCentroCusto({ codigo: r.codigo, nome: r.nome ?? r.titulo }); desenhar($m); } });
            });
        },
        aoConfirmar: () => {
            if (linhas.some((l) => !l.plano)) { toastr.warning("Escolha o plano financeiro de cada linha."); return false; }
            const soma = arred(linhas.reduce((s, l) => s + (Number(l.percentual) || 0), 0), 3);
            if (Math.abs(soma - 100) > 0.001) { toastr.warning(`A soma dos percentuais é ${fmt(soma)}%: tem de dar 100%.`); return false; }
            p.rateio = linhas;
            desenharParcelas();
            mudou();
            return true;
        },
    });
}

/** Troca da forma de pagamento: confere as permissões (031.02 outra forma do cliente; 031.11 personalizada). */
function trocouForma() {
    const $f = $("#ns_forma");
    const nova = Number($f.val()) || 0;
    const anterior = Number($f.data("anterior")) || 0;
    const cliente = estado.destinatario && estado.destinatario.tipo === "C";
    const padrao = cliente ? Number(estado.destinatario.forma) || 0 : 0;
    if (cliente && !nova && semPermissao("personalizada")) { $f.val(anterior || ""); return false; }
    if (cliente && nova && padrao && nova !== padrao && semPermissao("forma")) { $f.val(anterior || ""); return false; }
    $f.data("anterior", nova);
    estado.parcelas = nova ? null : (estado.parcelas || []);
    if (!nova && !estado.parcelas.length) estado.parcelas.push({ parcela: 1, valor: estado.previa && estado.previa.totais ? estado.previa.totais.total : 0, vencimento: $("#ns_data_emissao").val(), tipo: 0 });
    desenharParcelas();
    mudou();
    return true;
}

/* ---------- vendedores ---------- */

export function desenharVendedores() {
    const lista = estado.vendedores || estado.vendedoresPadrao.map((c) => ({ codigo: c, texto: nomeDe("vendedor", c) || `Vendedor ${c}` }));
    $("#ns_vendedores_lista").html(lista.length
        ? lista.map((v, n) => `<span class="badge badge-light border p-2 d-inline-flex align-items-center">${escapar(v.texto)}<button type="button" class="close ml-2 ns-vendedor-remover" data-n="${n}" aria-label="Tirar o vendedor ${escapar(v.texto)}" style="font-size:1rem">&times;</button></span>`).join("")
        : '<span class="text-muted small">Sem vendedor (sem comissão).</span>');
}

function mexerVendedores(fn) {
    if (semPermissao("vendedor")) return;
    if (!estado.vendedores) estado.vendedores = estado.vendedoresPadrao.map((c) => ({ codigo: c, texto: nomeDe("vendedor", c) || `Vendedor ${c}` }));
    fn();
    desenharVendedores();
    mudou();
}

/* ---------- referenciadas ---------- */

export function desenharReferenciadas() {
    $("#ns_lista_referenciadas").html(estado.referenciadas.map((r, n) => `
        <div class="d-flex align-items-center justify-content-between border rounded px-2 py-1 mb-2">
            <span>${escapar(r.texto)}</span>
            <button type="button" class="btn btn-sm btn-light border ns-ref-remover" data-n="${n}" title="Tirar a nota"><i class="fas fa-times"></i><span class="sr-only">Tirar a nota</span></button>
        </div>`).join("") || '<p class="ajuda">Nenhuma nota referenciada.</p>');
    $("#ns_qtd_referenciadas").text(estado.referenciadas.length || "");
}

function incluirReferenciada() {
    if (!estado.filial) return toastr.info("Escolha a empresa antes.");
    const params = { filial: estado.filial, cli_for: "" };
    if (estado.destinatario) params[estado.destinatario.tipo === "F" ? "fornecedor" : "cliente"] = estado.destinatario.codigo;
    buscarNota({
        titulo: "Nota referenciada",
        params,
        aoSelecionar: (r) => {
            if (estado.referenciadas.some((x) => Number(x.codigo) === Number(r.codigo))) return toastr.info("Esta nota já está entre as referenciadas.");
            estado.referenciadas.push({ codigo: Number(r.codigo), texto: textoNota(r) });
            desenharReferenciadas();
            mudou();
        },
    });
}

/* ---------- ligação ---------- */

export function iniciarFinanceiro() {
    $("#ns_parcelas_editar").on("click", editarParcelas);
    $("#ns_parcelas_refazer").on("click", () => { estado.parcelas = null; desenharParcelas(); mudou(); });
    $("#ns_forma").on("change", trocouForma);
    $("#ns_tabela_parcelas")
        .on("input change", ".ns-p-venc, .ns-p-valor, .ns-p-tipo", function () {
            const p = estado.parcelas[Number($(this).closest("tr").data("indice"))];
            if (!p) return;
            if ($(this).hasClass("ns-p-venc")) p.vencimento = $(this).val();
            else if ($(this).hasClass("ns-p-valor")) { const v = lerNum($(this).val()); if (Number.isFinite(v)) p.valor = arred(v); }
            else p.tipo = Number($(this).val()) || 0;
            mudou();
        })
        .on("click", ".ns-p-historico", function (e) { e.preventDefault(); editarHistorico(Number($(this).closest("tr").data("indice"))); })
        .on("click", ".ns-p-historico-todas", (e) => { e.preventDefault(); editarHistorico(null); })
        .on("click", ".ns-p-remover", function (e) {
            e.preventDefault();
            const indice = Number($(this).closest("tr").data("indice"));
            estado.parcelas.splice(indice, 1);
            // O histórico próprio acompanha a parcela: as seguintes sobem uma posição
            estado.historicos = Object.fromEntries(Object.entries(estado.historicos).filter(([k]) => Number(k) !== indice + 1).map(([k, v]) => [Number(k) > indice + 1 ? Number(k) - 1 : k, v]));
            estado.parcelas.forEach((p, n) => { p.parcela = n + 1; });
            desenharParcelas();
            mudou();
        })
        .on("click", ".ns-p-ratear", function (e) { e.preventDefault(); ratear(Number($(this).closest("tr").data("indice"))); })
        .on("click", "#ns_parcela_incluir", () => {
            const ultima = estado.parcelas[estado.parcelas.length - 1];
            const base = ultima && ultima.vencimento ? new Date(`${ultima.vencimento}T12:00:00`) : new Date();
            base.setDate(base.getDate() + 30);
            estado.parcelas.push({ parcela: estado.parcelas.length + 1, valor: 0, vencimento: base.toLocaleDateString("sv-SE"), tipo: ultima ? ultima.tipo : 0 });
            desenharParcelas();
            mudou();
        });
    $("#ns_vendedor_incluir").on("click", () => {
        if (semPermissao("vendedor")) return;
        buscarColaborador({
            titulo: "Vendedor da nota",
            aoSelecionar: (r) => mexerVendedores(() => {
                if (estado.vendedores.some((v) => Number(v.codigo) === Number(r.codigo))) return;
                guardarNome("vendedor", r.codigo, textoColaborador(r));
                estado.vendedores.push({ codigo: Number(r.codigo), texto: textoColaborador(r) });
            }),
        });
    });
    $("#ns_vendedores_lista").on("click", ".ns-vendedor-remover", function () {
        const n = Number($(this).data("n"));
        mexerVendedores(() => estado.vendedores.splice(n, 1));
    });
    $("#ns_referenciada_incluir").on("click", incluirReferenciada);
    $("#ns_lista_referenciadas").on("click", ".ns-ref-remover", function () {
        estado.referenciadas.splice(Number($(this).data("n")), 1);
        desenharReferenciadas();
        mudou();
    });
}

/** Parcelas no formato do corpo (só quando digitadas; sem elas a API usa as da forma). */
export function corpoParcelas() {
    if (!Array.isArray(estado.parcelas)) return undefined;
    const fornecedor = estado.destinatario && estado.destinatario.tipo === "F";
    return estado.parcelas.map((p, n) => ({
        parcela: n + 1, valor: p.valor, vencimento: p.vencimento,
        [fornecedor ? "tipo_pagamento" : "tipo_recebimento"]: p.tipo || undefined,
        rateio: fornecedor && p.rateio && p.rateio.length ? p.rateio.map((l) => ({ plano: l.plano, centro: l.centro || undefined, percentual: l.percentual })) : undefined,
    }));
}

/** Histórico das parcelas que existem na tela ({ todas, "1", ... }); sem nenhum, undefined. */
export function corpoHistoricos() {
    const total = parcelasDaTela().length;
    const h = Object.fromEntries(Object.entries(estado.historicos).filter(([k]) => k === "todas" || !total || Number(k) <= total));
    return Object.keys(h).length ? h : undefined;
}

export function pendenciasParcelas() {
    if (!Array.isArray(estado.parcelas) || !estado.transacao || !estado.transacao.gera_financeiro) return [];
    const p = [];
    estado.parcelas.forEach((x, n) => {
        if (!(x.valor > 0)) p.push({ texto: `Parcela ${n + 1}: informe o valor.`, campo: `#ns_tabela_parcelas tr[data-indice="${n}"] .ns-p-valor` });
        if (!x.vencimento) p.push({ texto: `Parcela ${n + 1}: informe o vencimento.`, campo: `#ns_tabela_parcelas tr[data-indice="${n}"] .ns-p-venc` });
    });
    if (!estado.parcelas.length) p.push({ texto: "Inclua pelo menos uma parcela (ou escolha uma forma de pagamento)." });
    return p;
}
