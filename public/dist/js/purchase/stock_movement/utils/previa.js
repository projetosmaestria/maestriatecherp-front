import { carregarResumo, desenharResumo } from "../../../general/products/utils/detalhe.js";
import { itensMenu } from "../../../general/products/utils/acoes.js";
import { rodapePrevia } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, quantidade, moeda, data, obter } from "./formato.js";
import { registro, urlProduto, colunaLotes, BADGE_ENT_SAI } from "./grids.js";

/*
 * Prévia da Movimentação de estoque (painel lateral, helpers/painel_detalhe.js), uma para cada visão da grid:
 *  - posição por produto: bloco "No período" (saldo inicial, entradas, saídas e saldo final da própria linha) e
 *    "Últimas movimentações" (as 5 mais recentes do produto nos setores e na empresa filtrados, pela mesma
 *    GET /movimentacao_estoque/movimentos da tela, que já aplica as empresas liberadas e os setores do usuário),
 *    seguidos da prévia de Produtos (general/products/utils/detalhe.js, GET /produto/:id/resumo);
 *  - movimentações: bloco "Este movimento" (documento com link, data, tipo, setor, quantidade, lotes, CFOP e o valor
 *    só com a permissão de custos 009.11) seguido da prévia do produto.
 * O rodapé é o da prévia de Produtos (Abrir cadastro, Editar e o menu "Mais ações" do produto). Sem acesso ao
 * resumo do produto (ex.: sem 009.01), os blocos da tela continuam e o aviso da API aparece no lugar do produto.
 */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const sinal = (m) => (m.ent_sai === "E" ? "+" : m.ent_sai === "S" ? "−" : "");
const qtdComUnidade = (v, un) => `<span class="grid-numero">${quantidade(v)}</span>${un ? ` <small class="text-muted">${escapar(un)}</small>` : ""}`;
const avisoCustos = () => document.querySelector(".tela")?.getAttribute("data-aviso-custos") || "";

/** Documento do movimento com o link da nota ou do acerto (aviso quando falta a permissão). */
function documento(m) {
    const doc = m.documento || {};
    const texto = escapar(doc.texto || "—");
    if (doc.tipo === "nota") return `<a ${linkPermitido(`${window.base_url || ""}/financial/billings/view/${doc.codigo}`, "notas")}>${texto}</a>`;
    if (doc.tipo === "acerto") return `<a ${linkPermitido(`${window.base_url || ""}/purchase/stock_adjustments/view/${doc.codigo}`, "acertos")}>${texto}</a>`;
    return texto;
}

/** Resumo do produto (prévia de Produtos) ou o aviso da API, sem impedir os blocos da tela. */
async function resumoProduto(codigo) {
    try {
        return { dados: await carregarResumo(codigo) };
    } catch (erro) {
        return { erro: erro || {} };
    }
}

/** Junta os blocos da tela com a prévia do produto (ou o aviso, se o resumo não abriu). */
function juntar(blocos, resumo, produto) {
    if (resumo.dados) {
        const html = desenharResumo(resumo.dados);
        return { ...html, corpo: blocos + html.corpo };
    }
    const erro = resumo.erro || {};
    const mensagem = erro.mensagem ? (erro.status === 403 ? erro.mensagem : escapar(erro.mensagem)) : "Não foi possível carregar os dados do produto agora.";
    return {
        titulo: escapar(produto.descricao || `Produto ${produto.codigo}`),
        subtitulo: `Cód. ${escapar(produto.codigo)}`,
        corpo: `${blocos}<div class="alert alert-warning mt-3 mb-0">${mensagem}</div>`,
        rodape: rodapePrevia({ abrir: urlProduto(produto.codigo), menu: itensMenu(produto) }),
    };
}

// ---------- Posição por produto ----------

function blocoPeriodo(p, periodo) {
    const un = p.unidade || "";
    const cor = (v) => (Number(v) < 0 ? " alerta" : "");
    return `
        <section class="pd-secao">
            <h3>No período <small class="text-muted text-lowercase">· ${escapar(periodo)}</small></h3>
            <div class="pd-indicadores">
                <div class="pd-indicador${cor(p.saldo_inicial)}"><small>Saldo inicial</small><strong>${quantidade(p.saldo_inicial)}</strong><small>${escapar(un)}</small></div>
                <div class="pd-indicador"><small>Entradas</small><strong class="${Number(p.entradas) ? "text-primary" : ""}">${Number(p.entradas) ? "+" : ""}${quantidade(p.entradas)}</strong><small>${escapar(un)}</small></div>
                <div class="pd-indicador"><small>Saídas</small><strong class="${Number(p.saidas) ? "text-danger" : ""}">${Number(p.saidas) ? "−" : ""}${quantidade(p.saidas)}</strong><small>${escapar(un)}</small></div>
                <div class="pd-indicador${cor(p.saldo_final)}"><small>Saldo final</small><strong>${quantidade(p.saldo_final)}</strong><small>${escapar(un)}</small></div>
            </div>
            ${linha("Estoque atual", qtdComUnidade(p.estoque_atual, un))}
            ${linha("Estoque real", qtdComUnidade(p.estoque_real, un))}
            ${linha("Movimentações no período", `<span class="grid-numero">${Number(p.movimentos || 0).toLocaleString("pt-BR")}</span>`)}
        </section>`;
}

function blocoUltimas(lista, falhou) {
    const itens = falhou
        ? '<p class="text-muted mb-0">Não foi possível carregar as últimas movimentações.</p>'
        : !lista.length
            ? '<p class="text-muted mb-0">Nenhuma movimentação nos setores filtrados.</p>'
            : lista.map((m) => `
                <div class="pd-linha pd-linha-item">
                    <span><span class="text-nowrap">${data(m.data)}</span> ${BADGE_ENT_SAI[m.ent_sai] || ""}<div class="grid-subtitulo">${escapar(m.tipo_nome)}${m.documento && m.documento.texto ? ` · ${documento(m)}` : ""}${m.setor_nome ? ` · ${escapar(m.setor_nome)}` : ""}</div></span>
                    <span class="grid-numero font-weight-bold">${sinal(m)}${quantidade(m.quantidade)} <small class="text-muted">${escapar(m.unidade)}</small></span>
                </div>`).join("");
    return `
        <section class="pd-secao">
            <h3>Últimas movimentações</h3>
            ${itens}
            <button type="button" class="btn btn-sm btn-link px-0 pd-ver-movimentacoes"><i class="fas fa-exchange-alt mr-1"></i>Ver as movimentações do produto</button>
        </section>`;
}

/**
 * Carregar da prévia da posição: a linha da grid (ou, ao reabrir antes de a grid desenhar, a mesma consulta com
 * codigos=) + o resumo do produto + as 5 últimas movimentações.
 * filtros() = filtros da grid da posição; filtrosUltimas() = empresa, setor e unidade da tela.
 */
export function carregarPreviaPosicao({ filtros, filtrosUltimas, periodo }) {
    return async (codigo) => {
        let p = registro("produtos", codigo);
        const ultimas = obter("/movimentacao_estoque/movimentos", {
            ...filtrosUltimas(), produto: codigo, data_inicial: "1900-01-01", limit: 5, offset: 0,
            ordem: JSON.stringify([{ campo: "data", ordem: "desc" }]),
        });
        if (!p) {
            const r = await obter("/movimentacao_estoque/produtos", { ...filtros(), codigos: codigo, limit: 1, offset: 0 });
            p = r.ok && r.dados && r.dados.data && r.dados.data[0] ? r.dados.data[0] : null;
        }
        const [resumo, u] = await Promise.all([resumoProduto(codigo), ultimas]);
        return { codigo, p, resumo, ultimas: u.ok && u.dados ? u.dados.data || [] : null, periodo: periodo() };
    };
}

export function desenharPreviaPosicao(d) {
    const produto = { codigo: d.codigo, descricao: d.p ? d.p.descricao : d.resumo.dados ? d.resumo.dados.descricao : "" };
    const blocos = `${d.p ? blocoPeriodo(d.p, d.periodo) : ""}${blocoUltimas(d.ultimas || [], d.ultimas === null)}`;
    return juntar(blocos, d.resumo, produto);
}

// ---------- Movimentações ----------

function blocoMovimento(m) {
    const convertida = m.unidade_mov && (m.unidade_mov !== m.unidade || Math.abs((Number(m.quantidade_mov) || 0) - (Number(m.quantidade) || 0)) > 1e-7)
        ? `<div class="grid-subtitulo">${quantidade(m.quantidade_mov)} ${escapar(m.unidade_mov)} no documento</div>` : "";
    const valor = !m.ver_custos
        ? `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(avisoCustos())}"><i class="fas fa-lock mr-1"></i>Valores: sem permissão</a>`
        : `${m.tipo === "F" ? linha("Valor total", `<span class="grid-numero">${moeda(m.total)}</span>`) : ""}${linha("Custo médio (unidade base)", `<span class="grid-numero">${moeda(m.custo_medio)}</span>`)}`;
    const lotes = (m.lotes || []).length ? colunaLotes(m) : "";
    return `
        <section class="pd-secao">
            <h3>Este movimento</h3>
            ${linha("Documento", documento(m))}
            ${linha("Participante", escapar(m.participante || ""))}
            ${linha("Data", `<span class="text-nowrap">${data(m.data)}${m.hora ? ` às ${escapar(m.hora)}` : ""}</span>`)}
            ${linha("Tipo", `${BADGE_ENT_SAI[m.ent_sai] || ""} ${escapar(m.tipo_nome)}`)}
            ${linha("Setor", `${escapar(m.setor_nome)}${m.filial ? `<div class="grid-subtitulo">Empresa ${escapar(m.filial)}</div>` : ""}`)}
            ${linha("Quantidade", `<span class="grid-numero font-weight-bold">${sinal(m)}${quantidade(m.quantidade)}</span> <small class="text-muted">${escapar(m.unidade)}</small>${convertida}`)}
            ${lotes ? linha("Lotes / séries", lotes) : ""}
            ${linha("CFOP", m.cfop ? `<span class="grid-numero">${escapar(m.cfop)}</span>` : "")}
            ${valor}
        </section>`;
}

// Movimento da prévia aberta (Enter/duplo clique quando a linha não está mais na página)
let ultimoMovimento = null;
export const movimentoAtual = () => ultimoMovimento;

/** Carregar da prévia das movimentações: a linha da grid (ou a consulta com codigos=) + o resumo do produto. */
export function carregarPreviaMovimento({ filtros }) {
    return async (codigo) => {
        let m = registro("movimentos", codigo);
        if (!m) {
            const r = await obter("/movimentacao_estoque/movimentos", { ...filtros(), codigos: codigo, limit: 1, offset: 0 });
            const linhaApi = r.ok && r.dados && r.dados.data && r.dados.data[0];
            if (!linhaApi) throw { status: r.status, mensagem: r.status === 403 ? r.mensagem : "Movimentação não encontrada nos filtros atuais." };
            m = { ...linhaApi, ver_custos: !!r.dados.ver_custos };
        }
        ultimoMovimento = m;
        return { m, resumo: await resumoProduto(m.produto) };
    };
}

export function desenharPreviaMovimento(d) {
    return juntar(blocoMovimento(d.m), d.resumo, { codigo: d.m.produto, descricao: d.m.descricao });
}
