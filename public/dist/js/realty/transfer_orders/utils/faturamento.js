import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";

/*
 * Faturamento, estornos e ajustes da ordem de faturamento de repasse (menu "Mais ações"), como o menu de contexto e os
 * botões da consulta do desktop (u_consultaOrdensContratoAdm.pas), gravados pela API (POST/PUT /ordem_repasse/:id/...):
 *   - Prévia (456.06) e Faturar definitivo (456.07): pedem os dados da nota de serviço da taxa (empresa, transação,
 *     série, conta financeira e número, como TFRM_FiltroDadosNotaFiscal); 409 com `confirmar` = outra ordem já faturada
 *     hoje: pergunta e reenvia com confirmar; o resultado mostra o resumo e os avisos;
 *   - Gerar NFS-e (456.07, só faturada); Estornar a ordem (456.08, só faturada, confirmação digitando o número);
 *   - Estornos individuais (456.04, só faturada): por proprietário em cada tipo de item, como os menus das abas;
 *   - Recalcular pré-nota, Recalcular total, Corrigir ligação e Alterar IBS/CBS das pré-notas (456.03).
 * Os erros da API (403 com o caminho da permissão, 409, 422) aparecem com avisarErroApi.
 */

const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : (d && Array.isArray(d.itens) ? d.itens : [])));
const caminho = (r, resto = "") => `/ordem_repasse/${encodeURIComponent(r.codigo)}${resto}`;
const nomeOrdem = (r) => `ordem ${escapar(r.codigo)}${r.descricao ? ` (${escapar(r.descricao)})` : ""}`;
const linhaResumo = (rotulo, valor) => `<div class="d-flex justify-content-between border-bottom py-1" style="gap:1rem"><span>${rotulo}</span><b class="text-right">${valor}</b></div>`;
const listaAvisos = (avisos) => (avisos.length
    ? `<div class="alert alert-warning text-left small mt-3 mb-0"><b>Avisos</b><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${escapar(typeof a === "string" ? a : (a && (a.mensagem || a.message)) || "")}</li>`).join("")}</ul></div>`
    : "");

/**
 * Tipos dos estornos individuais (menus das abas Garantidos, Recebidos, Repasse Fatur.Loja e Repasse Extra do desktop,
 * popEstornoIndividualGarantidosClick). A chave vai na URL: GET/POST /ordem_repasse/:id/estornos/:tipo.
 * PROVISÓRIO: confirmar as chaves com a API.
 */
export const TIPOS_ESTORNO = {
    garantidos: { rotulo: "Aluguel garantido", opcao: "considerar_aluguel_garantido" },
    recebidos: { rotulo: "Títulos recebidos", opcao: "considerar_titulos" },
    faturloja: { rotulo: "Faturamento de loja", opcao: "repassar_faturloja" },
    repasse_extras: { rotulo: "Repasse de extras", opcao: "repassar_extras" },
};

/** Erro de gravação: 422 com a lista `erros` vira uma lista; o resto segue o padrão das telas. */
function avisarErro(resultado, titulo) {
    const erros = resultado.dados && Array.isArray(resultado.dados.erros) ? resultado.dados.erros : [];
    if (resultado.status === 422 && erros.length > 1) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(typeof e === "string" ? e : e.mensagem || e.message || "")}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(resultado, titulo);
}

/* ---------- Dados da nota de serviço (prévia, definitivo e NFS-e) ---------- */

/**
 * GET /ordem_repasse/:id/faturar/opcoes no formato usado pelo modal. Os nomes dos campos ainda serão fechados com a API:
 * aceita listas de { id|codigo|valor, nome|descricao|rotulo } (ou valores simples) e os valores iniciais na raiz ou em
 * `valores`/`padrao`/`iniciais`. Transação pode trazer `filial` (filtra pela empresa) e `series` (filtra as séries).
 */
export function normalizarOpcoesNota(d) {
    d = d || {};
    const vazio = (x) => x === undefined || x === null || x === "";
    const pega = (o, ...chaves) => { for (const c of chaves) if (o && !vazio(o[c])) return o[c]; return ""; };
    const opcao = (x) => {
        if (!x || typeof x !== "object") return { id: String(x), nome: String(x), filial: "", series: [], seriesItens: [] };
        const id = String(pega(x, "id", "codigo", "valor", "filial"));
        const nome = String(pega(x, "nome", "descricao", "rotulo", "razao_social") || id);
        const seriesItens = (Array.isArray(x.series) ? x.series : []).filter((s) => s && typeof s === "object").map(opcao);
        const series = (Array.isArray(x.series) ? x.series : []).map((s) => String(s && typeof s === "object" ? pega(s, "id", "codigo") : s));
        return {
            id, nome, filial: String(pega(x, "filial", "empresa")), series, seriesItens,
            // Transação: conta financeira dela; série: próximo número e se o número é digitado (NUM_AUTO 2/3)
            plano: String(pega(x, "plano_financeiro")), proximo: String(pega(x, "proximo_numero")), numeroEditavel: x.numero_editavel === true,
        };
    };
    const listaDe = (...chaves) => { for (const c of chaves) if (Array.isArray(d[c])) return d[c].map(opcao); return []; };
    const v = { ...d, ...(d.valores || d.padrao || d.iniciais || {}) };
    return {
        filiais: listaDe("filiais", "empresas", "filiais_nf"),
        transacoes: listaDe("transacoes", "transacoes_nf"),
        series: listaDe("series", "series_nf"),
        planos: listaDe("planos", "planos_financeiros"),
        valores: {
            filial_nf: String(pega(v, "filial_nf", "empresa_nf", "nf_filial")),
            transacao: String(pega(v, "transacao", "transacao_nf", "nf_transacao")),
            serie: String(pega(v, "serie", "serie_nf", "nf_serie")),
            plano_financeiro: String(pega(v, "plano_financeiro", "plano_financeiro_nf", "nf_plano_financeiro")),
            plano_nome: String(pega(v, "plano_nome", "plano_financeiro_nome", "nome_plano")),
            numero_nf: String(pega(v, "numero_nf", "nf_numero")),
        },
        // A ordem só de extras do proprietário não gera nota (o desktop nem abre o diálogo)
        exigeNota: d.exige_nota !== false && d.precisa_nota !== false,
    };
}

// A API já manda alguns nomes como "código - nome": não repete o código
const rotuloOpcao = (o) => (o.id === o.nome || o.nome.startsWith(`${o.id} - `) ? o.nome : `${o.id} - ${o.nome}`);
const opcoesSelect = (itens, valor, vazio = "Selecione") => `<option value="">${vazio}</option>${itens.map((o) => `<option value="${escapar(o.id)}" ${String(valor) === o.id ? "selected" : ""}>${escapar(rotuloOpcao(o))}</option>`).join("")}`;

/** Campo de lista: select quando a API manda as opções, número quando não manda. */
function campoLista(id, rotulo, itens, valor, { obrigatorio = true, ajuda = "" } = {}) {
    const controle = itens.length
        ? `<select id="${id}" class="form-control">${opcoesSelect(itens, valor)}</select>`
        : `<input type="number" min="0" step="1" id="${id}" class="form-control" value="${escapar(valor)}">`;
    return `<div class="form-group col-12 col-md-6"><label for="${id}" ${obrigatorio ? 'class="obrigatorio"' : ""}>${rotulo}</label>${controle}${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}</div>`;
}

/** Modal de busca por cima da janela aberta (o Bootstrap 4 não empilha modais sozinho). */
function buscarPorCima(config) {
    abrirBusca(config);
    const $b = $("#modal-busca-padrao").css("z-index", 1070);
    setTimeout(() => $(".modal-backdrop").last().css("z-index", 1065), 0);
    $b.one("hidden.bs.modal", () => {
        $b.css("z-index", "");
        if ($(".modal.show").length) $("body").addClass("modal-open");
    });
}

/**
 * Pede os dados da nota de serviço da taxa de administração. Devolve { filial_nf, transacao, serie, plano_financeiro,
 * numero_nf } ou null quando o usuário desiste. `semPlano` esconde a conta financeira (geração da NFS-e).
 */
function pedirDadosNota(r, { titulo, subtitulo, botao, classeBotao = "btn-primary", explicacao = "", semPlano = false }) {
    return new Promise((resolver) => {
        let resposta = null;
        const $m = janela(titulo, subtitulo, "modal-lg");
        $m.on("hidden.bs.modal", () => resolver(resposta));
        consultar(caminho(r, "/faturar/opcoes")).then((dados) => {
            const o = normalizarOpcoesNota(dados);
            if (!o.exigeNota) {
                $m.find(".modal-body").html(`${explicacao}<p class="text-muted mb-0">Esta ordem não gera nota de serviço da taxa de administração.</p>`);
            } else {
                $m.find(".modal-body").html(`
                    ${explicacao}
                    <h6 class="mb-2">Nota de serviço da taxa de administração</h6>
                    <div class="form-row">
                        ${campoLista("nf_filial", "Empresa da nota", o.filiais, o.valores.filial_nf)}
                        ${campoLista("nf_transacao", "Transação", [], o.valores.transacao, { ajuda: "Transação de venda (saída) ativa da empresa da nota." })}
                        ${campoLista("nf_serie", "Série", [], o.valores.serie)}
                        ${semPlano ? "" : `<div class="form-group col-12 col-md-6">
                            <label for="nf_plano_texto" class="obrigatorio">Conta financeira</label>
                            <input type="hidden" id="nf_plano" value="${escapar(o.valores.plano_financeiro)}">
                            <div class="input-group">
                                <input type="text" id="nf_plano_texto" class="form-control" readonly placeholder="Selecione" value="${escapar(Number(o.valores.plano_financeiro) > 0 ? textoPlanoFinanceiro({ codigo: o.valores.plano_financeiro, nome: o.valores.plano_nome || (o.planos.find((p) => p.id === o.valores.plano_financeiro) || {}).nome || "" }).replace(/^(\d+) - \1 - /, "$1 - ") : "")}">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="nf_plano_buscar" title="Buscar a conta financeira"><i class="fas fa-search"></i></button></div>
                            </div>
                            <div class="ajuda">Vem da transação escolhida; a busca mostra todo o plano financeiro.</div>
                        </div>`}
                        <div class="form-group col-12 col-md-6">
                            <label for="nf_numero">Número da nota</label>
                            <input type="number" min="0" step="1" id="nf_numero" class="form-control" value="">
                            <div class="ajuda" id="nf_numero_ajuda">Deixe vazio para usar a numeração da série.</div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="nf_alerta"></div>`);
                // Transações da empresa escolhida e séries da transação escolhida (cada transação traz as séries dela)
                let planoEscolhido = false;
                const transacaoAtual = () => o.transacoes.find((x) => x.id === String($("#nf_transacao").val() || ""));
                const desenharTransacoes = () => {
                    const filial = String($("#nf_filial").val() || "");
                    const itens = o.transacoes.filter((t) => !t.filial || !filial || t.filial === filial);
                    const atual = String($("#nf_transacao").val() || o.valores.transacao);
                    if (o.transacoes.length) $("#nf_transacao").replaceWith(`<select id="nf_transacao" class="form-control">${opcoesSelect(itens, atual)}</select>`);
                };
                const seriesDisponiveis = () => {
                    const t = transacaoAtual();
                    if (t && t.seriesItens.length) return t.seriesItens;
                    return t && t.series.length && o.series.length ? o.series.filter((s) => t.series.includes(s.id)) : o.series;
                };
                // Número: só é digitado nas séries de número digitado; nas demais mostra o próximo número da série
                const desenharNumero = () => {
                    const s = seriesDisponiveis().find((x) => x.id === String($("#nf_serie").val() || ""));
                    const editavel = !s || s.numeroEditavel;
                    const proximo = s && Number(s.proximo) > 0 ? s.proximo : "";
                    $("#nf_numero").prop("readonly", !editavel).val(editavel ? (Number(o.valores.numero_nf) > 0 && s && s.id === o.valores.serie ? o.valores.numero_nf : "") : proximo);
                    $("#nf_numero_ajuda").text(editavel ? "Série de número digitado: informe o número da nota." : `Numeração automática da série${proximo ? ` (próximo número: ${proximo})` : ""}.`);
                };
                const desenharSeries = () => {
                    const itens = seriesDisponiveis();
                    const atual = String($("#nf_serie").val() || o.valores.serie);
                    if (itens.length) $("#nf_serie").replaceWith(`<select id="nf_serie" class="form-control">${opcoesSelect(itens, itens.some((s) => s.id === atual) ? atual : (itens[0] || {}).id)}</select>`);
                    desenharNumero();
                };
                const usarPlanoDaTransacao = () => {
                    const t = transacaoAtual();
                    if (planoEscolhido || !t || !(Number(t.plano) > 0) || !$("#nf_plano").length) return;
                    const p = o.planos.find((x) => x.id === t.plano);
                    $("#nf_plano").val(t.plano);
                    $("#nf_plano_texto").val(p ? rotuloOpcao(p) : t.plano);
                };
                desenharTransacoes();
                desenharSeries();
                $m.on("change", "#nf_filial", () => { desenharTransacoes(); desenharSeries(); usarPlanoDaTransacao(); });
                $m.on("change", "#nf_transacao", () => { desenharSeries(); usarPlanoDaTransacao(); });
                $m.on("change", "#nf_serie", desenharNumero);
                $m.on("click", "#nf_plano_buscar, #nf_plano_texto", () => buscarPorCima({
                    ...configBuscaPlanoFinanceiro({ titulo: "Conta financeira da nota" }),
                    aoSelecionar: (p) => { planoEscolhido = true; $("#nf_plano").val(p.codigo); $("#nf_plano_texto").val(textoPlanoFinanceiro(p)).removeClass("is-invalid"); },
                }));
                $m.on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
            }
            $m.find(".modal-footer").prepend(`<button type="button" class="btn ${classeBotao}" id="nf_confirmar">${botao}</button>`);
            $m.on("click", "#nf_confirmar", () => {
                if (!o.exigeNota) { resposta = {}; $m.modal("hide"); return; }
                const valor = (sel) => String($(sel).val() || "").trim();
                const pendentes = [["#nf_filial", "Empresa da nota"], ["#nf_transacao", "Transação"], ["#nf_serie", "Série"], ...(semPlano ? [] : [["#nf_plano", "Conta financeira"]])]
                    .filter(([sel]) => !(Number(valor(sel)) > 0));
                $m.find(".is-invalid").removeClass("is-invalid");
                if (pendentes.length) {
                    pendentes.forEach(([sel]) => $(sel === "#nf_plano" && $("#nf_plano_texto").length ? "#nf_plano_texto" : sel).addClass("is-invalid"));
                    $("#nf_alerta").removeClass("d-none").text(`Preencha: ${pendentes.map(([, n]) => n).join(", ")}.`);
                    $(pendentes[0][0] === "#nf_plano" && $("#nf_plano_texto").length ? "#nf_plano_texto" : pendentes[0][0]).trigger("focus");
                    return;
                }
                resposta = {
                    filial_nf: Number(valor("#nf_filial")), transacao: Number(valor("#nf_transacao")), serie: Number(valor("#nf_serie")),
                    ...(semPlano ? {} : { plano_financeiro: Number(valor("#nf_plano")) }),
                    numero_nf: $("#nf_numero").prop("readonly") ? 0 : Number(valor("#nf_numero")) || 0,
                };
                $m.modal("hide");
            });
        }).catch((erro) => falhou($m, erro));
    });
}

/* ---------- Prévia, definitivo e NFS-e ---------- */

/** Resumo devolvido pelo faturamento (movimento, pré-notas, títulos, nota e avisos). */
function mostrarResultado(d, titulo) {
    const m = d.movimento || {};
    const t = d.titulos || {};
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    const html = `<div class="text-left">
        ${d.message ? `<p>${escapar(d.message)}</p>` : ""}
        ${m.qtd !== undefined ? linhaResumo("Lançamentos do repasse", Number(m.qtd).toLocaleString("pt-BR")) : ""}
        ${m.total !== undefined ? linhaResumo("Total da ordem", moeda(m.total)) : ""}
        ${m.taxa !== undefined ? linhaResumo("Taxa de administração", moeda(m.taxa)) : ""}
        ${Number(m.ir) ? linhaResumo("IR do proprietário", moeda(m.ir)) : ""}
        ${d.prenotas ? linhaResumo("Pré-notas", Number(d.prenotas.qtd || 0).toLocaleString("pt-BR")) : ""}
        ${Number(t.pagar) ? linhaResumo("Títulos a pagar", Number(t.pagar).toLocaleString("pt-BR")) : ""}
        ${Number(t.receber) ? linhaResumo("Títulos a receber (saldo negativo)", Number(t.receber).toLocaleString("pt-BR")) : ""}
        ${Number(t.pagar) || Number(t.receber) ? linhaResumo("Valor líquido dos títulos", moeda(t.valor)) : ""}
        ${listaAvisos(avisos)}
    </div>`;
    return Swal.fire({ icon: avisos.length ? "warning" : "success", title: titulo, html, confirmButtonText: "Fechar" });
}

async function enviarFaturamento(r, corpo, depois) {
    const titulo = corpo.definitivo ? "Não foi possível faturar a ordem" : "Não foi possível calcular a prévia";
    const resultado = await api_requisicao("POST", caminho(r, "/faturar"), corpo);
    if (!resultado.ok) {
        const d = resultado.dados || {};
        if (resultado.status === 409 && d.confirmar) {
            const hoje = Array.isArray(d.ordens_faturadas_hoje) ? d.ordens_faturadas_hoje : [];
            const nomes = hoje.map((o) => (o && typeof o === "object" ? `${o.codigo || o.id}${o.descricao ? ` (${o.descricao})` : ""}` : String(o)));
            const pergunta = await Swal.fire({
                icon: "warning",
                title: "Outra ordem já foi faturada hoje",
                // A mensagem da API (a do desktop) já termina com a pergunta: com a lista das ordens, usa um texto próprio
                html: `${nomes.length
                    ? `<p class="text-left mb-2">Hoje já ${nomes.length === 1 ? "foi faturada a ordem" : "foram faturadas as ordens"} <b>${nomes.map(escapar).join(", ")}</b>.</p>`
                    : `<p class="text-left">${escapar(d.message || "Hoje já foi faturada outra ordem de repasse.")}</p>`}
                    <p class="text-left mb-0">Tem certeza de que deseja continuar? A decisão fica registrada no log.</p>`,
                showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar",
            });
            if (pergunta.isConfirmed) return enviarFaturamento(r, { ...corpo, confirmar: true }, depois);
            return null;
        }
        await avisarErro(resultado, titulo);
        return null;
    }
    const d = resultado.dados || {};
    await mostrarResultado(d, corpo.definitivo ? `Ordem ${r.codigo} faturada` : `Prévia da ordem ${r.codigo}`);
    if (depois) depois(d.situacao || (corpo.definitivo ? "F" : "P"));
    return d;
}

export async function faturar(r, definitivo, depois) {
    const explicacao = definitivo
        ? `<div class="alert alert-warning small"><i class="fas fa-exclamation-triangle mr-1"></i>O faturamento definitivo gera o movimento, as pré-notas e os <b>títulos a pagar</b> dos proprietários (e a receber do saldo negativo). Depois dele a ordem não pode ser alterada nem excluída; para desfazer, é preciso estornar.</div>`
        : `<p class="small text-muted">A prévia calcula o repasse, a taxa de administração, o IR e as pré-notas, sem gerar títulos. Pode ser refeita quantas vezes for preciso${r.situacao === "P" ? " (a prévia atual é substituída)" : ""}.</p>`;
    const dados = await pedirDadosNota(r, {
        titulo: definitivo ? "Faturar (definitivo)" : "Prévia do repasse",
        subtitulo: `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""}`,
        botao: definitivo ? '<i class="fas fa-check-double mr-1"></i>Faturar' : '<i class="fas fa-calculator mr-1"></i>Calcular prévia',
        classeBotao: definitivo ? "btn-danger" : "btn-primary",
        explicacao,
    });
    if (!dados) return;
    if (definitivo) {
        const ok = await Swal.fire({
            icon: "warning",
            title: `Faturar definitivamente a ${nomeOrdem(r)}?`,
            html: '<p class="text-left mb-0">Os títulos a pagar dos proprietários serão gerados no financeiro.</p>',
            showCancelButton: true, confirmButtonText: "Faturar", confirmButtonColor: "#dc3545", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
    }
    await enviarFaturamento(r, { definitivo, confirmar: false, ...dados }, depois);
}

export async function gerarNfse(r, depois) {
    const dados = await pedirDadosNota(r, {
        titulo: "Gerar NFS-e da ordem",
        subtitulo: `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""}`,
        botao: '<i class="fas fa-file-invoice mr-1"></i>Gerar NFS-e',
        explicacao: '<p class="small text-muted">Gera as notas de serviço da taxa de administração a partir das pré-notas da ordem que ainda não têm nota. A transmissão é feita depois, no gerenciador de faturamentos.</p>',
        semPlano: true,
    });
    if (!dados) return;
    const resultado = await api_requisicao("POST", caminho(r, "/nfse"), dados);
    if (!resultado.ok) return avisarErro(resultado, "Não foi possível gerar a NFS-e");
    const d = resultado.dados || {};
    const notas = Array.isArray(d.notas) ? d.notas : [];
    await Swal.fire({
        icon: Array.isArray(d.avisos) && d.avisos.length ? "warning" : "success",
        title: "NFS-e da ordem",
        html: `<div class="text-left">${escapar(d.message || "Notas geradas.")}${notas.length ? `<p class="mt-2 mb-0 small">${notas.length.toLocaleString("pt-BR")} nota(s) gerada(s).</p>` : ""}${listaAvisos(Array.isArray(d.avisos) ? d.avisos : [])}</div>`,
    });
    if (depois) depois(d.situacao || "F");
}

/* ---------- Estornos ---------- */

export async function estornarOrdem(r, depois) {
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Estornar a ${nomeOrdem(r)}?`,
        html: `<div class="text-left">
            <p>O estorno desfaz o faturamento: apaga o movimento do repasse, os títulos a pagar ainda em aberto, as pré-notas e as NFS-e ainda não transmitidas, e devolve os itens da ordem para <b>Em aberto</b>.</p>
            <p class="small text-muted">Não é feito quando algum título da ordem já foi pago ou agrupado no financeiro, ou quando alguma NFS-e já foi transmitida.</p>
            <label for="swal-input1" class="mb-0">Para confirmar, digite o número da ordem (<b>${escapar(r.codigo)}</b>):</label>
        </div>`,
        input: "text",
        inputAttributes: { autocomplete: "off", inputmode: "numeric", "aria-label": "Número da ordem" },
        showCancelButton: true, confirmButtonText: "Estornar", confirmButtonColor: "#dc3545", cancelButtonText: "Voltar",
        preConfirm: (v) => {
            if (String(v || "").trim() !== String(r.codigo)) {
                Swal.showValidationMessage("O número digitado não é o da ordem.");
                return false;
            }
            return true;
        },
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", caminho(r, "/estornar"));
    if (!resultado.ok) return avisarErro(resultado, "Não foi possível estornar a ordem");
    const d = resultado.dados || {};
    await Swal.fire({ icon: "success", title: "Ordem estornada", html: `<div class="text-left">${escapar(d.message || `Ordem ${r.codigo} estornada.`)}${listaAvisos(Array.isArray(d.avisos) ? d.avisos : [])}</div>` });
    if (depois) depois(d.situacao || "A");
}

/** Estornos individuais: por tipo, a lista do que pode ser estornado, com seleção e "Estornar (n)". */
export function estornosIndividuais(r, depois) {
    const usados = Object.keys(TIPOS_ESTORNO).filter((c) => r[TIPOS_ESTORNO[c].opcao] === "S");
    const chaves = usados.length ? usados : Object.keys(TIPOS_ESTORNO);
    const $m = janela("Estornos individuais", `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""} · estorna o repasse de um proprietário sem desfazer a ordem inteira`, "modal-xl");
    let tipo = chaves[0];
    let mudou = false;
    $m.find(".modal-body").html(`
        <div class="form-row align-items-end">
            <div class="form-group col-12 col-md-8">
                <label for="estorno_tipo">Tipo do item</label>
                <select id="estorno_tipo" class="form-control" ${chaves.length <= 4 ? "data-segmentos" : ""}>
                    ${chaves.map((c) => `<option value="${c}">${escapar(TIPOS_ESTORNO[c].rotulo)}</option>`).join("")}
                </select>
            </div>
        </div>
        <p class="small text-muted">Só entram os repasses ainda não pagos; com a NFS-e já transmitida o estorno é recusado.</p>
        <div id="estorno_lista"></div>`);
    if (window.iniciarSegmentos) window.iniciarSegmentos($m.get(0));
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-danger" id="estorno_confirmar" disabled><i class="fas fa-undo mr-1"></i>Estornar (0)</button>');
    $m.on("hidden.bs.modal", () => { if (mudou && depois) depois(); });

    const selecionados = () => $m.find(".estorno-item:checked").map((_, el) => $(el).val()).get();
    const atualizarBotao = () => {
        const n = selecionados().length;
        $("#estorno_confirmar").prop("disabled", !n).html(`<i class="fas fa-undo mr-1"></i>Estornar (${n})`);
        const total = $m.find(".estorno-item").length;
        $("#estorno_todos").prop("checked", total > 0 && n === total).prop("indeterminate", n > 0 && n < total);
    };
    async function carregar() {
        $("#estorno_lista").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>');
        let itens;
        try { itens = lista(await consultar(caminho(r, `/estornos/${encodeURIComponent(tipo)}`))); } catch (erro) {
            $("#estorno_lista").html(`<div class="alert alert-warning mb-0">${erro && erro.status === 403 ? erro.mensagem : escapar((erro && erro.mensagem) || "Não foi possível carregar agora. Tente novamente.")}</div>`);
            return atualizarBotao();
        }
        // Proprietário com título pago/agrupado ou NFS-e transmitida: aparece sem caixa de seleção, com o motivo
        const motivos = (x) => (Array.isArray(x.motivos) ? x.motivos : []).map((t) => String(typeof t === "string" ? t : (t && (t.motivo || t.mensagem)) || "")).filter(Boolean).map((t) => escapar(t.charAt(0).toUpperCase() + t.slice(1)));
        const linhas = itens.map((x) => `<tr${x.bloqueado ? ' class="text-muted"' : ""}>
            <td style="width:2.5rem">${x.bloqueado
                ? `<i class="fas fa-lock" title="${motivos(x).join(" ") || "Não pode ser estornado"}" aria-label="Não pode ser estornado"></i>`
                : `<input type="checkbox" class="estorno-item" value="${escapar(x.id)}" aria-label="Selecionar ${escapar(x.titulo || x.id)}">`}</td>
            <td><div class="grid-titulo">${escapar(x.titulo || `Item ${x.id}`)}</div>${x.subtitulo ? `<div class="grid-subtitulo">${escapar(x.subtitulo)}</div>` : ""}
                ${x.bloqueado && motivos(x).length ? `<div class="small text-danger">${motivos(x).join("<br>")}</div>` : ""}</td>
            <td class="text-right grid-numero">${x.valor !== undefined && x.valor !== null ? moeda(x.valor) : "—"}</td></tr>`);
        $("#estorno_lista").html(tabela([['<input type="checkbox" id="estorno_todos" aria-label="Marcar todos">'], ["Repasse"], ["Valor", 1]], linhas, "Nada a estornar neste tipo."));
        atualizarBotao();
    }
    $m.on("change", "#estorno_tipo", function () { tipo = $(this).val(); carregar(); });
    $m.on("change", ".estorno-item", atualizarBotao);
    $m.on("change", "#estorno_todos", function () { $m.find(".estorno-item").prop("checked", this.checked); atualizarBotao(); });
    $m.on("click", "#estorno_confirmar", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const ok = await Swal.fire({
            icon: "warning",
            title: `Estornar ${ids.length === 1 ? "o repasse selecionado" : `${ids.length} repasses`}?`,
            html: `<p class="text-left">Todo o repasse de cada proprietário selecionado na ${nomeOrdem(r)} é desfeito, em todos os tipos de item (não só em ${escapar(TIPOS_ESTORNO[tipo].rotulo.toLowerCase())}): movimento, títulos a pagar em aberto, pré-notas e NFS-e não transmitidas. Os itens dele voltam para Em aberto.</p><p class="text-left small text-muted mb-0">Se nenhum proprietário ficar com movimento, a ordem é excluída.</p>`,
            showCancelButton: true, confirmButtonText: "Estornar", confirmButtonColor: "#dc3545", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
        const ids2 = ids.map((i) => (/^\d+$/.test(i) ? Number(i) : i));
        const resultado = await api_requisicao("POST", caminho(r, `/estornos/${encodeURIComponent(tipo)}`), { ids: ids2 });
        if (!resultado.ok) return avisarErro(resultado, "Não foi possível estornar");
        const d = resultado.dados || {};
        if (d.ordem_excluida) {
            // Nenhum proprietário ficou com movimento: a API excluiu a ordem (como o desktop)
            mudou = false;
            $m.modal("hide");
            await Swal.fire({ icon: "info", title: "Ordem excluída", html: `<div class="text-left">${escapar(d.message || `A ordem ${r.codigo} ficou sem movimento e foi excluída.`)}${listaAvisos(Array.isArray(d.avisos) ? d.avisos : [])}</div>` });
            if (depois) depois("excluida");
            return;
        }
        mudou = true;
        const avisos = Array.isArray(d.avisos) ? d.avisos : [];
        if (avisos.length) await Swal.fire({ icon: "warning", title: "Estorno feito, com avisos", html: `<div class="text-left">${escapar(d.message || "")}${listaAvisos(avisos)}</div>` });
        else toastr["success"](d.message || "Estorno feito.", "Sucesso");
        carregar();
    });
    carregar();
}

/* ---------- Ajustes (456.03) ---------- */

async function acaoConfirmada(r, { titulo, html, botao, url, corpo = null, erro, depois }) {
    const ok = await Swal.fire({ icon: "question", title: titulo, html: `<div class="text-left">${html}</div>`, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar" });
    if (!ok.isConfirmed) return;
    const resultado = await api_requisicao("POST", caminho(r, url), corpo);
    if (!resultado.ok) return avisarErro(resultado, erro);
    const d = resultado.dados || {};
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    if (avisos.length) await Swal.fire({ icon: "warning", title: "Concluído com avisos", html: `<div class="text-left">${escapar(d.message || "")}${listaAvisos(avisos)}</div>` });
    else toastr["success"](d.message || "Concluído.", "Sucesso");
    if (depois) depois(d.situacao);
}

export const recalcularPrenota = (r, depois) => acaoConfirmada(r, {
    titulo: `Recalcular as pré-notas da ${nomeOrdem(r)}?`,
    html: "<p>Refaz o cálculo das pré-notas de todos os proprietários da ordem (taxa de administração, retenções e IBS/CBS) a partir do movimento.</p><p class=\"small text-muted mb-0\">Não é feito quando alguma pré-nota da ordem já tem NFS-e.</p>",
    botao: "Recalcular", url: "/recalcular_prenota", corpo: {}, erro: "Não foi possível recalcular as pré-notas", depois,
});

export const recalcularTotal = (r, depois) => acaoConfirmada(r, {
    titulo: `Recalcular o total da ${nomeOrdem(r)}?`,
    html: "<p class=\"mb-0\">Soma de novo o movimento do repasse e grava o total da ordem.</p>",
    botao: "Recalcular", url: "/recalcular_total", erro: "Não foi possível recalcular o total", depois,
});

export const corrigirLigacao = (r, depois) => acaoConfirmada(r, {
    titulo: `Corrigir a ligação da ${nomeOrdem(r)}?`,
    html: "<p class=\"mb-0\">Refaz a ligação entre o movimento do repasse, as pré-notas e os títulos a pagar dos proprietários. Use quando um título ou uma pré-nota aparece sem ligação com a ordem.</p>",
    botao: "Corrigir", url: "/corrigir_ligacao", erro: "Não foi possível corrigir a ligação", depois,
});

/*
 * IBS/CBS das pré-notas (GET/PUT /ordem_repasse/:id/ibscbs). A API manda `campos` ([{ chave, rotulo, tipo, editavel }],
 * tipos cst, texto, perc, sn e valor), as listas de CST (`opcoes.situacoes`) e de classificação (`opcoes.classificacoes`)
 * e, por pré-nota, os valores e se ela ainda pode ser alterada (sem NFS-e). Só os campos editáveis vão no PUT; os
 * calculados (base, alíquotas efetivas e valores) aparecem como resumo e são refeitos pela API.
 */
const ORIGEM_IBS = { gravado: ["badge-info", "Alterado na ordem"], regra: ["badge-light border", "Pela regra de IBS/CBS"], sem_calculo: ["badge-light border", "Sem regra"] };
// Classificação de cada CST (o par vale também para a tributação regular)
const PAR_CST = { classificacao_tributaria: "situacao_tributaria", classificacao_tributaria_regular: "situacao_tributaria_regular" };
const grupoIbs = (c) => (/_regular$/.test(c.chave) ? "regular" : (/^(diferimento|devolucao)_/.test(c.chave) ? "diferimento" : "principal"));

export async function alterarIbsCbs(r, depois) {
    const $m = janela("IBS/CBS das pré-notas", `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""} · nota de serviço da taxa de administração`, "modal-xl");
    let dados;
    try { dados = await consultar(caminho(r, "/ibscbs")); } catch (erro) { return falhou($m, erro); }
    const itens = lista(dados && (dados.itens || dados.prenotas || dados));
    if (!itens.length) {
        $m.find(".modal-body").html('<p class="text-muted mb-0">Esta ordem não tem pré-notas. Faça a prévia (ou o faturamento) antes.</p>');
        return;
    }
    const campos = Array.isArray(dados.campos) ? dados.campos : [];
    const editaveis = campos.filter((c) => c.editavel);
    const calculados = campos.filter((c) => !c.editavel);
    const situacoes = (dados.opcoes && Array.isArray(dados.opcoes.situacoes)) ? dados.opcoes.situacoes : [];
    const classificacoes = (dados.opcoes && Array.isArray(dados.opcoes.classificacoes)) ? dados.opcoes.classificacoes : [];
    const numero = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
    const indicePrimeiro = itens.findIndex((x) => x.editavel !== false);
    const qtdEditaveis = itens.filter((x) => x.editavel !== false).length;

    const opcoesCst = (c, valor) => {
        const regular = /_regular$/.test(c.chave);
        const permitidas = situacoes.filter((s) => (regular ? s.permitido_regular : s.permitido) !== false || s.cst === valor);
        return permitidas.map((s) => `<option value="${escapar(s.cst)}" ${s.cst === valor ? "selected" : ""}>${escapar(`${s.cst} - ${s.descricao || ""}`)}</option>`).join("");
    };
    const opcoesClassificacao = (cst, valor) => {
        const doCst = classificacoes.filter((x) => x.cst === cst);
        return `<option value="">Nenhuma</option>${doCst.map((x) => `<option value="${escapar(x.codigo)}" ${x.codigo === valor ? "selected" : ""}>${escapar(`${x.codigo} - ${x.descricao || ""}`)}</option>`).join("")}${valor && !doCst.some((x) => x.codigo === valor) ? `<option value="${escapar(valor)}" selected>${escapar(valor)}</option>` : ""}`;
    };
    const controle = (x, i, c, bloqueado) => {
        const valor = x[c.chave] ?? "";
        const comum = `id="ibs_${i}_${escapar(c.chave)}" data-campo="${escapar(c.chave)}" data-tipo="${escapar(c.tipo)}" ${bloqueado ? "disabled" : ""}`;
        if (c.tipo === "cst" && situacoes.length) return `<select class="form-control form-control-sm" ${comum}>${opcoesCst(c, String(valor))}</select>`;
        if (PAR_CST[c.chave] && classificacoes.length) return `<select class="form-control form-control-sm" ${comum}>${opcoesClassificacao(String(x[PAR_CST[c.chave]] ?? ""), String(valor))}</select>`;
        if (c.tipo === "sn") return `<select class="form-control form-control-sm" ${comum}><option value="N" ${valor !== "S" ? "selected" : ""}>Não</option><option value="S" ${valor === "S" ? "selected" : ""}>Sim</option></select>`;
        if (c.tipo === "perc") return `<input type="number" min="0" max="100" step="0.01" class="form-control form-control-sm text-right" ${comum} value="${escapar(valor === "" ? "" : Number(valor))}">`;
        return `<input type="text" class="form-control form-control-sm" ${comum} value="${escapar(valor)}">`;
    };
    const blocoCampos = (x, i, lista2, bloqueado) => `<div class="form-row">${lista2.map((c) => `
        <div class="form-group col-6 col-md-4 col-lg-3 mb-2">
            <label class="small mb-0" for="ibs_${i}_${escapar(c.chave)}">${escapar(c.rotulo)}</label>
            ${controle(x, i, c, bloqueado)}
        </div>`).join("")}</div>`;
    const resumoCalculado = (x) => calculados.filter((c) => x[c.chave] !== undefined && (c.chave === "base" || Number(x[c.chave])))
        .map((c) => `<span class="mr-3 text-nowrap">${escapar(c.rotulo)}: <b class="grid-numero">${c.tipo === "perc" ? `${numero(x[c.chave])}%` : moeda(x[c.chave])}</b></span>`).join("");
    const cartao = (x, i) => {
        const bloqueado = x.editavel === false;
        const [corOrigem, textoOrigem] = ORIGEM_IBS[x.origem] || ["", ""];
        const grupos = { principal: [], diferimento: [], regular: [] };
        editaveis.forEach((c) => grupos[grupoIbs(c)].push(c));
        const resumo = resumoCalculado(x);
        return `
        <div class="border rounded p-2 mb-2 ibs-prenota" data-id="${escapar(x.id ?? x.prenota)}" data-editavel="${bloqueado ? "N" : "S"}">
            <div class="d-flex flex-wrap justify-content-between align-items-start mb-1" style="gap:.5rem">
                <div><div class="grid-titulo">${escapar(x.proprietario_nome || x.nome || `Pré-nota ${x.id ?? x.prenota}`)}</div>
                <div class="grid-subtitulo">Pré-nota ${escapar(x.id ?? x.prenota)}${x.total_servico !== undefined ? ` · taxa ${moeda(x.total_servico)}` : ""}${Number(x.issqn) ? ` · ISS ${moeda(x.issqn)}` : ""}</div></div>
                <div class="text-right">
                    ${bloqueado ? '<span class="badge badge-secondary"><i class="fas fa-lock mr-1"></i>NFS-e já gerada</span>' : (textoOrigem ? `<span class="badge ${corOrigem}">${textoOrigem}</span>` : "")}
                    ${!bloqueado && i === indicePrimeiro && qtdEditaveis > 1 ? '<button type="button" class="btn btn-sm btn-light border ml-1" id="ibs_copiar" title="Copia os valores desta pré-nota para as demais ainda sem NFS-e"><i class="fas fa-copy mr-1"></i>Usar em todas</button>' : ""}
                </div>
            </div>
            ${blocoCampos(x, i, grupos.principal, bloqueado)}
            ${grupos.diferimento.length ? `<details class="mb-1"><summary class="small font-weight-bold">Diferimento e devolução</summary>${blocoCampos(x, i, grupos.diferimento, bloqueado)}</details>` : ""}
            ${grupos.regular.length ? `<details class="mb-1"><summary class="small font-weight-bold">Tributação regular</summary>${blocoCampos(x, i, grupos.regular, bloqueado)}</details>` : ""}
            ${resumo ? `<div class="small text-muted mt-1">${resumo}</div>` : ""}
        </div>`;
    };
    $m.find(".modal-body").html(`
        <p class="small text-muted">Os valores valem para a nota de serviço que será gerada de cada pré-nota. A base e os valores do IBS/CBS são recalculados ao salvar.</p>
        ${dados.aviso ? `<div class="alert alert-info small">${escapar(dados.aviso)}</div>` : ""}
        ${itens.map(cartao).join("")}`);
    if (qtdEditaveis) $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="ibs_salvar"><i class="fas fa-save mr-1"></i>Salvar</button>');
    // Trocar o CST refaz a lista de classificações daquele CST
    $m.on("change", "[data-tipo='cst']", function () {
        const $card = $(this).closest(".ibs-prenota");
        const chaveCst = $(this).data("campo");
        Object.entries(PAR_CST).filter(([, cst]) => cst === chaveCst).forEach(([chaveClass]) => {
            const $c = $card.find(`[data-campo='${chaveClass}']`);
            if ($c.is("select")) $c.html(opcoesClassificacao(String($(this).val() || ""), ""));
        });
    });
    $m.on("click", "#ibs_copiar", () => {
        const $cards = $m.find(".ibs-prenota[data-editavel='S']");
        const primeiro = {};
        $cards.first().find("[data-campo]").each((_, el) => { primeiro[$(el).data("campo")] = $(el).val(); });
        $cards.slice(1).each((_, card) => {
            // CST antes da classificação (a lista da classificação depende dele)
            $(card).find("[data-tipo='cst']").each((__, el) => { $(el).val(primeiro[$(el).data("campo")]).trigger("change"); });
            $(card).find("[data-campo]").not("[data-tipo='cst']").each((__, el) => { $(el).val(primeiro[$(el).data("campo")]); });
        });
        toastr["info"]("Valores copiados. Confira e salve.", "IBS/CBS");
    });
    $m.on("click", "#ibs_salvar", async () => {
        const fora = $m.find("[data-tipo='perc']:enabled").filter((_, el) => {
            const v = $(el).val();
            const ok = v === "" || (Number(v) >= 0 && Number(v) <= 100);
            $(el).toggleClass("is-invalid", !ok);
            return !ok;
        });
        if (fora.length) {
            fora.first().closest("details").attr("open", true);
            Swal.fire({ icon: "warning", title: "Confira os percentuais", text: "Os percentuais do IBS/CBS devem ficar entre 0 e 100." });
            fora.first().trigger("focus");
            return;
        }
        const corpo = {
            itens: $m.find(".ibs-prenota[data-editavel='S']").map((_, el) => {
                const item = { id: /^\d+$/.test(String($(el).data("id"))) ? Number($(el).data("id")) : $(el).data("id") };
                $(el).find("[data-campo]").each((__, c) => {
                    const v = $(c).val();
                    item[$(c).data("campo")] = $(c).data("tipo") === "perc" ? (v === "" ? 0 : Number(v)) : String(v ?? "").trim();
                });
                return item;
            }).get(),
        };
        const $b = $("#ibs_salvar").prop("disabled", true);
        const resultado = await api_requisicao("PUT", caminho(r, "/ibscbs"), corpo);
        $b.prop("disabled", false);
        if (!resultado.ok) return avisarErro(resultado, "Não foi possível gravar o IBS/CBS");
        toastr["success"]((resultado.dados && resultado.dados.message) || "IBS/CBS gravado nas pré-notas.", "Sucesso");
        $m.modal("hide");
        if (depois) depois();
    });
}
