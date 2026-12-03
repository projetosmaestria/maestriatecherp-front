import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Ranqueamento de Vendas em Tempo Real (GET /ranqueamento_vendas/tempo_real), como o TFRM_DashboardRanqueVendasTempoReal
 * do desktop: hoje, a semana ou o mês (ou o período de uma meta), por vendedor ou por departamento, com meta, % da meta,
 * média por dia útil, estimativa, pedidos e clientes. Feito para ficar aberto numa TV: atualiza sozinho, pode alternar os
 * períodos a cada atualização e abre em tela cheia. As opções (empresas, departamentos, permissões) são as mesmas do
 * Ranqueamento de Vendas (GET /ranqueamento_vendas/opcoes); as escolhas ficam guardadas neste navegador.
 */

const GUARDA = "saxweb_ranque_tempo_real";
const ORDEM_PERIODOS = ["dia", "semana", "mes"];

let tela = null;
let ultimo = null;
let relogio = null;
let carregando = false;
// Filtro trocado enquanto o ranking carregava: consulta de novo ao terminar (senão a tela ficaria com os filtros antigos)
let pendente = false;

const lerFiltros = () => ({
    periodo: $("#filtro_periodo").val(), agrupar: $("#filtro_agrupar").val(),
    meta: $("#filtro_periodo").val() === "mes" ? $("#filtro_meta").val() : "",
    empresa: $("#filtro_empresa").val(), vendedor: $("#filtro_vendedor").val(), departamento: $("#filtro_departamento").val(),
});
const casas = () => (ultimo || tela).parametros.casas_decimais;
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas(), maximumFractionDigits: casas() });
const pct = (v) => (v === null || v === undefined ? "—" : `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const nomeDe = (l) => (ultimo.parametros.exibir_apelido && l.apelido ? l.apelido : l.nome);
const hora = (iso) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function guardar() {
    const f = lerFiltros();
    localStorage.setItem(GUARDA, JSON.stringify({
        ...f, meta: $("#filtro_meta").val(), vendedor_texto: $("#filtro_vendedor_texto").val(),
        intervalo: $("#filtro_intervalo").val(), alternar: $("#filtro_alternar").val(),
    }));
}

function restaurar() {
    let g = {};
    try { g = JSON.parse(localStorage.getItem(GUARDA) || "{}"); } catch (e) { g = {}; }
    if (ORDEM_PERIODOS.includes(g.periodo)) $("#filtro_periodo").val(g.periodo);
    if (["vendedor", "departamento"].includes(g.agrupar)) $("#filtro_agrupar").val(g.agrupar);
    if (g.empresa && $(`#filtro_empresa option[value="${g.empresa}"]`).length) $("#filtro_empresa").val(g.empresa);
    if (tela.pode.outros_vendedores && g.vendedor) { $("#filtro_vendedor").val(g.vendedor); $("#filtro_vendedor_texto").val(g.vendedor_texto || g.vendedor); }
    if (tela.pode.outros_departamentos && g.departamento && $(`#filtro_departamento option[value="${g.departamento}"]`).length) $("#filtro_departamento").val(g.departamento);
    if (g.intervalo !== undefined && $(`#filtro_intervalo option[value="${g.intervalo}"]`).length) $("#filtro_intervalo").val(g.intervalo);
    if (g.alternar) $("#filtro_alternar").val(g.alternar);
    return g;
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [$("#filtro_periodo option:selected").text(), f.agrupar === "departamento" ? "Por departamento" : "Por vendedor"];
    if (f.meta) partes.push(`Meta ${$("#filtro_meta option:selected").text()}`);
    partes.push(f.empresa ? `Empresa ${$("#filtro_empresa option:selected").text()}` : "Todas as empresas");
    if (f.vendedor) partes.push(`Vendedor ${$("#filtro_vendedor_texto").val()}`);
    if (f.departamento) partes.push(`Departamento ${$("#filtro_departamento option:selected").text()}`);
    return partes.join(" · ");
}

function ajudaParametros(r) {
    const p = r.parametros;
    const itens = [
        p.somar_frete ? "o frete entra nas vendas" : "sem o frete",
        p.descontar_devolucoes ? "as devoluções são descontadas" : "sem descontar as devoluções",
        p.com_transacoes ? "só as transações escolhidas nos parâmetros" : "todas as transações de venda",
        p.tipo_minimo === "CADASTRO_METAS" ? "mínimo pela meta do vendedor, proporcional aos dias úteis até hoje" : "mínimo fixo proporcional aos dias úteis até hoje",
    ];
    if (p.divisor > 1) itens.push(`valores divididos por ${p.divisor.toLocaleString("pt-BR")}`);
    $("#ajuda_parametros").html(`Pelos Parâmetros de Ranque de Vendas (Parâmetros do sistema): ${itens.map(escapar).join(", ")}.
        Dias úteis de segunda a sexta. A média é a venda ÷ os dias úteis já passados e a estimativa, a média × os dias úteis do período.
        Para outro período, use o Ranqueamento de Vendas (por período).`);
}

function desenharMetas(r) {
    const atual = $("#filtro_meta").val() || String(r.filtros.meta || "");
    const metas = r.metas_disponiveis || [];
    $("#filtro_meta").html(`<option value="">Mês corrente</option>${metas.map((m) => `<option value="${m.codigo}">${escapar(m.descricao || `Meta ${m.codigo}`)} (${dataBr(m.de)} a ${dataBr(m.ate)})</option>`).join("")}`);
    if (atual && metas.some((m) => String(m.codigo) === atual)) $("#filtro_meta").val(atual);
    $("#grupo_meta").toggleClass("d-none", $("#filtro_periodo").val() !== "mes" || !metas.length);
}

function desenharResumo(r) {
    const c = r.calendario;
    const cards = [];
    if (r.valores) {
        cards.push(["Vendas", numero(r.totais.liquido)]);
        if (r.totais.meta > 0) cards.push(["Meta do período", numero(r.totais.meta)], ["% da meta", pct((r.totais.liquido / r.totais.meta) * 100)]);
        cards.push(["Estimado no período", numero(r.totais.estimado)]);
    }
    cards.push(["Dias úteis", `${c.decorridos} de ${c.dias_uteis}`], ["Pedidos", (r.totais.pedidos || 0).toLocaleString("pt-BR")], ["Abaixo do mínimo", (r.totais.abaixo_minimo || 0).toLocaleString("pt-BR")]);
    $("#resumo").html(cards.map(([t, v]) => `<div class="card"><div class="card-body py-2"><div class="small text-muted">${escapar(t)}</div><div class="valor">${escapar(v)}</div></div></div>`).join(""));
}

function cabecalho(r, porDepto) {
    const v = r.valores;
    return `<tr><th class="text-center">${porDepto ? "Posição no depto" : "Posição"}</th><th>Vendedor</th>
        ${v ? `<th class="text-right">Vendas</th><th class="text-right col-detalhe">Meta</th><th class="col-detalhe">% da meta</th>
        <th class="text-right col-detalhe">Média por dia</th><th class="text-right col-detalhe">Estimado</th>` : ""}
        ${porDepto && v ? '<th class="text-right col-detalhe">Acumulado</th>' : ""}
        <th class="text-right col-detalhe">Pedidos</th><th class="text-right col-detalhe">Clientes</th></tr>`;
}

function linhaVendedor(r, l, porDepto) {
    const v = r.valores;
    const pos = porDepto ? l.posicao_departamento : l.posicao;
    const depto = !porDepto && l.departamento_nome ? `<div class="selo-depto">${l.cor ? `<span class="bolinha" style="background:${escapar(l.cor)}"></span>` : ""}${escapar(l.departamento_nome)}</div>` : "";
    const minimo = l.abaixo_minimo ? `<div class="selo-minimo">abaixo do mínimo${v ? ` (${numero(l.minimo)})` : ""}</div>` : "";
    const largura = Math.min(Number(l.percentual_meta) || 0, 100);
    const valores = v ? `<td class="text-right text-nowrap col-vendas"><b>${numero(l.liquido)}</b></td>
        <td class="text-right text-nowrap col-detalhe">${l.meta ? numero(l.meta) : "—"}</td>
        <td class="col-detalhe text-nowrap">${pct(l.percentual_meta)}${l.meta ? `<div class="barra-meta"><span class="${largura >= 100 ? "atingida" : ""}" style="width:${largura}%"></span></div>` : ""}</td>
        <td class="text-right text-nowrap col-detalhe">${numero(l.media_dia)}</td>
        <td class="text-right text-nowrap col-detalhe">${numero(l.estimado)}</td>` : "";
    const pedidos = `${(l.pedidos || 0).toLocaleString("pt-BR")}${v && l.pedidos_valor ? `<div class="small text-muted">${numero(l.pedidos_valor)}</div>` : ""}`;
    return `<tr class="${l.abaixo_minimo ? "abaixo-minimo" : ""}">
        <td class="text-center"><span class="posicao-rk ${pos <= 3 ? `p${pos}` : ""}">${pos}</span></td>
        <td><span class="grid-titulo">${escapar(nomeDe(l))}</span> <small class="text-muted">${l.chave}</small>${depto}${minimo}</td>
        ${valores}
        ${porDepto && v ? `<td class="text-right text-nowrap col-detalhe">${numero(l.acumulado)}</td>` : ""}
        <td class="text-right text-nowrap col-detalhe">${pedidos}</td>
        <td class="text-right col-detalhe">${(l.clientes || 0).toLocaleString("pt-BR")}</td>
    </tr>`;
}

function desenharTabela(r) {
    const porDepto = r.filtros.agrupar === "departamento" && Array.isArray(r.departamentos);
    $("#cabecalho_ranking").html(cabecalho(r, porDepto));
    const colunas = $("#cabecalho_ranking th").length;
    if (!r.linhas.length) { $("#linhas_ranking").html(`<tr><td colspan="${colunas}" class="text-muted p-3">Nenhum vendedor com "Gerar ranque de vendas" nos filtros escolhidos.</td></tr>`); return; }
    if (!porDepto) { $("#linhas_ranking").html(r.linhas.map((l) => linhaVendedor(r, l, false)).join("")); return; }
    $("#linhas_ranking").html(r.departamentos.map((d) => {
        const total = r.valores ? ` · ${numero(d.liquido)}${d.meta ? ` de ${numero(d.meta)} (${pct((d.liquido / d.meta) * 100)})` : ""}` : "";
        const abaixo = d.abaixo_minimo ? ` · ${d.abaixo_minimo} abaixo do mínimo` : "";
        return `<tr class="linha-depto"><td class="text-center"><span class="posicao-rk ${d.posicao <= 3 ? `p${d.posicao}` : ""}">${d.posicao}</span></td>
            <td colspan="${colunas - 1}">${d.cor ? `<span class="bolinha mr-1" style="background:${escapar(d.cor)}"></span>` : ""}${escapar(d.nome)}<span class="font-weight-normal text-muted">${escapar(total + abaixo)}</span></td></tr>
            ${d.vendedores.map((l) => linhaVendedor(r, l, true)).join("")}`;
    }).join(""));
}

function agendar() {
    clearTimeout(relogio);
    const minutos = Number($("#filtro_intervalo").val()) || 0;
    if (!minutos) return;
    relogio = setTimeout(() => {
        if ($("#filtro_alternar").val() === "S") {
            const i = ORDEM_PERIODOS.indexOf($("#filtro_periodo").val());
            $("#filtro_periodo").val(ORDEM_PERIODOS[(i + 1) % ORDEM_PERIODOS.length]);
        }
        atualizar(false);
    }, minutos * 60 * 1000);
}

function situacao(r) {
    const minutos = Number($("#filtro_intervalo").val()) || 0;
    const proxima = minutos ? ` · próxima em ${minutos} min${$("#filtro_alternar").val() === "S" ? " (alternando o período)" : ""}` : "";
    $("#situacao").text(`Atualizado às ${hora(r.gerado_em)}${proxima}`);
}

async function atualizar(forcar = true) {
    if (carregando) {
        pendente = true;
        return;
    }
    carregando = true;
    const f = lerFiltros();
    guardar();
    if (f.periodo !== "mes") $("#grupo_meta").addClass("d-none");
    const $b = $("#btnAtualizar").prop("disabled", true);
    if (!ultimo) $("#linhas_ranking").html('<tr><td class="text-muted p-3">Montando o ranking...</td></tr>');
    const r = await consultarApi("/ranqueamento_vendas/tempo_real", { ...f, ...(forcar ? { atualizar: 1 } : {}) });
    $b.prop("disabled", false);
    carregando = false;
    if (pendente) {
        pendente = false;
        atualizar(forcar);
        return;
    }
    if (!r.ok) {
        // Na TV um erro passageiro não apaga o ranking: avisa e tenta de novo no próximo ciclo
        if (!ultimo) $("#linhas_ranking").html("");
        $("#situacao").text("Não foi possível atualizar agora; nova tentativa no próximo ciclo.");
        if (forcar || !ultimo) avisarErroApi(r, "Ranqueamento em Tempo Real");
        agendar();
        return;
    }
    ultimo = r.dados;
    const de = dataBr(r.dados.filtros.de);
    const ate = dataBr(r.dados.filtros.ate);
    // Com uma meta escolhida, o período é o da meta (não o mês corrente)
    const nomePeriodo = r.dados.meta ? r.dados.meta.descricao || `Meta ${r.dados.meta.codigo}` : r.dados.periodos[r.dados.filtros.periodo] || "Ranking";
    $("#titulo_ranking").text(`${nomePeriodo} · ${de === ate ? de : `${de} a ${ate}`}`);
    desenharMetas(r.dados);
    ajudaParametros(r.dados);
    desenharResumo(r.dados);
    desenharTabela(r.dados);
    situacao(r.dados);
    agendar();
}

function aplicarPermissoes() {
    const { pode, usuario } = tela;
    if (!pode.outros_vendedores) {
        $("#filtro_vendedor").val(usuario.codigo);
        $("#filtro_vendedor_texto").val(`${usuario.codigo} - ${usuario.nome || ""}`).attr("title", "Sem a permissão 394.02 (Visualizar outros vendedores)");
        $("#btnBuscarVendedor, #btnLimparVendedor").prop("disabled", true);
    }
    if (!pode.outros_departamentos) {
        $("#filtro_departamento").val(String(usuario.departamento || "")).prop("disabled", true).attr("title", "Sem a permissão 394.03 (Visualizar outros departamentos)");
    }
}

$(async function () {
    const op = await consultarApi("/ranqueamento_vendas/opcoes");
    if (!op.ok) { $("#linhas_ranking").html(""); avisarErroApi(op, "Ranqueamento em Tempo Real"); return; }
    tela = op.dados;
    $("#filtro_empresa").append(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_departamento").append(tela.departamentos.map((d) => `<option value="${d.codigo}">${escapar(d.nome)}</option>`).join(""));
    const guardado = restaurar();
    aplicarPermissoes();
    // A meta guardada só existe depois da primeira consulta (as metas em andamento vêm com o ranking)
    if (guardado.meta && guardado.periodo === "mes") $("#filtro_meta").html(`<option value="">Mês corrente</option><option value="${escapar(guardado.meta)}" selected>Meta ${escapar(guardado.meta)}</option>`);

    $("#filtros").on("submit", () => atualizar(true));
    $("#filtro_periodo, #filtro_agrupar, #filtro_meta, #filtro_empresa, #filtro_departamento").on("change", () => atualizar(false));
    $("#filtro_intervalo, #filtro_alternar").on("change", () => { guardar(); if (ultimo) situacao(ultimo); agendar(); });
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({ titulo: "Vendedor", params: { ativo: "" }, aoSelecionar: (c) => { $("#filtro_vendedor").val(c.codigo); $("#filtro_vendedor_texto").val(textoColaborador(c)); atualizar(false); } }));
    $("#btnLimparVendedor").on("click", () => { $("#filtro_vendedor, #filtro_vendedor_texto").val(""); atualizar(false); });
    $("#btnTelaCheia").on("click", () => {
        const area = document.getElementById("area_ranking");
        if (document.fullscreenElement) document.exitFullscreen();
        else if (area.requestFullscreen) area.requestFullscreen();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!ultimo) { toastr["info"]("Aguarde o ranking carregar antes de exportar."); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ ...lerFiltros(), descricao_filtros: descreverFiltros() });
        abrirExportacao({ url: `${base()}/general/sales_ranking/tempo_real/exportar/${formato}?${params}`, formato, titulo: "Ranqueamento em Tempo Real" });
    });
    atualizar(false);
});
