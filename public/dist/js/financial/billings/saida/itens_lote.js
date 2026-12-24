import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { estado, lerNum, arred, fmt, fmtQtd, reais, escapar, mudou, semPermissao, editar } from "./util.js";
import { definirSituacao, corpoSituacao, situacaoEscolhida } from "./situacao.js";
import { ORIGENS, CFOPS_DRAWBACK, digitos, campo, previaDoItem, precificar, desenharItens, registrarAcoes, ganchos, digitarIbsCbs } from "./itens.js";
import { abrirRastreabilidade } from "../utils/rastreabilidade_nfe.js";

/*
 * Produtos da nota de saída manual, ações em vários itens (no desktop, NF.pas: "Selecionar itens" e as ações "para todos os
 * produtos"): marca os itens na grade e aplica nos marcados ou, sem marcar nenhum, em todos.
 *  - unidade de medida: escolhida no item ou, em lote, menor número de itens, número de itens igual a 1, padrão de entrada
 *    ou padrão de saída (AltUnidades, l. 8663). Converte quantidade, preço, desconto e custo; o preço calculado é refeito
 *    na unidade nova. O item sem a unidade pedida fica como está e aparece no aviso (o desktop apagava a unidade dele);
 *  - situação do item (situacao.js): aprovado, cortesia, garantia ou repasse direto, com o efeito que a transação dá;
 *  - CFOP, ordem de compra e drawback (só nos CFOPs 7.127 e 7.211);
 *  - origem, ICMS, IPI e PIS/COFINS (033.19): cada grupo no lugar da regra fiscal, só nele (tributos.grupos da API); o
 *    resto do item continua pela regra. "Voltar à regra fiscal" desfaz;
 *  - IBS/CBS (033.19) no lugar da regra dele, com o mesmo valor em todos;
 *  - rastreabilidade da NF-e (parâmetro ligado): mesmo lote e datas, cada item com a própria quantidade (o desktop repetia a do primeiro);
 *  - crédito presumido do ICMS (código do benefício, percentual e valor), no item ou em lote: vai à NF-e e ao SPED;
 *  - cálculo do DIFAL do item (consulta, com a conta da prévia).
 */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const marcados = () => estado.produtos.filter((i) => i.marcado);
const alvos = () => (marcados().length ? marcados() : estado.produtos);
const previaDe = (i) => previaDoItem(estado.produtos.indexOf(i)) || {};
const rotulo = (i) => `${estado.produtos.indexOf(i) + 1}. ${escapar(i.descricao || `Produto ${i.produto}`)}`;

function descreverAlvos(lista) {
    if (lista.length === 1) return escapar(lista[0].descricao);
    return marcados().length ? `Nos ${lista.length} produtos marcados` : `Em todos os ${lista.length} produtos da nota`;
}

/* ---------- seleção na grade ---------- */

function atualizarBarra() {
    const n = marcados().length;
    const total = estado.produtos.length;
    $("#ns_lote").toggleClass("d-none", !total);
    $("#ns_lote_texto").text(n ? plural(n, "produto marcado", "produtos marcados") : "Marque produtos para aplicar só neles");
    $("#ns_lote_rotulo").text(n ? `Aplicar aos marcados (${n})` : `Aplicar a todos (${total})`);
    $("#ns_lote_rastreabilidade").toggleClass("d-none", !(estado.opcoes && estado.opcoes.rastreabilidade));
    $("#ns_lote_drawback").toggleClass("d-none", !(estado.destinatario && estado.destinatario.uf === "EX"));
    $("#ns_marcar_todos").prop({ checked: total > 0 && n === total, indeterminate: n > 0 && n < total });
}

/** Depois de redesenhar a grade: põe a coluna da caixa de seleção em cada produto. */
function desenharSelecao() {
    estado.produtos.forEach((i) => {
        const $tr = $(`#ns_tabela_produtos tr[data-uid="${i.uid}"]`);
        if ($tr.find(".ns-col-marca").length) return;
        $tr.prepend(`<td class="ns-col-marca"><input type="checkbox" class="ns-marca" ${i.marcado ? "checked" : ""} aria-label="Marcar ${escapar(i.descricao || i.produto)}"></td>`);
    });
    atualizarBarra();
}

/* ---------- unidade de medida ---------- */

/** Unidades de cada produto (as do cadastro), lidas uma vez por item. */
async function carregarUnidades(itens) {
    const faltam = itens.filter((i) => !i.unidades);
    if (!faltam.length) return true;
    const r = await api_requisicao("POST", "/pedidos_venda/precos", { filial: estado.filial, produtos: faltam.map((i) => ({ produto: i.produto, sequencia: i.uid })) });
    if (!r.ok || !r.dados) { toastr.error("Não foi possível ler as unidades dos produtos agora."); return false; }
    for (const p of r.dados.produtos || []) {
        const i = faltam.find((x) => x.uid === Number(p.sequencia));
        if (i) i.unidades = p.unidades || [];
    }
    return true;
}

const siglaIgual = (a, b) => String(a || "").trim().toUpperCase() === String(b || "").trim().toUpperCase();
function unidadeAtual(i) {
    const lista = i.unidades || [];
    return lista.find((u) => u.id === i.unidade_id) || lista.find((u) => siglaIgual(u.sigla, i.unidade)) || null;
}

/** Quantidade do item na unidade nova. */
const quantidadeEm = (i, atual, nova) => arred((i.quantidade * atual.fator_qtde) / nova.fator_qtde, 7);

/** Passa o item para a unidade. Devolve o motivo quando não dá; "" quando converteu (ou já estava nela). */
function converter(i, nova) {
    const atual = unidadeAtual(i) || { id: 0, fator_qtde: 1, fator_val: 1 };
    if (atual.id === nova.id) { i.unidade_id = nova.id; return ""; }
    const quantidade = quantidadeEm(i, atual, nova);
    if (!(quantidade > 0) && i.quantidade > 0) return "a quantidade ficaria zerada";
    if (!nova.fracionavel && Math.abs(quantidade - Math.round(quantidade)) > 1e-7) return `${fmtQtd(i.quantidade)} ${i.unidade} não dá um número inteiro de ${nova.sigla}, que não é fracionável`;
    const bruto = i.quantidade * i.valor_unitario;
    const perc = bruto > 0 ? (i.desconto || 0) / bruto : 0;
    i.quantidade = quantidade;
    i.valor_unitario = arred((i.valor_unitario / atual.fator_val) * nova.fator_val, 6);
    i.desconto = arred(quantidade * i.valor_unitario * perc);
    if (i.guardado) i.guardado.valor_unitario = arred((i.guardado.valor_unitario / atual.fator_val) * nova.fator_val, 6);
    if (i.rastreabilidade && i.rastreabilidade.quantidade) i.rastreabilidade = { ...i.rastreabilidade, quantidade: arred((i.rastreabilidade.quantidade * atual.fator_qtde) / nova.fator_qtde, 3) };
    if (i.custo_unitario !== null && i.custo_unitario !== undefined) i.custo_unitario = arred((i.custo_unitario * nova.fator_qtde) / atual.fator_qtde, 6);
    if (i.saldo !== undefined) i.saldo = arred((i.saldo * atual.fator_qtde) / nova.fator_qtde, 7);
    // A distribuição nos lotes é na unidade do item: refaz
    i.lotes = [];
    i.unidade = nova.sigla;
    i.unidade_id = nova.id;
    i.item_unid = nova.item;
    return "";
}

/** Converte os itens e refaz o preço dos que estão com o preço calculado, mantendo o percentual de desconto de cada um. */
async function trocarUnidades(pares) {
    const recusados = [];
    const convertidos = [];
    for (const [i, nova] of pares) {
        const antes = i.unidade_id || (unidadeAtual(i) || {}).id;
        const motivo = converter(i, nova);
        if (motivo) recusados.push(`${rotulo(i)}: ${escapar(motivo)}`);
        else if (antes !== nova.id) convertidos.push(i);
    }
    const automaticos = convertidos.filter((i) => i.precoAuto && !i.origem);
    const perc = new Map(automaticos.map((i) => [i, i.quantidade * i.valor_unitario > 0 ? (i.desconto || 0) / (i.quantidade * i.valor_unitario) : 0]));
    if (automaticos.length) await precificar(automaticos);
    for (const [i, p] of perc) i.desconto = arred(i.quantidade * i.valor_unitario * p);
    return { recusados, convertidos: convertidos.length };
}

async function unidadeDoItem(i) {
    if (!(await carregarUnidades([i]))) return;
    const atual = unidadeAtual(i);
    if (!i.unidades.length) return Swal.fire({ icon: "info", title: "Unidade de medida", text: "Este produto não tem unidades no cadastro (Cadastros > Produtos > Unidades)." });
    const fator = (u) => (u.fator_qtde === 1 ? "" : ` (${fmtQtd(u.fator_qtde)} na unidade base)`);
    const opcoes = i.unidades.map((u) => {
        const usos = [u.padrao ? "padrão de saída" : "", u.entrada ? "padrão de entrada" : ""].filter(Boolean).join(", ");
        return `<option value="${u.id}" ${atual && u.id === atual.id ? "selected" : ""}>${escapar(u.sigla)}${fator(u)}${usos ? ` - ${usos}` : ""}</option>`;
    }).join("");
    editar({
        titulo: "Unidade de medida do item", subtitulo: `${escapar(i.descricao)} · hoje ${fmtQtd(i.quantidade)} ${escapar(i.unidade)}`,
        corpo: `<div class="form-group"><label for="ns_i_unidade">Unidade</label><select id="ns_i_unidade" class="form-control">${opcoes}</select></div>
            <p class="mb-2" id="ns_i_unidade_nova"></p>
            <div class="ajuda">A quantidade, o preço, o desconto e o custo são convertidos.${i.controla ? " A distribuição nos lotes tem de ser refeita." : ""}</div>`,
        aoAbrir: ($m) => {
            const mostrar = () => {
                const nova = i.unidades.find((u) => u.id === Number($m.find("#ns_i_unidade").val()));
                $m.find("#ns_i_unidade_nova").text(nova && atual && nova.id !== atual.id ? `Fica com ${fmtQtd(quantidadeEm(i, atual, nova))} ${nova.sigla}.` : "");
            };
            $m.on("change", "#ns_i_unidade", mostrar);
            mostrar();
        },
        aoConfirmar: async ($m) => {
            const nova = i.unidades.find((u) => u.id === Number($m.find("#ns_i_unidade").val()));
            if (!nova) return true;
            const { recusados, convertidos } = await trocarUnidades([[i, nova]]);
            if (recusados.length) { toastr.warning(recusados[0]); return false; }
            if (convertidos) redesenhar();
            return true;
        },
    });
}

const REGRAS_UNIDADE = {
    menor: { nome: "Menor número de itens", ajuda: "a menor unidade do produto", achar: (l) => [...l].sort((a, b) => a.fator_val - b.fator_val || a.fator_qtde - b.fator_qtde)[0] },
    um: { nome: "Número de itens igual a 1", ajuda: "a unidade base do produto", achar: (l) => l.find((u) => Math.abs(u.fator_val - 1) < 1e-6 && Math.abs(u.fator_qtde - 1) < 1e-6) },
    entrada: { nome: "Padrão de entrada", ajuda: "a usada nas compras", achar: (l) => l.find((u) => u.entrada) },
    saida: { nome: "Padrão de saída", ajuda: "a usada nas vendas", achar: (l) => l.find((u) => u.padrao) },
};

function unidadeEmLote(lista) {
    editar({
        titulo: "Unidade de medida", subtitulo: descreverAlvos(lista),
        corpo: `<div class="mb-2">${Object.entries(REGRAS_UNIDADE).map(([k, r], n) => `
            <div class="custom-control custom-radio mb-2"><input type="radio" class="custom-control-input" name="ns_l_unid" id="ns_l_unid_${k}" value="${k}" ${n ? "" : "checked"}>
            <label class="custom-control-label" for="ns_l_unid_${k}">${r.nome} <span class="text-muted">(${r.ajuda})</span></label></div>`).join("")}</div>
            <div class="ajuda">A quantidade, o preço, o desconto e o custo de cada item são convertidos. O item sem a unidade pedida fica como está.</div>`,
        aoConfirmar: async ($m) => {
            const regra = REGRAS_UNIDADE[$m.find("[name=ns_l_unid]:checked").val()];
            if (!(await carregarUnidades(lista))) return false;
            const pares = [];
            const sem = [];
            for (const i of lista) {
                const u = regra.achar(i.unidades || []);
                if (u) pares.push([i, u]); else sem.push(`${rotulo(i)}: não tem essa unidade no cadastro`);
            }
            const { recusados, convertidos } = await trocarUnidades(pares);
            redesenhar();
            avisarFora([...sem, ...recusados], convertidos ? `Unidade trocada em ${plural(convertidos, "produto", "produtos")}.` : "Os produtos já estavam nessa unidade.");
            return true;
        },
    });
}

/* ---------- aplicar aos marcados ou a todos ---------- */

function redesenhar() { desenharItens(); mudou(); }

/** Diz o que foi aplicado e lista os itens que ficaram de fora, com o motivo. */
function avisarFora(fora, texto) {
    if (!fora.length) return toastr.success(texto);
    Swal.fire({ icon: "warning", title: "Alguns produtos ficaram como estavam", html: `<ul class="text-left mb-0">${fora.map((x) => `<li>${x}</li>`).join("")}</ul>` });
}

function situacaoEmLote(lista) {
    editar({
        titulo: "Situação do item", subtitulo: descreverAlvos(lista),
        corpo: corpoSituacao(lista[0].situacao, "P"),
        aoConfirmar: ($m) => {
            const s = situacaoEscolhida($m);
            lista.forEach((i) => definirSituacao(i, "P", s));
            redesenhar();
            return true;
        },
    });
}

function cfopEmLote(lista) {
    editar({
        titulo: "CFOP", subtitulo: descreverAlvos(lista),
        corpo: `${campo("ns_l_cfop", "CFOP", lista[0].cfop || "", 'inputmode="numeric" maxlength="5" placeholder="Ex.: 5.102"')}<div class="ajuda">Em branco, cada item volta ao CFOP da regra fiscal. Na exportação, use um CFOP 7.xxx.</div>`,
        aoConfirmar: ($m) => {
            const d = digitos($m.find("#ns_l_cfop").val());
            if (d && !/^[567]\d{3}$/.test(d)) { toastr.warning("Informe o CFOP de saída com 4 dígitos, começando com 5, 6 ou 7 (ex.: 5.102)."); return false; }
            lista.forEach((i) => { i.cfop = d ? `${d[0]}.${d.slice(1)}` : ""; });
            redesenhar();
            return true;
        },
    });
}

function ordemEmLote(lista) {
    editar({
        titulo: "Ordem de compra do cliente", subtitulo: descreverAlvos(lista),
        corpo: `${campo("ns_l_oc", "Número da ordem de compra (xPed)", lista[0].ordem_compra || "", 'maxlength="15"')}<div class="ajuda">Vai para a NF-e de cada item. Em branco, tira a ordem de compra. O código do produto no cliente continua o de cada item.</div>`,
        aoConfirmar: ($m) => {
            const v = String($m.find("#ns_l_oc").val() || "").trim();
            lista.forEach((i) => { i.ordem_compra = v; });
            redesenhar();
            return true;
        },
    });
}

function drawbackEmLote(lista) {
    editar({
        titulo: "Drawback", subtitulo: descreverAlvos(lista),
        corpo: `${campo("ns_l_drawback", "Número do ato concessório", lista[0].drawback || "", 'maxlength="20" inputmode="numeric"')}<div class="ajuda">Só nos itens com CFOP 7.127 ou 7.211. Em branco, tira o drawback.</div>`,
        aoConfirmar: ($m) => {
            const v = String($m.find("#ns_l_drawback").val() || "").trim();
            const serve = (i) => !v || CFOPS_DRAWBACK.includes(digitos(i.cfop || previaDe(i).cfop));
            const fora = lista.filter((i) => !serve(i)).map((i) => `${rotulo(i)}: CFOP ${escapar(i.cfop || previaDe(i).cfop || "ainda não calculado")}`);
            const dentro = lista.filter(serve);
            dentro.forEach((i) => { i.drawback = v; });
            redesenhar();
            avisarFora(fora, `Drawback ${v ? "informado" : "retirado"} em ${plural(dentro.length, "produto", "produtos")}.`);
            return true;
        },
    });
}

/* ---------- tributos por grupo ---------- */

const n2 = (id, rot, v, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rot}</label><input type="text" inputmode="decimal" class="form-control text-right" id="${id}" value="${v === undefined || v === null || v === "" ? "" : fmt(v)}"></div>`;
const cstCampo = (id, rot, v, max, col = "col-6 col-md-4") => `<div class="form-group ${col}"><label for="${id}">${rot}</label><input type="text" inputmode="numeric" class="form-control" id="${id}" maxlength="${max}" value="${escapar(v || "")}"></div>`;

function lerAliquota($m, id, nome, max = 100) {
    const v = lerNum($m.find(id).val());
    if (Number.isFinite(v) && v >= 0 && v <= max) return v;
    toastr.warning(max === 100 ? `${nome}: informe de 0 a 100.` : `${nome}: informe um valor válido.`);
    $m.find(id).trigger("focus");
    return null;
}

/** Lê vários campos numéricos: { chave: [id, nome, máximo] } → valores, ou null no primeiro inválido. */
function lerCampos($m, campos) {
    const r = {};
    for (const [k, [id, nome, max]] of Object.entries(campos)) {
        r[k] = lerAliquota($m, id, nome, max);
        if (r[k] === null) return null;
    }
    return r;
}

/** O que está valendo no item para a janela abrir preenchida: o digitado por grupo ou, sem ele, o da prévia. */
function valendo(i, grupo) {
    const g = i.tributos && i.tributos.grupos;
    if (g && g[grupo] !== undefined) return g[grupo];
    return (previaDe(i).tributos || {})[grupo] || {};
}

/**
 * Troca um grupo no item. Com os tributos inteiros digitados (ação "Tributos"), muda só os campos do grupo neles; sem
 * eles, guarda o grupo à parte e o resto do item continua pela regra fiscal.
 */
function definirGrupo(i, grupo, v) {
    const t = i.tributos;
    if (!t || t.grupos) {
        i.tributos = { grupos: { ...((t && t.grupos) || {}), [grupo]: typeof v === "object" ? { ...v } : v } };
        return;
    }
    const cst = digitos(t.cst);
    const novo = { ...t };
    if (grupo === "origem") novo.cst = `${v}${cst.slice(1)}`;
    if (grupo === "icms") Object.assign(novo, { cst: `${cst[0] || "0"}${v.cst}`, aliquota_icms: v.aliquota, incidencia_icms: v.incidencia, aliquota_st: v.aliquota_st, margem_st: v.margem_st, incidencia_st: v.incidencia_st });
    if (grupo === "ipi") Object.assign(novo, { cst_ipi: v.cst, aliquota_ipi: v.aliquota, tipo_ipi: v.tipo });
    if (grupo === "pis_cofins") Object.assign(novo, v);
    i.tributos = novo;
}

const AJUDA_GRUPO = '<div class="ajuda">Vale no lugar da regra fiscal só para este grupo; o resto do item (CFOP, DIFAL, FCP, IBS/CBS e os outros impostos) continua pela regra. Exige a permissão 033.19. Para desfazer, use "Voltar à regra fiscal".</div>';
const NOMES_GRUPO = { origem: "Origem da mercadoria", icms: "ICMS", ipi: "IPI", pis_cofins: "PIS/COFINS" };

const GRUPOS = {
    origem: {
        corpo(i) {
            const atual = String(i.tributos && i.tributos.grupos && i.tributos.grupos.origem !== undefined ? i.tributos.grupos.origem : digitos((i.tributos && i.tributos.cst) || previaDe(i).cst)[0] || "0");
            return `<div class="form-group"><label for="ns_l_origem">Origem da mercadoria</label><select id="ns_l_origem" class="form-control">${Object.entries(ORIGENS).map(([k, v]) => `<option value="${k}" ${k === atual ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                <p class="ajuda mb-2">É o primeiro dígito do CST. As origens 1, 2, 3 e 8 usam 4% como alíquota interestadual no DIFAL; a alíquota do ICMS do item não muda, confira em "ICMS".</p>`;
        },
        ler: ($m) => $m.find("#ns_l_origem").val(),
    },
    icms: {
        corpo(i) {
            const t = valendo(i, "icms");
            return `<div class="form-row">${cstCampo("ns_l_cst", "CST/CSOSN", t.cst, 3)}${n2("ns_l_icms", "Alíquota (%)", t.aliquota)}${n2("ns_l_base", "Base do ICMS (%)", t.incidencia ?? 100)}
                ${n2("ns_l_st", "Alíquota ST (%)", t.aliquota_st)}${n2("ns_l_mva", "Margem ST (%)", t.margem_st)}${n2("ns_l_base_st", "Base da ST (%)", t.incidencia_st)}</div>`;
        },
        ler($m) {
            const cst = digitos($m.find("#ns_l_cst").val());
            if (!/^\d{2,3}$/.test(cst)) { toastr.warning("Informe o CST (2 dígitos) ou o CSOSN (3 dígitos) do ICMS, sem a origem."); $m.find("#ns_l_cst").trigger("focus"); return null; }
            if (String($m.find("#ns_l_base").val()).trim() === "") $m.find("#ns_l_base").val("100,00");
            const v = lerCampos($m, { aliquota: ["#ns_l_icms", "Alíquota do ICMS"], incidencia: ["#ns_l_base", "Base do ICMS"], aliquota_st: ["#ns_l_st", "Alíquota da ST"], margem_st: ["#ns_l_mva", "Margem da ST", 1000], incidencia_st: ["#ns_l_base_st", "Base da ST"] });
            return v && { cst, ...v };
        },
    },
    ipi: {
        corpo(i) {
            const t = valendo(i, "ipi");
            return `<div class="form-row">${cstCampo("ns_l_cst_ipi", "CST", t.cst, 2)}${n2("ns_l_ipi", "IPI (% ou R$)", t.aliquota)}
                <div class="form-group col-12 col-md-4"><label for="ns_l_tipo_ipi">IPI por</label><select id="ns_l_tipo_ipi" class="form-control"><option value="A">Alíquota (%)</option><option value="V" ${t.tipo === "V" ? "selected" : ""}>Valor por unidade (R$)</option></select></div></div>`;
        },
        ler($m) {
            const cst = digitos($m.find("#ns_l_cst_ipi").val());
            if (!/^\d{2}$/.test(cst)) { toastr.warning("Informe o CST do IPI com 2 dígitos."); $m.find("#ns_l_cst_ipi").trigger("focus"); return null; }
            const tipo = $m.find("#ns_l_tipo_ipi").val();
            const aliquota = lerAliquota($m, "#ns_l_ipi", "IPI", tipo === "V" ? 1e9 : 100);
            return aliquota === null ? null : { cst, aliquota, tipo };
        },
    },
    pis_cofins: {
        corpo(i) {
            const t = valendo(i, "pis_cofins");
            return `<div class="form-row">${cstCampo("ns_l_cst_pis", "CST do PIS", t.cst_pis, 2, "col-6")}${n2("ns_l_pis", "PIS (%)", t.aliquota_pis, "col-6")}
                ${cstCampo("ns_l_cst_cofins", "CST da COFINS", t.cst_cofins, 2, "col-6")}${n2("ns_l_cofins", "COFINS (%)", t.aliquota_cofins, "col-6")}</div>`;
        },
        ler($m) {
            const r = {};
            for (const [k, id, nome] of [["cst_pis", "#ns_l_cst_pis", "CST do PIS"], ["cst_cofins", "#ns_l_cst_cofins", "CST da COFINS"]]) {
                r[k] = digitos($m.find(id).val()) || "99";
                if (!/^\d{2}$/.test(r[k])) { toastr.warning(`${nome}: informe 2 dígitos.`); $m.find(id).trigger("focus"); return null; }
            }
            const v = lerCampos($m, { aliquota_pis: ["#ns_l_pis", "PIS"], aliquota_cofins: ["#ns_l_cofins", "COFINS"] });
            return v && { ...r, ...v };
        },
    },
};

function grupoEmLote(nome, lista) {
    if (semPermissao("tributos")) return;
    const g = GRUPOS[nome];
    editar({
        titulo: NOMES_GRUPO[nome], subtitulo: descreverAlvos(lista),
        corpo: `${g.corpo(lista[0])}${lista.length > 1 ? `<p class="ajuda mb-1">Preenchido com o que vale hoje no primeiro item: ${rotulo(lista[0])}</p>` : ""}${AJUDA_GRUPO}`,
        aoConfirmar: ($m) => {
            const v = g.ler($m);
            if (v === null) return false;
            lista.forEach((i) => definirGrupo(i, nome, v));
            redesenhar();
            return true;
        },
    });
}

function voltarARegra(lista) {
    if (semPermissao("tributos")) return;
    const com = lista.filter((i) => i.tributos || i.ibscbs);
    if (!com.length) return toastr.info("Nenhum destes produtos tem tributos digitados.");
    com.forEach((i) => { i.tributos = null; i.ibscbs = null; });
    redesenhar();
    toastr.success(`Tributos pela regra fiscal em ${plural(com.length, "produto", "produtos")}.`);
}

function ibscbsEmLote(lista) {
    if (!(estado.transacao && estado.transacao.impostos_digitados) && semPermissao("tributos")) return;
    const x = previaDe(lista[0]).ibscbs;
    digitarIbsCbs(lista, { titulo: "IBS/CBS dos produtos", descricao: `${marcados().length ? "Nos produtos marcados" : "Em todos os produtos da nota"} (${lista.length})`, calculo: x && x.calculo });
}

function rastreabilidadeEmLote(lista) {
    const com = lista.find((i) => i.rastreabilidade);
    abrirRastreabilidade({
        subtitulo: descreverAlvos(lista), valor: com && com.rastreabilidade, remover: !!com,
        aoAplicar: (v) => {
            lista.forEach((i) => { i.rastreabilidade = v ? { lote: v.lote, fabricacao: v.fabricacao, validade: v.validade } : null; });
            redesenhar();
        },
    });
}

/* ---------- cálculo do DIFAL ---------- */

function difalDoItem(i) {
    const p = previaDe(i);
    const d = p.difal;
    if (!d) {
        return Swal.fire({ icon: "info", title: "Cálculo do DIFAL", text: p.produto
            ? "Este item não tem DIFAL. Ele só é calculado na venda interestadual para consumidor final não contribuinte do ICMS, com a regra de ICMS marcada para calcular o DIFAL."
            : "Os impostos ainda não foram calculados. Preencha o destinatário e a transação e espere a prévia." });
    }
    const l = (texto, valor, forte = false) => `<tr${forte ? ' class="font-weight-bold"' : ""}><td>${texto}</td><td class="text-right grid-numero">${valor}</td></tr>`;
    const p2 = (v) => `${fmt(v)}%`;
    const interestadual = arred((d.base_icms * d.aliquota_interestadual) / 100);
    const divisor = `${p2(d.aliquota_interna)}${d.fcp_no_divisor ? ` + FCP ${p2(d.fcp.aliquota)}` : ""}`;
    const conta = d.tipo_base === "DUPLA"
        ? l("Base do ICMS do item", reais(d.base_icms)) + l(`ICMS interestadual (${p2(d.aliquota_interestadual)})`, reais(interestadual))
            + l(`Base dupla: (base - ICMS interestadual) ÷ (1 - ${divisor})`, reais(d.base)) + l(`ICMS no destino (${p2(d.aliquota_interna)} da base dupla)`, reais((d.base * d.aliquota_interna) / 100))
        : l("Base do ICMS do item (base única)", reais(d.base)) + l("Alíquota interna no destino", p2(d.aliquota_interna)) + l("Alíquota interestadual", p2(d.aliquota_interestadual))
            + l("Diferença de alíquotas", p2(Math.max(0, d.aliquota_interna - d.aliquota_interestadual)));
    const zerado = !d.valor && d.aliquota_interna > d.aliquota_interestadual;
    editar({
        titulo: "Cálculo do DIFAL", subtitulo: escapar(i.descricao),
        corpo: `<table class="table table-sm grid-padrao mb-2"><tbody>${conta}${l("DIFAL para o estado de destino", reais(d.valor), true)}
            ${d.fcp.aliquota ? l(`FCP do destino (${p2(d.fcp.aliquota)} de ${reais(d.fcp.base)})`, reais(d.fcp.valor)) : ""}</tbody></table>
            <div class="ajuda">${zerado ? "O valor está zerado pelo parâmetro do cálculo do DIFAL interestadual. " : ""}Calculado pela regra de ICMS do produto. Os valores podem ter diferença de centavos por arredondamento.</div>`,
    });
}

/* ---------- crédito presumido ---------- */

function creditoPresumido(lista) {
    const c = lista[0].credito_presumido || {};
    const p = previaDe(lista[0]);
    const varios = lista.length > 1;
    editar({
        titulo: "Crédito presumido", subtitulo: descreverAlvos(lista),
        corpo: `<div class="form-row"><div class="col-12 col-md-5">${campo("ns_l_cp_codigo", "Código do benefício fiscal", c.codigo || "", 'maxlength="10" autocomplete="off"')}</div>
            ${n2("ns_l_cp_percentual", "Percentual (%)", c.percentual, "col-6 col-md-3")}${n2("ns_l_cp_valor", "Valor (R$)", c.valor, "col-6 col-md-4")}</div>
            <div class="ajuda">O código é o da tabela do seu estado, com 8 ou 10 letras e números. O valor não é calculado: confirme com a contabilidade. ${varios ? "<strong>Cada produto recebe este mesmo valor.</strong>" : `ICMS deste item: ${reais(p.icms || 0)}.`} Vai para a NF-e e o SPED Fiscal e não muda o total da nota.</div>`,
        remover: lista.some((i) => i.credito_presumido) ? { rotulo: "Tirar o crédito presumido", acao: () => { lista.forEach((i) => { i.credito_presumido = null; }); redesenhar(); } } : null,
        aoConfirmar: ($m) => {
            const codigo = String($m.find("#ns_l_cp_codigo").val() || "").trim().toUpperCase();
            if (!/^([A-Z0-9]{8}|[A-Z0-9]{10})$/.test(codigo)) {
                toastr.warning("Informe o código do benefício com 8 ou 10 letras e números, sem espaço.");
                $m.find("#ns_l_cp_codigo").trigger("focus");
                return false;
            }
            const percentual = lerAliquota($m, "#ns_l_cp_percentual", "Percentual");
            if (percentual === null) return false;
            const valor = arred(lerNum($m.find("#ns_l_cp_valor").val()));
            if (!(valor > 0)) { toastr.warning("Informe o valor do crédito presumido."); $m.find("#ns_l_cp_valor").trigger("focus"); return false; }
            lista.forEach((i) => { i.credito_presumido = { codigo, percentual: arred(percentual), valor }; });
            redesenhar();
            return true;
        },
    });
}

/* ---------- ligação ---------- */

const ACOES_LOTE = {
    credito_presumido: creditoPresumido, situacao: situacaoEmLote, unidade: unidadeEmLote, cfop: cfopEmLote, ordem_compra: ordemEmLote, drawback: drawbackEmLote, regra: voltarARegra,
    ibscbs: ibscbsEmLote, rastreabilidade: rastreabilidadeEmLote,
    origem: (l) => grupoEmLote("origem", l), icms: (l) => grupoEmLote("icms", l), ipi: (l) => grupoEmLote("ipi", l), pis_cofins: (l) => grupoEmLote("pis_cofins", l),
};

export function iniciarLote() {
    ganchos.aposDesenhar = desenharSelecao;
    registrarAcoes({ unidade: unidadeDoItem, difal: difalDoItem, credito_presumido: (i) => creditoPresumido([i]) });
    $("#ns_tabela_produtos").on("change", ".ns-marca", function () {
        const i = estado.produtos.find((x) => x.uid === Number($(this).closest("tr").data("uid")));
        if (i) i.marcado = this.checked;
        atualizarBarra();
    }).on("change", "#ns_marcar_todos", function () {
        estado.produtos.forEach((i) => { i.marcado = this.checked; });
        $("#ns_tabela_produtos .ns-marca").prop("checked", this.checked);
        atualizarBarra();
    });
    $("#ns_lote").on("click", "[data-lote]", function (e) {
        e.preventDefault();
        const lista = alvos();
        if (lista.length) ACOES_LOTE[$(this).data("lote")](lista);
    });
}
