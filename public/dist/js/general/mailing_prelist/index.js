import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Pré-Lista de Postagem de Objetos (GET/POST/PUT/DELETE /pre_lista_postagem), como o TFrmConsultaPLP do desktop:
 * filtros (busca, cadastro, situação e, em "Mais filtros", emissão da nota, fechamento, retorno do XML e ID de
 * fechamento), a lista, a prévia com as etiquetas e o cadastro (TFrmCadastroPLP): as etiquetas da pré-lista marcadas
 * e as disponíveis desmarcadas, marcar/desmarcar todas e retirar etiquetas da integração. O XML do PLP é baixado
 * quando existe; fechar nos Correios e pedir o XML ficam no SAX desktop.
 */

const CHAVE_FILTROS = "pre_lista_postagem_filtros";
const ORDENACOES = { 0: "codigo", 1: "cadastro", 3: "etiquetas" };
let tela = null;
let tabela = null;
let previa = null;
let cadastro = null; // { plp, etiquetas: [{ ..., marcada, daLista }] }

const selo = (r) => `<span class="selo-plp ${escapar(r.situacao)}">${escapar(r.situacao_nome)}</span>`;
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const situacoesMarcadas = () => $(".sit-plp:checked").toArray().map((c) => c.value).join(",");
const CAMPOS_DATA = ["de", "ate", "emissao_de", "emissao_ate", "fechamento_de", "fechamento_ate", "retorno_de", "retorno_ate"];

function lerFiltros() {
    const f = { texto: $("#filtro_texto").val().trim(), situacoes: situacoesMarcadas(), id_fechamento: $("#filtro_id_fechamento").val() };
    for (const c of CAMPOS_DATA) f[c] = $(`#filtro_${c}`).val();
    // As duas datas de cadastro limpas = todo o período (parâmetro vazio não chega à API, que usaria 30 dias)
    if (!f.de && !f.ate) f.sem_periodo = "S";
    return f;
}
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };

function descreverFiltros() {
    const f = lerFiltros();
    const periodo = (rotulo, de, ate) => (de || ate ? `${rotulo} ${de ? `de ${dataBr(de)}` : ""} ${ate ? `até ${dataBr(ate)}` : ""}`.trim() : "");
    const partes = [periodo("Cadastro", f.de, f.ate), periodo("Emissão da nota", f.emissao_de, f.emissao_ate), periodo("Fechamento", f.fechamento_de, f.fechamento_ate),
        periodo("Retorno do XML", f.retorno_de, f.retorno_ate)].filter(Boolean);
    if ($(".sit-plp:not(:checked)").length) partes.push(`Situação: ${$(".sit-plp:checked").toArray().map((c) => $(c).next("label").text()).join(", ")}`);
    if (f.id_fechamento) partes.push(`ID de fechamento ${f.id_fechamento}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ") || "Todas as pré-listas";
}

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    const itens = d.itens.map((e) => `<tr><td class="codigo-rastreio">${escapar(e.codigo)}</td><td>${escapar(e.nota_fiscal)}<div class="grid-subtitulo">${escapar(dataBr(e.emissao))}</div></td>
        <td class="text-wrap">${escapar(e.destinatario)}</td></tr>`).join("");
    return {
        titulo: `Pré-lista ${d.id} ${selo(d)}`,
        subtitulo: `${d.etiquetas} etiqueta${d.etiquetas === 1 ? "" : "s"} · cadastro ${escapar(dataBr(d.cadastro))}`,
        corpo: [
            bloco("Correios", [linha("Fechamento", escapar(dataBr(d.data_fechamento))), linha("ID de fechamento", d.id_fechamento ? escapar(d.id_fechamento) : ""),
                linha("Retorno do XML", escapar(dataBr(d.data_retorno))), d.situacao === "ABERTA" ? '<div class="small text-muted">Ainda não fechada nos Correios.</div>' : ""].join("")),
            bloco("Etiquetas", itens ? `<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr><th>Código</th><th>Nota</th><th>Destinatário</th></tr></thead><tbody>${itens}</tbody></table></div>`
                : '<div class="small text-muted">Sem etiquetas.</div>'),
        ].join(""),
        rodape: `
            ${d.pode_alterar ? `<button type="button" class="btn btn-primary btn-alterar" data-id="${d.id}"><i class="fas fa-pen mr-1"></i>Alterar etiquetas</button>` : ""}
            ${d.tem_xml ? `<a class="btn btn-light border" href="${base()}/general/mailing_prelist/xml/${d.id}"><i class="fas fa-file-code mr-1"></i>XML do PLP</a>` : ""}
            ${d.pode_alterar ? `<button type="button" class="btn btn-outline-danger btn-excluir" data-id="${d.id}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : ""}`,
    };
}

// ---------------------------------------------------------------- cadastro

function desenharEtiquetas() {
    const termo = $("#busca_etiqueta").val().trim().toUpperCase();
    const visiveis = cadastro.etiquetas.filter((e) => !termo || [e.codigo, e.nota_fiscal, e.destinatario].some((v) => String(v || "").toUpperCase().includes(termo)));
    $("#tabela-etiquetas tbody").html(visiveis.map((e) => `<tr data-id="${e.id}" class="${e.marcada ? "marcada" : ""}">
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marcar-etiqueta" id="etq_${e.id}" ${e.marcada ? "checked" : ""}>
            <label class="custom-control-label" for="etq_${e.id}"><span class="sr-only">Marcar ${escapar(e.codigo)}</span></label></div></td>
        <td class="codigo-rastreio">${escapar(e.codigo)}</td><td class="text-nowrap">${escapar(e.nota_fiscal)}</td><td class="text-nowrap">${escapar(dataBr(e.emissao))}</td>
        <td class="text-wrap">${escapar(e.destinatario)}</td><td>${escapar(e.servico)}</td><td class="text-right text-nowrap">${e.valor_declarado ? moeda(e.valor_declarado) : ""}</td>
        <td>${e.daLista ? '<span class="badge badge-light border">Nesta pré-lista</span>' : '<span class="badge badge-light border text-muted">Disponível</span>'}</td>
    </tr>`).join("") || '<tr><td colspan="8" class="text-center text-muted py-3">Nenhuma etiqueta.</td></tr>');
    const marcadas = cadastro.etiquetas.filter((e) => e.marcada).length;
    $("#resumo_etiquetas").text(`${marcadas} de ${cadastro.etiquetas.length} etiqueta(s) marcada(s)${termo ? ` · ${visiveis.length} na busca` : ""}`);
}

async function abrirCadastro(id = null) {
    const [rd, rp] = await Promise.all([consultarApi("/pre_lista_postagem/disponiveis"), id ? consultarApi(`/pre_lista_postagem/${id}`) : Promise.resolve({ ok: true, dados: null })]);
    if (!rd.ok) { avisarErroApi(rd, "Etiquetas disponíveis"); return; }
    if (!rp.ok) { avisarErroApi(rp, "Pré-lista"); return; }
    const plp = rp.dados;
    if (plp && !plp.pode_alterar) { Swal.fire({ icon: "info", title: "Pré-lista fechada", text: "A pré-lista já foi fechada nos Correios e não pode ser alterada." }); return; }
    cadastro = {
        plp,
        etiquetas: [...(plp ? plp.itens.map((e) => ({ ...e, marcada: true, daLista: true })) : []), ...rd.dados.data.map((e) => ({ ...e, marcada: false, daLista: false }))],
    };
    $("#titulo_plp").text(plp ? `Pré-lista ${plp.id}` : "Nova pré-lista");
    // "Retirar da integração" só na pré-lista nova, como o desktop
    $("#btnRetirar").toggleClass("d-none", Boolean(plp));
    $("#busca_etiqueta").val("");
    desenharEtiquetas();
    $("#modal-plp").modal("show");
}

async function gravar() {
    const etiquetas = cadastro.etiquetas.filter((e) => e.marcada).map((e) => e.id);
    if (!etiquetas.length) { Swal.fire({ icon: "info", title: "Pré-lista", text: "Nenhuma etiqueta de rastreio foi selecionada." }); return; }
    const $b = $("#btnGravar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando…');
    const r = cadastro.plp ? await api_requisicao("PUT", `/pre_lista_postagem/${cadastro.plp.id}`, { etiquetas }) : await api_requisicao("POST", "/pre_lista_postagem/", { etiquetas });
    $b.prop("disabled", false).html('<i class="fas fa-check mr-1"></i> Gravar');
    if (!r.ok) { avisarErroApi(r, "Gravar a pré-lista"); return; }
    $("#modal-plp").modal("hide");
    toastr["success"](r.dados.message);
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(r.dados.id);
}

async function retirar() {
    const marcadas = cadastro.etiquetas.filter((e) => e.marcada && !e.daLista);
    if (!marcadas.length) { toastr["info"]("Marque as etiquetas disponíveis que deseja retirar."); return; }
    const ok = await Swal.fire({
        icon: "warning", title: "Retirar da integração",
        html: `Retirar <b>${marcadas.length}</b> etiqueta(s) da integração com os Correios?<br><small>Elas deixam de aparecer para todas as pré-listas.</small>`,
        showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", "/pre_lista_postagem/integracao", { etiquetas: marcadas.map((e) => e.id) });
    if (!r.ok) { avisarErroApi(r, "Retirar da integração"); return; }
    toastr["success"](r.dados.message);
    const saiu = new Set(r.dados.etiquetas.map((e) => e.id));
    cadastro.etiquetas = cadastro.etiquetas.filter((e) => !saiu.has(e.id));
    desenharEtiquetas();
}

async function excluir(id) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir pré-lista", html: `Excluir a pré-lista <b>${id}</b>?<br><small>As etiquetas voltam a ficar disponíveis.</small>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/pre_lista_postagem/${id}`);
    if (!r.ok) { avisarErroApi(r, "Excluir a pré-lista"); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.ajax.reload(null, false);
}

// ---------------------------------------------------------------- lista

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-plp" class="table grid-padrao">
        <thead><tr><th class="text-right">Pré-lista</th><th>Cadastro</th><th>Etiquetas</th><th class="text-right">Qtde.</th><th>Situação</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-plp").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50, order: [[0, "desc"]],
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "text-right text-nowrap", responsivePriority: 1 },
            { targets: 1, className: "text-nowrap", responsivePriority: 4 },
            { targets: 2, orderable: false, responsivePriority: 2 },
            { targets: 3, className: "text-right", responsivePriority: 5 },
            { targets: 4, orderable: false, className: "text-nowrap", responsivePriority: 3 },
        ],
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (o && ORDENACOES[o.column]) params.ordem = JSON.stringify([{ campo: ORDENACOES[o.column], ordem: o.dir }]);
            const meu = ++pedido;
            consultarApi("/pre_lista_postagem/", params).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Pré-lista de postagem"); return; }
                const d = r.dados;
                $("#resumo_filtros").text(`${d.total.toLocaleString("pt-BR")} pré-lista${d.total === 1 ? "" : "s"}`);
                callback({
                    draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total,
                    data: d.data.map((p) => [
                        `<b>${p.id}</b>`, escapar(dataBr(p.cadastro)),
                        (p.resumo || []).map((e) => `<div><span class="codigo-rastreio">${escapar(e.codigo)}</span> <span class="grid-subtitulo">${escapar([e.nota_fiscal, e.destinatario].filter(Boolean).join(" · "))}</span></div>`).join("")
                            + (p.etiquetas > 3 ? `<div class="grid-subtitulo">e mais ${p.etiquetas - 3}</div>` : "") || '<span class="text-muted">Sem etiquetas</span>',
                        p.etiquetas, selo(p), p.id,
                    ]),
                });
            });
        },
    });
}

function montarFiltros(salvo) {
    $("#filtro_situacoes").html(Object.entries(tela.situacoes).map(([v, t]) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input sit-plp filtro-recarrega" id="sit_${v}" value="${v}" checked><label class="custom-control-label" for="sit_${v}">${escapar(t)}</label></div>`).join(""));
    const f = salvo || {};
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_id_fechamento").val(f.id_fechamento || "");
    for (const c of CAMPOS_DATA) $(`#filtro_${c}`).val(f[c] || "");
    if (!salvo) $("#filtro_de").val(tela.periodo.de);
    if (f.situacoes) { const m = f.situacoes.split(","); $(".sit-plp").each(function () { this.checked = m.includes(this.value); }); }
    if (f.id_fechamento || CAMPOS_DATA.slice(2).some((c) => f[c])) mostrarMaisFiltros(true);
}

function mostrarMaisFiltros(mostrar) {
    $(".mais-filtros").toggleClass("d-none", !mostrar);
    $("#btnMaisFiltros").attr("aria-expanded", String(mostrar)).find("span").text(mostrar ? "Menos filtros" : "Mais filtros");
}

function recarregar() {
    for (const [de, ate] of [["de", "ate"], ["emissao_de", "emissao_ate"], ["fechamento_de", "fechamento_ate"], ["retorno_de", "retorno_ate"]]) {
        if ($(`#filtro_${de}`).val() && $(`#filtro_${ate}`).val() && $(`#filtro_${de}`).val() > $(`#filtro_${ate}`).val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
    }
    if (!situacoesMarcadas()) { toastr["warning"]("Marque ao menos uma situação."); return; }
    guardar();
    tabela.ajax.reload();
}

$(async function () {
    const op = await consultarApi("/pre_lista_postagem/opcoes");
    if (!op.ok) { avisarErroApi(op, "Pré-lista de postagem"); return; }
    tela = op.dados;
    montarFiltros(lerSalvo());
    criarTabela();
    previa = criarPainelDetalhe({
        chave: "pre_lista_postagem",
        carregar: async (id) => { const r = await consultarApi(`/pre_lista_postagem/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-plp", tabela: () => tabela, abrir: (id) => previa.abrir(id), chaveLinha: (d) => d[5] });

    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnMaisFiltros").on("click", () => mostrarMaisFiltros($(".mais-filtros").first().hasClass("d-none")));
    $("#btnLimparFiltros").on("click", () => {
        try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* sem armazenamento */ }
        $("#filtro_texto, #filtro_id_fechamento").val("");
        for (const c of CAMPOS_DATA) $(`#filtro_${c}`).val("");
        $("#filtro_de").val(tela.periodo.de);
        $(".sit-plp").prop("checked", true);
        recarregar();
    });
    $("#btnNova").on("click", () => abrirCadastro());
    $(document).on("click", ".btn-alterar", function () { abrirCadastro(Number(this.dataset.id)); });
    $(document).on("click", ".btn-excluir", function () { excluir(Number(this.dataset.id)); });
    // Cadastro
    $("#tabela-etiquetas").on("click", "tbody tr[data-id]", function (e) {
        const etq = cadastro.etiquetas.find((x) => x.id === Number(this.dataset.id));
        if (!$(e.target).is("input")) etq.marcada = !etq.marcada; else etq.marcada = e.target.checked;
        desenharEtiquetas();
    });
    $("#btnMarcarTodas").on("click", () => { cadastro.etiquetas.forEach((e) => { e.marcada = true; }); desenharEtiquetas(); });
    $("#btnDesmarcarTodas").on("click", () => { cadastro.etiquetas.forEach((e) => { e.marcada = false; }); desenharEtiquetas(); });
    $("#busca_etiqueta").on("input", desenharEtiquetas);
    $("#btnGravar").on("click", gravar);
    $("#btnRetirar").on("click", retirar);
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACOES[coluna] || "codigo", direcao, descricao_filtros: descreverFiltros() });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        abrirExportacao({ url: `${base()}/general/mailing_prelist/exportar/${formato}?${params}`, formato, tabela, titulo: "Pré-listas de postagem" });
    });
});
