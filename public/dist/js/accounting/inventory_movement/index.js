import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { janela, tabela as tabelaHtml } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Relatórios gerenciais > Movimentação de produtos do inventário (RelMov_Inventario.pas do
 * desktop): para cada produto, a quantidade do último inventário encerrado da empresa antes da data, as entradas e as
 * saídas das notas do período que contam para o inventário e o saldo (GET /contabil_movimento_inventario, permissão
 * 096.05). "Notas" abre as notas do produto com o saldo nota a nota (GET /contabil_movimento_inventario/notas).
 * Filtros: empresa (só as liberadas), data, produto ou tipos, unidade, saldo, produtos sem movimento e busca. A grid é
 * paginada na API; a exportação traz todos os produtos com as notas.
 */

const CHAVE_FILTROS = "contabil_movimento_inventario_filtros";
const ORDENS = { 0: "codigo", 1: "descricao", 6: "saldo" };
let opcoes = { empresas: [], tipos_produto: [], hoje: "" };
let tabela = null;
let ultimo = null; // cabeçalho da última consulta (inventário base, período, totais)
let casas = 2;

const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const quantidade = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const moeda = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

function tiposMarcados() {
    return $("#lista_tipos input:checked").map((_, el) => el.value).get();
}

function lerFiltros() {
    const filtros = {
        filial: $("#filtro_filial").val() || "",
        data: $("#filtro_data").val() || "",
        unidade: $("#filtro_unidade").val(),
        situacao: $("#filtro_situacao").val(),
        sem_movimento: $("#filtro_sem_movimento").val(),
        texto: $("#filtro_texto").val().trim(),
    };
    if ($("#filtro_produto").val()) filtros.produto = $("#filtro_produto").val();
    else filtros.tipos = tiposMarcados().join(",");
    return filtros;
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data)) lista.push("Informe a data (movimentos até).");
    else if (opcoes.hoje && f.data > opcoes.hoje) lista.push("A data não pode ser posterior à data de hoje.");
    if (!f.produto && !f.tipos) lista.push("Marque ao menos um tipo de produto (ou escolha o produto).");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        ...lerFiltros(),
        tipos: tiposMarcados(),
        produto: $("#filtro_produto").val(),
        produto_texto: $("#filtro_produto").val() ? $("#filtro_produto_texto").text() : "",
    }));
}

function mostrarProduto(codigo, texto) {
    $("#filtro_produto").val(codigo || "");
    $("#filtro_produto_texto").text(codigo ? texto : "Todos os produtos dos tipos marcados").toggleClass("text-muted", !codigo);
    $("#filtro_produto_limpar").toggleClass("d-none", !codigo);
    // Com o produto escolhido, os tipos não valem (como o desktop)
    $("#btnTipos").prop("disabled", !!codigo);
}

function atualizarQtdTipos() {
    const marcados = tiposMarcados().length;
    const total = $("#lista_tipos input").length;
    $("#qtd_tipos").text(marcados === total ? "todos" : `${marcados}/${total}`);
}

function textoTipos() {
    const marcados = $("#lista_tipos input:checked");
    if (marcados.length === $("#lista_tipos input").length) return "todos";
    if (!marcados.length) return "nenhum";
    return marcados.map((_, el) => $(el).data("nome")).get().join(", ");
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(total)}</strong> ${total === 1 ? "produto" : "produtos"}`];
    const empresa = $("#filtro_filial option:selected").text();
    if (empresa) partes.push(escapar(empresa));
    if (f.data) partes.push(`até ${dataBr(f.data)}`);
    partes.push(escapar($("#filtro_unidade option:selected").text().toLowerCase()));
    if (f.situacao !== "todas") partes.push(f.situacao === "negativo" ? "só saldo negativo" : "só saldo positivo");
    if (f.sem_movimento === "S") partes.push("com os produtos sem movimento");
    if (f.produto) partes.push(`produto ${escapar(f.produto)}`);
    else if (textoTipos() !== "todos") partes.push(`tipos: ${escapar(textoTipos())}`);
    if (f.texto) partes.push(`busca "${escapar(f.texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function textoInventario(dados) {
    return dados.inventario
        ? `Inventário <span class="grid-numero">${escapar(dados.inventario.codigo)}</span><div class="grid-subtitulo">encerrado em ${dataBr(dados.inventario.data_final)}</div>`
        : '<span class="text-warning">Nenhum inventário encerrado antes da data</span><div class="grid-subtitulo">entram todas as notas até a data</div>';
}

function mostrarCabecalho(dados) {
    ultimo = dados;
    if (!dados) {
        $("#mov_inventario, #mov_periodo, #mov_total, #mov_negativos").text("—");
        return;
    }
    $("#mov_inventario").html(textoInventario(dados));
    $("#mov_periodo").text(dados.periodo_texto || "—");
    $("#mov_total").text(numero(dados.total));
    $("#mov_negativos").html(dados.negativos ? `<span class="text-danger">${numero(dados.negativos)}</span>` : "0");
}

function alerta(texto) {
    $("#alerta_movimento").toggleClass("d-none", !texto).html(texto || "");
}

async function consultar(caminho, params) {
    const resposta = await fetch(`${api_url}/contabil_movimento_inventario/${caminho}?${new URLSearchParams(params).toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

const saldoHtml = (v) => `<span class="grid-numero${v < 0 ? " text-danger" : ""}">${quantidade(v)}</span>`;

/** Janela com as notas do produto e o saldo nota a nota. */
async function abrirNotas(produto) {
    const f = lerFiltros();
    const $m = janela(`Notas do produto ${escapar(produto)}`, `Até ${dataBr(f.data)} · ${escapar($("#filtro_filial option:selected").text())}`);
    const r = await consultar("notas", { filial: f.filial, data: f.data, unidade: f.unidade, produto });
    if (!r.ok) {
        const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros.join(" ") : "";
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? (r.dados && r.dados.message) : escapar(erros || (r.dados && r.dados.message) || "Não foi possível carregar as notas. Tente novamente.")}</div>`);
        return;
    }
    const d = r.dados;
    const p = d.produto;
    $m.find(".modal-title").text(`${p.produto} - ${p.descricao}`);
    const linhas = [
        `<tr class="table-light"><td colspan="5"><strong>No inventário</strong> <span class="grid-subtitulo">${d.inventario ? `inventário ${escapar(d.inventario.codigo)}, encerrado em ${dataBr(d.inventario.data_final)}` : "sem inventário encerrado antes da data"}</span></td><td class="text-right">${p.custo_inventario ? moeda(p.custo_inventario) : "—"}</td><td class="text-right">${saldoHtml(p.qtde_inventario)}</td></tr>`,
        ...d.movimentos.map((m) => `<tr>
            <td class="text-nowrap">${dataBr(m.data)}</td>
            <td><div class="grid-titulo">NF ${escapar(m.numero_nf)}</div><div class="grid-subtitulo">série ${escapar(m.serie)} · CFOP ${escapar(m.cfop)}</div></td>
            <td><div>${escapar(m.transacao_nome)}</div><div class="grid-subtitulo">${escapar([m.ent_sai === "E" ? "Entrada" : "Saída", m.setor_nome || `Setor ${m.setor}`, m.responsavel].filter(Boolean).join(" · "))}</div></td>
            <td><div>${escapar(m.cli_for)}</div><div class="grid-subtitulo">${escapar(m.tipo_cli_for)}</div></td>
            <td class="text-right">${saldoHtml(m.quantidade)}</td>
            <td class="text-right">${moeda(m.custo_fiscal)}</td>
            <td class="text-right"><strong>${saldoHtml(m.saldo)}</strong></td>
        </tr>`),
        `<tr class="table-light"><td colspan="4"><strong>Saldo em ${dataBr(f.data)}</strong> <span class="grid-subtitulo">entradas ${quantidade(p.entradas)} · saídas ${quantidade(p.saidas)}${p.unidade ? ` · ${escapar(p.unidade)}` : ""}</span></td><td></td><td></td><td class="text-right"><strong>${saldoHtml(p.saldo)}</strong></td></tr>`,
    ];
    const aviso = d.movimentos_total > d.movimentos.length
        ? `<div class="alert alert-info">Mostrando as primeiras ${numero(d.movimentos.length)} de ${numero(d.movimentos_total)} notas. Exporte o relatório para ver todas.</div>` : "";
    $m.find(".modal-body").html(`${aviso}<div class="tela-resumo mb-2">${numero(d.movimentos_total)} nota(s) de ${escapar(d.periodo_texto)} · quantidades no ${escapar(d.unidade_nome.toLowerCase())}</div>
        ${tabelaHtml([["Data"], ["Nota"], ["Transação"], ["Cliente ou fornecedor"], ["Quantidade", true], ["Custo fiscal", true], ["Saldo", true]], linhas, "")}`);
}

function criarGrid() {
    $("#datatable-movimento").html(`
        <table id="datatable-movimento-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th>Código</th>
                    <th>Produto</th>
                    <th>Unid.</th>
                    <th class="text-right">No inventário</th>
                    <th class="text-right">Entradas</th>
                    <th class="text-right">Saídas</th>
                    <th class="text-right">Saldo</th>
                    <th class="text-right">Notas</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-movimento-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, responsivePriority: 3, className: "text-nowrap" },
            { targets: 1, responsivePriority: 1 },
            { targets: 2, orderable: false, responsivePriority: 6, className: "text-nowrap" },
            { targets: [3, 4, 5], orderable: false, responsivePriority: 5, className: "text-right text-nowrap" },
            { targets: 6, responsivePriority: 1, className: "text-right text-nowrap" },
            { targets: 7, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            const filtros = lerFiltros();
            const faltando = pendencias(filtros);
            if (faltando.length) {
                alerta(`<strong>Para ver a movimentação:</strong> ${faltando.map(escapar).join(" ")}`);
                mostrarCabecalho(null);
                resumo(0);
                vazio();
                return;
            }
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            consultar("", {
                ...filtros,
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENS[ordem.column] || "descricao", ordem: ordem.dir }]),
            }).then((r) => {
                if (!r.ok) {
                    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
                    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || "Não foi possível calcular a movimentação agora. Tente novamente.";
                    alerta(r.status === 403 ? texto : escapar(texto));
                    mostrarCabecalho(null);
                    resumo(0);
                    vazio();
                    return;
                }
                alerta("");
                casas = Number(r.dados.casas ?? 2);
                mostrarCabecalho(r.dados);
                resumo(r.dados.total);
                const linhas = Array.isArray(r.dados.data) ? r.dados.data : [];
                callback({
                    draw: data.draw,
                    recordsTotal: r.dados.total,
                    recordsFiltered: r.dados.total,
                    data: linhas.map((p) => [
                        `<span class="grid-numero">${escapar(p.produto)}</span>`,
                        `<div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">${escapar([p.tipo_nome, p.num_fabricante, p.num_original].filter(Boolean).join(" · "))}</div>`,
                        p.unidade ? escapar(p.unidade) : '<span class="grid-subtitulo" title="Produto sem a unidade no cadastro: quantidades na unidade base">—</span>',
                        saldoHtml(p.qtde_inventario),
                        `<span class="grid-numero text-success">${quantidade(p.entradas)}</span>`,
                        `<span class="grid-numero">${quantidade(p.saidas)}</span>`,
                        `<strong>${saldoHtml(p.saldo)}</strong>`,
                        p.notas
                            ? `<button type="button" class="btn btn-sm btn-light border btn-notas" data-produto="${escapar(p.produto)}" title="Ver as notas e o saldo nota a nota"><i class="fas fa-file-invoice mr-1"></i>${numero(p.notas)}</button>`
                            : '<span class="grid-subtitulo">nenhuma</span>',
                    ]),
                });
            }).catch(() => {
                vazio();
                toastr["error"]("Não foi possível calcular a movimentação. Tente novamente.");
            });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
}

function recarregar() {
    salvarFiltros();
    if (tabela) tabela.ajax.reload();
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    const ordem = tabela ? tabela.order()[0] : [1, "asc"];
    const params = new URLSearchParams({
        ...f,
        produto_texto: f.produto ? $("#filtro_produto_texto").text() : "",
        tipos_texto: f.produto ? "" : textoTipos(),
        ordem: ORDENS[ordem[0]] || "descricao",
        direcao: ordem[1] === "desc" ? "desc" : "asc",
    });
    abrirExportacao({
        url: `${window.base_url}/accounting/inventory_movement/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Movimentação de produtos do inventário",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_data").val(opcoes.hoje || "");
    $("#filtro_unidade").val("entrada");
    $("#filtro_situacao").val("todas");
    $("#filtro_sem_movimento").val("N");
    $("#filtro_texto").val("");
    $("#lista_tipos input").prop("checked", true);
    mostrarProduto("", "");
    atualizarQtdTipos();
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (salvo.data) $("#filtro_data").val(salvo.data);
    if (salvo.unidade) $("#filtro_unidade").val(salvo.unidade);
    if (salvo.situacao) $("#filtro_situacao").val(salvo.situacao);
    if (salvo.sem_movimento) $("#filtro_sem_movimento").val(salvo.sem_movimento);
    $("#filtro_texto").val(salvo.texto || "");
    if (Array.isArray(salvo.tipos)) {
        $("#lista_tipos input").each((_, el) => $(el).prop("checked", salvo.tipos.includes(el.value)));
    }
    if (salvo.produto) mostrarProduto(salvo.produto, salvo.produto_texto || salvo.produto);
    atualizarQtdTipos();
}

async function carregarOpcoes() {
    const resposta = await fetch(`${api_url}/contabil_movimento_inventario/opcoes`, { headers }).catch(() => null);
    const dados = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !dados) {
        alerta(resposta && resposta.status === 403 ? (dados && dados.message) : escapar((dados && dados.message) || "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = dados;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(dados.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    $("#lista_tipos").html((dados.tipos_produto || []).map((t) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input" id="tipo_${escapar(t.codigo)}" value="${escapar(t.codigo)}" data-nome="${escapar(t.nome)}" checked>
            <label class="custom-control-label" for="tipo_${escapar(t.codigo)}">${escapar(t.codigo)} - ${escapar(t.nome)}</label>
        </div>`).join(""));
    $("#filtro_data").attr("max", dados.hoje || "2099-12-31");
    return true;
}

$(async function () {
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = () => {
        clearTimeout(espera);
        espera = setTimeout(recarregar, 400);
    };
    $("#filtro_filial, #filtro_data, #filtro_unidade, #filtro_situacao, #filtro_sem_movimento").on("change", recarregar);
    $("#filtro_texto").on("input", comEspera);
    $("#lista_tipos").on("change", "input", () => {
        atualizarQtdTipos();
        comEspera();
    });
    // O menu dos tipos não fecha ao marcar
    $("#menu_tipos").on("click", (e) => e.stopPropagation());
    $("#tipos_todos").on("click", () => {
        $("#lista_tipos input").prop("checked", true);
        atualizarQtdTipos();
        recarregar();
    });
    $("#tipos_nenhum").on("click", () => {
        $("#lista_tipos input").prop("checked", false);
        atualizarQtdTipos();
        recarregar();
    });
    $("#filtro_produto_texto, #filtro_produto_buscar").on("click", () => buscarProduto({
        titulo: "Movimentação de um produto",
        params: {},
        temValor: () => !!$("#filtro_produto").val(),
        aoSelecionar: (p) => {
            mostrarProduto(p.codigo, textoProduto(p));
            recarregar();
        },
        aoLimpar: () => {
            mostrarProduto("", "");
            recarregar();
        },
    }));
    $("#filtro_produto_limpar").on("click", () => {
        mostrarProduto("", "");
        recarregar();
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $(document).on("click", ".btn-notas", function () {
        abrirNotas($(this).data("produto"));
    });

    criarGrid();
});
