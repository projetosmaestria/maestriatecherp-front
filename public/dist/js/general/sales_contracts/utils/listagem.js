import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { botaoMaisAcoes, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../../helpers/painel_detalhe.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { carregarResumo, desenharResumo, seloVigencia } from "./detalhe.js";
import { menuContrato, ligarAcoesContrato, reajustar, avisarBloqueados, carne, definirPedagogico } from "./acoes.js";

/*
 * Vendas > Contratos (cad_orca TIPO 4): listagem no padrão de telas sobre a API /pedidos_venda?tela=contratos.
 * Grid com as colunas escolhidas pelo usuário (GET /grid_preferencia/vendas_contratos), filtro avançado com todos os
 * campos do contrato (GET /pedidos_venda/filtros/contratos), prévia, Mais ações, reajuste em lote e exportação.
 */

const SITUACOES = {
    EA: ["Em aberto", "warning"], RE: ["Reprovado", "danger"], AI: ["Pedido", "success"], AP: ["Pedido parcial", "success"],
    FP: ["Faturado parcial", "info"], FI: ["Faturado", "primary"], BM: ["Baixado", "secondary"], CA: ["Cancelado", "secondary"],
};
const ASSINATURAS = { ENVIADO: ["Aguardando", "info"], ASSINADO: ["Assinado", "success"], RECUSADO: ["Recusado", "danger"], CANCELADO: ["Cancelada", "secondary"], ERRO: ["Erro", "danger"] };
const TELA_GRID = "vendas_contratos";
const CHAVE_FILTROS = "vendas_contratos_filtros";
const CHAVE_AVANCADO = "vendas_contratos_filtro_avancado";
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

/* ---------- colunas ---------- */

const DESENHOS = {
    numero_venda: (r) => `<div class="grid-titulo grid-numero">${escapar(r.codigo)}${r.contrato_pai ? ' <span class="badge badge-light border" title="Adendo">adendo</span>' : ""}</div><div class="grid-subtitulo text-nowrap">${dataBr(r.data_cadastro)}</div>`,
    cliente_contrato: (r) => {
        const nome = textoValido(r.cliente_nome) || `Cliente ${r.cliente_codigo}`;
        const sub = textoValido(r.responsavel_nome) ? `Resp.: ${r.responsavel_nome}` : [r.cliente_cidade, r.cliente_uf].filter(Boolean).join("/");
        return `<div class="grid-titulo">${escapar(nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    cliente: (r) => `<div class="grid-titulo">${escapar(textoValido(r.cliente_nome) || `Cliente ${r.cliente_codigo}`)}</div>`,
    vigencia: (r) => (r.fim_vigencia
        ? `<div class="text-nowrap">${dataBr(r.inicio_vigencia)} a ${dataBr(r.fim_vigencia)}</div><div>${seloVigencia(r)}</div>`
        : '<span class="grid-subtitulo">sem vigência</span>'),
    total: (r) => `<div class="grid-numero">${moeda(r.total_geral)}</div>`,
    situacao: (r, chaves) => {
        const [nome, cor] = SITUACOES[r.situacao] || [r.situacao_nome || r.situacao, "secondary"];
        const html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
        return !chaves.includes("status") && r.status_nome ? `${html}<div class="grid-subtitulo mt-1">${DESENHOS.status(r)}</div>` : html;
    },
    status: (r) => {
        if (!r.status_nome) return '<span class="grid-subtitulo">—</span>';
        const c = corStatus(r.status_cor);
        return `${c ? `<i class="fas fa-circle mr-1" style="color:${c}" aria-hidden="true"></i>` : ""}${escapar(r.status_nome)}`;
    },
    adendos: (r) => (r.adendos ? `<span class="badge badge-light border">${r.adendos}</span>` : '<span class="grid-subtitulo">—</span>'),
    assinatura: (r) => { const a = ASSINATURAS[r.assinatura_situacao]; return a ? `<span class="badge badge-${a[1]}">${a[0]}</span>` : '<span class="grid-subtitulo">—</span>'; },
    telefone: (r) => escapar(r.cliente_celular || r.cliente_telefone || ""),
};
const PRIORIDADE = { cliente: 1, numero: 4, vigencia: 5, situacao: 6, total_geral: 7, vendedor: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "total"]);

function celula(c, r, chaves) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, chaves);
    if (c.coluna === "vendedor") return `<span class="text-nowrap">${escapar(textoValido(r.vendedor_nome))}</span>`;
    return formatarValor(c, r[c.dado]);
}

/* ---------- filtros ---------- */

let filtroAvancado = null;
const CAMPOS = ["texto", "situacao", "vencimento", "filial", "vendedor", "cliente", "data_tipo", "data_inicio", "data_fim"];

function lerRapidos() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($(`#filtro_${c}`).val() ?? "").trim()));
    f.cliente_texto = $("#filtro_cliente_texto").val();
    return f;
}
function lerFiltros() {
    const f = lerRapidos();
    const a = filtroAvancado && filtroAvancado.definicao();
    if (a) f.avancado = JSON.stringify(a);
    return f;
}
function parametrosApi(f) {
    const p = { tela: "contratos", situacao: f.situacao };
    ["texto", "vencimento", "filial", "vendedor", "cliente", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (f[k]) p[k] = f[k]; });
    if (f.data_inicio || f.data_fim) p.data_tipo = f.data_tipo;
    return p;
}
function aplicar(f, padrao) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_situacao").val($(`#filtro_situacao option[value="${f.situacao}"]`).length ? f.situacao : padrao).trigger("change.segmentos");
    $("#filtro_vencimento").val(f.vencimento || "").trigger("change.segmentos");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_vendedor").val(f.vendedor || "");
    $("#filtro_cliente").val(f.cliente || "");
    $("#filtro_cliente_texto").val(f.cliente ? f.cliente_texto || f.cliente : "");
    $("#filtro_data_tipo").val(f.data_tipo || "cadastro");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
}
function resumo(total, valor) {
    const f = lerFiltros();
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    if (f.vencimento) partes.push($("#filtro_vencimento option:selected").text().toLowerCase());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.vendedor) partes.push(`vendedor ${$("#filtro_vendedor option:selected").text()}`);
    if (f.cliente) partes.push(`cliente ${f.cliente_texto}`);
    if (f.data_inicio || f.data_fim) partes.push(`${$("#filtro_data_tipo option:selected").text().toLowerCase()} ${f.data_inicio ? `de ${dataBr(f.data_inicio)}` : ""} ${f.data_fim ? `até ${dataBr(f.data_fim)}` : ""}`.trim());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "contrato" : "contratos"}${total ? ` · ${moeda(valor)}` : ""} · ${partes.join(" · ")}`);
}

async function carregarOpcoes() {
    const [empresas, vendedores, status] = await Promise.all([
        api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null),
        api_get("/colaborador/", { ativo: "S", limit: 500, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/status/", { situacao: "", limit: 200, offset: 0 }).catch(() => null),
    ]);
    const le = (x) => (x && Array.isArray(x.data) ? x.data : []);
    $("#filtro_filial").append(le(empresas).map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    if (le(empresas).length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
    $("#filtro_vendedor").append(le(vendedores).map((v) => $("<option>").val(v.codigo).text(v.nome || v.apelido)));
    return le(status).filter((s) => s.exibir_em_orcamentos !== "N" && s.situacao !== "False");
}

/* ---------- tela ---------- */

export function iniciarListagemContratos() {
    $(async function () {
        const padrao = String($(".tela").data("padrao"));
        let tabela = null;
        let ordenacao = {};
        let valorTotal = 0;
        const registros = new Map();
        let regras = { criar_titulos_ao_aprovar: false };
        let regrasVenda = { motivo_exclusao_reprovacao: false, duplicar_desabilitado: false };
        // Esperada antes da grid: os menus mudam com o módulo Pedagógico (autorizar, estornar e carnê)
        const lerRegras = api_requisicao("GET", "/pedidos_venda/contratos/parametros").then((r) => {
            if (r.ok && r.dados) regras = r.dados;
            definirPedagogico(regras.pedagogico);
            $("#btnCarne").toggleClass("d-none", !regras.pedagogico);
        }).catch(() => {});
        api_requisicao("GET", "/pedidos_venda/parametros").then((r) => { if (r.ok && r.dados) regrasVenda = r.dados; });

        const lerSessao = (k) => { try { return JSON.parse(sessionStorage.getItem(k) || "null"); } catch (e) { return null; } };
        const guardar = () => {
            try {
                sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerRapidos()));
                sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
            } catch (e) { /* armazenamento indisponível */ }
        };
        const recarregar = () => { guardar(); if (tabela) tabela.ajax.reload(); };

        filtroAvancado = criarFiltroAvancado({
            tela: TELA_GRID, catalogo: "/pedidos_venda/filtros/contratos", nomeSingular: "contrato", nomePlural: "contratos",
            painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
            contar: (definicao) => api_get("/pedidos_venda/", { ...parametrosApi(lerRapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
                .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
            aoAplicar: recarregar,
        });

        const [listaStatus, , colunasGrid] = await Promise.all([carregarOpcoes(), filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)), carregarColunasGrid(TELA_GRID), lerRegras]);
        const salvos = lerSessao(CHAVE_FILTROS);
        if (salvos) aplicar(salvos, padrao);

        const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
        const atualizarBotoes = () => {
            const n = selecionados().length;
            $("#btnRemover:not([data-sem-permissao])").prop("disabled", n === 0);
            $("#btnRemover").html(`<i class="fas fa-trash-alt mr-1"></i> Remover${n ? ` (${n})` : " selecionados"}`);
            $("#btnReajustar").html(`<i class="fas fa-percentage mr-1"></i> Reajustar${n ? ` (${n})` : ""}`);
            $("#btnCarne:not([data-sem-permissao])").prop("disabled", n === 0);
            $("#btnCarne").html(`<i class="fas fa-money-check mr-1"></i> Carnê${n ? ` (${n})` : ""}`);
        };

        const montarGrid = () => {
            if (tabela) tabela.destroy();
            const colunas = colunasEscolhidas(colunasGrid);
            const chaves = colunas.map((c) => c.coluna);
            ordenacao = {};
            colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
            $("#datatable-list-contratos").html(`
                <table id="datatable-contratos" class="table grid-padrao">
                    <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
                    <tbody></tbody>
                </table>`);
            tabela = $("#datatable-contratos").DataTable({
                responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
                lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[1, "desc"]],
                language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum contrato encontrado", zeroRecords: "Nenhum contrato encontrado" },
                sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
                columnDefs: [
                    { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                    ...colunas.map((c, i) => ({
                        targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                        className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
                    })),
                    { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
                ],
                select: { style: "multi", selector: "td:first-child" },
                ajax: (data, callback) => {
                    const o = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
                    api_get("/pedidos_venda/", {
                        ...parametrosApi(lerFiltros()), offset: data.start, limit: data.length,
                        ordem: JSON.stringify([{ campo: ordenacao[o.column] || "codigo", ordem: o.dir }]), colunas: chaves.join(","),
                    }).then((resposta) => {
                        const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                        const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                        valorTotal = resposta ? parseFloat(resposta.valor_total) || 0 : 0;
                        callback({
                            draw: data.draw, recordsTotal: total, recordsFiltered: total,
                            data: lista.map((r) => {
                                registros.set(String(r.codigo), r);
                                const acoes = `<div class="btn-group"><a href="${base()}/sales/details_view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>${botaoMaisAcoes(menuContrato(r))}</div>`;
                                return [r.codigo, ...colunas.map((c) => celula(c, r, chaves)), acoes];
                            }),
                        });
                    }).catch(() => {
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        toastr["error"]("Não foi possível carregar os contratos. Tente novamente.");
                    });
                },
            });
            // A separação de produtos recarrega a grid global "table" ao salvar
            window.table = tabela;
            tabela.on("draw", () => resumo(tabela.page.info().recordsDisplay, valorTotal));
            tabela.on("select deselect draw", atualizarBotoes);
        };
        montarGrid();
        $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA_GRID, estado: colunasGrid, aoAplicar: montarGrid }));

        let temporizador = null;
        $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
        $("#filtro_situacao, #filtro_vencimento, #filtro_filial, #filtro_vendedor, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);
        $("#filtro_data_tipo").on("change", () => { if ($("#filtro_data_inicio").val() || $("#filtro_data_fim").val()) recarregar(); });
        const escolherCliente = () => buscarCliente({
            titulo: "Filtrar pelo cliente",
            aoSelecionar: (c) => { $("#filtro_cliente").val(c.codigo); $("#filtro_cliente_texto").val(textoCliente(c)); recarregar(); },
            aoLimpar: () => { $("#filtro_cliente").val(""); $("#filtro_cliente_texto").val(""); recarregar(); },
            temValor: () => !!$("#filtro_cliente").val(),
        });
        $("#btnFiltroCliente, #filtro_cliente_texto").on("click", escolherCliente);
        $("#btnLimparFiltros").on("click", () => { filtroAvancado.limpar(); aplicar({}, padrao); recarregar(); $("#filtro_texto").trigger("focus"); });

        const painel = criarPainelDetalhe({ chave: "vendas_contratos", carregar: carregarResumo, desenhar: desenharResumo });
        ligarPreviaGrid({ painel, container: "#datatable-list-contratos", grid: "#datatable-contratos", tabela: () => tabela, abrir: (codigo) => { location.href = `${base()}/sales/details_view/${codigo}`; } });
        const aposAcao = () => { tabela.ajax.reload(null, false); if (painel.aberto()) painel.abrir(painel.atual()); };
        ligarAcoesContrato({ regras: () => ({ ...regrasVenda, ...regras }), registro: (c) => registros.get(String(c)) || null, listaStatus: () => listaStatus, aoConcluir: aposAcao });

        $("#datatable-list-contratos").on("change", "#datatable-contratos input[type=checkbox]", () => setTimeout(atualizarBotoes));
        $("#btnRemover[data-sem-permissao]").prop("disabled", false);
        $("#btnReajustar").on("click", function () {
            if ($(this).is("[data-sem-permissao]")) return;
            reajustar(selecionados(), () => { tabela.column(0).checkboxes.deselectAll(); aposAcao(); });
        });
        $("#btnCarne").on("click", function () {
            if (!$(this).is("[data-sem-permissao]")) carne(selecionados());
        });
        $("#btnRemover").on("click", async function () {
            if ($(this).is("[data-sem-permissao]")) return;
            const ids = selecionados();
            if (!ids.length) return;
            const c = await Swal.fire({
                icon: "warning", title: "Remover selecionados",
                html: `Remover definitivamente ${ids.length === 1 ? `o contrato <b>${escapar(ids[0])}</b>` : `<b>${ids.length}</b> contratos`}, com itens, parcelas e os títulos em aberto? Contrato com título pago, adendo, renovação ou convertido em pedido não é excluído (use Cancelar contrato).`,
                showCancelButton: true, confirmButtonText: "Remover", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
                ...(regrasVenda.motivo_exclusao_reprovacao ? {
                    input: "textarea", inputLabel: "Motivo da exclusão", inputAttributes: { maxlength: 500 },
                    inputValidator: (v) => (String(v || "").trim().length < 10 ? "Informe o motivo, com pelo menos 10 caracteres." : undefined),
                } : {}),
            });
            if (!c.isConfirmed) return;
            const r = await api_requisicao("DELETE", `/pedidos_venda/${ids.join(",")}`, regrasVenda.motivo_exclusao_reprovacao ? { motivo: String(c.value || "").trim() } : null);
            if (!r.ok) {
                if (r.status === 409) return avisarBloqueados((r.dados && r.dados.bloqueados) || [], r.mensagem);
                return avisarErroApi(r, "Não foi possível remover");
            }
            toastr["success"](r.mensagem || "Removido.", "Sucesso");
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        });

        $(".btn-exportar").on("click", function (e) {
            e.preventDefault();
            const formato = $(this).data("formato");
            const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
            const f = lerFiltros();
            delete f.cliente_texto;
            const extras = { colunas: colunasGrid.atuais.join(",") };
            if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
            const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
            abrirExportacao({ url: `${base()}/general/sales_contracts/exportar/${formato}?${params}`, formato, tabela, titulo: "Contratos de venda" });
        });

        $("#filtro_texto").trigger("focus");
    });
}
