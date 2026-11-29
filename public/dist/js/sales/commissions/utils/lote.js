import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto,
    configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../../helpers/buscas/financeiro.js";
import { linhaTituloPagar } from "./acoes.js";
import { textoFaturamento, nomeCliente } from "./listagem.js";
import { abrirItens } from "./itens.js";

/*
 * Ações de gravação do Gerenciador de comissões (API /comissao_gerenciador; a API confere de novo cada permissão):
 *   liberar / bloquear   POST /liberar | /bloquear { ids }  — tudo ou nada (409 se alguma tiver pagamento)   072.03 + 072.04
 *   ajustar              POST /ajustar { ids, percentual } ou { itens: [{ id, comissao, base? }] }               072.03 + 072.04
 *   pagar                GET /pagamento/preparar → POST /pagamento (um vendedor por vez; 422 com o que falta)     072.03
 *   estornar             GET /estorno → confirmação → POST /estorno { ids, confirmar }                           072.03 + 115.04
 *   itens                GET/PUT /:id/itens — comissões por item (utils/itens.js)                                072.04 (+ 072.03 para gravar)
 *
 *   executarAcao(acao, ids, { linhas, empresas, aoConcluir })
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
/** "1.234,56", "1234,56" ou "1234.56" → número (NaN se vazio/ inválido). */
const lerNumero = (texto) => {
    let t = String(texto ?? "").trim().replace(/\s|R\$|%/g, "");
    if (!t) return NaN;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return Number(t);
};
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Aviso da API: 409/422 com a lista `erros` vira uma lista (escapada); o resto segue o padrão das telas. */
function avisar(r, titulo) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros.filter((e) => typeof e === "string") : [];
    if ((r.status === 409 || r.status === 422) && erros.length > 1) {
        const cabecalho = String(r.mensagem || "").split("<br>")[0].replace(/:$/, "");
        return Swal.fire({
            icon: "warning", title: titulo,
            html: `<p class="mb-2">${escapar(cabecalho || "Revise:")}</p><ul class="text-left small mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`,
        });
    }
    if ((r.status === 409 || r.status === 422) && /<br>/.test(r.mensagem || "")) {
        // A API manda a lista separada por <br>: mostra como texto, linha a linha
        return Swal.fire({ icon: "warning", title: titulo, html: r.mensagem.split("<br>").map((l) => escapar(l)).join("<br>") });
    }
    return avisarErroApi(r, titulo);
}

function janelaForm(titulo, subtitulo, rotuloConfirmar, { tamanho = "modal-lg", aviso = "" } = {}) {
    $("#modal-comissao-acao").remove();
    $("body").append(`
        <div class="modal fade" id="modal-comissao-acao" tabindex="-1" role="dialog" aria-labelledby="titulo_comissao_acao" aria-hidden="true">
            <div class="modal-dialog ${tamanho} modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_comissao_acao">${titulo}</h5><div class="grid-subtitulo">${subtitulo || ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary btn-confirmar" disabled ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}>${rotuloConfirmar}</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-comissao-acao");
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
    return $m;
}

const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

// ---------- liberar / bloquear ----------

async function liberarOuBloquear(ids, liberar, { linhas, aoConcluir }) {
    const lista = ids.map((c) => linhas.get(String(c))).filter(Boolean);
    const jaEstao = lista.filter((r) => (r.liberado === "S") === liberar).length;
    const c = await Swal.fire({
        icon: "question",
        title: liberar ? "Liberar comissões" : "Bloquear comissões",
        html: `<p class="mb-2">${liberar ? "Liberar" : "Bloquear"} ${plural(ids.length, "comissão marcada", "comissões marcadas")}?</p>
            <p class="small text-muted mb-0">${liberar
                ? "A liberação é manual (tipo \"Manual\", com a data de hoje): a comissão passa a poder ser paga."
                : "A comissão bloqueada não pode ser paga até ser liberada de novo."} Se alguma já tiver o pagamento gerado, nada é gravado.${jaEstao ? ` ${plural(jaEstao, "delas já está", "delas já estão")} ${liberar ? "liberada(s)" : "bloqueada(s)"}.` : ""}</p>`,
        showCancelButton: true, confirmButtonText: liberar ? "Liberar" : "Bloquear", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/comissao_gerenciador/${liberar ? "liberar" : "bloquear"}`, { ids: ids.map(Number) });
    if (!r.ok) return avisar(r, liberar ? "Não foi possível liberar" : "Não foi possível bloquear");
    toastr["success"](r.dados.message || "Comissões atualizadas.");
    aoConcluir();
    return undefined;
}

// ---------- ajustar ----------

function ajustar(ids, { linhas, aoConcluir }) {
    const lista = ids.map((c) => linhas.get(String(c))).filter(Boolean);
    const $m = janelaForm("Ajustar comissões", plural(ids.length, "comissão marcada", "comissões marcadas"), '<i class="fas fa-check mr-1"></i>Gravar ajuste');
    const linhaValor = (r) => `<tr>
        <td><span class="grid-numero">${textoFaturamento(r)}</span><div class="grid-subtitulo">${escapar(r.vendedor_nome || "")} · ${escapar(nomeCliente(r))}${r.parcela_texto ? ` · parcela ${escapar(r.parcela_texto)}` : ""}</div></td>
        <td class="text-right grid-numero">${numeroBr(r.base)}</td>
        <td style="min-width:8rem"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right aj-valor" data-id="${escapar(r.codigo)}" value="${r.comissao === null ? "" : numeroBr(r.comissao)}" aria-label="Comissão de ${escapar(r.codigo)}"></td>
    </tr>`;
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label class="d-block">Como ajustar</label>
            <select id="aj_modo" class="form-control" data-segmentos>
                <option value="percentual" data-rotulo="Aplicar %">Aplicar um % sobre a base efetiva</option>
                <option value="valor" data-rotulo="Informar o valor">Informar o valor de cada comissão</option>
            </select>
        </div>
        <div id="aj_percentual">
            <div class="form-group" style="max-width:14rem">
                <label for="aj_pct" class="obrigatorio">% da comissão</label>
                <input type="text" inputmode="decimal" id="aj_pct" class="form-control" placeholder="Ex.: 3,5" autocomplete="off">
            </div>
            <p class="ajuda">O % é aplicado sobre a <b>base efetiva</b> de cada comissão (a gravada no cálculo), mesmo quando a grid mostra a base da venda/parcela. Devolução, com base negativa, continua negativa.</p>
        </div>
        <div id="aj_valores" class="d-none">
            <p class="ajuda mt-0">A base de cálculo não muda; só o valor da comissão.${lista.length < ids.length ? ` ${plural(ids.length - lista.length, "comissão marcada não está carregada", "comissões marcadas não estão carregadas")} na grid: volte à página delas ou use o %.` : ""}</p>
            ${tabela([["Comissão"], ["Base (grid)", 1], ["Comissão (R$)", 1]], lista.map(linhaValor), "Nenhuma comissão carregada.")}
        </div>
        <div class="campo-alerta text-danger small d-none" id="aj_erro" role="alert"></div>`);
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    $m.find(".btn-confirmar").prop("disabled", false);
    $m.on("shown.bs.modal", () => $m.find("#aj_pct").trigger("focus"));
    $m.on("change", "#aj_modo", () => {
        const valor = $m.find("#aj_modo").val() === "valor";
        $m.find("#aj_percentual").toggleClass("d-none", valor);
        $m.find("#aj_valores").toggleClass("d-none", !valor);
        $m.find("#aj_erro").addClass("d-none");
    });
    $m.on("click", ".btn-confirmar:not([data-sem-permissao])", async () => {
        const erro = (t, foco) => { $m.find("#aj_erro").text(t).removeClass("d-none"); if (foco) foco.trigger("focus"); };
        let corpo;
        if ($m.find("#aj_modo").val() === "valor") {
            const itens = [];
            let primeiroInvalido = null;
            $m.find(".aj-valor").each(function () {
                const v = lerNumero(this.value);
                if (!Number.isFinite(v)) { if (!primeiroInvalido) primeiroInvalido = $(this); return; }
                itens.push({ id: Number($(this).data("id")), comissao: r2(v) });
            });
            if (primeiroInvalido) return erro("Informe o valor da comissão em todas as linhas.", primeiroInvalido);
            if (!itens.length) return erro("Nenhuma comissão para ajustar.");
            corpo = { itens };
        } else {
            const pct = lerNumero($m.find("#aj_pct").val());
            if (!Number.isFinite(pct) || pct < 0 || pct > 100) return erro("Informe o % da comissão, de 0 a 100.", $m.find("#aj_pct"));
            corpo = { ids: ids.map(Number), percentual: pct };
        }
        const r = await api_requisicao("POST", "/comissao_gerenciador/ajustar", corpo);
        if (!r.ok) return avisar(r, "Não foi possível ajustar");
        $m.modal("hide");
        toastr["success"](r.dados.message || "Comissões ajustadas.");
        aoConcluir();
        return undefined;
    });
}

// ---------- gerar pagamento ----------

const nomeDe = {
    fornecedor: async (c) => { const r = await api_requisicao("GET", `/fornecedor/${c}`); return r.ok ? textoFornecedor(r.dados) : `${c}`; },
    plano: async (c) => { const r = await api_requisicao("GET", `/plano_financeiro/${c}`); return r.ok ? textoPlanoFinanceiro(r.dados) : `${c}`; },
    centro_custo: async (c) => { const r = await api_requisicao("GET", `/centro_custo/${c}`); return r.ok ? textoCentroCusto(r.dados) : `${c}`; },
    projeto: async (c) => { const r = await api_requisicao("GET", `/projeto/${c}`); return r.ok && r.dados.descricao ? textoProjeto(r.dados) : `${c}`; },
    atividade: async (c) => `${c}`,
};

let tiposPagamento = null;
async function carregarTiposPagamento() {
    if (tiposPagamento) return tiposPagamento;
    const r = await api_requisicao("GET", "/tipo_recebimento/?limit=-1");
    const vistos = new Map();
    (r.ok && Array.isArray(r.dados.data) ? r.dados.data : []).forEach((t) => { if (!vistos.has(t.codigo)) vistos.set(t.codigo, t.nome); });
    tiposPagamento = [...vistos.entries()].map(([codigo, nome]) => ({ codigo, nome })).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    return tiposPagamento;
}

/** Datas das parcelas como a API calcula: a 1ª em hoje + dias, as demais a cada intervalo (prévia só para conferir). */
function previaParcelas(total, qtd, dias, intervalo) {
    const hoje = new Date();
    const parcelas = [];
    const valor = Math.floor((total / qtd) * 100) / 100;
    for (let i = 0; i < qtd; i++) {
        const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias + i * intervalo);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        parcelas.push({ vencimento: iso, valor: i === qtd - 1 ? r2(total - valor * (qtd - 1)) : valor });
    }
    return parcelas;
}

function escolherVendedor(grupos) {
    return new Promise((resolve) => {
        const $m = janelaForm("Gerar pagamento", "O pagamento é gerado por vendedor: escolha um", "Continuar", { tamanho: "modal-md" });
        $m.find(".modal-body").html(`
            <p class="ajuda mt-0">As comissões marcadas são de ${grupos.length} vendedores/indicações. Gere o pagamento de um por vez; as demais continuam marcadas.</p>
            <div class="list-group">${grupos.map((g, i) => `
                <label class="list-group-item list-group-item-action d-flex align-items-center mb-0" style="gap:.75rem;cursor:pointer">
                    <input type="radio" name="pg_vendedor" value="${i}" ${i === 0 ? "checked" : ""}>
                    <span class="flex-grow-1"><span class="grid-titulo">${escapar(g.nome)}</span><span class="grid-subtitulo d-block">${plural(g.ids.length, "comissão", "comissões")}</span></span>
                    <span class="grid-numero font-weight-bold">${moeda(g.total)}</span>
                </label>`).join("")}</div>`);
        $m.find(".btn-confirmar").prop("disabled", false);
        let escolhido = null;
        $m.on("click", ".btn-confirmar", () => { escolhido = grupos[Number($m.find("input[name=pg_vendedor]:checked").val())]; $m.modal("hide"); });
        $m.on("hidden.bs.modal", () => resolve(escolhido));
    });
}

async function gerarPagamento(ids, { linhas, empresas, aoConcluir }) {
    const marcadas = ids.map((c) => linhas.get(String(c))).filter(Boolean);
    const pagaveis = marcadas.filter((r) => r.selecionavel);
    const fora = ids.length - pagaveis.length;
    if (!pagaveis.length) {
        return Swal.fire({ icon: "info", title: "Nenhuma comissão para pagar", text: "Marque comissões liberadas e ainda sem pagamento (as bloqueadas precisam ser liberadas antes; comissão de faturamento excluído não é paga)." });
    }
    // Agrupa por vendedor: o pagamento é de um vendedor por vez
    const porVendedor = new Map();
    pagaveis.forEach((r) => {
        const g = porVendedor.get(r.vendedor) || { vendedor: r.vendedor, nome: r.vendedor_nome || `Colaborador ${r.vendedor}`, ids: [], total: 0 };
        g.ids.push(String(r.codigo));
        g.total = r2(g.total + (Number(r.comissao) || 0));
        porVendedor.set(r.vendedor, g);
    });
    const grupos = [...porVendedor.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const grupo = grupos.length > 1 ? await escolherVendedor(grupos) : grupos[0];
    if (!grupo) return undefined;

    // Consulta antes de abrir o modal (o Bootstrap ignora o fechamento durante a animação de abertura)
    const [prep, tipos] = await Promise.all([api_requisicao("GET", `/comissao_gerenciador/pagamento/preparar?ids=${grupo.ids.join(",")}`), carregarTiposPagamento()]);
    if (!prep.ok) return avisar(prep, "Não foi possível preparar o pagamento");
    const p = prep.dados;
    const valores = { fornecedor: p.fornecedor || 0, plano: p.plano || 0, centro_custo: p.centro_custo || 0, projeto: p.projeto || 0, atividade: p.atividade || 0 };
    const textos = {};
    await Promise.all(Object.keys(valores).map(async (k) => { textos[k] = valores[k] ? await nomeDe[k](valores[k]).catch(() => `${valores[k]}`) : ""; }));
    const $m = janelaForm("Gerar pagamento das comissões", escapar(grupo.nome), '<i class="fas fa-money-check-alt mr-1"></i>Gerar pagamento', { tamanho: "modal-xl" });

    const campoBusca = (chave, rotulo, obrigatorio = false, ajuda = "") => `
        <div class="form-group col-md-6">
            <label for="pg_${chave}_texto" ${obrigatorio ? 'class="obrigatorio"' : ""}>${rotulo}</label>
            <div class="input-group">
                <input type="text" id="pg_${chave}_texto" class="form-control" readonly value="${escapar(textos[chave])}" placeholder="${obrigatorio ? "Escolha" : "Nenhum"}">
                <div class="input-group-append"><button type="button" class="btn btn-default" data-pg-buscar="${chave}" title="Escolher"><i class="fa fa-search"></i></button></div>
            </div>
            ${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
        </div>`;
    const empresasOpcoes = (empresas || []).map((e) => `<option value="${escapar(e.valor)}" ${Number(e.valor) === Number(p.filial) ? "selected" : ""}>${escapar(e.texto)}</option>`).join("");
    const tiposOpcoes = tipos.map((t) => `<option value="${escapar(t.codigo)}" ${Number(t.codigo) === Number(p.tipo_pagamento) ? "selected" : ""}>${escapar(t.nome)}</option>`).join("");
    const avisoForaSelecao = fora ? `<div class="alert alert-light border small">${plural(fora, "comissão marcada ficou", "comissões marcadas ficaram")} de fora: bloqueadas, já pagas ou de faturamento excluído${grupos.length > 1 ? ", ou de outros vendedores" : ""}.</div>` : "";
    const bloqueios = (p.bloqueios || []).length ? `<div class="alert alert-danger"><b>Não é possível gerar:</b><ul class="mb-0">${p.bloqueios.map((b) => `<li>${escapar(b)}</li>`).join("")}</ul></div>` : "";
    const pendencias = (p.pendencias || []).length ? `<div class="alert alert-warning"><ul class="mb-0">${p.pendencias.map((b) => `<li>${escapar(b)}</li>`).join("")}</ul></div>` : "";

    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Vendedor/indicação</small><strong>${escapar((p.vendedor && p.vendedor.nome) || grupo.nome)}</strong></div>
            <div class="pd-indicador"><small>Comissões</small><strong>${Number(p.quantidade || grupo.ids.length).toLocaleString("pt-BR")}</strong></div>
            <div class="pd-indicador"><small>Total a pagar</small><strong>${moeda(p.total)}</strong></div>
        </div>
        ${bloqueios}${pendencias}${avisoForaSelecao}
        <div class="form-row">
            <div class="form-group col-md-6">
                <label for="pg_filial" class="obrigatorio">Empresa</label>
                <select id="pg_filial" class="form-control"><option value="">Escolha</option>${empresasOpcoes}</select>
            </div>
            ${campoBusca("fornecedor", "Fornecedor (quem recebe)", true, "Vem do cadastro do colaborador, seção “Conta corrente e comissão”.")}
            ${campoBusca("plano", "Plano financeiro", true)}
            ${campoBusca("centro_custo", "Centro de custo")}
            ${campoBusca("projeto", "Projeto")}
            ${campoBusca("atividade", "Atividade do projeto")}
            <div class="form-group col-md-3">
                <label for="pg_competencia" class="obrigatorio">Competência</label>
                <input type="text" id="pg_competencia" class="form-control" value="${escapar(p.competencia || "")}" placeholder="MM/AAAA" maxlength="7" inputmode="numeric">
            </div>
            <div class="form-group col-md-3">
                <label for="pg_tipo">Tipo de pagamento</label>
                <select id="pg_tipo" class="form-control"><option value="">Nenhum</option>${tiposOpcoes}</select>
            </div>
            <div class="form-group col-md-6">
                <label for="pg_documento">Documento</label>
                <input type="text" id="pg_documento" class="form-control" maxlength="25" placeholder="Automático (COMIS + código do vendedor)">
                <div class="ajuda">Com mais de uma parcela, o número da parcela é acrescentado (ex.: /1, /2).</div>
            </div>
            <div class="form-group col-12">
                <label for="pg_historico">Histórico</label>
                <textarea id="pg_historico" class="form-control" rows="2" maxlength="1000" placeholder="Pagamento de comissões - ${escapar((p.vendedor && p.vendedor.nome) || grupo.nome)}"></textarea>
            </div>
        </div>
        <h6 class="font-weight-bold">Parcelas</h6>
        <div class="form-row">
            <div class="form-group col-4 col-md-2">
                <label for="pg_qtd" class="obrigatorio">Quantidade</label>
                <input type="number" id="pg_qtd" class="form-control" min="1" max="60" value="1">
            </div>
            <div class="form-group col-4 col-md-2">
                <label for="pg_dias">Dias p/ a 1ª</label>
                <input type="number" id="pg_dias" class="form-control" min="0" max="999" value="0">
            </div>
            <div class="form-group col-4 col-md-2">
                <label for="pg_intervalo">Intervalo (dias)</label>
                <input type="number" id="pg_intervalo" class="form-control" min="0" max="999" value="30">
            </div>
            <div class="form-group col-md-6">
                <label class="d-block">Dividir as parcelas pelo título a receber</label>
                <div class="d-flex flex-wrap" style="gap:.25rem 1rem">
                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input pg-dividir" id="pg_div_projeto" value="projeto"><label class="custom-control-label" for="pg_div_projeto">Projeto</label></div>
                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input pg-dividir" id="pg_div_atividade" value="atividade"><label class="custom-control-label" for="pg_div_atividade">Atividade</label></div>
                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input pg-dividir" id="pg_div_centro" value="centro_custo"><label class="custom-control-label" for="pg_div_centro">Centro de custo</label></div>
                </div>
                <div class="ajuda">Gera títulos separados para cada projeto, atividade ou centro de custo dos títulos a receber das comissões.</div>
            </div>
        </div>
        <div id="pg_previa"></div>
        <div class="campo-alerta text-danger small d-none" id="pg_erro" role="alert"></div>`);

    const previa = () => {
        const qtdParcelas = Math.max(1, Math.min(60, parseInt($m.find("#pg_qtd").val(), 10) || 1));
        const dias = Math.max(0, parseInt($m.find("#pg_dias").val(), 10) || 0);
        const intervalo = Math.max(0, parseInt($m.find("#pg_intervalo").val(), 10) || 0);
        const dividir = $m.find(".pg-dividir:checked").length > 0;
        const parcelas = previaParcelas(Number(p.total) || 0, qtdParcelas, dias, intervalo);
        $m.find("#pg_previa").html(`<p class="ajuda mb-1">Prévia das parcelas${dividir ? " (antes da divisão: cada grupo recebe as suas)" : ""}:</p>
            ${tabela([["Parcela"], ["Vencimento"], ["Valor", 1]], parcelas.map((x, i) => `<tr><td>${i + 1}/${parcelas.length}</td><td>${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td></tr>`), "")}`);
    };
    previa();
    $m.on("input change", "#pg_qtd, #pg_dias, #pg_intervalo, .pg-dividir", previa);
    $m.find(".btn-confirmar").prop("disabled", (p.bloqueios || []).length > 0);
    if (avisoPermissao("pagar")) $m.find(".btn-confirmar").attr("data-sem-permissao", avisoPermissao("pagar")).prop("disabled", false);

    const buscas = {
        fornecedor: () => ({ ...configBuscaFornecedor({ titulo: "Fornecedor do pagamento" }), texto: textoFornecedor, valor: (r) => r.codigo }),
        plano: () => ({ ...configBuscaPlanoFinanceiro(), texto: textoPlanoFinanceiro, valor: (r) => r.codigo }),
        centro_custo: () => ({ ...configBuscaCentroCusto(), texto: textoCentroCusto, valor: (r) => r.codigo }),
        projeto: () => ({ ...configBuscaProjeto(), texto: textoProjeto, valor: (r) => r.id_projeto }),
        atividade: () => ({ ...configBuscaAtividade(valores.projeto), texto: textoAtividade, valor: (r) => r.id_atividade }),
    };
    $m.on("click", "[data-pg-buscar]", function () {
        const chave = $(this).data("pg-buscar");
        if (chave === "atividade" && !valores.projeto) return Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida dentro do projeto." });
        const b = buscas[chave]();
        abrirBusca({
            ...b,
            aoSelecionar: (r) => {
                valores[chave] = Number(b.valor(r)) || 0;
                $m.find(`#pg_${chave}_texto`).val(b.texto(r));
                if (chave === "projeto") { valores.atividade = 0; $m.find("#pg_atividade_texto").val(""); }
            },
            aoLimpar: () => {
                valores[chave] = 0;
                $m.find(`#pg_${chave}_texto`).val("");
                if (chave === "projeto") { valores.atividade = 0; $m.find("#pg_atividade_texto").val(""); }
            },
            temValor: () => !!valores[chave],
        });
        return undefined;
    });

    $m.on("click", ".btn-confirmar:not([data-sem-permissao])", async () => {
        // Validação na tela: lista todos os pendentes numa mensagem só e foca o primeiro (a API confere de novo)
        const pendentes = [];
        const filial = Number($m.find("#pg_filial").val()) || 0;
        const competencia = String($m.find("#pg_competencia").val() || "").trim();
        if (!filial) pendentes.push(["Empresa", "#pg_filial"]);
        if (!valores.fornecedor) pendentes.push(["Fornecedor", "[data-pg-buscar=fornecedor]"]);
        if (!valores.plano) pendentes.push(["Plano financeiro", "[data-pg-buscar=plano]"]);
        if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(competencia)) pendentes.push(["Competência (MM/AAAA)", "#pg_competencia"]);
        const quantidade = parseInt($m.find("#pg_qtd").val(), 10);
        if (!(quantidade >= 1 && quantidade <= 60)) pendentes.push(["Quantidade de parcelas (1 a 60)", "#pg_qtd"]);
        if (pendentes.length) {
            $m.find("#pg_erro").text(`Preencha: ${pendentes.map((x) => x[0]).join(", ")}.`).removeClass("d-none");
            $m.find(pendentes[0][1]).trigger("focus");
            return undefined;
        }
        $m.find("#pg_erro").addClass("d-none");
        const corpo = {
            ids: grupo.ids.map(Number), filial, fornecedor: valores.fornecedor, plano: valores.plano, centro_custo: valores.centro_custo,
            projeto: valores.projeto, atividade: valores.atividade, competencia,
            tipo_pagamento: $m.find("#pg_tipo").val() || 0,
            documento: String($m.find("#pg_documento").val() || "").trim(),
            quantidade, dias_primeira: parseInt($m.find("#pg_dias").val(), 10) || 0, intervalo: parseInt($m.find("#pg_intervalo").val(), 10) || 0,
            dividir: $m.find(".pg-dividir:checked").map((_, el) => el.value).get(),
        };
        const historico = String($m.find("#pg_historico").val() || "").trim();
        if (historico) corpo.historico = historico;
        const $botao = $m.find(".btn-confirmar").prop("disabled", true);
        const r = await api_requisicao("POST", "/comissao_gerenciador/pagamento", corpo);
        $botao.prop("disabled", false);
        if (!r.ok) return avisar(r, "Não foi possível gerar o pagamento");
        $m.modal("hide");
        const titulos = Array.isArray(r.dados.titulos) ? r.dados.titulos : [];
        await Swal.fire({
            icon: "success", title: "Pagamento gerado",
            html: `<p>${escapar(r.dados.message || "")}</p>${titulos.length ? `<p class="small mb-0">${titulos.map((t) => `<a href="${base()}/financial/payments/view/${encodeURIComponent(t.codigo)}" target="_blank" rel="noopener">Título ${escapar(t.codigo)}</a>${t.valor !== undefined ? ` (${moeda(t.valor)})` : ""}`).join(" · ")}</p>` : ""}`,
            confirmButtonColor: "#375265",
        });
        aoConcluir(grupo.ids);
        return undefined;
    });
    return undefined;
}

// ---------- estornar pagamento ----------

async function estornar(ids, { aoConcluir }) {
    const r = await api_requisicao("GET", `/comissao_gerenciador/estorno?ids=${ids.join(",")}`);
    if (!r.ok) return avisar(r, "Não é possível estornar");
    const d = r.dados;
    const $m = janelaForm("Estornar pagamento de comissões", "O estorno desfaz o pagamento inteiro: todos os títulos e todas as comissões ligados", '<i class="fas fa-undo mr-1"></i>Estornar pagamento', { aviso: avisoPermissao("estornar") });
    const linhaComissao = (c) => `<tr><td><span class="grid-numero">${c.numero_nf === null ? `Faturamento ${escapar(c.nota)}` : `${escapar(c.serie || "")} ${escapar(c.numero_nf)}`}</span><div class="grid-subtitulo">${escapar(c.cliente_nome || "")}${Number(c.titulo_receber) > 0 ? ` · título ${escapar(c.titulo_receber)}` : ""}</div></td>
        <td>${escapar(c.vendedor_nome || "")}</td><td class="text-nowrap">${dataBr(c.data_pgto)}</td><td class="text-right">${c.comissao === null ? '<i class="fas fa-lock text-muted"></i>' : `<span class="grid-numero">${moeda(c.comissao)}</span>`}</td></tr>`;
    const bloqueados = d.titulos.filter((t) => t.bloqueio);
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">Os títulos abaixo serão <b>excluídos</b> do contas a pagar e as comissões voltam para "sem pagamento" (continuam liberadas). É tudo ou nada: se algum título não puder ser excluído, nada é estornado.</p>
        ${bloqueados.length ? `<div class="alert alert-danger">Não é possível estornar: ${plural(bloqueados.length, "título já foi baixado, está em remessa ou tem lançamento em conta", "títulos já foram baixados, estão em remessa ou têm lançamento em conta")}. Estorne a baixa ou retire da remessa antes.</div>` : ""}
        ${d.comissoes_ocultas ? `<div class="alert alert-warning">O pagamento inclui ${plural(d.comissoes_ocultas, "comissão", "comissões")} de empresa ou vendedor que você não pode ver: peça o estorno a quem tem acesso a todas.</div>` : ""}
        <h6 class="font-weight-bold">Títulos a pagar <small class="text-muted">· ${moeda(d.total_titulos)}</small></h6>
        ${tabela([["Título"], ["Fornecedor"], ["Vencimento"], ["Valor", 1], ["Situação"]], d.titulos.map(linhaTituloPagar), "Nenhum título.")}
        <h6 class="font-weight-bold mt-3">Comissões do pagamento <small class="text-muted">· ${d.comissoes.length}</small></h6>
        ${tabela([["Faturamento"], ["Vendedor"], ["Pago em"], ["Comissão", 1]], d.comissoes.map(linhaComissao), "Nenhuma comissão.")}`);
    $m.find(".btn-confirmar").removeClass("btn-primary").addClass("btn-danger").prop("disabled", !d.pode_estornar && !avisoPermissao("estornar"));
    $m.on("click", ".btn-confirmar:not([data-sem-permissao])", async () => {
        const $botao = $m.find(".btn-confirmar").prop("disabled", true);
        const e = await api_requisicao("POST", "/comissao_gerenciador/estorno", { ids: ids.map(Number), confirmar: d.titulos.map((t) => Number(t.codigo)) });
        $botao.prop("disabled", false);
        if (!e.ok) return avisar(e, "Não foi possível estornar");
        $m.modal("hide");
        toastr["success"](e.dados.message || "Pagamento estornado.");
        aoConcluir();
        return undefined;
    });
    return undefined;
}

export function executarAcao(acao, ids, contexto) {
    if (!ids.length) return toastr["info"]("Marque as comissões na primeira coluna da grid.");
    switch (acao) {
        case "liberar": return liberarOuBloquear(ids, true, contexto);
        case "bloquear": return liberarOuBloquear(ids, false, contexto);
        case "ajustar": return ajustar(ids, contexto);
        case "pagar": return gerarPagamento(ids, contexto);
        case "estornar": return estornar(ids, contexto);
        case "itens": {
            const r = contexto.linhas && contexto.linhas.get(String(ids[0]));
            return abrirItens(ids[0], { aoConcluir: contexto.aoConcluir, subtitulo: r ? `${textoFaturamento(r)} · ${escapar(r.vendedor_nome || "")}` : "" });
        }
        default: return undefined;
    }
}
