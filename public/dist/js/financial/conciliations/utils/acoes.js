import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { janela, consultar, falhou, tabela, moeda, dataBr, escapar, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { abrirRegras } from "./regras.js";
import { criarEditorRateio } from "../../rateio/rateio.js";

/*
 * Ações da Conciliação bancária (linhas do extrato e lançamentos): confirmar (com a escolha da diferença), buscar título ou
 * lançamento, dividir em vários títulos, título novo, transferência, regra pela linha, ignorar, desfazer, histórico, e na
 * aba Lançamentos: conciliar/desconciliar, detalhes, origem, documento, plano, excluir e abrir o título. Toda gravação vai
 * para a API (tudo ou nada); os avisos 403/409/422 da API aparecem como vieram.
 */

let ctx = null;
const titulos = (l) => (l.tipo === "C" ? { pr: "R", nome: "a receber", pessoa: "Cliente", endpointPessoa: "/cliente/" } : { pr: "P", nome: "a pagar", pessoa: "Fornecedor", endpointPessoa: "/fornecedor/" });
const hoje = () => new Date().toLocaleDateString("en-CA");
const PERMISSAO_BOTAO = { detalhes: "detalhes", origem: "origem", vinculo: "", historico: "", historico_lanc: "", usar_par: "conciliar" };

// Modais empilhados (busca aberta por cima de um formulário): cada um acima do anterior
if (!window.__concModais) {
    window.__concModais = true;
    $(document).on("show.bs.modal", ".modal", function () {
        const z = 1050 + 10 * $(".modal:visible").length;
        $(this).css("z-index", z);
        setTimeout(() => $(".modal-backdrop").not(".conc-pilha").css("z-index", z - 1).addClass("conc-pilha"));
    });
    $(document).on("hidden.bs.modal", ".modal", () => { if ($(".modal:visible").length) $("body").addClass("modal-open"); });
}

async function gravar(rota, corpo, titulo) {
    const r = await api_requisicao("POST", rota, corpo);
    if (!r.ok) { await avisarErroApi(r, titulo); return null; }
    return r.dados;
}

// ---------- confirmação ----------

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const numCampo = (sel) => { const v = parseFloat(String($(sel).val() || "").replace(",", ".")); return Number.isFinite(v) ? r2(v) : 0; };

/**
 * Revisão da diferença entre o banco e o título (nunca quita sem perguntar), como a tela antiga "Ajustar" e a baixa do
 * desktop: mostra o título (valor, desconto, juros, multa e outros valores já gravados), deixa o usuário repartir a
 * diferença entre desconto, juros, multa e outros valores (acréscimo, só no título a receber) e confere o total com o
 * banco. Se o banco pagou menos que o total ajustado, o restante pode ficar num título novo (baixa parcial).
 * Devolve { ajuste: { desconto, juros, multa, acrescimo }, diferenca?: "parcial", vencimento_restante? } ou null.
 */
async function escolherDiferenca(l, devido, codigoTitulo) {
    const t = titulos(l);
    let tit = null;
    if (codigoTitulo) {
        try {
            const d = await consultar(`/conciliacao_bancaria/titulos?tipo=${t.pr}&codigo=${encodeURIComponent(codigoTitulo)}`);
            tit = d && d.data && d.data[0];
        } catch (r) { await avisarErroApi(r, "Não foi possível ler o título"); return null; }
    }
    if (!tit) tit = { codigo: codigoTitulo, documento: "", pessoa: "", vencimento: "", valor_titulo: r2(devido), desconto: 0, juros: 0, multa: 0, acrescimo: 0, valor: r2(devido) };
    const receber = t.pr === "R";
    const banco = r2(l.valor);
    const difInicial = r2(banco - Number(tit.valor));
    // Sugestão: a mais vira juros, a menos vira desconto (o usuário reparte como quiser)
    const ini = { desconto: r2(tit.desconto), juros: r2(tit.juros), multa: r2(tit.multa), acrescimo: r2(tit.acrescimo) };
    if (difInicial > 0) ini.juros = r2(ini.juros + difInicial); else ini.desconto = r2(ini.desconto - difInicial);
    const campo = (id, rotulo, valor, sinal, ajuda) => `<div class="col-6 ${receber ? "col-md-3" : "col-md-4"} mb-2">
            <label class="small mb-1" for="${id}">${sinal} ${rotulo}</label>
            <input type="number" id="${id}" class="form-control form-control-sm text-right conc-ajuste" step="0.01" min="0" value="${valor.toFixed(2)}" inputmode="decimal">
            ${ajuda ? `<small class="ajuda d-block">${ajuda}</small>` : ""}
        </div>`;
    const linhaResumo = (rot, id, cls = "") => `<div class="d-flex justify-content-between ${cls}"><span>${rot}</span><span id="${id}" class="grid-numero"></span></div>`;
    const vencRest = l.sugestao && l.sugestao.vencimento && l.sugestao.vencimento > hoje() ? l.sugestao.vencimento : (tit.vencimento && tit.vencimento > hoje() ? tit.vencimento : hoje());
    const r = await Swal.fire({
        title: "Revisar a diferença",
        width: 720,
        html: `<div class="text-left">
            <div class="row small mb-2">
                <div class="col-sm-6 mb-2"><div class="text-muted">Linha do extrato</div><strong>${escapar(l.descricao || "")}</strong><br>${dataBr(l.data)} · <strong>${moeda(banco)}</strong></div>
                <div class="col-sm-6 mb-2"><div class="text-muted">Título ${t.nome}</div><strong>${escapar(tit.documento || String(tit.codigo || ""))}</strong>${tit.pessoa ? ` · ${escapar(tit.pessoa)}` : ""}<br>${tit.vencimento ? `vence ${dataBr(tit.vencimento)} · ` : ""}valor ${moeda(tit.valor_titulo)}</div>
            </div>
            <div class="row">
                ${campo("aj_desconto", "Desconto", ini.desconto, "(−)")}
                ${campo("aj_juros", "Juros", ini.juros, "(+)")}
                ${campo("aj_multa", "Multa", ini.multa, "(+)")}
                ${receber ? campo("aj_acrescimo", "Outros valores", ini.acrescimo, "(+)", "Acréscimos, tarifas, despesas") : ""}
            </div>
            <div class="small mb-2" id="aj_atalhos">Lançar a diferença que falta em:
                ${[["juros", "Juros"], ["multa", "Multa"], ...(receber ? [["acrescimo", "Outros valores"]] : []), ["desconto", "Desconto"]].map(([k, n]) => `<button type="button" class="btn btn-link btn-sm p-0 ml-2 aj-atalho" data-campo="${k}">${n}</button>`).join("")}
            </div>
            <div class="border rounded p-2 small">
                ${linhaResumo("Valor do título", "aj_r_valor")}
                ${linhaResumo("(−) Desconto", "aj_r_desconto")}
                ${linhaResumo("(+) Juros", "aj_r_juros")}
                ${linhaResumo("(+) Multa", "aj_r_multa")}
                ${receber ? linhaResumo("(+) Outros valores", "aj_r_acrescimo") : ""}
                ${linhaResumo("<strong>Total ajustado</strong>", "aj_r_total", "border-top pt-1 mt-1 font-weight-bold")}
                ${linhaResumo("Valor do banco", "aj_r_banco")}
                <div id="aj_r_alerta" class="alert mb-0 mt-2 py-1 px-2"></div>
            </div>
            <div id="aj_parcial" class="mt-2" style="display:none">
                <div class="custom-control custom-checkbox"><input type="checkbox" id="aj_usar_parcial" class="custom-control-input"><label class="custom-control-label" for="aj_usar_parcial" id="aj_parcial_rotulo">Baixa parcial</label></div>
                <div class="form-group mt-2 mb-0" id="aj_grupo_venc" style="display:none"><label class="small mb-1" for="aj_venc_restante">Vencimento do restante</label><input type="date" id="aj_venc_restante" class="form-control form-control-sm" value="${escapar(vencRest)}"></div>
            </div>
        </div>`,
        didOpen: () => {
            const ler = () => ({ desconto: numCampo("#aj_desconto"), juros: numCampo("#aj_juros"), multa: numCampo("#aj_multa"), acrescimo: receber ? numCampo("#aj_acrescimo") : 0 });
            const total = (a) => r2(Number(tit.valor_titulo) - a.desconto + a.juros + a.multa + a.acrescimo);
            const atualizar = () => {
                const a = ler();
                const tot = total(a);
                const resto = r2(banco - tot);
                $("#aj_r_valor").text(moeda(tit.valor_titulo));
                ["desconto", "juros", "multa", "acrescimo"].forEach((k) => $(`#aj_r_${k}`).text(moeda(a[k])));
                $("#aj_r_total").text(moeda(tot));
                $("#aj_r_banco").text(moeda(banco));
                const $al = $("#aj_r_alerta").removeClass("alert-success alert-warning alert-danger");
                if (Math.abs(resto) < 0.005) $al.addClass("alert-success").html('<i class="fas fa-check-circle mr-1"></i>O total ajustado fecha com o banco: o título é quitado.');
                else if (resto > 0) $al.addClass("alert-danger").html(`<i class="fas fa-exclamation-triangle mr-1"></i>O banco tem ${moeda(resto)} a mais: lance em juros, multa${receber ? " ou outros valores" : ""}.`);
                else $al.addClass("alert-warning").html(`<i class="fas fa-exclamation-triangle mr-1"></i>O banco tem ${moeda(-resto)} a menos: lance como desconto ou faça a baixa parcial.`);
                $("#aj_parcial").toggle(resto <= -0.005);
                $("#aj_parcial_rotulo").text(`Baixa parcial: o restante (${moeda(Math.max(-resto, 0))}) fica num título novo em aberto`);
                $("#aj_grupo_venc").toggle(resto <= -0.005 && $("#aj_usar_parcial").is(":checked"));
            };
            $(".conc-ajuste").on("input change", atualizar);
            $("#aj_usar_parcial").on("change", atualizar);
            $(".aj-atalho").on("click", function () {
                const k = $(this).data("campo");
                const resto = r2(banco - total(ler()));
                const $c = $(`#aj_${k}`);
                const novo = r2(numCampo(`#aj_${k}`) + (k === "desconto" ? -resto : resto));
                $c.val(Math.max(novo, 0).toFixed(2));
                atualizar();
            });
            atualizar();
            $("#aj_juros").trigger("focus");
        },
        showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        preConfirm: () => {
            const a = { desconto: numCampo("#aj_desconto"), juros: numCampo("#aj_juros"), multa: numCampo("#aj_multa"), acrescimo: receber ? numCampo("#aj_acrescimo") : 0 };
            const negativo = Object.values(a).some((v) => v < 0);
            const resto = r2(banco - r2(Number(tit.valor_titulo) - a.desconto + a.juros + a.multa + a.acrescimo));
            const parcial = resto <= -0.005 && $("#aj_usar_parcial").is(":checked");
            const pend = [];
            if (negativo) pend.push("desconto, juros, multa e outros valores não podem ser negativos");
            if (resto >= 0.005) pend.push(`faltam ${moeda(resto)} para fechar com o banco: lance em juros, multa${receber ? " ou outros valores" : ""}`);
            if (resto <= -0.005 && !parcial) pend.push(`sobram ${moeda(-resto)}: lance como desconto ou marque a baixa parcial`);
            if (parcial && !$("#aj_venc_restante").val()) pend.push("informe o vencimento do restante");
            if (pend.length) { Swal.showValidationMessage(pend.join("; ") + "."); return false; }
            if (!receber) delete a.acrescimo;
            return parcial ? { ajuste: a, diferenca: "parcial", vencimento_restante: $("#aj_venc_restante").val() } : { ajuste: a };
        },
    });
    return r.isConfirmed ? r.value : null;
}

/**
 * Revisão da diferença com vários títulos para uma linha (ex.: dois títulos pagos com um PIX só, com juros ou desconto):
 * cada título ganha desconto, juros, multa e outros valores (só no a receber), a partir do que já está gravado nele; a soma
 * dos totais ajustados precisa fechar com o banco (cada título é quitado — sem baixa parcial com vários títulos).
 * `marcados` são os registros da busca (/conciliacao_bancaria/titulos: valor_titulo, desconto, juros, multa, acrescimo).
 * Devolve a lista para o corpo de "titulos" ([{ tipo, codigo, ajuste }]) ou null.
 */
async function escolherDiferencaVarios(l, marcados) {
    const t = titulos(l);
    const receber = t.pr === "R";
    const banco = r2(l.valor);
    const campos = ["desconto", "juros", "multa", ...(receber ? ["acrescimo"] : [])];
    const nomes = { desconto: "(−) Desconto", juros: "(+) Juros", multa: "(+) Multa", acrescimo: "(+) Outros" };
    const base = marcados.map((r) => ({
        codigo: r.codigo, rotulo: `${r.documento || r.codigo}${r.pessoa ? ` · ${r.pessoa}` : ""}`, vencimento: r.vencimento,
        valor_titulo: r2(r.valor_titulo !== undefined ? r.valor_titulo : r.valor),
        ini: { desconto: r2(r.desconto), juros: r2(r.juros), multa: r2(r.multa), acrescimo: r2(r.acrescimo) },
    }));
    const totalDe = (x, a) => r2(x.valor_titulo - a.desconto + a.juros + a.multa + (receber ? a.acrescimo : 0));
    // Sugestão: a mais vira juros no primeiro título; a menos vira desconto no título de maior valor (o que comporta o
    // desconto); o usuário reparte como quiser
    const difInicial = r2(banco - base.reduce((s2, x) => s2 + totalDe(x, x.ini), 0));
    const maior = base.reduce((m, x, i) => (totalDe(x, x.ini) > totalDe(base[m], base[m].ini) ? i : m), 0);
    if (difInicial > 0) base[0].ini.juros = r2(base[0].ini.juros + difInicial); else if (difInicial < 0) base[maior].ini.desconto = r2(base[maior].ini.desconto - difInicial);
    const input = (i, k, v) => `<input type="number" class="form-control form-control-sm text-right conc-ajv" data-i="${i}" data-k="${k}" step="0.01" min="0" value="${v.toFixed(2)}" inputmode="decimal" aria-label="${escapar(nomes[k])} do título ${i + 1}" style="min-width:86px">`;
    const r = await Swal.fire({
        title: `Revisar a diferença · ${base.length} títulos`,
        width: 980,
        html: `<div class="text-left">
            <div class="small mb-2"><span class="text-muted">Linha do extrato:</span> <strong>${escapar(l.descricao || "")}</strong> · ${dataBr(l.data)} · <strong>${moeda(banco)}</strong></div>
            <div class="table-responsive"><table class="table table-sm mb-2 small">
                <thead><tr><th>Título ${t.nome}</th><th class="text-right">Valor</th>${campos.map((k) => `<th class="text-right">${nomes[k]}</th>`).join("")}<th class="text-right">Total ajustado</th></tr></thead>
                <tbody>${base.map((x, i) => `<tr><td><div class="font-weight-bold">${escapar(x.rotulo)}</div>${x.vencimento ? `<div class="text-muted">vence ${dataBr(x.vencimento)}</div>` : ""}</td>
                    <td class="text-right grid-numero">${moeda(x.valor_titulo)}</td>${campos.map((k) => `<td>${input(i, k, x.ini[k])}</td>`).join("")}
                    <td class="text-right grid-numero font-weight-bold" id="ajv_tot_${i}"></td></tr>`).join("")}</tbody>
            </table></div>
            <div class="small mb-2 d-flex flex-wrap align-items-center" style="gap:.25rem .5rem">Lançar a diferença que falta em:
                ${[["juros", "Juros"], ["multa", "Multa"], ...(receber ? [["acrescimo", "Outros valores"]] : []), ["desconto", "Desconto"]].map(([k, n]) => `<button type="button" class="btn btn-link btn-sm p-0 ajv-atalho" data-campo="${k}">${n}</button>`).join("")}
                <span>no título</span>
                <select id="ajv_titulo" class="form-control form-control-sm d-inline-block w-auto">${base.map((x, i) => `<option value="${i}"${i === (difInicial < 0 ? maior : 0) ? " selected" : ""}>${escapar(x.rotulo)}</option>`).join("")}</select>
            </div>
            <div class="border rounded p-2 small">
                <div class="d-flex justify-content-between"><span>Soma dos títulos ajustados</span><span id="ajv_soma" class="grid-numero font-weight-bold"></span></div>
                <div class="d-flex justify-content-between"><span>Valor do banco</span><span class="grid-numero">${moeda(banco)}</span></div>
                <div id="ajv_alerta" class="alert mb-0 mt-2 py-1 px-2"></div>
            </div>
            <small class="text-muted d-block mt-2">Com vários títulos cada um é quitado; para deixar um restante em aberto (baixa parcial), concilie um título por vez.</small>
        </div>`,
        didOpen: () => {
            const ler = () => base.map((x, i) => Object.fromEntries(campos.map((k) => [k, numCampo(`.conc-ajv[data-i="${i}"][data-k="${k}"]`)])));
            const atualizar = () => {
                const v = ler();
                let soma = 0;
                base.forEach((x, i) => { const tot = totalDe(x, { acrescimo: 0, ...v[i] }); soma += tot; $(`#ajv_tot_${i}`).text(moeda(tot)); });
                soma = r2(soma);
                $("#ajv_soma").text(moeda(soma));
                const resto = r2(banco - soma);
                const $al = $("#ajv_alerta").removeClass("alert-success alert-warning alert-danger");
                if (Math.abs(resto) < 0.005) $al.addClass("alert-success").html('<i class="fas fa-check-circle mr-1"></i>A soma fecha com o banco: os títulos são quitados.');
                else if (resto > 0) $al.addClass("alert-danger").html(`<i class="fas fa-exclamation-triangle mr-1"></i>O banco tem ${moeda(resto)} a mais: lance em juros, multa${receber ? " ou outros valores" : ""}.`);
                else $al.addClass("alert-warning").html(`<i class="fas fa-exclamation-triangle mr-1"></i>O banco tem ${moeda(-resto)} a menos: lance como desconto.`);
            };
            $(".conc-ajv").on("input change", atualizar);
            $(".ajv-atalho").on("click", function () {
                const k = $(this).data("campo");
                const i = Number($("#ajv_titulo").val()) || 0;
                const v = ler();
                const soma = base.reduce((s2, x, j) => s2 + totalDe(x, { acrescimo: 0, ...v[j] }), 0);
                const resto = r2(banco - soma);
                const $c = $(`.conc-ajv[data-i="${i}"][data-k="${k}"]`);
                $c.val(Math.max(r2(numCampo($c) + (k === "desconto" ? -resto : resto)), 0).toFixed(2));
                atualizar();
            });
            atualizar();
            $(".conc-ajv").first().trigger("focus");
        },
        showCancelButton: true, confirmButtonText: "Baixar e conciliar", cancelButtonText: "Voltar",
        preConfirm: () => {
            const v = base.map((x, i) => Object.fromEntries(campos.map((k) => [k, numCampo(`.conc-ajv[data-i="${i}"][data-k="${k}"]`)])));
            const pend = [];
            if (v.some((a) => Object.values(a).some((n) => n < 0))) pend.push("desconto, juros, multa e outros valores não podem ser negativos");
            base.forEach((x, i) => { if (!(totalDe(x, { acrescimo: 0, ...v[i] }) > 0)) pend.push(`o desconto deixa o título ${x.rotulo} sem valor a pagar`); });
            const resto = r2(banco - base.reduce((s2, x, i) => s2 + totalDe(x, { acrescimo: 0, ...v[i] }), 0));
            if (resto >= 0.005) pend.push(`faltam ${moeda(resto)} para fechar com o banco: lance em juros, multa${receber ? " ou outros valores" : ""}`);
            if (resto <= -0.005) pend.push(`sobram ${moeda(-resto)}: lance como desconto`);
            if (pend.length) { Swal.showValidationMessage(pend.join("; ") + "."); return false; }
            return base.map((x, i) => ({ tipo: t.pr, codigo: x.codigo, ajuste: v[i] }));
        },
    });
    return r.isConfirmed ? r.value : null;
}

/** Confirma as sugestões das linhas (uma ou várias): tudo ou nada na API. */
export async function confirmarLinhas(linhas) {
    if (!linhas.length) return;
    const itens = [];
    for (const l of linhas) {
        const s = l.sugestao;
        const item = { linha: l.codigo };
        if (s && s.tipo === "T" && Math.abs(Number(s.diferenca) || 0) >= 0.005) {
            if (linhas.length > 1) {
                // No lote, só as sem diferença; as com diferença são revisadas uma a uma
                continue;
            }
            const escolha = await escolherDiferenca(l, Number(s.valor) || (l.valor - Number(s.diferenca)), s.codigo || s.id);
            if (!escolha) return;
            Object.assign(item, escolha);
        }
        itens.push(item);
    }
    const puladas = linhas.length - itens.length;
    if (!itens.length) return Swal.fire({ icon: "info", title: "Revise uma a uma", text: "As linhas selecionadas têm diferença de valor: use o botão Revisar de cada uma para repartir a diferença em desconto, juros, multa e outros valores, ou fazer a baixa parcial." });
    if (linhas.length > 1) {
        const ok = await Swal.fire({
            icon: "question", title: `Confirmar ${itens.length} ${itens.length === 1 ? "linha" : "linhas"}?`,
            html: `Cada linha é conciliada com a sugestão (baixa do título, lançamento existente ou regra), na data do banco.<br><small class="text-muted">É tudo ou nada: se alguma não puder, nenhuma é gravada.${puladas ? ` ${puladas} com diferença de valor ficaram de fora (revise uma a uma).` : ""}</small>`,
            showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        });
        if (!ok.isConfirmed) return;
    }
    const r = await gravar("/conciliacao_bancaria/confirmar", { conta: ctx.contaAtual().codigo, itens }, "Nada foi conciliado");
    if (!r) return;
    toastr.success(r.message, "Conciliação");
    ctx.recarregar();
}

async function confirmarCom(l, corpo, titulo = "Não foi possível conciliar") {
    const r = await gravar("/conciliacao_bancaria/confirmar", { conta: ctx.contaAtual().codigo, itens: [{ linha: l.codigo, ...corpo }] }, titulo);
    if (r) { toastr.success(r.message, "Conciliação"); ctx.recarregar(); }
    return r;
}

/** Depois de escolher o par: concilia agora ou só deixa como sugestão. */
async function usarEscolha(l, { tipo, id, devido, rotulo }) {
    const r = await Swal.fire({
        icon: "question", title: "Usar este par?", html: `${escapar(rotulo)}<br><small class="text-muted">Linha: ${escapar(l.descricao)} · ${moeda(l.valor)}</small>`,
        showDenyButton: true, showCancelButton: true, confirmButtonText: "Conciliar agora", denyButtonText: "Deixar como sugestão", cancelButtonText: "Cancelar",
    });
    if (r.isDenied) {
        const g = await gravar("/conciliacao_bancaria/sugestao", { conta: ctx.contaAtual().codigo, linha: l.codigo, tipo, id }, "Não foi possível trocar a sugestão");
        if (g) { toastr.success("Sugestão trocada.", "Conciliação"); ctx.recarregar(); }
        return;
    }
    if (!r.isConfirmed) return;
    if (tipo === "L") return confirmarCom(l, { acao: "lancamento", lancamento: id });
    const corpo = { acao: "titulos", titulos: [{ tipo: titulos(l).pr, codigo: id }] };
    if (devido !== undefined && Math.abs(l.valor - devido) >= 0.005) {
        const escolha = await escolherDiferenca(l, devido, id);
        if (!escolha) return;
        Object.assign(corpo, escolha);
    }
    return confirmarCom(l, corpo);
}

/** Busca do título da mesma natureza da linha (entrada: a receber; saída: a pagar). */
function configTitulo(l, aoSelecionar) {
    const t = titulos(l);
    return {
        titulo: `Título ${t.nome} para ${moeda(l.valor)}`,
        endpoint: "/conciliacao_bancaria/titulos",
        params: { tipo: t.pr },
        placeholder: `Documento, ${t.pessoa.toLowerCase()}, CPF/CNPJ, valor ou código`,
        item: (r) => ({
            codigo: r.codigo,
            titulo: `${r.documento || r.codigo} · ${moeda(r.valor)}`,
            subtitulo: r.pessoa || "",
            detalhes: [{ icone: "fa-calendar", texto: `vence ${dataBr(r.vencimento)}` }, { icone: "fa-id-card", texto: r.documento_pessoa }, { icone: "fa-building", texto: `empresa ${r.filial}` }],
            selo: Math.abs(r.valor - l.valor) < 0.005 ? { texto: "mesmo valor", cor: "success" } : null,
        }),
        aoSelecionar: aoSelecionar || ((r) => usarEscolha(l, { tipo: "T", id: r.codigo, devido: r.valor, rotulo: `Título ${r.documento || r.codigo} · ${r.pessoa || ""} · ${moeda(r.valor)}` })),
    };
}

function buscarTitulo(l, aoSelecionar) {
    abrirBusca(configTitulo(l, aoSelecionar));
}

/**
 * Busca do lançamento da conta com a mesma natureza da linha (entrada: crédito; saída: débito): os em aberto e os já
 * conciliados (no desktop ou na aba Lançamentos) que ainda não estão ligados a nenhuma linha do extrato, os mais
 * próximos da data da linha primeiro.
 */
function configLancamento(l) {
    return {
        titulo: `Lançamento da conta para ${moeda(l.valor)}`,
        endpoint: "/conciliacao_bancaria/lancamentos_abertos",
        params: { conta: ctx.contaAtual().codigo, tipo: l.tipo, conciliados: 1, referencia: String(l.data).slice(0, 10) },
        placeholder: "Histórico, valor ou código",
        item: (r) => ({
            codigo: r.id, titulo: `${moeda(r.valor)} · ${dataBr(r.data)}`, subtitulo: r.historico || "",
            detalhes: [{ icone: "fa-hashtag", texto: `lançamento ${r.id}` }, ...(r.conciliado === "S" ? [{ icone: "fa-check-double", texto: `conciliado${r.data_conciliacao ? ` em ${dataBr(r.data_conciliacao)}` : ""}, sem linha do extrato` }] : [])],
            selo: Math.abs(r.valor - l.valor) < 0.005 ? { texto: "mesmo valor", cor: "success" } : r.conciliado === "S" ? { texto: "já conciliado", cor: "info" } : null,
        }),
        aoSelecionar: (r) => usarVariosLancamentos(l, [r]),
    };
}

/**
 * Um ou vários lançamentos da conta para uma linha (ex.: crédito do banco que no Maestria ERP foi baixado em vários lançamentos,
 * título + juros de cada título). A soma precisa fechar com a linha. Os já conciliados só são ligados à linha (a
 * conciliação deles não muda); os em aberto são conciliados na data do banco. Um só em aberto segue o fluxo de sempre
 * (conciliar agora ou deixar como sugestão).
 */
async function usarVariosLancamentos(l, marcados) {
    if (marcados.length === 1 && marcados[0].conciliado !== "S") {
        const r = marcados[0];
        usarEscolha(l, { tipo: "L", id: r.id, rotulo: `Lançamento ${r.id} · ${r.historico || ""} · ${moeda(r.valor)}` });
        return true;
    }
    const soma = r2(marcados.reduce((x, r) => x + (Number(r.valor) || 0), 0));
    if (Math.abs(soma - l.valor) >= 0.005) {
        await Swal.fire({
            icon: "warning", title: "A soma não fecha com o banco",
            html: `Os lançamentos marcados somam <b>${moeda(soma)}</b> e a linha do extrato é de <b>${moeda(l.valor)}</b> (${soma > l.valor ? "sobram" : "faltam"} ${moeda(Math.abs(l.valor - soma))}).<br><small class="text-muted">Marque os lançamentos que, juntos, dão o valor da linha.</small>`,
        });
        return false;
    }
    const jaConciliados = marcados.filter((r) => r.conciliado === "S").length;
    const lista = marcados.map((r) => `<li>${escapar(r.id)} · ${dataBr(r.data)} · ${moeda(r.valor)}${r.conciliado === "S" ? ' <span class="badge badge-info">já conciliado</span>' : ""}<br><small class="text-muted">${escapar(r.historico || "")}</small></li>`).join("");
    const ok = await Swal.fire({
        icon: "question", title: marcados.length === 1 ? "Ligar a linha a este lançamento?" : `Ligar a linha a ${marcados.length} lançamentos?`,
        html: `<ul class="text-left mb-2">${lista}</ul><small class="text-muted">Linha: ${escapar(l.descricao)} · ${moeda(l.valor)}<br>`
            + `${jaConciliados ? `${jaConciliados === marcados.length ? "Todos já estão conciliados: só" : `${jaConciliados} já ${jaConciliados === 1 ? "está conciliado e só é ligado" : "estão conciliados e só são ligados"};`} a linha passa a Conciliadas, sem mudar a conciliação deles.` : ""}`
            + `${jaConciliados < marcados.length ? ` Os em aberto são conciliados em ${dataBr(l.data)}.` : ""}</small>`,
        showCancelButton: true, confirmButtonText: "Ligar e conciliar a linha", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return false;
    confirmarCom(l, { acao: "lancamentos", lancamentos: marcados.map((r) => r.id) });
    return true;
}

function buscarLancamento(l) {
    abrirBusca(configLancamento(l));
}

/**
 * Vários títulos para uma linha (ex.: dois títulos do mesmo fornecedor pagos com um PIX só): cada título é baixado pelo
 * total dele e a soma precisa fechar com o valor da linha (regra do serviço de baixa). Um só marcado segue o fluxo de
 * sempre (com a revisão da diferença).
 */
async function usarVariosTitulos(l, marcados) {
    if (marcados.length === 1) {
        const r = marcados[0];
        usarEscolha(l, { tipo: "T", id: r.codigo, devido: r.valor, rotulo: `Título ${r.documento || r.codigo} · ${r.pessoa || ""} · ${moeda(r.valor)}` });
        return true;
    }
    const t = titulos(l);
    const soma = marcados.reduce((x, r) => x + (Number(r.valor) || 0), 0);
    if (Math.abs(soma - l.valor) >= 0.005) {
        // Sobra ou falta: revisão da diferença com os títulos marcados (juros, multa, desconto e outros valores de cada um)
        const lista = await escolherDiferencaVarios(l, marcados);
        if (!lista) return false;
        confirmarCom(l, { acao: "titulos", titulos: lista });
        return true;
    }
    const lista = marcados.map((r) => `<li>${escapar(r.documento || r.codigo)} · ${escapar(r.pessoa || "")} · ${moeda(r.valor)}</li>`).join("");
    const ok = await Swal.fire({
        icon: "question", title: `Baixar ${marcados.length} títulos ${t.nome}?`,
        html: `<ul class="text-left mb-2">${lista}</ul><small class="text-muted">Linha: ${escapar(l.descricao)} · ${moeda(l.valor)}</small>`,
        showCancelButton: true, confirmButtonText: "Baixar e conciliar", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return false;
    confirmarCom(l, { acao: "titulos", titulos: marcados.map((r) => ({ tipo: t.pr, codigo: r.codigo, valor: r.valor })) });
    return true;
}

/**
 * "Buscar" da linha: um modal com duas abas, os títulos da mesma natureza da linha (entrada: contas a receber; saída:
 * contas a pagar), com marcação de vários títulos para uma linha só, e os lançamentos da conta da conciliação, também da
 * mesma natureza (crédito ou débito).
 */
function buscarPar(l) {
    const t = titulos(l);
    // Período que o usuário pode mudar no modal: vencimento dos títulos ou data dos lançamentos (vazio = todos)
    const dias = (n) => { const d = new Date(`${String(l.data).slice(0, 10)}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
    abrirBusca({
        titulo: `Par da linha de ${moeda(l.valor)} (${l.tipo === "C" ? "entrada" : "saída"})`,
        periodo: {
            rotulo: "Vencimento",
            atalhos: [
                { texto: "±7 dias", inicio: dias(-7), fim: dias(7) },
                { texto: "±30 dias", inicio: dias(-30), fim: dias(30) },
                { texto: "Até a data da linha", inicio: "", fim: dias(0) },
                { texto: "Todos", inicio: "", fim: "" },
            ],
        },
        abas: [
            {
                ...configTitulo(l), rotulo: `Contas ${t.nome}`, periodo: { rotulo: "Vencimento" },
                multiplo: {
                    rotulo: "Usar os marcados",
                    resumo: (m) => {
                        if (!m.length) return '<span class="text-muted">Marque um ou mais títulos (vários títulos podem ser pagos por uma linha só)</span>';
                        const soma = m.reduce((x, r) => x + (Number(r.valor) || 0), 0);
                        const fecha = Math.abs(soma - l.valor) < 0.005;
                        return `${m.length} marcado(s): <b>${moeda(soma)}</b> de ${moeda(l.valor)} ${fecha ? '<i class="fas fa-check-circle text-success" title="Fecha com o banco"></i>' : `<span class="${m.length > 1 ? "text-danger" : "text-muted"}">(${soma > l.valor ? "sobram" : "faltam"} ${moeda(Math.abs(l.valor - soma))})</span>`}`;
                    },
                    aoConfirmar: (m) => usarVariosTitulos(l, m),
                },
            },
            {
                ...configLancamento(l), rotulo: `Lançamentos da conta (${l.tipo === "C" ? "créditos" : "débitos"})`, periodo: { rotulo: "Data do lançamento" },
                multiplo: {
                    rotulo: "Usar os marcados",
                    resumo: (m) => {
                        if (!m.length) return '<span class="text-muted">Marque um ou mais lançamentos, inclusive os já conciliados (ex.: título e juros baixados em separado)</span>';
                        const soma = m.reduce((x, r) => x + (Number(r.valor) || 0), 0);
                        const fecha = Math.abs(soma - l.valor) < 0.005;
                        return `${m.length} marcado(s): <b>${moeda(soma)}</b> de ${moeda(l.valor)} ${fecha ? '<i class="fas fa-check-circle text-success" title="Fecha com o banco"></i>' : `<span class="text-danger">(${soma > l.valor ? "sobram" : "faltam"} ${moeda(Math.abs(l.valor - soma))})</span>`}`;
                    },
                    aoConfirmar: (m) => usarVariosLancamentos(l, m),
                },
            },
        ],
    });
}

// ---------- formulários em modal ----------

/** Campo de busca (texto + código escondido + botão) para os formulários dos modais. */
const campoBusca = (id, rotulo, obrigatorio = false) => `
    <div class="form-group">
        <label for="${id}_texto" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
        <div class="input-group">
            <input type="text" id="${id}_texto" class="form-control" readonly placeholder="Clique em buscar">
            <input type="hidden" id="${id}">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}"><i class="fas fa-search"></i></button></div>
        </div>
    </div>`;

/** Empresa do título pelo nome (empresas liberadas ao usuário); a da conta vem marcada. */
const campoEmpresa = (id, filialConta, ajuda) => {
    const lista = (ctx.estado.empresas || []).slice();
    if (filialConta && !lista.some((e) => String(e.codigo) === String(filialConta))) lista.unshift({ codigo: Number(filialConta), nome: "" });
    return `<div class="form-group"><label for="${id}" class="obrigatorio">Empresa</label>
        <select id="${id}" class="form-control">${lista.map((e) => `<option value="${e.codigo}" ${String(e.codigo) === String(filialConta) ? "selected" : ""}>${escapar(`${e.codigo} - ${e.nome || `Empresa ${e.codigo}`}`)}</option>`).join("")}</select>
        <div class="ajuda">${ajuda}</div></div>`;
};

/** Projeto e atividade do título: só com o módulo de projetos do cliente (como o contas a pagar do desktop). */
const camposProjeto = (prefixo) => (ctx.estado.projetos ? `
    <div class="col-md-6">${campoBusca(`${prefixo}_projeto`, "Projeto")}</div>
    <div class="col-md-6">${campoBusca(`${prefixo}_atividade`, "Atividade do projeto")}</div>` : "");

const BUSCAS = {
    // Busca de cliente única do projeto (helpers/buscas/cliente.js)
    cliente: { ...configBuscaCliente({ titulo: "Cliente" }), texto: textoCliente },
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    fornecedor: { ...configBuscaFornecedor({ titulo: "Fornecedor" }), texto: textoFornecedor },
    plano: { titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null }), texto: (r) => `${r.codigo} - ${r.nome}` },
    centro: { titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => `${r.codigo} - ${r.nome}` },
    projeto: { titulo: "Projeto", endpoint: "/projeto/", params: { ativo: "S" }, placeholder: "Descrição ou código", ordem: { campo: "id_projeto", ordem: "desc" },
        item: (r) => ({ codigo: r.id_projeto, titulo: r.descricao }), valor: (r) => r.id_projeto, texto: (r) => `${r.id_projeto} - ${r.descricao}` },
    // Atividades do projeto escolhido no mesmo quadro (campo <prefixo>_projeto)
    atividade: { titulo: "Atividade do projeto", endpoint: "/projeto_atividade/", placeholder: "Descrição ou código", ordem: { campo: "id_atividade", ordem: "desc" },
        item: (r) => ({ codigo: r.id_atividade, titulo: r.descricao }), valor: (r) => r.id_atividade, texto: (r) => `${r.id_atividade} - ${r.descricao}` },
    tipo_recebimento: { titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => `${r.codigo} - ${r.nome}` },
};

/** Liga os botões [data-buscar] do modal às buscas (o id do campo diz qual busca usar: data-busca ou o próprio id). */
export function ligarBuscas($m) {
    $m.on("click", "[data-buscar]", function () {
        const id = $(this).data("buscar");
        const qual = $(`#${id}`).data("busca") || id.replace(/^(regra|novo|transf|plano_lanc)_/, "");
        const b = BUSCAS[qual];
        if (!b) return;
        const prefixo = id.replace(/_[^_]+$/, "");
        let extra = {};
        if (qual === "atividade") {
            const projeto = $(`#${prefixo}_projeto`).val();
            if (!projeto) return Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida dentro do projeto." });
            extra = { titulo: `Atividades do projeto ${projeto}`, params: { id_projeto: projeto } };
        }
        abrirBusca({
            ...b, ...extra, aoSelecionar: (r) => {
                $(`#${id}`).val(b.valor ? b.valor(r) : r.codigo); $(`#${id}_texto`).val(b.texto(r));
                // Trocar o projeto limpa a atividade (que é do projeto anterior)
                if (qual === "projeto") { $(`#${prefixo}_atividade`).val(""); $(`#${prefixo}_atividade_texto`).val(""); }
            },
            aoLimpar: () => { $(`#${id}`).val(""); $(`#${id}_texto`).val(""); }, temValor: () => !!$(`#${id}`).val(),
        });
    });
}

function modalFormulario(titulo, subtitulo, corpo, rotuloBotao, aoSalvar) {
    const $m = janela(titulo, subtitulo, "modal-lg");
    $m.find(".modal-body").html(`<form onsubmit="return false">${corpo}</form>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary conc-salvar">${rotuloBotao}</button>`);
    ligarBuscas($m);
    $m.on("click", ".conc-salvar", async () => {
        const ok = await aoSalvar($m);
        if (ok) $m.modal("hide");
    });
    return $m;
}

function pendentes($m, campos) {
    const faltam = campos.filter(([id]) => !String($m.find(`#${id}`).val() || "").trim()).map(([, nome]) => nome);
    if (faltam.length) { Swal.fire({ icon: "warning", title: "Preencha os campos", text: `Falta: ${faltam.join(", ")}.` }); return true; }
    return false;
}

function abrirNovo(l) {
    const t = titulos(l);
    const conta = ctx.contaAtual();
    const $janela = modalFormulario(`Novo título ${t.nome}`, `${escapar(l.descricao)} · ${moeda(l.valor)} em ${dataBr(l.data)} — cria, baixa e concilia de uma vez`, `
        <div class="row">
            <div class="col-md-6">${campoBusca(`novo_${t.pr === "R" ? "cliente" : "fornecedor"}`, t.pessoa, true)}</div>
            <div class="col-md-6"><div class="form-group"><label for="novo_documento">Documento</label><input type="text" id="novo_documento" class="form-control" maxlength="${t.pr === "R" ? 20 : 30}" value="${escapar(l.documento || "")}"></div></div>
            <div class="col-md-6">${campoBusca("novo_plano", "Plano financeiro", true)}</div>
            <div class="col-md-6">${campoBusca("novo_centro", "Centro de custo")}</div>
            <div class="col-md-6">${campoBusca("novo_tipo_recebimento", t.pr === "R" ? "Tipo de recebimento" : "Tipo de pagamento")}</div>
            <div class="col-md-6">${campoEmpresa("novo_filial", conta.filial, "Empresa do título (a da conta, se não mudar).")}</div>
            ${camposProjeto("novo")}
            <div class="col-12"><div class="form-group mb-0"><label for="novo_historico">Histórico</label><input type="text" id="novo_historico" class="form-control" value="${escapar(l.descricao)}"></div></div>
            <div class="col-12">${secaoRateio()}</div>
        </div>
        <p class="ajuda mt-2 mb-0">O título nasce com o valor e a data da linha do banco e já sai baixado e conciliado nesta conta.${l.cnpj_cpf ? ` CPF/CNPJ no extrato: <strong>${escapar(l.cnpj_cpf)}</strong>.` : ""}</p>`,
    "Criar e conciliar", async ($m) => {
        const pessoa = `novo_${t.pr === "R" ? "cliente" : "fornecedor"}`;
        if (pendentes($m, [[pessoa, t.pessoa], ["novo_plano", "Plano financeiro"]])) return false;
        // Rateio opcional: a soma tem de fechar com o valor da linha do extrato (a API confere de novo)
        const ratear = $m.find("#novo_ratear").is(":checked") && rateio && rateio.quantidade() > 0;
        if (ratear) {
            const pendencia = rateio.pendencia();
            if (pendencia) { Swal.fire({ icon: "warning", title: "Confira o rateio", html: escapar(pendencia).replace(/\n/g, "<br>") }); return false; }
        }
        return !!(await confirmarCom(l, { acao: "novo", novo: {
            pessoa: $m.find(`#${pessoa}`).val(), plano: $m.find("#novo_plano").val(), centro: $m.find("#novo_centro").val(), tipo_recebimento: $m.find("#novo_tipo_recebimento").val(),
            filial: $m.find("#novo_filial").val(), documento: $m.find("#novo_documento").val(), historico: $m.find("#novo_historico").val(),
            projeto: $m.find("#novo_projeto").val() || "", atividade: $m.find("#novo_atividade").val() || "",
            ...(ratear ? { rateio: rateio.linhas() } : {}),
        } }, "Não foi possível criar o título"));
    });
    // "Ratear": abre com uma linha com o plano, o centro, o projeto e a atividade escolhidos acima, pelo valor da linha
    let rateio = null;
    $janela.on("change", "#novo_ratear", function () {
        const $alvo = $janela.find("#novo_rateio_editor");
        if (!this.checked) { rateio = null; $alvo.empty(); return; }
        const campo = (qual) => ({ [qual]: Number($janela.find(`#novo_${qual}`).val()) || 0, [`${qual}_texto`]: $janela.find(`#novo_${qual}_texto`).val() || "" });
        rateio = criarEditorRateio($alvo, {
            total: l.valor, projetos: !!ctx.estado.projetos,
            linhas: [{ ...campo("plano"), ...campo("centro"), ...campo("projeto"), ...campo("atividade"), valor: l.valor, percentual: 100 }],
        });
    });
}

/** Seção recolhível "Ratear" do título novo (dividir o valor da linha entre planos, centros de custo e projetos). */
const secaoRateio = () => `
    <div class="secoes-recolhiveis mt-3">
        <div class="card mb-0">
            <div class="card-header">
                <a data-toggle="collapse" href="#novo_rateio_secao" role="button" aria-expanded="false" aria-controls="novo_rateio_secao">
                    <span>Ratear <small class="d-none d-md-inline">· opcional: dividir o valor entre planos financeiros, centros de custo e projetos</small></span>
                    <i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="novo_rateio_secao" class="collapse">
                <div class="card-body">
                    <div class="custom-control custom-checkbox mb-2">
                        <input type="checkbox" class="custom-control-input" id="novo_ratear">
                        <label class="custom-control-label" for="novo_ratear">Ratear este título</label>
                    </div>
                    <p class="ajuda mt-0">A primeira linha já vem com o plano e o centro escolhidos acima. A soma tem de fechar com o valor da linha do banco; a baixa rateia o lançamento da conta do mesmo jeito.</p>
                    <div id="novo_rateio_editor"></div>
                </div>
            </div>
        </div>
    </div>`;

/**
 * Título novo em lote (ex.: várias "TAR PIX" do mesmo dia ou do mês): um título para cada linha marcada, com o valor e a
 * data dela, já baixado e conciliado. Pessoa, plano, centro, tipo e empresa valem para todas; documento e histórico em
 * branco ficam com os de cada linha. Tudo ou nada na API (a mesma confirmação da linha única, com várias linhas).
 */
function abrirNovoLote(selecionadasPendentes) {
    const linhas = selecionadasPendentes;
    if (!linhas.length) return Swal.fire({ icon: "info", title: "Nenhuma linha pendente", text: "Marque as linhas pendentes que vão virar títulos novos." });
    const tipos = [...new Set(linhas.map((l) => l.tipo))];
    if (tipos.length > 1) return Swal.fire({ icon: "warning", title: "Entradas e saídas misturadas", text: "Marque só saídas (viram títulos a pagar) ou só entradas (viram títulos a receber)." });
    if (linhas.length > 200) return Swal.fire({ icon: "warning", title: "Muitas linhas", text: "Crie até 200 títulos por vez." });
    const t = titulos(linhas[0]);
    const conta = ctx.contaAtual();
    const total = linhas.reduce((s, l) => s + (Number(l.valor) || 0), 0);
    const lista = tabela([["Data"], ["Descrição"], ["Valor", true]],
        linhas.map((l) => `<tr><td>${dataBr(l.data)}</td><td>${escapar(l.descricao)}${l.documento ? `<div class="grid-subtitulo">doc. ${escapar(l.documento)}</div>` : ""}</td><td class="text-right">${moeda(l.valor)}</td></tr>`), "");
    modalFormulario(`Novos títulos ${t.nome} (${linhas.length})`, `${linhas.length} ${linhas.length === 1 ? "linha" : "linhas"} · total ${moeda(total)} — um título para cada linha, criado, baixado e conciliado de uma vez`, `
        <div class="conc-lote-lista mb-3" style="max-height:220px;overflow:auto">${lista}</div>
        <div class="row">
            <div class="col-md-6">${campoBusca(`novo_${t.pr === "R" ? "cliente" : "fornecedor"}`, t.pessoa, true)}</div>
            <div class="col-md-6">${campoBusca("novo_plano", "Plano financeiro", true)}</div>
            <div class="col-md-6">${campoBusca("novo_centro", "Centro de custo")}</div>
            <div class="col-md-6">${campoBusca("novo_tipo_recebimento", t.pr === "R" ? "Tipo de recebimento" : "Tipo de pagamento")}</div>
            <div class="col-md-6">${campoEmpresa("novo_filial", conta.filial, "Empresa dos títulos (a da conta, se não mudar).")}</div>
            <div class="col-md-6"><div class="form-group"><label for="novo_documento">Documento</label><input type="text" id="novo_documento" class="form-control" maxlength="${t.pr === "R" ? 20 : 30}" placeholder="Em branco: o de cada linha"></div></div>
            ${camposProjeto("novo")}
            <div class="col-12"><div class="form-group mb-0"><label for="novo_historico">Histórico</label><input type="text" id="novo_historico" class="form-control" placeholder="Em branco: a descrição de cada linha"></div></div>
        </div>
        <p class="ajuda mt-2 mb-0">Cada título nasce com o valor e a data da sua linha do banco e já sai baixado e conciliado nesta conta. É tudo ou nada: se um não puder ser criado, nenhum é gravado.</p>`,
    `Criar ${linhas.length} ${linhas.length === 1 ? "título" : "títulos"} e conciliar`, async ($m) => {
        const pessoa = `novo_${t.pr === "R" ? "cliente" : "fornecedor"}`;
        if (pendentes($m, [[pessoa, t.pessoa], ["novo_plano", "Plano financeiro"]])) return false;
        const novo = {
            pessoa: $m.find(`#${pessoa}`).val(), plano: $m.find("#novo_plano").val(), centro: $m.find("#novo_centro").val(), tipo_recebimento: $m.find("#novo_tipo_recebimento").val(),
            filial: $m.find("#novo_filial").val(), documento: String($m.find("#novo_documento").val() || "").trim(), historico: String($m.find("#novo_historico").val() || "").trim(),
            projeto: $m.find("#novo_projeto").val() || "", atividade: $m.find("#novo_atividade").val() || "",
        };
        const r = await gravar("/conciliacao_bancaria/confirmar", { conta: conta.codigo, itens: linhas.map((l) => ({ linha: l.codigo, acao: "novo", novo })) }, "Nenhum título foi criado");
        if (!r) return false;
        toastr.success(`${linhas.length} ${linhas.length === 1 ? "título criado" : "títulos criados"}, ${linhas.length === 1 ? "baixado e conciliado" : "baixados e conciliados"}.`, "Conciliação");
        ctx.recarregar();
        return true;
    });
    return undefined;
}

function abrirTransferencia(l) {
    const conta = ctx.contaAtual();
    const outras = ctx.estado.contas.filter((c) => String(c.codigo) !== String(conta.codigo));
    modalFormulario("Transferência entre contas", `${escapar(l.descricao)} · ${moeda(l.valor)} em ${dataBr(l.data)}`, `
        <div class="form-group"><label for="transf_conta" class="obrigatorio">${l.tipo === "D" ? "Conta de destino" : "Conta de origem"}</label>
            <select id="transf_conta" class="form-control"><option value="">Escolha</option>${outras.map((c) => `<option value="${c.codigo}">${escapar(c.nome)}</option>`).join("")}</select></div>
        <div class="row"><div class="col-md-6">${campoBusca("transf_plano", "Plano financeiro", true)}</div><div class="col-md-6">${campoBusca("transf_centro", "Centro de custo")}</div></div>
        <div class="form-group mb-0"><label for="transf_historico">Histórico</label><input type="text" id="transf_historico" class="form-control" placeholder="Transferência ${l.tipo === "D" ? "para" : "de"} ..."></div>
        <p class="ajuda mt-2 mb-0">Lança a ${l.tipo === "D" ? "saída" : "entrada"} nesta conta, já conciliada na data do banco, e a ${l.tipo === "D" ? "entrada" : "saída"} na outra conta, em aberto, para conciliar com o extrato dela.</p>`,
    "Lançar e conciliar", async ($m) => {
        if (pendentes($m, [["transf_conta", "Conta"], ["transf_plano", "Plano financeiro"]])) return false;
        return !!(await confirmarCom(l, { acao: "transferencia", transferencia: { conta: $m.find("#transf_conta").val(), plano: $m.find("#transf_plano").val(), centro: $m.find("#transf_centro").val(), historico: $m.find("#transf_historico").val() } }, "Não foi possível lançar a transferência"));
    });
}

function abrirDividir(l) {
    const escolhidos = [];
    const t = titulos(l);
    const $m = modalFormulario("Dividir em vários títulos", `${escapar(l.descricao)} · ${moeda(l.valor)} — a soma tem de dar o valor da linha`, `
        <div id="dividir_lista"></div>
        <button type="button" class="btn btn-outline-primary btn-sm mt-2" id="dividir_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar título ${t.nome}</button>
        <div class="mt-2 small" id="dividir_soma"></div>`, "Baixar e conciliar", async () => {
        const soma = escolhidos.reduce((s, x) => s + (Number(x.valor) || 0), 0);
        if (escolhidos.length < 2) { Swal.fire({ icon: "warning", title: "Escolha ao menos dois títulos" }); return false; }
        if (Math.abs(soma - l.valor) >= 0.005) { Swal.fire({ icon: "warning", title: "A soma não fecha", text: `Títulos: ${moeda(soma)} · linha: ${moeda(l.valor)}.` }); return false; }
        return !!(await confirmarCom(l, { acao: "titulos", titulos: escolhidos.map((x) => ({ tipo: t.pr, codigo: x.codigo, valor: x.valor })) }));
    });
    const desenhar = () => {
        const soma = escolhidos.reduce((s, x) => s + (Number(x.valor) || 0), 0);
        $m.find("#dividir_lista").html(escolhidos.length ? tabela([["Título"], ["Valor", true], [""]], escolhidos.map((x, i) => `<tr><td>${escapar(x.rotulo)}</td><td class="text-right">${moeda(x.valor)}</td><td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-tirar="${i}"><i class="fas fa-times"></i></button></td></tr>`), "") : '<p class="text-muted mb-0">Nenhum título ainda.</p>');
        $m.find("#dividir_soma").html(`Soma: <strong>${moeda(soma)}</strong> de ${moeda(l.valor)} ${Math.abs(soma - l.valor) < 0.005 ? '<i class="fas fa-check-circle text-success"></i>' : `<span class="text-danger">(falta ${moeda(l.valor - soma)})</span>`}`);
    };
    $m.on("click", "#dividir_adicionar", () => buscarTitulo(l, (r) => {
        if (!escolhidos.some((x) => x.codigo === r.codigo)) escolhidos.push({ codigo: r.codigo, valor: r.valor, rotulo: `${r.documento || r.codigo} · ${r.pessoa || ""}` });
        desenhar();
    }));
    $m.on("click", "[data-tirar]", function () { escolhidos.splice(Number($(this).data("tirar")), 1); desenhar(); });
    desenhar();
}

// ---------- outras ações da linha ----------

async function ignorar(linhas) {
    const r = await Swal.fire({
        icon: "question", title: `Ignorar ${linhas.length === 1 ? "a linha" : `${linhas.length} linhas`}?`, input: "text", inputLabel: "Motivo (fica no histórico)",
        inputPlaceholder: "Ex.: lançado em outra conta, estorno do próprio banco", showCancelButton: true, confirmButtonText: "Ignorar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (String(v || "").trim().length < 3 ? "Informe o motivo." : undefined),
    });
    if (!r.isConfirmed) return;
    const g = await gravar("/conciliacao_bancaria/ignorar", { conta: ctx.contaAtual().codigo, linhas: linhas.map((l) => l.codigo), motivo: r.value }, "Não foi possível ignorar");
    if (g) { toastr.success("Linha(s) ignorada(s).", "Conciliação"); ctx.recarregar(); }
}

async function reconsiderar(linhas) {
    const g = await gravar("/conciliacao_bancaria/ignorar", { conta: ctx.contaAtual().codigo, linhas: linhas.map((l) => l.codigo), desfazer: true }, "Não foi possível");
    if (g) { toastr.success("Linha(s) de volta à conciliação.", "Conciliação"); ctx.recarregar(); }
}

async function desfazer(linhas) {
    const lancou = linhas.some((l) => l.acao && l.acao !== "L" && l.acao !== "J");
    const r = await Swal.fire({
        icon: "warning", title: `Desfazer ${linhas.length === 1 ? "a conciliação" : `${linhas.length} conciliações`}?`,
        html: `O lançamento volta a ficar não conciliado (saldo conciliado, cheque e comissão como no desktop) e a linha volta a pendente.
            ${lancou ? `<div class="custom-control custom-checkbox text-left mt-3"><input type="checkbox" class="custom-control-input" id="desfazer_estornar"><label class="custom-control-label" for="desfazer_estornar">Desfazer também o que a conciliação lançou: estorno da baixa (o título volta a ficar em aberto), conta a pagar da tarifa, lançamento direto ou transferência</label></div>` : ""}`,
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        preConfirm: () => ({ estornar: $("#desfazer_estornar").is(":checked") }),
    });
    if (!r.isConfirmed) return;
    const g = await gravar("/conciliacao_bancaria/desfazer", { conta: ctx.contaAtual().codigo, linhas: linhas.map((l) => l.codigo), estornar: r.value.estornar }, "Nada foi desfeito");
    if (g) { toastr.success(g.message, "Conciliação"); ctx.recarregar(); }
}

export function historico(tabelaNome, registroId, titulo) {
    const modelo = document.getElementById("modelo_historico");
    if (!modelo) return Swal.fire({ icon: "info", title: "Histórico", text: "O histórico de alterações aparece para quem tem a permissão de Parâmetros > Log de usuário (065.01)." });
    const $m = janela(titulo, "Quem alterou, quando e o que mudou", "modal-lg");
    $m.find(".modal-body").html(modelo.innerHTML);
    $m.find("#secao_historico").addClass("show");
    iniciarHistorico({ tabela: tabelaNome, registroId, secao: $m.find("#secao_historico") });
    $m.find("#secao_historico").trigger("show.bs.collapse");
}

/** Detalhe da linha (vínculo das conciliadas, sugestão das pendentes). */
export function abrirLinha(l) {
    const $m = janela(`Linha do extrato · ${dataBr(l.data)}`, `${escapar(l.descricao)} · ${l.tipo === "D" ? "−" : "+"}${moeda(l.valor)}`, "modal-lg");
    const v = l.vinculo || {};
    const partes = [`<dl class="row mb-0">
        <dt class="col-sm-4">Situação</dt><dd class="col-sm-8">${escapar({ conciliada: "Conciliada", ignorada: "Ignorada", sugerida: "Sugerida", revisar: "Revisar", sem_par: "Sem par" }[l.situacao] || "")}${l.conciliada_em ? ` em ${dataBr(l.conciliada_em)}` : ""}</dd>
        <dt class="col-sm-4">Documento / CPF-CNPJ</dt><dd class="col-sm-8">${escapar([l.documento, l.cnpj_cpf].filter(Boolean).join(" · ") || "—")}</dd>
        <dt class="col-sm-4">Origem</dt><dd class="col-sm-8">${l.origem === "F" ? "Open Finance" : "Arquivo OFX"}${l.fitid ? ` · identificador ${escapar(l.fitid)}` : ""}</dd>
        ${l.ignorada_motivo ? `<dt class="col-sm-4">Motivo de ignorar</dt><dd class="col-sm-8">${escapar(l.ignorada_motivo)}</dd>` : ""}
        ${l.sugestao ? `<dt class="col-sm-4">Sugestão</dt><dd class="col-sm-8">${escapar(l.sugestao.motivo || "")}</dd>` : ""}
    </dl>`];
    if (l.situacao === "conciliada") {
        partes.push(`<h6 class="mt-3">Lançamento(s) na conta</h6>${tabela([["Código"], ["Data"], ["Histórico"], ["Valor", true], ["Conciliado"]], (v.lancamentos || []).map((mv) => `<tr><td>${mv.id}</td><td>${dataBr(mv.data)}</td><td>${escapar(mv.historico || "")}</td><td class="text-right">${mv.valor !== undefined ? moeda(mv.valor) : ""}</td><td>${mv.conciliado === "S" ? `Sim, ${dataBr(mv.data_conciliacao)}` : "Não"}</td></tr>`), "Nenhum lançamento (pode ter sido excluído no desktop).")}`);
        if ((v.titulos || []).length) partes.push(`<h6 class="mt-3">Títulos baixados</h6>${tabela([["Tipo"], ["Código"], ["Documento"]], v.titulos.map((t) => `<tr><td>${t.tipo === "R" ? "A receber" : "A pagar"}</td><td>${t.codigo}</td><td>${escapar(t.documento || "")}</td></tr>`), "")}`);
    }
    $m.find(".modal-body").html(partes.join(""));
}

// ---------- aba Lançamentos ----------

async function conciliarLancamentos(ids) {
    const data = $("#data_conciliacao").val() || hoje();
    const g = await gravar("/conciliacao_bancaria/lancamentos/conciliar", { lancamentos: ids, data }, "Nada foi conciliado");
    if (g) { toastr.success(g.message, "Conciliação"); ctx.recarregar(); }
}

async function desconciliarLancamentos(ids) {
    const r = await Swal.fire({ icon: "warning", title: `Desconciliar ${ids.length === 1 ? "o lançamento" : `${ids.length} lançamentos`}?`, html: "O saldo conciliado da conta é refeito e a linha do extrato ligada volta a pendente.", showCancelButton: true, confirmButtonText: "Desconciliar", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
    if (!r.isConfirmed) return;
    const g = await gravar("/conciliacao_bancaria/lancamentos/desconciliar", { lancamentos: ids }, "Nada foi desconciliado");
    if (g) { toastr.success(g.message, "Conciliação"); ctx.recarregar(); }
}

async function detalhes(id) {
    const $m = janela(`Detalhes da baixa · lançamento ${id}`, "Títulos baixados com este lançamento");
    try {
        const d = await consultar(`/conciliacao_bancaria/lancamentos/${id}/detalhes`);
        $m.find(".modal-body").html(`<p class="mb-2">${escapar(d.lancamento.historico || "")} · ${d.lancamento.tipo === "C" ? "entrada" : "saída"} de <strong>${moeda(d.lancamento.valor)}</strong> em ${dataBr(d.lancamento.data)}${d.lancamento.conciliado === "S" ? ` · conciliado em ${dataBr(d.lancamento.data_conciliacao)}` : ""}</p>
            ${tabela([["Título"], ["Cliente/fornecedor"], ["Vencimento"], ["Valor", true], ["Desconto", true], ["Juros/multa", true], ["Pago", true], ["Pagamento"]], d.titulos.map((t) => `<tr><td>${t.tipo === "R" ? "Receber" : "Pagar"} ${escapar(t.documento || t.codigo)}</td><td>${escapar(t.pessoa || "")}</td><td>${dataBr(t.vencimento)}</td><td class="text-right">${moeda(t.valor)}</td><td class="text-right">${moeda(t.desconto)}</td><td class="text-right">${moeda(Number(t.juros) + Number(t.multa))}</td><td class="text-right">${moeda(t.valor_pago)}</td><td>${dataBr(t.data_pagamento)}</td></tr>`), "Lançamento direto: não há título ligado.")}
            ${d.ocultos ? `<p class="small text-muted mt-2">${d.ocultos} título(s) de empresa não liberada para você.</p>` : ""}`);
    } catch (r) { falhou($m, r); }
}

async function origem(id) {
    const $m = janela(`Origem do lançamento ${id}`, "", "modal-lg");
    try {
        const d = await consultar(`/conciliacao_bancaria/lancamentos/${id}/origem`);
        $m.find(".modal-body").html(`<ul class="mb-0">${d.origens.map((o) => `<li>${escapar(o)}</li>`).join("")}</ul>`);
    } catch (r) { falhou($m, r); }
}

async function alterarDocumento(l) {
    const r = await Swal.fire({ title: "Alterar documento do título", input: "text", inputValue: l.documento || "", inputLabel: `Lançamento ${l.codigo}`, showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed) return;
    const g = await api_requisicao("PUT", `/conciliacao_bancaria/lancamentos/${l.codigo}/documento`, { documento: r.value });
    if (!g.ok) return avisarErroApi(g, "Não foi possível alterar o documento");
    toastr.success("Documento alterado.", "Conciliação");
    ctx.recarregar();
}

function alterarPlano(l) {
    const $m = modalFormulario(`Alterar lançamento ${l.codigo}`, `${l.tipo === "C" ? "Entrada" : "Saída"} de ${moeda(l.valor)} em ${dataBr(l.data_mvto)}`, `
        <div class="row"><div class="col-md-6">${campoBusca("plano_lanc_plano", "Plano financeiro", true)}</div><div class="col-md-6">${campoBusca("plano_lanc_centro", "Centro de custo")}</div></div>
        <div class="form-group mb-0"><label for="plano_lanc_historico" class="obrigatorio">Histórico</label><input type="text" id="plano_lanc_historico" class="form-control" maxlength="250"></div>`,
    "Salvar", async ($f) => {
        if (pendentes($f, [["plano_lanc_plano", "Plano financeiro"], ["plano_lanc_historico", "Histórico"]])) return false;
        const g = await api_requisicao("PUT", `/conciliacao_bancaria/lancamentos/${l.codigo}/plano`, { plano: $f.find("#plano_lanc_plano").val(), centro: $f.find("#plano_lanc_centro").val(), historico: $f.find("#plano_lanc_historico").val() });
        if (!g.ok) { avisarErroApi(g, "Não foi possível alterar"); return false; }
        toastr.success("Lançamento alterado.", "Conciliação");
        ctx.recarregar();
        return true;
    });
    $m.find("#plano_lanc_plano").val(l.plano || ""); $m.find("#plano_lanc_plano_texto").val(l.plano ? `${l.plano} - ${l.plano_nome || ""}` : "");
    $m.find("#plano_lanc_centro").val(l.centro || ""); $m.find("#plano_lanc_centro_texto").val(Number(l.centro) ? `${l.centro} - ${l.centro_nome || ""}` : "");
    $m.find("#plano_lanc_historico").val(l.historico || "");
}

async function excluirLancamento(l) {
    const r = await Swal.fire({ icon: "warning", title: `Excluir o lançamento ${l.codigo}?`, html: `${escapar(l.historico)} · ${moeda(l.valor)}<br><small class="text-muted">Só lançamentos diretos não conciliados podem ser excluídos; o saldo da conta é refeito.</small>`, showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
    if (!r.isConfirmed) return;
    const g = await api_requisicao("DELETE", `/conciliacao_bancaria/lancamentos/${l.codigo}`);
    if (!g.ok) return avisarErroApi(g, "Não foi possível excluir");
    toastr.success("Lançamento excluído.", "Conciliação");
    ctx.recarregar();
}

function abrirTitulo(l) {
    const receber = l.origem === "R";
    abrirTelaFiltrada({
        chave: receber ? "recebimentos" : "pagamentos", rota: receber ? "financial/receipts" : "financial/payments",
        condicao: { op: "E", itens: [{ campo: "codigo", operador: "igual", valor: Number(l.titulo) }] },
        filtros: { situacao: "todos" },
    });
}

// ---------- ligação dos cliques ----------

const selecionadas = () => ctx.estado.tabelas.extrato.column(0).checkboxes.selected().toArray().map(Number).map((i) => ctx.estado.linhas.get(i)).filter(Boolean);
const selecionadosLanc = () => ctx.estado.tabelas.lancamentos.column(0).checkboxes.selected().toArray().map(Number);

/**
 * Executa uma ação da linha do extrato ou do lançamento (menu "Mais ações", botões da grid e da prévia). `el` é o botão
 * clicado (para ações que levam dados no próprio botão, como "Usar" de um par da prévia).
 */
export function executarAcao(acao, codigo, el = null) {
    const perm = PERMISSAO_BOTAO[acao];
    const aviso = perm ? avisoPermissao(perm) : "";
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    // Da página da grade ou, se não estiver nela, o que a prévia carregou
    const extra = ctx.estado.previaRegistros || { linhas: new Map(), lancamentos: new Map() };
    const l = ctx.estado.linhas.get(codigo) || extra.linhas.get(codigo);
    const mv = ctx.estado.lancamentos.get(codigo) || extra.lancamentos.get(codigo);
    switch (acao) {
        case "confirmar": return l && (l.sugestao ? confirmarLinhas([l]) : buscarPar(l));
        case "buscar": return l && buscarPar(l);
        case "buscar_lancamento": return l && buscarLancamento(l);
        case "novo": return l && abrirNovo(l);
        case "dividir": return l && abrirDividir(l);
        case "transferencia": return l && abrirTransferencia(l);
        case "criar_regra": return l && abrirRegras({ nova: { descricao: String(l.descricao || "").replace(/[\d./-]{5,}/g, "").trim().slice(0, 50), tipoLinha: l.tipo, conta: ctx.contaAtual().codigo }, aoMudar: () => ctx.recalcular() });
        case "ignorar": return l && ignorar([l]);
        case "reconsiderar": return l && reconsiderar([l]);
        case "rejeitar": return l && gravar("/conciliacao_bancaria/sugestao", { conta: ctx.contaAtual().codigo, linha: l.codigo, tipo: null, rejeitar: true }, "Não foi possível").then((g) => g && ctx.recarregar());
        case "automatico": return l && gravar("/conciliacao_bancaria/sugestao", { conta: ctx.contaAtual().codigo, linha: l.codigo, tipo: null }, "Não foi possível").then((g) => g && ctx.recarregar());
        case "vinculo": return l && abrirLinha(l);
        case "desfazer": return l && desfazer([l]);
        case "historico": return historico("cad_extratobanco_linhas", codigo, `Histórico da linha ${codigo} do extrato`);
        case "conciliar_lanc": return conciliarLancamentos([codigo]);
        case "desconciliar_lanc": return desconciliarLancamentos([codigo]);
        case "detalhes": return detalhes(codigo);
        case "origem": return origem(codigo);
        case "documento": return mv && alterarDocumento(mv);
        case "plano": return mv && alterarPlano(mv);
        case "excluir_lanc": return mv && excluirLancamento(mv);
        case "historico_lanc": return historico("mv_conta", codigo, `Histórico do lançamento ${codigo}`);
        case "abrir_titulo": return mv && abrirTitulo(mv);
        case "abrir_linha": return l && abrirLinha(l);
        case "usar_par": {
            const d = $(el).data();
            return l && usarEscolha(l, { tipo: d.tipo, id: Number(d.id), devido: d.devido === undefined ? undefined : Number(d.devido), rotulo: String(d.rotulo || "") });
        }
        default: return undefined;
    }
}

export function ligarAcoes(opcoes) {
    ctx = opcoes;
    $(document).on("click", "[data-conc], [data-conc-acao]", function (e) {
        e.preventDefault();
        return executarAcao($(this).data("conc") || $(this).data("conc-acao"), Number($(this).data("codigo")), this);
    });

    $("#btnIgnorarSelecionadas").on("click", () => {
        const sel = selecionadas();
        const pend = sel.filter((l) => l.situacao !== "conciliada" && l.situacao !== "ignorada");
        if (pend.length) return ignorar(pend);
        const ign = sel.filter((l) => l.situacao === "ignorada");
        if (ign.length) return reconsiderar(ign);
        return undefined;
    });
    $("#btnNovoSelecionadas").on("click", () => abrirNovoLote(selecionadas().filter((l) => l.situacao !== "conciliada" && l.situacao !== "ignorada")));
    $("#btnDesfazerSelecionadas").on("click", () => { const c = selecionadas().filter((l) => l.situacao === "conciliada"); if (c.length) desfazer(c); });
    $("#btnConciliarLanc").on("click", () => {
        const ids = selecionadosLanc().filter((i) => (ctx.estado.lancamentos.get(i) || {}).conciliado !== "S");
        if (ids.length) conciliarLancamentos(ids);
    });
    $("#btnDesconciliarLanc").on("click", () => {
        const ids = selecionadosLanc().filter((i) => (ctx.estado.lancamentos.get(i) || {}).conciliado === "S");
        if (ids.length) desconciliarLancamentos(ids);
    });
    // Cartões do celular: marcar = selecionar a linha na grade; paginação pela grade
    $(document).on("change", "#cards_extrato .cc-marcar", function () {
        const t = ctx.estado.tabelas.extrato;
        const codigo = Number($(this).data("codigo"));
        const marcado = $(this).is(":checked");
        t.rows({ page: "current" }).every(function () {
            if (Number(this.data()[0]) === codigo) t.cell(this.index(), 0).checkboxes.select(marcado);
        });
        $(document).trigger("conc:selecao");
    });
    $(document).on("click", "#cards_extrato .cc-pagina", function () { ctx.estado.tabelas.extrato.page($(this).data("pagina")).draw("page"); window.scrollTo({ top: 0, behavior: "smooth" }); });
}
