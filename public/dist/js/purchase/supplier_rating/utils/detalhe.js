import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { seloClasse, nota, tendencia, CLASSES, urlFornecedor } from "./listagem.js";
import { itensMenu, lembrar, prazo, divergencias, linkPedido } from "./acoes.js";
import { botoesRecebimento } from "./recebimento.js";

/*
 * Prévia do fornecedor no painel da avaliação (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /avaliacao_fornecedor/:fornecedor/resumo?periodo=: IQF e classe do mês, "como foi calculado" (decisão 12: nota,
 * peso configurado, peso efetivo e contribuição de cada critério; o geral é a média das categorias ponderada pelos
 * recebimentos), indicadores, penalidades, eliminatório, evolução dos últimos 12 meses e últimos recebimentos.
 */

let periodoAtual = () => "";
/** O painel usa o mês escolhido no filtro da listagem. */
export function configurarPrevia({ periodo }) {
    periodoAtual = periodo;
}

export async function carregarResumo(codigo) {
    const periodo = periodoAtual();
    const r = await api_requisicao("GET", `/avaliacao_fornecedor/${encodeURIComponent(codigo)}/resumo${periodo ? `?periodo=${encodeURIComponent(periodo)}` : ""}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeMes = (p, longo = true) => {
    const [a, m] = String(p || "").split("-").map(Number);
    if (!a || !m) return "";
    return longo ? `${MESES_LONGOS[m - 1]} de ${a}` : `${MESES[m - 1]}/${String(a).slice(2)}`;
};
const num = (v, casas = 1) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));
const pct = (v) => (v === null || v === undefined || v === "" ? "—" : `${num(v)}%`);
const linha = (rotulo, valor, dica = "") => `<div class="pd-linha"><span${dica ? ` title="${escapar(dica)}"` : ""}>${rotulo}</span><span class="text-right">${valor}</span></div>`;
/** Data e hora da API (texto "AAAA-MM-DD HH:MM" ou ISO em UTC) no fuso do navegador. */
const dataHora = (v) => {
    const t = String(v || "");
    if (/T.*Z$/.test(t)) {
        const d = new Date(t);
        return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    return dataBr(t);
};
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const ehPreenchimento = (t) => !/[1-9]/.test(String(t || "")) || /^\(?\s*\)?\s*-?\s*$/.test(String(t || ""));

/** Tabela "Como foi calculado" de uma categoria: os 5 critérios com nota, peso, peso efetivo e contribuição. */
function calculoCategoria(c) {
    const d = c.detalhe || {};
    const criterios = Array.isArray(d.criterios) ? d.criterios : [];
    if (!criterios.length) return '<p class="text-muted small mb-0">O detalhe do cálculo ainda não está disponível para este mês. Ele aparece no próximo recálculo.</p>';
    const redistribuido = criterios.some((x) => x.sem_dados && Number(x.peso) > 0);
    const linhas = criterios.map((x) => `
        <tr class="${x.sem_dados ? "af-sem-dados" : ""}">
            <td>${escapar(x.rotulo)}${x.sem_dados ? '<div class="small">sem dados no período</div>' : ""}</td>
            <td class="num">${x.sem_dados ? "—" : num(x.nota)}</td>
            <td class="num">${num(x.peso, 0)}%</td>
            <td class="num">${x.sem_dados ? "—" : `${num(x.peso_efetivo)}%`}</td>
            <td class="num">${x.sem_dados ? "—" : num(x.contribuicao, 2)}</td>
        </tr>`).join("");
    const soma = criterios.reduce((s, x) => s + (Number(x.contribuicao) || 0), 0);
    return `
        <div class="table-responsive">
            <table class="af-calculo">
                <thead><tr><th>Critério</th><th class="num">Nota</th><th class="num" title="Peso configurado na categoria">Peso</th><th class="num" title="Peso usado no cálculo, depois de redistribuir o dos critérios sem dados">Peso efet.</th><th class="num" title="Nota × peso efetivo">Contrib.</th></tr></thead>
                <tbody>${linhas}</tbody>
                <tfoot><tr><td colspan="4">IQF = soma das contribuições</td><td class="num">${num(c.iqf !== null && c.iqf !== undefined ? c.iqf : soma, 2)}</td></tr></tfoot>
            </table>
        </div>
        ${redistribuido ? `<p class="small text-muted mt-2 mb-0"><i class="fas fa-info-circle mr-1"></i>Os critérios sem dados no período não entram na conta:
            o peso deles foi redistribuído entre os demais, na mesma proporção (peso efetivo = peso ÷ soma dos pesos dos critérios com dados).</p>` : ""}`;
}

/** Geral: média dos IQF das categorias, ponderada pelos recebimentos. */
function calculoGeral(geral, categorias) {
    const lista = (geral.detalhe && Array.isArray(geral.detalhe.categorias) && geral.detalhe.categorias.length ? geral.detalhe.categorias : categorias.map((c) => ({ nome: c.categoria, recebimentos: c.recebimentos, iqf: c.iqf, classe: c.classe })));
    const comNota = lista.filter((c) => c.iqf !== null && c.iqf !== undefined && Number(c.recebimentos) > 0);
    const base = comNota.reduce((s, c) => s + Number(c.recebimentos), 0);
    const linhas = lista.map((c) => {
        const conta = c.iqf !== null && c.iqf !== undefined && Number(c.recebimentos) > 0 && base > 0;
        return `
        <tr class="${conta ? "" : "af-sem-dados"}">
            <td>${escapar(c.nome || c.categoria || "")}</td>
            <td class="text-nowrap">${seloClasse(c.classe || "O", false, true)}</td>
            <td class="num">${num(c.iqf)}</td>
            <td class="num">${escapar(c.recebimentos)}</td>
            <td class="num">${conta ? `${num((Number(c.recebimentos) / base) * 100)}%` : "—"}</td>
            <td class="num">${conta ? num((Number(c.iqf) * Number(c.recebimentos)) / base, 2) : "—"}</td>
        </tr>`;
    }).join("");
    return `
        <p class="small text-muted mb-2">O IQF geral é a média dos IQF das categorias, ponderada pelo número de recebimentos de cada uma.</p>
        <div class="table-responsive">
            <table class="af-calculo">
                <thead><tr><th>Categoria</th><th>Classe</th><th class="num">IQF</th><th class="num" title="Recebimentos">Rec.</th><th class="num">Peso</th><th class="num" title="IQF × peso">Contrib.</th></tr></thead>
                <tbody>${linhas || '<tr><td colspan="6" class="text-muted">Nenhuma categoria com recebimentos.</td></tr>'}</tbody>
                <tfoot><tr><td colspan="5">IQF geral</td><td class="num">${num(geral.iqf, 2)}</td></tr></tfoot>
            </table>
        </div>`;
}

/** Notas por critério do geral (já ponderadas pelos recebimentos das categorias). */
function notasGerais(geral) {
    const rotulos = { qualidade: "Qualidade", prazo: "Prazo / OTIF", preco: "Preço", atendimento: "Atendimento", conformidade: "Conformidade" };
    return Object.entries(rotulos).map(([k, r]) => linha(r, geral.notas && geral.notas[k] !== null && geral.notas[k] !== undefined ? nota(geral.notas[k]) : '<span class="grid-subtitulo">sem dados</span>')).join("");
}

/** Indicadores de uma categoria (do detalhe gravado no cálculo). */
function indicadores(c) {
    const d = c.detalhe || {};
    const i = d.indicadores || {};
    const notaDe = (v) => (v === null || v === undefined ? "" : ` <span class="grid-subtitulo">→ nota ${num(v, 0)}</span>`);
    const penalidades = Array.isArray(i.penalidades) ? i.penalidades : [];
    return `
        ${linha("Entregas no prazo (OTD)", pct(c.otd ?? i.otd) + notaDe(i.nota_otd), "Recebimentos com previsão entregues até a previsão (mais a tolerância) ou com atraso justificado como da empresa")}
        ${linha("No prazo e completas (OTIF)", pct(c.otif ?? i.otif) + notaDe(i.nota_otif))}
        ${linha("Atraso médio dos atrasados", c.atraso_medio === null || c.atraso_medio === undefined ? "—" : `${num(c.atraso_medio)} dia(s)`)}
        ${linha("Recebimentos com previsão", d.recebimentos_com_previsao !== undefined ? `${escapar(d.recebimentos_com_previsao)} de ${escapar(d.recebimentos)}` : "—", "Sem previsão de entrega o recebimento não conta no prazo")}
        ${linha("Aceitação (sem rejeição)", pct(c.aceitacao ?? i.aceitacao) + notaDe(i.nota_aceitacao))}
        ${linha("Preço pago (% da referência)", i.preco_relativo === null || i.preco_relativo === undefined ? "—" : `${pct(i.preco_relativo)} <span class="grid-subtitulo">em ${escapar(i.recebimentos_com_preco)} receb.</span>`, "Preços já com os descontos. Referência: média das cotações dos últimos 12 meses ou, sem cotação, o último preço pago a outro fornecedor. Abaixo de 100% = pagou menos que a referência")}
        ${linha("Notas sem divergência com o pedido", pct(i.sem_divergencia) + notaDe(i.nota_divergencia))}
        ${linha("Notas manuais", `${escapar(i.notas_atendimento || 0)} de atendimento · ${escapar(i.notas_conformidade || 0)} de conformidade`)}
        ${d.tolerancia !== undefined ? linha("Tolerância de atraso", `${escapar(d.tolerancia)} dia(s)`) : ""}
        ${d.peso_recentes !== undefined && Number(d.peso_recentes) > 1 ? linha("Peso dos últimos 3 meses", `${escapar(d.peso_recentes)}×`) : ""}
        <div class="mt-2"><b class="small">Penalidades na qualidade</b>
            ${penalidades.length
        ? `<ul class="small mb-0 pl-3">${penalidades.map((p) => `<li>${escapar(p.motivo)}: −${num(p.pontos, 0)} ponto(s)</li>`).join("")}</ul>`
        : '<div class="small text-muted">Nenhuma no período.</div>'}
        </div>`;
}

/** Bloco de uma categoria (ou do geral): como foi calculado + indicadores. */
function blocoCategoria(c, resumo) {
    const ehGeral = c.categoria_id === 0;
    const obs = c.classe === "O" || (c.situacao === "O" && !c.classe);
    const minimo = (c.detalhe && c.detalhe.minimo) || "";
    return `
        <div class="d-flex align-items-center flex-wrap mb-2" style="gap:.5rem">
            ${seloClasse(c.classe || (obs ? "O" : ""), false, true)}
            <span class="small">IQF <b class="grid-numero">${num(c.iqf)}</b> · ${escapar(c.recebimentos)} recebimento(s)</span>
        </div>
        ${obs ? `<div class="alert alert-light border small py-2">Em observação: ${escapar(c.recebimentos)} recebimento(s) na janela${minimo ? `, abaixo do mínimo de ${escapar(minimo)}` : ""}. A nota é provisória e o fornecedor não recebe classe.</div>` : ""}
        ${ehGeral ? calculoGeral(c, resumo.categorias) : calculoCategoria(c)}
        ${ehGeral ? `<div class="font-weight-bold small mt-3 mb-1">Notas por critério</div>${notasGerais(c)}` : `<div class="font-weight-bold small mt-3 mb-1">Indicadores</div>${indicadores(c)}`}`;
}

/** Evolução do IQF geral nos últimos 12 meses (barras coloridas pela classe). */
function evolucao(lista, periodo) {
    const porPeriodo = new Map((lista || []).map((e) => [e.periodo, e]));
    const [a, m] = String(periodo).split("-").map(Number);
    const meses = [];
    for (let i = 11; i >= 0; i--) {
        const d = new Date(Date.UTC(a, m - 1 - i, 1));
        meses.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    }
    if (!porPeriodo.size) return '<p class="text-muted small mb-0">Sem avaliações nos últimos 12 meses.</p>';
    const colunas = meses.map((p) => {
        const e = porPeriodo.get(p);
        if (!e || e.iqf === null || e.iqf === undefined) {
            return `<div class="af-mes" title="${escapar(nomeMes(p))}: sem avaliação"><div class="af-coluna af-vazio" style="height:2px"></div><div class="af-rotulo">${nomeMes(p, false)}</div></div>`;
        }
        const classe = e.classe || (e.situacao === "O" ? "O" : "");
        const altura = Math.max(3, Math.min(100, Number(e.iqf)));
        const dica = `${nomeMes(p)}: IQF ${num(e.iqf)}${classe ? ` · ${classe === "O" ? "em observação" : `classe ${classe}`}` : ""} · ${e.recebimentos} recebimento(s)`;
        return `<div class="af-mes" title="${escapar(dica)}"><div class="af-coluna af-cor-${escapar(classe || "B")}" style="height:${altura}%"><span class="af-valor">${num(e.iqf, 0)}</span></div><div class="af-rotulo">${nomeMes(p, false)}</div></div>`;
    }).join("");
    return `<div class="af-evolucao" role="img" aria-label="Evolução do IQF nos últimos 12 meses">${colunas}</div>`;
}

function ultimosRecebimentos(lista) {
    if (!lista || !lista.length) return '<p class="text-muted small mb-0">Nenhum recebimento avaliado ainda.</p>';
    return `<div class="table-responsive"><table class="af-calculo">
        <thead><tr><th>Pedido</th><th>Entrega</th><th>Prazo</th><th>Divergências</th><th class="sr-only">Ações</th></tr></thead>
        <tbody>${lista.map((x) => `<tr>
            <td>${linkPedido(x.pedido)}${x.categoria ? `<div class="grid-subtitulo">${escapar(x.categoria)}</div>` : ""}</td>
            <td class="text-nowrap">${dataBr(x.entrega)}</td>
            <td>${prazo(x)}${x.atraso_empresa === "S" && x.justificativa ? `<div class="grid-subtitulo">${escapar(x.justificativa)}</div>` : ""}</td>
            <td>${divergencias(x)}</td>
            <td class="text-right">${botoesRecebimento(x)}</td>
        </tr>`).join("")}</tbody></table></div>`;
}

let resumoAtual = null;
// Troca de categoria na prévia (botões Geral / categorias)
$(document).on("click", ".af-categorias [data-af-categoria]", function () {
    if (!resumoAtual) return;
    const id = Number($(this).data("af-categoria"));
    const c = id === 0 ? resumoAtual.geral : resumoAtual.categorias.find((x) => x.categoria_id === id);
    if (!c) return;
    $(this).addClass("btn-primary active").removeClass("btn-light border").attr("aria-pressed", "true")
        .siblings().removeClass("btn-primary active").addClass("btn-light border").attr("aria-pressed", "false");
    $("#af_bloco_categoria").html(blocoCategoria(c, resumoAtual));
});

export function desenharResumo(r) {
    resumoAtual = r;
    const f = r.fornecedor || {};
    const fornecedor = { fornecedor: f.codigo, fornecedor_nome: f.nome, fornecedor_razao: f.razao };
    lembrar(fornecedor);
    const g = r.geral;
    const classe = g ? (g.classe || (g.situacao === "O" ? "O" : "")) : "";
    const evol = Array.isArray(r.evolucao) ? r.evolucao : [];
    const anterior = evol.length >= 2 && evol[evol.length - 1].periodo === r.periodo ? evol[evol.length - 2] : null;
    const variacao = g && anterior && g.iqf !== null && anterior.iqf !== null ? Math.round((g.iqf - anterior.iqf) * 100) / 100 : null;

    const nome = textoValido(f.nome) || textoValido(f.razao) || `Fornecedor ${f.codigo}`;
    const titulo = escapar(nome);
    const subtitulo = `Cód. ${escapar(f.codigo)}${textoValido(f.razao) && textoValido(f.razao) !== nome ? ` · ${escapar(f.razao)}` : ""}`;

    const identificacao = `
        ${f.documento ? linha("CNPJ/CPF", `<span class="grid-numero">${escapar(f.documento)}</span>`) : ""}
        ${f.cidade || f.uf ? linha("Cidade/UF", escapar([f.cidade, f.uf].filter(Boolean).join("/"))) : ""}
        ${f.telefone && !ehPreenchimento(f.telefone) ? linha("Telefone", `<a href="tel:${escapar(String(f.telefone).replace(/\D/g, ""))}">${escapar(f.telefone)}</a>`) : ""}
        ${linha("Homologação", `${r.homologacao && r.homologacao.rotulo ? escapar(r.homologacao.rotulo) : '<span class="grid-subtitulo">sem homologação</span>'}
            <button type="button" class="btn btn-sm btn-link p-0 ml-1" data-af-homologacao="${escapar(f.codigo)}" data-nome="${escapar(textoValido(f.nome) || "")}">documentos</button>`)}`;

    if (!g) {
        const corpo = `
            <section class="pd-secao"><div class="alert alert-light border mb-0">Este fornecedor não tem avaliação em ${escapar(nomeMes(r.periodo))}: nenhum recebimento na janela de cálculo.</div></section>
            <section class="pd-secao"><h3>Fornecedor</h3>${identificacao}</section>
            <section class="pd-secao"><h3>Evolução do IQF (12 meses)</h3>${evolucao(evol, r.periodo)}</section>
            <section class="pd-secao"><h3>Últimos recebimentos</h3>${ultimosRecebimentos(r.recebimentos)}</section>`;
        return { titulo, subtitulo, corpo, rodape: rodapePrevia({ abrir: urlFornecedor(f.codigo), rotuloAbrir: "Abrir fornecedor", editar: null, menu: itensMenu(fornecedor) }) };
    }

    const categorias = Array.isArray(r.categorias) ? r.categorias : [];
    // Mais de uma categoria: botões Geral + categorias; uma só: o cálculo dela direto (o geral é igual a ela)
    const inicial = categorias.length === 1 ? categorias[0] : g;
    const botoes = categorias.length > 1
        ? `<div class="af-categorias" role="group" aria-label="Categoria do cálculo">
            <button type="button" class="btn btn-primary active" data-af-categoria="0" aria-pressed="true">Geral</button>
            ${categorias.map((c) => `<button type="button" class="btn btn-light border" data-af-categoria="${escapar(c.categoria_id)}" aria-pressed="false">${escapar(c.categoria)} ${c.classe === "O" || (!c.classe && c.situacao === "O") ? "· em obs." : c.classe ? `· ${escapar(c.classe)}` : ""}</button>`).join("")}
        </div>`
        : (categorias.length === 1 ? `<p class="small text-muted mb-2">Categoria: <b>${escapar(categorias[0].categoria)}</b> (a única com recebimentos; o geral é igual a ela).</p>` : "");
    const janela = g.detalhe && g.detalhe.janela ? g.detalhe.janela : (inicial.detalhe && inicial.detalhe.janela) || null;

    const corpo = `
        <section class="pd-secao">
            <h3>Avaliação de ${escapar(nomeMes(r.periodo))}</h3>
            <div class="af-topo mb-2">
                <div class="af-iqf-grande" title="IQF: nota de 0 a 100">${num(g.iqf)} <small>IQF</small></div>
                ${seloClasse(classe, true)}
                <div class="small">${classe && CLASSES[classe] ? escapar(CLASSES[classe].rotulo) : ""}${variacao !== null ? `<div>${tendencia(variacao)} <span class="text-muted">sobre ${escapar(nomeMes(anterior.periodo))}</span></div>` : ""}</div>
            </div>
            ${g.eliminatorio ? `<div class="alert alert-danger py-2 mb-2"><i class="fas fa-ban mr-1"></i><b>Critério eliminatório:</b> ${escapar(g.eliminatorio)}. O fornecedor fica na classe D enquanto a ocorrência estiver na janela de cálculo.</div>` : ""}
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>No prazo (OTD)</small><strong>${pct(g.otd)}</strong><small>OTIF ${pct(g.otif)}</small></div>
                <div class="pd-indicador"><small>Aceitação</small><strong>${pct(g.aceitacao)}</strong><small>${escapar(g.recebimentos)} recebimento(s)</small></div>
            </div>
            ${janela ? `<div class="small text-muted mt-1">Janela de cálculo: ${dataBr(janela.inicio)} a ${dataBr(janela.fim)}${g.calculado_em ? ` · calculado em ${dataHora(g.calculado_em)}` : ""}</div>` : ""}
        </section>
        <section class="pd-secao">
            <h3>Como foi calculado</h3>
            ${botoes}
            <div id="af_bloco_categoria">${blocoCategoria(inicial, r)}</div>
        </section>
        <section class="pd-secao"><h3>Evolução do IQF (12 meses)</h3>${evolucao(evol, r.periodo)}</section>
        <section class="pd-secao"><h3>Últimos recebimentos</h3>${ultimosRecebimentos(r.recebimentos)}</section>
        <section class="pd-secao"><h3>Fornecedor</h3>${identificacao}</section>`;
    const rodape = rodapePrevia({ abrir: urlFornecedor(f.codigo), rotuloAbrir: "Abrir fornecedor", editar: null, menu: itensMenu(fornecedor) });
    return { titulo, subtitulo, corpo, rodape };
}

