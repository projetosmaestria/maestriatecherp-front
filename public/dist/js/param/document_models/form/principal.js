import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarColaborador, nomeColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarVenda, TELA_DO_TIPO } from "../../../helpers/buscas/venda.js";
import { buscarOrdemProducao } from "../../../helpers/buscas/ordem_producao.js";
import { previaPdf, baixarArquivoModelo, CHAVE_ARQUIVO } from "../../../helpers/documentos.js";
import { criarEditores, definirCatalogo, AREAS } from "./editor.js";

/*
 * Modelo de documento (criar, editar e visualizar): editor visual (Jodit) com o painel de variáveis e blocos prontos do
 * tipo (GET /documento_modelo/catalogo/:tipo), página (A4, margens, cabeçalho e rodapé), liberação por usuário, versões,
 * prévia em PDF pelo mesmo caminho da impressão (dados fictícios ou um registro real escolhido na busca, com as
 * permissões dele) e histórico. A API limpa o HTML e confere tudo de novo (422 com a lista, 403 com o caminho da 1034).
 * Origens do cadastro novo: ?copiar= (Duplicar), ?desktop= (modelo HTML do SAX desktop convertido, com os marcadores a
 * revisar) e ?arquivo=1 (arquivo .json lido na listagem).
 */

const TITULO_AREA = {
    conteudo: "Texto do documento. Use as variáveis do painel; tabelas com \"Repetir\" para itens, serviços e parcelas; \"Mostrar só se…\" para trechos que dependem dos dados.",
    cabecalho: "Repete no alto de todas as páginas (altura em Página). Bom lugar para a logomarca e os dados da empresa.",
    rodape: "Repete no pé de todas as páginas (altura em Página). Use Página › Número da página e Total de páginas.",
};
const base = () => window.base_url || "";
let modo = "create";
let original = null;
let alterado = false;
let ed = null;
let usuarios = [];
let origem = { origem: "web", origem_id: null };
let permissoes = {};

const tipo = () => $("#tipo").val();
const voltar = () => (location.href = `${base()}/param/document_models`);
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ------------------------------------------------------------------------------------------------ página

const CAMPOS_PAGINA = ["fonte_tamanho", "altura_cabecalho", "altura_rodape", "margem_superior", "margem_inferior", "margem_esquerda", "margem_direita"];
function definirPagina(p) {
    $("#pg_orientacao").val(p.orientacao || "retrato").trigger("change.segmentos");
    for (const c of CAMPOS_PAGINA) $(`#pg_${c}`).val(p[c]);
    ajustarFolha();
}
function lerPagina() {
    const p = { orientacao: $("#pg_orientacao").val() };
    for (const c of CAMPOS_PAGINA) p[c] = Number($(`#pg_${c}`).val()) || 0;
    return p;
}
function ajustarFolha() {
    if (!ed) return;
    const p = lerPagina();
    ed.largura(p.orientacao === "paisagem", { esquerda: p.margem_esquerda || 15, direita: p.margem_direita || 15 });
    $("#folha").css("--md-fonte", `${p.fonte_tamanho || 10}pt`);
}

// -------------------------------------------------------------------------------------------- catálogo

async function carregarCatalogo() {
    const c = await api_get(`/documento_modelo/catalogo/${tipo()}`).catch(() => null);
    if (!c || !c.grupos) { $("#painel_variaveis").html('<span class="text-danger">Não foi possível carregar as variáveis.</span>'); return null; }
    definirCatalogo(c);
    const leitura = modo === "view" ? " disabled" : "";
    $("#painel_variaveis").html(c.grupos.map((g) => `
        <details class="md-grupo" ${["Cliente", "Documento", "Empresa"].includes(g.grupo) ? "open" : ""}>
            <summary>${escapar(g.grupo)} <small>(${g.itens.length})</small></summary>
            ${g.ajuda ? `<p class="ajuda">${escapar(g.ajuda)}</p>` : ""}
            ${g.itens.map((v) => `<button type="button" class="md-var" data-variavel="${escapar(v.chave)}"${leitura}
                title="${escapar(v.descricao || v.rotulo)}${v.exemplo ? ` · ex.: ${escapar(v.exemplo)}` : ""}">
                <span>${escapar(v.rotulo)}</span>${v.exemplo ? `<small>${escapar(v.exemplo)}</small>` : ""}</button>`).join("")}
        </details>`).join(""));
    $("#painel_blocos").html(c.blocos.map((b) => `<button type="button" class="md-bloco" data-bloco="${escapar(b.chave)}"${leitura}>
        <i class="fas ${escapar(b.icone)} fa-fw mr-2"></i>${escapar(b.nome)}</button>`).join(""));
    $("#painel_blocos").data("blocos", c.blocos);
    if (modo === "create" && !original && !$("#descricao").data("pagina-definida")) definirPagina(c.pagina_padrao);
    return c;
}

function filtrarVariaveis() {
    const termo = String($("#busca_variavel").val() || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    $(".md-grupo").each(function () {
        let algum = false;
        $(this).find(".md-var").each(function () {
            const texto = `${$(this).text()} ${$(this).data("variavel")} ${$(this).closest(".md-grupo").find("summary").text()}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
            const mostra = !termo || texto.includes(termo);
            $(this).toggle(mostra);
            algum = algum || mostra;
        });
        $(this).toggle(algum);
        if (termo) this.open = algum;
    });
}

// ------------------------------------------------------------------------------------------- liberação

function desenharUsuarios() {
    const leitura = modo === "view";
    $("#lista_usuarios").html(usuarios.length
        ? usuarios.map((u) => `<span class="md-chip">${escapar(`${u.codigo} - ${u.nome}`)}${leitura ? "" : ` <button type="button" class="close" data-remover-usuario="${u.codigo}" aria-label="Tirar ${escapar(u.nome)}">&times;</button>`}</span>`).join("")
        : `<span class="text-muted">${$("#todos").is(":checked") ? "Todos os usuários podem usar." : "Nenhum usuário liberado: só supervisores usam este modelo."}</span>`);
}

// ---------------------------------------------------------------------------------------------- empresas

async function carregarEmpresas() {
    const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : (Array.isArray(r) ? r : []);
    $("#filial").append(lista.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.nome_reduz || e.razao_social || ""}`)}</option>`).join(""));
}

// --------------------------------------------------------------------------------------------- dados

function filialSelecionada() {
    const v = String($("#filial").val() || "").trim();
    if (!v || v === "0") return 0;
    return /^\d+$/.test(v) ? Number(v) : v;
}

function dados() {
    const d = {
        descricao: $("#descricao").val().trim(), tipo: tipo(), filial: filialSelecionada(),
        ativo: $("#ativo").is(":checked") ? "S" : "N", todos: $("#todos").is(":checked") ? "S" : "N", usuarios: usuarios.map((u) => u.codigo),
        pagina: lerPagina(), ...origem,
    };
    for (const a of AREAS) d[a] = ed.ler(a);
    return d;
}

function preencher(m, { copia = false } = {}) {
    if (m.tipo) $("#tipo").val(m.tipo);
    $("#descricao").val(copia ? `${m.descricao} (cópia)`.slice(0, 100) : m.descricao || "");
    if (m.filial !== undefined && !$(`#filial option[value="${m.filial}"]`).length) $("#filial").append(`<option value="${m.filial}">${escapar(`${m.filial} - ${m.empresa_nome || ""}`)}</option>`);
    $("#filial").val(String(m.filial || 0));
    $("#ativo").prop("checked", copia || m.ativo !== false);
    $("#todos").prop("checked", !!m.todos);
    usuarios = (m.usuarios_liberados || []).map((u) => ({ codigo: u.codigo, nome: u.nome }));
    if (m.pagina) { definirPagina(m.pagina); $("#descricao").data("pagina-definida", true); }
    $("#selo_padrao").toggleClass("d-none", copia || !m.padrao);
    desenharUsuarios();
}

function mostrarRevisao(r) {
    const pend = r.pendentes || [];
    const partes = [];
    if (r.traduzidos !== undefined) partes.push(`<b>Importado do SAX desktop:</b> ${r.traduzidos} marcador(es) viraram variáveis.`);
    if (pend.length) {
        partes.push(`<b>${pend.length} marcador(es) sem equivalente</b> estão em amarelo no texto e não saem no documento. Troque por uma variável do painel ou apague:`);
        partes.push(`<ul class="mb-1">${pend.map((p) => `<li><code>${escapar(p.marcador)}</code> ${escapar(p.rotulo)}${p.motivo ? ` — ${escapar(p.motivo)}` : ""}${p.vezes > 1 ? ` (${p.vezes} vezes)` : ""}</li>`).join("")}</ul>`);
    }
    for (const a of r.avisos || []) partes.push(`<div>${escapar(a)}</div>`);
    $("#aviso_revisao").toggleClass("d-none", !partes.length).html(partes.join(" "));
}

async function carregar(id, copia) {
    const r = await api_requisicao("GET", `/documento_modelo/${id}`);
    if (!r.ok || !r.dados || !r.dados.descricao) {
        await Swal.fire({ icon: "error", title: "Modelo não encontrado", text: r.mensagem || "" });
        voltar();
        return null;
    }
    original = r.dados;
    preencher(r.dados, { copia });
    return r.dados;
}

// ------------------------------------------------------------------------------------------------ prévia

function previa(registro = null) {
    const d = dados();
    if (!d.conteudo) return Swal.fire({ icon: "info", title: "Modelo vazio", text: "Escreva o texto do documento para ver a prévia." });
    previaPdf({ tipo: d.tipo, conteudo: d.conteudo, cabecalho: d.cabecalho, rodape: d.rodape, pagina: d.pagina, filial: d.filial, registro });
}

// Tipos sem registro (o termo do livro fiscal sai com os dados digitados na tela dele; o recibo, em Recebimentos): só a prévia fictícia
const SEM_REGISTRO = ["termo_livro_fiscal", "recibo_recebimento"];

function ajustarPrevias() {
    const sem = SEM_REGISTRO.includes(tipo());
    $("#btn_previa_registro").closest(".btn-group").find(".dropdown-toggle-split").toggleClass("d-none", sem);
}

async function previaRegistro() {
    if (SEM_REGISTRO.includes(tipo())) return previa();
    if (tipo() === "ordem_producao") {
        buscarOrdemProducao({ titulo: "Prévia com uma ordem de produção", situacao: "", aoSelecionar: (o) => previa(o.codigo) });
        return;
    }
    // Devolução de venda não tem listagem no Maestria ERP: o número é digitado (a API confere a visibilidade e o tipo)
    if (!TELA_DO_TIPO[tipo()]) {
        const r = await Swal.fire({
            title: `Prévia com um ${$("#tipo option:selected").text().toLowerCase()}`, input: "number", inputLabel: "Número do registro (como no SAX desktop)",
            inputAttributes: { min: 1, step: 1 }, showCancelButton: true, confirmButtonText: "Gerar prévia", cancelButtonText: "Voltar",
            inputValidator: (v) => (!/^\d+$/.test(String(v || "")) ? "Informe o número." : undefined),
        });
        if (r.isConfirmed) previa(Number(r.value));
        return;
    }
    buscarVenda({
        tela: TELA_DO_TIPO[tipo()],
        titulo: `Prévia com um ${$("#tipo option:selected").text().toLowerCase()}`,
        aoSelecionar: (r) => previa(r.codigo),
    });
}

// ------------------------------------------------------------------------------------------------ versões

async function carregarVersoes(id) {
    const r = await api_requisicao("GET", `/documento_modelo/${id}/versoes`);
    if (!r.ok) { $("#lista_versoes").html('<span class="text-muted">Não foi possível carregar as versões.</span>'); return; }
    const data = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 16)}` : "");
    const lista = r.dados.versoes || [];
    const podeRestaurar = modo !== "view" || permissoes.alterar;
    $("#lista_versoes").html(`<p class="mb-2">Versão atual: <b>${r.dados.atual.versao}</b>, gravada em ${data(r.dados.atual.atualizado_em)} por ${escapar(r.dados.atual.atualizado_por || "—")}.</p>`
        + (lista.length ? `<div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Versão</th><th>Gravada em</th><th>Por</th><th>Descrição</th><th></th></tr></thead><tbody>
            ${lista.map((v) => `<tr><td>${v.versao}</td><td>${data(v.gravado_em)}</td><td>${escapar(v.gravado_por || "")}</td><td>${escapar(v.descricao)}</td>
            <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-light border" data-versao-previa="${v.versao}"><i class="fas fa-file-pdf mr-1"></i>Prévia</button>
            ${podeRestaurar ? `<button type="button" class="btn btn-sm btn-outline-primary" data-versao-restaurar="${v.versao}"><i class="fas fa-undo mr-1"></i>Restaurar</button>` : ""}</td></tr>`).join("")}
            </tbody></table></div>` : '<p class="text-muted mb-0">Nenhuma versão anterior: o modelo ainda não foi alterado.</p>'));
}

// ------------------------------------------------------------------------------------------------ gravação

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    const d = dados();
    if (!d.descricao) { $("#descricao").addClass("is-invalid"); faltando.push("Descrição"); }
    if (!d.conteudo) faltando.push("Texto do documento");
    if ((d.cabecalho && !d.pagina.altura_cabecalho) || (d.rodape && !d.pagina.altura_rodape)) {
        faltando.push(`Altura do ${d.cabecalho && !d.pagina.altura_cabecalho ? "cabeçalho" : "rodapé"} em Página (com 0 ele não sai no PDF)`);
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` })
        .then(() => ($(".is-invalid").first().length ? $(".is-invalid").first().trigger("focus") : ed.focar()));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const d = dados();
    const pendentes = $(".md-editor .doc-revisar").length;
    if (pendentes) {
        const ok = await Swal.fire({ icon: "warning", title: "Marcadores a revisar", text: `Ainda há ${pendentes} marcador(es) do SAX desktop sem equivalente (em amarelo). Eles não saem no documento. Salvar assim mesmo?`, showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Revisar" });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/documento_modelo/${$("#id").val()}`, d) : await api_requisicao("POST", "/documento_modelo/", d);
    if (!r.ok) {
        $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros)) {
            return Swal.fire({ icon: "warning", title: "Não foi possível salvar o modelo", html: `<ul class="text-left mb-0">${r.dados.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
        }
        return avisarErroApi(r, "Não foi possível salvar o modelo");
    }
    alterado = false;
    try { sessionStorage.removeItem(CHAVE_ARQUIVO); } catch (e) { /* sem armazenamento */ }
    toastr["success"](modo === "edit" ? "Modelo atualizado." : "Modelo cadastrado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/param/document_models/view/${r.dados.codigo}`), 500);
}

// ------------------------------------------------------------------------------------------------ início

function abrirPainel(abrir) {
    $("#painel_variaveis_wrap").toggleClass("aberto", abrir);
    $("#fundo_painel").toggleClass("d-none", !abrir);
    $("#btn_painel").attr("aria-expanded", String(abrir));
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        const $tela = $(".tela");
        if ($tela.data("tipo")) $("#tipo").val($tela.data("tipo"));
        const t = await api_get("/documento_modelo/tipos").catch(() => ({ permissoes: {}, supervisor: false }));
        permissoes = t.permissoes || {};
        ed = criarEditores({ somenteLeitura: modo === "view", supervisor: !!t.supervisor && modo !== "view", aoAlterar: () => (alterado = true) });
        if (window.matchMedia("(max-width: 767.98px)").matches && modo !== "view") $("#aviso_celular").removeClass("d-none");
        await carregarEmpresas();

        let inicial = null;
        if (modo !== "create") {
            inicial = await carregar($("#id").val(), false);
            if (!inicial) return;
            iniciarHistorico({ tabela: "documento_modelo", registroId: $("#id").val() });
            carregarVersoes($("#id").val());
        } else if ($tela.data("copiar")) {
            inicial = await carregar($tela.data("copiar"), true);
            if (!inicial) return;
        } else if ($tela.data("desktop")) {
            const r = await api_requisicao("GET", `/documento_modelo/desktop/${$tela.data("desktop")}`);
            if (!r.ok) { await avisarErroApi(r, "Não foi possível importar o modelo do SAX desktop"); return voltar(); }
            inicial = r.dados;
            origem = { origem: "desktop", origem_id: r.dados.origem_id };
            preencher(r.dados);
            mostrarRevisao(r.dados);
        } else if ($tela.data("arquivo")) {
            try { inicial = JSON.parse(sessionStorage.getItem(CHAVE_ARQUIVO) || "null"); } catch (e) { inicial = null; }
            if (!inicial) { await Swal.fire({ icon: "warning", title: "Arquivo não encontrado", text: "Escolha o arquivo de novo em Importar > Arquivo do modelo." }); return voltar(); }
            origem = { origem: "arquivo", origem_id: null };
            preencher({ ...inicial, filial: 0, ativo: true });
        }
        ajustarPrevias();
        await carregarCatalogo();
        for (const a of AREAS) ed.definir(a, inicial ? inicial[a] : "");
        if (inicial && inicial.pendentes && !inicial.traduzidos) mostrarRevisao({ pendentes: inicial.pendentes });
        ajustarFolha();
        $("#ajuda_area").text(TITULO_AREA.conteudo);
        alterado = false;

        // Abas Documento / Cabeçalho / Rodapé
        $(".md-abas [data-area]").on("click", function () {
            const area = $(this).data("area");
            $(".md-abas [data-area]").removeClass("btn-primary").addClass("btn-outline-secondary").attr("aria-selected", "false");
            $(this).removeClass("btn-outline-secondary").addClass("btn-primary").attr("aria-selected", "true");
            ed.mostrar(area);
            $("#ajuda_area").text(TITULO_AREA[area]);
            const campo = area === "cabecalho" ? "#pg_altura_cabecalho" : area === "rodape" ? "#pg_altura_rodape" : null;
            if (campo && modo !== "view" && !Number($(campo).val())) {
                $(campo).val(area === "cabecalho" ? 25 : 12);
                toastr["info"](`A altura do ${area === "cabecalho" ? "cabeçalho" : "rodapé"} passou para ${$(campo).val()} mm (em Página).`);
            }
        });
        $(".md-painel-topo [data-painel]").on("click", function () {
            $(".md-painel-topo [data-painel]").removeClass("btn-primary").addClass("btn-outline-secondary");
            $(this).removeClass("btn-outline-secondary").addClass("btn-primary");
            $("[data-painel-corpo]").addClass("d-none").filter(`[data-painel-corpo="${$(this).data("painel")}"]`).removeClass("d-none");
        });
        $("#btn_painel").on("click", () => abrirPainel(!$("#painel_variaveis_wrap").hasClass("aberto")));
        $("#btn_fechar_painel, #fundo_painel").on("click", () => abrirPainel(false));
        $("#busca_variavel").on("input", filtrarVariaveis);
        $("#btn_previa_ficticia, #btn_previa_ficticia2").on("click", (e) => { e.preventDefault(); previa(); });
        $("#btn_previa_registro").on("click", (e) => { e.preventDefault(); previaRegistro(); });
        $("#lista_versoes").on("click", "[data-versao-previa]", async function () {
            const r = await api_requisicao("GET", `/documento_modelo/${$("#id").val()}/versoes/${$(this).data("versao-previa")}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível abrir a versão");
            previaPdf({ tipo: tipo(), conteudo: r.dados.conteudo, cabecalho: r.dados.cabecalho, rodape: r.dados.rodape, pagina: r.dados.pagina, filial: filialSelecionada() });
        });
        $("#lista_versoes").on("click", "[data-versao-restaurar]", async function () {
            const versao = $(this).data("versao-restaurar");
            const ok = await Swal.fire({ icon: "question", title: `Restaurar a versão ${versao}?`, text: "O texto, o cabeçalho, o rodapé e a página voltam a ser os dessa versão. A versão atual também fica guardada.", showCancelButton: true, confirmButtonText: "Restaurar", cancelButtonText: "Voltar" });
            if (!ok.isConfirmed) return;
            const r = await api_requisicao("POST", `/documento_modelo/${$("#id").val()}/versoes/${versao}/restaurar`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível restaurar a versão");
            toastr["success"](r.dados.message, "Sucesso");
            alterado = false;
            setTimeout(() => location.reload(), 600);
        });
        $("#btn_arquivo").on("click", () => original && baixarArquivoModelo(original));
        if (modo === "view") return;

        $("#painel_variaveis").on("mousedown", ".md-var", (e) => e.preventDefault());
        $("#painel_variaveis").on("click", ".md-var", function () { ed.inserirVariavel(String($(this).data("variavel"))); if (window.innerWidth < 1200) abrirPainel(false); });
        $("#painel_blocos").on("mousedown", ".md-bloco", (e) => e.preventDefault());
        $("#painel_blocos").on("click", ".md-bloco", function () {
            const b = ($("#painel_blocos").data("blocos") || []).find((x) => x.chave === $(this).data("bloco"));
            if (!b) return;
            if (b.area === "rodape" && ed.ativa() !== "rodape") $('.md-abas [data-area="rodape"]').trigger("click");
            ed.inserirBloco(b.html);
            if (window.innerWidth < 1200) abrirPainel(false);
        });
        $("#tipo").on("change", async () => { ajustarPrevias(); await carregarCatalogo(); for (const a of AREAS) ed.definir(a, ed.ler(a)); });
        $("#pg_orientacao, #secao_pagina input").on("change input", () => { ajustarFolha(); alterado = true; });
        $("#todos").on("change", desenharUsuarios);
        $("#btn_adicionar_usuario").on("click", () => buscarColaborador({
            titulo: "Liberar o modelo para o usuário",
            aoSelecionar: (r) => {
                if (!usuarios.some((u) => Number(u.codigo) === Number(r.codigo))) usuarios.push({ codigo: Number(r.codigo), nome: nomeColaborador(r) });
                alterado = true;
                desenharUsuarios();
            },
        }));
        $("#lista_usuarios").on("click", "[data-remover-usuario]", function () {
            const c = Number($(this).data("remover-usuario"));
            usuarios = usuarios.filter((u) => Number(u.codigo) !== c);
            alterado = true;
            desenharUsuarios();
        });
        $("#form-modelo").on("input change", "input, select", () => (alterado = true));
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
