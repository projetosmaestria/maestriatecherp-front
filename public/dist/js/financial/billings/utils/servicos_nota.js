import { escapar } from "../../../helpers/modal_busca.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { buscarServico } from "../../../helpers/buscas/servico.js";
import { podeDigitarTributos } from "./acoes_lote_nota.js";
import { abrirIbsCbs, digitadoDoCalculo, linhaIbsCbs } from "./ibscbs_nota.js";

/*
 * Serviços na nota de entrada (computador e celular; api/docs/nota_entrada/06_servicos.md; quadro em
 * Views/financial/billings/includes/servicos_nota.php). Aparece quando a transação aceita serviço e a nota é de fornecedor.
 * Os impostos vêm do cálculo da API (POST /fiscal/impostos); aqui ficam só os digitados. O retido sai do total e das
 * parcelas quando a caixa dele está marcada. Serviço de pedido: s.pedido = { codigo, item, unitario, disponivel }.
 */

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
const fmt = (v, min = 2, max = min) => num(v).toLocaleString("pt-BR", { minimumFractionDigits: min, maximumFractionDigits: max });
const reais = (v) => `R$ ${fmt(v)}`;
const digitos = (v) => String(v || "").replace(/\D/g, "");
const lerNum = (v) => { const t = String(v ?? "").trim(); return t === "" ? 0 : Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t); };
const transacao = () => $("#transacao option:selected");

const NATUREZAS = {
    "03": "Serviços utilizados como insumo", "05": "Aluguéis de prédios", "06": "Aluguéis de máquinas e equipamentos", "07": "Armazenagem e frete na venda",
    13: "Outras operações com direito a crédito", 14: "Transporte de cargas, subcontratação", 15: "Atividade imobiliária, custo incorrido",
};
const RETENCOES = ["iss", "inss", "irrf", "csll"];

let opcoes = {};
let servicos = [];
let calculo = null; // resultado.servicos do último cálculo
let seq = 0;

export const aceitaServicos = () => !!transacao().val() && transacao().data("servicos") === "S" && transacao().data("cli_for") !== "C";
export const listaServicos = () => servicos;
export const servicosDePedido = () => servicos.filter((s) => s.pedido);
const pedeNatureza = () => transacao().data("informar_natureza") === "S";
const naturezaPadrao = () => { const n = String(transacao().attr("data-natureza") || ""); return NATUREZAS[n] ? n : "13"; };
const bruto = (s) => r2(s.quantidade * s.valor_unitario);
/** Os impostos ainda são os da NFS-e importada (importar_nfse_nota.js): a API usa os do XML e não pede a permissão de digitar. */
const impostosDoXml = (s) => !!s.do_xml && JSON.stringify(s.tributos) === s.do_xml;
const calculado = (s) => ((calculo && calculo.itens) || []).find((i) => i.sequencia === servicos.indexOf(s) + 1) || null;

export function totaisServicos() {
    const b = r2(servicos.reduce((t, s) => t + bruto(s), 0));
    const desconto = r2(servicos.reduce((t, s) => t + num(s.desconto), 0));
    return { quantidade: servicos.length, bruto: b, desconto, liquido: r2(b - desconto) };
}

/* ------------------------------------------------------------------ o que vai para a API */

/** servicos e servico do POST /fiscal/impostos. */
export function servicosParaCalculo() {
    if (!servicos.length) return {};
    const r = retencoes();
    return {
        servicos: servicos.map((s, i) => ({
            sequencia: i + 1, servico: s.servico, quantidade: s.quantidade, valor_unitario: s.valor_unitario, desconto: s.desconto,
            ...(s.cfop ? { cfop: s.cfop } : {}), ...(s.tributos ? { tributos: s.tributos } : {}),
        })),
        servico: {
            subtrair: Object.fromEntries(RETENCOES.map((k) => [k, r[k].subtrair])),
            valores: Object.fromEntries(["inss", "irrf"].filter((k) => r[k].valor !== undefined).map((k) => [k, r[k].valor])),
        },
    };
}

function retencoes() {
    return Object.fromEntries(RETENCOES.map((k) => {
        const campo = String($(`#ret_${k}_valor`).val() || "").trim();
        return [k, { subtrair: $(`#ret_${k}`).is(":checked") ? "S" : "N", ...(["inss", "irrf"].includes(k) && campo !== "" ? { valor: r2(lerNum(campo)) } : {}) }];
    }));
}

/** Corpo do POST /faturamentos. */
export function servicosParaSalvar() {
    if (!aceitaServicos()) return {};
    return {
        servicos: servicos.map((s) => ({
            servico: s.servico, quantidade: s.quantidade, valor_unitario: s.valor_unitario, desconto: s.desconto, complemento: s.complemento || undefined, cfop: s.cfop || undefined,
            natureza_credito: pedeNatureza() ? s.natureza || naturezaPadrao() : undefined, ...(impostosDoXml(s) ? { tributos_xml: true } : { tributos: s.tributos || undefined }),
            pedido: s.pedido ? { codigo: s.pedido.codigo, item: s.pedido.item } : undefined,
        })),
        ...(servicos.length ? { retencoes: retencoes() } : {}),
    };
}

/** Problema nas retenções digitadas ('' = certo). */
export function problemaServicos() {
    if (!servicos.length) return "";
    for (const k of ["inss", "irrf"]) {
        const v = lerNum($(`#ret_${k}_valor`).val());
        if (!Number.isFinite(v) || v < 0) return `${k.toUpperCase()} retido inválido`;
    }
    return "";
}

/* ------------------------------------------------------------------ quadro */

function linhaPedido(s) {
    if (!s.pedido) return "";
    const total = servicosDePedido().filter((x) => x.pedido.codigo === s.pedido.codigo && x.pedido.item === s.pedido.item).reduce((t, x) => t + num(x.quantidade), 0);
    const diferente = Math.abs(s.valor_unitario - s.pedido.unitario) * s.quantidade >= 0.01 - 1e-6;
    return `<span class="badge badge-light border mr-1">Pedido ${escapar(s.pedido.codigo)}</span>`
        + (diferente ? `<span class="badge badge-warning text-wrap text-left"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>Preço do pedido: ${reais(s.pedido.unitario)}</span>` : "")
        + (total - s.pedido.disponivel > 1e-6 ? `<div class="text-danger small">Passa do disponível no pedido: ${fmt(s.pedido.disponivel, 0, 2)}</div>` : "");
}

function linhaImpostos(s) {
    const c = calculado(s);
    if (!c) return "";
    const partes = [];
    if (num(c.iss && c.iss.valor)) partes.push(`ISS ${fmt(c.iss.aliquota)}%: ${reais(c.iss.valor)}${c.iss.reter ? " (retido)" : ""}`);
    const pcc = num(c.pis && c.pis.valor) + num(c.cofins && c.cofins.valor) + num(c.csll && c.csll.valor);
    if (pcc) partes.push(`PIS/COFINS/CSLL: ${reais(pcc)}${c.pisCofins && c.pisCofins.reterValor ? " (retidos)" : ""}`);
    return partes.join(" · ");
}

const item = (acao, rotulo) => `<a class="dropdown-item" href="#" data-servico-acao="${acao}">${rotulo}</a>`;

function linha(s, i) {
    const valor = (rotulo, texto, classe = "") => `<div class="col-4 col-md-2 text-md-right"><div class="ajuda mt-0">${rotulo}</div><div class="grid-numero ${classe}">${texto}</div></div>`;
    const subtitulos = [
        s.complemento ? escapar(s.complemento) : "",
        [s.cfop ? `CFOP ${escapar(s.cfop)}` : "", pedeNatureza() ? `Crédito ${s.natureza || naturezaPadrao()} - ${NATUREZAS[s.natureza || naturezaPadrao()]}` : ""].filter(Boolean).join(" · "),
        linhaImpostos(s),
    ].filter(Boolean).map((t) => `<div class="grid-subtitulo">${t}</div>`).join("");
    return `<div class="border-bottom px-3 py-2 servico-nota" data-indice="${i}">
        <div class="d-flex align-items-start">
            <div class="row flex-grow-1 mr-1" style="min-width:0">
                <div class="col-12 col-md-6 mb-1 mb-md-0">
                    <div class="grid-titulo">${escapar(`${s.servico} - ${s.descricao}`)}</div>${subtitulos}
                    <div>${linhaPedido(s)}${impostosDoXml(s) ? '<span class="badge badge-light border mr-1">Impostos do XML</span>' : `${s.tributos && (s.tributos.iss || s.tributos.pis_cofins) ? '<span class="badge badge-light border mr-1">Impostos digitados</span>' : ""}${linhaIbsCbs(s.tributos && s.tributos.ibscbs)}`}</div>
                </div>
                ${valor("Qtd.", fmt(s.quantidade, 0, 2))}${valor("Unitário", `${fmt(s.valor_unitario)}${num(s.desconto) ? `<div class="grid-subtitulo">desc. ${fmt(s.desconto)}</div>` : ""}`)}${valor("Total", fmt(bruto(s) - num(s.desconto)), "font-weight-bold")}
            </div>
            <div class="btn-group">
                <button type="button" class="btn btn-sm btn-light" data-servico-acao="editar" title="Editar serviço" aria-label="Editar serviço"><i class="fas fa-pen text-primary"></i></button>
                <button type="button" class="btn btn-sm btn-light dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-haspopup="true" aria-expanded="false" title="Mais ações" aria-label="Mais ações do serviço"></button>
                <div class="dropdown-menu dropdown-menu-right">
                    ${item("cfop", "CFOP")}${item("iss", "ISS")}${item("pis_cofins", "PIS/COFINS/CSLL")}${item("ibscbs", "IBS/CBS")}${pedeNatureza() ? item("natureza", "Natureza da base de crédito") : ""}
                    <div class="dropdown-divider"></div>${item("remover", "Remover")}
                </div>
            </div>
        </div>
    </div>`;
}

function desenhar() {
    $("#campo_bloco_servicos").toggleClass("d-none", !aceitaServicos());
    $("#servicos_count").text(servicos.length);
    $("#servicos_vazio").toggleClass("d-none", servicos.length > 0);
    $("#retencoes_servicos").toggleClass("d-none", !servicos.length);
    $("#lista-servicos").html(servicos.map(linha).join(""));
    const t = (calculo && calculo.totais) || {};
    const r = t.retencoes || {};
    $("#ret_iss_texto").text(reais(t.issRetido));
    $("#ret_csll_texto").text(reais(num(r.pis) + num(r.cofins) + num(r.csll)));
    // Sem valor digitado, o campo mostra o da alíquota dos parâmetros
    for (const k of ["inss", "irrf"]) $(`#ret_${k}_valor`).attr("placeholder", fmt(t[k] && !t[k].digitado ? t[k].valor : 0));
    $("#ret_aviso").text(r.abaixoDoMinimo ? "PIS, COFINS e CSLL abaixo do valor mínimo de retenção da regra fiscal: não são retidos." : "");
}

/** Recebe o cálculo da API (ou null) e atualiza os impostos de cada serviço e as retenções. */
export function mostrarCalculo(resultado) {
    calculo = resultado || null;
    desenhar();
}

function mudou() {
    calculo = null;
    desenhar();
    opcoes.aoMudar();
}

/** Transação trocada: mostra ou esconde o quadro. A lista vazia, enquanto recarrega, não mexe nos serviços. */
export function conferirServicos() {
    if (transacao().val() && !aceitaServicos() && servicos.length) {
        servicos = [];
        toastr.warning("Os serviços saíram da nota porque a transação escolhida não aceita serviços.");
        mudou();
        return;
    }
    desenhar();
}

/** Serviços trazidos dos pedidos de compra ou da NFS-e. */
export function incluirServicos(lista) {
    servicos.push(...lista.map((s) => ({ uid: ++seq, complemento: "", cfop: "", natureza: "", tributos: null, ...s })));
    calculo = null;
    desenhar();
}

/** Caixas e valores de Retenções: { iss, inss, irrf, csll: { subtrair, valor? } }. */
export function definirRetencoes(r) {
    for (const k of RETENCOES) {
        $(`#ret_${k}`).prop("checked", !!r[k] && r[k].subtrair === "S");
        $(`#ret_${k}_valor`).val(r[k] && r[k].valor !== undefined ? fmt(r[k].valor) : "");
    }
}

export function limparServicos() {
    servicos = [];
    calculo = null;
    definirRetencoes({});
    desenhar();
}

/** NFS-e removida: os serviços ficam, com os impostos da regra fiscal; os que a pessoa mudou continuam como estão. */
export function soltarXmlDosServicos() {
    servicos.forEach((s) => {
        if (impostosDoXml(s)) s.tributos = null;
        delete s.do_xml;
    });
    definirRetencoes({});
    calculo = null;
    desenhar();
}

export function soltarPedidos() {
    servicos.forEach((s) => { delete s.pedido; });
    desenhar();
}

/* ------------------------------------------------------------------ janelas */

const erro = ($m, id, texto) => { toastr.warning(texto); $m.find(id).trigger("focus"); return false; };
const campoNum = (id, rotulo, v, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rotulo}</label><input type="text" inputmode="decimal" autocomplete="off" class="form-control text-right" id="${id}" value="${v === undefined || v === null || v === "" ? "" : fmt(v)}"></div>`;
const campoSn = (id, rotulo, v, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rotulo}</label><select id="${id}" class="form-control"><option value="N">Não</option><option value="S" ${v ? "selected" : ""}>Sim</option></select></div>`;
const campoNatureza = (v) => `<div class="form-group"><label for="sn_natureza">Natureza da base de crédito</label><select id="sn_natureza" class="form-control">${Object.keys(NATUREZAS).sort().map((k) => `<option value="${k}" ${k === v ? "selected" : ""}>${k} - ${NATUREZAS[k]}</option>`).join("")}</select></div>`;
const caixaTodos = () => (servicos.length < 2 ? "" : `<div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="sn_todos">
    <label class="custom-control-label" for="sn_todos">Aplicar a todos os ${servicos.length} serviços da nota</label></div>`);

/** Janela com Aplicar. confirmar($m) devolve a mudança (função que recebe o serviço) ou false para continuar aberta. */
function editar(s, { titulo, corpo, confirmar, regra, tamanho = "" }) {
    const $m = janela(titulo, escapar(s.descricao), tamanho);
    $m.find(".modal-body").html(corpo);
    const aplicar = (fn) => {
        (($m.find("#sn_todos").is(":checked") ? servicos : [s])).forEach(fn);
        $m.modal("hide");
        mudou();
    };
    if (regra && s.tributos && s.tributos[regra]) {
        $('<button type="button" class="btn btn-outline-secondary mr-auto">Voltar à regra fiscal</button>').on("click", () => aplicar((x) => definirTributo(x, regra, null))).prependTo($m.find(".modal-footer"));
    }
    const enviar = () => { const fn = confirmar($m); if (fn) aplicar(fn); };
    $m.find(".modal-footer [data-dismiss]").text("Cancelar");
    $('<button type="button" class="btn btn-primary">Aplicar</button>').on("click", enviar).appendTo($m.find(".modal-footer"));
    $m.on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); enviar(); } });
    $m.on("shown.bs.modal", () => $m.find(".modal-body").find("input:not([type=checkbox]), select").first().trigger("focus").trigger("select"));
}

function definirTributo(s, grupo, valor) {
    const t = { ...(s.tributos || {}) };
    if (valor) t[grupo] = valor; else delete t[grupo];
    s.tributos = Object.keys(t).length ? t : null;
}

function lerPerc($m, id, nome) {
    const v = lerNum($m.find(id).val());
    if (Number.isFinite(v) && v >= 0 && v <= 100 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6) return v;
    erro($m, id, `${nome}: informe de 0 a 100, com até 2 casas decimais.`);
    return null;
}

const duasCasas = (v) => Number.isFinite(v) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-4;

const ACOES = {
    editar(s, novo = false) {
        editar(s, {
            titulo: novo ? "Adicionar serviço" : "Editar serviço",
            corpo: `<div class="form-row">
                    ${campoNum("sn_quantidade", "Quantidade", s.quantidade)}${campoNum("sn_unitario", "Preço unitário (R$)", s.valor_unitario || "")}${campoNum("sn_desconto", "Desconto (R$)", s.desconto || "", "col-12 col-md-4")}
                </div>
                <div class="form-group"><label for="sn_complemento">Complemento</label><textarea id="sn_complemento" class="form-control" rows="2" maxlength="255">${escapar(s.complemento || "")}</textarea>
                    <div class="ajuda">Ex.: competência, endereço da obra ou número da medição.</div></div>
                ${pedeNatureza() ? campoNatureza(s.natureza || naturezaPadrao()) : ""}`,
            confirmar: ($m) => {
                const quantidade = lerNum($m.find("#sn_quantidade").val());
                const unitario = lerNum($m.find("#sn_unitario").val());
                const desconto = lerNum($m.find("#sn_desconto").val());
                if (!duasCasas(quantidade) || quantidade <= 0) return erro($m, "#sn_quantidade", "Informe a quantidade, maior que zero e com até 2 casas decimais.");
                if (!duasCasas(unitario) || unitario <= 0) return erro($m, "#sn_unitario", "Informe o preço unitário, maior que zero e com até 2 casas decimais.");
                if (!duasCasas(desconto) || desconto < 0 || desconto > r2(quantidade * unitario)) return erro($m, "#sn_desconto", "O desconto não pode ser maior que o valor do serviço.");
                const complemento = String($m.find("#sn_complemento").val() || "").trim();
                const natureza = $m.find("#sn_natureza").val() || "";
                return (x) => {
                    Object.assign(x, { quantidade: r2(quantidade), valor_unitario: r2(unitario), desconto: r2(desconto), complemento, natureza });
                    if (novo) servicos.push(x);
                };
            },
        });
    },
    cfop(s) {
        const lista = opcoes.cfops();
        editar(s, {
            titulo: "CFOP do serviço",
            corpo: `<div class="form-group mb-0"><label for="sn_cfop">CFOP</label><input type="text" id="sn_cfop" class="form-control" inputmode="numeric" maxlength="5" autocomplete="off" list="sn_cfops" value="${escapar(s.cfop || "")}">
                <datalist id="sn_cfops">${lista.map((c) => `<option value="${escapar(c.valor)}">${escapar(c.texto)}</option>`).join("")}</datalist>
                <div class="ajuda">Ex.: 1.933. Em branco, vale o da regra fiscal, se houver.</div></div>${caixaTodos()}`,
            confirmar: ($m) => {
                const d = digitos($m.find("#sn_cfop").val());
                if (d && !/^[123]\d{3}$/.test(d)) return erro($m, "#sn_cfop", "Informe o CFOP de entrada com 4 dígitos, começando com 1, 2 ou 3.");
                return (x) => { x.cfop = d ? `${d[0]}.${d.slice(1)}` : ""; };
            },
        });
    },
    iss(s) {
        if (!podeDigitarTributos()) return;
        const c = (calculado(s) || {}).iss || {};
        const t = (s.tributos && s.tributos.iss) || { aliquota: c.aliquota, reter: c.reter ? "S" : "N", percentual_base: "" };
        editar(s, {
            titulo: "ISS do serviço", regra: "iss",
            corpo: `<div class="form-row">${campoNum("sn_iss", "Alíquota (%)", t.aliquota)}${campoNum("sn_iss_base", "Base (% do serviço)", t.percentual_base)}${campoSn("sn_iss_reter", "Retido", t.reter === "S", "col-12 col-md-4")}</div>
                <div class="ajuda">Base em branco: o valor inteiro do serviço. Para o ISS retido sair do total, marque a caixa em Retenções.</div>${caixaTodos()}`,
            confirmar: ($m) => {
                const aliquota = lerPerc($m, "#sn_iss", "Alíquota do ISS");
                if (aliquota === null) return false;
                const base = lerPerc($m, "#sn_iss_base", "Base do ISS");
                if (base === null) return false;
                const reter = $m.find("#sn_iss_reter").val();
                if (reter === "S" && !aliquota) return erro($m, "#sn_iss", "Para reter o ISS, informe a alíquota.");
                return (x) => definirTributo(x, "iss", { aliquota, reter, percentual_base: base || undefined });
            },
        });
    },
    pis_cofins(s) {
        if (!podeDigitarTributos()) return;
        const c = calculado(s) || {};
        const t = (s.tributos && s.tributos.pis_cofins) || {
            cst_pis: c.pis && c.pis.cst, aliquota_pis: c.pis && c.pis.aliquota, cst_cofins: c.cofins && c.cofins.cst, aliquota_cofins: c.cofins && c.cofins.aliquota,
            aliquota_csll: c.csll && c.csll.aliquota, reter: c.pisCofins && c.pisCofins.reterValor ? "S" : "N", totaliza_em_csll: c.pisCofins && c.pisCofins.totalizaEmCsll ? "S" : "N",
        };
        const cst = (id, rotulo, v) => `<div class="form-group col-6"><label for="${id}">${rotulo}</label><input type="text" inputmode="numeric" maxlength="2" class="form-control" id="${id}" value="${escapar(v || "")}"></div>`;
        editar(s, {
            titulo: "PIS/COFINS/CSLL do serviço", regra: "pis_cofins",
            corpo: `<div class="form-row">
                    ${cst("sn_cst_pis", "CST do PIS", t.cst_pis)}${campoNum("sn_pis", "PIS (%)", t.aliquota_pis, "col-6")}
                    ${cst("sn_cst_cofins", "CST da COFINS", t.cst_cofins)}${campoNum("sn_cofins", "COFINS (%)", t.aliquota_cofins, "col-6")}
                    ${campoNum("sn_csll", "CSLL (%)", t.aliquota_csll, "col-12 col-md-4")}${campoSn("sn_reter", "Retidos", t.reter === "S")}${campoSn("sn_totaliza", "Totalizar em CSLL", t.totaliza_em_csll === "S")}
                </div>
                <div class="ajuda">CST em branco vale 99. Para os valores retidos saírem do total, marque a caixa em Retenções.</div>${caixaTodos()}`,
            confirmar: ($m) => {
                const v = {};
                for (const [chave, id, nome] of [["cst_pis", "#sn_cst_pis", "CST do PIS"], ["cst_cofins", "#sn_cst_cofins", "CST da COFINS"]]) {
                    v[chave] = String($m.find(id).val() || "").trim() || "99";
                    if (!/^\d{2}$/.test(v[chave])) return erro($m, id, `${nome}: informe 2 dígitos.`);
                }
                for (const [chave, id, nome] of [["aliquota_pis", "#sn_pis", "PIS"], ["aliquota_cofins", "#sn_cofins", "COFINS"], ["aliquota_csll", "#sn_csll", "CSLL"]]) {
                    v[chave] = lerPerc($m, id, nome);
                    if (v[chave] === null) return false;
                }
                v.reter = $m.find("#sn_reter").val();
                v.totaliza_em_csll = $m.find("#sn_totaliza").val();
                return (x) => definirTributo(x, "pis_cofins", { ...v });
            },
        });
    },
    ibscbs(s) {
        if (!podeDigitarTributos()) return;
        const x = (calculado(s) || {}).ibscbs;
        const atual = s.tributos && s.tributos.ibscbs;
        const l = (rotulo, t) => `${rotulo} ${fmt(t.aliquotaEfetiva ?? t.aliquota, 2, 4)}%: ${reais(t.valor)}`;
        const agora = x && x.cst ? `<div class="ajuda">No cálculo atual: ${l("IBS estadual", x.ibsEstadual)} · ${l("IBS municipal", x.ibsMunicipal)} · ${l("CBS", x.cbs)}, sobre ${reais(x.base)}.</div>`
            : '<div class="ajuda">O cálculo atual não tem IBS/CBS neste serviço.</div>';
        abrirIbsCbs({
            titulo: "IBS/CBS do serviço", descricao: s.descricao, valor: atual || digitadoDoCalculo(x), extra: agora + caixaTodos(), voltar: atual ? "Voltar à regra fiscal" : "",
            aoAplicar: (v, $m) => { ($m.find("#sn_todos").is(":checked") ? servicos : [s]).forEach((y) => definirTributo(y, "ibscbs", v)); mudou(); },
        });
    },
    natureza(s) {
        editar(s, {
            titulo: "Natureza da base de crédito", corpo: `${campoNatureza(s.natureza || naturezaPadrao())}<div class="ajuda">Usada na apuração do crédito de PIS e COFINS (SPED Contribuições).</div>${caixaTodos()}`,
            confirmar: ($m) => { const v = $m.find("#sn_natureza").val(); return (x) => { x.natureza = v; }; },
        });
    },
    remover(s) {
        servicos.splice(servicos.indexOf(s), 1);
        mudou();
    },
};

function adicionar() {
    buscarServico({
        titulo: "Adicionar serviço",
        aoSelecionar: (r) => {
            const novo = { uid: ++seq, servico: Number(r.codigo), descricao: String(r.descricao || "").trim(), quantidade: 1, valor_unitario: num(r.valor), desconto: 0, complemento: "", cfop: "", natureza: "", tributos: null };
            // A busca fecha antes de abrir a janela do serviço
            setTimeout(() => ACOES.editar(novo, true), 350);
        },
    });
}

/** Liga o quadro. opcoes: aoMudar() refaz os totais e o cálculo; cfops() lista os CFOPs da transação. */
export function iniciarServicos(config) {
    opcoes = config;
    servicos = [];
    calculo = null;
    $("#btn-adicionar-servico").off("click").on("click", adicionar);
    $("#lista-servicos").off("click.servicos").on("click.servicos", "[data-servico-acao]", function (e) {
        e.preventDefault();
        const s = servicos[Number($(this).closest(".servico-nota").attr("data-indice"))];
        if (s) ACOES[this.dataset.servicoAcao](s);
    });
    $("#retencoes_servicos").off(".servicos").on("change.servicos", "input", () => opcoes.aoMudar());
    desenhar();
}
