import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarServico } from "../../../helpers/buscas/servico.js";
import { distribuirLotes, resumoLotes, lotesConferem } from "../../../helpers/buscas/lote_serie.js";
import { estado, novoUid, lerNum, arred, fmt, fmtQtd, reais, escapar, mudou, semPermissao, editar } from "./util.js";
import { abrirIbsCbs, digitadoDoCalculo, linhaIbsCbs } from "../utils/ibscbs_nota.js";
import { abrirRastreabilidade, textoRastro } from "../utils/rastreabilidade_nfe.js";
import { abrirDadosVeiculo, textoVeiculo } from "../utils/dados_veiculo_nfe.js";
import { corpoComposicao } from "../utils/composicao_produto.js";
import { cobra, tiraEstoque, definirSituacao, seloSituacao, corpoSituacao, situacaoEscolhida } from "./situacao.js";

/*
 * Produtos e serviços da nota de saída manual: inclusão pelas buscas compartilhadas, preço pelo mesmo cálculo do
 * orçamento/pedido da web (POST /pedidos_venda/precos), digitação de quantidade, unitário e desconto na linha, e as
 * ações por item do menu ▾ (como o menu de contexto do desktop, NF.pas): desconto, CFOP, tributos e origem (033.19),
 * IBS/CBS (consulta e digitação, 033.19), tabela de preços (031.13), complemento, lote e série, rastreabilidade da NF-e
 * (com o parâmetro ligado, também sem controle de lote), composição do produto (só consulta), ordem de compra do cliente, custo (031.15), setor e drawback (exportação, CFOPs 7.127 e 7.211). Na devolução, os itens vêm da nota de
 * origem com o saldo que ainda pode ser devolvido (GET /faturamentos/saida/devolucao/:nota).
 * No serviço: desconto, CFOP, ISS e PIS/COFINS/CSLL digitados (033.19, cada grupo no lugar da regra fiscal), IBS/CBS
 * (consulta e digitação), custo (031.15), situação e complemento; CFOP, ISS, PIS/COFINS, IBS/CBS e situação podem ir para todos os serviços da nota de uma vez.
 */

export const CFOPS_DRAWBACK = ["7127", "7211"];

/** "Tributos digitados" (item inteiro) ou só os grupos trocados: "ICMS e IPI digitados". */
function textoTributos(t) {
    if (!t.grupos) return "Tributos digitados";
    const nomes = Object.entries({ origem: "Origem", icms: "ICMS", ipi: "IPI", pis_cofins: "PIS/COFINS" }).filter(([k]) => t.grupos[k] !== undefined).map(([, v]) => v);
    return `${nomes.join(", ").replace(/, ([^,]*)$/, " e $1")} ${nomes.length > 1 ? "digitados" : nomes[0] === "Origem" ? "digitada" : "digitado"}`;
}

/** Impostos calculados pela prévia no formato da janela "Tributos". */
function tributosDaPrevia(p) {
    const t = p && p.tributos;
    if (!t) return {};
    return {
        aliquota_icms: t.icms.aliquota, incidencia_icms: t.icms.incidencia, aliquota_fcp: t.aliquota_fcp, aliquota_st: t.icms.aliquota_st, margem_st: t.icms.margem_st, incidencia_st: t.icms.incidencia_st,
        cst_ipi: t.ipi.cst, aliquota_ipi: t.ipi.aliquota, tipo_ipi: t.ipi.tipo, ...t.pis_cofins,
    };
}
export const ORIGENS = {
    0: "0 - Nacional", 1: "1 - Estrangeira, importação direta", 2: "2 - Estrangeira, adquirida no mercado interno",
    3: "3 - Nacional, conteúdo de importação acima de 40%", 4: "4 - Nacional, produção por processos básicos",
    5: "5 - Nacional, conteúdo de importação até 40%", 6: "6 - Estrangeira, importação direta sem similar (CAMEX)",
    7: "7 - Estrangeira, mercado interno sem similar (CAMEX)", 8: "8 - Nacional, conteúdo de importação acima de 70%",
};
export const digitos = (t) => String(t || "").replace(/\D/g, "");
const totalItem = (i) => arred(arred(i.quantidade * i.valor_unitario) - (i.desconto || 0));
/** A grade foi redesenhada: itens_lote.js põe a coluna de seleção. */
export const ganchos = { aposDesenhar: () => {} };
let setores = [];
let tabelas = [];

export function definirListas({ setores: s = [], tabelas: t = [] }) {
    setores = s;
    tabelas = t;
}

/* ---------- desenho ---------- */

export function previaDoItem(indice) {
    const p = estado.previa && Array.isArray(estado.previa.itens) ? estado.previa.itens[indice] : null;
    return p || null;
}

/** Prévia do produto ou do serviço (a API devolve as listas na ordem da tela). */
function previaDe(i, tipo) {
    if (tipo !== "S") return previaDoItem(estado.produtos.indexOf(i));
    const lista = estado.previa && Array.isArray(estado.previa.servicos) ? estado.previa.servicos : [];
    const p = lista[estado.servicos.indexOf(i)];
    return p && Number(p.servico) === Number(i.servico) ? p : null;
}

const perc = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

function seloServico(i) {
    const p = previaDe(i, "S");
    const partes = [`Serviço ${escapar(i.servico)}`];
    const cfop = i.cfop || (p && p.cfop) || "";
    if (cfop) partes.push(`CFOP ${escapar(cfop)}${i.cfop ? " (informado)" : ""}`);
    if (p && p.iss) partes.push(p.iss.valor ? `ISS ${fmt(p.iss.valor)} (${perc(p.iss.aliquota)}${p.iss.reter ? ", retido" : ""})` : "Sem ISS");
    if (p && p.pis && (p.pis.valor || p.cofins.valor)) partes.push(`PIS ${fmt(p.pis.valor)} · COFINS ${fmt(p.cofins.valor)}${p.csll && p.csll.valor ? ` · CSLL ${fmt(p.csll.valor)}` : ""}${p.reter_pis_cofins ? " (retidos)" : ""}`);
    const selos = [seloSituacao(i, "S")].filter(Boolean);
    if (i.tributos && i.tributos.iss) selos.push('<span class="badge badge-info">ISS digitado</span>');
    if (i.tributos && i.tributos.pis_cofins) selos.push('<span class="badge badge-info">PIS/COFINS digitados</span>');
    if (i.tributos && i.tributos.ibscbs) selos.push(linhaIbsCbs(i.tributos.ibscbs));
    if (i.custo_unitario !== null && i.custo_unitario !== undefined) selos.push(`<span class="badge badge-light border">Custo ${fmt(i.custo_unitario)}</span>`);
    if (i.complemento) selos.push(`<span class="badge badge-light border" title="${escapar(i.complemento)}">Complemento</span>`);
    return `<div class="grid-subtitulo">${partes.join(" · ")}</div>${selos.length ? `<div class="d-flex flex-wrap mt-1" style="gap:.25rem">${selos.join("")}</div>` : ""}`;
}

function seloProduto(i, indice) {
    const p = previaDoItem(indice);
    const partes = [];
    partes.push(`Produto ${escapar(i.produto)}${i.unidade ? ` · ${escapar(i.unidade)}` : ""}`);
    const cfop = i.cfop || (p && p.cfop) || "";
    if (cfop) partes.push(`CFOP ${escapar(cfop)}${i.cfop ? " (informado)" : ""}`);
    if (p && (p.icms || p.st || p.ipi)) partes.push(`ICMS ${fmt(p.icms)}${p.st ? ` · ST ${fmt(p.st)}` : ""}${p.ipi ? ` · IPI ${fmt(p.ipi)}` : ""}`);
    const selos = [seloSituacao(i, "P")].filter(Boolean);
    if (i.semPreco && cobra(i, "P")) selos.push('<span class="badge badge-warning">Sem preço na tabela</span>');
    if (i.tributos) selos.push(`<span class="badge badge-info">${escapar(textoTributos(i.tributos))}</span>`);
    if (i.ibscbs) selos.push(linhaIbsCbs(i.ibscbs));
    if (i.tabela) selos.push(`<span class="badge badge-light border">Tabela ${escapar(i.tabela)}</span>`);
    if (i.custo_unitario !== null && i.custo_unitario !== undefined) selos.push(`<span class="badge badge-light border">Custo ${fmt(i.custo_unitario)}</span>`);
    if (i.credito_presumido) selos.push(`<span class="badge badge-light border" title="${escapar(i.credito_presumido.codigo)}, ${fmt(i.credito_presumido.percentual)}%">Crédito presumido ${fmt(i.credito_presumido.valor)}</span>`);
    if (i.drawback) selos.push(`<span class="badge badge-light border">Drawback ${escapar(i.drawback)}</span>`);
    if (i.ordem_compra) selos.push(`<span class="badge badge-light border">OC ${escapar(i.ordem_compra)}</span>`);
    if (i.setor) selos.push(`<span class="badge badge-light border">Setor ${escapar(i.setor)}</span>`);
    if (i.controla && tiraEstoque(i)) {
        selos.push(lotesConferem(i.lotes, i.quantidade)
            ? `<span class="badge badge-light border">Lotes: ${escapar(resumoLotes(i.lotes))}</span>`
            : '<span class="badge badge-warning">Distribua os lotes</span>');
    }
    if (i.rastreabilidade) selos.push(`<span class="badge badge-light border text-wrap text-left" title="Rastreabilidade da NF-e">${escapar(textoRastro(i.rastreabilidade))}</span>`);
    if (i.dados_veiculo) selos.push(`<span class="badge badge-light border text-wrap text-left" title="Dados do veículo">${escapar(textoVeiculo(i.dados_veiculo))}</span>`);
    if (i.origem && i.saldo !== undefined) selos.push(`<span class="badge badge-light border">Pode devolver ${fmtQtd(i.saldo)}</span>`);
    if (i.complemento) selos.push(`<span class="badge badge-light border" title="${escapar(i.complemento)}">Complemento</span>`);
    return `<div class="grid-subtitulo">${partes.join(" · ")}</div>${selos.length ? `<div class="d-flex flex-wrap mt-1" style="gap:.25rem">${selos.join("")}</div>` : ""}`;
}

function menuProduto(i) {
    const exportacao = !!(estado.destinatario && estado.destinatario.uf === "EX");
    const item = (acao, icone, texto, extra = "") => `<a class="dropdown-item" href="#" data-acao="${acao}" ${extra}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    return [
        item("situacao", "fa-gift", "Situação do item"),
        item("desconto", "fa-percent", "Desconto do item"),
        item("cfop", "fa-hashtag", "CFOP"),
        item("tributos", "fa-balance-scale", "Tributos"),
        item("origem", "fa-globe-americas", "Origem da mercadoria"),
        item("ibscbs", "fa-landmark", "IBS/CBS"),
        item("difal", "fa-calculator", "Cálculo do DIFAL"),
        item("credito_presumido", "fa-hand-holding-usd", "Crédito presumido"),
        '<div class="dropdown-divider"></div>',
        item("unidade", "fa-ruler", "Unidade de medida"),
        item("tabela", "fa-tags", "Tabela de preços"),
        item("custo", "fa-coins", "Custo"),
        item("setor", "fa-warehouse", "Setor de estoque"),
        item("lotes", "fa-barcode", "Lote e série"),
        estado.opcoes && estado.opcoes.rastreabilidade ? item("rastreabilidade", "fa-route", "Rastreabilidade da NF-e") : "",
        item("dados_veiculo", "fa-car", "Dados do veículo"),
        item("composicao", "fa-sitemap", "Composição do produto"),
        '<div class="dropdown-divider"></div>',
        item("complemento", "fa-comment-alt", "Complemento / observação"),
        item("ordem_compra", "fa-file-signature", "Ordem de compra do cliente"),
        exportacao ? item("drawback", "fa-ship", "Drawback") : "",
        '<div class="dropdown-divider"></div>',
        item("remover", "fa-trash-alt", '<span class="text-danger">Remover o item</span>'),
    ].join("");
}

function menuServico() {
    const item = (acao, icone, texto) => `<a class="dropdown-item" href="#" data-acao="${acao}"><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    return [
        item("situacao", "fa-gift", "Situação do item"),
        item("desconto", "fa-percent", "Desconto do item"),
        item("cfop", "fa-hashtag", "CFOP"),
        item("iss", "fa-balance-scale", "ISS"),
        item("pis_cofins", "fa-balance-scale", "PIS/COFINS/CSLL"),
        item("ibscbs", "fa-landmark", "IBS/CBS"),
        '<div class="dropdown-divider"></div>',
        item("custo", "fa-coins", "Custo"),
        item("complemento", "fa-comment-alt", "Complemento / observação"),
        '<div class="dropdown-divider"></div>',
        item("remover", "fa-trash-alt", '<span class="text-danger">Remover o item</span>'),
    ].join("");
}

function linha(i, indice, tipo) {
    const titulo = `${escapar(i.descricao || (tipo === "P" ? `Produto ${i.produto}` : `Serviço ${i.servico}`))}`;
    const sub = tipo === "P" ? seloProduto(i, indice) : seloServico(i);
    const travado = cobra(i, tipo) ? "" : 'readonly title="A transação não cobra o item nesta situação"';
    return `
        <tr data-uid="${i.uid}" data-tipo="${tipo}">
            <td><div class="grid-titulo">${titulo}</div>${sub}</td>
            <td class="text-right"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right ns-qtd" value="${fmtQtd(i.quantidade)}" aria-label="Quantidade"></td>
            <td class="text-right"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right ns-unit" value="${fmt(i.valor_unitario, casasUnit(i.valor_unitario))}" aria-label="Valor unitário" ${travado}></td>
            <td class="text-right d-none d-md-table-cell"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right ns-desc" value="${fmt(i.desconto)}" aria-label="Desconto em reais" ${travado}></td>
            <td class="text-right grid-numero d-none d-sm-table-cell ns-total">${fmt(totalItem(i))}</td>
            <td class="ns-col-acoes">
                <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Ações do item"><span class="sr-only">Ações do item</span></button>
                    <div class="dropdown-menu dropdown-menu-right">${tipo === "P" ? menuProduto(i) : menuServico()}</div>
                </div>
            </td>
        </tr>`;
}

export function desenharItens() {
    $("#ns_tabela_produtos tbody").html(estado.produtos.map((i, n) => linha(i, n, "P")).join(""));
    $("#ns_tabela_servicos tbody").html(estado.servicos.map((i, n) => linha(i, n, "S")).join(""));
    $("#ns_produtos_vazio").toggleClass("d-none", estado.produtos.length > 0);
    $("#ns_servicos_vazio").toggleClass("d-none", estado.servicos.length > 0);
    ganchos.aposDesenhar();
}

/** Atualiza só as linhas de informação (CFOP, impostos) depois da prévia, sem redesenhar os campos digitados. */
export function atualizarSubtitulos() {
    estado.produtos.forEach((i, n) => {
        const $tr = $(`#ns_tabela_produtos tr[data-uid="${i.uid}"]`);
        $tr.find(".grid-titulo").parent().html(`<div class="grid-titulo">${escapar(i.descricao || `Produto ${i.produto}`)}</div>${seloProduto(i, n)}`);
        $tr.find(".ns-total").text(fmt(totalItem(i)));
    });
    estado.servicos.forEach((i) => {
        const $tr = $(`#ns_tabela_servicos tr[data-uid="${i.uid}"]`);
        $tr.find("td:first").html(`<div class="grid-titulo">${escapar(i.descricao || `Serviço ${i.servico}`)}</div>${seloServico(i)}`);
        $tr.find(".ns-total").text(fmt(totalItem(i)));
    });
}

const acharItem = (uid, tipo) => (tipo === "P" ? estado.produtos : estado.servicos).find((i) => i.uid === Number(uid));

/* ---------- preço ---------- */

/** Preço de venda dos produtos pelo serviço único de preços (o mesmo do orçamento/pedido). */
export async function precificar(itens) {
    const lista = itens.filter((i) => i.produto && !i.origem);
    if (!lista.length || !estado.filial) return;
    const corpo = {
        filial: estado.filial,
        cliente: estado.destinatario && estado.destinatario.tipo === "C" ? estado.destinatario.codigo : 0,
        forma_pagamento: Number($("#ns_forma").val()) || 0,
        // "A do cliente": a tabela do cadastro dele, a mesma que a gravação usa
        tabela: Number($("#ns_tabela").val()) || Number(estado.destinatario && estado.destinatario.tabela) || 0,
        produtos: lista.map((i) => ({ produto: i.produto, sequencia: i.uid, tabela: i.tabela || undefined, item_unid: i.item_unid || undefined })),
    };
    const r = await api_requisicao("POST", "/pedidos_venda/precos", corpo);
    if (!r.ok || !r.dados) return;
    for (const p of r.dados.produtos || []) {
        const i = lista.find((x) => x.uid === Number(p.sequencia));
        if (!i) continue;
        i.unidades = p.unidades || [];
        i.semPreco = !!p.sem_preco;
        if (!i.precoAuto) continue;
        // Item sem cobrança (situação): o preço novo fica guardado para quando ele for aprovado
        if (i.guardado) i.guardado = { valor_unitario: Number(p.unitario) || 0, desconto: (Number(p.desconto_perc) || 0) / 100 };
        else {
            i.valor_unitario = Number(p.unitario) || 0;
            i.desconto = arred(i.quantidade * i.valor_unitario * (Number(p.desconto_perc) || 0) / 100);
        }
        // Sem unidade escolhida, vale a do preço (a padrão de saída)
        if (p.unidade && p.unidade.sigla && !i.item_unid) i.unidade = p.unidade.sigla;
    }
}

/** Troca de cliente, forma ou tabela da nota: refaz o preço dos itens que ainda estão com o preço calculado. */
export async function reprecificar() {
    const automaticos = estado.produtos.filter((i) => i.precoAuto && !i.origem);
    if (!automaticos.length) return;
    await precificar(automaticos);
    desenharItens();
    mudou();
}

async function controlaLote(i) {
    const r = await api_get("/lotes_series/saldos", { produto: i.produto, setor: i.setor || Number($("#ns_setor").val()) || (estado.transacao && estado.transacao.setor ? estado.transacao.setor.codigo : 0) }).catch(() => null);
    i.controla = !!(r && r.produto && r.produto.controla);
}

/** Unitário com 4 casas só quando tem fração de centavo (150 → 150,00; 1,2345 → 1,2345). */
const casasUnit = (v) => (Math.abs(Math.round((Number(v) || 0) * 100) - (Number(v) || 0) * 100) > 1e-6 ? 4 : 2);

/* ---------- inclusão ---------- */

function incluirProduto() {
    if (!estado.transacao) return Swal.fire({ icon: "info", title: "Escolha a transação", text: "Escolha a empresa e a transação antes de incluir os itens." });
    buscarProduto({
        titulo: "Incluir produto",
        aoSelecionar: async (p) => {
            const i = {
                uid: novoUid(), produto: Number(p.codigo), descricao: String(p.descricao || "").trim(), unidade: p.unidade || "",
                quantidade: 1, valor_unitario: 0, desconto: 0, precoAuto: true, tributos: null, custo_unitario: null, lotes: [],
            };
            estado.produtos.push(i);
            await Promise.all([precificar([i]), controlaLote(i)]);
            desenharItens();
            mudou();
            $(`#ns_tabela_produtos tr[data-uid="${i.uid}"] .ns-qtd`).trigger("focus").trigger("select");
        },
    });
}

function incluirServico() {
    if (!estado.transacao) return Swal.fire({ icon: "info", title: "Escolha a transação", text: "Escolha a empresa e a transação antes de incluir os itens." });
    buscarServico({
        titulo: "Incluir serviço",
        aoSelecionar: (s) => {
            const i = { uid: novoUid(), servico: Number(s.codigo), descricao: String(s.descricao || "").trim(), quantidade: 1, valor_unitario: Number(s.valor || s.preco) || 0, desconto: 0, tributos: null, custo_unitario: null };
            estado.servicos.push(i);
            desenharItens();
            mudou();
            $(`#ns_tabela_servicos tr[data-uid="${i.uid}"] .ns-unit`).trigger("focus").trigger("select");
        },
    });
}

/** Devolução: traz os itens da nota de origem com o saldo que ainda pode ser devolvido (troca os produtos da tela). */
export async function trazerItensDevolucao() {
    const nota = estado.notaDevolvida;
    if (!nota) return;
    const r = await api_requisicao("GET", `/faturamentos/saida/devolucao/${nota.codigo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível trazer os itens da nota de origem");
    const itens = (r.dados.itens || []).filter((x) => x.saldo > 0);
    if (!itens.length) return Swal.fire({ icon: "info", title: "Nada a devolver", text: "Todos os itens desta nota já foram devolvidos." });
    if (estado.produtos.length) {
        const c = await Swal.fire({ icon: "question", title: "Trocar os produtos?", text: "Os produtos da tela serão trocados pelos itens da nota de origem.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Manter" });
        if (!c.isConfirmed) return;
    }
    estado.produtos = itens.map((x) => ({
        uid: novoUid(), produto: x.produto, descricao: x.descricao, unidade: x.unidade, quantidade: x.saldo, valor_unitario: x.valor_unitario,
        desconto: arred(x.desconto_unitario * x.saldo), precoAuto: false, tributos: null, custo_unitario: null, lotes: [], controla: x.lote_serie,
        origem: { nota: nota.codigo, item: x.item }, saldo: x.saldo,
    }));
    desenharItens();
    mudou();
    toastr.info(`${itens.length} item(ns) trazido(s) com o saldo que ainda pode ser devolvido. Diminua a quantidade para devolver em parte.`);
}

/* ---------- digitação na linha ---------- */

function digitou($input) {
    const $tr = $input.closest("tr");
    const i = acharItem($tr.data("uid"), $tr.data("tipo"));
    if (!i) return;
    const v = lerNum($input.val());
    if (!Number.isFinite(v) || v < 0) return;
    if ($input.hasClass("ns-qtd")) {
        if (i.origem && i.saldo !== undefined && v > i.saldo + 1e-7) toastr.warning(`A quantidade passa do saldo que ainda pode ser devolvido (${fmtQtd(i.saldo)}).`);
        const bruto = arred(i.quantidade * i.valor_unitario);
        const perc = bruto > 0 ? (i.desconto || 0) / bruto : 0;
        i.quantidade = v;
        if (perc) i.desconto = arred(v * i.valor_unitario * perc);
    } else if ($input.hasClass("ns-unit")) {
        i.valor_unitario = v;
        i.precoAuto = false;
        i.semPreco = false;
    } else if ($input.hasClass("ns-desc")) {
        i.desconto = v;
    }
    $tr.find(".ns-total").text(fmt(totalItem(i)));
    mudou();
}

/* ---------- ações por item ---------- */

export function campo(id, rotulo, valor = "", extra = "") {
    return `<div class="form-group"><label for="${id}">${rotulo}</label><input type="text" class="form-control" id="${id}" value="${escapar(valor)}" ${extra}></div>`;
}

/** Caixa "Aplicar a todos os serviços da nota" das janelas do serviço (só com mais de um serviço). */
function caixaTodos() {
    if (estado.servicos.length < 2) return "";
    return `<div class="custom-control custom-checkbox mt-3"><input type="checkbox" class="custom-control-input" id="ns_s_todos">
        <label class="custom-control-label" for="ns_s_todos">Aplicar a todos os ${estado.servicos.length} serviços da nota</label></div>`;
}

/** Aplica a mudança no serviço da janela ou, com a caixa marcada, em todos. */
function aplicarNosServicos($m, i, fn) {
    const todos = $m.find("#ns_s_todos").is(":checked");
    (todos ? estado.servicos : [i]).forEach(fn);
    if (todos) { desenharItens(); mudou(); }
}

/** Troca um grupo de tributos do serviço (iss ou pis_cofins); null volta à regra fiscal. */
function definirTributo(s, grupo, valor) {
    const t = { ...(s.tributos || {}) };
    if (valor) t[grupo] = { ...valor }; else delete t[grupo];
    s.tributos = Object.keys(t).length ? t : null;
}

const campoPerc = (id, rotulo, v, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rotulo}</label><input type="text" inputmode="decimal" class="form-control text-right" id="${id}" value="${v === undefined || v === null || v === "" ? "" : fmt(v)}"></div>`;
const campoSn = (id, rotulo, v, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rotulo}</label><select id="${id}" class="form-control"><option value="N">Não</option><option value="S" ${v ? "selected" : ""}>Sim</option></select></div>`;

/** Percentual digitado: 0 a 100 com até 2 casas. Devolve null (com o aviso e o foco no campo) quando inválido. */
function lerPerc($m, id, nome) {
    const v = lerNum($m.find(id).val());
    if (Number.isFinite(v) && v >= 0 && v <= 100 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6) return v;
    toastr.warning(`${nome}: informe de 0 a 100, com até 2 casas decimais.`);
    $m.find(id).trigger("focus");
    return null;
}

/** Botão "Voltar à regra fiscal" (respeita a caixa "todos"), só quando o grupo foi digitado neste serviço. */
function voltarARegra(i, grupo) {
    if (!(i.tributos && i.tributos[grupo])) return null;
    return { rotulo: "Voltar à regra fiscal", acao: ($m) => {
        ($m.find("#ns_s_todos").is(":checked") ? estado.servicos : [i]).forEach((s) => definirTributo(s, grupo, null));
        desenharItens();
        mudou();
    } };
}

/**
 * Digita o IBS/CBS de um ou mais itens do mesmo tipo (permissão já conferida); null volta à regra fiscal. A janela abre
 * com o digitado do primeiro ou, sem ele, com o calculado.
 */
export function digitarIbsCbs(lista, { tipo = "P", titulo, descricao, calculo }) {
    const servico = tipo === "S";
    const de = (x) => (servico ? x.tributos && x.tributos.ibscbs : x.ibscbs);
    const definir = (x, v) => { if (servico) definirTributo(x, "ibscbs", v); else x.ibscbs = v ? { ...v } : null; };
    return abrirIbsCbs({
        titulo, descricao, valor: de(lista[0]) || digitadoDoCalculo(calculo), extra: servico ? caixaTodos() : "",
        voltar: (servico ? estado.servicos : lista).some(de) ? "Voltar à regra fiscal" : "",
        aoAplicar: (v, $m) => {
            (servico && $m.find("#ns_s_todos").is(":checked") ? estado.servicos : lista).forEach((x) => definir(x, v));
            desenharItens();
            mudou();
        },
    });
}

const ACOES = {
    situacao(i, tipo) {
        editar({
            titulo: "Situação do item", subtitulo: escapar(i.descricao),
            corpo: `${corpoSituacao(i.situacao, tipo)}${tipo === "S" ? caixaTodos() : ""}`,
            aoConfirmar: ($m) => {
                const s = situacaoEscolhida($m);
                if (tipo === "S") aplicarNosServicos($m, i, (x) => definirSituacao(x, "S", s));
                else definirSituacao(i, "P", s);
                return true;
            },
        });
    },
    desconto(i, tipo) {
        if (!cobra(i, tipo)) return toastr.info("Este item sai com valor zero pela situação dele, sem desconto.");
        const bruto = arred(i.quantidade * i.valor_unitario);
        editar({
            titulo: "Desconto do item", subtitulo: `${escapar(i.descricao)} · bruto ${reais(bruto)}`,
            corpo: `<div class="form-row">
                <div class="form-group col-6"><label for="ns_d_valor">Desconto (R$)</label><input type="text" inputmode="decimal" class="form-control text-right" id="ns_d_valor" value="${fmt(i.desconto)}"></div>
                <div class="form-group col-6"><label for="ns_d_perc">Desconto (%)</label><input type="text" inputmode="decimal" class="form-control text-right" id="ns_d_perc" value="${bruto ? fmt((i.desconto / bruto) * 100) : "0,00"}"></div>
            </div><div class="ajuda">Digite em reais ou em percentual; o outro é calculado. Para dar desconto em toda a nota, use "Desconto geral" nos totais.</div>`,
            aoAbrir: ($m) => {
                $m.on("input", "#ns_d_valor", () => { const v = lerNum($m.find("#ns_d_valor").val()); if (Number.isFinite(v) && bruto) $m.find("#ns_d_perc").val(fmt((v / bruto) * 100)); });
                $m.on("input", "#ns_d_perc", () => { const p = lerNum($m.find("#ns_d_perc").val()); if (Number.isFinite(p)) $m.find("#ns_d_valor").val(fmt((bruto * p) / 100)); });
            },
            aoConfirmar: ($m) => {
                const v = lerNum($m.find("#ns_d_valor").val());
                if (!Number.isFinite(v) || v < 0 || v > bruto + 0.004) { toastr.warning("O desconto tem de ficar entre zero e o valor bruto do item."); return false; }
                i.desconto = arred(v);
                return true;
            },
        });
    },
    cfop(i, tipo) {
        const servico = tipo === "S";
        const calculado = i.cfop ? "" : (previaDe(i, tipo) || {}).cfop || "";
        editar({
            titulo: "CFOP do item", subtitulo: escapar(i.descricao),
            corpo: `${campo("ns_cfop", "CFOP", i.cfop || "", `inputmode="numeric" maxlength="5" placeholder="Ex.: ${servico ? "5.933" : "5.102"}"`)}
                <div class="ajuda">Em branco, vale o CFOP da regra fiscal${calculado ? ` (hoje ${escapar(calculado)})` : ""}. Na exportação, use um CFOP 7.xxx.</div>${servico ? caixaTodos() : ""}`,
            aoConfirmar: ($m) => {
                const d = digitos($m.find("#ns_cfop").val());
                if (d && !/^[1-7]\d{3}$/.test(d)) { toastr.warning("Informe o CFOP com 4 dígitos (ex.: 5102 ou 5.102)."); return false; }
                if (servico && d && !/^[567]/.test(d)) { toastr.warning("Na saída, o CFOP começa com 5, 6 ou 7."); return false; }
                const cfop = d ? `${d[0]}.${d.slice(1)}` : "";
                if (servico) aplicarNosServicos($m, i, (s) => { s.cfop = cfop; });
                else i.cfop = cfop;
                return true;
            },
        });
    },
    tributos(i, { foco = "" } = {}) {
        if (semPermissao("tributos")) return;
        // Abre com o que está valendo (o digitado inteiro ou o calculado): os campos em branco zerariam os impostos da regra
        const t = i.tributos && !i.tributos.grupos ? i.tributos : tributosDaPrevia(previaDoItem(estado.produtos.indexOf(i)));
        const cstAtual = digitos(t.cst || (previaDoItem(estado.produtos.indexOf(i)) || {}).cst || "");
        const origem = cstAtual ? cstAtual[0] : "0";
        const situacao = cstAtual ? cstAtual.slice(1) : "";
        const n = (id, rotulo, v, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rotulo}</label><input type="text" inputmode="decimal" class="form-control text-right" id="${id}" value="${v === undefined || v === null || v === "" ? "" : fmt(v)}"></div>`;
        const tx = (id, rotulo, v, col = "col-6 col-md-4", max = 4) => `<div class="form-group ${col}"><label for="${id}">${rotulo}</label><input type="text" inputmode="numeric" class="form-control" id="${id}" maxlength="${max}" value="${escapar(v || "")}"></div>`;
        editar({
            titulo: "Tributos do item", subtitulo: `${escapar(i.descricao)} · digitados no lugar da regra fiscal`, tamanho: "modal-lg",
            corpo: `
                <div class="form-row">
                    <div class="form-group col-12 col-md-8"><label for="ns_t_origem">Origem da mercadoria</label>
                        <select id="ns_t_origem" class="form-control">${Object.entries(ORIGENS).map(([k, v]) => `<option value="${k}" ${k === origem ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                    ${tx("ns_t_cst", "CST/CSOSN do ICMS", situacao, "col-6 col-md-4", 3)}
                    ${n("ns_t_aliq_icms", "Alíquota ICMS (%)", t.aliquota_icms)}
                    ${n("ns_t_inci_icms", "Base do ICMS (% da base)", t.incidencia_icms ?? 100)}
                    ${n("ns_t_aliq_fcp", "FCP (%)", t.aliquota_fcp)}
                    ${n("ns_t_aliq_st", "Alíquota ST (%)", t.aliquota_st)}
                    ${n("ns_t_marg_st", "Margem ST (%)", t.margem_st)}
                    ${n("ns_t_inci_st", "Base da ST (%)", t.incidencia_st)}
                    ${tx("ns_t_cst_ipi", "CST do IPI", t.cst_ipi, "col-6 col-md-4", 2)}
                    ${n("ns_t_aliq_ipi", "IPI (% ou R$ por unidade)", t.aliquota_ipi)}
                    <div class="form-group col-6 col-md-4"><label for="ns_t_tipo_ipi">IPI por</label><select id="ns_t_tipo_ipi" class="form-control"><option value="A">Alíquota</option><option value="V" ${t.tipo_ipi === "V" ? "selected" : ""}>Valor por unidade</option></select></div>
                    ${tx("ns_t_cst_pis", "CST do PIS", t.cst_pis, "col-6 col-md-3", 2)}
                    ${n("ns_t_aliq_pis", "PIS (%)", t.aliquota_pis, "col-6 col-md-3")}
                    ${tx("ns_t_cst_cofins", "CST da COFINS", t.cst_cofins, "col-6 col-md-3", 2)}
                    ${n("ns_t_aliq_cofins", "COFINS (%)", t.aliquota_cofins, "col-6 col-md-3")}
                </div>
                <div class="ajuda">Com os tributos digitados o item não segue a regra fiscal (permissão 033.19). O IBS/CBS tem ação própria.</div>`,
            remover: i.tributos ? { rotulo: "Voltar à regra fiscal", acao: () => { i.tributos = null; desenharItens(); mudou(); } } : null,
            aoAbrir: ($m) => { if (foco) $m.find(foco).trigger("focus"); },
            aoConfirmar: ($m) => {
                const v = (id) => String($m.find(id).val() || "").trim();
                const cst = digitos(v("#ns_t_cst"));
                if (!/^\d{2,3}$/.test(cst)) { toastr.warning("Informe o CST (2 dígitos) ou o CSOSN (3 dígitos) do ICMS."); $m.find("#ns_t_cst").trigger("focus"); return false; }
                const numero = (id) => { const x = lerNum(v(id)); return Number.isFinite(x) ? x : 0; };
                i.tributos = {
                    cst: `${v("#ns_t_origem")}${cst}`, aliquota_icms: numero("#ns_t_aliq_icms"), incidencia_icms: v("#ns_t_inci_icms") === "" ? 100 : numero("#ns_t_inci_icms"),
                    aliquota_fcp: numero("#ns_t_aliq_fcp"), aliquota_st: numero("#ns_t_aliq_st"), margem_st: numero("#ns_t_marg_st"), incidencia_st: numero("#ns_t_inci_st"),
                    cst_ipi: digitos(v("#ns_t_cst_ipi")), aliquota_ipi: numero("#ns_t_aliq_ipi"), tipo_ipi: v("#ns_t_tipo_ipi"),
                    cst_pis: digitos(v("#ns_t_cst_pis")) || "99", aliquota_pis: numero("#ns_t_aliq_pis"),
                    cst_cofins: digitos(v("#ns_t_cst_cofins")) || "99", aliquota_cofins: numero("#ns_t_aliq_cofins"),
                };
                // O item digitado por inteiro não usa o CFOP da regra: fica com o que ela dava
                if (!i.cfop) i.cfop = (previaDoItem(estado.produtos.indexOf(i)) || {}).cfop || "";
                return true;
            },
        });
    },
    origem(i) { ACOES.tributos(i, { foco: "#ns_t_origem" }); },
    iss(i) {
        if (semPermissao("tributos")) return;
        const p = (previaDe(i, "S") || {}).iss || {};
        const t = (i.tributos && i.tributos.iss) || { aliquota: p.aliquota, reter: p.reter ? "S" : "N", percentual_base: p.percentual_base || "" };
        editar({
            titulo: "ISS do serviço", subtitulo: `${escapar(i.descricao)} · digitado no lugar da regra fiscal`,
            corpo: `<div class="form-row">
                    ${campoPerc("ns_s_aliq_iss", "Alíquota (%)", t.aliquota)}
                    ${campoPerc("ns_s_base_iss", "Base (% do serviço)", t.percentual_base)}
                    ${campoSn("ns_s_reter_iss", "Retido pelo tomador", t.reter === "S", "col-12 col-md-4")}
                </div>
                <div class="ajuda">Base em branco: vale o percentual do cadastro do cliente ou, sem ele, o valor inteiro do serviço. O item da lista de serviço e a tributação do município continuam pela regra de ISS. Alterar os tributos exige a permissão 033.19.</div>${caixaTodos()}`,
            remover: voltarARegra(i, "iss"),
            aoConfirmar: ($m) => {
                const aliquota = lerPerc($m, "#ns_s_aliq_iss", "Alíquota do ISS");
                if (aliquota === null) return false;
                const base = lerPerc($m, "#ns_s_base_iss", "Base do ISS");
                if (base === null) return false;
                const reter = $m.find("#ns_s_reter_iss").val();
                if (reter === "S" && !aliquota) { toastr.warning("Para reter o ISS, informe a alíquota."); $m.find("#ns_s_aliq_iss").trigger("focus"); return false; }
                aplicarNosServicos($m, i, (s) => definirTributo(s, "iss", { aliquota, reter, percentual_base: base || undefined }));
                return true;
            },
        });
    },
    pis_cofins(i) {
        if (semPermissao("tributos")) return;
        const p = previaDe(i, "S") || {};
        const t = (i.tributos && i.tributos.pis_cofins) || {
            cst_pis: p.pis && p.pis.cst, aliquota_pis: p.pis && p.pis.aliquota, cst_cofins: p.cofins && p.cofins.cst, aliquota_cofins: p.cofins && p.cofins.aliquota,
            aliquota_csll: p.csll && p.csll.aliquota, reter: p.reter_pis_cofins ? "S" : "N", totaliza_em_csll: p.totaliza_em_csll ? "S" : "N",
        };
        const cst = (id, rotulo, v) => `<div class="form-group col-6"><label for="${id}">${rotulo}</label><input type="text" inputmode="numeric" maxlength="2" class="form-control" id="${id}" value="${escapar(v || "")}"></div>`;
        editar({
            titulo: "PIS/COFINS/CSLL do serviço", subtitulo: `${escapar(i.descricao)} · digitados no lugar da regra fiscal`,
            corpo: `<div class="form-row">
                    ${cst("ns_s_cst_pis", "CST do PIS", t.cst_pis)}${campoPerc("ns_s_aliq_pis", "PIS (%)", t.aliquota_pis, "col-6")}
                    ${cst("ns_s_cst_cofins", "CST da COFINS", t.cst_cofins)}${campoPerc("ns_s_aliq_cofins", "COFINS (%)", t.aliquota_cofins, "col-6")}
                    ${campoPerc("ns_s_aliq_csll", "CSLL (%)", t.aliquota_csll, "col-12 col-md-4")}
                    ${campoSn("ns_s_reter_pc", "Reter os valores", t.reter === "S")}
                    ${campoSn("ns_s_totaliza", "Totalizar em CSLL", t.totaliza_em_csll === "S")}
                </div>
                <div class="ajuda">Retidos, saem do total da nota e das parcelas; se a regra fiscal tiver valor mínimo de retenção, ele continua valendo. CST em branco vale 99. Alterar os tributos exige a permissão 033.19.</div>${caixaTodos()}`,
            remover: voltarARegra(i, "pis_cofins"),
            aoConfirmar: ($m) => {
                const v = {};
                for (const [campoCst, id, nome] of [["cst_pis", "#ns_s_cst_pis", "CST do PIS"], ["cst_cofins", "#ns_s_cst_cofins", "CST da COFINS"]]) {
                    const c = String($m.find(id).val() || "").trim() || "99";
                    if (!/^\d{2}$/.test(c)) { toastr.warning(`${nome}: informe 2 dígitos.`); $m.find(id).trigger("focus"); return false; }
                    v[campoCst] = c;
                }
                for (const [k, id, nome] of [["aliquota_pis", "#ns_s_aliq_pis", "PIS"], ["aliquota_cofins", "#ns_s_aliq_cofins", "COFINS"], ["aliquota_csll", "#ns_s_aliq_csll", "CSLL"]]) {
                    v[k] = lerPerc($m, id, nome);
                    if (v[k] === null) return false;
                }
                v.reter = $m.find("#ns_s_reter_pc").val();
                v.totaliza_em_csll = $m.find("#ns_s_totaliza").val();
                aplicarNosServicos($m, i, (s) => definirTributo(s, "pis_cofins", v));
                return true;
            },
        });
    },
    ibscbs(i, tipo) {
        const p = previaDe(i, tipo);
        const x = p && p.ibscbs;
        const digitado = tipo === "S" ? i.tributos && i.tributos.ibscbs : i.ibscbs;
        const linhaT = (rotulo, t) => `<tr><td>${rotulo}</td><td class="text-right grid-numero">${fmt(t.aliquota, 4)}%</td><td class="text-right grid-numero">${reais(t.valor)}</td></tr>`;
        let digitar = false;
        const $j = editar({
            titulo: "IBS/CBS do item", subtitulo: escapar(i.descricao),
            rotulo: digitado ? "Alterar" : "Digitar IBS/CBS",
            aoConfirmar: () => {
                // A transação que deixa digitar os impostos dispensa a permissão, como na API
                if (!(estado.transacao && estado.transacao.impostos_digitados) && semPermissao("tributos")) return false;
                digitar = true;
                return true;
            },
            corpo: x ? `<p class="mb-2">CST <b>${escapar(x.cst || "-")}</b> · classificação tributária <b>${escapar(x.classificacao || "-")}</b> · base ${reais(x.base)}</p>
                <table class="table table-sm grid-padrao mb-2"><thead><tr><th>Tributo</th><th class="text-right">Alíquota</th><th class="text-right">Valor</th></tr></thead>
                <tbody>${linhaT("IBS estadual", x.ibs_estadual)}${linhaT("IBS municipal", x.ibs_municipal)}${linhaT("CBS", x.cbs)}</tbody></table>
                <div class="ajuda">${digitado ? "Calculado com o IBS/CBS digitado neste item, no lugar da regra." : `Calculado pela regra de IBS/CBS do ${tipo === "S" ? "serviço" : "produto"} (Cadastros fiscais).`}</div>`
                : '<p class="mb-0">Sem IBS/CBS calculado para este item (sem regra para a transação, ou a prévia ainda não foi feita).</p>',
        });
        $j.on("hidden.bs.modal", () => { if (digitar) digitarIbsCbs([i], { tipo, titulo: `IBS/CBS do ${tipo === "S" ? "serviço" : "produto"}`, descricao: i.descricao, calculo: x && x.calculo }); });
    },
    tabela(i) {
        if (semPermissao("tabela")) return;
        editar({
            titulo: "Tabela de preços do item", subtitulo: escapar(i.descricao),
            corpo: `<div class="form-group"><label for="ns_i_tabela">Tabela</label><select id="ns_i_tabela" class="form-control"><option value="">A da nota</option>${tabelas.map((t) => `<option value="${t.codigo}" ${Number(i.tabela) === Number(t.codigo) ? "selected" : ""}>${escapar(t.codigo)} - ${escapar(t.descricao)}</option>`).join("")}</select></div>
                <div class="ajuda">O preço do item é refeito pela tabela escolhida.</div>`,
            aoConfirmar: async ($m) => {
                i.tabela = Number($m.find("#ns_i_tabela").val()) || 0;
                i.precoAuto = true;
                await precificar([i]);
                return true;
            },
        });
    },
    custo(i, tipo) {
        if (semPermissao("custo")) return;
        editar({
            titulo: "Custo do item", subtitulo: `${escapar(i.descricao)} · na unidade do item`,
            corpo: `<div class="form-group"><label for="ns_i_custo">Custo unitário (R$)</label><input type="text" inputmode="decimal" class="form-control text-right" id="ns_i_custo" value="${i.custo_unitario === null || i.custo_unitario === undefined ? "" : fmt(i.custo_unitario, tipo === "S" ? 2 : 4)}"></div>
                <div class="ajuda">Em branco, vale o custo ${tipo === "S" ? "do cadastro do serviço" : "médio do produto"}. Alterar o custo exige a permissão 031.15.</div>`,
            aoConfirmar: ($m) => {
                const t = String($m.find("#ns_i_custo").val() || "").trim();
                if (!t) { i.custo_unitario = null; return true; }
                const v = lerNum(t);
                if (!Number.isFinite(v) || v < 0) { toastr.warning("Informe um custo válido."); return false; }
                i.custo_unitario = tipo === "S" ? arred(v) : v;
                return true;
            },
        });
    },
    setor(i) {
        editar({
            titulo: "Setor de estoque do item", subtitulo: escapar(i.descricao),
            corpo: `<div class="form-group"><label for="ns_i_setor">Setor</label><select id="ns_i_setor" class="form-control"><option value="">O da nota</option>${setores.map((s) => `<option value="${s.codigo}" ${Number(i.setor) === Number(s.codigo) ? "selected" : ""}>${escapar(s.codigo)} - ${escapar(s.nome)}</option>`).join("")}</select></div>
                <div class="ajuda">De onde sai o estoque deste item (os lotes também).</div>`,
            aoConfirmar: ($m) => { i.setor = Number($m.find("#ns_i_setor").val()) || 0; i.lotes = []; return true; },
        });
    },
    async lotes(i) {
        if (!i.controla) {
            return Swal.fire({ icon: "info", title: "Lote e série", html: `Este produto não controla lote/série (Cadastros &gt; Produtos).${estado.opcoes && estado.opcoes.rastreabilidade ? ' Para levar o lote à NF-e, use a ação "Rastreabilidade da NF-e".' : ""}` });
        }
        if (!tiraEstoque(i)) return toastr.info("Este item não sai do estoque pela situação dele: não precisa de lote.");
        if (!(i.quantidade > 0)) return toastr.warning("Informe a quantidade antes de distribuir os lotes.");
        const setor = i.setor || Number($("#ns_setor").val()) || (estado.transacao && estado.transacao.setor ? estado.transacao.setor.codigo : 0);
        const lotes = await distribuirLotes({ produto: { codigo: i.produto, descricao: i.descricao }, quantidade: i.quantidade, unidade: i.unidade, setor, entSai: "S", lotes: i.lotes || [] });
        if (!lotes) return;
        i.lotes = lotes;
        desenharItens();
        mudou();
    },
    rastreabilidade(i) {
        // Abre com a digitada ou, sem ela, com o único lote escolhido no item
        const lote = i.controla && Array.isArray(i.lotes) && i.lotes.length === 1 ? i.lotes[0] : null;
        abrirRastreabilidade({
            subtitulo: escapar(i.descricao), quantidade: i.quantidade, unidade: i.unidade, remover: !!i.rastreabilidade,
            valor: i.rastreabilidade || (lote && lote.lote ? { lote: lote.lote, fabricacao: lote.fabricacao, validade: lote.validade } : null),
            aoAplicar: (v) => { i.rastreabilidade = v; },
        });
    },
    dados_veiculo(i) {
        abrirDadosVeiculo({
            subtitulo: escapar(i.descricao), valor: i.dados_veiculo, quantidade: i.quantidade, remover: !!i.dados_veiculo,
            aoAplicar: (v) => { i.dados_veiculo = v; },
        });
    },
    async composicao(i) {
        if (estado.transacao && estado.transacao.tipo === "L") return toastr.info("A nota complementar leva só valores: não grava a composição dos produtos.");
        if (!(i.quantidade > 0)) return toastr.warning("Informe a quantidade do item para ver a composição.");
        const r = await api_requisicao("GET", `/faturamentos/saida/composicao/${i.produto}?${new URLSearchParams({ quantidade: i.quantidade, unidade: i.unidade || "" })}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível consultar a composição");
        editar({ titulo: "Composição do produto", subtitulo: `${escapar(i.descricao)} · ${fmtQtd(i.quantidade)} ${escapar(i.unidade || "")}`, corpo: corpoComposicao(r.dados.componentes) });
    },
    complemento(i, tipo) {
        editar({
            titulo: "Complemento do item", subtitulo: escapar(i.descricao),
            corpo: `<div class="form-group"><label for="ns_i_complemento">Complemento / observação</label><textarea id="ns_i_complemento" class="form-control" rows="3" maxlength="500">${escapar(i.complemento || "")}</textarea></div>
                <div class="ajuda">Sai junto com a descrição do ${tipo === "S" ? "serviço" : "produto"} na nota.</div>`,
            aoConfirmar: ($m) => { i.complemento = String($m.find("#ns_i_complemento").val() || "").trim(); return true; },
        });
    },
    ordem_compra(i) {
        editar({
            titulo: "Ordem de compra do cliente", subtitulo: escapar(i.descricao),
            corpo: `${campo("ns_i_oc", "Número da ordem de compra (xPed)", i.ordem_compra || "", 'maxlength="15"')}
                ${campo("ns_i_codcli", "Código do produto no cliente", i.cod_prod_clie || "", 'maxlength="60"')}
                <div class="ajuda">Vão para a NF-e do item, quando o cliente pede.</div>`,
            aoConfirmar: ($m) => {
                i.ordem_compra = String($m.find("#ns_i_oc").val() || "").trim();
                i.cod_prod_clie = String($m.find("#ns_i_codcli").val() || "").trim();
                return true;
            },
        });
    },
    drawback(i) {
        const p = previaDoItem(estado.produtos.indexOf(i));
        const cfop = digitos(i.cfop || (p && p.cfop) || "");
        if (!CFOPS_DRAWBACK.includes(cfop) && !i.drawback) {
            return Swal.fire({ icon: "info", title: "Drawback", text: `O drawback só vale nos CFOPs 7.127 e 7.211. Este item está com o CFOP ${cfop ? `${cfop[0]}.${cfop.slice(1)}` : "ainda não calculado"}: troque o CFOP antes, pela ação "CFOP".` });
        }
        editar({
            titulo: "Drawback do item", subtitulo: escapar(i.descricao),
            corpo: `${campo("ns_i_drawback", "Número do ato concessório", i.drawback || "", 'maxlength="20" inputmode="numeric"')}
                <div class="ajuda">Só nos CFOPs 7.127 e 7.211 (exportação com drawback).</div>`,
            remover: i.drawback ? { rotulo: "Tirar o drawback", acao: () => { i.drawback = ""; desenharItens(); mudou(); } } : null,
            aoConfirmar: ($m) => { i.drawback = String($m.find("#ns_i_drawback").val() || "").trim(); return true; },
        });
    },
};

/** Ações do item que ficam em outro módulo (itens_lote.js). */
export const registrarAcoes = (acoes) => Object.assign(ACOES, acoes);

function acao(nome, uid, tipo) {
    const i = acharItem(uid, tipo);
    if (!i) return;
    if (nome === "remover") {
        const lista = tipo === "P" ? estado.produtos : estado.servicos;
        lista.splice(lista.indexOf(i), 1);
        desenharItens();
        mudou();
        return;
    }
    const f = ACOES[nome];
    if (!f) return;
    // Janelas de edição: ao confirmar, redesenha e refaz a prévia
    const antes = JSON.stringify(i);
    const r = f(i, tipo);
    const $j = $("#ns_janela");
    if ($j.length) {
        $j.on("hidden.bs.modal", () => {
            if (JSON.stringify(i) !== antes) { desenharItens(); mudou(); }
        });
    }
    return r;
}

export function iniciarItens() {
    $("#ns_produto_incluir").on("click", incluirProduto);
    $("#ns_servico_incluir").on("click", incluirServico);
    $("#ns_trazer_itens").on("click", trazerItensDevolucao);
    $(".nota-saida").on("input", ".ns-itens .ns-qtd, .ns-itens .ns-unit, .ns-itens .ns-desc", function () { digitou($(this)); });
    $(".nota-saida").on("blur", ".ns-itens .ns-qtd, .ns-itens .ns-unit, .ns-itens .ns-desc", function () {
        const $tr = $(this).closest("tr");
        const i = acharItem($tr.data("uid"), $tr.data("tipo"));
        if (!i) return;
        const v = lerNum($(this).val());
        if (!Number.isFinite(v) || v < 0) toastr.warning("Informe um número válido, sem negativo.");
        if ($(this).hasClass("ns-qtd")) $(this).val(fmtQtd(i.quantidade));
        else if ($(this).hasClass("ns-unit")) $(this).val(fmt(i.valor_unitario, casasUnit(i.valor_unitario)));
        else $(this).val(fmt(i.desconto));
    });
    $(".nota-saida").on("click", ".ns-itens [data-acao]", function (e) {
        e.preventDefault();
        const $tr = $(this).closest("tr");
        acao($(this).data("acao"), $tr.data("uid"), $tr.data("tipo"));
    });
}

/** Itens no formato do corpo de POST /faturamentos/saida. */
export function corpoItens() {
    return {
        produtos: estado.produtos.map((i) => ({
            produto: i.produto, quantidade: i.quantidade, valor_unitario: i.valor_unitario, desconto: i.desconto || 0,
            unidade: i.unidade || undefined, unidade_id: i.unidade_id || undefined, cfop: i.cfop || undefined, tributos: i.tributos || undefined, tabela: i.tabela || undefined,
            complemento: i.complemento || undefined, setor: i.setor || undefined, drawback: i.drawback || undefined, credito_presumido: i.credito_presumido || undefined, ibscbs: i.ibscbs || undefined, rastreabilidade: i.rastreabilidade || undefined, dados_veiculo: i.dados_veiculo || undefined, situacao: i.situacao || undefined,
            ordem_compra: i.ordem_compra || undefined, cod_prod_clie: i.cod_prod_clie || undefined,
            custo_unitario: i.custo_unitario === null || i.custo_unitario === undefined ? undefined : i.custo_unitario,
            lotes: i.controla && tiraEstoque(i) && Array.isArray(i.lotes) && i.lotes.length ? i.lotes.map((l) => ({ lote_serie_id: l.lote_serie_id, quantidade: l.quantidade })) : undefined,
            origem: i.origem || undefined,
        })),
        servicos: estado.servicos.map((i) => ({
            servico: i.servico, quantidade: i.quantidade, valor_unitario: i.valor_unitario, desconto: i.desconto || 0, complemento: i.complemento || undefined,
            cfop: i.cfop || undefined, tributos: i.tributos || undefined, situacao: i.situacao || undefined,
            custo_unitario: i.custo_unitario === null || i.custo_unitario === undefined ? undefined : i.custo_unitario,
        })),
    };
}

/** Pendências locais dos itens (a API confere tudo de novo). */
export function pendenciasItens() {
    const p = [];
    estado.produtos.forEach((i, n) => {
        const rot = `Produto ${n + 1} (${i.descricao || i.produto})`;
        if (!(i.quantidade > 0) && !(estado.transacao && estado.transacao.tipo === "L")) p.push({ texto: `${rot}: informe a quantidade.`, campo: `#ns_tabela_produtos tr[data-uid="${i.uid}"] .ns-qtd` });
        if (i.desconto > arred(i.quantidade * i.valor_unitario) + 0.004) p.push({ texto: `${rot}: o desconto é maior que o valor do item.` });
        if (i.origem && i.saldo !== undefined && i.quantidade > i.saldo + 1e-7) p.push({ texto: `${rot}: a quantidade passa do saldo que ainda pode ser devolvido (${fmtQtd(i.saldo)}).`, campo: `#ns_tabela_produtos tr[data-uid="${i.uid}"] .ns-qtd` });
        if (i.controla && tiraEstoque(i) && !lotesConferem(i.lotes, i.quantidade)) p.push({ texto: `${rot}: distribua a quantidade nos lotes (ação "Lote e série").` });
    });
    estado.servicos.forEach((i, n) => {
        if (!(i.quantidade > 0)) p.push({ texto: `Serviço ${n + 1} (${i.descricao || i.servico}): informe a quantidade.`, campo: `#ns_tabela_servicos tr[data-uid="${i.uid}"] .ns-qtd` });
    });
    return p;
}
