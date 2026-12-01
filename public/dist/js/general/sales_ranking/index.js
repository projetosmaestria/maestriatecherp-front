import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Ranqueamento de Vendas (GET /ranqueamento_vendas), como o TFRM_DashboardRanqueamentoVendas do desktop: filtros
 * (os campos sem permissão ficam travados no que a API impõe), ranking por vendedor ou departamento com a posição,
 * os valores (com a 394.04), o mínimo esperado em vermelho, o gráfico e a tela cheia.
 */

let tela = null;
let grafico = null;
let ultimo = null;

const visao = () => $("#filtro_visao").val();
const lerFiltros = () => ({
    visao: visao(), empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
    vendedor: $("#filtro_vendedor").val(), departamento: $("#filtro_departamento").val(),
});
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: tela.parametros.casas_decimais, maximumFractionDigits: tela.parametros.casas_decimais });
const nomeDe = (l, porDepto) => (!porDepto && tela.parametros.exibir_apelido && l.apelido ? l.apelido : l.nome);

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [`Por ${f.visao === "departamento" ? "departamento" : "vendedor"}`, `Saída de ${dataBr(f.de)} até ${dataBr(f.ate)}`];
    partes.push(f.empresa ? `Empresa ${$("#filtro_empresa option:selected").text()}` : "Todas as empresas");
    if (f.vendedor) partes.push(`Vendedor ${$("#filtro_vendedor_texto").val()}`);
    if (f.departamento) partes.push(`Departamento ${$("#filtro_departamento option:selected").text()}`);
    return partes.join(" · ");
}

function ajudaParametros() {
    const p = tela.parametros;
    const itens = [
        p.somar_frete ? "o frete entra nas vendas" : "sem o frete",
        p.descontar_devolucoes ? "as devoluções são descontadas" : "sem descontar as devoluções",
        p.com_transacoes ? "só as transações escolhidas nos parâmetros" : "todas as transações de venda",
        p.tipo_minimo === "CADASTRO_METAS" ? "mínimo proporcional à meta do vendedor (Metas de Vendas)" : `mínimo de ${numero(p.valor_minimo)}`,
    ];
    if (p.divisor > 1) itens.push(`valores divididos por ${p.divisor.toLocaleString("pt-BR")}`);
    $("#ajuda_parametros").html(`Pelos Parâmetros de Ranque de Vendas: ${itens.map(escapar).join(", ")}. Só entram os vendedores marcados para gerar o ranque de vendas.
        A venda abaixo do mínimo fica em vermelho.`);
}

function desenharResumo(r) {
    const porDepto = r.filtros.visao === "departamento";
    const qtd = r.linhas.length;
    const cards = [[porDepto ? "Departamentos" : "Vendedores", qtd.toLocaleString("pt-BR")]];
    if (r.valores) {
        cards.push(["Vendas no período", numero(r.totais.liquido)]);
        if (r.parametros.descontar_devolucoes) cards.push(["Devoluções descontadas", numero(r.totais.devolucao)]);
    }
    cards.push(["Abaixo do mínimo", r.totais.abaixo_minimo.toLocaleString("pt-BR")]);
    $("#resumo").html(cards.map(([t, v]) => `<div class="card"><div class="card-body py-2"><div class="small text-muted">${escapar(t)}</div><div class="valor">${escapar(v)}</div></div></div>`).join(""));
}

function desenharTabela(r) {
    const porDepto = r.filtros.visao === "departamento";
    const v = r.valores;
    const colsValores = v ? `<th class="text-right col-detalhe">Total bruto</th><th class="text-right col-detalhe">Descontos</th>${r.parametros.descontar_devolucoes ? '<th class="text-right col-detalhe">Devoluções</th>' : ""}<th class="text-right">Vendas</th>` : "";
    $("#cabecalho_ranking").html(`<tr><th class="text-center">Posição</th><th>${porDepto ? "Departamento" : "Vendedor"}</th>${colsValores}</tr>`);
    $("#titulo_tabela").text(porDepto ? "Ranking dos departamentos" : "Ranking dos vendedores");
    if (!r.linhas.length) { $("#linhas_ranking").html(`<tr><td colspan="7" class="text-muted p-3">Nenhum ${porDepto ? "departamento" : "vendedor"} com "Gerar ranque de vendas" nos filtros escolhidos.</td></tr>`); return; }
    $("#linhas_ranking").html(r.linhas.map((l) => {
        const depto = !porDepto && l.departamento_nome ? `<div class="selo-depto">${l.cor ? `<span class="bolinha" style="background:${l.cor}"></span>` : ""}${escapar(l.departamento_nome)}</div>` : "";
        const corDepto = porDepto && l.cor ? `<span class="bolinha" style="background:${l.cor};display:inline-block;width:.75rem;height:.75rem;border-radius:50%;margin-right:.35rem"></span>` : "";
        const minimo = l.abaixo_minimo ? `<div class="selo-minimo">abaixo do mínimo${v ? ` (${numero(l.minimo)}${l.minimo_pela_meta ? " pela meta" : ""})` : ""}</div>` : "";
        const valores = v ? `<td class="text-right text-nowrap col-detalhe">${numero(l.bruto)}</td><td class="text-right text-nowrap col-detalhe">${numero(l.desconto)}</td>
            ${r.parametros.descontar_devolucoes ? `<td class="text-right text-nowrap col-detalhe">${numero(l.devolucao)}</td>` : ""}
            <td class="text-right text-nowrap col-vendas"><b>${numero(l.liquido)}</b></td>` : "";
        return `<tr class="${l.abaixo_minimo ? "abaixo-minimo" : ""}">
            <td class="text-center"><span class="posicao-rk ${l.posicao <= 3 ? `p${l.posicao}` : ""}">${l.posicao}</span></td>
            <td>${corDepto}<span class="grid-titulo">${escapar(nomeDe(l, porDepto))}</span>${!porDepto ? ` <small class="text-muted">${l.chave}</small>` : ""}${depto}${!v ? minimo : ""}${v ? minimo : ""}</td>
            ${valores}
        </tr>`;
    }).join(""));
}

function desenharGrafico(r) {
    $("#coluna_grafico").toggleClass("d-none", !r.valores || !r.linhas.length);
    if (!r.valores || !r.linhas.length) return;
    const porDepto = r.filtros.visao === "departamento";
    const linhas = r.linhas.slice(0, 30);
    const cores = linhas.map((l) => (l.abaixo_minimo ? "#e57373" : l.cor || "#375265"));
    $(".grafico-ranking").css("height", `${Math.max(18, linhas.length * 1.6)}rem`);
    if (grafico) grafico.destroy();
    grafico = new Chart(document.getElementById("grafico_ranking").getContext("2d"), {
        type: "horizontalBar",
        data: { labels: linhas.map((l) => `${l.posicao}º ${nomeDe(l, porDepto)}`), datasets: [{ data: linhas.map((l) => l.liquido), backgroundColor: cores }] },
        options: {
            maintainAspectRatio: false, legend: { display: false },
            tooltips: { callbacks: { label: (item) => numero(item.xLabel) } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, callback: (v) => numero(v) } }], yAxes: [{ ticks: { autoSkip: false } }] },
        },
    });
}

async function filtrar() {
    const f = lerFiltros();
    if (f.de && f.ate && f.de > f.ate) { toastr["warning"]("A data inicial é maior que a final."); return; }
    const $b = $("#btnFiltrar").prop("disabled", true);
    $("#linhas_ranking").html('<tr><td class="text-muted p-3">Montando o ranking...</td></tr>');
    const r = await consultarApi("/ranqueamento_vendas/", f);
    $b.prop("disabled", false);
    if (!r.ok) { $("#linhas_ranking").html(""); avisarErroApi(r, "Ranqueamento de Vendas"); return; }
    ultimo = r.dados;
    // A API devolve o período/vendedor/departamento que valeram (travados sem a permissão)
    $("#filtro_de").val(r.dados.filtros.de);
    $("#filtro_ate").val(r.dados.filtros.ate);
    $("#titulo_tela_cheia").text(`Ranking de vendas · ${dataBr(r.dados.filtros.de)} a ${dataBr(r.dados.filtros.ate)}`);
    desenharResumo(r.dados);
    desenharTabela(r.dados);
    desenharGrafico(r.dados);
}

function aplicarPermissoes() {
    const { pode, usuario, periodo } = tela;
    $("#filtro_de").val(periodo.de);
    $("#filtro_ate").val(periodo.ate);
    $("#filtro_de, #filtro_ate").prop("disabled", !pode.periodo).attr("title", pode.periodo ? null : "Sem a permissão 394.05 (Filtrar período): vale o mês corrente");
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
    if (!op.ok) { $("#linhas_ranking").html(""); avisarErroApi(op, "Ranqueamento de Vendas"); return; }
    tela = op.dados;
    $("#filtro_empresa").append(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_departamento").append(tela.departamentos.map((d) => `<option value="${d.codigo}">${escapar(d.nome)}</option>`).join(""));
    aplicarPermissoes();
    ajudaParametros();

    $("#filtros").on("submit", filtrar);
    $("#filtro_visao").on("change", filtrar);
    $("#filtro_de").on("change", function () { // como o desktop: a data final vai para o fim do mês da inicial
        if (!this.value) return;
        const [a, m] = this.value.split("-").map(Number);
        const fim = new Date(a, m, 0);
        $("#filtro_ate").val(`${a}-${String(m).padStart(2, "0")}-${String(fim.getDate()).padStart(2, "0")}`);
    });
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({ titulo: "Vendedor", params: { ativo: "" }, aoSelecionar: (c) => { $("#filtro_vendedor").val(c.codigo); $("#filtro_vendedor_texto").val(textoColaborador(c)); } }));
    $("#btnLimparVendedor").on("click", () => $("#filtro_vendedor, #filtro_vendedor_texto").val(""));
    $("#btnTelaCheia").on("click", () => {
        const area = document.getElementById("area_ranking");
        if (document.fullscreenElement) document.exitFullscreen();
        else if (area.requestFullscreen) area.requestFullscreen();
    });
    document.addEventListener("fullscreenchange", () => {
        $("#titulo_tela_cheia").toggleClass("d-none", !document.fullscreenElement);
        if (grafico) grafico.resize();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!ultimo) { toastr["info"]("Filtre o ranking antes de exportar."); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ ...lerFiltros(), descricao_filtros: descreverFiltros() });
        abrirExportacao({ url: `${base()}/general/sales_ranking/exportar/${formato}?${params}`, formato, titulo: "Ranqueamento de Vendas" });
    });
    filtrar();
});
