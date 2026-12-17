import { escapar, brl, inteiro, pct, dataBr, base, consultar, lerSalvos, guardarSalvos } from "../../../helpers/tela_inicial.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Seções detalhadas do Painel do projeto: cartões recolhíveis (<details>) com as listas leves paginadas de
 * GET /projeto/:id/analise/:secao (20 por página, com o período e a empresa da tela). Cada seção carrega só quando
 * é aberta (e de novo ao trocar de projeto, período ou empresa); as abertas e a situação escolhida ficam no
 * sessionStorage. Sem a permissão da tela de origem a API responde 403 com o caminho: a seção mostra o cadeado e o
 * clique mostra o aviso (nunca some). "Ver todos" abre a tela de origem já filtrada pelo projeto (Mais ações do
 * projeto); "Abrir" em cada linha abre o registro.
 * No celular as tabelas viram cartões (td[data-rotulo], CSS .pp-tabela em telas_iniciais.css).
 */

const CHAVE = "painel_projeto_secoes";
const POR_PAGINA = 20;
const estado = Object.assign({ abertas: ["recebimentos", "pagamentos", "orcamentos_pedidos", "atividades", "retrabalhos"], situacao: {} }, lerSalvos(CHAVE));
let contexto = null; // { codigo, descricao, consulta (URLSearchParams do período/empresa), dados (análise) }
const paginas = {};  // offset de cada seção
const pedidos = {};  // controle de corrida por seção

const vazio = (v) => v === null || v === undefined;
const moeda = (v) => (vazio(v) ? "—" : brl(v));
const plural = (n, um, varios) => `${inteiro(n)} ${Number(n) === 1 ? um : varios}`;
const sub = (t) => (t ? `<span class="ti-sub">${t}</span>` : "");
const td = (rotulo, conteudo, classe = "") => `<td data-rotulo="${escapar(rotulo)}"${classe ? ` class="${classe}"` : ""}>${conteudo}</td>`;
const pessoa = (p) => (p ? `${escapar(p.fantasia || p.nome || `Cód. ${p.codigo}`)}${p.fantasia && p.nome && p.fantasia !== p.nome ? sub(escapar(p.nome)) : ""}` : "—");
const abrir = (href) => `<a class="ti-link-acao pp-abrir" href="${href}" title="Abrir o registro"><i class="fas fa-external-link-alt mr-1" aria-hidden="true"></i>Abrir</a>`;
const selo = (texto, classe) => `<span class="ti-selo ${classe}">${texto}</span>`;

function semAcesso(mensagem, texto) {
    return `<p class="ti-vazio"><i class="fas fa-lock mr-1" aria-hidden="true"></i> ${escapar(texto)} <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(mensagem || texto)}">Ver o caminho da permissão</button></p>`;
}

/** Link para a tela de origem filtrada pelo projeto (ação do Mais ações); sem a permissão, o aviso no clique. */
function verTodos(acao, texto) {
    const aviso = avisoPermissao(acao);
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-projeto="${acao}" data-codigo="${escapar(contexto.codigo)}"`;
    return `<a href="#" class="ti-link-acao" ${atributos}>${aviso ? '<i class="fas fa-lock mr-1" aria-hidden="true"></i>' : ""}${texto}</a>`;
}

function tabela(cabecalho, linhas, rodape = "") {
    return `<div class="pp-tabela"><table class="table ti-tabela"><thead><tr>${cabecalho.map(([t, num]) => `<th${num ? ' class="ti-num"' : ""}>${t}</th>`).join("")}</tr></thead>
        <tbody>${linhas.join("")}</tbody>${rodape ? `<tfoot>${rodape}</tfoot>` : ""}</table></div>`;
}

// ---------- Títulos (recebimentos, pagamentos e lançamentos sem atividade) ----------

const SITUACAO_TITULO = {
    aberto: ["Em aberto", "ti-selo-neutro"], vencido: ["Vencido", "ti-selo-alerta"],
};
function linhasTitulos(itens, tipo) {
    const rota = tipo === "receber" ? "financial/receipts" : "financial/payments";
    const quem = tipo === "receber" ? "Cliente" : "Fornecedor";
    return itens.map((t) => {
        const sit = t.situacao === "pago" ? [tipo === "receber" ? "Recebido" : "Pago", "pp-selo-ok"] : SITUACAO_TITULO[t.situacao] || [escapar(t.situacao), "ti-selo-neutro"];
        const extras = [Number(t.desconto) ? `desc. ${brl(t.desconto)}` : "", Number(t.acrescimos) ? `juros ${brl(t.acrescimos)}` : ""].filter(Boolean).join(" · ");
        return `<tr>
            ${td("Documento", `${escapar(t.documento || "—")}${t.parcela ? `/${escapar(t.parcela)}` : ""}${sub(escapar(t.historico || ""))}`)}
            ${td(quem, pessoa(t.pessoa))}
            ${td("Atividade", t.atividade ? escapar(t.atividade) : '<span class="ti-sub">Sem atividade</span>')}
            ${td("Vencimento", dataBr(t.vencimento))}
            ${td("Valor", brl(t.valor), "ti-num")}
            ${td(tipo === "receber" ? "Recebido" : "Pago", Number(t.valor_pago) ? `${brl(t.valor_pago)}${sub([dataBr(t.data_pagamento), extras].filter(Boolean).join(" · "))}` : "—", "ti-num")}
            ${td("Situação", selo(sit[0], sit[1]))}
            ${td("", abrir(`${base()}/${rota}/view/${encodeURIComponent(t.codigo)}`), "pp-acao")}
        </tr>`;
    });
}
function tabelaTitulos(itens, tipo, totais) {
    const rodape = totais ? `<tr><td colspan="4">Total</td><td class="ti-num">${brl(totais.valor)}</td><td class="ti-num">${brl(totais.pago)}</td><td colspan="2">em aberto ${brl(totais.aberto)}${Number(totais.vencido) ? ` · vencido ${brl(totais.vencido)}` : ""}</td></tr>` : "";
    return tabela([["Documento"], [tipo === "receber" ? "Cliente" : "Fornecedor"], ["Atividade"], ["Vencimento"], ["Valor", 1], [tipo === "receber" ? "Recebido" : "Pago", 1], ["Situação"], [""]],
        linhasTitulos(itens, tipo), rodape);
}

// ---------- Definição das seções ----------

const SECOES = [
    {
        chave: "recebimentos", titulo: "Recebimentos", icone: "fa-hand-holding-usd", permissao: "receber",
        contagem: (d) => d.resultado.receber && !d.resultado.receber.bloqueado ? plural(d.resultado.receber.titulos, "título", "títulos") : "",
        situacoes: [["", "Todos"], ["aberto", "Em aberto"], ["vencido", "Vencidos"], ["pago", "Recebidos"]],
        ver: () => verTodos("receber", "Ver todos em Recebimentos"),
        desenhar: (r) => `${r.so_os_seus ? '<p class="ti-sub mb-2">Você vê só os títulos em que é o vendedor (sem a permissão 102.14).</p>' : ""}${tabelaTitulos(r.itens, "receber", r.totais)}`,
        vazio: "Nenhum título a receber neste projeto (com o período e a situação escolhidos).",
    },
    {
        chave: "pagamentos", titulo: "Pagamentos", icone: "fa-money-bill-wave", permissao: "pagar",
        contagem: (d) => d.resultado.pagar && !d.resultado.pagar.bloqueado ? plural(d.resultado.pagar.titulos, "título", "títulos") : "",
        situacoes: [["", "Todos"], ["aberto", "Em aberto"], ["vencido", "Vencidos"], ["pago", "Pagos"]],
        ver: () => verTodos("pagar", "Ver todos em Pagamentos"),
        desenhar: (r) => tabelaTitulos(r.itens, "pagar", r.totais),
        vazio: "Nenhum título a pagar neste projeto (com o período e a situação escolhidos).",
    },
    {
        chave: "orcamentos_pedidos", titulo: "Orçamentos e pedidos", icone: "fa-file-alt", permissao: "vendas",
        contagem: (d) => d.resultado.vendas && !d.resultado.vendas.bloqueado ? plural(d.resultado.vendas.quantidade, "lançado", "lançados") : "",
        situacoes: [["", "Todos"], ["em_aberto", "Em aberto"], ["a_faturar", "A faturar"], ["faturados", "Faturados"], ["reprovados", "Reprovados"], ["cancelados", "Cancelados"]],
        ver: () => verTodos("orcamentos", "Ver orçamentos") + verTodos("pedidos", "Ver pedidos"),
        desenhar: (r) => tabela([["Número"], ["Cliente"], ["Vendedor"], ["Data"], ["Situação"], ["Valor", 1], ["Faturado", 1], ["Custo", 1], [""]],
            r.itens.map((o) => {
                const classe = { CA: "ti-selo-alerta", RE: "ti-selo-aviso", FI: "pp-selo-ok", FP: "pp-selo-ok" }[o.situacao] || "ti-selo-neutro";
                return `<tr>
                    ${td("Número", `${escapar(o.numero)}${sub([escapar(o.tipo_nome || ""), o.vinculo === "projeto_servico" ? "projeto de serviço" : ""].filter(Boolean).join(" · "))}`)}
                    ${td("Cliente", pessoa(o.cliente))}
                    ${td("Vendedor", o.vendedor ? escapar(o.vendedor.nome || `Cód. ${o.vendedor.codigo}`) : "—")}
                    ${td("Data", dataBr(o.data))}
                    ${td("Situação", selo(escapar(o.situacao_nome || o.situacao), classe))}
                    ${td("Valor", brl(o.valor), "ti-num")}
                    ${td("Faturado", Number(o.valor_faturado) ? `${brl(o.valor_faturado)}${sub([escapar(o.notas || ""), dataBr(o.data_faturamento)].filter(Boolean).join(" · "))}` : "—", "ti-num")}
                    ${td("Custo", Number(o.custo) ? `${brl(o.custo)}${vazio(o.diferenca) ? "" : sub(`diferença ${brl(o.diferenca)}`)}` : "—", "ti-num")}
                    ${td("", abrir(`${base()}/sales/details_view/${encodeURIComponent(o.numero)}`), "pp-acao")}
                </tr>`;
            }), r.totais ? `<tr><td colspan="5">Total</td><td class="ti-num">${brl(r.totais.valor)}</td><td colspan="3"></td></tr>` : ""),
        vazio: "Nenhum orçamento ou pedido neste projeto (com o período e a situação escolhidos).",
    },
    {
        chave: "ops", titulo: "Ordens de produção", icone: "fa-industry", permissao: "ops",
        contagem: (d) => d.andamento.ops && !d.andamento.ops.bloqueado ? plural(d.andamento.ops.total, "OP", "OPs") : "",
        situacoes: [["", "Todas"], ["abertas", "Abertas"], ["atrasadas", "Atrasadas"], ["encerradas", "Encerradas"]],
        ver: () => verTodos("ops", "Ver todas as OPs"),
        desenhar: (r) => tabela([["OP"], ["Produto"], ["Quantidade", 1], ["Início"], ["Previsão"], ["Situação"], ["Operações"], [""]],
            r.itens.map((o) => `<tr>
                ${td("OP", `${escapar(o.op)}${o.cod_producao && String(o.cod_producao) !== String(o.op) ? sub(`Prod. ${escapar(o.cod_producao)}`) : ""}${o.pedidos ? sub(`Pedido ${escapar(o.pedidos)}`) : ""}`)}
                ${td("Produto", `${escapar(o.produto || "—")}${sub(escapar(o.produto_codigo || ""))}`)}
                ${td("Quantidade", inteiro(o.quantidade), "ti-num")}
                ${td("Início", dataBr(o.inicio))}
                ${td("Previsão", `${dataBr(o.previsao)}${o.termino ? sub(`terminou ${dataBr(o.termino)}`) : ""}`)}
                ${td("Situação", `${selo(escapar(o.situacao_nome || o.situacao), "ti-selo-neutro")}${o.atrasada ? ` ${selo("Atrasada", "ti-selo-alerta")}` : ""}`)}
                ${td("Operações", Number(o.operacoes) ? `<div class="ti-progresso" title="${pct(o.percentual_operacoes)}"><span style="width:${Math.min(100, Number(o.percentual_operacoes) || 0)}%"></span></div>${sub(`${inteiro(o.operacoes_finalizadas)} de ${inteiro(o.operacoes)} finalizadas`)}` : "—")}
                ${td("", abrir(`${base()}/ppcp/production_orders/view/${encodeURIComponent(o.op)}`), "pp-acao")}
            </tr>`)),
        vazio: "Nenhuma ordem de produção dos pedidos deste projeto (com o período e a situação escolhidos).",
    },
    {
        chave: "atividades", titulo: "Atividades", icone: "fa-tasks", permissao: "atividades",
        contagem: (d) => d.andamento.atividades && !d.andamento.atividades.bloqueado ? plural(d.andamento.atividades.total, "atividade", "atividades") : "",
        ver: () => verTodos("atividades", "Ver em Atividades"),
        desenhar: (r) => {
            const bloq = r.bloqueios || {};
            const fin = (v, b) => (b ? `<button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(b.mensagem)}"><i class="fas fa-lock" aria-hidden="true"></i></button>` : moeda(v));
            const ANDAMENTO = { concluida: ["Concluída", "pp-selo-ok"], em_andamento: ["Em andamento", "ti-selo-neutro"], nao_iniciada: ["Não iniciada", "ti-selo-aviso"] };
            return tabela([["Atividade"], ["Prazo estimado"], ["Andamento"], ["Previsto (receita / custo)", 1], ["Entrada", 1], ["Saída", 1], ["Saldo", 1], [""]],
                r.itens.map((a) => {
                    const z = a.prazos || {};
                    const an = ANDAMENTO[a.andamento] || [escapar(a.andamento || "—"), "ti-selo-neutro"];
                    return `<tr>
                        ${td("Atividade", `${escapar(a.descricao)}${sub(escapar(a.tipo || ""))}`)}
                        ${td("Prazo estimado", `${[dataBr(z.inicio_estimado), dataBr(z.fim_estimado)].filter(Boolean).join(" a ") || "—"}${z.inicio_real || z.fim_real ? sub(`real ${[dataBr(z.inicio_real), dataBr(z.fim_real)].filter(Boolean).join(" a ")}`) : ""}`)}
                        ${td("Andamento", `${selo(an[0], an[1])}${a.vencida ? ` ${selo(`${plural(a.dias_atraso, "dia", "dias")} de atraso`, "ti-selo-alerta")}` : ""}`)}
                        ${td("Previsto (receita / custo)", `${moeda(a.previsto && a.previsto.receita)} / ${moeda(a.previsto && a.previsto.custo)}`, "ti-num")}
                        ${td("Entrada", `${fin(a.entrada, bloq.receber)}${!bloq.receber && Number(a.a_receber) ? sub(`a receber ${brl(a.a_receber)}`) : ""}`, "ti-num")}
                        ${td("Saída", `${fin(a.saida, bloq.pagar)}${!bloq.pagar && Number(a.a_pagar) ? sub(`a pagar ${brl(a.a_pagar)}`) : ""}`, "ti-num")}
                        ${td("Saldo", vazio(a.saldo) ? "—" : `<span class="${a.saldo < 0 ? "ti-atraso" : ""}">${brl(a.saldo)}</span>`, "ti-num")}
                        ${td("", abrir(`${base()}/project/project_activities/view/${encodeURIComponent(a.codigo)}`), "pp-acao")}
                    </tr>`;
                }));
        },
        vazio: "Nenhuma atividade cadastrada neste projeto.",
    },
    {
        chave: "vendas_vendedor", titulo: "Vendas por vendedor", icone: "fa-user-tag", permissao: "vendas",
        contagem: (d) => d.resultado.comissoes && !d.resultado.comissoes.bloqueado ? plural(d.resultado.comissoes.vendedores, "vendedor", "vendedores") : "",
        desenhar: (r) => {
            const com = r.comissoes || {};
            const cadeado = com.bloqueado ? `<button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(com.mensagem)}"><i class="fas fa-lock" aria-hidden="true"></i></button>` : "";
            const t = r.totais || {};
            const modo = com.modo === "faturamento" ? "Comissão sobre o faturamento (notas de venda)" : com.modo === "pedido" ? "Comissão sobre o pedido" : "";
            const valor = (v) => cadeado || moeda(v);
            const total = (v) => (com.bloqueado ? "" : moeda(v));
            return `${com.bloqueado ? `<p class="ti-sub mb-2"><i class="fas fa-lock mr-1" aria-hidden="true"></i>Comissões: sem permissão para ver (Relatório de comissões, 365.01). <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(com.mensagem)}">Ver o caminho da permissão</button></p>` : modo ? `<p class="ti-sub mb-2">${modo}. Vendedor só com comissão (sem pedido próprio) aparece com 0 pedidos.</p>` : ""}
                ${tabela([["Vendedor"], ["Pedidos", 1], ["Vendido", 1], ["Faturado", 1], ["A faturar", 1], ["Base da comissão", 1], ["Comissão", 1], ["Paga", 1], ["Liberada", 1]],
                r.itens.map((v) => `<tr>
                    ${td("Vendedor", v.vendedor ? escapar(v.vendedor.nome || `Cód. ${v.vendedor.codigo}`) : "—")}
                    ${td("Pedidos", `${inteiro(v.pedidos)}${Number(v.faturados) ? sub(`${inteiro(v.faturados)} faturado(s)`) : ""}`, "ti-num")}
                    ${td("Vendido", brl(v.valor_vendido), "ti-num")}
                    ${td("Faturado", brl(v.valor_faturados), "ti-num")}
                    ${td("A faturar", brl(v.valor_a_faturar), "ti-num")}
                    ${td("Base da comissão", valor(v.base_comissao), "ti-num")}
                    ${td("Comissão", valor(v.comissao), "ti-num")}
                    ${td("Paga", valor(v.comissao_paga), "ti-num")}
                    ${td("Liberada", valor(v.comissao_liberada), "ti-num")}
                </tr>`),
                `<tr><td>Total</td><td class="ti-num">${inteiro(t.pedidos)}</td><td class="ti-num">${brl(t.valor_vendido)}</td><td colspan="2"></td><td class="ti-num">${total(t.base_comissao)}</td><td class="ti-num">${total(t.comissao)}</td><td class="ti-num">${total(t.comissao_paga)}</td><td class="ti-num">${total(t.comissao_liberada)}</td></tr>`)}`;
        },
        vazio: "Nenhum pedido vendido neste projeto (com o período escolhido).",
    },
    {
        chave: "equipe", titulo: "Equipe e interessados", icone: "fa-users", semPaginacao: true,
        contagem: () => "",
        ver: () => `<a class="ti-link-acao" href="${base()}/project/projects/view/${encodeURIComponent(contexto.codigo)}">Abrir o cadastro do projeto</a>`,
        desenhar: desenharEquipe,
    },
    {
        chave: "horas", titulo: "Horas apontadas", icone: "fa-stopwatch", semPaginacao: true,
        contagem: (d) => (d.andamento && d.andamento.horas && Number(d.andamento.horas.apontadas) ? `${num1(d.andamento.horas.apontadas)} h` : ""),
        ver: () => `<a class="ti-link-acao" href="${base()}/project/timesheet?projeto=${encodeURIComponent(contexto.codigo)}&projeto_nome=${encodeURIComponent(`${contexto.codigo} - ${contexto.descricao || ""}`)}">Ver os lançamentos</a>`,
        desenhar: desenharHoras,
    },
    {
        chave: "sem_atividade", titulo: "Lançamentos sem atividade", icone: "fa-unlink", semPaginacao: true,
        contagem: () => "",
        desenhar: (r) => {
            if (!r.usa_atividades) return '<p class="ti-vazio">O projeto não usa atividades: todos os lançamentos ficam no projeto.</p>';
            const parte = (x, tipo, titulo) => {
                if (!x) return "";
                if (x.bloqueado) return `<h3 class="pp-subtitulo">${titulo}</h3>${semAcesso(x.mensagem, `Sem permissão para ver ${tipo === "receber" ? "o contas a receber" : "o contas a pagar"}.`)}`;
                if (!x.itens || !x.itens.length) return `<h3 class="pp-subtitulo">${titulo}</h3><p class="ti-vazio">Nenhum ${tipo === "receber" ? "recebimento" : "pagamento"} sem atividade.</p>`;
                return `<h3 class="pp-subtitulo">${titulo} <small>· ${plural(x.total, "título", "títulos")}${x.total > x.itens.length ? `, mostrando ${inteiro(x.itens.length)}` : ""}</small></h3>${tabelaTitulos(x.itens, tipo, x.totais)}`;
            };
            return parte(r.recebimentos, "receber", "Recebimentos") + parte(r.pagamentos, "pagar", "Pagamentos");
        },
    },
    {
        chave: "retrabalhos", titulo: "Retrabalhos e custos", icone: "fa-redo", permissao: "retrabalhos",
        // API ou base sem os retrabalhos: a seção não existe
        existe: (d) => !!d.resultado.retrabalhos,
        contagem: (d) => plural(d.resultado.retrabalhos.quantidade, "retrabalho", "retrabalhos"),
        situacoes: [["", "Todos"], ["abertos", "Não resolvidos"], ["resolvidos", "Resolvidos"]],
        desenhar: desenharRetrabalhos,
        vazio: "Nenhum retrabalho nos pedidos deste projeto (com o período e a situação escolhidos).",
    },
];

const SITUACAO_RETRABALHO = { A: "ti-selo-alerta", P: "ti-selo-aviso", E: "ti-selo-neutro", R: "pp-selo-ok" };
const TIPO_CUSTO = { material: "Material", mao_obra: "Mão de obra", despesa: "Despesa" };
const decimal = (v, casas) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Retrabalhos com o custo de cada um e, abaixo, os lançamentos (material, mão de obra e despesas) que formam esses custos. */
function desenharRetrabalhos(r) {
    const t = r.totais || {};
    const ver = (codigo) => `${base()}/ppcp/reworks/view/${encodeURIComponent(codigo)}`;
    const lista = tabela([["Retrabalho"], ["Pedido"], ["Produto"], ["O que aconteceu"], ["Situação"], ["Material", 1], ["Mão de obra", 1], ["Despesas", 1], ["Custo total", 1], [""]],
        r.itens.map((x) => {
            const c = x.custos || {};
            const texto = String(x.descricao || "");
            return `<tr>
                ${td("Retrabalho", `${escapar(x.codigo)}${sub([dataBr(x.data), escapar(x.classificacao || "Sem classificação")].filter(Boolean).join(" · "))}`)}
                ${td("Pedido", x.pedido ? escapar(x.pedido_numero || x.pedido) : x.op ? `OP ${escapar(x.op)}` : "—")}
                ${td("Produto", escapar(x.produto || "—"))}
                ${td("O que aconteceu", `<span title="${escapar(texto)}">${escapar(texto.length > 120 ? `${texto.slice(0, 120).trim()}…` : texto || "—")}</span>`)}
                ${td("Situação", `${selo(escapar(x.situacao_nome || x.situacao), SITUACAO_RETRABALHO[x.situacao] || "ti-selo-neutro")}${x.data_resolucao ? sub(`em ${dataBr(x.data_resolucao)}`) : ""}`)}
                ${td("Material", brl(c.material), "ti-num")}
                ${td("Mão de obra", `${brl(c.mao_obra)}${Number(c.horas) ? sub(h(c.horas)) : ""}`, "ti-num")}
                ${td("Despesas", `${brl(c.despesas)}${Number(x.despesas_pendentes) ? sub(`${inteiro(x.despesas_pendentes)} a aprovar`) : ""}`, "ti-num")}
                ${td("Custo total", `<b>${brl(c.total)}</b>`, "ti-num")}
                ${td("", abrir(ver(x.codigo)), "pp-acao")}
            </tr>`;
        }), `<tr><td colspan="5">Total${Number(r.total) > r.itens.length ? ` dos ${inteiro(r.total)} retrabalhos` : ""}</td><td class="ti-num">${brl(t.material)}</td><td class="ti-num">${brl(t.mao_obra)}</td><td class="ti-num">${brl(t.despesas)}</td><td class="ti-num">${brl(t.total)}</td><td></td></tr>`);
    const custos = r.custos || [];
    const soma = custos.reduce((s, c) => s + Number(c.valor || 0), 0);
    const detalhe = (c) => {
        if (c.tipo === "despesa") return [escapar(c.fornecedor || ""), c.documento ? `doc. ${escapar(c.documento)}` : "", c.titulo ? `título a pagar ${escapar(c.titulo)}` : ""].filter(Boolean).join(" · ");
        if (c.tipo === "mao_obra") return Number(c.custo_unitario) ? "" : "sem custo da hora nos parâmetros da empresa";
        return c.base === "previsto" ? "quantidade prevista na OP (ainda não utilizada)" : "";
    };
    const lancamentos = !custos.length ? '<p class="ti-vazio">Nenhum custo lançado nestes retrabalhos.</p>'
        : tabela([["Retrabalho"], ["Tipo"], ["Descrição"], ["Data"], ["Quantidade", 1], ["Custo unitário", 1], ["Valor", 1]],
            custos.map((c) => `<tr>
                ${td("Retrabalho", `<a href="${ver(c.retrabalho)}">${escapar(c.retrabalho)}</a>`)}
                ${td("Tipo", `${escapar(TIPO_CUSTO[c.tipo] || c.tipo)}${c.situacao ? ` ${selo(escapar(c.situacao_nome), c.situacao === "A" ? "pp-selo-ok" : "ti-selo-aviso")}` : ""}`)}
                ${td("Descrição", `${escapar(c.descricao || "—")}${sub(detalhe(c))}`)}
                ${td("Data", c.data ? dataBr(c.data) : "—")}
                ${td("Quantidade", vazio(c.quantidade) ? "—" : c.tipo === "mao_obra" ? h(c.quantidade) : decimal(c.quantidade, 4), "ti-num")}
                ${td("Custo unitário", vazio(c.custo_unitario) ? "—" : brl(c.custo_unitario), "ti-num")}
                ${td("Valor", brl(c.valor), "ti-num")}
            </tr>`), `<tr><td colspan="6">Total</td><td class="ti-num">${brl(soma)}</td></tr>`);
    return `<h3 class="pp-subtitulo">Retrabalhos</h3>${lista}
        <h3 class="pp-subtitulo mt-3">Custos <small>· ${Number(r.total) > r.itens.length ? "dos retrabalhos desta página" : "lançamentos que formam o custo acima"}</small></h3>${lancamentos}`;
}

const num1 = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const h = (v) => `${num1(v)} h`;

function desenharHoras(r) {
    const custo = !!r.ver_custo;
    const cadeado = r.bloqueio_custo ? `<button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(r.bloqueio_custo.mensagem)}"><i class="fas fa-lock" aria-hidden="true"></i></button>` : "";
    const valor = (x) => (custo ? `${moeda(x.custo)}${Number(x.horas_sem_custo) ? sub(`${h(x.horas_sem_custo)} sem custo/hora`) : ""}` : cadeado);
    if (!(r.pessoas || []).length && !(Array.isArray(r.por_tarefa) && r.por_tarefa.length)) return '<p class="ti-vazio">Nenhuma hora apontada neste projeto (com o período escolhido).</p>';
    const pessoas = tabela([["Colaborador"], ["Horas", 1], ["Aprovadas", 1], ["Faturáveis", 1], ["Custo", 1], ["Último lançamento"]],
        (r.pessoas || []).map((p) => `<tr>
            ${td("Colaborador", escapar(p.nome || `Cód. ${p.codigo}`))}
            ${td("Horas", h(p.horas), "ti-num")}
            ${td("Aprovadas", h(p.aprovadas), "ti-num")}
            ${td("Faturáveis", h(p.faturaveis), "ti-num")}
            ${td("Custo", valor(p), "ti-num")}
            ${td("Último lançamento", dataBr(p.ultimo_lancamento))}
        </tr>`));
    const onde = tabela([["Atividade / tarefa"], ["Horas", 1], ["Previstas", 1], ["Custo", 1]],
        (r.atividades || []).map((a) => {
            const excedeu = a.horas_previstas && a.horas > a.horas_previstas;
            return `<tr>
                ${td("Atividade / tarefa", `${escapar(a.nome_tarefa || "Direto na atividade ou no projeto")}${sub(escapar(a.nome_atividade || "Sem atividade"))}`)}
                ${td("Horas", `<span class="${excedeu ? "ti-atraso" : ""}">${h(a.horas)}</span>`, "ti-num")}
                ${td("Previstas", a.horas_previstas ? h(a.horas_previstas) : "—", "ti-num")}
                ${td("Custo", valor(a), "ti-num")}
            </tr>`;
        }));
    // Previsto × apontado por tarefa principal (etapa 6, decisão 9): as horas das subtarefas somam na tarefa raiz
    const porTarefa = Array.isArray(r.por_tarefa) ? r.por_tarefa : null;
    const campo = (t, ...nomes) => { const k = nomes.find((n) => !vazio(t[n])); return k ? t[k] : null; };
    const principais = !porTarefa ? "" : !porTarefa.length ? '<p class="ti-vazio">Nenhuma tarefa com horas previstas ou apontadas.</p>'
        : tabela([["Tarefa principal"], ["Previstas", 1], ["Apontadas", 1], ["Previsto × apontado"], ["Custo", 1]], porTarefa.map((t) => {
            const id = campo(t, "id", "tarefa_id", "codigo");
            const titulo = campo(t, "titulo", "nome", "descricao") || (vazio(id) ? "Tarefa" : `Tarefa ${id}`);
            const previstas = Number(campo(t, "previstas", "horas_previstas")) || 0;
            const apontadas = Number(campo(t, "apontadas", "horas_apontadas", "horas")) || 0;
            const perc = previstas ? (apontadas / previstas) * 100 : null;
            const excedeu = previstas && apontadas > previstas;
            return `<tr>
                ${td("Tarefa principal", vazio(id) ? escapar(titulo) : `<a href="${base()}/project/tasks/view/${encodeURIComponent(id)}">${escapar(titulo)}</a>`)}
                ${td("Previstas", previstas ? h(previstas) : "—", "ti-num")}
                ${td("Apontadas", `<span class="${excedeu ? "ti-atraso" : ""}">${h(apontadas)}</span>`, "ti-num")}
                ${td("Previsto × apontado", perc === null ? '<span class="ti-sub">sem horas previstas</span>'
                    : `<div class="ti-progresso${excedeu ? " pp-tempo-atrasado" : ""}" title="${pct(perc)}"><span style="width:${Math.min(100, perc)}%"></span></div>${sub(`${pct(perc)}${excedeu ? ` · ${h(apontadas - previstas)} acima` : ""}`)}`)}
                ${td("Custo", custo ? moeda(campo(t, "custo")) : cadeado, "ti-num")}
            </tr>`;
        }));
    return `${r.bloqueio_custo ? '<p class="ti-sub mb-2"><i class="fas fa-lock mr-1" aria-hidden="true"></i>Custo das horas: sem permissão para ver (Ver custo, 1046.04).</p>' : ""}
        <h3 class="pp-subtitulo">Por pessoa</h3>${(r.pessoas || []).length ? pessoas : '<p class="ti-vazio">Nenhuma hora apontada (com o período escolhido).</p>'}
        ${porTarefa ? `<h3 class="pp-subtitulo mt-3">Por tarefa principal <small>· previstas × apontadas, com as subtarefas</small></h3>${principais}` : ""}
        <h3 class="pp-subtitulo mt-3">Por atividade e tarefa</h3>${onde}`;
}

function desenharEquipe(r) {
    const contato = (c) => {
        const cel = String(c.celular || "").replace(/\D/g, "");
        const tel = String(c.telefone || "").replace(/\D/g, "");
        const partes = [];
        if (cel.length >= 10) {
            partes.push(`<a href="tel:${cel}" title="Ligar"><i class="fas fa-phone-alt" aria-hidden="true"></i> ${escapar(c.celular)}</a>`);
            partes.push(`<a href="https://wa.me/55${cel}" target="_blank" rel="noopener" title="WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i> WhatsApp</a>`);
        } else if (tel.length >= 10) partes.push(`<a href="tel:${tel}" title="Ligar"><i class="fas fa-phone-alt" aria-hidden="true"></i> ${escapar(c.telefone)}</a>`);
        if (c.email) partes.push(`<a href="mailto:${escapar(c.email)}" title="Enviar e-mail"><i class="fas fa-envelope" aria-hidden="true"></i> ${escapar(c.email)}</a>`);
        return partes.length ? `<span class="pp-contatos">${partes.join("")}</span>` : "";
    };
    const pessoaLinha = (nome, detalhe, extra = "") => `<li><strong>${escapar(nome)}</strong>${extra}${detalhe ? `<span class="ti-sub">${detalhe}</span>` : ""}</li>`;
    const resp = r.responsavel;
    const interessados = (r.interessados || []).map((i) => pessoaLinha(i.nome || i.apelido || `Colaborador ${i.codigo}`, contato(i),
        i.existe === "N" ? ` ${selo("não encontrado", "ti-selo-alerta")}` : i.ativo === "N" ? ` ${selo("inativo", "ti-selo-aviso")}` : ""));
    const clientes = (r.clientes_vinculados || []).map((c) => pessoaLinha(c.apelido || c.nome || `Cliente ${c.codigo}`, c.apelido && c.nome && c.apelido !== c.nome ? escapar(c.nome) : ""));
    const cidades = (r.cidades || []).map((c) => `<li>${escapar(c.nome ? `${c.nome}/${c.uf || ""}` : `IBGE ${c.codigo_ibge}`)}</li>`);
    const bloco = (titulo, itens, vazioTexto) => `<div class="pp-equipe-bloco"><h3 class="pp-subtitulo">${titulo}</h3>${itens.length ? `<ul class="pp-lista">${itens.join("")}</ul>` : `<p class="ti-sub">${vazioTexto}</p>`}</div>`;
    return `<div class="pp-equipe">
        ${bloco("Responsável", resp ? [pessoaLinha(resp.nome || `Colaborador ${resp.codigo}`, contato(resp))] : [], "Sem responsável.")}
        ${bloco("Cliente", r.cliente ? [pessoaLinha(r.cliente.fantasia || r.cliente.nome, [r.cliente.fantasia && r.cliente.nome !== r.cliente.fantasia ? escapar(r.cliente.nome) : "", r.cliente.cidade ? escapar(`${r.cliente.cidade}/${r.cliente.uf || ""}`) : ""].filter(Boolean).join(" · "))] : [], "Sem cliente.")}
        ${bloco("Interessados", interessados, "Nenhum interessado.")}
        ${bloco("Clientes vinculados", clientes, "Nenhum cliente vinculado.")}
        ${bloco("Cidades", cidades, "Nenhuma cidade.")}
    </div>`;
}

// ---------- Montagem e carga ----------

function guardar() { guardarSalvos(CHAVE, estado); }

function segmentos(s) {
    if (!s.situacoes) return "";
    const atual = estado.situacao[s.chave] || "";
    return `<div class="ti-segmentos ti-segmentos-pequenos pp-situacoes" role="group" aria-label="Situação">${s.situacoes.map(([v, t]) =>
        `<button type="button" class="ti-segmento pp-situacao" data-secao="${s.chave}" data-situacao="${v}" aria-pressed="${v === atual}">${t}</button>`).join("")}</div>`;
}

/** Desenha os cartões das seções (fechados ou abertos, conforme o usuário deixou) e carrega os abertos. */
export function montarSecoes(ctx) {
    contexto = ctx;
    const d = ctx.dados;
    const secoes = SECOES.filter((s) => !s.existe || s.existe(d));
    const html = secoes.map((s) => {
        const bloqueada = s.permissao && d.permissoes && d.permissoes[s.permissao] === false;
        const aberta = estado.abertas.includes(s.chave);
        const contagem = bloqueada ? "" : s.contagem(d);
        return `<details class="ti-card pp-secao" data-secao="${s.chave}"${aberta ? " open" : ""}>
            <summary class="pp-secao-titulo">
                <i class="fas ${s.icone} pp-secao-icone" aria-hidden="true"></i>
                <h2>${s.titulo}${contagem ? ` <small>· ${contagem}</small>` : ""}</h2>
                ${bloqueada ? '<i class="fas fa-lock ti-cadeado" title="Sem permissão" aria-label="Sem permissão"></i>' : ""}
                <i class="fas fa-chevron-down pp-secao-seta" aria-hidden="true"></i>
            </summary>
            <div class="ti-card-corpo">
                <div class="pp-secao-barra">${segmentos(s)}<div class="pp-secao-links">${s.ver ? s.ver() : ""}</div></div>
                <div class="pp-secao-conteudo" id="pp_secao_${s.chave}"></div>
                <div class="pp-paginacao" id="pp_pag_${s.chave}"></div>
            </div>
        </details>`;
    }).join("");
    $("#pp_secoes").html(html);
    secoes.forEach((s) => { paginas[s.chave] = 0; if (estado.abertas.includes(s.chave)) carregar(s); });
}

async function carregar(s) {
    if (!contexto) return;
    const meu = (pedidos[s.chave] = (pedidos[s.chave] || 0) + 1);
    const $alvo = $(`#pp_secao_${s.chave}`);
    const $pag = $(`#pp_pag_${s.chave}`);
    $alvo.html('<p class="ti-sub pp-carregando"><i class="fas fa-spinner fa-spin mr-1" aria-hidden="true"></i> Carregando…</p>');
    const p = new URLSearchParams(contexto.consulta);
    if (!s.semPaginacao) { p.set("limit", POR_PAGINA); p.set("offset", paginas[s.chave] || 0); }
    if (estado.situacao[s.chave]) p.set("situacao", estado.situacao[s.chave]);
    const r = await consultar(`/projeto/${encodeURIComponent(contexto.codigo)}/analise/${s.chave}?${p}`);
    if (meu !== pedidos[s.chave]) return;
    $pag.html("");
    if (!r.ok) {
        if (r.status === 403) return $alvo.html(semAcesso(r.dados && (r.dados.mensagem || r.dados.message), `Sem permissão para ver ${s.titulo.toLowerCase()}.`));
        return $alvo.html(`<p class="ti-vazio">${escapar(r.mensagem || "Não foi possível carregar agora. Tente novamente.")}</p>`);
    }
    const dados = r.dados || {};
    if (!s.semPaginacao && (!dados.itens || !dados.itens.length)) return $alvo.html(`<p class="ti-vazio">${s.vazio}</p>`);
    $alvo.html(s.desenhar(dados));
    if (!s.semPaginacao) {
        const ini = Number(dados.offset) || 0;
        const total = Number(dados.total) || 0;
        const fim = ini + dados.itens.length;
        $pag.html(`<span class="ti-sub">${inteiro(ini + 1)}–${inteiro(fim)} de ${inteiro(total)}</span>
            ${total > POR_PAGINA ? `<div class="pp-paginacao-botoes">
                <button type="button" class="ti-link-acao pp-pagina" data-secao="${s.chave}" data-offset="${Math.max(0, ini - POR_PAGINA)}"${ini <= 0 ? " disabled" : ""}><i class="fas fa-chevron-left mr-1" aria-hidden="true"></i>Anterior</button>
                <button type="button" class="ti-link-acao pp-pagina" data-secao="${s.chave}" data-offset="${fim}"${fim >= total ? " disabled" : ""}>Próxima<i class="fas fa-chevron-right ml-1" aria-hidden="true"></i></button>
            </div>` : ""}`);
    }
}

const secao = (chave) => SECOES.find((s) => s.chave === chave);

export function ligarSecoes() {
    // Abrir/fechar: carrega na primeira abertura e lembra quais ficam abertas (o evento toggle não borbulha: captura)
    document.getElementById("pp_secoes").addEventListener("toggle", (e) => {
        const el = e.target;
        if (!el.matches || !el.matches("details.pp-secao")) return;
        const chave = el.dataset.secao;
        estado.abertas = estado.abertas.filter((c) => c !== chave);
        if (el.open) {
            estado.abertas.push(chave);
            if (!$(`#pp_secao_${chave}`).children().length) carregar(secao(chave));
        }
        guardar();
    }, true);
    $(document).on("click", ".pp-situacao", function () {
        const chave = $(this).data("secao");
        estado.situacao[chave] = String($(this).data("situacao") || "");
        $(`.pp-situacao[data-secao="${chave}"]`).each(function () { $(this).attr("aria-pressed", String(String($(this).data("situacao") || "") === estado.situacao[chave])); });
        paginas[chave] = 0;
        guardar();
        carregar(secao(chave));
    });
    $(document).on("click", ".pp-pagina", function () {
        const chave = $(this).data("secao");
        paginas[chave] = Number($(this).data("offset")) || 0;
        carregar(secao(chave)).then(() => {
            const el = document.querySelector(`details.pp-secao[data-secao="${chave}"]`);
            if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    });
}
