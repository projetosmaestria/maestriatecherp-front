import { api_requisicao } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao, linkPermitido } from "../../helpers/permissao.js";
import { itensMenu, botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { blocoHistorico } from "../../helpers/historico.js";
import { abrirContas } from "./utils/contas.js";
import { importarArquivo, buscarNaApi, baixar, conciliarDevolucao, lancarAvulso, ignorar, voltar, aceitarDiferenca, vincular, abrirLotes, estornarVenda } from "./utils/acoes.js";
import { escapar, moeda, valor, dataBr, dataHoraBr, SITUACOES, seloSituacao, FILTRO_COMISSAO, comissaoDifere, rotuloSituacao, plataforma, temBusca, textoParcelas } from "./utils/comum.js";

/*
 * Financeiro > Conciliação marketplace: Mercado Livre (arquivo do painel do Mercado Pago), Shopee (repasses buscados na
 * loja conectada, chamado 52493), Pagar.me (recebíveis pagos, pela API) e Mercado Pago (relatório de liberações, pela API
 * ou pelo arquivo). O que cada um tem está em PLATAFORMAS (utils/comum.js).
 * A API agrupa os movimentos por venda (pedido do marketplace) e calcula a situação de cada uma
 * (GET /conciliacao_marketplace/contas/:id/vendas); a grid filtra por situação e busca na própria tela.
 * Ações: importar o arquivo, baixar as conciliáveis (lote), conciliar a devolução (linhas do extrato), lançar avulso, vincular a títulos, aceitar a diferença,
 * ignorar, lotes e estorno (utils/acoes.js), no menu "Mais ações" da linha e no rodapé da prévia; cadastro da conta e dos parâmetros por tipo (utils/contas.js).
 */

const CHAVE_FILTROS = "conciliacao_marketplace_filtros";
const hojeISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inicioDoMesISO = () => `${hojeISO().slice(0, 8)}01`;
const base = () => window.base_url || "";

const estado = { contas: [], dados: null, situacao: "", tabela: null, porChave: new Map() };

/** Só os botões da conta escolhida: buscar pela API, importar o arquivo ou os dois (Mercado Pago). */
function ajustarBotoes() {
    const conta = ctx.conta();
    const p = plataforma(conta);
    const busca = temBusca(conta);
    $("#btnBuscar").toggleClass("d-none", !busca).find("span").text(`Buscar ${p.em || ""}`);
    $("#btnImportar").toggleClass("d-none", !p.arquivo).toggleClass("btn-primary", !busca).toggleClass("btn-outline-secondary", busca);
}

const ctx = {
    estado,
    conta: () => estado.contas.find((c) => String(c.id) === String($("#filtro_conta").val())) || null,
    recarregar: (manterPrevia = true) => carregar(manterPrevia),
    recarregarContas: () => carregarContas(),
    venda: (chave) => estado.porChave.get(String(chave)),
    selecionadas: () => (estado.tabela ? estado.tabela.column(0).checkboxes.selected().toArray().map(String) : []),
    limparSelecao: () => { if (estado.tabela) estado.tabela.column(0).checkboxes.deselectAll(); atualizarSelecao(); },
};

function lerFiltros() {
    return {
        conta: $("#filtro_conta").val() || "",
        data_inicial: $("#filtro_data_inicial").val(),
        data_final: $("#filtro_data_final").val(),
        texto: $("#filtro_texto").val().trim(),
        situacao: estado.situacao,
    };
}
function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}
function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

// ---------------------------------------------------------------- contas e período

async function carregarContas() {
    const r = await api_requisicao("GET", "/conciliacao_marketplace/contas");
    const lista = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    estado.contas = lista;
    const atual = $("#filtro_conta").val() || (filtrosSalvos() || {}).conta;
    if (!lista.length) {
        $("#filtro_conta").html('<option value="">Nenhuma conta cadastrada</option>');
        $("#aviso_conta").removeClass("d-none").html(r.ok
            ? 'Cadastre ou conecte a conta (Mercado Livre, Shopee, Pagar.me ou Mercado Pago) em <a href="#" id="lnkCadastrarConta">Contas e parâmetros</a> antes de conciliar.'
            : escapar(r.mensagem || "Não foi possível consultar as contas agora."));
        ajustarBotoes();
        return;
    }
    $("#aviso_conta").addClass("d-none").html("");
    $("#filtro_conta").html(lista.map((c) => `<option value="${c.id}">${c.plataforma === "MERCADO_LIVRE" ? "" : `${plataforma(c).nome} · `}${escapar(c.apelido || c.nome_externo || c.usuario_externo_id)} · ${escapar(c.usuario_externo_id)} · empresa ${c.empresa_id}</option>`).join(""));
    if (atual && lista.some((c) => String(c.id) === String(atual))) $("#filtro_conta").val(atual);
    ajustarBotoes();
}

// ---------------------------------------------------------------- dados

async function carregar(manterPrevia = true) {
    guardarFiltros();
    const conta = ctx.conta();
    if (!conta) {
        estado.dados = null;
        desenharResumo();
        preencherGrid([]);
        return;
    }
    const { data_inicial, data_final } = lerFiltros();
    $("#situacoes").css("opacity", 0.5);
    const r = await api_requisicao("GET", `/conciliacao_marketplace/contas/${conta.id}/vendas?data_inicial=${data_inicial}&data_final=${data_final}`);
    $("#situacoes").css("opacity", 1);
    if (!r.ok) {
        estado.dados = null;
        $("#aviso_conta").removeClass("d-none").html(r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível consultar as vendas agora."));
        desenharResumo();
        preencherGrid([]);
        return;
    }
    $("#aviso_conta").addClass("d-none");
    estado.dados = r.dados;
    if (estado.situacao === FILTRO_COMISSAO && !r.dados.conferir_comissoes) estado.situacao = ""; // parâmetro desligado
    estado.porChave = new Map(r.dados.vendas.map((v) => [String(v.chave), v]));
    desenharResumo();
    filtrarGrid();
    if (manterPrevia && painel.aberto() && estado.porChave.has(String(painel.atual()))) painel.abrir(painel.atual());
    else if (painel.aberto()) painel.fechar();
}

function desenharResumo() {
    const d = estado.dados;
    const arquivos = d ? d.arquivos : [];
    const kpi = (titulo, texto, classe = "", dica = "") => `<div class="mkt-kpi ${classe}" title="${escapar(dica)}"><small>${titulo}</small><strong>${texto}</strong></div>`;
    if (!d) {
        $("#conferencia").html("");
        $("#avisos_arquivos").addClass("d-none").html("");
        $("#situacoes").html("");
        $("#resumo_filtros").html("");
        return;
    }
    const conta = ctx.conta();
    if (!arquivos.length && temBusca(conta)) {
        const movs = d.vendas.flatMap((v) => v.movimentos || []);
        const creditos = movs.reduce((s, m) => s + Number(m.credito || 0), 0);
        const debitos = movs.reduce((s, m) => s + Number(m.debito || 0), 0);
        $("#conferencia").html([
            kpi("Créditos", moeda(creditos), "", "Soma dos créditos trazidos no período"),
            kpi("Débitos", moeda(debitos), "", "Soma dos débitos trazidos no período"),
            kpi("Líquido", moeda(creditos - debitos), "", `Compare com o painel ${plataforma(conta).do} no mesmo período`),
            kpi("Última busca", conta.ultima_sincronizacao ? dataBr(conta.ultima_sincronizacao) : "Ainda não buscada", "", dataHoraBr(conta.ultima_sincronizacao)),
        ].join(""));
        $("#avisos_arquivos").toggleClass("d-none", !conta.ultimo_erro).html(conta.ultimo_erro ? `<strong><i class="fas fa-exclamation-triangle mr-1"></i>Última busca:</strong> ${escapar(conta.ultimo_erro)}` : "");
    } else if (!arquivos.length) {
        $("#conferencia").html(`<div class="mkt-kpi" style="grid-column: 1 / -1"><small>Conferência do arquivo</small><strong class="text-muted" style="font-size:.9rem;white-space:normal">Nenhum relatório importado com liberações neste período. Use "Importar arquivo".</strong></div>`);
        $("#avisos_arquivos").addClass("d-none").html("");
    } else {
        const primeiro = arquivos[0];
        const ultimo = arquivos[arquivos.length - 1];
        const creditos = arquivos.reduce((s, a) => s + Number(a.creditos || 0), 0);
        const debitos = arquivos.reduce((s, a) => s + Number(a.debitos || 0), 0);
        const confere = arquivos.every((a) => a.confere === "S");
        const naoConfere = arquivos.some((a) => a.confere === "N");
        const dicaArq = arquivos.map((a) => `${a.nome} (${a.layout === "PT" ? "painel, português" : a.layout === "PI" ? "painel, inglês" : "API, inglês"}) importado em ${dataHoraBr(a.importado_em)}`).join("\n");
        $("#conferencia").html([
            kpi("Saldo inicial", primeiro.saldo_inicial === null ? "—" : moeda(primeiro.saldo_inicial), "", dicaArq),
            kpi("Créditos", moeda(creditos)),
            kpi("Débitos", moeda(debitos)),
            kpi("Saldo final", ultimo.saldo_final === null ? "—" : moeda(ultimo.saldo_final)),
            kpi(arquivos.length > 1 ? `Conferência (${arquivos.length} arquivos)` : "Conferência do arquivo",
                naoConfere ? '<i class="fas fa-times-circle mr-1"></i>Não fecha' : confere ? '<i class="fas fa-check-circle mr-1"></i>Confere' : "Sem saldo no arquivo",
                naoConfere ? "erro" : confere ? "ok" : "", "Saldo inicial + créditos − débitos comparado com o saldo final do arquivo"),
        ].join(""));
        const comAvisos = arquivos.filter((a) => Array.isArray(a.avisos) && a.avisos.length);
        if (comAvisos.length) {
            const itens = comAvisos.flatMap((a) => a.avisos.map((av) => `<li>${comAvisos.length > 1 ? `<strong>${escapar(a.nome)}:</strong> ` : ""}${escapar(av)}</li>`)).join("");
            $("#avisos_arquivos").removeClass("d-none").html(`<strong><i class="fas fa-exclamation-triangle mr-1"></i>Avisos do relatório importado:</strong><ul class="mt-1 mb-0 pl-3">${itens}</ul>`);
        } else {
            $("#avisos_arquivos").addClass("d-none").html("");
        }
    }
    const ordem = ["CONCILIAVEL", "DIFERENCA", "SEM_PEDIDO", "DEVOLVIDA", "DEVOLUCAO_PARCIAL", "OUTROS", "VERIFICAR", "JA_BAIXADA", "CONCILIADA", "IGNORADA"];
    const cartoes = ordem.filter((s) => d.totais[s].quantidade || ["CONCILIAVEL", "CONCILIADA"].includes(s)).map((s) => {
        const t = d.totais[s];
        return `<button type="button" class="mkt-situacao ${estado.situacao === s ? "ativo" : ""}" data-situacao="${s}" style="--cor:${SITUACOES[s].cor}">
            <span class="mkt-situacao-titulo">${SITUACOES[s].rotulo}</span><span class="mkt-situacao-qtd">${t.quantidade}</span>
            <span class="mkt-situacao-valor">líquido ${moeda(t.liquido)}</span></button>`;
    });
    if (d.conferir_comissoes) {
        const comDiferenca = d.vendas.filter(comissaoDifere);
        cartoes.push(`<button type="button" class="mkt-situacao ${estado.situacao === FILTRO_COMISSAO ? "ativo" : ""}" data-situacao="${FILTRO_COMISSAO}" style="--cor:#eab308" title="Tarifas do relatório diferentes da comissão calculada para o pedido (já contadas na situação de cada venda)">
            <span class="mkt-situacao-titulo">Comissão difere</span><span class="mkt-situacao-qtd">${comDiferenca.length}</span>
            <span class="mkt-situacao-valor">líquido ${moeda(comDiferenca.reduce((s, v) => s + Number(v.liquido || 0), 0))}</span></button>`);
    }
    const total = d.vendas.length;
    const liquido = d.vendas.reduce((s, v) => s + Number(v.liquido || 0), 0);
    cartoes.push(`<button type="button" class="mkt-situacao ${estado.situacao === "" ? "ativo" : ""}" data-situacao="" style="--cor:#1e1d3f">
        <span class="mkt-situacao-titulo">Todas</span><span class="mkt-situacao-qtd">${total}</span><span class="mkt-situacao-valor">líquido ${moeda(liquido)}</span></button>`);
    $("#situacoes").html(cartoes.join(""));
}

function textoBusca(v) {
    const p = v.pedido || {};
    return [v.chave, v.numero, v.referencia, v.tipo_texto, v.descricao, p.id, p.cliente_nome, ...(v.titulos || []).map((t) => `${t.documento} ${t.id}`)].join(" ").toLowerCase();
}

function filtrarGrid() {
    const d = estado.dados;
    const texto = $("#filtro_texto").val().trim().toLowerCase();
    const lista = d ? d.vendas.filter((v) => (!estado.situacao || (estado.situacao === FILTRO_COMISSAO ? comissaoDifere(v) : v.situacao === estado.situacao)) && (!texto || textoBusca(v).includes(texto))) : [];
    preencherGrid(lista);
    const f = lerFiltros();
    const conta = ctx.conta();
    const partes = [`<strong>${lista.length}</strong> ${lista.length === 1 ? "venda/movimento" : "vendas/movimentos"}`];
    if (conta) partes.push(escapar(conta.apelido || conta.usuario_externo_id));
    if (f.data_inicial || f.data_final) partes.push(`liberação de ${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`);
    if (estado.situacao) partes.push(rotuloSituacao(estado.situacao));
    if (texto) partes.push(`busca "${escapar(texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

// ---------------------------------------------------------------- grid

function colunaVenda(v) {
    if (v.numero) {
        const cliente = v.pedido && v.pedido.cliente_nome ? ` · ${escapar(v.pedido.cliente_nome)}` : "";
        const parcela = v.parcelas ? ` · ${textoParcelas(v.parcelas)}` : "";
        return `<div class="grid-titulo grid-numero">${escapar(v.numero)}</div><div class="grid-subtitulo">${dataBr(v.data)}${parcela}${cliente}</div>`;
    }
    return `<div class="grid-titulo">${escapar(v.tipo_texto)}</div><div class="grid-subtitulo">${dataBr(v.data)}${v.referencia ? ` · ${escapar(v.referencia)}` : ""}</div>`;
}

function colunaSax(v) {
    const titulos = (v.titulos || []);
    if (v.pedido) {
        const t = titulos.length ? `${titulos.length} título(s): ${titulos.map((x) => escapar(x.documento || x.id)).join(", ")}` : (v.gerar_titulo || v.pedido.fulfillment ? "Full: título gerado ao baixar" : "sem título");
        return `<div class="grid-titulo">Pedido ${escapar(v.pedido.id)}</div><div class="grid-subtitulo">${t}</div>`;
    }
    if (v.vinculo_manual && titulos.length) return `<div class="grid-titulo"><i class="fas fa-link mr-1"></i>Vínculo manual</div><div class="grid-subtitulo">${titulos.map((x) => escapar(x.documento || x.id)).join(", ")}</div>`;
    return '<span class="text-muted">—</span>';
}

function preencherGrid(lista) {
    const linhas = lista.map((v) => [String(v.chave), v.data || "", v.valor_titulo, v.total_despesas, v.liquido, v.situacao, ""]);
    if (estado.tabela) {
        estado.tabela.clear().rows.add(linhas).draw();
        atualizarSelecao();
        return;
    }
    $("#grid-marketplace").html(`
        <table id="tabela-marketplace" class="table grid-padrao" style="width:100%">
            <thead><tr>
                <th></th><th>Venda / movimento</th><th class="text-right">Título</th><th class="text-right">Tarifas e despesas</th>
                <th class="text-right">Líquido</th><th>Pedido no Maestria ERP</th><th>Situação</th><th class="text-right">Ações</th>
            </tr></thead><tbody></tbody>
        </table>`);
    const v = (linha) => estado.porChave.get(String(linha[0])) || {};
    estado.tabela = $("#tabela-marketplace").DataTable({
        data: linhas,
        responsive: true,
        autoWidth: false,
        dom: "rtip",
        pageLength: 50,
        order: [[1, "asc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhuma venda nesta situação e período", zeroRecords: "Nenhuma venda encontrada" },
        columnDefs: [{ targets: 0, checkboxes: { selectRow: true }, orderable: false, width: "1%" }],
        select: { style: "multi", selector: "td:first-child" },
        columns: [
            { data: 0, responsivePriority: 1 },
            { data: 1, responsivePriority: 1, render: (d, tipo, linha) => (tipo === "display" ? colunaVenda(v(linha)) : `${d}|${linha[0]}`) },
            { data: 2, className: "text-right grid-numero", render: (d, tipo) => (tipo === "display" ? (d ? valor(d) : "—") : d) },
            { data: 3, className: "text-right grid-numero", render: (d, tipo) => (tipo === "display" ? (d ? `<span class="mkt-negativo">−${valor(d)}</span>` : "—") : d) },
            { data: 4, responsivePriority: 2, className: "text-right grid-numero", render: (d, tipo) => (tipo === "display" ? `<span class="${d < 0 ? "mkt-negativo" : ""}"><strong>${valor(d)}</strong></span>` : d) },
            { data: 0, orderable: false, render: (d, tipo, linha) => (tipo === "display" ? colunaSax(v(linha)) : "") },
            { data: 5, responsivePriority: 3, render: (d, tipo, linha) => (tipo === "display" ? seloSituacao(v(linha)) : d) },
            {
                data: 0, orderable: false, className: "text-right text-nowrap", responsivePriority: 2,
                render: (d, tipo, linha) => (tipo !== "display" ? "" : `<div class="btn-group">
                    <button type="button" class="btn btn-sm btn-light border" data-acao-mkt="ver" data-codigo="${escapar(d)}" title="Ver a venda"><i class="fas fa-eye mr-1"></i>Ver</button>
                    ${botaoMaisAcoes(menuAcoes(v(linha)))}</div>`),
            },
        ],
    });
    estado.tabela.on("select deselect draw", () => setTimeout(atualizarSelecao, 0));
    $("#tabela-marketplace").on("change", "input[type=checkbox]", () => setTimeout(atualizarSelecao, 0));
    mostrarNaGrid = ligarPreviaGrid({ painel, container: "#grid-marketplace", grid: "#tabela-marketplace", tabela: () => estado.tabela, abrir: () => {} }).mostrar;
}

function atualizarSelecao() {
    const chaves = ctx.selecionadas();
    const vendas = chaves.map((c) => estado.porChave.get(c)).filter(Boolean);
    if (!vendas.length) { $("#barra_selecao").addClass("d-none"); return; }
    const conciliaveis = vendas.filter((x) => x.situacao === "CONCILIAVEL");
    const avulsas = vendas.filter((x) => x.acoes.includes("avulso"));
    const devolucoes = vendas.filter((x) => x.acoes.includes("conciliar_devolucao"));
    const ignoraveis = vendas.filter((x) => x.acoes.includes("ignorar"));
    const liquido = vendas.reduce((s, x) => s + Number(x.liquido || 0), 0);
    $("#resumo_selecao").html(`<strong>${vendas.length}</strong> selecionada(s) · líquido ${moeda(liquido)}${conciliaveis.length !== vendas.length ? ` · ${conciliaveis.length} conciliável(is)` : ""}`);
    $("#btnBaixarSel span").text(`Baixar (${conciliaveis.length})`);
    $("#btnBaixarSel").prop("disabled", !conciliaveis.length && !$("#btnBaixarSel").attr("data-sem-permissao"));
    $("#btnDevolucaoSel span").text(`Conciliar devolução (${devolucoes.length})`);
    $("#btnDevolucaoSel").toggleClass("d-none", !devolucoes.length);
    $("#btnAvulsoSel span").text(`Lançar avulso (${avulsas.length})`);
    $("#btnAvulsoSel").prop("disabled", !avulsas.length && !$("#btnAvulsoSel").attr("data-sem-permissao"));
    $("#btnIgnorarSel span").text(`Ignorar (${ignoraveis.length})`);
    $("#btnIgnorarSel").prop("disabled", !ignoraveis.length && !$("#btnIgnorarSel").attr("data-sem-permissao"));
    $("#barra_selecao").removeClass("d-none");
}

// ---------------------------------------------------------------- prévia da venda

/** Ações que valem para a venda (as da API e as do vínculo): [ação, ícone, rótulo, { permissao, principal }]. */
function acoesDaVenda(v) {
    const pode = (a) => (v.acoes || []).includes(a);
    const processar = { permissao: "processar" };
    const principal = { permissao: "processar", principal: true };
    const lista = [];
    if (pode("baixar")) lista.push(["baixar", "fa-check", "Baixar", principal]);
    if (pode("conciliar_devolucao")) lista.push(["devolucao", "fa-undo-alt", "Conciliar devolução", principal]);
    if (pode("aceitar_diferenca")) lista.push(["diferenca", "fa-balance-scale", v.diferenca > 0 ? "Aceitar como acréscimo" : "Aceitar como desconto", principal]);
    if (pode("vincular")) lista.push(["vincular", "fa-link", v.vinculo_manual ? "Trocar vínculo" : "Vincular a títulos", processar]);
    if (v.vinculo_manual && v.situacao !== "CONCILIADA") lista.push(["desvincular", "fa-unlink", "Remover vínculo", processar]);
    if (v.aceitar_diferenca && v.situacao === "CONCILIAVEL") lista.push(["desfazer_diferenca", "fa-undo", "Desfazer diferença aceita", processar]);
    if (pode("avulso") && v.liquido) lista.push(["avulso", "fa-receipt", v.liquido > 0 ? "Lançar crédito" : (v.tipo === "saque" ? "Lançar saque" : "Lançar débito"), processar]);
    if (pode("ignorar")) lista.push(["ignorar", "fa-eye-slash", ["DEVOLVIDA", "JA_BAIXADA"].includes(v.situacao) ? "Marcar como tratada" : "Ignorar", processar]);
    if (pode("voltar")) lista.push(["voltar", "fa-undo", "Voltar a considerar", processar]);
    if (pode("estornar")) (v.lotes || []).forEach((l) => lista.push([`estornar:${l}`, "fa-history", `Estornar (lote ${l})`, { permissao: "estornar" }]));
    return lista;
}

/** Menu "Mais ações": na linha, todas; no rodapé da prévia, sem as que já têm botão próprio. */
function menuAcoes(v, { previaAberta = false } = {}) {
    if (!v.chave) return "";
    const semTitulo = (v.titulos || []).length ? "" : "A venda não tem título a receber no Maestria ERP.";
    return itensMenu([
        ["Venda", previaAberta ? [] : [["ver", "fa-eye", "Ver detalhes e histórico"]]],
        ["Ações", acoesDaVenda(v).filter(([, , , o]) => !previaAberta || !o.principal)],
        ["Abrir", [["titulo", "fa-file-invoice", (v.titulos || []).length > 1 ? "Primeiro título a receber" : "Título a receber", { permissao: "receber", indisponivel: semTitulo }]]],
    ], { atributo: "acao-mkt", codigo: v.chave });
}

const botaoPrincipal = ([acao, icone, rotulo, { permissao }], v) => {
    const aviso = avisoPermissao(permissao);
    return `<button type="button" class="btn btn-primary" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-mkt="${acao}" data-codigo="${escapar(v.chave)}"`}><i class="fas ${icone} mr-1"></i>${rotulo}</button>`;
};

/** Tarifas do relatório × comissão calculada para o pedido (parâmetro REGRAS_COMISSAO_MARKETPLACE). */
function secaoComissoes(v) {
    if (!v.comissoes) return "";
    const linhas = v.comissoes.itens.map((i) => `<tr><td>${escapar(i.rotulo)}</td><td class="num">${valor(i.relatorio)}</td><td class="num">${i.sem_lancamento ? '<small class="text-muted">sem comissão</small>' : valor(i.calculado)}</td>
        <td class="num ${i.difere ? "mkt-negativo" : ""}">${i.diferenca ? `${i.diferenca > 0 ? "+" : "−"}${valor(Math.abs(i.diferenca))}` : "—"}</td></tr>`).join("");
    return `<div class="pd-secao"><h3>Conferência da comissão</h3>
        <table class="mkt-movimentos"><thead><tr><th></th><th class="text-right">Relatório</th><th class="text-right">Pedido</th><th class="text-right">Diferença</th></tr></thead><tbody>${linhas}</tbody></table>
        ${v.comissoes.difere ? '<div class="alert alert-warning small py-2 mb-0 mt-2">As tarifas do relatório diferem da comissão calculada para o pedido. É só um aviso: a baixa usa os valores do relatório.</div>' : ""}</div>`;
}

function desenharPrevia(v) {
    const conta = ctx.conta();
    const pagarme = !!conta && conta.plataforma === "PAGAR.ME";
    const sec = (titulo, corpo) => `<div class="pd-secao"><h3>${titulo}</h3>${corpo}</div>`;
    const linha = (rotulo, texto) => `<div class="pd-linha"><span>${rotulo}</span><span>${texto}</span></div>`;
    const indicadores = `<div class="pd-indicadores">
        <div class="pd-indicador"><small>${v.desconto_como_despesa ? "Título (preço cheio)" : pagarme ? "Título (bruto)" : "Título (bruto + desconto)"}</small><strong>${moeda(v.valor_titulo)}</strong></div>
        <div class="pd-indicador ${v.liquido < 0 ? "alerta" : ""}"><small>Líquido ${plataforma(conta).no}</small><strong>${moeda(v.liquido)}</strong></div></div>`;
    const despesas = v.numero ? sec("Valores da venda", [
        linha("Valor bruto", moeda(v.valor_bruto)),
        v.desconto && !v.despesas.cupom ? linha("Desconto oferecido", moeda(v.desconto)) : "",
        linha(pagarme ? "Tarifa do Pagar.me" : "Tarifa de venda", v.despesas.comissao ? `−${moeda(v.despesas.comissao)}` : "—"),
        pagarme ? "" : linha("Custo de envio", v.despesas.frete ? `−${moeda(v.despesas.frete)}` : "—"),
        v.despesas.parcelamento ? linha(pagarme ? "Taxa de antecipação" : "Parcelamento sem juros", `−${moeda(v.despesas.parcelamento)}`) : "",
        v.despesas.impostos ? linha("Impostos", `−${moeda(v.despesas.impostos)}`) : "",
        v.despesas.cupom ? linha("Custo de oferecer desconto", `−${moeda(v.despesas.cupom)}`) : "",
    ].join("")) : "";
    const pedido = v.pedido ? sec("Pedido no Maestria ERP", [
        linha("Pedido", escapar(v.pedido.id)), v.pedido.filial ? linha("Empresa", escapar(v.pedido.filial)) : "",
        v.pedido.cliente_nome ? linha("Cliente", escapar(v.pedido.cliente_nome)) : "",
        v.pedido.fulfillment ? linha("Logística", "Full (Mercado Livre)") : "",
    ].join("")) : "";
    const titulos = (v.titulos || []).length ? sec(v.vinculo_manual ? "Títulos vinculados à mão" : "Títulos a receber", (v.titulos || []).map((t) => {
        const b = (v.baixas || []).find((x) => String(x.tituloId) === String(t.id));
        const extra = b ? ` · baixa ${moeda(b.valor + (b.acrescimo || 0))}${b.desconto ? ` (desconto ${moeda(b.desconto)})` : ""}${b.acrescimo ? ` (acréscimo ${moeda(b.acrescimo)})` : ""}` : "";
        return `<div class="pd-linha pd-linha-item"><span><a ${linkPermitido(`${base()}/financial/receipts/view/${encodeURIComponent(t.id)}`, "receber")} title="Abrir o título">${escapar(t.documento || t.id)}</a> · parcela ${t.parcela || 1} · vence ${dataBr(t.vencimento)}${extra}</span><span>${t.baixado ? '<span class="badge badge-secondary">baixado</span>' : moeda(t.saldo)}</span></div>`;
    }).join("")) : "";
    const movs = sec(`${arquivoOuApi(conta)} (${v.movimentos.length})`, `<div class="table-responsive"><table class="mkt-movimentos"><tbody>${v.movimentos.map((m) => `
        <tr><td>${pagarme ? dataBr(m.data) : dataHoraBr(m.data)}<br><small class="text-muted">${escapar(m.descricao || m.tipo_texto)}${m.situacao === "C" ? ` · lote ${m.lote}` : m.situacao === "I" ? " · ignorado" : ""}</small></td>
        <td class="num">${valor(m.valor_bruto)}${m.desconto ? `<br><small>desc. ${valor(m.desconto)}</small>` : ""}</td>
        <td class="num ${m.credito - m.debito < 0 ? "mkt-negativo" : ""}">${valor(m.credito - m.debito)}</td></tr>`).join("")}</tbody></table></div>`);
    const pend = (v.pendencias || []).length ? `<div class="alert alert-warning small py-2 mb-0 mt-2">Falta nos parâmetros: ${v.pendencias.map(escapar).join("; ")}.</div>` : "";
    const devolucao = (v.lancamentos_devolucao || []).length ? sec("Lançamentos na conta (conciliar devolução)", v.lancamentos_devolucao.map((x) =>
        `<div class="pd-linha pd-linha-item"><span>${dataBr(x.data)} · ${escapar(x.texto)}</span><span class="${x.natureza === "D" ? "mkt-negativo" : ""}">${x.natureza === "D" ? "−" : ""}${moeda(x.valor)}</span></div>`).join("")) : "";
    const corpo = `${sec("Situação", `<div class="mb-2">${seloSituacao(v, false)}</div><div class="small">${escapar(v.motivo)}</div>${pend}`)}${sec("Resumo", indicadores)}${despesas}${secaoComissoes(v)}${pedido}${titulos}${devolucao}${movs}${blocoHistorico({ endpoint: `/conciliacao_marketplace/contas/${ctx.conta().id}/vendas/${encodeURIComponent(v.chave)}/historico` })}`;

    const principais = acoesDaVenda(v).filter(([, , , o]) => o.principal);
    return {
        titulo: v.numero ? `Pedido ${escapar(v.numero)}` : escapar(v.tipo_texto),
        subtitulo: `${dataBr(v.data)}${v.parcelas ? ` · ${textoParcelas(v.parcelas)}` : ""}${v.referencia && !v.numero ? ` · ${escapar(v.referencia)}` : ""}`,
        corpo,
        rodape: `${principais.map((a) => botaoPrincipal(a, v)).join("")}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(v, { previaAberta: true })}</div>
            </div>`,
    };
}

const arquivoOuApi = (conta) => (plataforma(conta).arquivo ? "Linhas do relatório" : "Movimentos");

const painel = criarPainelDetalhe({
    chave: "conciliacao_marketplace",
    carregar: async (chave) => {
        const v = estado.porChave.get(String(chave));
        if (!v) throw { status: 404, mensagem: "Venda fora do período ou da conta escolhida." };
        return v;
    },
    desenhar: desenharPrevia,
});

let mostrarNaGrid = (chave) => painel.abrir(chave);

$(document).on("click", "[data-acao-mkt]", function (e) {
    e.preventDefault();
    const acao = $(this).attr("data-acao-mkt");
    const v = estado.porChave.get($(this).attr("data-codigo"));
    if (!v) return null;
    if (acao === "ver") return mostrarNaGrid(v.chave);
    if (acao === "titulo") { location.href = `${base()}/financial/receipts/view/${encodeURIComponent(v.titulos[0].id)}`; return null; }
    if (acao === "baixar") return baixar(ctx, [v.chave]);
    if (acao === "devolucao") return conciliarDevolucao(ctx, [v.chave]);
    if (acao === "diferenca") return aceitarDiferenca(ctx, v, true);
    if (acao === "desfazer_diferenca") return aceitarDiferenca(ctx, v, false);
    if (acao === "vincular") return vincular(ctx, v);
    if (acao === "desvincular") return vincular(ctx, v, true);
    if (acao === "avulso") return lancarAvulso(ctx, [v.chave]);
    if (acao === "ignorar") return ignorar(ctx, [v.chave]);
    if (acao === "voltar") return voltar(ctx, [v.chave]);
    if (acao.startsWith("estornar:")) return estornarVenda(ctx, Number(acao.split(":")[1]), v);
    return null;
});

// ---------------------------------------------------------------- eventos

function exportar(formato) {
    const conta = ctx.conta();
    if (!conta) return Swal.fire({ icon: "info", title: "Escolha a conta", text: "Cadastre e escolha a conta antes de exportar." });
    const f = lerFiltros();
    const selecionados = ctx.selecionadas();
    const q = new URLSearchParams({ conta: conta.id, data_inicial: f.data_inicial, data_final: f.data_final, situacao: estado.situacao, texto: f.texto, selecionados: selecionados.join(",") });
    return abrirExportacao({ url: `${base()}/financial/marketplace_reconciliation/exportar/${formato}?${q}`, formato, tabela: estado.tabela, titulo: "Conciliação marketplace" });
}

let temporizador = null;
$(async () => {
    const salvos = filtrosSalvos();
    $("#filtro_data_inicial").val((salvos && salvos.data_inicial) || inicioDoMesISO());
    $("#filtro_data_final").val((salvos && salvos.data_final) || hojeISO());
    $("#filtro_texto").val((salvos && salvos.texto) || "");
    estado.situacao = salvos && salvos.situacao !== undefined ? salvos.situacao : "";
    await carregarContas();
    await carregar();

    $("#filtro_conta").on("change", ajustarBotoes);
    $("#filtro_conta, #filtro_data_inicial, #filtro_data_final").on("change", () => carregar(false));
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => { guardarFiltros(); filtrarGrid(); }, 300); });
    $("#situacoes").on("click", ".mkt-situacao", function () {
        estado.situacao = String($(this).data("situacao") || "");
        $("#situacoes .mkt-situacao").removeClass("ativo");
        $(this).addClass("ativo");
        guardarFiltros();
        filtrarGrid();
    });
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_data_inicial").val(inicioDoMesISO());
        $("#filtro_data_final").val(hojeISO());
        estado.situacao = "";
        carregar(false);
    });
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
    $("#btnImportar").on("click", () => importarArquivo(ctx));
    $("#btnBuscar").on("click", () => buscarNaApi(ctx));
    $("#btnContas").on("click", () => abrirContas(ctx));
    $(document).on("click", "#lnkCadastrarConta", (e) => { e.preventDefault(); $("#btnContas").trigger("click"); });
    $("#btnLotes").on("click", () => abrirLotes(ctx));
    $("#btnBaixarSel").on("click", () => baixar(ctx, ctx.selecionadas().filter((c) => (ctx.venda(c) || {}).situacao === "CONCILIAVEL")));
    $("#btnDevolucaoSel").on("click", () => conciliarDevolucao(ctx, ctx.selecionadas().filter((c) => ((ctx.venda(c) || {}).acoes || []).includes("conciliar_devolucao"))));
    $("#btnAvulsoSel").on("click", () => lancarAvulso(ctx, ctx.selecionadas().filter((c) => ((ctx.venda(c) || {}).acoes || []).includes("avulso"))));
    $("#btnIgnorarSel").on("click", () => ignorar(ctx, ctx.selecionadas().filter((c) => ((ctx.venda(c) || {}).acoes || []).includes("ignorar"))));
    // Volta da importação ou da prévia aberta antes
    const p = new URLSearchParams(location.search);
    if (p.get("importar") === "1") importarArquivo(ctx);
    // Cartões da Loja de integrações (Pagar.me e Mercado Pago): abre direto em Contas e parâmetros
    if (p.get("contas") === "1") $("#btnContas").trigger("click");
    // Volta da autorização da loja na Shopee (a API redireciona com marketplace_conexao=ok|erro e a mensagem)
    if (p.get("marketplace_conexao")) {
        const ok = p.get("marketplace_conexao") === "ok";
        Swal.fire({ icon: ok ? "success" : "warning", title: ok ? "Loja conectada" : "Não foi possível conectar", text: p.get("mensagem") || "", confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        p.delete("marketplace_conexao");
        p.delete("mensagem");
        history.replaceState(null, "", `${location.pathname}${p.toString() ? `?${p}` : ""}`);
    }
});
