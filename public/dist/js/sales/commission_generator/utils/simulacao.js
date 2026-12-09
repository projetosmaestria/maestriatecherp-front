import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Simulação e geração de comissões pelo motor da API (/comissao_gerador), usada pelo Gerador de comissões e pelo
 * "Recalcular" do Gerenciador de comissões:
 *
 *   simularEGerar({ selecao, vendedor, titulo, aoConcluir, modo })
 *     selecao: { notas: [...] } (faturamentos da grid) | { pedidos: [...] } (pedidos da grid, modo Pedidos)
 *              | { comissoes: [...] } (comissões do Gerenciador) | { filtros: {...} }
 *     vendedor: código do vendedor (opcional: só as comissões dele)
 *     modo: "pedidos" usa /comissao_gerador/pedidos (comissão sobre o pedido); a resposta com modo "pedidos" (também a do
 *           "Recalcular" do Gerenciador quando a comissão é sobre o pedido) mostra o atual × novo por pedido
 *
 * Primeiro simula (POST /simular, nada é gravado) e mostra o atual × o novo por faturamento e vendedor, com os
 * faturamentos pulados e o motivo; "Gravar" chama POST /gerar com a mesma seleção. Acima do limite da API a geração vai
 * para segundo plano (202) e o sino avisa quando terminar. A API confere a permissão 344.01 e as empresas liberadas.
 */

const MAX_LINHAS = 400;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
export const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

const PROCESSADAS = new Set(["simulada", "gerada"]);
export const SITUACOES = {
    simulada: { texto: "Será gerada", classe: "badge-info" },
    gerada: { texto: "Gerada", classe: "badge-success" },
    paga: { texto: "Paga (não muda)", classe: "badge-secondary" },
    cancelada: { texto: "Cancelada", classe: "badge-secondary" },
    sem_comissao: { texto: "Sem comissão", classe: "badge-light" },
    data_invalida: { texto: "Data inválida", classe: "badge-warning" },
    nao_encontrada: { texto: "Não encontrada", classe: "badge-warning" },
    bloqueada: { texto: "Bloqueada", classe: "badge-danger" },
    sem_vendedor: { texto: "Sem vendedor (não muda)", classe: "badge-warning" },
};
const selo = (s, nota = null) => {
    // Calculada sem nenhum vendedor na nota: não há comissão a gerar
    const semVendedor = nota && PROCESSADAS.has(s) && !(nota.vendedores || []).length;
    const x = semVendedor ? { texto: "Sem vendedor", classe: "badge-warning" } : SITUACOES[s] || { texto: s, classe: "badge-light" };
    return `<span class="badge ${x.classe}">${escapar(x.texto)}</span>`;
};
const sinal = (v) => {
    const n = r2(v);
    if (!n) return '<span class="text-muted">0,00</span>';
    return `<span class="${n > 0 ? "text-success" : "text-danger"} font-weight-bold">${n > 0 ? "+" : "−"}${moeda(Math.abs(n))}</span>`;
};
const faturamento = (x) => `${escapar(`${x.serie || ""} ${x.numero_nf || x.numero || ""}`.trim())}`;

function linhasTabela(notas, { soDiferenca, soPuladas }) {
    const lista = notas.filter((x) => (soPuladas ? !PROCESSADAS.has(x.situacao) : (!soDiferenca || x.mudou)));
    const html = [];
    for (const x of lista.slice(0, MAX_LINHAS)) {
        const cab = `<div class="grid-titulo">${faturamento(x)}</div><div class="grid-subtitulo">${escapar(dataBr(x.saida))}</div>`;
        const cliente = `<div class="grid-titulo">${escapar(x.cliente_nome || `Cliente ${x.cliente || ""}`)}</div>`
            + (x.motivo ? `<div class="grid-subtitulo">${escapar(x.motivo)}</div>` : "")
            + (x.creditos ? `<div class="grid-subtitulo">${x.creditos} crédito(s) ao cliente</div>` : "");
        const vends = x.vendedores && x.vendedores.length ? x.vendedores : [null];
        vends.forEach((v, i) => {
            html.push(`<tr>
                ${i === 0 ? `<td rowspan="${vends.length}">${cab}</td><td rowspan="${vends.length}">${cliente}</td>` : ""}
                <td>${v ? escapar(v.nome) : '<span class="text-muted">—</span>'}</td>
                <td class="text-right grid-numero">${v ? moeda(v.atual.comissao) : ""}${v && v.atual.linhas ? `<div class="grid-subtitulo">base ${moeda(v.atual.base)}</div>` : ""}</td>
                <td class="text-right grid-numero">${v ? moeda(v.novo.comissao) : ""}${v && v.novo.linhas ? `<div class="grid-subtitulo">base ${moeda(v.novo.base)}</div>` : ""}</td>
                <td class="text-right grid-numero">${v ? sinal(v.diferenca) : ""}</td>
                ${i === 0 ? `<td rowspan="${vends.length}">${selo(x.situacao, x)}</td>` : ""}
            </tr>`);
        });
    }
    if (!lista.length) {
        html.push(`<tr><td colspan="7" class="text-center text-muted py-3">${soPuladas ? "Nenhum faturamento pulado." : soDiferenca ? "Nenhum faturamento muda com o cálculo de hoje." : "Nenhum faturamento."}</td></tr>`);
    } else if (lista.length > MAX_LINHAS) {
        html.push(`<tr><td colspan="7" class="text-center text-muted small">Mostrando ${MAX_LINHAS} de ${lista.length.toLocaleString("pt-BR")} faturamentos. O resumo acima vale para todos.</td></tr>`);
    }
    return html.join("");
}

/** Linhas por pedido (modo Pedidos): comissão a pagar das notas do pedido por vendedor, notas e avisos. */
function linhasPedidos(pedidos, { soDiferenca, soPuladas }) {
    const lista = pedidos.filter((x) => (soPuladas ? !PROCESSADAS.has(x.situacao) : (!soDiferenca || x.mudou)));
    const html = [];
    for (const x of lista.slice(0, MAX_LINHAS)) {
        const notas = (x.notas || []).map((nt) => escapar(nt.numero)).filter(Boolean);
        const cab = `<div class="grid-titulo grid-numero">Pedido ${escapar(x.pedido)}</div><div class="grid-subtitulo">${escapar(dataBr(x.baixa))}</div>`
            + `<div class="grid-subtitulo">${notas.length ? `Notas: ${notas.join(", ")}` : "Sem nota: comissão só nos itens do pedido"}</div>`;
        const cliente = `<div class="grid-titulo">${escapar(x.cliente_nome || `Cliente ${x.cliente || ""}`)}</div>`
            + (x.motivo ? `<div class="grid-subtitulo">${escapar(x.motivo)}</div>` : "")
            + (x.avisos || []).map((a) => `<div class="grid-subtitulo text-warning"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>${escapar(a)}</div>`).join("");
        // Pedido sem nota: não há comissão a pagar; mostra a comissão dos itens do pedido por vendedor
        const doPedido = !notas.length && x.vendedores_pedido && x.vendedores_pedido.length ? x.vendedores_pedido : null;
        const vends = x.vendedores && x.vendedores.length ? x.vendedores : (doPedido || [null]);
        vends.forEach((v, i) => {
            html.push(`<tr>
                ${i === 0 ? `<td rowspan="${vends.length}">${cab}</td><td rowspan="${vends.length}">${cliente}</td>` : ""}
                <td>${v ? escapar(v.nome) : '<span class="text-muted">—</span>'}</td>
                <td class="text-right grid-numero">${v ? moeda(v.atual.comissao) : ""}${v && v.atual.linhas ? `<div class="grid-subtitulo">base ${moeda(v.atual.base)}</div>` : ""}</td>
                <td class="text-right grid-numero">${v ? moeda(v.novo.comissao) : ""}${v && v.novo.linhas ? `<div class="grid-subtitulo">base ${moeda(v.novo.base)}</div>` : ""}</td>
                <td class="text-right grid-numero">${v ? sinal(v.diferenca) : ""}</td>
                ${i === 0 ? `<td rowspan="${vends.length}">${selo(x.situacao)}</td>` : ""}
            </tr>`);
        });
    }
    if (!lista.length && pedidos.length) {
        html.push(`<tr><td colspan="7" class="text-center text-muted py-3">${soPuladas ? "Nenhum pedido pulado." : "Nenhum pedido muda com o cálculo de hoje."}</td></tr>`);
    } else if (lista.length > MAX_LINHAS) {
        html.push(`<tr><td colspan="7" class="text-center text-muted small">Mostrando ${MAX_LINHAS} de ${lista.length.toLocaleString("pt-BR")} pedidos. O resumo acima vale para todos.</td></tr>`);
    }
    return html.join("");
}

const indicador = (rotulo, valor, detalhe = "") => `<div class="indicador"><div class="indicador-rotulo">${rotulo}</div><div class="indicador-valor">${valor}</div><div class="indicador-detalhe">${detalhe || "&nbsp;"}</div></div>`;

function resumoHtml(r, porPedido = false) {
    const s = r.situacoes || {};
    if (porPedido) {
        const calculados = (s.simulada || 0) + (s.gerada || 0);
        const pulados = Object.entries(s).filter(([k]) => !PROCESSADAS.has(k));
        return `<div class="painel-indicadores mb-2">
            ${indicador("Pedidos", Number(r.total || 0).toLocaleString("pt-BR"), `${calculados.toLocaleString("pt-BR")} calculados · ${Number(r.notas || 0).toLocaleString("pt-BR")} nota(s)${r.devolucoes ? ` · ${Number(r.devolucoes).toLocaleString("pt-BR")} devolução(ões)/sem pedido` : ""}`)}
            ${indicador("Comissão a pagar atual", `R$ ${moeda(r.comissao_atual)}`, "o que está gravado nas notas")}
            ${indicador("Comissão a pagar nova", `R$ ${moeda(r.comissao_nova)}`, `itens dos pedidos: R$ ${moeda(r.pedido_novo)}`)}
            ${indicador("Diferença", sinal(r.diferenca), `${Number(r.com_diferenca || 0).toLocaleString("pt-BR")} com diferença`)}
        </div>
        ${pulados.length ? `<p class="small text-muted mb-2">Pulados: ${pulados.map(([k, v]) => `${escapar((SITUACOES[k] || { texto: k }).texto)} (${Number(v).toLocaleString("pt-BR")})`).join(" · ")}. Pedido com comissão já paga numa nota não muda.</p>` : ""}`;
    }
    const processadas = (s.simulada || 0) + (s.gerada || 0);
    const puladas = Object.entries(s).filter(([k]) => !PROCESSADAS.has(k));
    return `<div class="painel-indicadores mb-2">
        ${indicador("Faturamentos", Number(r.total || 0).toLocaleString("pt-BR"), `${processadas.toLocaleString("pt-BR")} calculados · ${r.com_diferenca.toLocaleString("pt-BR")} com diferença`)}
        ${indicador("Comissão atual", `R$ ${moeda(r.comissao_atual)}`, "o que está gravado")}
        ${indicador("Comissão nova", `R$ ${moeda(r.comissao_nova)}`, "pelas regras de hoje")}
        ${indicador("Diferença", sinal(r.diferenca), "")}
    </div>
    ${puladas.length ? `<p class="small text-muted mb-2">Pulados: ${puladas.map(([k, v]) => `${escapar((SITUACOES[k] || { texto: k }).texto)} (${Number(v).toLocaleString("pt-BR")})`).join(" · ")}. As comissões já pagas nunca são alteradas.</p>` : ""}`;
}

function abrirJanela({ titulo, subtitulo, dados, podeGravar }) {
    const porPedido = dados.modo === "pedidos";
    const cabecalho = porPedido ? "Pedido" : "Faturamento";
    $("#modal-gerador-simulacao").remove();
    $("body").append(`
        <div class="modal fade" id="modal-gerador-simulacao" tabindex="-1" role="dialog" aria-labelledby="titulo_gerador_simulacao" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_gerador_simulacao">${escapar(titulo)}</h5><div class="grid-subtitulo">${subtitulo}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        ${resumoHtml(dados.resumo, porPedido)}
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                            <select id="sim_visao" class="form-control" style="max-width:280px" aria-label="${porPedido ? "Pedidos" : "Faturamentos"} mostrados">
                                <option value="diferenca">Só os que mudam</option>
                                <option value="todos">Todos</option>
                                <option value="puladas">Pulados (com o motivo)</option>
                            </select>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>${cabecalho}</th><th>Cliente</th><th>Vendedor</th><th class="text-right">Atual</th><th class="text-right">Novo</th><th class="text-right">Diferença</th><th>Situação</th></tr></thead>
                                <tbody id="sim_linhas"></tbody>
                            </table>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">${podeGravar ? "Cancelar" : "Fechar"}</button>
                        ${podeGravar ? `<button type="button" class="btn btn-primary" id="btnSimGravar"><i class="fas fa-save mr-1"></i> Gravar as comissões</button>` : ""}
                    </div>
                </div>
            </div>
        </div>`);
    const desenhar = () => {
        const v = $("#sim_visao").val();
        const filtro = { soDiferenca: v === "diferenca", soPuladas: v === "puladas" };
        if (!porPedido) {
            $("#sim_linhas").html(linhasTabela(dados.notas, filtro));
            return;
        }
        // Modo Pedidos: os pedidos e, abaixo, as devoluções (ou notas sem pedido) pelo cálculo do faturamento
        const notas = dados.notas || [];
        const titulo = notas.length ? `<tr class="table-light"><td colspan="7" class="font-weight-bold">Devoluções e faturamentos sem pedido</td></tr>` : "";
        $("#sim_linhas").html(linhasPedidos(dados.pedidos || [], filtro) + (notas.length ? titulo + linhasTabela(notas, filtro) : ""));
    };
    $("#sim_visao").on("change", desenhar);
    if (!dados.resumo.com_diferenca) $("#sim_visao").val("todos");
    desenhar();
    const $m = $("#modal-gerador-simulacao");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");
    return $m;
}

const textoSelecao = (selecao, total, porPedido = false) => {
    const q = Number(total || 0).toLocaleString("pt-BR");
    if (porPedido) {
        if (selecao.comissoes) return `${q} pedido(s) das comissões marcadas`;
        return selecao.pedidos ? `${q} pedido(s) marcado(s)` : `${q} pedido(s) dos filtros`;
    }
    if (selecao.comissoes) return `${q} faturamento(s) das comissões marcadas`;
    if (selecao.notas) return `${q} faturamento(s) marcado(s)`;
    return `${q} faturamento(s) dos filtros`;
};

export async function simularEGerar({ selecao, vendedor = "", vendedorNome = "", titulo = "Simulação das comissões", aoConcluir = null, podeGravar = true, modo = "" }) {
    const corpo = { ...selecao };
    if (vendedor) corpo.vendedor = vendedor;
    const base = modo === "pedidos" ? "/comissao_gerador/pedidos" : "/comissao_gerador";
    const r = await api_requisicao("POST", `${base}/simular`, corpo);
    if (!r.ok) return avisarErroApi(r, "Não foi possível simular as comissões");
    const dados = r.dados;
    const porPedido = dados.modo === "pedidos";
    const subtitulo = escapar(textoSelecao(selecao, dados.resumo.total, porPedido) + (vendedor ? ` · só o vendedor ${vendedorNome || vendedor}` : "")
        + ` · ${dados.parametros && dados.parametros.tipo === "P" ? "comissão por parcela" : "comissão por faturamento"}`);
    const $m = abrirJanela({ titulo, subtitulo, dados, podeGravar });
    $m.on("click", "#btnSimGravar", async () => {
        const confirma = await Swal.fire({
            icon: "question", title: "Gravar as comissões?",
            html: porPedido
                ? `A comissão dos itens de <b>${Number(dados.resumo.total).toLocaleString("pt-BR")}</b> pedido(s) será calculada de novo e levada às notas deles`
                    + `${dados.resumo.devolucoes ? `, com ${Number(dados.resumo.devolucoes).toLocaleString("pt-BR")} devolução(ões) ou faturamento(s) sem pedido` : ""}`
                    + `${vendedor ? " (só as do vendedor escolhido)" : ""}. Pedido com comissão já paga não muda.`
                : `As comissões não pagas de <b>${Number(dados.resumo.total).toLocaleString("pt-BR")}</b> faturamento(s) serão calculadas de novo e gravadas`
                    + `${vendedor ? " (só as do vendedor escolhido)" : ""}. As já pagas não mudam.`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!confirma.isConfirmed) return;
        const g = await api_requisicao("POST", `${base}/gerar`, corpo);
        if (!g.ok) return avisarErroApi(g, "Não foi possível gerar as comissões");
        $m.modal("hide");
        if (g.status === 202 || (g.dados && g.dados.segundo_plano)) {
            toastr.success(g.dados.message || "A geração foi para segundo plano. O sino avisa quando terminar.", "Gerador de comissões");
        } else {
            const res = g.dados.resumo || {};
            await Swal.fire({
                icon: "success", title: "Comissões gravadas",
                html: `${escapar(g.dados.message || "")}<br><br>Comissão antes <b>R$ ${moeda(res.comissao_atual)}</b> · depois <b>R$ ${moeda(res.comissao_nova)}</b>`,
                confirmButtonColor: "#1e1d3f",
            });
        }
        if (aoConcluir) aoConcluir(g.dados);
        return undefined;
    });
    return undefined;
}
