import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Contábil e Escrita > Relatórios gerenciais > Posição do estoque inventariado (RelPosicaoInvent.pas do desktop, com as
 * correções do commit 23e3fe89d): saldo de cada produto até a data, a partir do último inventário encerrado da empresa
 * (GET /contabil_posicao_inventario, permissão 096.05). Filtros: empresa (só as liberadas), data, produto ou tipos de
 * produto, unidade do saldo, situação, estoque zerado e busca. A grid é paginada na API; a exportação traz tudo.
 */

const CHAVE_FILTROS = "contabil_posicao_inventario_filtros";
const ORDENS = { 0: "codigo", 3: "descricao", 6: "saldo" };
let opcoes = { empresas: [], tipos_produto: [], hoje: "" };
let tabela = null;
let ultimo = null; // cabeçalho da última consulta (inventário base, período, totais)
let casas = 2;

const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const quantidade = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

function tiposMarcados() {
    return $("#lista_tipos input:checked").map((_, el) => el.value).get();
}

function lerFiltros() {
    const filtros = {
        filial: $("#filtro_filial").val() || "",
        data: $("#filtro_data").val() || "",
        unidade: $("#filtro_unidade").val(),
        situacao: $("#filtro_situacao").val(),
        zerados: $("#filtro_zerados").val(),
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
    if (f.situacao !== "todas") partes.push(f.situacao === "negativo" ? "só negativos" : "só positivos");
    if (f.zerados === "S") partes.push("com estoque zerado");
    if (f.produto) partes.push(`produto ${escapar(f.produto)}`);
    else if (textoTipos() !== "todos") partes.push(`tipos: ${escapar(textoTipos())}`);
    if (f.texto) partes.push(`busca "${escapar(f.texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function mostrarCabecalho(dados) {
    ultimo = dados;
    if (!dados) {
        $("#pos_inventario, #pos_periodo, #pos_total, #pos_negativos").text("—");
        return;
    }
    $("#pos_inventario").html(dados.inventario
        ? `Inventário <span class="grid-numero">${escapar(dados.inventario.codigo)}</span><div class="grid-subtitulo">encerrado em ${dataBr(dados.inventario.data_final)}</div>`
        : '<span class="text-warning">Nenhum inventário encerrado antes da data</span><div class="grid-subtitulo">o saldo soma todos os movimentos até a data</div>');
    $("#pos_periodo").text(dados.periodo_texto || "—");
    $("#pos_total").text(numero(dados.total));
    $("#pos_negativos").html(dados.negativos ? `<span class="text-danger">${numero(dados.negativos)}</span>` : "0");
}

function alerta(texto) {
    $("#alerta_posicao").toggleClass("d-none", !texto).html(texto || "");
}

async function consultar(params) {
    const busca = new URLSearchParams(params);
    const resposta = await fetch(`${api_url}/contabil_posicao_inventario/?${busca.toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

function criarGrid() {
    $("#datatable-posicao").html(`
        <table id="datatable-posicao-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th>Código</th>
                    <th>Cód. de barras</th>
                    <th>Referência</th>
                    <th>Descrição do produto</th>
                    <th class="text-right">No inventário</th>
                    <th class="text-right">Movimento</th>
                    <th class="text-right">Saldo</th>
                    <th>Unid.</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-posicao-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [[3, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, responsivePriority: 2, className: "text-nowrap" },
            { targets: [1, 2], orderable: false, responsivePriority: 8 },
            { targets: 3, responsivePriority: 1 },
            { targets: [4, 5], orderable: false, responsivePriority: 6, className: "text-right text-nowrap" },
            { targets: 6, responsivePriority: 1, className: "text-right text-nowrap" },
            { targets: 7, orderable: false, responsivePriority: 3, className: "text-nowrap" },
        ],
        ajax: (data, callback) => {
            const filtros = lerFiltros();
            const faltando = pendencias(filtros);
            if (faltando.length) {
                alerta(`<strong>Para ver a posição:</strong> ${faltando.map(escapar).join(" ")}`);
                mostrarCabecalho(null);
                resumo(0);
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                return;
            }
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 3, dir: "asc" };
            consultar({
                ...filtros,
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENS[ordem.column] || "descricao", ordem: ordem.dir }]),
            }).then((r) => {
                if (!r.ok) {
                    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
                    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || "Não foi possível calcular a posição agora. Tente novamente.";
                    alerta(r.status === 403 ? texto : escapar(texto));
                    mostrarCabecalho(null);
                    resumo(0);
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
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
                        `<span class="grid-numero">${escapar(p.num_fabricante)}</span>`,
                        escapar(p.num_original),
                        `<div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">${escapar(p.tipo_nome)}</div>`,
                        `<span class="grid-numero">${quantidade(p.qtde_inventario)}</span>`,
                        `<span class="grid-numero${p.movimento < 0 ? " text-danger" : ""}">${quantidade(p.movimento)}</span>`,
                        `<strong class="grid-numero${p.saldo < 0 ? " text-danger" : ""}">${quantidade(p.saldo)}</strong>`,
                        p.unidade ? escapar(p.unidade) : '<span class="grid-subtitulo" title="Produto sem a unidade no cadastro">—</span>',
                    ]),
                });
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível calcular a posição do estoque. Tente novamente.");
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
    const ordem = tabela ? tabela.order()[0] : [3, "asc"];
    const params = new URLSearchParams({
        ...f,
        produto_texto: f.produto ? $("#filtro_produto_texto").text() : "",
        tipos_texto: f.produto ? "" : textoTipos(),
        ordem: ORDENS[ordem[0]] || "descricao",
        direcao: ordem[1] === "desc" ? "desc" : "asc",
    });
    abrirExportacao({
        url: `${window.base_url}/accounting/inventory_position/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Posição do estoque inventariado",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_data").val(opcoes.hoje || "");
    $("#filtro_unidade").val("entrada");
    $("#filtro_situacao").val("todas");
    $("#filtro_zerados").val("N");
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
    if (salvo.zerados) $("#filtro_zerados").val(salvo.zerados);
    $("#filtro_texto").val(salvo.texto || "");
    if (Array.isArray(salvo.tipos)) {
        $("#lista_tipos input").each((_, el) => $(el).prop("checked", salvo.tipos.includes(el.value)));
    }
    if (salvo.produto) mostrarProduto(salvo.produto, salvo.produto_texto || salvo.produto);
    atualizarQtdTipos();
}

async function carregarOpcoes() {
    const resposta = await fetch(`${api_url}/contabil_posicao_inventario/opcoes`, { headers }).catch(() => null);
    const dados = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !dados) {
        alerta(escapar((dados && dados.message) || "Não foi possível carregar as empresas. Recarregue a página."));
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
    $("#filtro_filial, #filtro_data, #filtro_unidade, #filtro_situacao, #filtro_zerados").on("change", recarregar);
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
        titulo: "Posição de um produto",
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

    criarGrid();
});
