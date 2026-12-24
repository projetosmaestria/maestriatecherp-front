import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, janela, falhou } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";

/*
 * Guia GNRE do faturamento ("Gerar guia GNRE" e "Alterar dados da GNRE" do menu de contexto da consulta de notas do
 * SAX desktop), numa janela só: as guias da nota, a proposta de geração (conta a pagar + guia), a alteração dos dados da
 * guia que o portal ainda não autorizou e a transmissão, a consulta e o PDF pelo Portal GNRE. API: GET/POST
 * /faturamentos/:id/gnre, PUT /faturamentos/:id/gnre/:guia, POST .../transmitir, POST .../consultar e GET .../pdf.
 */

export const COR = { NAO_TRANSMITIDA: "secondary", SEM_RESPOSTA: "warning", PROCESSANDO: "info", AUTORIZADA: "success", REJEITADA: "danger" };
// O portal pede 30 segundos entre o envio e a primeira consulta
export const ESPERA_CONSULTA_MS = 30000;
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

const copiavel = (rotulo, valor) => (valor ? `<div class="small mt-2"><div class="text-muted">${rotulo}</div>
    <div class="d-flex align-items-start" style="gap:.5rem"><span class="grid-numero" style="white-space:normal;word-break:break-all;min-width:0">${escapar(valor)}</span>
        <button type="button" class="btn btn-sm btn-light border" data-copiar="${escapar(valor)}" title="Copiar" aria-label="Copiar: ${rotulo}"><i class="fas fa-copy"></i></button></div></div>` : "");

/** Botão de uma ação da guia: sem permissão avisa o caminho; `motivo` explica por que não vale para esta guia. */
function botaoGuia(g, acao, icone, texto, motivo, classe = "btn-outline-primary") {
    const aviso = avisoPermissao(`gnre-${acao}`);
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : motivo ? `data-indisponivel="${escapar(motivo)}"` : `data-guia-${acao}="${g.id}"`;
    return `<button type="button" class="btn btn-sm ${classe}" ${atributos}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
}

function cartaoGuia(g) {
    const autorizada = g.situacao === "AUTORIZADA";
    const botoes = [
        (autorizada || g.situacao === "PROCESSANDO") && g.motivo_sem_transmitir ? "" : botaoGuia(g, "transmitir", "fa-paper-plane", g.situacao === "NAO_TRANSMITIDA" ? "Transmitir" : "Transmitir de novo", g.motivo_sem_transmitir, g.motivo_sem_transmitir ? "btn-outline-primary" : "btn-primary"),
        g.recibo && !autorizada ? botaoGuia(g, "consultar", "fa-sync-alt", "Consultar situação", g.motivo_sem_consultar) : "",
        autorizada ? botaoGuia(g, "imprimir", "fa-print", "Imprimir guia", g.motivo_sem_imprimir, "btn-primary") : "",
        botaoGuia(g, "alterar", "fa-pen", "Alterar dados", g.motivo_sem_alterar),
    ].join("");
    const orientacao = {
        SEM_RESPOSTA: "O portal não respondeu ao envio e pode ter recebido a guia. Confira no site do Portal GNRE antes de transmitir de novo.",
        PROCESSANDO: "O resultado sai em cerca de 30 segundos. Com esta janela aberta, a consulta é feita sozinha uma vez.",
    }[g.situacao];
    return `<div class="border rounded p-3 mb-2">
        <div class="grid-titulo">${escapar(g.imposto_nome || "Imposto não informado")} · ${g.valor === null ? "sem conta a pagar" : moeda(g.valor)} <span class="badge badge-${COR[g.situacao]}">${escapar(g.situacao_nome)}</span>${g.testes ? ' <span class="badge badge-warning">Ambiente de testes</span>' : ""}</div>
        <div class="grid-subtitulo">${g.vencimento ? `Vencimento ${dataBr(g.vencimento)}` : ""}${g.mes_referencia ? ` · referência ${String(g.mes_referencia).padStart(2, "0")}/${g.ano_referencia}` : ""}${g.conta_pagar ? ` · <a href="${base()}/financial/payments/view/${g.conta_pagar}">conta a pagar ${escapar(g.documento_pagar || g.conta_pagar)}</a>${g.paga ? " (paga)" : ""}` : ""}</div>
        ${g.descricao_retorno ? `<div class="small mt-1">${escapar(g.descricao_retorno)}</div>` : ""}
        ${orientacao ? `<div class="ajuda">${orientacao}</div>` : ""}
        ${autorizada && g.testes ? '<div class="ajuda">Guia sem valor: não pague. Ela foi autorizada só no ambiente de testes do portal.</div>' : ""}
        ${autorizada && !g.testes ? copiavel("Linha digitável", g.linha_digitavel) + copiavel("PIX copia e cola", g.pix) : ""}
        <div class="d-flex flex-wrap mt-2" style="gap:.5rem">${botoes}</div></div>`;
}

async function copiar(valor) {
    try { await navigator.clipboard.writeText(valor); toastr.success("Copiado."); } catch (e) { prompt("Copie o texto:", valor); }
}

/** PDF da guia, que vem do portal: a aba abre no clique (depois da espera o navegador a bloquearia). */
export async function abrirPdfGnre(codigo, id) {
    const aba = window.open("", "_blank");
    if (aba) aba.document.body.textContent = "Buscando a guia no Portal GNRE…";
    const fechar = () => { if (aba) aba.close(); };
    try {
        const resposta = await fetch(`${api_url}${url(codigo, id)}/pdf`, { headers: { "token-api-sax": headers["token-api-sax"], "x-access-token": headers["x-access-token"] } });
        if (!resposta.ok) {
            const corpo = await resposta.json().catch(() => ({}));
            fechar();
            avisarErroApi({ ok: false, status: resposta.status, dados: corpo, mensagem: corpo.message || "" }, "Não foi possível imprimir a guia GNRE");
            return;
        }
        const endereco = URL.createObjectURL(await resposta.blob());
        if (aba) aba.location.href = endereco; else window.open(endereco, "_blank");
        setTimeout(() => URL.revokeObjectURL(endereco), 60000);
    } catch (e) {
        fechar();
        toastr.error("Não foi possível buscar a guia agora. Tente novamente.");
    }
}

/**
 * Oferece a guia das notas recém-faturadas (só as que devem gerar GNRE e ainda não têm; sem a 033.34, nada aparece).
 * Resolve quando o usuário termina: quem chama só depois recarrega ou sai da tela.
 */
export async function oferecerGnre(codigos) {
    for (;;) {
        const r = await api_requisicao("GET", `/gnre/oferta?notas=${codigos.map(encodeURIComponent).join(",")}`);
        const notas = (r.ok && r.dados && r.dados.notas) || [];
        if (!notas.length) return;
        const uma = notas.length === 1;
        const texto = (n) => `Nota <b>${escapar(n.descricao)}</b> · ${escapar(n.cliente)}<br><span class="text-muted">${escapar(n.imposto_nome)} de ${moeda(n.valor)} para ${escapar(n.uf)}</span>`;
        let escolhida = null;
        const resposta = await Swal.fire({
            icon: uma ? "question" : undefined, title: uma ? "Gerar a guia GNRE?" : `${notas.length} notas sem a guia GNRE`, width: uma ? undefined : "40rem",
            html: `${uma ? `<p class="mb-2">${texto(notas[0])}</p>` : `<div style="max-height:18rem;overflow:auto">${notas.map((n) => `<div class="d-flex flex-wrap align-items-center justify-content-between text-left small border-bottom py-2" style="gap:.5rem"><div style="min-width:0">${texto(n)}</div><button type="button" class="btn btn-sm btn-outline-primary" data-gerar-gnre="${n.nota}">Gerar guia</button></div>`).join("")}</div>`}
                <p class="small text-muted mt-2 mb-0">Se preferir depois, use Faturamentos &gt; Mais ações &gt; Gerar guia GNRE.</p>`,
            showConfirmButton: uma, confirmButtonText: "Gerar guia", confirmButtonColor: "#375265", showCancelButton: true, cancelButtonText: "Depois",
            didOpen: () => $(Swal.getHtmlContainer()).on("click", "[data-gerar-gnre]", function () { escolhida = $(this).data("gerar-gnre"); Swal.close(); }),
        });
        const nota = notas.find((n) => n.nota === Number(resposta.isConfirmed ? notas[0].nota : escolhida));
        if (!nota) return;
        await new Promise((fim) => { abrirGnre(nota.nota, `Nota ${escapar(nota.descricao)}`, null, fim); });
        if (uma) return;
    }
}

export async function abrirGnre(codigo, titulo, aoMudar, aoFechar) {
    const $m = janela("Guia GNRE", titulo, "modal-lg");
    let dados = null;
    let escolhidos = {};
    let salvando = false;
    let espera = null;
    $m.on("hidden.bs.modal", () => { clearTimeout(espera); if (aoFechar) aoFechar(); });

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
        escolhidos = { fornecedor: null, plano: null, centro_custo: p && p.centro_custo };
        const testes = guias.length && dados.ambiente !== "PRODUCAO" ? '<div class="alert alert-warning py-2">A empresa está no ambiente de testes do Portal GNRE: a guia autorizada não serve para pagamento. Para trocar, abra Empresas &gt; Parâmetros da empresa &gt; Guia GNRE.</div>' : "";
        const lista = guias.length ? `<h6>Guias desta nota</h6>${testes}${guias.map(cartaoGuia).join("")}` : "";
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
            <p class="ajuda mb-0">Gerar cria a conta a pagar e a guia. Depois, use Transmitir para enviar a guia ao Portal GNRE.</p>`;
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

    /** Depois de uma ação no portal: a janela mostra a situação gravada, e a grid acompanha. */
    async function atualizar() {
        if (!$m.closest("body").length) return;
        await carregar();
        if (aoMudar) aoMudar();
    }

    /** Uma ação no portal por vez, com o botão ocupado. */
    async function noPortal(botao, texto, fn) {
        if (salvando) return;
        salvando = true;
        clearTimeout(espera);
        const $b = $(botao);
        const original = $b.html();
        $m.find("[data-guia-transmitir], [data-guia-consultar], [data-guia-alterar], [data-guia-imprimir], .gn-acao").prop("disabled", true);
        $b.html(`<span class="spinner-border spinner-border-sm mr-1"></span>${texto}`);
        try { await fn(); } finally {
            salvando = false;
            $b.html(original);
            $m.find("[data-guia-transmitir], [data-guia-consultar], [data-guia-alterar], [data-guia-imprimir], .gn-acao").prop("disabled", false);
        }
    }

    async function transmitir(botao, id) {
        const g = dados.guias.find((x) => x.id === Number(id));
        const reenvio = g.situacao === "SEM_RESPOSTA";
        const producao = dados.ambiente === "PRODUCAO";
        const ok = await Swal.fire({
            icon: reenvio || !producao ? "warning" : "question", title: reenvio ? "Transmitir de novo?" : "Transmitir ao Portal GNRE?",
            html: `${reenvio ? "O último envio ficou sem resposta. Se o portal tiver recebido, transmitir de novo cria uma segunda guia. Continue só depois de conferir no site do Portal GNRE.<br><br>" : ""}`
                + `${escapar(g.imposto_nome)} de <b>${moeda(g.valor)}</b> para ${escapar(dados.nota.uf)}, vencimento ${dataBr(g.vencimento)}.<br><small class="text-muted">Ambiente: ${producao ? "<b>produção</b>" : "<b>testes</b> (a guia não serve para pagamento)"}.</small>`,
            showCancelButton: true, confirmButtonText: "Transmitir", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
        await noPortal(botao, "Transmitindo…", async () => {
            const r = await api_requisicao("POST", `${url(codigo, id)}/transmitir`, { confirmar_reenvio: reenvio });
            if (!r.ok) avisarErroApi(r, "Não foi possível transmitir a guia GNRE");
            else if (!r.dados.aceita) Swal.fire({ icon: "warning", title: "Guia não aceita", text: r.dados.message, confirmButtonText: "Entendi" });
            else toastr.success(r.dados.message);
            await atualizar();
            if (r.ok && r.dados.aceita && !avisoPermissao("gnre-consultar")) espera = setTimeout(() => $m.find(`[data-guia-consultar="${id}"]`).trigger("click"), ESPERA_CONSULTA_MS);
        });
    }

    const consultar = (botao, id) => noPortal(botao, "Consultando…", async () => {
        const r = await api_requisicao("POST", `${url(codigo, id)}/consultar`, {});
        if (!r.ok) return avisarErroApi(r, "Não foi possível consultar a guia GNRE");
        toastr[{ AUTORIZADA: "success", REJEITADA: "warning" }[r.dados.guia.situacao] || "info"](r.dados.message);
        return atualizar();
    });

    const imprimir = (botao, id) => noPortal(botao, "Buscando…", () => abrirPdfGnre(codigo, id));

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
    $m.on("click", "[data-guia-alterar]", function () { clearTimeout(espera); editar($(this).data("guia-alterar")); });
    $m.on("click", "[data-guia-transmitir]", function () { transmitir(this, $(this).data("guia-transmitir")); });
    $m.on("click", "[data-guia-consultar]", function () { consultar(this, $(this).data("guia-consultar")); });
    $m.on("click", "[data-guia-imprimir]", function () { imprimir(this, $(this).data("guia-imprimir")); });
    $m.on("click", "[data-copiar]", function () { copiar($(this).attr("data-copiar")); });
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
