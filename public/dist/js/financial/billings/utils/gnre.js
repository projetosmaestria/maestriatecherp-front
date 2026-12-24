import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, janela, falhou } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";

/*
 * Guia GNRE do faturamento ("Gerar guia GNRE" e "Alterar dados da GNRE" do menu de contexto da consulta de notas do
 * SAX desktop), numa janela só: as guias da nota, a proposta de geração (conta a pagar + guia) e a alteração dos dados
 * da guia que o portal ainda não autorizou. API: GET/POST /faturamentos/:id/gnre e PUT /faturamentos/:id/gnre/:guia.
 */

const COR = { NAO_TRANSMITIDA: "secondary", PROCESSANDO: "info", AUTORIZADA: "success", REJEITADA: "danger" };
const url = (codigo, guia = "") => `/faturamentos/${encodeURIComponent(codigo)}/gnre${guia ? `/${guia}` : ""}`;
const campo = (id, rotulo, html, classe = "col-12 col-md-6", obrigatorio = false) => `<div class="${classe}"><div class="form-group"><label for="${id}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>${html}</div></div>`;
const opcoesDe = (lista, atual, vazio) => `<option value="">${vazio}</option>${lista.map((x) => `<option value="${x.id}"${Number(atual) === Number(x.id) ? " selected" : ""}>${escapar(x.codigo)} - ${escapar(x.descricao)}</option>`).join("")}`;
const selecao = (id, lista, atual, vazio = "Não informar") => `<select id="${id}" class="form-control">${opcoesDe(lista || [], atual, vazio)}</select>`;
const mapa = (id, itens, atual) => `<select id="${id}" class="form-control">${Object.entries(itens).map(([v, t]) => `<option value="${v}"${String(atual) === v ? " selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;
const MESES = Object.fromEntries(["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"].map((m, i) => [String(i + 1), m]));
const botaoBusca = (id, texto) => `<div class="input-group"><input type="text" id="${id}" class="form-control" value="${escapar(texto || "")}" readonly placeholder="Selecione">
    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="${id}" aria-label="Buscar"><i class="fas fa-search"></i></button></div></div>`;

/** Dados que vão para o portal: os mesmos campos ao gerar e ao alterar. */
function camposGuia(d, o) {
    return `
        ${campo("gn_receita", "Receita", selecao("gn_receita", o.receita, d.receita))}
        ${campo("gn_documento", "Documento de origem", selecao("gn_documento", o.documento, d.documento))}
        ${campo("gn_produto", "Produto", selecao("gn_produto", o.produto, d.produto))}
        ${campo("gn_detalhamento", "Detalhamento da receita", selecao("gn_detalhamento", o.detalhamento, d.detalhamento))}
        ${campo("gn_periodo", "Período da apuração", mapa("gn_periodo", o.periodos, d.periodo), "col-12 col-md-4")}
        ${campo("gn_mes", "Mês de referência", mapa("gn_mes", MESES, d.mes_referencia), "col-7 col-md-4", true)}
        ${campo("gn_ano", "Ano", `<input type="text" id="gn_ano" class="form-control" inputmode="numeric" maxlength="4" value="${escapar(d.ano_referencia || "")}">`, "col-5 col-md-4", true)}
        ${campo("gn_despacho", "Data do despacho aduaneiro", `<input type="date" id="gn_despacho" class="form-control" value="${escapar(d.data_despacho || "")}"><div class="ajuda">Exigida pelo documento de origem escolhido.</div>`, "col-12 col-md-6 gn-despacho", true)}
        <div class="col-12"><div class="custom-control custom-checkbox mb-3"><input type="checkbox" class="custom-control-input" id="gn_ie"${d.transmitir_ie === "S" ? " checked" : ""}>
            <label class="custom-control-label" for="gn_ie">Transmitir a inscrição estadual do destinatário</label></div></div>`;
}

const lerGuia = ($m) => ({
    receita: $m.find("#gn_receita").val(), documento: $m.find("#gn_documento").val(), produto: $m.find("#gn_produto").val(), detalhamento: $m.find("#gn_detalhamento").val(),
    periodo: $m.find("#gn_periodo").val(), mes_referencia: $m.find("#gn_mes").val(), ano_referencia: $m.find("#gn_ano").val().trim(),
    data_despacho: $m.find(".gn-despacho").hasClass("d-none") ? "" : $m.find("#gn_despacho").val(), transmitir_ie: $m.find("#gn_ie").is(":checked") ? "S" : "N",
});

function cartaoGuia(g, avisoAlterar) {
    const motivo = g.motivo_sem_alterar;
    const atributos = avisoAlterar ? `data-sem-permissao="${escapar(avisoAlterar)}"` : motivo ? `data-indisponivel="${escapar(motivo)}"` : `data-alterar-guia="${g.id}"`;
    return `<div class="border rounded p-3 mb-2">
        <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
            <div><div class="grid-titulo">${escapar(g.imposto_nome || "Imposto não informado")} · ${g.valor === null ? "sem conta a pagar" : moeda(g.valor)} <span class="badge badge-${COR[g.situacao]}">${escapar(g.situacao_nome)}</span></div>
                <div class="grid-subtitulo">${g.vencimento ? `Vencimento ${dataBr(g.vencimento)}` : ""}${g.mes_referencia ? ` · referência ${String(g.mes_referencia).padStart(2, "0")}/${g.ano_referencia}` : ""}${g.conta_pagar ? ` · <a href="${base()}/financial/payments/view/${g.conta_pagar}">conta a pagar ${escapar(g.documento_pagar || g.conta_pagar)}</a>${g.paga ? " (paga)" : ""}` : ""}</div>
                ${g.descricao_retorno ? `<div class="small mt-1">${escapar(g.descricao_retorno)}</div>` : ""}</div>
            <button type="button" class="btn btn-sm btn-outline-primary" ${atributos}><i class="fas fa-pen mr-1"></i>Alterar dados</button>
        </div></div>`;
}

export async function abrirGnre(codigo, titulo, aoMudar) {
    const $m = janela("Guia GNRE", titulo, "modal-lg");
    let dados = null;
    let escolhidos = {};
    let salvando = false;

    const despacho = () => {
        const doc = (dados.opcoes.documento || []).find((x) => String(x.id) === String($m.find("#gn_documento").val()));
        $m.find(".gn-despacho").toggleClass("d-none", !(doc && doc.campo_extra === "DATA_DESPACHO_ADUANEIRO"));
    };
    const rodape = (html) => {
        $m.find(".modal-footer .gn-acao").remove();
        $m.find(".modal-footer").prepend(html);
    };

    function desenhar() {
        const { guias, motivo, proposta: p, opcoes: o, nota } = dados;
        const avisoGerar = avisoPermissao("gnre-gerar");
        const avisoAlterar = avisoPermissao("gnre-alterar");
        escolhidos = { fornecedor: null, plano: null, centro_custo: p && p.centro_custo };
        const lista = guias.length ? `<h6>Guias desta nota</h6>${guias.map((g) => cartaoGuia(g, avisoAlterar)).join("")}` : "";
        const novo = !p ? `<div class="alert alert-${guias.length ? "light border" : "warning"} mb-0">${escapar(motivo)}</div>` : `
            <h6 class="${guias.length ? "mt-3" : ""}">Nova guia: ${escapar(p.imposto_nome)} de ${moeda(p.valor)} para ${escapar(nota.uf)}</h6>
            <div class="row">
                ${campo("gn_fornecedor", "Fornecedor (órgão que recebe)", botaoBusca("gn_fornecedor"), "col-12", true)}
                ${campo("gn_plano", "Plano financeiro", botaoBusca("gn_plano"), "col-12 col-md-6", true)}
                ${campo("gn_centro", "Centro de custo", botaoBusca("gn_centro", p.centro_custo ? `${p.centro_custo} - ${p.centro_custo_nome}` : ""))}
                ${campo("gn_doc_pagar", "Número do documento", `<input type="text" id="gn_doc_pagar" class="form-control" maxlength="30" value="${escapar(p.documento_pagar)}">`, "col-12 col-md-6", true)}
                ${campo("gn_tipo", "Tipo de pagamento", `<select id="gn_tipo" class="form-control"><option value="">Selecione</option>${o.tipos_pagamento.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join("")}</select>`, "col-12 col-md-6", true)}
                ${campo("gn_vencimento", "Vencimento", `<input type="date" id="gn_vencimento" class="form-control" value="${escapar(p.vencimento)}">`, "col-6", true)}
                ${campo("gn_lancamento", "Lançamento", `<input type="date" id="gn_lancamento" class="form-control" value="${escapar(p.lancamento)}">`, "col-6")}
            </div>
            <h6>Dados para o portal</h6>
            ${p.padrao_uf ? "" : `<p class="ajuda mt-0">Não há padrão da GNRE para ${escapar(nota.uf)}. Cadastre em Empresas &gt; Parâmetros da empresa &gt; Guia GNRE para estes campos virem preenchidos.</p>`}
            <div class="row">${camposGuia(p, o)}</div>
            <p class="ajuda mb-0">Gerar cria a conta a pagar e a guia. O envio ao Portal GNRE continua sendo feito pelo SAX desktop.</p>`;
        $m.find(".modal-body").html(lista + novo);
        rodape(p ? `<button type="button" class="btn btn-primary gn-acao" id="gn_gerar" ${avisoGerar ? `data-sem-permissao="${escapar(avisoGerar)}"` : ""}><i class="fas fa-check mr-1"></i>Gerar guia</button>` : "");
        if (p) despacho();
    }

    function editar(id) {
        const g = dados.guias.find((x) => x.id === Number(id));
        if (!g) return;
        const { impostos } = dados.opcoes;
        $m.find(".modal-body").html(`<h6>Alterar os dados da guia${g.valor === null ? "" : ` de ${moeda(g.valor)}`}</h6>
            <div class="row">${campo("gn_imposto", "Imposto", mapa("gn_imposto", impostos, g.tipo_imposto), "col-12", true)}${camposGuia(g, dados.opcoes)}</div>
            <p class="ajuda mb-0">Valor, vencimento e fornecedor são alterados na conta a pagar.</p>`);
        rodape(`<button type="button" class="btn btn-light border gn-acao" id="gn_voltar">Voltar</button><button type="button" class="btn btn-primary gn-acao" id="gn_salvar" data-guia="${g.id}"><i class="fas fa-check mr-1"></i>Salvar</button>`);
        despacho();
    }

    async function carregar() {
        const r = await api_requisicao("GET", url(codigo));
        if (!r.ok) return falhou($m, r);
        dados = r.dados;
        $m.find(".modal-header .grid-subtitulo").text([dados.nota.descricao, dados.nota.cliente].filter(Boolean).join(" · "));
        desenhar();
    }

    async function gravar(botao, metodo, caminho, corpo, contexto) {
        if (salvando) return;
        salvando = true;
        $(botao).prop("disabled", true);
        const r = await api_requisicao(metodo, caminho, corpo);
        salvando = false;
        $(botao).prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, contexto);
        toastr["success"](r.mensagem || (r.dados && r.dados.message) || "Gravado.");
        await carregar();
        if (aoMudar) aoMudar();
    }

    const escolher = (id, chave, valor, texto) => { escolhidos[chave] = valor; $m.find(`#${id}`).val(texto); };
    const buscas = {
        gn_fornecedor: () => abrirBusca({ ...configBuscaFornecedor({ titulo: "Fornecedor da guia" }), aoSelecionar: (f) => escolher("gn_fornecedor", "fornecedor", f.codigo, textoFornecedor(f)) }),
        gn_plano: () => abrirBusca({ ...configBuscaPlanoFinanceiro({ params: { tipo: "O" } }), aoSelecionar: (x) => escolher("gn_plano", "plano", x.codigo, textoPlanoFinanceiro(x)) }),
        gn_centro: () => abrirBusca({ ...configBuscaCentroCusto(), aoSelecionar: (x) => escolher("gn_centro", "centro_custo", x.codigo, textoCentroCusto(x)),
            aoLimpar: () => escolher("gn_centro", "centro_custo", null, ""), temValor: () => !!escolhidos.centro_custo }),
    };
    $m.on("click", "[data-busca]", function () { buscas[$(this).data("busca")](); });
    $m.on("click", "#gn_fornecedor, #gn_plano, #gn_centro", function () { buscas[this.id](); });
    $m.on("change", "#gn_documento", despacho);
    $m.on("click", "[data-alterar-guia]", function () { editar($(this).data("alterar-guia")); });
    $m.on("click", "#gn_voltar", desenhar);
    $m.on("click", "#gn_gerar:not([data-sem-permissao])", function () {
        gravar(this, "POST", url(codigo), {
            ...lerGuia($m), fornecedor: escolhidos.fornecedor, plano: escolhidos.plano, centro_custo: escolhidos.centro_custo, documento_pagar: $m.find("#gn_doc_pagar").val().trim(),
            tipo_pagamento: $m.find("#gn_tipo").val(), vencimento: $m.find("#gn_vencimento").val(), lancamento: $m.find("#gn_lancamento").val(),
        }, "Não foi possível gerar a guia GNRE");
    });
    $m.on("click", "#gn_salvar", function () {
        gravar(this, "PUT", url(codigo, $(this).data("guia")), { ...lerGuia($m), tipo_imposto: $m.find("#gn_imposto").val() }, "Não foi possível alterar a guia GNRE");
    });
    await carregar();
}
