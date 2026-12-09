import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, dataBr, base, moeda, janela, tabela, falhou } from "../../helpers/acoes_registro.js";
import { linkPermitido } from "../../helpers/permissao.js";

/*
 * Dashboard de metas (GET /meta_venda/:id/dashboard, 393.06), como o TFRM_DashboardMetasVendas do desktop e com as
 * correções da API (docs/metas/dashboard_metas.md na api): meta escolhida, empresa, vendedor e visão por vendedor ou
 * departamento; cards do total; tabela com o progresso (a marca na barra é o esperado até hoje); gráfico acumulado ×
 * meta do total, de um vendedor ou de um departamento (clique na linha); notas que compõem o realizado; exportação e
 * tela cheia. Sem a 033.17 a API devolve só o próprio vendedor e a tela trava o filtro.
 */

const CHAVE = "dashboard_metas_filtros";
const SITUACOES = {
    atingida: "Atingida", no_ritmo: "No ritmo", abaixo: "Abaixo do ritmo", nao_atingida: "Não atingida", futura: "Ainda não começou", sem_meta: "Sem meta",
};
const PERIODOS = { A: "em andamento", F: "ainda não começou", E: "encerrado" };

let ultimo = null;
let grafico = null;
let serie = "";
let carregando = 0;

const pct = (v) => (v === null || v === undefined ? "—" : `${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const valor = (v) => (v === null || v === undefined ? "—" : moeda(v));
const visao = () => $("#filtro_visao").val();
const metaAtual = () => $("#filtro_meta").val();
const filtros = () => ({ empresa: $("#filtro_empresa").val(), vendedor: $("#filtro_vendedor").val() });

function salvar() {
    sessionStorage.setItem(CHAVE, JSON.stringify({ ...filtros(), vendedor_texto: $("#filtro_vendedor_texto").val(), visao: visao(), meta: metaAtual() }));
}
function salvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "{}"); } catch (e) { return {}; }
}

/** Metas que o usuário pode ver (393.06), com a vigente sugerida. */
async function carregarMetas() {
    const r = await consultarApi("/meta_venda/dashboard/metas");
    if (!r.ok) { $("#filtro_meta").html('<option value="">Não foi possível carregar</option>'); avisarErroApi(r, "Dashboard de metas"); return false; }
    const { data, atual } = r.dados;
    if (!data.length) {
        $("#filtro_meta").html('<option value="">Nenhuma meta</option>');
        $("#linhas_tabela").html(`<tr><td class="p-3 text-muted">Nenhuma meta de vendas para mostrar. Cadastre as metas em <a ${linkPermitido(`${base()}/general/sales_goals`, "ver")}>Metas de vendas</a>.</td></tr>`);
        return false;
    }
    $("#filtro_meta").html(data.map((m) => `<option value="${m.codigo}">${escapar(`${m.codigo} - ${m.descricao} · ${m.periodo.texto} · ${m.texto_empresa}${m.ativo === "N" ? " (inativa)" : ""}`)}</option>`).join(""));
    const daUrl = Number($(".tela").data("meta")) || 0;
    const guardada = Number(salvos().meta) || 0;
    const existe = (c) => c && data.some((m) => m.codigo === c);
    $("#filtro_meta").val(String(existe(daUrl) ? daUrl : existe(guardada) ? guardada : atual));
    return true;
}

function descreverFiltros() {
    const partes = [];
    if ($("#filtro_empresa").val()) partes.push(`Empresa ${$("#filtro_empresa option:selected").text()}`);
    if ($("#filtro_vendedor").val()) partes.push(`Vendedor ${$("#filtro_vendedor_texto").val()}`);
    partes.push(visao() === "departamento" ? "Por departamento" : "Por vendedor");
    return partes.join(" · ");
}

function desenharInfo(d) {
    const m = d.meta;
    const c = d.calendario;
    const considera = [m.calculo.impostos && "impostos dentro do preço descontados (ICMS, FCP, PIS, COFINS, ISS)", m.calculo.devolucoes && "devoluções descontadas", m.calculo.fretes && "frete somado"].filter(Boolean);
    const transacoes = m.transacoes.vendas_por_lista ? `${m.transacoes.qtd} transação(ões) escolhida(s)` : "todas as transações de venda";
    $("#info_meta").html([
        `<span>Período <b>${escapar(m.periodo.texto)}</b> (${PERIODOS[c.situacao] || ""})</span>`,
        `<span>Dias úteis <b>${c.decorridos} de ${c.dias_uteis}</b></span>`,
        `<span>Empresa <b>${escapar(m.texto_empresa)}</b></span>`,
        d.empresas_limitadas && !m.filial
            ? `<span class="dm-aviso" title="Liberação em Cadastros > Colaboradores > Liberação de filial"><i class="fas fa-info-circle mr-1"></i>O realizado conta só as vendas ${d.empresas.length ? `das empresas liberadas para você (${escapar(d.empresas.map((e) => e.codigo).join(", "))})` : "das empresas liberadas para você (nenhuma)"}</span>`
            : "",
        `<span>Vendido = produtos e serviços sem o desconto${considera.length ? `, ${escapar(considera.join(", "))}` : ""}</span>`,
        `<span>Contam ${escapar(transacoes)}</span>`,
        m.ativo === "N" ? '<span class="text-danger">Meta inativa</span>' : "",
        `<a ${linkPermitido(`${base()}/general/sales_goals/view/${m.codigo}`, "ver")}><i class="fas fa-external-link-alt mr-1"></i>Abrir a meta</a>`,
    ].filter(Boolean).join(""));
}

function card(titulo, principal, detalhe = "") {
    return `<div class="card"><div class="card-body py-2"><div class="small text-muted">${escapar(titulo)}</div><div class="valor">${principal}</div>${detalhe ? `<div class="detalhe">${detalhe}</div>` : ""}</div></div>`;
}

function desenharResumo(d) {
    const porDepto = visao() === "departamento";
    const t = (porDepto ? d.totais.departamentos : d.totais.vendedores) || d.totais.vendedores || d.totais.departamentos;
    const c = d.calendario;
    if (!t) { $("#resumo").html(card("Realizado", valor(d.totais.geral.realizado), "A meta não tem valores para mostrar o progresso")); return; }
    const diferenca = t.realizado - t.esperado;
    const cards = [
        card("Meta", valor(t.meta), porDepto ? "Soma dos departamentos" : (d.filtros.vendedor ? "Do vendedor" : "Soma dos vendedores")),
        card("Realizado", valor(t.realizado), `${pct(t.percentual)} da meta`),
        card("Falta", valor(t.falta), `<span class="dm-situacao ${t.situacao}">${SITUACOES[t.situacao] || ""}</span>`),
        card("Esperado até hoje", valor(t.esperado), c.situacao === "A" ? `${diferenca >= 0 ? "Acima" : "Abaixo"} em ${moeda(Math.abs(diferenca))}` : "Proporcional aos dias úteis"),
        card("Projeção no fim", valor(t.projecao), t.projecao !== null && t.meta > 0 ? `${pct((t.projecao / t.meta) * 100)} da meta no ritmo atual` : "Sem dias úteis decorridos"),
        card("Necessário por dia útil", valor(t.necessario_dia), c.para_vender ? `${c.para_vender} dia(s) útil(eis) para vender, contando hoje` : "Período encerrado"),
    ];
    const foraDaMeta = d.totais.geral.realizado - (d.totais.vendedores ? d.totais.vendedores.realizado : 0);
    if (!porDepto && Math.abs(foraDaMeta) >= 0.01) cards.push(card("Vendedores sem meta", valor(foraDaMeta), "Fora do total da meta"));
    $("#resumo").html(cards.join(""));
}

function barra(r, fracao) {
    const largura = Math.max(0, Math.min(100, Number(r.percentual) || 0));
    const marca = r.meta > 0 ? `<i style="left:${Math.min(100, fracao * 100).toFixed(1)}%" title="Esperado até hoje: ${escapar(moeda(r.esperado))}"></i>` : "";
    return `<div class="dm-barra ${r.situacao}" role="progressbar" aria-valuenow="${largura}" aria-valuemin="0" aria-valuemax="100"><span style="width:${largura}%"></span>${marca}</div>`;
}

function desenharTabela(d) {
    const porDepto = visao() === "departamento";
    const linhas = porDepto ? d.departamentos : d.vendedores;
    $("#titulo_tabela").text(porDepto ? "Departamentos" : "Vendedores");
    $("#cabecalho_tabela").html(`<tr><th>${porDepto ? "Departamento" : "Vendedor"}</th><th class="text-right col-detalhe">Meta</th><th class="text-right">Realizado</th>
        <th class="col-detalhe" style="min-width:7rem">Progresso</th><th class="text-right col-detalhe">Projeção</th><th class="col-detalhe">Situação</th><th></th></tr>`);
    if (!linhas.length) {
        const motivo = porDepto && d.filtros.restrito ? "Sem a permissão 033.17 (Ver faturamentos de outros vendedores) a visão por departamento não aparece." : "Nenhuma venda nem meta para mostrar com os filtros escolhidos.";
        $("#linhas_tabela").html(`<tr><td colspan="7" class="text-muted p-3">${escapar(motivo)}</td></tr>`);
        return;
    }
    $("#linhas_tabela").html(linhas.map((r) => {
        const chave = `${porDepto ? "departamento" : "vendedor"}:${r.codigo}`;
        const nome = porDepto ? r.nome : r.apelido || r.nome;
        const cor = r.cor ? `<span class="d-inline-block rounded-circle mr-1" style="width:.7rem;height:.7rem;background:${escapar(r.cor)}"></span>` : "";
        const sub = porDepto ? `${r.vendedores} vendedor(es)` : [r.apelido ? r.nome : "", r.departamento_nome, `código ${r.codigo}`].filter(Boolean).join(" · ");
        return `<tr class="dm-linha ${r.sem_meta ? "dm-sem-meta" : ""} ${serie === chave ? "selecionada" : ""}" data-serie="${chave}" tabindex="0">
            <td>${cor}<span class="grid-titulo">${escapar(nome)}</span><div class="grid-subtitulo col-detalhe-bloco">${escapar(sub)}</div><span class="dm-situacao ${r.situacao} so-celular">${SITUACOES[r.situacao] || ""}</span></td>
            <td class="text-right grid-numero text-nowrap col-detalhe">${r.sem_meta ? '<span class="text-muted">sem meta</span>' : valor(r.meta)}</td>
            <td class="text-right grid-numero text-nowrap"><b>${valor(r.realizado)}</b><div class="grid-subtitulo so-celular">${r.sem_meta ? "sem meta" : `de ${valor(r.meta)} · ${pct(r.percentual)}`}</div></td>
            <td class="col-detalhe">${r.sem_meta ? "" : `${barra(r, d.calendario.fracao)}<small class="text-muted">${pct(r.percentual)}</small>`}</td>
            <td class="text-right grid-numero text-nowrap col-detalhe">${r.sem_meta ? "" : valor(r.projecao)}</td>
            <td class="col-detalhe"><span class="dm-situacao ${r.situacao}">${SITUACOES[r.situacao] || ""}</span></td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-notas" data-tipo="${porDepto ? "departamento" : "vendedor"}" data-codigo="${r.codigo}" data-nome="${escapar(nome)}" title="Notas que compõem o realizado" aria-label="Notas que compõem o realizado"><i class="fas fa-receipt"></i><span class="ml-1 col-detalhe-texto">Notas</span></button></td>
        </tr>`;
    }).join(""));
}

function desenharGrafico(d) {
    const s = d.serie;
    $("#titulo_grafico").text(`Acumulado × meta · ${s.titulo}`);
    $("#btnSerieTodos").toggleClass("d-none", !serie || d.filtros.restrito);
    const rotulos = s.pontos.map((p) => dataBr(p.dia).slice(0, 5));
    if (grafico) grafico.destroy();
    grafico = new Chart(document.getElementById("grafico_meta").getContext("2d"), {
        type: "line",
        data: {
            labels: rotulos,
            datasets: [
                { label: "Realizado acumulado", data: s.pontos.map((p) => p.realizado_acumulado), borderColor: "#1e1d3f", backgroundColor: "rgba(30, 29, 63,.12)", fill: true, pointRadius: 2, lineTension: 0, spanGaps: false },
                { label: "Meta acumulada", data: s.pontos.map((p) => p.meta_acumulada), borderColor: "#2e8b57", borderDash: [6, 4], fill: false, pointRadius: 0, lineTension: 0 },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "bottom" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (item, dados) => `${dados.datasets[item.datasetIndex].label}: ${moeda(item.yLabel)}` } },
            scales: {
                xAxes: [{ ticks: { autoSkip: true, maxTicksLimit: 12 } }],
                yAxes: [{ ticks: { beginAtZero: true, callback: (v) => (Number(v) || 0).toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 }) } }],
            },
        },
    });
}

function aplicarFiltrosDaApi(d) {
    const empresa = $("#filtro_empresa").val();
    $("#filtro_empresa").html(`${d.meta.filial ? "" : '<option value="">Todas as liberadas</option>'}${d.empresas.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome}`)}</option>`).join("")}`);
    $("#filtro_empresa").val(d.meta.filial ? String(d.meta.filial) : empresa).prop("disabled", Boolean(d.meta.filial))
        .attr("title", d.meta.filial ? "A meta é desta empresa" : null);
    if (d.filtros.restrito) {
        const eu = d.vendedores.find((v) => v.codigo === d.filtros.vendedor);
        $("#filtro_vendedor").val(d.filtros.vendedor);
        $("#filtro_vendedor_texto").val(eu ? `${eu.codigo} - ${eu.apelido || eu.nome}` : String(d.filtros.vendedor)).attr("title", "Sem a permissão 033.17 (Ver faturamentos de outros vendedores) só as suas vendas");
        $("#btnBuscarVendedor, #btnLimparVendedor").prop("disabled", true);
        $("#filtro_visao").val("vendedor").prop("disabled", true);
    }
}

async function carregar() {
    const meta = metaAtual();
    if (!meta) return;
    const vez = ++carregando;
    $("#btnAtualizar").prop("disabled", true);
    const r = await consultarApi(`/meta_venda/${meta}/dashboard`, { ...filtros(), serie });
    if (vez !== carregando) return; // resposta de um filtro antigo
    $("#btnAtualizar").prop("disabled", false);
    if (!r.ok) { $("#linhas_tabela").html(""); $("#resumo").html(""); avisarErroApi(r, "Dashboard de metas"); return; }
    ultimo = r.dados;
    history.replaceState(null, "", `${base()}/general/sales_goals/dashboard/${meta}`);
    aplicarFiltrosDaApi(ultimo);
    $("#titulo_tela_cheia").text(`Meta ${ultimo.meta.codigo} - ${ultimo.meta.descricao} · ${ultimo.meta.periodo.texto}`);
    desenharInfo(ultimo);
    desenharResumo(ultimo);
    desenharTabela(ultimo);
    desenharGrafico(ultimo);
    salvar();
}

async function abrirNotas(tipo, codigo, nome) {
    const m = ultimo.meta;
    const $m = janela(`Notas de ${escapar(nome)}`, escapar(`Meta ${m.codigo} - ${m.descricao} · ${m.periodo.texto}`));
    // Departamento: as notas dos vendedores dele (com o vendedor da tela, se houver); vendedor: as dele
    const params = { empresa: $("#filtro_empresa").val(), vendedor: tipo === "vendedor" ? codigo : filtros().vendedor };
    if (tipo === "departamento") params.departamento = codigo;
    const r = await consultarApi(`/meta_venda/${m.codigo}/dashboard/notas`, params);
    if (!r.ok) { falhou($m, r); return; }
    const { data, limite } = r.dados;
    const total = data.reduce((s, n) => s + n.efeito, 0);
    const linhas = data.map((n) => {
        const devolucao = n.tipo === "devolucao";
        const efeito = n.efeito ? `<span class="${n.efeito < 0 ? "text-danger" : ""}">${moeda(n.efeito)}</span>` : '<span class="text-muted" title="A meta não desconta as devoluções">não desconta</span>';
        return `<tr>
            <td class="text-nowrap">${dataBr(n.data)}</td>
            <td class="text-nowrap"><span class="grid-titulo">${n.numero || n.nota}</span><div class="grid-subtitulo">${devolucao ? "Devolução" : "Venda"} · empresa ${n.filial}</div></td>
            <td><span class="grid-titulo">${escapar(n.cliente_nome || "—")}</span>${n.cliente_razao && n.cliente_razao !== n.cliente_nome ? `<div class="grid-subtitulo">${escapar(n.cliente_razao)}</div>` : ""}</td>
            <td>${escapar(n.transacao_nome)}${tipo === "departamento" ? `<div class="grid-subtitulo">${escapar(n.vendedor_nome)}</div>` : ""}</td>
            <td class="text-right grid-numero text-nowrap" title="Produtos e serviços ${escapar(moeda(n.bruto))} · desconto ${escapar(moeda(n.desconto))} · impostos ${escapar(moeda(n.impostos))} · frete ${escapar(moeda(n.frete))}">${moeda(n.valor)}</td>
            <td class="text-right grid-numero text-nowrap">${efeito}</td>
        </tr>`;
    });
    $m.find(".modal-body").html(`
        <p class="mb-2">${data.length.toLocaleString("pt-BR")} nota(s) · efeito no realizado: <b>${moeda(total)}</b>${limite ? ` <span class="text-warning">(mostrando as ${data.length.toLocaleString("pt-BR")} mais recentes)</span>` : ""}</p>
        ${tabela([["Data"], ["Nota"], ["Cliente"], ["Transação"], ["Valor considerado", true], ["No realizado", true]], linhas, "Nenhuma nota no período da meta.")}
        <p class="ajuda mt-2 mb-0">Valor considerado: produtos e serviços sem o desconto, conforme o que a meta considera (impostos, frete). Passe o mouse no valor para ver a composição.</p>`);
}

$(async function () {
    const s = salvos();
    if (s.visao) $("#filtro_visao").val(s.visao);
    if (s.vendedor) { $("#filtro_vendedor").val(s.vendedor); $("#filtro_vendedor_texto").val(s.vendedor_texto || s.vendedor); }
    if (s.empresa) $("#filtro_empresa").html(`<option value="">Todas as liberadas</option><option value="${escapar(s.empresa)}">${escapar(s.empresa)}</option>`).val(s.empresa);

    $("#filtro_meta").on("change", () => { serie = ""; carregar(); });
    $("#filtro_empresa").on("change", carregar);
    $("#btnAtualizar").on("click", carregar);
    $("#filtro_visao").on("change", () => { serie = ""; carregar(); });
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor", params: { ativo: "" },
        aoSelecionar: (c) => { $("#filtro_vendedor").val(c.codigo); $("#filtro_vendedor_texto").val(textoColaborador(c)); serie = ""; carregar(); },
    }));
    $("#btnLimparVendedor").on("click", () => { $("#filtro_vendedor, #filtro_vendedor_texto").val(""); serie = ""; carregar(); });
    $("#btnSerieTodos").on("click", () => { serie = ""; carregar(); });
    $("#linhas_tabela").on("click keydown", "tr.dm-linha", function (e) {
        if (e.type === "keydown" && e.key !== "Enter") return;
        if ($(e.target).closest(".btn-notas").length) return;
        serie = serie === $(this).data("serie") ? "" : $(this).data("serie");
        carregar();
    });
    $("#linhas_tabela").on("click", ".btn-notas", function () {
        abrirNotas($(this).data("tipo"), $(this).data("codigo"), $(this).data("nome"));
    });
    $("#btnTelaCheia").on("click", () => {
        const area = document.getElementById("area_dashboard");
        if (document.fullscreenElement) document.exitFullscreen();
        else if (area.requestFullscreen) area.requestFullscreen();
    });
    document.addEventListener("fullscreenchange", () => {
        $("#titulo_tela_cheia").toggleClass("d-none", !document.fullscreenElement);
        if (grafico) grafico.resize();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!ultimo) { toastr["info"]("Escolha uma meta antes de exportar."); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ meta: ultimo.meta.codigo, ...filtros(), visao: visao(), descricao_filtros: descreverFiltros() });
        const total = visao() === "departamento" ? ultimo.departamentos.length : ultimo.vendedores.length;
        abrirExportacao({ url: `${base()}/general/sales_goals/exportar_dashboard/${formato}?${params}`, formato, total, titulo: "Dashboard de metas" });
    });

    if (await carregarMetas()) carregar();
});
