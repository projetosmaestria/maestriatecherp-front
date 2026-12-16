import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, base, qtd, dataBr, janela } from "../../helpers/acoes_registro.js";
import { buscarProduto } from "../../helpers/buscas/produto.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Necessidade para produção (desktop _Shared/u_necessidadecompra.pas; módulo PPCP e permissão 060.01; cotação
 * com a 029.02; custos com a 009.11). A lista de produtos a produzir fica na sessão do navegador; "Calcular" pede à API
 * (/necessidade_producao) a explosão da engenharia e mostra as matérias-primas a comprar e os subprodutos a produzir
 * (grids no navegador: o resultado vem inteiro). As matérias-primas marcadas viram uma cotação de compra em aberto.
 */

const CHAVE = "necessidade_producao_lista";
const LIMITE_PRODUTOS = 100;

let opcoes = null;
let resultado = null;
let lista = [];               // [{ produto, descricao, unidade, quantidade }]
const marcadas = new Set();   // matérias-primas marcadas para a cotação
const grids = {};

const casas = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
const q = (v) => qtd(v, Math.max(casas(), 4));
const reais = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const numero = (t) => { const n = Number(String(t ?? "").trim().replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const decimal = (n) => String(Math.round(n * 1e7) / 1e7);

/* ---------------------------------------------------------------- lista de produtos */

function guardar() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify({ lista, setor: $("#np_setor").val() || "", descontar: $("#np_descontar").is(":checked") })); } catch (e) { /* sem armazenamento */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null"); } catch (e) { return null; } };

function desenharLista() {
    const $corpo = $("#np_produtos tbody");
    if (!lista.length) {
        $corpo.html('<tr class="np-sem-produtos"><td colspan="4">Nenhum produto na lista. Clique em <b>Adicionar produto</b>.</td></tr>');
        return;
    }
    $corpo.html(lista.map((p, i) => `<tr data-indice="${i}">
        <td><div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo grid-numero">${escapar(p.produto)}</div></td>
        <td class="text-nowrap">${escapar(p.unidade || "")}</td>
        <td class="text-right"><input type="text" inputmode="decimal" class="form-control form-control-sm np-qtd" value="${escapar(String(p.quantidade).replace(".", ","))}" aria-label="Quantidade a produzir de ${escapar(p.descricao)}"></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border np-remover" title="Tirar da lista" aria-label="Tirar ${escapar(p.descricao)} da lista"><i class="fas fa-times"></i></button></td>
    </tr>`).join(""));
}

function adicionar(p) {
    const codigo = Number(p.codigo);
    const existente = lista.find((x) => x.produto === codigo);
    if (existente) { toastr["info"](`${codigo} - ${p.descricao} já está na lista: ajuste a quantidade.`); return; }
    if (lista.length >= LIMITE_PRODUTOS) { toastr["warning"](`Informe até ${LIMITE_PRODUTOS} produtos a produzir.`); return; }
    lista.push({ produto: codigo, descricao: String(p.descricao || "").trim(), unidade: p.unidade || "", quantidade: 1 });
    desenharLista();
    guardar();
    $(`#np_produtos tr[data-indice="${lista.length - 1}"] .np-qtd`).trigger("focus").trigger("select");
}

/** O que falta para calcular, ou "". */
function problema() {
    if (!opcoes) return "As opções da tela não foram carregadas.";
    if (!lista.length) return "Adicione ao menos um produto a produzir.";
    const zerado = lista.find((p) => !(p.quantidade > 0));
    if (zerado) return `Informe a quantidade a produzir de ${zerado.produto} - ${zerado.descricao}.`;
    if (!$("#np_setor").val()) return "Escolha o setor de estoque.";
    return "";
}

const parametros = () => ({
    setor: $("#np_setor").val() || "",
    descontar: $("#np_descontar").is(":checked") ? "S" : "N",
    produtos: lista.map((p) => `${p.produto}:${decimal(p.quantidade)}`).join(","),
});

/* ---------------------------------------------------------------- cálculo */

async function calcular() {
    const falta = problema();
    if (falta) { toastr["warning"](falta); return; }
    const r = await api_requisicao("GET", `/necessidade_producao/?${new URLSearchParams(parametros())}`);
    if (!r.ok) {
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros)) {
            Swal.fire({ icon: "warning", title: "Revise a lista", html: `<ul class="text-left mb-0">${r.dados.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
        } else {
            avisarErroApi(r, "Não foi possível calcular a necessidade");
        }
        return;
    }
    resultado = r.dados;
    // Unidade base dos produtos da lista (a busca de produto nem sempre traz)
    const unidades = new Map((resultado.produtos || []).map((p) => [p.produto, p.unidade]));
    if (lista.some((p) => !p.unidade && unidades.get(p.produto))) {
        lista.forEach((p) => { p.unidade = p.unidade || unidades.get(p.produto) || ""; });
        desenharLista();
        guardar();
    }
    marcadas.clear();
    resultado.materias_primas.filter((i) => i.quantidade > 0).forEach((i) => marcadas.add(i.produto));
    mostrarResultado();
}

function mostrarResultado() {
    $("#np_vazio").addClass("d-none");
    $("#np_resultado").removeClass("d-none");
    const t = resultado.totais;
    const ctx = resultado.contexto || {};
    $("#np_avisos").html((resultado.avisos || []).map((a) => `<div class="alert alert-warning py-2 mb-2 small">${escapar(a)}</div>`).join(""));
    $("#np_totais").html([
        `<span>Setor: <b>${escapar(ctx.setor ? `${ctx.setor.codigo} - ${ctx.setor.nome}` : "")}</b></span>`,
        `<span>${ctx.descontar ? "Descontando o estoque real" : "Sem descontar o estoque"}</span>`,
        `<span>Matérias-primas a comprar: <b>${t.comprar.toLocaleString("pt-BR")}</b> de ${t.materias_primas.toLocaleString("pt-BR")}</span>`,
        `<span>Subprodutos a produzir: <b>${t.produzir.toLocaleString("pt-BR")}</b> de ${t.subprodutos.toLocaleString("pt-BR")}</span>`,
        ctx.ver_custos && t.custo_total !== null ? `<span title="Comprar × último custo">Custo estimado da compra: <b>R$ ${reais(t.custo_total)}</b></span>` : "",
    ].filter(Boolean).join(""));
    $("#np_qtd_mp").text(t.comprar);
    $("#np_qtd_sub").text(t.produzir);
    montarMateriasPrimas();
    montarSubprodutos();
}

/* ---------------------------------------------------------------- grids */

const celulaProduto = (o) => {
    const selo = o.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>';
    const origens = (o.origens || []).map((x) => `${x.produto} - ${x.descricao} (${q(x.quantidade)})`).join("; ");
    return `<div class="grid-titulo">${escapar(o.descricao)}${selo}</div>`
        + `<div class="grid-subtitulo">${[o.identificacao_1, `Código ${o.produto}`].filter(Boolean).map(escapar).join(" · ")}</div>`
        + (origens ? `<div class="np-origens" title="Produtos que usam este item e quanto cada um pede">Usado em: ${escapar(origens)}</div>` : "");
};
const celulaNumero = (v, destaque = false) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${destaque ? " font-weight-bold" : ""}">${q(v)}</span>`;
const celulaEstoque = (o) => `${celulaNumero(o.estoque)}${o.usado > 0 ? `<div class="grid-subtitulo">usa ${q(o.usado)}</div>` : ""}`;

function grid(chave, alvo, cols, linhas, ordem) {
    if (grids[chave]) { grids[chave].destroy(); grids[chave] = null; }
    const id = `np_tabela_${chave}`;
    $(alvo).html(`<table id="${id}" class="table grid-padrao w-100"><thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${c.rotulo}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    grids[chave] = $(`#${id}`).DataTable({
        data: linhas.map((o) => cols.map((c) => c.celula(o))),
        createdRow: (tr, _, i) => $(tr).attr("data-produto", linhas[i].produto),
        responsive: true,
        autoWidth: false,
        searching: true,
        ordering: false, // ordem da API (nível e descrição)
        pageLength: 50,
        lengthMenu: [[25, 50, 100, -1], [25, 50, 100, "Todos"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nada nesta lista." },
        sDom: "<'d-flex justify-content-end'f>rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 5 })),
        order: ordem || [],
    });
}

function montarMateriasPrimas() {
    const ctx = resultado.contexto || {};
    const numero_ = "text-right text-nowrap";
    const cols = [
        { rotulo: '<span class="sr-only">Marcar</span>', classe: "text-center", prioridade: 1, celula: (o) => (o.quantidade > 0
            ? `<input type="checkbox" class="np-marcar" value="${o.produto}"${marcadas.has(o.produto) ? " checked" : ""} aria-label="Marcar ${escapar(o.descricao)} para a cotação">` : "") },
        { rotulo: "Matéria-prima", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        { rotulo: "Unid.", classe: "text-nowrap", celula: (o) => escapar(o.unidade) },
        { rotulo: "Necessário", classe: numero_, prioridade: 3, celula: (o) => celulaNumero(o.necessario), titulo: "Soma do que todos os produtos acima pedem, com a perda" },
    ];
    if (ctx.descontar) cols.push({ rotulo: "Estoque real", classe: numero_, prioridade: 4, celula: celulaEstoque, titulo: "Estoque real do setor (o positivo é descontado)" });
    cols.push({ rotulo: "Comprar", classe: numero_, prioridade: 2, titulo: "Na unidade base; abaixo, na unidade de compra (padrão de entrada)",
        celula: (o) => `${celulaNumero(o.quantidade, true)}${o.compra ? `<div class="grid-subtitulo">${q(o.compra.quantidade)} ${escapar(o.compra.sigla)}</div>` : ""}` });
    if (ctx.ver_custos) cols.push({ rotulo: "Custo", classe: numero_, prioridade: 5, titulo: "Comprar × último custo", celula: (o) => `<span class="grid-numero">${reais(o.custo_total)}</span>` });
    const soComprar = $("#np_so_comprar").is(":checked");
    grid("mp", "#np_grid_mp", cols, resultado.materias_primas.filter((o) => !soComprar || o.quantidade > 0));
    contarMarcadas();
}

function montarSubprodutos() {
    const ctx = resultado.contexto || {};
    const numero_ = "text-right text-nowrap";
    const cols = [
        { rotulo: "Nível", classe: "text-center", celula: (o) => `<span class="grid-numero">${o.nivel}</span>`, titulo: "1 = componente direto dos produtos da lista" },
        { rotulo: "Subproduto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        { rotulo: "Unid.", classe: "text-nowrap", celula: (o) => escapar(o.unidade) },
        { rotulo: "Necessário", classe: numero_, prioridade: 3, celula: (o) => celulaNumero(o.necessario) },
    ];
    if (ctx.descontar) cols.push({ rotulo: "Estoque real", classe: numero_, prioridade: 4, celula: celulaEstoque });
    cols.push({ rotulo: "Produzir", classe: numero_, prioridade: 2, celula: (o) => celulaNumero(o.quantidade, true) });
    grid("sub", "#np_grid_sub", cols, resultado.subprodutos);
}

function contarMarcadas() {
    $("#np_marcadas").text(marcadas.size || "");
}

/* ---------------------------------------------------------------- cotação */

const campo = (id, rotulo, html, { obrigatorio = false, ajuda = "", classe = "col-12 col-md-6" } = {}) => `<div class="form-group ${classe}"><label for="${id}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>${html}${ajuda ? `<small class="ajuda">${ajuda}</small>` : ""}</div>`;
const daquiA = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); return d.toLocaleDateString("sv-SE"); };

async function gerarCotacao() {
    const aviso = avisoPermissao("cotacao");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" }); return; }
    const itens = resultado ? resultado.materias_primas.filter((i) => marcadas.has(i.produto) && i.quantidade > 0) : [];
    if (!itens.length) { Swal.fire({ icon: "info", title: "Nada marcado", text: "Marque as matérias-primas com quantidade a comprar." }); return; }
    const r = await api_requisicao("GET", `/necessidade_producao/fornecedores?produtos=${itens.map((i) => i.produto).join(",")}`);
    const sugeridos = r.ok && r.dados ? r.dados.data || [] : [];
    const setor = resultado.contexto.setor;

    const linhaForn = (f, marcado) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input np-cot-forn" id="np_cf_${f.fornecedor}" value="${f.fornecedor}"${marcado ? " checked" : ""}>
        <label class="custom-control-label" for="np_cf_${f.fornecedor}">${escapar(f.nome)} <span class="grid-subtitulo">${f.produtos ? `· atende ${plural(f.produtos, "produto", "produtos")}` : ""}${f.ult_compra ? ` · última compra ${dataBr(f.ult_compra)}` : ""}</span></label></div>`;
    const linhasItens = itens.map((i) => `<tr><td><div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo grid-numero">${escapar(i.produto)}</div></td>
        <td class="text-right text-nowrap"><span class="grid-numero">${q(i.compra ? i.compra.quantidade : i.quantidade)}</span> ${escapar(i.compra ? i.compra.sigla : i.unidade)}</td></tr>`).join("");
    const $m = janela("Gerar cotação de compra", `${plural(itens.length, "matéria-prima", "matérias-primas")} · setor ${escapar(setor.codigo)} - ${escapar(setor.nome)}${setor.empresa ? ` (${escapar(setor.empresa)})` : ""}`, "modal-lg");
    $m.find(".modal-body").html(`
        <div class="row">
            ${campo("np_cot_prazo", "Prazo para os fornecedores responderem", `<input type="datetime-local" id="np_cot_prazo" class="form-control" value="${daquiA(3)}T17:00">`, { obrigatorio: true })}
            ${campo("np_cot_obs", "Observação interna", `<input type="text" id="np_cot_obs" class="form-control" maxlength="150">`, { ajuda: "A origem (Necessidade para produção, data e seu nome) entra sozinha." })}
            ${campo("np_cot_msg", "Mensagem aos fornecedores", `<textarea id="np_cot_msg" class="form-control" rows="2" maxlength="2000"></textarea>`, { classe: "col-12" })}
        </div>
        <h6 class="mt-1">Fornecedores</h6>
        <div id="np_cot_fornecedores" class="mb-2">${sugeridos.length ? sugeridos.map((f, n) => linhaForn(f, n < 5)).join("") : '<p class="text-muted small mb-1">As matérias-primas não têm fornecedores no cadastro. Inclua ao menos um ou deixe para incluir na cotação.</p>'}</div>
        <button type="button" class="btn btn-sm btn-outline-secondary mb-3" id="np_cot_mais"><i class="fas fa-plus mr-1"></i>Incluir outro fornecedor</button>
        <p class="small text-muted mb-1">Quantidades na unidade de compra (padrão de entrada), arredondadas para cima. A empresa da cotação é a do setor.</p>
        <div class="table-responsive" style="max-height:38vh"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Matéria-prima</th><th class="text-right">Comprar</th></tr></thead><tbody>${linhasItens}</tbody></table></div>`);
    const $botao = $('<button type="button" class="btn btn-primary"><i class="fas fa-check mr-1"></i>Criar cotação</button>');
    $m.find(".modal-footer").prepend($botao).find("[data-dismiss=modal]").text("Cancelar");
    $m.on("click", "#np_cot_mais", () => buscarFornecedor({
        titulo: "Incluir fornecedor na cotação",
        aoSelecionar: (f) => {
            if ($(`#np_cf_${f.codigo}`).length) { $(`#np_cf_${f.codigo}`).prop("checked", true); return; }
            $("#np_cot_fornecedores").find("p.text-muted").remove();
            $("#np_cot_fornecedores").append(linhaForn({ fornecedor: f.codigo, nome: textoFornecedor(f) }, true));
        },
    }));
    $botao.on("click", async () => {
        $botao.prop("disabled", true);
        try {
            const resposta = await api_requisicao("POST", "/necessidade_producao/cotacao", {
                setor: setor.codigo, prazo_resposta: $("#np_cot_prazo").val(), observacoes: $("#np_cot_obs").val(), mensagem_fornecedor: $("#np_cot_msg").val(),
                fornecedores: $(".np-cot-forn:checked").map((_, el) => Number(el.value)).get(),
                itens: itens.map((i) => ({ produto: i.produto, quantidade: i.quantidade })),
            });
            if (!resposta.ok) {
                const erros = resposta.dados && Array.isArray(resposta.dados.erros) ? resposta.dados.erros : null;
                if (resposta.status === 422 && erros) Swal.fire({ icon: "warning", title: "Não foi possível criar a cotação", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
                else avisarErroApi(resposta, "Não foi possível criar a cotação");
                return;
            }
            $m.modal("hide");
            const codigo = resposta.dados && resposta.dados.codigo;
            Swal.fire({
                icon: "success", title: `Cotação ${escapar(codigo)} criada`, html: "A cotação está em aberto. Envie o link aos fornecedores pela tela da cotação.",
                showCancelButton: true, confirmButtonText: "Abrir a cotação", cancelButtonText: "Continuar aqui", confirmButtonColor: "#1e1d3f",
            }).then((x) => { if (x.isConfirmed) location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(codigo)}`; });
        } finally {
            $botao.prop("disabled", false);
        }
    });
}

/* ---------------------------------------------------------------- início */

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/necessidade_producao/opcoes");
    if (!r.ok) {
        // Sem o módulo PPCP ou sem a permissão: a tela fica só com o aviso da API
        $("#np_vazio").html(r.mensagem || "Não foi possível carregar as opções da tela.").addClass("text-danger");
        $("#form-necessidade-producao button, #form-necessidade-producao select, .btn-exportar").prop("disabled", true);
        return false;
    }
    opcoes = r.dados;
    $("#np_setor").html('<option value=""></option>' + opcoes.setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}${s.empresa ? ` (${escapar(s.empresa)})` : ""}</option>`).join(""))
        .select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $("#np_setor").data("placeholder"), allowClear: true });
    return true;
}

$(async function () {
    desenharLista();
    if (!(await carregarOpcoes())) return;
    const salvo = lerSalvo();
    if (salvo) {
        lista = Array.isArray(salvo.lista) ? salvo.lista.filter((p) => p && Number(p.produto)).slice(0, LIMITE_PRODUTOS) : [];
        $("#np_descontar").prop("checked", salvo.descontar !== false);
    }
    const setorSalvo = salvo && opcoes.setores.some((s) => String(s.codigo) === String(salvo.setor)) ? String(salvo.setor) : (opcoes.setores.length === 1 ? String(opcoes.setores[0].codigo) : "");
    $("#np_setor").val(setorSalvo || null).trigger("change.select2");
    desenharLista();

    $("#btnAdicionarProduto").on("click", () => buscarProduto({
        titulo: "Adicionar produto a produzir",
        detalhe: (p) => (lista.some((x) => x.produto === Number(p.codigo)) ? "Já está na lista" : ""),
        aoSelecionar: adicionar,
    }));
    $("#np_produtos").on("change", ".np-qtd", function () {
        const i = Number($(this).closest("tr").data("indice"));
        const valor = numero($(this).val());
        lista[i].quantidade = valor > 0 ? valor : 0;
        $(this).toggleClass("is-invalid", !(valor > 0));
        guardar();
    });
    $("#np_produtos").on("keydown", ".np-qtd", function (e) { if (e.key === "Enter") { $(this).trigger("change"); calcular(); } });
    $("#np_produtos").on("click", ".np-remover", function () {
        lista.splice(Number($(this).closest("tr").data("indice")), 1);
        desenharLista();
        guardar();
    });
    $("#btnLimparLista").on("click", () => { lista = []; desenharLista(); guardar(); });
    $("#np_setor, #np_descontar").on("change", guardar);
    $("#btnCalcular").on("click", () => { $(".np-qtd").trigger("change"); calcular(); });
    $("#np_so_comprar").on("change", () => resultado && montarMateriasPrimas());
    $("#np_grid_mp").on("change", ".np-marcar", function () {
        const codigo = Number(this.value);
        if (this.checked) marcadas.add(codigo); else marcadas.delete(codigo);
        contarMarcadas();
    });
    $("#btnGerarCotacao").on("click", gerarCotacao);
    // Grid escondida na aba ao ser montada: recalcula as larguras quando aparece
    $('a[data-toggle="tab"]').on("shown.bs.tab", () => Object.values(grids).forEach((g) => g && g.columns.adjust().responsive.recalc()));

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const falta = problema();
        if (falta) { toastr["warning"](falta); return; }
        $(".np-qtd").trigger("change");
        const formato = $(this).data("formato");
        abrirExportacao({ url: `${base()}/purchase/production_purchase_needs/exportar/${formato}?${new URLSearchParams(parametros())}`, formato, total: 1, titulo: "Necessidade para produção" });
    });
});
