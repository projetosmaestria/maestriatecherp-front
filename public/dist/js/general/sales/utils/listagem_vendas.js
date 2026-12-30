import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../../helpers/filtro_avancado.js";
import { executarAcao, alterarStatus } from "./acoes_vendas.js";
import { abrirFaturamento } from "./faturar_pedido.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../../helpers/painel_detalhe.js";
import { menuVenda, ligarAcoesVenda, definirRegrasMenu } from "./mais_acoes_vendas.js";
import { assinaturaAtiva } from "../../../helpers/assinatura_eletronica.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { carregarResumo, desenharResumo, definirTela } from "./detalhe_vendas.js";
import { abrirAtualizacaoValores } from "./atualizar_valores.js";

/*
 * Listagem comum de Vendas > Pedidos, Orçamentos e Ordens de serviço (API /pedidos_venda?tela=).
 * A view (general/sales/listagem_vendas.php) informa a tela e os avisos de permissão no container .tela;
 * as ações (aprovar, reprovar, estornar, cancelar, status) gravam pela API e recarregam a grid.
 * A grid é montada com as colunas escolhidas pelo usuário (GET /grid_preferencia/vendas_<tela>) e o filtro
 * avançado usa o catálogo de GET /pedidos_venda/filtros/<tela>.
 */

const SITUACOES = {
    EA: ["Em aberto", "warning"],
    RE: ["Reprovado", "danger"],
    AI: ["Aprovado", "success"],
    AP: ["Aprovado parcial", "success"],
    FP: ["Faturado parcial", "info"],
    FI: ["Faturado", "primary"],
    BM: ["Baixado", "secondary"],
    CA: ["Cancelado", "secondary"],
};

const base = () => window.base_url || "";
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Cor do status do desktop (inteiro BGR) -> #rrggbb
function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

function config() {
    const $tela = $(".tela");
    return {
        tela: $tela.data("tela"),
        rota: $tela.data("rota"),
        padrao: String($tela.data("padrao")),
        singular: $tela.data("singular"),
        plural: $tela.data("plural"),
    };
}

/* ---------- colunas ---------- */

function colunaNumero(r, tela) {
    const dias = r.dias_em_aberto > 0 ? ` · há ${r.dias_em_aberto} ${r.dias_em_aberto === 1 ? "dia" : "dias"}` : "";
    const origem = tela === "pedidos" && String(r.tipo) === "3" ? ' <span class="badge badge-light border">OS</span>' : "";
    const data = tela === "pedidos" && r.data_pedido ? dataBr(r.data_pedido) : dataBr(r.data_cadastro);
    // Destacado ("Destacar" do Mais ações): estrela ao lado do número e a linha realçada (createdRow)
    const destaque = r.destacar === "S" ? ' <i class="fas fa-star text-warning" title="Destacado" aria-label="Destacado"></i>' : "";
    return `<div class="grid-titulo grid-numero">${escapar(r.codigo)}${destaque}${origem}</div><div class="grid-subtitulo text-nowrap">${data}${dias}</div>`;
}

function colunaCliente(r) {
    const nome = textoValido(r.cliente_nome) || `Cliente ${r.cliente_codigo}`;
    const apelido = textoValido(r.cliente_apelido);
    const local = [r.cliente_cidade, r.cliente_uf].filter(Boolean).join("/");
    const sub = [apelido && !nome.toLowerCase().includes(apelido.toLowerCase()) ? apelido : "", local].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

function colunaTotal(r) {
    const partes = [r.itens ? `${r.itens} ${r.itens === 1 ? "item" : "itens"}` : "", r.servicos ? `${r.servicos} ${r.servicos === 1 ? "serviço" : "serviços"}` : ""].filter(Boolean);
    return `<div class="grid-numero">${moeda(r.total_geral)}</div>${partes.length ? `<div class="grid-subtitulo">${partes.join(" · ")}</div>` : ""}`;
}

function colunaStatus(r) {
    if (!r.status_nome) return '<span class="grid-subtitulo">—</span>';
    const c = corStatus(r.status_cor);
    return `${c ? `<i class="fas fa-circle mr-1" style="color:${c}" aria-hidden="true"></i>` : ""}${escapar(r.status_nome)}`;
}

// Marcações do menu "Mais ações" (aprovado pelo cliente e pronta-entrega) como selos abaixo da situação
function selosMarcacoes(r) {
    const selos = [
        r.aprovado_cliente === "S" ? '<span class="badge badge-light border text-success" title="Marcado como aprovado pelo cliente; continua em aberto até o Finalizar"><i class="fas fa-user-check mr-1"></i>Aprovado pelo cliente</span>' : "",
        r.pronta_entrega === "S" ? '<span class="badge badge-light border text-info"><i class="fas fa-shipping-fast mr-1"></i>Pronta-entrega</span>' : "",
    ].filter(Boolean);
    return selos.length ? `<div class="mt-1 d-flex flex-wrap" style="gap:.25rem">${selos.join("")}</div>` : "";
}

// Com a coluna Status na grid, a situação não repete o status embaixo
function colunaSituacao(r, comStatus = true) {
    const [nome, cor] = SITUACOES[r.situacao] || [r.situacao_nome || r.situacao, "secondary"];
    const html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    return `${comStatus && r.status_nome ? `${html}<div class="grid-subtitulo mt-1">${colunaStatus(r)}</div>` : html}${selosMarcacoes(r)}`;
}

// Telefones de preenchimento do desktop ("(00)0000-0000", "(  )    -") ficam em branco
function colunaTelefone(r) {
    const fone = [r.cliente_celular, r.cliente_telefone].find((f) => {
        const digitos = String(f || "").replace(/\D/g, "");
        return digitos.length >= 8 && /[1-9]/.test(digitos);
    });
    return fone ? `<span class="text-nowrap">${escapar(fone)}</span>` : '<span class="grid-subtitulo">—</span>';
}

/** Ver + menu "Mais ações" (ações de situação e as do menu do desktop, utils/mais_acoes_vendas.js). */
function colunaAcoes(r, tela) {
    return `
        <div class="btn-group">
            <a href="${base()}/sales/details_view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuVenda(r, tela))}
        </div>`;
}

// Desenho das colunas próprias da tela (por tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    numero_venda: (r, tela) => colunaNumero(r, tela),
    cliente: (r) => colunaCliente(r),
    total: (r) => colunaTotal(r),
    situacao: (r, tela, chaves) => colunaSituacao(r, !chaves.includes("status")),
    status: (r) => colunaStatus(r),
    telefone: (r) => colunaTelefone(r),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { cliente: 1, numero: 4, total_geral: 5, situacao: 6, vendedor: 7, previsao_entrega: 8, data_validade: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "total"]);

function desenharCelula(coluna, r, tela, chaves) {
    if (DESENHOS[coluna.tipo]) return DESENHOS[coluna.tipo](r, tela, chaves);
    if (coluna.coluna === "vendedor") return `<span class="text-nowrap">${escapar(textoValido(r.vendedor_nome))}</span>`;
    return formatarValor(coluna, r[coluna.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-vendas" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/* ---------- filtros ---------- */

let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        status: $("#filtro_status").val() || "",
        origem: $("#filtro_origem").length ? $("#filtro_origem").val() : "",
        filial: $("#filtro_filial").val() || "",
        data_tipo: $("#filtro_data_tipo").val(),
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

/** Parâmetros da API /pedidos_venda com os filtros da tela (só os preenchidos). */
function parametrosApi(c, f) {
    const params = { tela: c.tela, situacao: f.situacao };
    ["texto", "status", "origem", "filial", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (f[k]) params[k] = f[k]; });
    if (f.data_inicio || f.data_fim) params.data_tipo = f.data_tipo;
    return params;
}

function aplicarFiltros(f, c) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_situacao").val($(`#filtro_situacao option[value="${f.situacao}"]`).length ? f.situacao : c.padrao);
    $("#filtro_status").val(f.status || "");
    $("#filtro_origem").val(f.origem || "");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_data_tipo").val(f.data_tipo || "cadastro");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
}

function descreverFiltros(c, total, valorTotal) {
    const f = lerFiltros();
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    if (f.status) partes.push(`status ${$("#filtro_status option:selected").text()}`);
    if (f.origem) partes.push(f.origem === "os" ? "origem OS" : "origem orçamento");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicio || f.data_fim) {
        const rotulo = $("#filtro_data_tipo option:selected").text().toLowerCase();
        partes.push(`${rotulo} ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = total === 1 ? c.singular : c.plural;
    const valor = total ? ` · ${moeda(valorTotal)}` : "";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${valor} · ${partes.join(" · ")}`);
}

async function carregarOpcoes(c) {
    const [empresas, status] = await Promise.all([
        api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null),
        api_get("/status/", { situacao: "", limit: 200, offset: 0 }).catch(() => null),
        // O item "Assinatura eletrônica" do Mais ações só aparece com a integração ligada: a grid espera a resposta
        assinaturaAtiva(),
    ]);
    const listaEmpresas = empresas && Array.isArray(empresas.data) ? empresas.data : [];
    $("#filtro_filial").append(listaEmpresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    if (listaEmpresas.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");

    // Só os status usados na fase da tela (orçamentos/OS ou pedidos). O filtro mostra também os inativos, para achar
    // registros antigos; a troca de status oferece só os ativos.
    const campo = c.tela === "pedidos" ? "exibir_em_pedidos" : "exibir_em_orcamentos";
    const daFase = (status && Array.isArray(status.data) ? status.data : []).filter((s) => s[campo] !== "N");
    $("#filtro_status").append(daFase.map((s) => $("<option>").val(s.codigo).text(s.situacao === "False" ? `${s.descricao} (inativo)` : s.descricao)));
    return daFase.filter((s) => s.situacao !== "False");
}

/** Lista os registros que impediram a exclusão (nenhum dos selecionados é excluído). */
function avisarBloqueados(bloqueados, mensagem) {
    const lista = bloqueados.map((b) => `<li><b>${escapar(b.codigo)}</b>: ${escapar(b.motivo)}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: mensagem || "Nenhum registro foi excluído",
        html: `<ul class="text-left mb-2">${lista}</ul><p class="text-left small mb-0">Desmarque esses e exclua os demais. Pedidos aprovados não são excluídos: use Estornar ou Cancelar.</p>`,
    });
}

/* ---------- tela ---------- */

export function iniciarListagemVendas() {
    $(async function () {
        const c = config();
        const CHAVE_FILTROS = `vendas_${c.tela}_filtros`;
        const CHAVE_AVANCADO = `vendas_${c.tela}_filtro_avancado`;
        const TELA_GRID = `vendas_${c.tela}`;
        let tabela = null;
        let ordenacao = {};
        let valorTotal = 0;
        const registros = new Map();
        definirTela(c.tela);
        // Parâmetros do sistema que a tela usa (motivo obrigatório na exclusão/reprovação, duplicar desativado)
        let regras = { motivo_exclusao_reprovacao: false, motivo_minimo: 1, duplicar_desabilitado: false };
        const regrasLidas = api_requisicao("GET", "/pedidos_venda/parametros").then((r) => { if (r.ok && r.dados) { regras = r.dados; definirRegrasMenu(regras); } });

        const guardarFiltros = () => {
            try {
                sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
                sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
            } catch (e) { /* armazenamento indisponível */ }
        };
        const recarregar = () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        };
        const lerSessao = (chave) => {
            try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
        };

        // Filtro avançado: condições com qualquer campo do registro (inclusive fora da grid), salvas por usuário ou para todos
        filtroAvancado = criarFiltroAvancado({
            tela: TELA_GRID,
            catalogo: `/pedidos_venda/filtros/${c.tela}`,
            nomeSingular: c.singular,
            nomePlural: c.plural,
            painel: "#painel_filtro_avancado",
            botao: "#btnFiltroAvancado",
            menuSalvos: "#menu_filtros_salvos",
            etiquetas: "#etiquetas_filtro_avancado",
            contar: (definicao) => api_get("/pedidos_venda/", { ...parametrosApi(c, lerFiltrosRapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
                .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
            aoAplicar: recarregar,
        });

        const [listaStatus, , colunasGrid] = await Promise.all([
            carregarOpcoes(c),
            filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)),
            carregarColunasGrid(TELA_GRID),
            regrasLidas, // o menu de cada linha depende dos parâmetros
        ]);
        const salvos = lerSessao(CHAVE_FILTROS);
        if (salvos) aplicarFiltros(salvos, c);

        const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
        const atualizarRemover = () => {
            const qtd = selecionados().length;
            $("#btnRemover:not([data-sem-permissao])").prop("disabled", qtd === 0);
            $("#btnRemover").html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
            $("#btnEtiquetas").html(`<i class="fas fa-tags mr-1"></i> Etiquetas${qtd ? ` (${qtd})` : ""}`);
            $("#btnAtualizarValores").html(`<i class="fas fa-sync-alt mr-1"></i> Atualizar valores${qtd ? ` (${qtd})` : ""}`);
            $("#btnFaturarSelecionados").html(`<i class="fas fa-file-invoice mr-1"></i> Faturar${qtd ? ` (${qtd})` : ""}`);
        };

        // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
        const montarGrid = () => {
            if (tabela) tabela.destroy();
            const colunas = colunasEscolhidas(colunasGrid);
            const chaves = colunas.map((col) => col.coluna);
            ordenacao = {};
            colunas.forEach((col, i) => { if (col.ordem) ordenacao[i + 1] = col.ordem; });
            $("#datatable-list-vendas").html(htmlTabela(colunas));

            tabela = $("#datatable-vendas").DataTable({
                responsive: true,
                autoWidth: false,
                processing: true,
                serverSide: true,
                searching: false,
                pageLength: 25,
                lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
                order: [[1, "desc"]],
                language: { ...IDIOMA_DATATABLE, emptyTable: `Nenhum ${c.singular} encontrado`, zeroRecords: `Nenhum ${c.singular} encontrado` },
                sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
                columnDefs: [
                    { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                    ...colunas.map((col, i) => ({
                        targets: i + 1,
                        orderable: !!col.ordem,
                        responsivePriority: prioridadeColuna(PRIORIDADE, col, i),
                        className: DIREITA.has(col.tipo) ? "text-right text-nowrap" : col.tipo === "data" ? "text-nowrap" : "",
                    })),
                    { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
                ],
                select: { style: "multi", selector: "td:first-child" },
                // Registro destacado: linha realçada (telas.css .linha-destacada), como a cor do destaque no desktop
                createdRow: (linha, dados) => {
                    const r = registros.get(String(dados.codigo));
                    if (r && r.destacar === "S") $(linha).addClass("linha-destacada");
                },
                ajax: (data, callback) => {
                    const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
                    const params = {
                        ...parametrosApi(c, lerFiltros()),
                        offset: data.start,
                        limit: data.length,
                        ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                        colunas: chaves.join(","),
                    };

                    api_get("/pedidos_venda/", params)
                        .then((resposta) => {
                            const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                            const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                            valorTotal = resposta ? parseFloat(resposta.valor_total) || 0 : 0;
                            callback({
                                draw: data.draw,
                                recordsTotal: total,
                                recordsFiltered: total,
                                data: lista.map((r) => registros.set(String(r.codigo), r) && Object.assign(
                                    [r.codigo, ...colunas.map((col) => desenharCelula(col, r, c.tela, chaves)), colunaAcoes(r, c.tela)],
                                    { codigo: r.codigo },
                                )),
                            });
                        })
                        .catch(() => {
                            callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                            toastr["error"](`Não foi possível carregar os ${c.plural}. Tente novamente.`);
                        });
                },
            });
            // A separação de produtos recarrega a grid global "table" ao salvar
            window.table = tabela;
            tabela.on("draw", () => descreverFiltros(c, tabela.page.info().recordsDisplay, valorTotal));
            tabela.on("select deselect draw", atualizarRemover);
        };
        montarGrid();
        $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA_GRID, estado: colunasGrid, aoAplicar: montarGrid }));

        let temporizador = null;
        $("#filtro_texto").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(recarregar, 350);
        });
        $("#filtro_situacao, #filtro_status, #filtro_origem, #filtro_filial, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);
        $("#filtro_data_tipo").on("change", () => { if ($("#filtro_data_inicio").val() || $("#filtro_data_fim").val()) recarregar(); });
        $("#btnLimparFiltros").on("click", () => {
            filtroAvancado.limpar();
            aplicarFiltros({}, c);
            recarregar();
            $("#filtro_texto").trigger("focus");
        });

        // Prévia: o clique na linha abre o painel lateral; duplo clique, Enter ou "Abrir" abre o registro
        const painel = criarPainelDetalhe({ chave: `vendas_${c.tela}`, carregar: carregarResumo, desenhar: desenharResumo });
        ligarPreviaGrid({
            painel, container: "#datatable-list-vendas", grid: "#datatable-vendas", tabela: () => tabela,
            abrir: (codigo) => { location.href = `${base()}/sales/details_view/${codigo}`; },
        });
        // Depois de uma ação: recarrega a grid e a prévia aberta
        const aposAcao = () => {
            tabela.ajax.reload(null, false);
            if (painel.aberto()) painel.abrir(painel.atual());
        };
        ligarAcoesVenda({ tela: c.tela, regras: () => regras, registro: (codigo) => registros.get(String(codigo)) || null, aoConcluir: aposAcao });

        $(document).on("click", "#datatable-vendas [data-acao], .dtr-details [data-acao], .painel-detalhe [data-acao]", function (e) {
            e.preventDefault();
            const acao = $(this).data("acao");
            const codigo = $(this).data("codigo");
            const r = registros.get(String(codigo));
            if (acao === "status") alterarStatus(codigo, listaStatus, aposAcao);
            else if (acao === "faturar") abrirFaturamento(codigo, aposAcao);
            else executarAcao(acao, codigo, c.tela, aposAcao, regras, r ? r.filial : 0);
        });

        // Remover selecionados (orçamentos e OS): tudo ou nada
        $("#datatable-list-vendas").on("change", "#datatable-vendas input[type=checkbox]", () => setTimeout(atualizarRemover));
        $("#btnRemover[data-sem-permissao]").prop("disabled", false);
        // Etiquetas dos selecionados (helpers/etiquetas.js; a API confere 322.01 ou 017.27; na tela de OS, etiqueta da OS, 017.27)
        $("#btnEtiquetas").on("click", function () {
            if ($(this).is("[data-sem-permissao]")) return;
            const ids = selecionados();
            if (!ids.length) return toastr["info"]("Marque na grid os registros para imprimir as etiquetas.");
            abrirGeracaoEtiquetas({ origem: c.tela === "os" ? "ORDEM_SERVICO" : "PEDIDO", ids });
        });
        // Atualizar custos e valores dos selecionados (017.70): prévia com o antes e o depois, grava ao confirmar
        $("#btnAtualizarValores").on("click", function () {
            if ($(this).is("[data-sem-permissao]")) return;
            const ids = selecionados();
            if (!ids.length) return toastr["info"]("Marque na grid os registros em aberto para atualizar os custos e valores.");
            if (ids.length > 50) return toastr["warning"]("Atualize até 50 registros de cada vez.");
            abrirAtualizacaoValores(ids, aposAcao);
        });
        // Faturar os selecionados numa nota só (etapa 3 do faturamento de saída, 019.16): mesmo cliente, empresa e transação,
        // até 50; a tela avisa antes o que já se vê na grid e a API confere tudo de novo (422 com a lista)
        $("#btnFaturarSelecionados").on("click", async function () {
            if ($(this).is("[data-sem-permissao]")) return;
            const ids = selecionados().map(Number);
            if (!ids.length) return toastr["info"]("Marque na grid os pedidos do mesmo cliente para faturar numa nota só (ou use Faturar no menu da linha).");
            if (ids.length > 50) return toastr["warning"]("Fature até 50 pedidos de cada vez.");
            const vistos = ids.map((id) => registros.get(String(id))).filter(Boolean);
            const problemas = [];
            const naoFaturaveis = vistos.filter((r) => !["AI", "AP", "FP"].includes(r.situacao)).map((r) => r.codigo);
            if (naoFaturaveis.length) problemas.push(`Só pedidos aprovados ou faturados em parte podem ser faturados: ${naoFaturaveis.join(", ")}.`);
            const base0 = vistos[0];
            if (base0) {
                const outroCliente = vistos.filter((r) => String(r.cliente_codigo) !== String(base0.cliente_codigo)).map((r) => r.codigo);
                if (outroCliente.length) problemas.push(`Só pedidos do mesmo cliente vão na mesma nota: ${outroCliente.join(", ")} ${outroCliente.length > 1 ? "são de outros clientes" : "é de outro cliente"} (o pedido ${base0.codigo} é de ${escapar(base0.cliente_nome || `cliente ${base0.cliente_codigo}`)}).`);
                const outraEmpresa = vistos.filter((r) => r.filial && base0.filial && String(r.filial) !== String(base0.filial)).map((r) => r.codigo);
                if (outraEmpresa.length) problemas.push(`Só pedidos da mesma empresa vão na mesma nota: ${outraEmpresa.join(", ")}.`);
            }
            if (problemas.length) {
                return Swal.fire({ icon: "warning", title: "Estes pedidos não vão na mesma nota", html: `<ul class="text-left mb-0">${problemas.map((x) => `<li>${x}</li>`).join("")}</ul><p class="small text-left mt-3 mb-0">Desmarque os pedidos indicados e clique em Faturar de novo.</p>` });
            }
            abrirFaturamento(ids.length === 1 ? ids[0] : ids, () => { tabela.column(0).checkboxes.deselectAll(); aposAcao(); });
        });
        $("#btnRemover").on("click", async function () {
            if ($(this).is("[data-sem-permissao]")) return;
            const ids = selecionados();
            if (!ids.length) return;
            const confirmar = await Swal.fire({
                icon: "warning",
                title: "Remover selecionados",
                html: `Remover definitivamente ${ids.length === 1 ? `o registro <b>${escapar(ids[0])}</b>` : `<b>${ids.length}</b> registros`}, com produtos, serviços, parcelas e observações?`,
                showCancelButton: true,
                confirmButtonText: "Remover",
                confirmButtonColor: "#dc2626",
                cancelButtonText: "Voltar",
                focusCancel: true,
                // MOTIVO_EXCLUIR_REPROVAR_ORC: a exclusão pede o motivo (pelo menos 10 caracteres), gravado no log
                ...(regras.motivo_exclusao_reprovacao ? {
                    input: "textarea", inputLabel: "Motivo da exclusão", inputPlaceholder: "Explique o motivo (pelo menos 10 caracteres)",
                    inputAttributes: { maxlength: 500 },
                    inputValidator: (v) => (String(v || "").trim().length < 10 ? "Informe o motivo da exclusão, com pelo menos 10 caracteres." : undefined),
                } : {}),
            });
            if (!confirmar.isConfirmed) return;
            const motivo = regras.motivo_exclusao_reprovacao ? String(confirmar.value || "").trim() : "";
            const resultado = await api_requisicao("DELETE", `/pedidos_venda/${ids.join(",")}`, motivo ? { motivo } : null);
            if (!resultado.ok) {
                if (resultado.status === 409) return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem);
                return avisarErroApi(resultado, "Não foi possível remover");
            }
            toastr["success"](resultado.mensagem || "Removido.", "Sucesso");
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        });

        // Exporta todos os registros com os filtros e a ordem atuais da grid
        $(".btn-exportar").on("click", function (e) {
            e.preventDefault();
            // XLSX/CSV (017.64 em orçamentos) e PDF (017.08) têm permissões próprias: sem ela o template mostra o aviso
            if ($(this).is("[data-sem-permissao]")) return;
            const formato = $(this).data("formato");
            const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
            const filtros = lerFiltros();
            const extras = {};
            if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
            // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
            extras.colunas = colunasGrid.atuais.join(",");
            const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
            const url = `${base()}/${c.rota}/exportar/${formato}?${params}`;
            abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
        });

        // Produtos e serviços (uma linha por item) dos selecionados ou, sem seleção, dos filtrados; acima de 1.000 itens em
        // segundo plano (helpers/exportacao.js com o total de itens)
        $(".btn-exportar-itens").on("click", async function (e) {
            e.preventDefault();
            if ($(this).is("[data-sem-permissao]")) return;
            const formato = $(this).data("formato");
            const filtros = lerFiltros();
            const ids = selecionados();
            const extras = ids.length ? { codigos: ids.join(",") } : {};
            if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
            const contagem = await api_get("/pedidos_venda/itens", { ...parametrosApi(c, filtros), ...(ids.length ? { codigos: ids.join(",") } : {}), somente_total: 1 }).catch(() => null);
            if (contagem && Number(contagem.total) === 0) return toastr["info"]("Os registros escolhidos não têm produtos nem serviços.");
            const params = new URLSearchParams({ ...filtros, ...extras });
            abrirExportacao({
                url: `${base()}/${c.rota}/exportar/itens/${formato}?${params}`, formato,
                total: contagem ? Number(contagem.total) || 0 : 0, titulo: `Produtos dos ${c.plural}`,
            });
        });
        // Relatório personalizado (botão Imprimir do desktop): página própria, com os filtros e os selecionados da grid
        $("#btnRelatorioPersonalizado").on("click", function (e) {
            e.preventDefault();
            if ($(this).is("[data-sem-permissao]")) return;
            const filtros = lerFiltros();
            const ids = selecionados();
            const params = new URLSearchParams(Object.fromEntries(Object.entries({
                ...filtros, avancado_texto: filtros.avancado ? filtroAvancado.descricao() : "", codigos: ids.join(","),
            }).filter(([, v]) => v)));
            location.href = `${base()}/${c.rota}/relatorio?${params}`;
        });

        $("#filtro_texto").trigger("focus");
    });
}
