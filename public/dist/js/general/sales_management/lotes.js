import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, dataBr, base, qtd } from "../../helpers/acoes_registro.js";

/*
 * Catálogos - Lotes (/gestao_vendas/lotes), como o TFRM_ConsultaCatalogosLote do desktop:
 *   - filtros (busca, catálogo, envio, cadastro e, com a 480.07, o vendedor), a lista e a prévia com os clientes/contatos;
 *   - cadastro (catálogo, vendedor e a lista: um cliente ou todos os clientes de um vendedor, só os contatos marcados para
 *     receber catálogo); ao alterar, quem fica mantém o envio;
 *   - etiquetas de endereço em PDF (480.06), com a opção de marcar o lote como enviado;
 *   - a aba Envios individuais (catálogo mandado a um cliente fora de lote).
 *   - ?cliente= (Clientes > Mais ações > Catálogos - Lote): abre um lote novo já com os contatos do cliente.
 */

const API = "/gestao_vendas/lotes";
const CHAVE_FILTROS = "gestao_vendas_lotes_filtros";
let tela = null; // opções: catalogos, gabaritos, enderecos, usuario, usuario_nome, pode
let tabela = null;
let previa = null;
let cadastro = null; // { lote, itens: [{ cliente, cliente_nome, contato, contato_nome, email, enviou, data_envio }] }
let loteEtiquetas = null;
const individuais = { offset: 0, total: 0, texto: "" };

const seloEnvio = (l) => (l.enviado
    ? `<span class="selo-envio sim">Enviado ${escapar(dataBr(l.envio))}</span>`
    : '<span class="selo-envio nao">Não enviado</span>');
const nomeCatalogo = (id) => { const c = tela.catalogos.find((x) => x.id === id); return c ? c.descricao : `Catálogo ${id}`; };

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(), catalogo: $("#filtro_catalogo").val(), situacao: $("#filtro_situacao").val(),
        de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), usuario: $("#filtro_usuario").val(), usuario_texto: $("#filtro_usuario_texto").val(),
    };
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };
const paramsApi = () => { const { usuario_texto: _, ...f } = lerFiltros(); return f; };

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.catalogo) partes.push(`Catálogo: ${nomeCatalogo(Number(f.catalogo))}`);
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text());
    if (f.de || f.ate) partes.push(`Cadastro ${f.de ? `de ${dataBr(f.de)}` : ""} ${f.ate ? `até ${dataBr(f.ate)}` : ""}`.trim());
    if (f.usuario) partes.push(`Vendedor: ${f.usuario_texto}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ") || "Todos os lotes";
}

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    const itens = d.itens.slice(0, 300).map((i) => `<tr><td class="text-wrap">${escapar(i.cliente)} - ${escapar(i.cliente_nome)}</td><td class="text-wrap">${escapar(i.contato_nome)}</td>
        <td class="text-nowrap">${i.enviou ? `<i class="fas fa-check text-success" title="Enviado"></i> ${escapar(dataBr(i.data_envio))}` : '<span class="text-muted">—</span>'}</td></tr>`).join("");
    return {
        titulo: `Lote ${d.id} ${seloEnvio(d)}`,
        subtitulo: `${escapar(d.catalogo_nome || nomeCatalogo(d.catalogo))} · ${qtd(d.clientes, 0)} cliente(s)/contato(s)`,
        corpo: [
            bloco("Lote", [linha("Catálogo", `${d.catalogo} - ${escapar(d.catalogo_nome)}`), linha("Cadastro", escapar(dataBr(d.cadastro))),
                linha("Vendedor", `${d.usuario} - ${escapar(d.usuario_nome)}`), linha("Enviados", `${qtd(d.enviados, 0)} de ${qtd(d.clientes, 0)}`),
                d.enviado ? linha("Enviado por", `${d.usuario_envio} - ${escapar(d.usuario_envio_nome)}`) : ""].join("")),
            bloco("Clientes/contatos", itens ? `<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr><th>Cliente</th><th>Contato</th><th>Envio</th></tr></thead><tbody>${itens}</tbody></table></div>`
                + (d.itens.length > 300 ? `<div class="small text-muted">Mostrando 300 de ${qtd(d.itens.length, 0)}. Abra o lote para ver todos.</div>` : "")
                : '<div class="small text-muted">Lista vazia.</div>'),
        ].join(""),
        rodape: `
            ${d.pode.alterar ? `<button type="button" class="btn btn-primary btn-alterar" data-id="${d.id}"><i class="fas fa-pen mr-1"></i>Alterar</button>` : ""}
            ${d.pode.etiquetas && d.itens.length ? `<button type="button" class="btn btn-light border btn-etiquetas" data-id="${d.id}"><i class="fas fa-tags mr-1"></i>Etiquetas</button>` : ""}
            ${d.pode.excluir ? `<button type="button" class="btn btn-outline-danger btn-excluir" data-id="${d.id}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : ""}`,
    };
}

// ---------------------------------------------------------------- cadastro

const chaveItem = (i) => `${i.cliente}|${i.contato}`;

function desenharItens() {
    const termo = $("#busca_item").val().trim().toUpperCase();
    const visiveis = cadastro.itens.filter((i) => !termo || [i.cliente, i.cliente_nome, i.contato_nome, i.email].some((v) => String(v || "").toUpperCase().includes(termo)));
    $("#tabela-itens tbody").html(visiveis.slice(0, 1000).map((i) => `<tr data-chave="${escapar(chaveItem(i))}">
        <td class="text-wrap">${escapar(i.cliente)} - ${escapar(i.cliente_nome)}</td><td class="text-wrap">${escapar(i.contato_nome)}</td>
        <td class="text-wrap small">${escapar(i.email)}</td>
        <td class="text-nowrap small">${i.enviou ? `<i class="fas fa-check text-success"></i> ${escapar(dataBr(i.data_envio))}` : ""}</td>
        <td><button type="button" class="btn btn-sm btn-link text-danger btn-tirar" aria-label="Tirar ${escapar(i.contato_nome)} da lista"><i class="fas fa-times"></i></button></td>
    </tr>`).join("") || '<tr><td colspan="5" class="text-center text-muted py-3">Nenhum cliente na lista. Use "Adicionar cliente" ou "Clientes do vendedor".</td></tr>');
    const extra = visiveis.length > 1000 ? ` · mostrando 1.000 de ${qtd(visiveis.length, 0)}; procure para ver os demais` : "";
    $("#resumo_itens").text(`${qtd(cadastro.itens.length, 0)} cliente(s)/contato(s) na lista${termo ? ` · ${qtd(visiveis.length, 0)} na busca` : ""}${extra}`);
}

function opcoesCatalogo(atual) {
    // Inativos só aparecem quando já são o catálogo do lote (a API recusa trocar para um inativo)
    const lista = tela.catalogos.filter((c) => c.ativo || c.id === atual);
    $("#lote_catalogo").html('<option value="">Escolha o catálogo</option>' + lista.map((c) => `<option value="${c.id}">${escapar(c.descricao)}${c.ativo ? "" : " (inativo)"}</option>`).join(""));
    $("#lote_catalogo").val(atual || "");
}

async function abrirCadastro(id = null) {
    let lote = null;
    if (id) {
        const r = await consultarApi(`${API}/${id}`);
        if (!r.ok) { avisarErroApi(r, "Lote"); return; }
        lote = r.dados;
    }
    cadastro = { lote, itens: lote ? lote.itens.map((i) => ({ ...i })) : [] };
    $("#titulo_lote").text(lote ? `Lote ${lote.id}` : "Novo lote");
    opcoesCatalogo(lote ? lote.catalogo : null);
    $("#lote_vendedor").val(lote ? lote.usuario : tela.usuario);
    $("#lote_vendedor_texto").val(lote ? `${lote.usuario} - ${lote.usuario_nome}` : `${tela.usuario} - ${tela.usuario_nome}`);
    $("#busca_item").val("");
    desenharItens();
    $("#modal-lote").modal("show");
}

function incluir(contatos, origem) {
    const ja = new Set(cadastro.itens.map(chaveItem));
    const novos = contatos.filter((c) => !ja.has(chaveItem(c))).map((c) => ({ ...c, enviou: false, data_envio: "" }));
    cadastro.itens.push(...novos);
    cadastro.itens.sort((a, b) => a.cliente_nome.localeCompare(b.cliente_nome) || a.contato_nome.localeCompare(b.contato_nome));
    desenharItens();
    if (!contatos.length) Swal.fire({ icon: "info", title: "Nenhum contato", text: `${origem} não tem contatos marcados para receber catálogo.` });
    else toastr[novos.length ? "success" : "info"](novos.length ? `${novos.length} contato(s) incluído(s).` : "Os contatos já estavam na lista.");
}

async function buscarContatos(params, origem) {
    const r = await consultarApi(`${API}/contatos`, params);
    if (!r.ok) { avisarErroApi(r, "Contatos"); return; }
    incluir(r.dados.data, origem);
}

async function gravar() {
    const catalogo = Number($("#lote_catalogo").val());
    const vendedor = Number($("#lote_vendedor").val());
    if (!catalogo) { toastr["warning"]("Escolha o catálogo."); $("#lote_catalogo").trigger("focus"); return; }
    if (!cadastro.itens.length) { Swal.fire({ icon: "info", title: "Lote", text: "A lista de clientes está vazia." }); return; }
    const corpo = { catalogo, vendedor, itens: cadastro.itens.map((i) => ({ cliente: i.cliente, contato: i.contato })) };
    const $b = $("#btnGravar").prop("disabled", true);
    const r = cadastro.lote ? await api_requisicao("PUT", `${API}/${cadastro.lote.id}`, corpo) : await api_requisicao("POST", API, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Gravar o lote"); return; }
    $("#modal-lote").modal("hide");
    toastr["success"](r.dados.message);
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(r.dados.id);
}

async function excluir(id) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir lote", html: `Excluir o lote <b>${id}</b> com a lista de clientes?`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `${API}/${id}`);
    if (!r.ok) { avisarErroApi(r, "Excluir o lote"); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.ajax.reload(null, false);
}

// ---------------------------------------------------------------- etiquetas

function ajustarPosicao() {
    const g = tela.gabaritos.find((x) => x.chave === $("#et_gabarito").val());
    const max = g ? g.por_pagina : 1;
    $("#et_posicao").attr("max", max);
    if (Number($("#et_posicao").val()) > max) $("#et_posicao").val(1);
    $("#et_posicao_ajuda").text(max > 1 ? `De 1 a ${max} (pula as etiquetas já usadas da primeira folha).` : "");
}

function abrirEtiquetas(id) {
    loteEtiquetas = id;
    $("#titulo_etiquetas").text(`Etiquetas do lote ${id}`);
    $("#et_copias").val(1);
    $("#et_posicao").val(1);
    $("#et_marcar").prop("checked", false);
    ajustarPosicao();
    $("#modal-etiquetas").modal("show");
}

async function gerarEtiquetas() {
    const corpo = {
        gabarito: $("#et_gabarito").val(), endereco: $("input[name=et_endereco]:checked").val() || "P",
        copias: Number($("#et_copias").val()), posicao_inicial: Number($("#et_posicao").val()), marcar_envio: $("#et_marcar").is(":checked"),
    };
    // A aba é aberta no clique (sem bloqueio de pop-up) e recebe o PDF quando ele chega
    const janela = window.open("", "_blank");
    const $b = $("#btnGerarEtiquetas").prop("disabled", true);
    const r = await api_requisicao("POST", `${API}/${loteEtiquetas}/etiquetas`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { if (janela) janela.close(); avisarErroApi(r, "Etiquetas"); return; }
    const d = r.dados;
    const bytes = Uint8Array.from(atob(d.pdf), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    if (janela && !janela.closed) janela.location.href = url; else window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    $("#modal-etiquetas").modal("hide");
    toastr["success"](`${d.etiquetas} etiqueta(s) em ${d.paginas} página(s)${d.marcados ? `; lote marcado como enviado (${d.marcados} contato(s))` : ""}.`);
    if (d.avisos.length) toastr["warning"](escapar(d.avisos.join(" ")), "", { timeOut: 15000 });
    if (d.marcados) { tabela.ajax.reload(null, false); if (previa.aberto()) previa.abrir(loteEtiquetas); }
}

// ---------------------------------------------------------------- envios individuais

async function carregarIndividuais(mais = false) {
    if (!mais) { individuais.offset = 0; individuais.texto = $("#busca_individuais").val().trim(); }
    const r = await consultarApi(`${API}/individuais`, { texto: individuais.texto, offset: individuais.offset, limit: 100 });
    if (!r.ok) { avisarErroApi(r, "Envios individuais"); return; }
    individuais.total = r.dados.total;
    const html = r.dados.data.map((x) => `<tr><td class="text-nowrap">${escapar(dataBr(x.data_envio))}</td><td class="text-wrap">${x.cliente} - ${escapar(x.cliente_nome)}</td>
        <td class="text-wrap">${escapar(x.catalogo_nome || x.catalogo)}</td><td class="text-wrap">${x.usuario ? `${x.usuario} - ${escapar(x.usuario_nome)}` : ""}</td></tr>`).join("");
    if (mais) $("#tabela-individuais tbody").append(html);
    else $("#tabela-individuais tbody").html(html || '<tr><td colspan="4" class="text-center text-muted py-3">Nenhum envio individual.</td></tr>');
    individuais.offset += r.dados.data.length;
    $("#resumo_individuais").text(`${qtd(individuais.total, 0)} envio(s)`);
    $("#btnMaisIndividuais").toggleClass("d-none", individuais.offset >= individuais.total);
}

// ---------------------------------------------------------------- lista

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-lotes" class="table grid-padrao">
        <thead><tr><th class="text-right">Lote</th><th>Catálogo</th><th>Cadastro</th><th>Vendedor</th><th class="text-right">Clientes</th><th>Envio</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-lotes").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "text-right text-nowrap", responsivePriority: 1 },
            { targets: 1, responsivePriority: 2 },
            { targets: 2, className: "text-nowrap", responsivePriority: 5 },
            { targets: 3, responsivePriority: 6 },
            { targets: 4, className: "text-right text-nowrap", responsivePriority: 4 },
            { targets: 5, className: "text-nowrap", responsivePriority: 3 },
        ],
        ajax: (data, callback) => {
            const meu = ++pedido;
            consultarApi(API, { ...paramsApi(), offset: data.start, limit: data.length }).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Lotes"); return; }
                const d = r.dados;
                $("#resumo_filtros").text(`${d.total.toLocaleString("pt-BR")} lote${d.total === 1 ? "" : "s"}`);
                callback({
                    draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total,
                    data: d.data.map((l) => [
                        `<b>${l.id}</b>`, escapar(l.catalogo_nome || nomeCatalogo(l.catalogo)), escapar(dataBr(l.cadastro)),
                        `${l.usuario} - ${escapar(l.usuario_nome)}`, `${qtd(l.clientes, 0)}${l.enviados && l.enviados !== l.clientes ? `<div class="grid-subtitulo">${qtd(l.enviados, 0)} enviados</div>` : ""}`,
                        seloEnvio(l), l.id,
                    ]),
                });
            });
        },
    });
}

function montarFiltros(salvo) {
    $("#filtro_catalogo").append(tela.catalogos.map((c) => `<option value="${c.id}">${escapar(c.descricao)}${c.ativo ? "" : " (inativo)"}</option>`).join(""));
    $("#grupo_filtro_usuario").toggleClass("d-none", !tela.pode.todos);
    $("#ajuda_lotes").append(tela.pode.todos ? "" : " Você vê só os seus lotes (os de outros vendedores exigem a permissão 480.07).");
    const f = salvo || {};
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_catalogo").val(f.catalogo || "");
    $("#filtro_situacao").val(f.situacao || "");
    $("#filtro_de").val(f.de || "");
    $("#filtro_ate").val(f.ate || "");
    if (tela.pode.todos && f.usuario) { $("#filtro_usuario").val(f.usuario); $("#filtro_usuario_texto").val(f.usuario_texto || f.usuario); }
    $("#et_gabarito").html(Object.entries(tela.gabaritos.reduce((g, x) => { (g[x.grupo] = g[x.grupo] || []).push(x); return g; }, {}))
        .map(([grupo, l]) => `<optgroup label="${escapar(grupo)}">${l.map((x) => `<option value="${escapar(x.chave)}">${escapar(x.nome)}</option>`).join("")}</optgroup>`).join(""));
    $("#et_enderecos").html(Object.entries(tela.enderecos).map(([v, t], i) => `<div class="custom-control custom-radio custom-control-inline">
        <input type="radio" class="custom-control-input" name="et_endereco" id="et_end_${v}" value="${v}" ${i === 0 ? "checked" : ""}><label class="custom-control-label" for="et_end_${v}">${escapar(t)}</label></div>`).join(""));
}

function recarregar() {
    if ($("#filtro_de").val() && $("#filtro_ate").val() && $("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
    guardar();
    tabela.ajax.reload();
}

$(async function () {
    const op = await consultarApi(`${API}/opcoes`);
    if (!op.ok) { avisarErroApi(op, "Catálogos - Lotes"); return; }
    tela = op.dados;
    montarFiltros(lerSalvo());
    criarTabela();
    previa = criarPainelDetalhe({
        chave: "gestao_vendas_lotes",
        carregar: async (id) => { const r = await consultarApi(`${API}/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-lotes", tabela: () => tabela, abrir: (id) => previa.abrir(id), chaveLinha: (d) => d[6] });

    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnFiltroUsuario").on("click", () => buscarColaborador({
        titulo: "Lotes do vendedor",
        aoSelecionar: (r) => { $("#filtro_usuario").val(r.codigo); $("#filtro_usuario_texto").val(textoColaborador(r)); recarregar(); },
        temValor: () => Boolean($("#filtro_usuario").val()),
        aoLimpar: () => { $("#filtro_usuario, #filtro_usuario_texto").val(""); recarregar(); },
    }));
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto, #filtro_de, #filtro_ate, #filtro_usuario, #filtro_usuario_texto").val("");
        $("#filtro_catalogo, #filtro_situacao").val("");
        recarregar();
    });
    $("#btnNovo").on("click", function () { if (!$(this).is("[data-sem-permissao]")) abrirCadastro(); });
    $(document).on("click", ".btn-alterar", function () { abrirCadastro(Number(this.dataset.id)); });
    $(document).on("click", ".btn-excluir", function () { excluir(Number(this.dataset.id)); });
    $(document).on("click", ".btn-etiquetas", function () { abrirEtiquetas(Number(this.dataset.id)); });

    // Cadastro
    $("#btnLoteVendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor do lote",
        aoSelecionar: (r) => { $("#lote_vendedor").val(r.codigo); $("#lote_vendedor_texto").val(textoColaborador(r)); },
    }));
    $("#btnAddCliente").on("click", () => buscarCliente({ titulo: "Adicionar cliente ao lote", aoSelecionar: (r) => buscarContatos({ cliente: r.codigo }, "O cliente") }));
    $("#btnAddVendedor").on("click", () => buscarColaborador({
        titulo: "Adicionar os clientes do vendedor",
        aoSelecionar: (r) => buscarContatos({ vendedor: r.codigo }, `O vendedor ${textoColaborador(r)}`),
    }));
    $("#tabela-itens").on("click", ".btn-tirar", function () {
        const chave = $(this).closest("tr").data("chave");
        cadastro.itens = cadastro.itens.filter((i) => chaveItem(i) !== String(chave));
        desenharItens();
    });
    $("#busca_item").on("input", desenharItens);
    $("#btnGravar").on("click", gravar);

    // Etiquetas
    $("#et_gabarito").on("change", ajustarPosicao);
    $("#form-etiquetas").on("submit", gerarEtiquetas);

    // Envios individuais (carregados na primeira vez que a aba abre)
    $("#link-individuais").one("shown.bs.tab", () => carregarIndividuais());
    let tempoInd = null;
    $("#busca_individuais").on("input", () => { clearTimeout(tempoInd); tempoInd = setTimeout(() => carregarIndividuais(), 400); });
    $("#btnMaisIndividuais").on("click", () => carregarIndividuais(true));

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ ...paramsApi(), descricao_filtros: descreverFiltros() });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        abrirExportacao({ url: `${base()}/general/sales_management/exportar/lotes/${formato}?${params}`, formato, tabela, titulo: "Lotes de catálogos" });
    });

    // Vindo de Clientes > Mais ações > Catálogos - Lote (?cliente=): como o desktop, abre um lote novo já com o cliente
    const cliente = Number(new URLSearchParams(location.search).get("cliente")) || 0;
    if (cliente) {
        history.replaceState(null, "", location.pathname);
        if ($("#btnNovo").is("[data-sem-permissao]")) $("#btnNovo")[0].click(); // mostra o aviso da 480.02
        else { await abrirCadastro(); buscarContatos({ cliente }, `O cliente ${cliente}`); }
    }
});
