import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Configuração de Email (/gestao_vendas/modelos), como o TFRM_ConsultaConfiguracaoModelosEmail do desktop: filtros,
 * a lista, a prévia do texto e o cadastro (descrição, empresa, destinatário, formato e o texto com as tags dos dados da
 * empresa e do cliente; a prévia troca as tags por dados de exemplo).
 */

const API = "/gestao_vendas/modelos";
const CHAVE_FILTROS = "gestao_vendas_modelos_filtros";
let tela = null; // opções: empresas, tags, destinatarios, formatos, pode
let tabela = null;
let previa = null;
let editando = null;

const lerFiltros = () => ({ texto: $("#filtro_texto").val().trim(), destinatario: $("#filtro_destinatario").val(), empresa: $("#filtro_empresa").val() });
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };
const tag = (codigo, largura) => `»${codigo}[${String(Math.max(0, Math.min(999, Number(largura) || 0))).padStart(3, "0")}]`;
const radios = (nome, opcoes) => Object.entries(opcoes).map(([v, t]) => `<div class="custom-control custom-radio custom-control-inline">
    <input type="radio" class="custom-control-input" name="${nome}" id="${nome}_${v}" value="${v}"><label class="custom-control-label" for="${nome}_${v}">${escapar(t)}</label></div>`).join("");

// ---------------------------------------------------------------- prévia (painel)

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Modelo ${d.id} · ${escapar(tela.destinatarios[d.destinatario])} · ${escapar(tela.formatos[d.formato])}`,
        corpo: [
            bloco("Modelo", [linha("Empresa", `${d.empresa} - ${escapar(d.empresa_nome)}`), linha("Cadastro", escapar(dataBr(d.data_cadastro)))].join("")),
            bloco("Texto", `<div class="texto-modelo">${escapar(d.configuracao)}</div>`
                + (d.tags_sem_valor.length ? `<div class="small text-muted mt-1">Tags que ficam como estão no envio: ${d.tags_sem_valor.map(escapar).join(", ")}.</div>` : "")),
        ].join(""),
        rodape: `
            ${d.pode.alterar ? `<button type="button" class="btn btn-primary btn-alterar" data-id="${d.id}"><i class="fas fa-pen mr-1"></i>Alterar</button>` : ""}
            ${d.pode.excluir ? `<button type="button" class="btn btn-outline-danger btn-excluir" data-id="${d.id}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : ""}`,
    };
}

// ---------------------------------------------------------------- cadastro

function inserirTag(codigo) {
    const t = tag(codigo, $("#largura_tag").val());
    const el = document.getElementById("configuracao");
    const [ini, fim] = [el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length];
    el.value = el.value.slice(0, ini) + t + el.value.slice(fim);
    el.focus();
    el.setSelectionRange(ini + t.length, ini + t.length);
}

async function abrirCadastro(id = null) {
    editando = null;
    if (id) {
        const r = await consultarApi(`${API}/${id}`);
        if (!r.ok) { avisarErroApi(r, "Modelo de e-mail"); return; }
        editando = r.dados;
    }
    const m = editando || { descricao: "", empresa: (tela.empresas[0] || {}).codigo, destinatario: "C", formato: "M", configuracao: "" };
    $("#titulo_modelo").text(editando ? `Modelo ${editando.id}` : "Novo modelo de e-mail");
    $("#descricao").val(m.descricao);
    if (m.empresa && !tela.empresas.some((e) => e.codigo === m.empresa)) $("#empresa").append(`<option value="${m.empresa}">${m.empresa} - ${escapar(m.empresa_nome)}</option>`);
    $("#empresa").val(m.empresa);
    $(`#destinatario_${m.destinatario}`).prop("checked", true);
    $(`#formato_${m.formato}`).prop("checked", true);
    $("#configuracao").val(m.configuracao);
    $("#largura_tag").val(0);
    $('a[href="#aba-texto"]').tab("show");
    $("#modal-modelo").modal("show");
}

async function mostrarPrevia() {
    const r = await api_requisicao("POST", `${API}/previa`, { configuracao: $("#configuracao").val() });
    if (!r.ok) { avisarErroApi(r, "Prévia"); return; }
    const html = $("input[name=formato]:checked").val() === "H";
    $("#previa_texto").toggleClass("d-none", html).text(r.dados.texto);
    // HTML numa moldura isolada (sandbox sem scripts)
    $("#previa_html").toggleClass("d-none", !html).attr("srcdoc", html ? r.dados.texto : "");
}

async function gravar() {
    const corpo = {
        descricao: $("#descricao").val().trim(), empresa: Number($("#empresa").val()), destinatario: $("input[name=destinatario]:checked").val(),
        formato: $("input[name=formato]:checked").val(), configuracao: $("#configuracao").val(),
    };
    if (!corpo.descricao) { Swal.fire({ icon: "info", title: "Modelo de e-mail", text: "Favor preencher o campo da descrição!" }); return; }
    const $b = $("#btnGravar").prop("disabled", true);
    const r = editando ? await api_requisicao("PUT", `${API}/${editando.id}`, corpo) : await api_requisicao("POST", API, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Gravar o modelo"); return; }
    $("#modal-modelo").modal("hide");
    toastr["success"](r.dados.message);
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(r.dados.id);
}

async function excluir(id) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir modelo", html: `Excluir o modelo de e-mail <b>${id}</b>?`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `${API}/${id}`);
    if (!r.ok) { avisarErroApi(r, "Excluir o modelo"); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.ajax.reload(null, false);
}

// ---------------------------------------------------------------- lista

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-modelos" class="table grid-padrao">
        <thead><tr><th class="text-right">Código</th><th>Descrição</th><th>Empresa</th><th>Destinatário</th><th>Formato</th><th>Cadastro</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-modelos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "text-right text-nowrap", responsivePriority: 2 },
            { targets: 1, responsivePriority: 1 },
            { targets: [2, 3, 4, 5], className: "text-nowrap", responsivePriority: 3 },
        ],
        ajax: (data, callback) => {
            const meu = ++pedido;
            consultarApi(API, { ...lerFiltros(), offset: data.start, limit: data.length }).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Modelos de e-mail"); return; }
                const d = r.dados;
                $("#resumo_filtros").text(`${d.total.toLocaleString("pt-BR")} modelo${d.total === 1 ? "" : "s"}`);
                callback({
                    draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total,
                    data: d.data.map((m) => [`<b>${m.id}</b>`, escapar(m.descricao), `${m.empresa} - ${escapar(m.empresa_nome)}`, escapar(tela.destinatarios[m.destinatario]),
                        escapar(tela.formatos[m.formato]), escapar(dataBr(m.data_cadastro)), m.id]),
                });
            });
        },
    });
}

function montar(salvo) {
    const opcoesEmpresa = tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("");
    $("#filtro_empresa").append(opcoesEmpresa);
    $("#empresa").html(opcoesEmpresa);
    $("#filtro_destinatario").append(Object.entries(tela.destinatarios).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#destinatarios").html(radios("destinatario", tela.destinatarios));
    $("#formatos").html(radios("formato", tela.formatos));
    const grupos = { empresa: "Dados da empresa", cliente: "Dados do cliente/fornecedor", outros: "Outros" };
    $("#tags").html(Object.entries(grupos).map(([g, titulo]) => `<div class="small font-weight-bold mt-2 mb-1">${titulo}</div>
        <div class="list-group">${Object.entries(tela.tags[g] || {}).map(([c, t]) => `<button type="button" class="list-group-item list-group-item-action btn-tag" data-tag="${c}" title="Inserir a tag ${c}">
            <code>${c}</code> ${escapar(t)}</button>`).join("")}</div>`).join(""));
    const f = salvo || {};
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_destinatario").val(f.destinatario || "");
    $("#filtro_empresa").val(f.empresa || "");
}

function recarregar() {
    guardar();
    tabela.ajax.reload();
}

$(async function () {
    const op = await consultarApi(`${API}/opcoes`);
    if (!op.ok) { avisarErroApi(op, "Configuração de Email"); return; }
    tela = op.dados;
    montar(lerSalvo());
    criarTabela();
    previa = criarPainelDetalhe({
        chave: "gestao_vendas_modelos",
        carregar: async (id) => { const r = await consultarApi(`${API}/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-modelos", tabela: () => tabela, abrir: (id) => previa.abrir(id), chaveLinha: (d) => d[6] });

    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnLimparFiltros").on("click", () => { $("#filtro_texto").val(""); $("#filtro_destinatario, #filtro_empresa").val(""); recarregar(); });
    $("#btnNovo").on("click", function () { if (!$(this).is("[data-sem-permissao]")) abrirCadastro(); });
    $(document).on("click", ".btn-alterar", function () { abrirCadastro(Number(this.dataset.id)); });
    $(document).on("click", ".btn-excluir", function () { excluir(Number(this.dataset.id)); });
    $("#tags").on("click", ".btn-tag", function () { inserirTag(this.dataset.tag); });
    $("#link-previa").on("shown.bs.tab", mostrarPrevia);
    $("#btnGravar").on("click", gravar);
});
