import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { janela, tabela as tabelaHtml } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { menuAcoes, ligarAcoes, encerrarBalanco, estornarBalanco } from "./utils/acoes.js";
import { escapar, qtd, moeda, dataHoraBr, seloSituacao, barraProgresso, textoAlcance, diferencaHtml, base } from "./utils/comum.js";

/*
 * Tela do balanço: andamento (contados, recontados, divergências, previsão e colaboradores), os itens com saldo,
 * contagem, recontagem, separado e diferença (GET /balanco/:id/itens), zerar a contagem de um produto, resolver as
 * divergências entre contagem e recontagem, importar a contagem de uma planilha, encerrar, estornar, excluir,
 * relatórios e o histórico de alterações.
 */

const ID = $("#id").val();
const CHAVE = `balanco_${ID}_itens`;
let balanco = null;
let tabela = null;
const itens = new Map();

const card = (titulo, valor, detalhe = "") => `<div class="col-6 col-lg-3 mb-2"><div class="border rounded p-2 h-100"><div class="small text-muted">${titulo}</div>
    <div class="h5 mb-0">${valor}</div>${detalhe ? `<div class="small text-muted">${detalhe}</div>` : ""}</div></div>`;

async function carregar() {
    const r = await api_requisicao("GET", `/balanco/${ID}`);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível abrir o balanço");
        location.href = `${base()}/purchase/inventory_counts`;
        return;
    }
    balanco = r.dados;
    const b = balanco;
    const aberto = b.situacao !== "E";
    $("#balanco_subtitulo").text(`${b.setor} - ${b.setor_nome || ""} · ${textoAlcance(b)}`);
    $("#selos_balanco").html(`${seloSituacao(b)} ${Number(b.divergentes) ? `<span class="badge badge-warning ml-1">${qtd(b.divergentes, 0)} divergência(s)</span>` : ""}`);
    $("#cartoes_balanco").html([
        `<div class="col-12 col-lg-3 mb-2"><div class="border rounded p-2 h-100"><div class="small text-muted mb-1">Contados</div>${barraProgresso(b)}</div></div>`,
        card("Recontados", qtd(b.recontados, 0), Number(b.divergentes) ? `<span class="text-warning">${qtd(b.divergentes, 0)} diferente(s) da contagem</span>` : "sem divergência"),
        card(aberto ? "Aberto em" : "Encerrado em", dataHoraBr(aberto ? b.abertura : b.encerramento), aberto
            ? (b.previsao ? `previsão: ${dataHoraBr(b.previsao)}` : "sem previsão de encerramento")
            : `aberto em ${dataHoraBr(b.abertura)}`),
        card("Colaboradores", (b.colaboradores || []).length ? qtd(b.colaboradores.length, 0) : "—", (b.colaboradores || []).map((c) => escapar(c.nome)).join(", ") || "nenhum informado"),
        b.ver_custos ? card("Estoque na abertura", moeda(b.valor_foto), `contado até agora: ${moeda(b.valor_contado)}`) : "",
    ].join(""));
    $("#btn_contagem, #btn_recontagem, #btn_importar, #btn_editar, #btn_encerrar").toggleClass("d-none", !aberto);
    $("#btn_divergencias").toggleClass("d-none", !aberto || !Number(b.divergentes));
    $("#btn_estornar").toggleClass("d-none", aberto);
    $("#menu_mais_acoes").html(menuAcoes(b, { semAbrir: true }));
    return b;
}

/* ------------------------------------------------------------------ itens */

function produtoHtml(r) {
    const extras = [r.produto, r.referencia ? `Ref. ${escapar(r.referencia)}` : "", r.local ? `Local ${escapar(r.local)}` : "", r.ativo === "N" ? "inativo" : ""].filter(Boolean).join(" · ");
    const lotes = r.lotes ? (r.lotes.recontagem.length ? r.lotes.recontagem : r.lotes.contagem).filter((l) => l.quantidade > 0) : [];
    const textoLotes = lotes.length ? `<div class="grid-subtitulo"><i class="fas fa-tags mr-1"></i>${lotes.map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})`).join(", ")}</div>` : "";
    return `<div class="grid-titulo">${escapar(r.descricao)}${r.controla_lote === "S" ? ' <span class="badge badge-light border">lote/série</span>' : ""}</div><div class="grid-subtitulo">${extras}</div>${textoLotes}`;
}

function acoesItem(r) {
    if (!balanco || balanco.situacao === "E") return "";
    const botoes = [];
    if (Number(r.digit)) botoes.push(`<a class="dropdown-item" href="#" data-zerar="contagem" data-produto="${r.produto}"><i class="fas fa-eraser fa-fw mr-2 text-muted"></i>Zerar a contagem</a>`);
    if (Number(r.redigit)) botoes.push(`<a class="dropdown-item" href="#" data-zerar="recontagem" data-produto="${r.produto}"><i class="fas fa-eraser fa-fw mr-2 text-muted"></i>Zerar a recontagem</a>`);
    botoes.push(`<a class="dropdown-item" href="${base()}/purchase/inventory_counts/count/${ID}?produto=${r.produto}"><i class="fas fa-barcode fa-fw mr-2 text-muted"></i>Contar este produto</a>`);
    return `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false" aria-label="Ações do produto"><i class="fas fa-ellipsis-h"></i></button>
        <div class="dropdown-menu dropdown-menu-right">${botoes.join("")}</div></div>`;
}

function lerFiltros() {
    return { texto: $("#filtro_texto").val().trim(), situacao: $("#filtro_situacao").val() || "" };
}

function montarGrid(custos) {
    const cab = ["", "Produto", "Un.", "Saldo", "Contagem", "Recontagem", "Separado", "Diferença", ...(custos ? ["Valor"] : []), ""];
    $("#grid-itens").html(`<table id="datatable-itens-balanco" class="table grid-padrao"><thead><tr>${cab.map((c, i) => `<th${i >= 3 && i < cab.length - 1 ? ' class="text-right"' : ""}>${c}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    const ORDEM = { 1: "descricao", 3: "saldo", 4: "digit", 5: "redigit", 7: "diferenca" };
    const ultima = cab.length - 1;
    tabela = $("#datatable-itens-balanco").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            { targets: 1, responsivePriority: 1 },
            { targets: [2, 6], orderable: false },
            { targets: [3, 4, 5, 6, 7, ...(custos ? [8] : [])], className: "text-right text-nowrap" },
            { targets: 4, responsivePriority: 2 },
            { targets: 7, responsivePriority: 4 },
            ...(custos ? [{ targets: 8, orderable: false }] : []),
            { targets: ultima, orderable: false, className: "text-right", responsivePriority: 5 },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { offset: data.start, limit: data.length, ...lerFiltros() };
            if (o && ORDEM[o.column]) params.ordem = JSON.stringify([{ campo: ORDEM[o.column], ordem: o.dir }]);
            Object.keys(params).forEach((k) => { if (params[k] === "") delete params[k]; });
            try { sessionStorage.setItem(CHAVE, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ }
            api_get(`/balanco/${ID}/itens`, params)
                .then((r) => {
                    if (typeof r === "string") throw new Error(r);
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    itens.clear();
                    lista.forEach((x) => itens.set(String(x.produto), x));
                    callback({
                        draw: data.draw, recordsTotal: r.total, recordsFiltered: r.total,
                        data: lista.map((x) => [
                            x.produto, produtoHtml(x), escapar(x.unidade), `<span class="grid-numero">${qtd(x.saldo)}</span>`,
                            x.contado === "S" || Number(x.digit) ? `<span class="grid-numero">${qtd(x.digit)}</span>` : '<span class="grid-subtitulo">—</span>',
                            Number(x.redigit) ? `<span class="grid-numero${x.divergente === "S" ? " text-warning font-weight-bold" : ""}" title="${x.divergente === "S" ? "Diferente da contagem" : ""}">${qtd(x.redigit)}</span>` : '<span class="grid-subtitulo">—</span>',
                            Number(x.separado) ? `<span class="grid-numero">${qtd(x.separado)}</span>` : '<span class="grid-subtitulo">—</span>',
                            x.contado === "S" || Number(x.saldo) ? diferencaHtml(x.diferenca) : '<span class="grid-subtitulo">—</span>',
                            ...(custos ? [x.valor_diferenca ? `<span class="grid-numero ${x.valor_diferenca > 0 ? "text-success" : "text-danger"}">${moeda(x.valor_diferenca)}</span>` : '<span class="grid-subtitulo">—</span>'] : []),
                            acoesItem(x),
                        ]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr.error("Não foi possível carregar os itens do balanço. Tente novamente.");
                });
        },
    });
    tabela.on("draw", () => {
        const total = tabela.page.info().recordsDisplay;
        const f = lerFiltros();
        $("#resumo_itens").text(`${total.toLocaleString("pt-BR")} produto(s)${f.situacao ? " · " + $("#filtro_situacao option:selected").text().toLowerCase() : ""}${f.texto ? ` · "${f.texto}"` : ""}`);
    });
}

const recarregarItens = () => tabela && tabela.ajax.reload(null, false);
const recarregarTudo = async () => { await carregar(); recarregarItens(); };

/* ------------------------------------------------------------------ zerar e divergências */

async function zerar(produto, etapa) {
    const aviso = avisoPermissao(etapa);
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    const item = itens.get(String(produto)) || { descricao: produto };
    const c = await Swal.fire({
        icon: "question", title: `Zerar a ${etapa}?`, html: `${escapar(produto)} - ${escapar(item.descricao)}: a ${etapa} volta a zero (o produto conta como não ${etapa === "contagem" ? "contado" : "recontado"}).`,
        showCancelButton: true, confirmButtonText: "Zerar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/balanco/${ID}/contagem/${produto}?etapa=${etapa}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível zerar");
    toastr.success(r.dados.message);
    recarregarTudo();
}

/** Escolhe o que vale nas divergências: dos produtos marcados na grid ou de todos os divergentes. */
async function resolverDivergencias() {
    let produtos = tabela.column(0).checkboxes.selected().toArray().map(String).filter((p) => (itens.get(p) || {}).divergente === "S");
    let origem = "marcados";
    if (!produtos.length) {
        const r = await api_get(`/balanco/${ID}/itens`, { situacao: "divergentes", limit: -1 }).catch(() => null);
        produtos = r && Array.isArray(r.data) ? r.data.map((x) => String(x.produto)) : [];
        origem = "todos";
    }
    if (!produtos.length) return Swal.fire({ icon: "info", title: "Divergências", text: "Nenhum produto com a recontagem diferente da contagem." });
    const c = await Swal.fire({
        title: "Resolver divergências",
        html: `<p>${origem === "marcados" ? `${produtos.length} produto(s) marcado(s) na grid` : (produtos.length === 1 ? "O produto com a recontagem diferente da contagem" : `Os ${produtos.length} produtos com a recontagem diferente da contagem`)}: qual quantidade vale?</p>
            <p class="small text-muted mb-0">A escolhida é copiada para a outra (com os lotes). Para escolher produto a produto, mostre "Contagem ≠ recontagem", marque os produtos na grid e use este botão de novo.</p>`,
        showDenyButton: true, showCancelButton: true,
        confirmButtonText: "Vale a recontagem", denyButtonText: "Vale a contagem", cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f", denyButtonColor: "#6c757d",
    });
    if (c.isDismissed) return;
    const usar = c.isConfirmed ? "recontagem" : "contagem";
    const r = await api_requisicao("POST", `/balanco/${ID}/divergencias`, { produtos, usar });
    if (!r.ok) return avisarErroApi(r, "Não foi possível resolver as divergências");
    toastr.success(r.dados.message);
    tabela.column(0).checkboxes.deselectAll();
    recarregarTudo();
}

/* ------------------------------------------------------------------ importação */

async function importarPlanilha() {
    const podeContagem = !avisoPermissao("contagem");
    const podeRecontagem = !avisoPermissao("recontagem");
    if (!podeContagem && !podeRecontagem) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: avisoPermissao("contagem") });
    const $m = janela("Importar contagem de planilha", `Balanço ${escapar(ID)} · ${escapar(balanco.setor_nome || "")}`, "modal-lg");
    $m.find(".modal-body").html(`
        <p class="ajuda">Planilha XLSX, XLS, CSV ou TXT (de coletor) com uma coluna de código do produto (código, código de barras, referência ou outro código) e uma de quantidade. Com cabeçalho ("Código" e "Quantidade"), as colunas são achadas pelo nome; sem cabeçalho, vale a coluna A para o código e a B para a quantidade. Linhas do mesmo produto são somadas. Produtos com lote/série são contados pela tela de contagem.</p>
        <div class="form-row">
            <div class="form-group col-md-6"><label for="imp_arquivo" class="obrigatorio">Arquivo</label><input type="file" id="imp_arquivo" class="form-control-file" accept=".xlsx,.xls,.csv,.txt"></div>
            <div class="form-group col-6 col-md-3"><label for="imp_etapa">Lançar como</label><select id="imp_etapa" class="form-control">
                ${podeContagem ? '<option value="contagem">Contagem</option>' : ""}${podeRecontagem ? '<option value="recontagem">Recontagem</option>' : ""}</select></div>
            <div class="form-group col-6 col-md-3"><label for="imp_modo">Quantidade</label><select id="imp_modo" class="form-control">
                <option value="somar">Somar à já lançada</option><option value="substituir">Substituir a já lançada</option></select></div>
        </div>
        <div id="imp_previa"></div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-outline-primary" id="imp_ler"><i class="fas fa-search mr-1"></i> Conferir</button>
        <button type="button" class="btn btn-primary d-none" id="imp_gravar"><i class="fas fa-check mr-1"></i> Importar</button>`);
    let linhas = [];
    const corpo = (gravar) => ({ etapa: $("#imp_etapa").val(), modo: $("#imp_modo").val(), linhas, gravar });
    $m.find("#imp_arquivo, #imp_etapa, #imp_modo").on("change", () => { $("#imp_gravar").addClass("d-none"); $("#imp_previa").empty(); });
    $m.find("#imp_ler").on("click", async function () {
        const arquivo = $("#imp_arquivo")[0].files[0];
        if (!arquivo) return Swal.fire({ icon: "warning", title: "Arquivo", text: "Escolha a planilha da contagem." });
        const $b = $(this).prop("disabled", true);
        $("#imp_previa").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Lendo a planilha…</div>');
        const fd = new FormData();
        fd.append("arquivo", arquivo);
        const lida = await fetch(`${base()}/purchase/inventory_counts/importar/ler`, { method: "POST", body: fd, credentials: "same-origin" })
            .then(async (x) => ({ ok: x.ok, dados: await x.json().catch(() => ({})) })).catch(() => ({ ok: false, dados: {} }));
        if (!lida.ok) {
            $b.prop("disabled", false);
            $("#imp_previa").empty();
            return Swal.fire({ icon: "warning", title: "Planilha", html: lida.dados.message || "Não foi possível ler a planilha." });
        }
        linhas = lida.dados.linhas;
        const r = await api_requisicao("POST", `/balanco/${ID}/importar`, corpo(false));
        $b.prop("disabled", false);
        if (!r.ok) {
            $("#imp_previa").empty();
            return avisarErroApi(r, "Não foi possível conferir a planilha");
        }
        const d = r.dados;
        $("#imp_previa").html(`
            <div class="alert ${d.encontrados.length ? "alert-info" : "alert-warning"}">${linhas.length} linha(s) lida(s) (código na coluna ${lida.dados.colunas.codigo}, quantidade na ${lida.dados.colunas.quantidade}):
                <b>${d.encontrados.length}</b> produto(s) serão lançados${d.problemas.length ? `, <b>${d.problemas.length}</b> linha(s) ficam de fora` : ""}.</div>
            ${d.encontrados.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Produto</th>
                <th class="d-none d-md-table-cell">Linhas</th><th class="text-right d-none d-md-table-cell">Na planilha</th><th class="text-right d-none d-md-table-cell">Antes</th><th class="text-right">Depois</th></tr></thead><tbody>
                ${d.encontrados.slice(0, 300).map((e) => `<tr><td style="white-space:normal">${escapar(e.produto)} - ${escapar(e.descricao)}
                    <div class="small text-muted d-md-none">linha(s) ${e.linhas.join(", ")} · planilha ${qtd(e.quantidade)} · antes ${qtd(e.antes)}</div></td>
                <td class="d-none d-md-table-cell">${e.linhas.join(", ")}</td><td class="text-right d-none d-md-table-cell">${qtd(e.quantidade)}</td><td class="text-right d-none d-md-table-cell">${qtd(e.antes)}</td><td class="text-right"><b>${qtd(e.depois)}</b></td></tr>`).join("")}
                </tbody></table></div>` : '<p class="text-muted mb-0">Nenhum produto da planilha pode ser lançado.</p>'}
            ${d.problemas.length ? `<h6 class="mt-3">Linhas que ficam de fora</h6>${tabelaHtml([["Linha"], ["Código"], ["Motivo"]], d.problemas.slice(0, 300).map((p) => `<tr><td>${p.linha}</td><td>${escapar(p.codigo)}${p.descricao ? ` - ${escapar(p.descricao)}` : ""}</td><td>${escapar(p.motivo)}</td></tr>`), "")}` : ""}
            ${d.encontrados.length > 300 || d.problemas.length > 300 ? '<p class="small text-muted">As listas mostram até 300 linhas.</p>' : ""}`);
        $("#imp_gravar").toggleClass("d-none", !d.encontrados.length);
    });
    $m.find("#imp_gravar").on("click", async function () {
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Importando…');
        const r = await api_requisicao("POST", `/balanco/${ID}/importar`, corpo(true));
        if (!r.ok) {
            $b.prop("disabled", false).html('<i class="fas fa-check mr-1"></i> Importar');
            return avisarErroApi(r, "Não foi possível importar");
        }
        $m.modal("hide");
        await Swal.fire({ icon: "success", title: "Planilha importada", text: r.dados.message, confirmButtonColor: "#1e1d3f" });
        recarregarTudo();
    });
}

/* ------------------------------------------------------------------ previsão e colaboradores */

async function editar() {
    const r = await api_requisicao("GET", "/balanco/opcoes");
    if (!r.ok) return avisarErroApi(r, "Não foi possível carregar os colaboradores");
    const escolhidos = new Set((balanco.colaboradores || []).map((c) => String(c.codigo)));
    const [data, hora] = balanco.previsao ? String(balanco.previsao).split(" ") : ["", ""];
    const c = await Swal.fire({
        title: "Previsão e colaboradores",
        width: 600,
        html: `<div class="form-row text-left"><div class="col"><label class="small mb-1" for="ed_data">Previsão de encerramento</label><input type="date" id="ed_data" class="form-control" value="${escapar(data || "")}"></div>
            <div class="col"><label class="small mb-1" for="ed_hora">Hora</label><input type="time" id="ed_hora" class="form-control" value="${escapar((hora || "").slice(0, 5))}"></div></div>
            <label class="d-block text-left small mb-1 mt-2" for="ed_colab">Colaboradores</label>
            <select id="ed_colab" class="form-control" multiple size="8">${r.dados.colaboradores.map((x) => `<option value="${x.codigo}"${escolhidos.has(String(x.codigo)) ? " selected" : ""}>${escapar(x.nome)}</option>`).join("")}</select>
            <div class="small text-muted text-left">Ctrl (ou Cmd) + clique para marcar vários.</div>`,
        showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        preConfirm: () => ({ previsao_data: $("#ed_data").val(), previsao_hora: $("#ed_hora").val(), colaboradores: $("#ed_colab").val() || [] }),
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("PUT", `/balanco/${ID}`, c.value);
    if (!res.ok) return avisarErroApi(res, "Não foi possível salvar");
    toastr.success(res.dados.message);
    carregar();
}

$(async function () {
    const b = await carregar();
    if (!b) return;
    montarGrid(!!b.ver_custos);
    iniciarHistorico({ tabela: "balancos", registroId: ID });

    try {
        const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
        if (salvo) { $("#filtro_texto").val(salvo.texto || ""); $("#filtro_situacao").val(salvo.situacao || ""); }
    } catch (e) { /* sem armazenamento */ }
    const filtro = new URLSearchParams(location.search).get("mostrar");
    if (filtro) $("#filtro_situacao").val(filtro);

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregarItens, 350); });
    $("#filtro_situacao").on("change", recarregarItens);
    $("#btnLimparFiltros").on("click", () => { $("#filtro_texto").val(""); $("#filtro_situacao").val(""); recarregarItens(); });

    $("#grid-itens").on("click", "[data-zerar]", function (e) {
        e.preventDefault();
        zerar($(this).data("produto"), $(this).data("zerar"));
    });
    $("#btn_divergencias").on("click", resolverDivergencias);
    $("#btn_importar").on("click", importarPlanilha);
    $("#btn_editar").on("click", editar);
    $("#btn_encerrar").on("click", () => encerrarBalanco(ID, recarregarTudo));
    $("#btn_estornar").on("click", () => estornarBalanco(ID, recarregarTudo, balanco.estorno_impedido));
    ligarAcoes({
        registro: async () => balanco,
        aoMudar: recarregarTudo,
        aoExcluir: () => { location.href = `${base()}/purchase/inventory_counts`; },
    });
});
