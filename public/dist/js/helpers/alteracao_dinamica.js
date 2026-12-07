import { api_get } from "./api/get.js";
import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { abrirBusca, escapar } from "./modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto,
    configBuscaAtividade, textoAtividade } from "./buscas/financeiro.js";
import { buscarColaborador, textoColaborador } from "./buscas/colaborador.js";

/*
 * Alteração dinâmica dos títulos (desktop: TForm_AlteraTipoRecPag), comum às listagens de Recebimentos e de Pagamentos:
 *   tipo "R" — Contas a receber > Alteração dinâmica (Recebimentos > Efetuar alteração dinâmica, 153.01);
 *   tipo "P" — Pagamentos > Alteração dinâmica (Pagamentos > Alterar tipos de pagamento, 152.01).
 * 1) escolher o alcance (os marcados na grade ou todos os filtrados, até 500) e os campos (tipo, plano financeiro, centro
 *    de custo, vendedor — só no receber —, projeto/atividade e vencimento em dias, meses ou data fixa);
 * 2) prévia "de → para" (POST /contas_<receber|pagar>/alteracao_dinamica/previa) com os ignorados e o motivo, os selos e
 *    os avisos;
 * 3) confirmar e gravar (POST /contas_<receber|pagar>/alteracao_dinamica, tudo ou nada; 409 se algo mudou desde a prévia).
 * Painel na própria listagem (section#painel_alteracao), em tela cheia no celular (CSS .ad-* em telas_nova.css); as
 * buscas são as compartilhadas.
 *
 *   ligarAlteracao({ tipo: "R" | "P", marcados: () => [códigos], filtros: () => {parâmetros da listagem},
 *                    totalFiltrado: () => n, aoGravar })
 *   devolve { abrir(), atualizarAlcance(), aberto() }
 */

const LIMITE = 500;
const TIPOS = {
    R: {
        rota: "/contas_receber/alteracao_dinamica",
        campoTipo: "tipo_recebimento", rotuloTipo: "Tipo de recebimento",
        vendedor: true,
        descricao: "Troque de uma vez o tipo, o plano, o centro de custo, o vendedor, o projeto ou o vencimento de vários títulos em aberto.",
        ajudaAlcance: "Só títulos em aberto são alterados (até 500 por vez). Recebidos, agrupados em outro título e de repasse de projeto aparecem na prévia como ignorados.",
        ajudaTipo: "Não muda em título enviado ao banco nem em título descontado.",
        ajudaPlano: "Só planos operacionais e ativos. Título com rateio: ajuste pelo Ratear.",
        ajudaVencimento: "Negativo adianta. Não muda título sem vencimento, enviado ao banco ou se ficar antes do lançamento.",
        contraparte: (i) => i.cliente,
        selos: {
            nota_fiscal: ["Nota fiscal", "info"], enviado_banco: ["Enviado ao banco", "warning"], descontado: ["Descontado", "warning"],
            rateio: ["Rateio", "secondary"], cartorio: ["Em cartório", "danger"], caucao: ["Em caução", "secondary"], protesto: ["Protesto", "danger"],
            perdido: ["Perdido", "dark"], contrato: ["Contrato", "primary"],
        },
        situacaoMudou: "outro usuário baixou ou alterou",
    },
    P: {
        rota: "/contas_pagar/alteracao_dinamica",
        campoTipo: "tipo_pagamento", rotuloTipo: "Tipo de pagamento",
        vendedor: false,
        descricao: "Troque de uma vez o tipo de pagamento, o plano, o centro de custo, o projeto ou o vencimento de vários títulos em aberto.",
        ajudaAlcance: "Só títulos em aberto são alterados (até 500 por vez). Pagos (inclusive em parte) e agrupados em outro título aparecem na prévia como ignorados.",
        ajudaTipo: "Não muda em título em remessa de pagamento (enviado ou agendado no banco). Título de faturamento: só com a permissão 143.05.",
        ajudaPlano: "Só planos operacionais e ativos. Título com rateio: ajuste pelo Ratear. Na alçada, reabre a aprovação.",
        ajudaVencimento: "Negativo adianta. Não muda título sem vencimento, em remessa de pagamento ou se ficar antes do lançamento.",
        contraparte: (i) => i.fornecedor,
        selos: {
            nota_fiscal: ["Faturamento", "info"], remessa: ["Em remessa", "warning"], alcada: ["Na alçada", "warning"],
            aprovado: ["Aprovado", "success"], rateio: ["Rateio", "secondary"],
        },
        situacaoMudou: "outro usuário pagou ou alterou",
    },
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

let cfg = null;
let T = TIPOS.R;
let previa = null;      // última prévia (resposta da API)
let corpoPrevia = null; // corpo enviado na prévia (a gravação manda o mesmo)
let tipos = [];

const rotulosCurtos = () => ({ [T.campoTipo]: "Tipo", plano_financeiro: "Plano", centro_custo: "Centro de custo", vendedor: "Vendedor", projeto: "Projeto", vencimento: "Vencimento" });
const rotulosLongos = () => ({ [T.campoTipo]: T.rotuloTipo, plano_financeiro: "Plano financeiro", centro_custo: "Centro de custo", vendedor: "Vendedor", projeto: "Projeto / atividade", vencimento: "Vencimento" });

function html() {
    return `
    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
        <div>
            <h2 class="card-title float-none mb-0"><i class="fas fa-random mr-2" aria-hidden="true"></i>Alteração dinâmica</h2>
            <div class="grid-subtitulo">${T.descricao}</div>
        </div>
        <button type="button" class="btn btn-light border" id="ad_fechar"><i class="fas fa-times mr-1"></i> Fechar</button>
    </div>
    <div class="card-body">
        <div id="ad_passo_campos">
            <fieldset class="ad-alcance mb-3">
                <legend class="h6 font-weight-bold">Quais títulos</legend>
                <div class="custom-control custom-radio custom-control-inline">
                    <input type="radio" id="ad_alcance_marcados" name="ad_alcance" value="marcados" class="custom-control-input">
                    <label class="custom-control-label" for="ad_alcance_marcados">Os marcados na grade <span id="ad_qtd_marcados" class="badge badge-light border"></span></label>
                </div>
                <div class="custom-control custom-radio custom-control-inline">
                    <input type="radio" id="ad_alcance_filtrados" name="ad_alcance" value="filtrados" class="custom-control-input">
                    <label class="custom-control-label" for="ad_alcance_filtrados">Todos os filtrados <span id="ad_qtd_filtrados" class="badge badge-light border"></span></label>
                </div>
                <div class="ajuda">${T.ajudaAlcance}</div>
            </fieldset>

            <h3 class="h6 font-weight-bold">O que alterar</h3>
            <div class="ad-campos">
                ${campo("tipo", T.rotuloTipo, `<select id="ad_tipo" class="form-control" disabled aria-label="Novo ${T.rotuloTipo.toLowerCase()}"><option value="">Selecione</option></select>`, T.ajudaTipo)}
                ${campo("plano_financeiro", "Plano financeiro", busca("plano_financeiro", "Escolher o plano"), T.ajudaPlano)}
                ${campo("centro_custo", "Centro de custo", `${busca("centro_custo", "Escolher o centro de custo")}
                    <div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="ad_centro_custo_limpar" disabled><label class="custom-control-label" for="ad_centro_custo_limpar">Deixar sem centro de custo</label></div>`,
                    "Não vale nas empresas com centro de custo obrigatório.")}
                ${T.vendedor ? campo("vendedor", "Vendedor", busca("vendedor", "Escolher o vendedor"), "Em título de nota fiscal, só com a permissão 153.02; a comissão ainda não paga passa para o vendedor novo.") : ""}
                ${campo("projeto", "Projeto / atividade", `${busca("projeto", "Escolher o projeto")}
                    <div class="mt-2">${busca("atividade", "Atividade (opcional)")}</div>
                    <div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="ad_projeto_limpar" disabled><label class="custom-control-label" for="ad_projeto_limpar">Deixar sem projeto</label></div>`,
                    "Título com rateio: ajuste pelo Ratear.")}
                ${campo("vencimento", "Vencimento", `
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <select id="ad_vencimento_modo" class="form-control" disabled aria-label="Como mudar o vencimento" style="flex:1 1 12rem">
                            <option value="dias">Adiar/adiantar em dias</option>
                            <option value="meses">Adiar/adiantar em meses</option>
                            <option value="data">Data fixa</option>
                        </select>
                        <input type="number" id="ad_vencimento_qtd" class="form-control" disabled step="1" placeholder="Ex.: 10 ou -5" aria-label="Quantidade (negativo adianta)" style="flex:1 1 8rem">
                        <input type="date" id="ad_vencimento_data" class="form-control d-none" disabled aria-label="Nova data de vencimento" style="flex:1 1 10rem">
                    </div>`, T.ajudaVencimento)}
            </div>
            <div class="campo-alerta text-danger mt-2 d-none" id="ad_erro_campos" role="alert"></div>
            <div class="d-flex flex-wrap justify-content-end mt-3" style="gap:.5rem">
                <button type="button" class="btn btn-primary" id="ad_ver_previa"><i class="fas fa-eye mr-1"></i> Ver prévia</button>
            </div>
        </div>

        <div id="ad_passo_previa" class="d-none">
            <div class="ad-resumo" id="ad_resumo"></div>
            <div id="ad_avisos"></div>
            <div class="btn-group btn-group-sm mb-2 ad-filtro-previa" role="group" aria-label="Mostrar na prévia">
                <button type="button" class="btn btn-outline-secondary active" data-somente="">Todos</button>
                <button type="button" class="btn btn-outline-secondary" data-somente="alterar">Serão alterados</button>
                <button type="button" class="btn btn-outline-secondary" data-somente="ignorados">Ignorados</button>
            </div>
            <div class="ad-previa" id="ad_lista"></div>
            <div class="text-center mt-2"><button type="button" class="btn btn-outline-secondary btn-sm d-none" id="ad_mais">Mostrar mais</button></div>
            <div class="barra-acoes-painel d-flex flex-wrap justify-content-end mt-3" style="gap:.5rem">
                <button type="button" class="btn btn-light border" id="ad_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar aos campos</button>
                <button type="button" class="btn btn-primary" id="ad_gravar"><i class="fas fa-check mr-1"></i> Gravar alteração</button>
            </div>
        </div>
    </div>`;
}

function campo(id, rotulo, corpo, ajuda) {
    return `
        <div class="ad-campo" data-campo="${id}">
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input ad-usar" id="ad_usar_${id}" data-campo="${id}">
                <label class="custom-control-label" for="ad_usar_${id}">${rotulo}</label>
            </div>
            ${corpo}
            <div class="ajuda">${ajuda}</div>
        </div>`;
}

function busca(id, rotulo) {
    return `
        <input type="hidden" id="ad_${id}_id">
        <div class="input-group">
            <div class="form-control text-truncate ad-busca-texto" id="ad_${id}_texto" aria-live="polite"></div>
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary ad-buscar" data-busca="${id}" disabled title="${rotulo}" aria-label="${rotulo}"><i class="fas fa-search"></i></button></div>
        </div>`;
}

const $p = () => $("#painel_alteracao");

function definirBusca(id, valor, texto) {
    $(`#ad_${id}_id`).val(valor ?? "");
    $(`#ad_${id}_texto`).text(texto || "");
}

const BUSCAS = {
    plano_financeiro: () => abrirBusca({ ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro novo" }), aoSelecionar: (r) => definirBusca("plano_financeiro", r.codigo, textoPlanoFinanceiro(r)) }),
    centro_custo: () => abrirBusca({ ...configBuscaCentroCusto({ titulo: "Centro de custo novo" }), aoSelecionar: (r) => { definirBusca("centro_custo", r.codigo, textoCentroCusto(r)); $("#ad_centro_custo_limpar").prop("checked", false); } }),
    vendedor: () => buscarColaborador({ titulo: "Vendedor novo", aoSelecionar: (r) => definirBusca("vendedor", r.codigo, textoColaborador(r)) }),
    projeto: () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto novo" }),
        aoSelecionar: (r) => { definirBusca("projeto", r.id_projeto, textoProjeto(r)); definirBusca("atividade", "", ""); $("#ad_projeto_limpar").prop("checked", false); },
    }),
    atividade: () => {
        const projeto = $("#ad_projeto_id").val();
        if (!projeto) return toastr["info"]("Escolha o projeto antes da atividade.");
        abrirBusca({
            ...configBuscaAtividade(projeto),
            aoSelecionar: (r) => definirBusca("atividade", r.id_atividade, textoAtividade(r)),
            aoLimpar: () => definirBusca("atividade", "", ""), temValor: () => !!$("#ad_atividade_id").val(),
        });
    },
};

function habilitar(campoId, ligado) {
    const $c = $p().find(`.ad-campo[data-campo="${campoId}"]`);
    $c.toggleClass("ad-marcado", ligado);
    $c.find("select, input:not(.ad-usar), button").prop("disabled", !ligado);
    if (campoId === "vencimento") mudarModo();
}

function mudarModo() {
    const data = $("#ad_vencimento_modo").val() === "data";
    $("#ad_vencimento_data").toggleClass("d-none", !data);
    $("#ad_vencimento_qtd").toggleClass("d-none", data);
}

// Tipos de recebimento e de pagamento são a mesma tabela (tip_rece)
async function carregarTipos() {
    if (tipos.length) return;
    const r = await api_get("/tipo_recebimento/", { ativo: "S", limit: 300, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    tipos = r && Array.isArray(r.data) ? r.data : [];
    $("#ad_tipo").html('<option value="">Selecione</option>' + tipos.map((t) => `<option value="${escapar(t.codigo)}">${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join(""));
}

const usado = (c) => $(`#ad_usar_${c}`).is(":checked");

/** Lê os campos marcados; devolve { alteracoes, pendentes: [rótulos], foco }. */
function lerCampos() {
    const a = {};
    const pendentes = [];
    let foco = null;
    const pendente = (rotulo, seletor) => { pendentes.push(rotulo); if (!foco) foco = seletor; };
    if (usado("tipo")) {
        if ($("#ad_tipo").val()) a[T.campoTipo] = Number($("#ad_tipo").val());
        else pendente(T.rotuloTipo, "#ad_tipo");
    }
    if (usado("plano_financeiro")) {
        if ($("#ad_plano_financeiro_id").val()) a.plano_financeiro = Number($("#ad_plano_financeiro_id").val());
        else pendente("Plano financeiro", '[data-busca="plano_financeiro"]');
    }
    if (usado("centro_custo")) {
        if ($("#ad_centro_custo_limpar").is(":checked")) a.centro_custo = 0;
        else if ($("#ad_centro_custo_id").val()) a.centro_custo = Number($("#ad_centro_custo_id").val());
        else pendente("Centro de custo (escolha um ou marque \"Deixar sem centro de custo\")", '[data-busca="centro_custo"]');
    }
    if (T.vendedor && usado("vendedor")) {
        if ($("#ad_vendedor_id").val()) a.vendedor = $("#ad_vendedor_id").val();
        else pendente("Vendedor", '[data-busca="vendedor"]');
    }
    if (usado("projeto")) {
        if ($("#ad_projeto_limpar").is(":checked")) a.projeto = { id_projeto: 0 };
        else if ($("#ad_projeto_id").val()) a.projeto = { id_projeto: Number($("#ad_projeto_id").val()), id_atividade: Number($("#ad_atividade_id").val()) || 0 };
        else pendente("Projeto (escolha um ou marque \"Deixar sem projeto\")", '[data-busca="projeto"]');
    }
    if (usado("vencimento")) {
        const modo = $("#ad_vencimento_modo").val();
        if (modo === "data") {
            if ($("#ad_vencimento_data").val()) a.vencimento = { modo, valor: $("#ad_vencimento_data").val() };
            else pendente("Vencimento (data)", "#ad_vencimento_data");
        } else {
            const q = Number($("#ad_vencimento_qtd").val());
            if (Number.isInteger(q) && q !== 0) a.vencimento = { modo, valor: q };
            else pendente(`Vencimento (quantos ${modo}; negativo adianta)`, "#ad_vencimento_qtd");
        }
    }
    if (!Object.keys(a).length && !pendentes.length) pendente("Marque ao menos um campo para alterar", ".ad-usar:first");
    return { alteracoes: a, pendentes, foco };
}

function selecao() {
    if ($("input[name=ad_alcance]:checked").val() === "marcados") return { codigos: cfg.marcados() };
    return { filtros: cfg.filtros() };
}

function atualizarAlcance() {
    const marcados = cfg.marcados().length;
    const total = cfg.totalFiltrado();
    $("#ad_qtd_marcados").text(marcados.toLocaleString("pt-BR"));
    $("#ad_qtd_filtrados").text(total === null || total === undefined ? "" : total.toLocaleString("pt-BR"));
    $("#ad_alcance_marcados").prop("disabled", !marcados);
    if (!marcados) $("#ad_alcance_filtrados").prop("checked", true);
    else if (!$("input[name=ad_alcance]:checked").length) $("#ad_alcance_marcados").prop("checked", true);
}

/* ---------------------------------------------------------------- prévia */

function cartao(i) {
    const selos = i.selos.map((s) => T.selos[s] ? `<span class="badge badge-${T.selos[s][1]} mr-1">${T.selos[s][0]}</span>` : "").join("");
    const muda = i.mudancas.map((m) => `<li><span class="ad-rotulo">${escapar(m.rotulo)}:</span> <span class="ad-de">${escapar(m.de)}</span> <i class="fas fa-long-arrow-alt-right mx-1" aria-hidden="true"></i><span class="sr-only">para</span> <span class="ad-para">${escapar(m.para)}</span></li>`).join("");
    const fica = i.ignorados.map((x) => `<li class="ad-ignorado"><span class="ad-rotulo">${escapar(x.rotulo)}:</span> ${escapar(x.motivo)}</li>`).join("");
    const avisos = i.avisos.map((a) => `<li class="ad-aviso"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>${escapar(a)}</li>`).join("");
    const estado = i.mudancas.length ? '<span class="badge badge-success">Será alterado</span>' : '<span class="badge badge-light border">Ignorado</span>';
    return `
        <article class="ad-cartao ${i.mudancas.length ? "" : "ad-cartao-ignorado"}">
            <div class="d-flex justify-content-between align-items-start" style="gap:.5rem">
                <div>
                    <div class="grid-titulo">${escapar(T.contraparte(i))}</div>
                    <div class="grid-subtitulo">Título <span class="grid-numero">${escapar(i.codigo)}</span> · doc. ${escapar(i.documento)}${i.parcela ? `/${i.parcela}` : ""}${i.nota_fiscal ? ` · NF ${escapar(i.nota_fiscal)}` : ""}</div>
                    <div class="grid-subtitulo">${escapar(i.empresa)} · venc. ${dataBr(i.vencimento) || "—"} · <span class="grid-numero">${moeda(i.valor)}</span></div>
                </div>
                <div class="text-right">${estado}</div>
            </div>
            ${selos ? `<div class="mt-1">${selos}</div>` : ""}
            ${i.motivo ? `<p class="ad-motivo mb-0 mt-2"><i class="fas fa-ban mr-1" aria-hidden="true"></i>${escapar(i.motivo)}</p>` : ""}
            ${muda || fica || avisos ? `<ul class="ad-mudancas mb-0 mt-2">${muda}${fica}${avisos}</ul>` : ""}
        </article>`;
}

let somente = "";
let mostrados = 0;
const POR_VEZ = 50;

async function carregarPrevia(mais = false) {
    const corpo = { ...corpoPrevia, offset: mais ? mostrados : 0, limit: POR_VEZ, somente };
    const r = await api_requisicao("POST", `${T.rota}/previa`, corpo);
    if (!r.ok) { avisarErroApi(r, "Não foi possível montar a prévia"); return false; }
    const d = r.dados;
    if (!mais) { previa = d; mostrados = 0; $("#ad_lista").empty(); desenharResumo(d); }
    $("#ad_lista").append(d.itens.map(cartao).join("") || '<p class="text-muted my-3">Nenhum título nesta lista.</p>');
    mostrados += d.itens.length;
    $("#ad_mais").toggleClass("d-none", mostrados >= d.total_itens);
    return true;
}

function desenharResumo(d) {
    const numero = (rotulo, valor) => `<div class="ad-numero"><span class="grid-subtitulo">${rotulo}</span><strong>${valor}</strong></div>`;
    const curtos = rotulosCurtos();
    const longos = rotulosLongos();
    const campos = Object.entries(d.por_campo || {}).map(([c, q]) => `${escapar(curtos[c] || c)}: <strong>${q}</strong>`).join(" · ");
    $("#ad_resumo").html(numero("Na seleção", d.total.toLocaleString("pt-BR")) + numero("Serão alterados", d.alterar.toLocaleString("pt-BR"))
        + numero("Ignorados", d.ignorados.toLocaleString("pt-BR")) + numero("Valor dos alterados", moeda(d.valor_total))
        + `<div class="ad-numero ad-numero-largo"><span class="grid-subtitulo">Por campo</span><div>${campos || "—"}</div></div>`);
    const avisos = [];
    const novos = Object.entries(d.novos || {}).map(([c, v]) => `<li>${escapar(longos[c] || c)}: <strong>${escapar(v)}</strong></li>`).join("");
    avisos.push(`<div class="alert alert-light border mb-2"><b>Valores novos</b><ul class="mb-0 pl-3">${novos}</ul></div>`);
    (d.avisos || []).forEach((a) => avisos.push(`<div class="alert alert-warning mb-2">${escapar(a)}</div>`));
    // Permissões que deixariam alterar os ignorados: o texto da API já traz o caminho de liberação
    (d.permissoes_faltando || []).forEach((p) => avisos.push(`<div class="alert alert-warning mb-2 ad-permissao">${p.mensagem}</div>`));
    $("#ad_avisos").html(avisos.join(""));
    $("#ad_gravar").prop("disabled", !d.alterar).html(`<i class="fas fa-check mr-1"></i> Gravar alteração${d.alterar ? ` (${d.alterar} ${d.alterar === 1 ? "título" : "títulos"})` : ""}`);
}

async function verPrevia() {
    const { alteracoes, pendentes, foco } = lerCampos();
    if (pendentes.length) {
        $("#ad_erro_campos").removeClass("d-none").html(`Preencha:<br>- ${pendentes.map(escapar).join("<br>- ")}`);
        $p().find(foco).first().trigger("focus");
        return;
    }
    $("#ad_erro_campos").addClass("d-none").empty();
    corpoPrevia = { selecao: selecao(), alteracoes };
    somente = "";
    $(".ad-filtro-previa .btn").removeClass("active").filter('[data-somente=""]').addClass("active");
    if (!(await carregarPrevia())) return;
    $("#ad_passo_campos").addClass("d-none");
    $("#ad_passo_previa").removeClass("d-none");
    $p()[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

async function gravar() {
    if (!previa || !previa.alterar) return;
    const confirmacao = await Swal.fire({
        icon: "question",
        title: `Alterar ${previa.alterar === 1 ? "1 título" : `${previa.alterar} títulos`}?`,
        html: `Os campos escolhidos serão gravados como mostra a prévia${previa.ignorados ? `; ${previa.ignorados} título(s) ignorado(s) ficam como estão` : ""}.<br><small class="text-muted">Cada título fica com o histórico de alterações. Se algum título mudar antes de gravar (${T.situacaoMudou}), nada é gravado e a prévia é refeita.</small>`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("POST", T.rota, { ...corpoPrevia, esperado: previa.esperado });
    if (!r.ok) {
        if (r.status === 409) {
            await Swal.fire({ icon: "warning", title: "Os títulos mudaram desde a prévia", html: r.mensagem });
            await carregarPrevia();
            return;
        }
        avisarErroApi(r, "Não foi possível gravar a alteração");
        return;
    }
    toastr["success"](r.dados.message || "Alteração gravada.", "Sucesso");
    fechar();
    if (cfg.aoGravar) cfg.aoGravar();
}

/* ---------------------------------------------------------------- painel */

function voltarCampos() {
    $("#ad_passo_previa").addClass("d-none");
    $("#ad_passo_campos").removeClass("d-none");
}

function fechar() {
    $p().addClass("d-none");
    $("body").removeClass("ad-painel-aberto");
    previa = null;
    voltarCampos();
}

async function abrir() {
    atualizarAlcance();
    voltarCampos();
    $p().removeClass("d-none");
    $("body").addClass("ad-painel-aberto");
    $p()[0].scrollIntoView({ behavior: "smooth", block: "start" });
    await carregarTipos();
}

export function ligarAlteracao(config) {
    cfg = config;
    T = TIPOS[config.tipo] || TIPOS.R;
    $p().html(html());
    $p().on("change", ".ad-usar", function () { habilitar($(this).data("campo"), $(this).is(":checked")); });
    $p().on("click", ".ad-buscar", function () { BUSCAS[$(this).data("busca")](); });
    $p().on("change", "#ad_vencimento_modo", mudarModo);
    $p().on("change", "#ad_centro_custo_limpar", function () { if ($(this).is(":checked")) definirBusca("centro_custo", "", ""); });
    $p().on("change", "#ad_projeto_limpar", function () { if ($(this).is(":checked")) { definirBusca("projeto", "", ""); definirBusca("atividade", "", ""); } });
    $p().on("click", "#ad_fechar", fechar);
    $p().on("click", "#ad_ver_previa", verPrevia);
    $p().on("click", "#ad_voltar", voltarCampos);
    $p().on("click", "#ad_gravar", gravar);
    $p().on("click", "#ad_mais", () => carregarPrevia(true));
    $p().on("click", ".ad-filtro-previa .btn", function () {
        somente = String($(this).data("somente") || "");
        $(".ad-filtro-previa .btn").removeClass("active");
        $(this).addClass("active");
        carregarPrevia();
    });
    $(document).on("keydown", (e) => { if (e.key === "Escape" && !$p().hasClass("d-none") && !$(".modal.show").length) fechar(); });
    return { abrir, atualizarAlcance, aberto: () => !$p().hasClass("d-none") };
}
