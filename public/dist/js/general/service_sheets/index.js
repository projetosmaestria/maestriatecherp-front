import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Importação Planilha de Serviços (GET /planilha_servicos), como o TFrmConsultaImportacaoPlanilhaServicos do desktop:
 * lista com a situação (aberta, pedidos gerados, em lote, faturada), prévia com os pedidos gerados e as ações (gerar
 * pedidos, recalcular tributos, formar lote, alterar, excluir) e a importação (o front lê a planilha, a API confere e
 * grava tudo ou nada).
 */

const CHAVE_FILTROS = "planilha_servicos_filtros";
let tela = null;
let tabela = null;
let previa = null;
let planilha = null; // linhas lidas no modal
let conferencia = null;
let editando = null; // planilha em alteração (cabeçalho)

const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const selo = (s, nome) => `<span class="selo-ps ${escapar(s)}">${escapar(nome)}</span>`;
const indicador = (rotulo, valor, sub = "", cor = "") => `<div class="pd-indicador"><small>${rotulo}</small><strong class="${cor}">${valor}</strong>${sub ? `<small>${sub}</small>` : ""}</div>`;
const lerFiltros = () => ({ texto: $("#filtro_texto").val().trim(), situacao: $("#filtro_situacao").val() });
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const tabelaMini = (cab, linhas) => (linhas.length ? `<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>` : "");
const ACOES = [
    { acao: "gerar", rotulo: "Gerar pedidos", icone: "fa-cogs", classe: "btn-primary" },
    { acao: "recalcular", rotulo: "Recalcular tributos", icone: "fa-calculator", classe: "btn-light border" },
    { acao: "lote", rotulo: "Formar lote", icone: "fa-layer-group", classe: "btn-light border" },
    { acao: "alterar", rotulo: "Alterar", icone: "fa-pen", classe: "btn-light border" },
    { acao: "excluir", rotulo: "Excluir", icone: "fa-trash-alt", classe: "btn-outline-danger" },
];

function desenhar(d) {
    const notas = (p) => (p.notas.length ? p.notas.map((n) => `${escapar(n.numero || "—")} <small class="text-muted">${escapar(n.situacao)}</small>`).join("<br>") : "—");
    // poucas colunas, com o detalhe embaixo: a prévia é estreita
    const pedidos = tabelaMini(["Pedido", "Serviços", "ISS / INSS", "Total"], d.pedidos.map((p) => `<tr>
        <td><b>${p.codigo}</b><div class="text-muted">${escapar(p.pedido_cliente || "")}</div><div class="text-muted">${escapar(p.cidade || "")}</div></td>
        <td class="text-nowrap">${moeda(p.total_servicos)}</td>
        <td class="text-nowrap">${moeda(p.iss)}${p.iss_retido ? ' <span class="text-muted">retido</span>' : ""}<div class="text-muted">${moeda(p.inss)}</div></td>
        <td class="text-nowrap"><b>${moeda(p.total_geral)}</b>${p.lote ? `<div class="text-muted">lote ${p.lote}${p.ordem ? ` · ordem ${p.ordem}` : ""}</div>` : ""}${p.notas.length ? `<div class="text-muted">NFS-e ${notas(p)}</div>` : ""}</td></tr>`));
    const itens = tabelaMini(["Pedido / item", "Cidade", "Valor", "ISS"], d.itens.map((i) => `<tr>
        <td>${escapar(i.pedido)} / ${escapar(i.item_pedido)}<div class="text-muted servico-item">${escapar(i.servico)}</div></td>
        <td>${escapar(i.cidade)}${i.uf ? `/${escapar(i.uf)}` : ""}</td><td class="text-nowrap">${moeda(i.valor)}</td>
        <td class="text-nowrap">${i.pedido_sax ? `${numero(i.aliquota_iss)}%<div class="text-muted">base ${moeda(i.base_iss)}</div>` : "—"}</td></tr>`));
    const motivos = ACOES.filter((a) => d.bloqueios[a.acao].length).map((a) => `<li><b>${a.rotulo}:</b> ${d.bloqueios[a.acao].map(escapar).join("; ")}</li>`).join("");
    return {
        titulo: `Planilha ${d.id} ${selo(d.situacao, d.situacao_nome)}`,
        subtitulo: escapar(d.arquivo_nome || ""),
        corpo: [
            bloco("Planilha", [
                linha("Empresa", escapar(`${d.empresa} - ${d.empresa_nome || ""}`)), linha("Cliente", escapar(`${d.cliente} - ${d.cliente_nome || ""}`)),
                linha("Contrato", escapar(d.contrato)), linha("Tipo de recebimento", escapar(`${d.tipo_recebimento} - ${d.tipo_recebimento_nome || ""}`)),
                linha("Vencimento", escapar(dataBr(d.vencimento))), linha("Importada em", `${escapar(dataBr(d.cadastro))}${d.usuario_nome ? ` por ${escapar(d.usuario_nome)}` : ""}`),
                linha("Lote de faturamento", d.lote ? String(d.lote) : ""), linha("Total dos serviços", moeda(d.total)),
            ].join("")),
            bloco(`Pedidos gerados (${d.pedidos.length})`, pedidos),
            bloco(`Itens (${d.itens.length})`, itens),
            motivos ? `<details class="small text-muted mt-2"><summary>Por que algumas ações não estão disponíveis</summary><ul class="mb-0 pl-3">${motivos}</ul></details>` : "",
        ].join(""),
        rodape: ACOES.filter((a) => !d.bloqueios[a.acao].length)
            .map((a) => `<button type="button" class="btn ${a.classe} btn-acao-ps" data-acao="${a.acao}" data-id="${d.id}"><i class="fas ${a.icone} mr-1"></i>${a.rotulo}</button>`).join(" "),
    };
}

const PERGUNTAS = {
    gerar: (d) => [`Gerar os pedidos da planilha ${d.id}?`, `Cada número de pedido vira uma ordem de serviço aprovada (${new Set(d.itens.map((i) => i.pedido)).size} pedidos).`, "Gerar pedidos"],
    recalcular: (d) => [`Recalcular os tributos da planilha ${d.id}?`, "ISS, INSS, totais e parcela dos pedidos são calculados de novo pelas regras atuais.", "Recalcular"],
    lote: (d) => [`Formar o lote de faturamento da planilha ${d.id}?`, "Os pedidos aprovados que ainda não estão em lote entram num lote fechado.", "Formar lote"],
    excluir: (d) => [`Excluir a planilha ${d.id}?`, d.pedidos.length ? `Os ${d.pedidos.length} pedido(s) gerados também são excluídos.` : "A planilha ainda não gerou pedidos.", "Excluir"],
};
const ROTAS = { gerar: ["POST", "pedidos"], recalcular: ["POST", "recalcular"], lote: ["POST", "lote"], excluir: ["DELETE", ""] };

async function executar(acao, id) {
    if (acao === "lote" && avisoPermissao("lote")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("lote") }); return; }
    const r0 = await consultarApi(`/planilha_servicos/${id}`);
    if (!r0.ok) { avisarErroApi(r0, "Planilha de serviços"); return; }
    if (acao === "alterar") { abrirModal(r0.dados); return; }
    const [titulo, texto, botao] = PERGUNTAS[acao](r0.dados);
    const ok = await Swal.fire({ icon: acao === "excluir" ? "warning" : "question", title: titulo, text: texto, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar", confirmButtonColor: acao === "excluir" ? "#d33" : undefined });
    if (!ok.isConfirmed) return;
    Swal.fire({ title: "Aguarde…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const [metodo, sufixo] = ROTAS[acao];
    const r = await api_requisicao(metodo, `/planilha_servicos/${id}${sufixo ? `/${sufixo}` : ""}`);
    Swal.close();
    if (!r.ok) { avisarErroApi(r, titulo.replace("?", "")); return; }
    toastr["success"](r.dados.message);
    if (acao === "excluir") previa.fechar(); else previa.abrir(id);
    tabela.ajax.reload(null, false);
}

// ---------------------------------------------------------------- modal (importar / alterar)

async function carregarTipos(empresa, selecionado = "") {
    $("#p_tipo").html('<option value="">Carregando…</option>');
    if (!empresa) { $("#p_tipo").html('<option value="">Escolha a empresa</option>'); return; }
    const r = await consultarApi("/planilha_servicos/tipos_recebimento", { empresa });
    const tipos = r.ok ? r.dados.data : [];
    $("#p_tipo").html(`<option value="">Escolha</option>${tipos.map((t) => `<option value="${t.codigo}">${t.codigo} - ${escapar(t.nome)}</option>`).join("")}`).val(String(selecionado || ""));
}

function abrirModal(d = null) {
    editando = d;
    planilha = null; conferencia = null;
    $("#titulo-planilha").text(d ? `Alterar planilha ${d.id}` : "Importar planilha de serviços");
    $("#bloco_arquivo").toggleClass("d-none", !!d);
    $("#bloco_conferencia").addClass("d-none");
    $("#arquivo").val("").next(".custom-file-label").text("Nenhum arquivo escolhido");
    $("#p_empresa").val(d ? String(d.empresa) : (tela.empresas.length === 1 ? String(tela.empresas[0].codigo) : ""));
    $("#p_cliente").val(d ? d.cliente : ""); $("#p_cliente_nome").val(d ? `${d.cliente} - ${d.cliente_nome || ""}` : "");
    $("#p_vencimento").val(d ? d.vencimento : "");
    carregarTipos($("#p_empresa").val(), d ? d.tipo_recebimento : "");
    $("#btnGravarPlanilha").prop("disabled", !d).html(d ? '<i class="fas fa-save mr-1"></i> Gravar' : '<i class="fas fa-save mr-1"></i> Importar');
    $("#modal-planilha").modal("show");
}

function desenharConferencia() {
    const c = conferencia;
    $("#bloco_conferencia").removeClass("d-none");
    $("#resumo_importacao").html([
        indicador("Linhas", numero(c.resumo.linhas)), indicador("Pedidos", numero(c.resumo.pedidos)), indicador("Total", moeda(c.resumo.total)),
        indicador("Com erro", numero(c.resumo.erros), c.resumo.erros ? "corrija a planilha" : "", c.resumo.erros ? "text-danger" : ""),
        indicador("Com aviso", numero(c.resumo.avisos), c.resumo.avisos ? "confira" : "", c.resumo.avisos ? "text-warning" : ""),
    ].join(""));
    const ordenadas = [...c.linhas].sort((a, b) => (b.erros.length - a.erros.length) || (b.avisos.length - a.avisos.length) || (a.linha - b.linha));
    $("#grid-importacao tbody").html(ordenadas.map((l) => {
        const msgs = [...l.erros.map((m) => `<div class="text-danger small">${escapar(m)}</div>`), ...l.avisos.map((m) => `<div class="text-warning small">${escapar(m)}</div>`)].join("");
        return `<tr class="${l.erros.length ? "table-danger" : ""}"><td class="grid-numero">${l.linha}</td>
            <td class="text-wrap">${escapar(l.servico)}${l.servico_sax ? `<div class="grid-subtitulo">Maestria ERP ${l.servico_sax} - ${escapar(l.servico_nome)}</div>` : ""}</td>
            <td>${escapar(l.cidade)}${l.estado ? `/${escapar(l.estado)}` : ""}${l.ibge ? `<div class="grid-subtitulo">IBGE ${l.ibge}</div>` : ""}</td>
            <td class="text-nowrap">${escapar(l.pedido)} / ${escapar(l.item_pedido)}</td><td class="text-right">${moeda(l.valor)}</td>
            <td class="text-wrap small">${[l.centro_custo, l.projeto].filter(Boolean).map(escapar).join("<br>") || "—"}</td>
            <td class="text-wrap" style="min-width:200px">${l.erros.length ? '<span class="badge badge-danger">Erro</span>' : '<span class="badge badge-success">OK</span>'}${msgs}</td></tr>`;
    }).join(""));
    $("#btnGravarPlanilha").prop("disabled", c.resumo.erros > 0).html(`<i class="fas fa-save mr-1"></i> Importar${c.resumo.erros ? "" : ` ${numero(c.resumo.linhas)} itens`}`);
}

async function lerEConferir() {
    const arquivo = $("#arquivo")[0].files[0];
    if (!arquivo) return toastr["info"]("Escolha a planilha.");
    const dados = new FormData();
    dados.append("arquivo", arquivo);
    const $b = $("#btnConferir").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Lendo…');
    let r;
    try {
        r = await fetch(`${base()}/general/service_sheets/ler`, { method: "POST", body: dados, headers: { "X-Requested-With": "XMLHttpRequest" } });
        planilha = await r.json().catch(() => null);
    } finally {
        $b.prop("disabled", false).html('<i class="fas fa-tasks mr-1"></i> Conferir planilha');
    }
    if (!r.ok || !planilha) return Swal.fire({ icon: "warning", title: "Não foi possível ler a planilha", text: (planilha && planilha.message) || "Confira o arquivo." });
    const c = await api_requisicao("POST", "/planilha_servicos/previa", { linhas: planilha.linhas, numeros: planilha.numeros });
    if (!c.ok) {
        conferencia = null; $("#bloco_conferencia").addClass("d-none"); $("#btnGravarPlanilha").prop("disabled", true);
        return c.status === 422 ? Swal.fire({ icon: "warning", title: "Planilha fora do layout", text: c.mensagem }) : avisarErroApi(c, "Conferir a planilha");
    }
    conferencia = c.dados;
    if (conferencia.cliente && !$("#p_cliente").val()) { $("#p_cliente").val(conferencia.cliente.codigo); $("#p_cliente_nome").val(`${conferencia.cliente.codigo} - ${conferencia.cliente.nome}`); }
    desenharConferencia();
}

async function gravarPlanilha() {
    const cab = { empresa: $("#p_empresa").val(), cliente: $("#p_cliente").val(), tipo_recebimento: $("#p_tipo").val(), vencimento: $("#p_vencimento").val() };
    const faltam = [!cab.empresa && "a empresa", !cab.cliente && "o cliente", !cab.tipo_recebimento && "o tipo de recebimento", !cab.vencimento && "o vencimento"].filter(Boolean);
    if (faltam.length) { toastr["warning"](`Informe ${faltam.join(", ")}.`); return; }
    const corpo = editando ? cab : { ...cab, arquivo: planilha.arquivo, contrato: conferencia.contrato, nova_filial: conferencia.nova_filial, linhas: planilha.linhas, numeros: planilha.numeros };
    const $b = $("#btnGravarPlanilha").prop("disabled", true);
    const r = editando ? await api_requisicao("PUT", `/planilha_servicos/${editando.id}`, corpo) : await api_requisicao("POST", "/planilha_servicos/", corpo);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, editando ? "Alterar a planilha" : "Importar a planilha"); return; }
    toastr["success"](r.dados.message);
    $("#modal-planilha").modal("hide");
    tabela.ajax.reload(null, false);
    const id = editando ? editando.id : r.dados.id;
    if (id) previa.abrir(id);
}

// ---------------------------------------------------------------- tela

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-ps" class="table grid-padrao">
        <thead><tr><th>Código</th><th class="text-right">Planilha</th><th>Arquivo</th><th>Cliente</th><th>Vencimento</th><th class="text-right">Pedidos</th><th class="text-right">Total</th><th>Situação</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-ps").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, visible: false },
            { targets: 1, className: "text-right text-nowrap", responsivePriority: 1 },
            { targets: 2, responsivePriority: 5 },
            { targets: 3, responsivePriority: 2 },
            { targets: 4, className: "text-nowrap", responsivePriority: 6 },
            { targets: 5, className: "text-right", responsivePriority: 7 },
            { targets: 6, className: "text-right text-nowrap", responsivePriority: 4 },
            { targets: 7, className: "text-nowrap", responsivePriority: 3 },
        ],
        ajax: (data, callback) => {
            const meu = ++pedido;
            consultarApi("/planilha_servicos/", { ...lerFiltros(), offset: data.start, limit: data.length }).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); avisarErroApi(r, "Planilha de serviços"); return; }
                $("#resumo_filtros").text(`${numero(r.dados.total)} planilha(s)`);
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: r.dados.data.map((p) => [
                        p.id,
                        `<b>${p.id}</b><div class="grid-subtitulo">${escapar(dataBr(p.cadastro))}</div>`,
                        `<div class="grid-titulo">${escapar(p.arquivo_nome)}</div><div class="grid-subtitulo">${p.contrato ? `contrato ${escapar(p.contrato)} · ` : ""}${numero(p.itens)} itens${p.usuario_nome ? ` · ${escapar(p.usuario_nome)}` : ""}</div>`,
                        `<div class="grid-titulo">${escapar(p.cliente_nome || "")}</div><div class="grid-subtitulo">empresa ${p.empresa}${p.empresa_nome ? ` - ${escapar(p.empresa_nome)}` : ""}</div>`,
                        `${escapar(dataBr(p.vencimento))}<div class="grid-subtitulo">${escapar(p.tipo_recebimento_nome || "")}</div>`,
                        p.pedidos ? numero(p.pedidos) : "—",
                        moeda(p.total),
                        `${selo(p.situacao, p.situacao_nome)}${p.lote ? `<div class="grid-subtitulo">lote ${p.lote}</div>` : ""}`,
                    ]),
                });
            });
        },
    });
}

$(async function () {
    const op = await consultarApi("/planilha_servicos/opcoes");
    if (!op.ok) { avisarErroApi(op, "Planilha de serviços"); return; }
    tela = op.dados;
    if (!tela.disponivel) { $("#aviso_indisponivel").removeClass("d-none").text(tela.aviso); $("#btnImportar").prop("disabled", true); }
    $("#filtro_situacao").append(Object.entries(tela.situacoes).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#p_empresa").append(tela.empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome || "")}</option>`).join(""));
    const salvo = lerSalvo() || {};
    $("#filtro_texto").val(salvo.texto || ""); $("#filtro_situacao").val(salvo.situacao || "");
    criarTabela();
    previa = criarPainelDetalhe({
        chave: "planilha_servicos",
        carregar: async (id) => { const r = await consultarApi(`/planilha_servicos/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-ps", tabela: () => tabela, abrir: (id) => previa.abrir(id) });

    const recarregar = () => { guardar(); tabela.ajax.reload(); };
    $("#filtro_situacao").on("change", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $(document).on("click", ".btn-acao-ps", function () { executar(this.dataset.acao, this.dataset.id); });
    $("#btnImportar").on("click", () => abrirModal());
    $("#arquivo").on("change", function () { $(this).next(".custom-file-label").text(this.files[0] ? this.files[0].name : "Nenhum arquivo escolhido"); $("#bloco_conferencia").addClass("d-none"); $("#btnGravarPlanilha").prop("disabled", true); });
    $("#btnConferir").on("click", lerEConferir);
    $("#p_empresa").on("change", function () { carregarTipos(this.value); });
    $("#btnCliente").on("click", () => buscarCliente({ aoSelecionar: (c) => { $("#p_cliente").val(c.codigo); $("#p_cliente_nome").val(textoCliente(c)); } }));
    $("#btnGravarPlanilha").on("click", gravarPlanilha);
});
