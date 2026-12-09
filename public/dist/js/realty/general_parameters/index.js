import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarServico } from "../../helpers/buscas/servico.js";
import { buscarContaContabil, buscarHistoricoContabil } from "../../helpers/buscas/contabil.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Imobiliária > Parâmetros gerais (desktop: u_cadastroParametrosImobiliaria.pas): configuração por empresa, sem
 * listagem. Escolhida a empresa (só as liberadas; com "Exigir a empresa nos cadastros", vem a do login), a tela carrega
 * GET /parametros_imobiliaria/:filial e grava tudo de uma vez com PUT (serviços padrão, contas contábeis, opções e as
 * listas de históricos e de extras). Empresa sem parâmetros: a tela começa vazia e a gravação inclui.
 * Itens repetidos nas listas são avisados na hora (e a API confere de novo); erros da API mantêm os dados na tela.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (d) => (d && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const CHAVE_EMPRESA = "parametros_imobiliaria_filial";

let catalogo = null;
let filial = "";
let alterado = false;
const valores = {};          // vínculos da tela: id do campo -> { codigo, ... } ou null
let historicos = [];         // [{ servico, servico_nome, historico, historico_nome, cod_relacional, operacao }]
let extras = [];             // [{ servico, servico_nome, conta_debito: {...}, conta_credito: {...} }]

const marcarAlterado = () => { alterado = true; };

/* ---------------------------------------------------------------------------------------------------------------
 * Campo de vínculo (serviço, conta contábil ou histórico): texto, detalhe, botões de busca e de limpar
 * ------------------------------------------------------------------------------------------------------------- */

const TEXTO = {
    servico: (v) => (v ? `${v.codigo} - ${v.nome || v.descricao || ""}` : ""),
    conta: (v) => (v ? [v.cod_contabil, v.nome].filter(Boolean).join(" ") : ""),
    historico: (v) => (v ? `${v.codigo} - ${v.nome || ""}` : ""),
};
const DETALHE = {
    servico: (v) => (v && v.inexistente ? '<span class="text-danger">Serviço não encontrado no cadastro</span>' : v && v.ativo === "N" ? "Serviço inativo" : ""),
    conta: (v) => (v ? (v.inexistente ? '<span class="text-danger">Conta não encontrada no plano de contas</span>'
        : [`Reduzido ${escapar(v.codigo)}`, v.cod_relacional && v.cod_relacional !== "0" ? `Cód. relacional ${escapar(v.cod_relacional)}` : ""].filter(Boolean).join(" · ")) : ""),
    historico: (v) => (v && v.cod_relacional && v.cod_relacional !== "0" ? `Cód. relacional ${escapar(v.cod_relacional)}` : ""),
};
const PLACEHOLDER = { servico: "Nenhum serviço", conta: "Nenhuma conta", historico: "Nenhum histórico" };

function montarVinculo(container, id, tipo) {
    $(container).html(`
        <div class="input-group">
            <input type="text" id="${id}_texto" class="form-control" readonly placeholder="${PLACEHOLDER[tipo]}">
            <div class="input-group-append">
                <button type="button" class="btn btn-outline-secondary" data-buscar="${id}" data-tipo="${tipo}" title="Escolher"><i class="fas fa-search"></i></button>
                <button type="button" class="btn btn-outline-secondary d-none" data-limpar="${id}" title="Remover"><i class="fas fa-times"></i></button>
            </div>
        </div>
        <small class="ajuda d-block" id="${id}_detalhe"></small>`);
    $(container).attr("data-tipo-vinculo", tipo).attr("data-id-vinculo", id);
}

function mostrarVinculo(id, valor) {
    const tipo = $(`[data-id-vinculo="${id}"]`).attr("data-tipo-vinculo");
    valores[id] = valor && valor.codigo ? valor : null;
    $(`#${id}_texto`).val(TEXTO[tipo](valores[id]));
    $(`#${id}_detalhe`).html(DETALHE[tipo](valores[id]));
    $(`[data-limpar="${id}"]`).toggleClass("d-none", !valores[id]);
}

function abrirBuscaVinculo(id, tipo) {
    const comum = {
        temValor: () => !!valores[id],
        aoSelecionar: (r) => { mostrarVinculo(id, tipo === "servico" ? { codigo: r.codigo, nome: r.descricao || r.nome, ativo: r.ativo } : r); marcarAlterado(); },
        aoLimpar: () => { mostrarVinculo(id, null); marcarAlterado(); },
    };
    if (tipo === "servico") return buscarServico({ titulo: "Selecionar serviço", params: {}, ...comum });
    if (tipo === "conta") return buscarContaContabil({ titulo: "Selecionar conta contábil", ...comum });
    return buscarHistoricoContabil({ titulo: "Selecionar histórico contábil", ...comum });
}

/* ---------------------------------------------------------------------------------------------------------------
 * Montagem dos cards a partir do catálogo da API
 * ------------------------------------------------------------------------------------------------------------- */

function montarCampos() {
    $("#campos_servicos").html(catalogo.servicos.map((s) => `
        <div class="col-md-6 col-xl-3">
            <div class="form-group">
                <label>${escapar(s.rotulo)}</label>
                <div data-vinculo="servico_${s.chave}" data-tipo="servico"></div>
                <small class="ajuda d-block">${escapar(s.ajuda)}</small>
            </div>
        </div>`).join(""));
    $("#campos_contas").html(catalogo.grupos_contas.map((g) => `
        <div class="grupo-contas mb-3 pb-2 border-bottom">
            <h3 class="h6 mb-1">${escapar(g.titulo)}</h3>
            <p class="ajuda mb-2">${escapar(g.descricao)}</p>
            <div class="row">
                <div class="col-md-6"><div class="form-group"><label>${escapar(g.debito.rotulo)}</label><div data-vinculo="conta_${g.debito.chave}" data-tipo="conta"></div></div></div>
                <div class="col-md-6"><div class="form-group"><label>${escapar(g.credito.rotulo)}</label><div data-vinculo="conta_${g.credito.chave}" data-tipo="conta"></div></div></div>
            </div>
        </div>`).join(""));
    $("#campos_opcoes").html(catalogo.opcoes.map((o) => `
        <div class="form-group">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="opcao_${o.chave}">
                <label class="custom-control-label" for="opcao_${o.chave}">${escapar(o.rotulo)}</label>
            </div>
            <small class="ajuda d-block">${escapar(o.ajuda)}</small>
        </div>`).join(""));
    $("[data-vinculo]").each(function () { montarVinculo(this, $(this).data("vinculo"), $(this).data("tipo")); });
}

/* ---------------------------------------------------------------------------------------------------------------
 * Listas
 * ------------------------------------------------------------------------------------------------------------- */

const chaveHistorico = (h) => `${h.servico}|${h.historico}|${h.operacao}`;
const chaveExtra = (e) => `${e.servico}|${e.conta_debito && e.conta_debito.codigo}|${e.conta_credito && e.conta_credito.codigo}`;

function repetidos(lista, chave) {
    const vistos = new Set();
    return lista.map((x) => { const k = chave(x); const r = vistos.has(k); vistos.add(k); return r; });
}

function desenharHistoricos() {
    const rep = repetidos(historicos, chaveHistorico);
    $("#tabela_historicos tbody").html(historicos.length ? historicos.map((h, i) => `
        <tr${rep[i] ? ' class="table-warning"' : ""}>
            <td><div class="grid-titulo">${escapar(h.servico)} - ${escapar(h.servico_nome)}</div>${rep[i] ? '<div class="grid-subtitulo text-danger">Repetido: remova um dos dois</div>' : ""}</td>
            <td><span class="badge ${h.operacao === "B" ? "badge-info" : "badge-secondary"}">${h.operacao === "B" ? "Baixa" : "Provisão"}</span></td>
            <td><div>${escapar(h.historico)} - ${escapar(h.historico_nome)}</div>${h.cod_relacional ? `<div class="grid-subtitulo">Cód. relacional ${escapar(h.cod_relacional)}</div>` : ""}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-remover-historico="${i}" title="Remover"><i class="fas fa-trash-alt"></i></button></td>
        </tr>`).join("") : '<tr><td colspan="4" class="text-muted">Nenhum histórico por serviço.</td></tr>');
    $("#qtd_historicos").text(`· ${historicos.length} ${historicos.length === 1 ? "item" : "itens"}`);
}

const textoConta = (c) => (c ? `<div>${escapar([c.cod_contabil, c.nome].filter(Boolean).join(" ") || `Conta ${c.codigo}`)}</div>
    <div class="grid-subtitulo">${c.inexistente ? '<span class="text-danger">Não encontrada</span>' : `Reduzido ${escapar(c.codigo)}${c.cod_relacional && c.cod_relacional !== "0" ? ` · Ext. ${escapar(c.cod_relacional)}` : ""}`}</div>` : "—");

function desenharExtras() {
    const rep = repetidos(extras, chaveExtra);
    $("#tabela_extras tbody").html(extras.length ? extras.map((e, i) => `
        <tr${rep[i] ? ' class="table-warning"' : ""}>
            <td><div class="grid-titulo">${escapar(e.servico)} - ${escapar(e.servico_nome)}</div>${rep[i] ? '<div class="grid-subtitulo text-danger">Repetido: remova um dos dois</div>' : ""}</td>
            <td>${textoConta(e.conta_debito)}</td>
            <td>${textoConta(e.conta_credito)}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-remover-extra="${i}" title="Remover"><i class="fas fa-trash-alt"></i></button></td>
        </tr>`).join("") : '<tr><td colspan="4" class="text-muted">Nenhum serviço extra.</td></tr>');
    $("#qtd_extras").text(`· ${extras.length} ${extras.length === 1 ? "item" : "itens"}`);
}

function avisar(texto) {
    return Swal.fire({ icon: "info", title: "Atenção", html: texto, confirmButtonColor: "#1e1d3f" });
}

function adicionarHistorico() {
    const s = valores.hist_servico;
    const h = valores.hist_historico;
    const operacao = $("#hist_operacao").val();
    const faltam = [!s ? "o serviço" : "", !h ? "o histórico contábil" : ""].filter(Boolean);
    if (faltam.length) return avisar(`Informe ${faltam.join(" e ")}.`);
    const novo = { servico: s.codigo, servico_nome: s.nome || "", historico: h.codigo, historico_nome: h.nome || "", cod_relacional: h.cod_relacional || "", operacao };
    if (historicos.some((x) => chaveHistorico(x) === chaveHistorico(novo))) return avisar("Este serviço com este histórico e operação já está na lista.");
    historicos.push(novo);
    mostrarVinculo("hist_servico", null);
    mostrarVinculo("hist_historico", null);
    desenharHistoricos();
    marcarAlterado();
    return null;
}

function adicionarExtra() {
    const s = valores.extra_servico;
    const d = valores.extra_debito;
    const c = valores.extra_credito;
    const faltam = [!s ? "o serviço extra" : "", !d ? "a conta de débito" : "", !c ? "a conta de crédito" : ""].filter(Boolean);
    if (faltam.length) return avisar(`Informe ${faltam.join(", ").replace(/, ([^,]*)$/, " e $1")}.`);
    const novo = { servico: s.codigo, servico_nome: s.nome || "", conta_debito: d, conta_credito: c };
    if (extras.some((x) => chaveExtra(x) === chaveExtra(novo))) return avisar("Este serviço extra com essas contas já está na lista.");
    extras.push(novo);
    ["extra_servico", "extra_debito", "extra_credito"].forEach((id) => mostrarVinculo(id, null));
    desenharExtras();
    marcarAlterado();
    return null;
}

/* ---------------------------------------------------------------------------------------------------------------
 * Carregar e gravar
 * ------------------------------------------------------------------------------------------------------------- */

function recomecarHistorico() {
    const $secao = $("#secao_historico");
    $secao.off("show.bs.collapse");
    $secao.find(".historico-mais").off("click");
    $secao.find(".historico-lista").empty();
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    $secao.closest(".card").find(".historico-total").text("");
    iniciarHistorico({ tabela: "contabil_param_imobiliaria", registroId: filial });
    if ($secao.hasClass("show")) $secao.trigger("show.bs.collapse");
}

function preencher(p) {
    catalogo.servicos.forEach((s) => mostrarVinculo(`servico_${s.chave}`, p.servicos[s.chave]));
    catalogo.grupos_contas.forEach((g) => {
        mostrarVinculo(`conta_${g.debito.chave}`, p.contas[g.debito.chave]);
        mostrarVinculo(`conta_${g.credito.chave}`, p.contas[g.credito.chave]);
    });
    catalogo.opcoes.forEach((o) => $(`#opcao_${o.chave}`).prop("checked", p.opcoes[o.chave] === "S"));
    ["hist_servico", "hist_historico", "extra_servico", "extra_debito", "extra_credito"].forEach((id) => mostrarVinculo(id, null));
    historicos = p.historicos.map((h) => ({ ...h }));
    extras = p.extras.map((e) => ({ ...e }));
    desenharHistoricos();
    desenharExtras();
    $("#lote_exportacao").val(p.exportacao && p.exportacao.lote ? p.exportacao.lote : "—");
    $("#data_export_definitivo").val(dataBr(p.exportacao && p.exportacao.data_definitivo) || "—");
    const alteracao = dataBr(p.data_alteracao) || dataBr(p.data_cadastro);
    const repetidosGravados = p.historicos.some((h) => h.repetido) || p.extras.some((e) => e.repetido);
    $("#situacao_parametros").html(p.existe
        ? `<span class="badge badge-success">Parâmetros cadastrados</span>${alteracao ? ` <span class="text-muted">· última gravação em ${escapar(alteracao)}</span>` : ""}
            ${repetidosGravados ? '<div class="text-danger mt-1">Há itens repetidos nas listas (gravados antes): remova os marcados para gravar.</div>' : ""}`
        : '<span class="badge badge-warning">Empresa sem parâmetros</span> <span class="text-muted">· preencha e salve para incluir</span>');
    $("#conteudo_parametros").removeClass("d-none");
    $("#btn_salvar, #btn_cancelar").prop("disabled", false);
    alterado = false;
    recomecarHistorico();
}

async function carregar(codigo) {
    filial = String(codigo || "");
    try { sessionStorage.setItem(CHAVE_EMPRESA, filial); } catch (e) { /* armazenamento indisponível */ }
    if (!filial) {
        $("#conteudo_parametros").addClass("d-none");
        $("#situacao_parametros").html("");
        $("#btn_salvar, #btn_cancelar").prop("disabled", true);
        return;
    }
    const r = await api_requisicao("GET", `/parametros_imobiliaria/${encodeURIComponent(filial)}`);
    if (!r.ok) {
        $("#conteudo_parametros").addClass("d-none");
        $("#btn_salvar, #btn_cancelar").prop("disabled", true);
        avisarErroApi(r, "Não foi possível carregar os parâmetros");
        return;
    }
    preencher(r.dados);
}

function corpo() {
    const codigo = (id) => (valores[id] ? valores[id].codigo : 0);
    return {
        servicos: Object.fromEntries(catalogo.servicos.map((s) => [s.chave, codigo(`servico_${s.chave}`)])),
        contas: Object.fromEntries(catalogo.grupos_contas.flatMap((g) => [
            [g.debito.chave, codigo(`conta_${g.debito.chave}`)], [g.credito.chave, codigo(`conta_${g.credito.chave}`)],
        ])),
        opcoes: Object.fromEntries(catalogo.opcoes.map((o) => [o.chave, $(`#opcao_${o.chave}`).is(":checked") ? "S" : "N"])),
        historicos: historicos.map((h) => ({ servico: h.servico, historico: h.historico, operacao: h.operacao })),
        extras: extras.map((e) => ({ servico: e.servico, debito: e.conta_debito && e.conta_debito.codigo, credito: e.conta_credito && e.conta_credito.codigo })),
    };
}

async function salvar() {
    if (!filial) return avisar("Escolha a empresa.");
    const rh = repetidos(historicos, chaveHistorico).some(Boolean);
    const re = repetidos(extras, chaveExtra).some(Boolean);
    if (rh || re) {
        $(rh ? "#secao_historicos" : "#secao_extras").collapse("show");
        return avisar(`Há itens repetidos na lista de ${rh ? "históricos" : "serviços extras"}: remova os marcados antes de salvar.`);
    }
    const r = await api_requisicao("PUT", `/parametros_imobiliaria/${encodeURIComponent(filial)}`, corpo());
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível salvar os parâmetros");
        return null;
    }
    preencher(r.dados);
    toastr.success(r.dados.message || "Parâmetros gravados.");
    return null;
}

async function confirmarDescarte() {
    if (!alterado) return true;
    const r = await Swal.fire({
        icon: "warning", title: "Alterações não salvas", text: "As alterações feitas nos parâmetros desta empresa serão perdidas. Continuar?",
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return r.isConfirmed;
}

$(async function () {
    const r = await api_requisicao("GET", "/parametros_imobiliaria/opcoes");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível abrir os parâmetros");
        return;
    }
    catalogo = r.dados;
    catalogo.empresas.forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    montarCampos();

    // Empresa na URL (?filial=, vindo do Log de usuário), a do login ("Exigir a empresa") ou a última aberta
    const daUrl = new URLSearchParams(location.search).get("filial");
    let inicial = daUrl && catalogo.empresas.some((e) => String(e.filial) === daUrl) ? daUrl : (catalogo.filial_inicial ? String(catalogo.filial_inicial) : "");
    try {
        const salva = sessionStorage.getItem(CHAVE_EMPRESA);
        if (!inicial && salva && catalogo.empresas.some((e) => String(e.filial) === salva)) inicial = salva;
    } catch (e) { /* armazenamento indisponível */ }
    $("#filial").val(inicial);
    await carregar(inicial);

    $("#filial").on("change", async function () {
        const nova = $(this).val() || "";
        if (!(await confirmarDescarte())) { $(this).val(filial); return; }
        carregar(nova);
    });
    $(document).on("click", "[data-buscar]", function () { abrirBuscaVinculo($(this).data("buscar"), $(this).data("tipo")); });
    $(document).on("click", "[data-limpar]", function () { mostrarVinculo($(this).data("limpar"), null); marcarAlterado(); });
    $("#campos_opcoes").on("change", "input", marcarAlterado);
    $("#btn_adicionar_historico").on("click", adicionarHistorico);
    $("#btn_adicionar_extra").on("click", adicionarExtra);
    $("#tabela_historicos").on("click", "[data-remover-historico]", function () {
        historicos.splice(Number($(this).data("remover-historico")), 1);
        desenharHistoricos();
        marcarAlterado();
    });
    $("#tabela_extras").on("click", "[data-remover-extra]", function () {
        extras.splice(Number($(this).data("remover-extra")), 1);
        desenharExtras();
        marcarAlterado();
    });
    $("#btn_salvar").on("click", salvar);
    $("#btn_cancelar").on("click", async () => { if (await confirmarDescarte()) carregar(filial); });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
