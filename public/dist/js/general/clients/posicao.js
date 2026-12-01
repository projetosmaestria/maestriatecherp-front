import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirFiltrado } from "./utils/acoes.js";

/*
 * Posição do cliente (Clientes > Mais ações; desktop: Dashboard de Posição do Cliente, permissão 001.27).
 * GET /cliente/:id/resumo (cadastro, última compra, financeiro) + GET /cliente/:id/posicao (compras por mês,
 * pedidos/orçamentos/OS em aberto, produtos mais comprados e últimas notas).
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return moeda(n);
};
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const base = () => window.base_url || "";

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function kpiBloqueado(icone, nome, mensagem) {
    return `<div class="kpi"><div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem)}"><i class="fas fa-lock mr-1"></i>sem permissão</a></div>`;
}

function desenhar(c, p) {
    const nome = c.apelido || c.nome;
    document.title = `Posição: ${nome}`;
    $("#pc_titulo").text(`Posição de ${nome}`);
    $("#pc_subtitulo").text([c.nome !== nome ? c.nome : "", `cód. ${c.codigo}`, c.vendedor ? `vendedor ${c.vendedor}` : "", c.cidade ? `${c.cidade}/${c.estado}` : ""].filter(Boolean).join(" · "));

    // Movimento (última compra, financeiro) da posição, que só conta as empresas liberadas ao usuário; as permissões
    // (477.01/477.02 e Contas a receber) vêm do resumo, com a mensagem do caminho de liberação
    const f = c.financeiro.bloqueado || p.financeiro.bloqueado ? { bloqueado: true, mensagem: c.financeiro.mensagem || "Você não tem permissão para consultar o contas a receber." } : p.financeiro;
    const compras = c.compras.bloqueado ? c.compras : { ultima: p.ultima_compra?.data || null, valor_ultima: p.ultima_compra?.valor || 0 };
    $("#pc_filiais").toggleClass("d-none", !Array.isArray(p.filiais));
    $("#pc_kpis").html([
        kpi("fa-shopping-cart", "Compras em 12 meses", moeda(p.compras_12_meses.valor), `${p.compras_12_meses.notas} nota(s) · ticket ${moeda(p.compras_12_meses.ticket)}`),
        compras.bloqueado ? kpiBloqueado("fa-calendar-check", "Última compra", compras.mensagem)
            : kpi("fa-calendar-check", "Última compra", compras.ultima ? dataBr(compras.ultima) : "—", compras.ultima ? moeda(compras.valor_ultima) : "nenhuma compra"),
        f.bloqueado ? kpiBloqueado("fa-file-invoice-dollar", "A receber", f.mensagem) : kpi("fa-file-invoice-dollar", "A receber", moeda(f.a_receber), `${f.titulos} título(s) em aberto`),
        f.bloqueado ? kpiBloqueado("fa-exclamation-triangle", "Vencido", f.mensagem)
            : kpi("fa-exclamation-triangle", "Vencido", moeda(f.vencido), f.vencido > 0 ? `${f.titulos_vencidos} título(s) desde ${dataBr(f.vencido_desde)}` : "nada vencido", f.vencido > 0 ? "#b91c1c" : ""),
        f.bloqueado ? kpiBloqueado("fa-hand-holding-usd", "Crédito", f.mensagem) : kpi("fa-hand-holding-usd", "Crédito", moeda(f.credito), `liberado ${moeda(f.credito_liberado)}`),
    ].join(""));

    new Chart(document.getElementById("pc_grafico").getContext("2d"), {
        type: "bar",
        data: { labels: p.mensal.map((m) => `${MESES[Number(m.mes.slice(5, 7)) - 1]}/${m.mes.slice(2, 4)}`), datasets: [{ label: "Compras", data: p.mensal.map((m) => m.valor), backgroundColor: "#3d5170" }] },
        options: {
            maintainAspectRatio: false, legend: { display: false },
            tooltips: { callbacks: { label: (t) => `${moeda(t.yLabel)} · ${p.mensal[t.index].notas} nota(s)` } },
            scales: { xAxes: [{ ticks: { maxRotation: 0, autoSkip: true } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });

    // Em aberto: o atalho abre a listagem já filtrada pelo cliente (sem a permissão, o aviso)
    const aberto = [["orcamentos", "Orçamentos em aberto", "fa-file-alt"], ["os", "Ordens de serviço em aberto", "fa-clipboard-list"], ["pedidos", "Pedidos a faturar", "fa-file-invoice"]];
    $("#pc_aberto").html(aberto.map(([chave, nome, icone]) => {
        const a = p.em_aberto[chave];
        const aviso = document.querySelector(".tela").getAttribute(`data-aviso-${chave}`);
        return `<a href="#" class="pd-indicador d-block text-reset" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-atalho="${chave}"`}>
            <small><i class="fas ${icone} mr-1"></i>${nome}</small><strong>${a.quantidade} · ${moeda(a.valor)}</strong><small class="text-primary">ver na listagem →</small></a>`;
    }).join(""));
    $("#pc_aberto").on("click", "[data-atalho]", function (e) { e.preventDefault(); abrirFiltrado(c, $(this).data("atalho")); });

    $("#pc_produtos").html(p.produtos.length ? `<table class="table table-sm grid-padrao pc-tabela pc-cartoes mb-0"><thead><tr><th>Produto</th><th class="text-right">Quantidade</th><th class="text-right">Total</th><th>Última</th></tr></thead><tbody>
        ${p.produtos.map((x) => `<tr><td><div class="grid-titulo">${escapar(x.descricao)}</div><div class="grid-subtitulo">Cód. ${x.produto}</div></td>
            <td class="text-right grid-numero" data-rotulo="Quantidade">${Number(x.quantidade).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}${x.unidade ? " " + escapar(x.unidade) : ""}</td><td class="text-right grid-numero" data-rotulo="Total">${moeda(x.valor)}</td><td data-rotulo="Última">${dataBr(x.ultima)}</td></tr>`).join("")}</tbody></table>`
        : '<p class="text-muted p-3 mb-0">Nenhuma compra nos últimos 12 meses.</p>');
    $("#pc_notas").html(p.notas.length ? `<table class="table table-sm grid-padrao pc-tabela mb-0"><thead><tr><th>Nota</th><th>Data</th><th class="text-right">Valor</th></tr></thead><tbody>
        ${p.notas.map((x) => `<tr><td><a href="${base()}/financial/billings/view/${x.codigo}">NF ${escapar(x.numero)}${x.serie ? ` · ${escapar(x.serie)}` : ""}</a></td><td>${dataBr(x.data)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td></tr>`).join("")}</tbody></table>`
        : '<p class="text-muted p-3 mb-0">Nenhuma nota de venda.</p>');
}

$(async function () {
    const codigo = $(".tela").data("cliente");
    const [resumo, posicao] = await Promise.all([api_requisicao("GET", `/cliente/${codigo}/resumo`), api_requisicao("GET", `/cliente/${codigo}/posicao`)]);
    const erro = !resumo.ok ? resumo : !posicao.ok ? posicao : null;
    if (erro) {
        $("#pc_painel").addClass("d-none");
        $("#pc_subtitulo").text("");
        $("#pc_erro").removeClass("d-none").html(erro.status === 403 ? erro.mensagem : escapar(erro.mensagem || "Não foi possível carregar a posição do cliente. Tente novamente."));
        return;
    }
    desenhar(resumo.dados, posicao.dados);
});
