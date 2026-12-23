/*
 * Gerador de OPs: contas da árvore (quantidades e datas) e o corpo enviado à API, sem mexer na tela.
 *
 * Nó: { code, level, prodId, name, qty, qty_unitaria, children, operations, checked, temOp, startDate, _endDate, manualStartDate, manualEndDate }
 * Operação: { itemoperacaoId, seq, name, time, setup, cod_celula_ter, cod_maquina, resource, data_inicio, data_fim, manualStartDate, manualEndDate }
 *
 * Só vira ordem de produção o produto com componentes. As datas sobem na árvore: o produto começa quando o último
 * componente fabricado termina, e as operações dele seguem uma depois da outra. O que o usuário informa prevalece.
 */
const doisDigitos = (n) => String(n).padStart(2, "0");

/** Data e hora local no formato do campo datetime-local. */
export function paraCampo(data) {
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}T${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

export function minutos(tempo) {
    if (!tempo) return 0;
    const [h, m, s] = String(tempo).split(":").map((p) => parseInt(p, 10) || 0);
    return (h || 0) * 60 + (m || 0) + (s || 0) / 60;
}

export function somarMinutos(inicio, total) {
    const d = new Date(inicio);
    if (!inicio || Number.isNaN(d.getTime())) return "";
    return paraCampo(new Date(d.getTime() + total * 60000));
}

export const temFilhos = (no) => !!(no.children && no.children.length);
/** Tempo da operação como o desktop: previsto + setup da etapa, sem multiplicar pela quantidade. */
export const duracao = (op) => minutos(op.time) + minutos(op.setup);
export const arredondar = (v) => Math.round((Number(v) || 0) * 1e6) / 1e6;

export function tempoTotal(no) {
    const total = Math.round((no.operations || []).reduce((t, op) => t + duracao(op), 0) * 60);
    return `${doisDigitos(Math.floor(total / 3600))}:${doisDigitos(Math.floor((total % 3600) / 60))}:${doisDigitos(total % 60)}`;
}

/** Percorre a árvore toda (pais antes dos filhos). */
export function percorrer(nos, visitar) {
    for (const no of nos) {
        visitar(no);
        percorrer(no.children || [], visitar);
    }
}

export function acharNo(nos, code) {
    let achado = null;
    percorrer(nos, (no) => { if (no.code === code) achado = no; });
    return achado;
}

/** Completa os nós vindos de GET /prod_engenharia/arvore com posição, nível, seleção e quantidade para o item do pedido. */
export function prepararFilhos(pai, agora) {
    (pai.children || []).forEach((no, i) => {
        Object.assign(no, {
            code: `${pai.code}.${i + 1}`, level: pai.level + 1, itemId: pai.itemId, sequencia: pai.sequencia, temOp: pai.temOp,
            checked: !pai.temOp, expanded: false, opsExpanded: false, startDate: agora, qty: arredondar(no.qty_unitaria * pai.qty),
        });
        prepararFilhos(no, agora);
    });
}

export function mudarQuantidade(no, quantidade) {
    no.qty = quantidade;
    for (const filho of no.children || []) mudarQuantidade(filho, arredondar(filho.qty_unitaria * quantidade));
}

export function marcar(no, marcado) {
    percorrer([no], (n) => { n.checked = marcado; });
}

export function mudarInicio(no, data) {
    no.startDate = data;
    no.manualStartDate = !!data;
    const primeira = (no.operations || [])[0];
    if (primeira) Object.assign(primeira, { data_inicio: data, manualStartDate: !!data });
}

export function mudarFim(no, data) {
    no._endDate = data;
    no.manualEndDate = !!data;
    const ultima = (no.operations || []).slice(-1)[0];
    if (ultima) Object.assign(ultima, { data_fim: data, manualEndDate: !!data });
}

/** Data de uma operação informada pelo usuário; a primeira e a última também são o início e o fim do produto. */
export function mudarDataOperacao(no, op, campo, data) {
    const inicio = campo === "data_inicio";
    op[campo] = data;
    op[inicio ? "manualStartDate" : "manualEndDate"] = !!data;
    if (inicio && op === no.operations[0]) { no.startDate = data; no.manualStartDate = !!data; }
    if (!inicio && op === no.operations[no.operations.length - 1]) { no._endDate = data; no.manualEndDate = !!data; }
}

function calcularNo(no, agora) {
    // Insumo (sem estrutura): não é fabricado, não tem datas
    if (!temFilhos(no)) { no.startDate = ""; no._endDate = ""; return ""; }
    let ultimoFilho = "";
    for (const filho of no.children) {
        const fim = calcularNo(filho, agora);
        if (fim && (!ultimoFilho || new Date(fim) > new Date(ultimoFilho))) ultimoFilho = fim;
    }
    if (!no.manualStartDate) no.startDate = ultimoFilho || no.startDate || agora;

    let corrente = no.startDate;
    for (const op of no.operations || []) {
        if (op.manualStartDate && op.data_inicio) corrente = op.data_inicio; else op.data_inicio = corrente;
        if (!(op.manualEndDate && op.data_fim)) op.data_fim = duracao(op) > 0 ? somarMinutos(op.data_inicio, duracao(op)) : op.data_inicio;
        corrente = op.data_fim;
    }
    if (!(no.manualEndDate && no._endDate)) no._endDate = corrente || no.startDate || "";
    return no._endDate;
}

export function calcularDatas(raizes, agora = paraCampo(new Date())) {
    raizes.forEach((no) => calcularNo(no, agora));
}

/** Produtos marcados que viram ordem, com o que a API recebe (POST /prod_engenharia/gerar_op). */
export function produtosParaGerar(raizes) {
    const lista = [];
    percorrer(raizes, (no) => {
        if (!no.checked || !temFilhos(no)) return;
        lista.push({
            produtoId: no.prodId, itemId: no.itemId || null, sequencia: no.sequencia || null, quantidade: no.qty,
            data_inicio: no.startDate, data_fim: no._endDate, roteiro_id: no.roteiro ? no.roteiro.codigo : null,
            operacoes: (no.operations || []).map((op) => ({
                etapa: op.itemoperacaoId || null, seq: op.seq, time: op.time || "00:00:00", celula: op.cod_celula_ter || null,
                maquina: op.cod_maquina || null, recurso: op.resource || null, data_inicio: op.data_inicio || null, data_fim: op.data_fim || null,
            })),
            // Só os componentes diretos: o mesmo produto num nível abaixo tem outra quantidade
            componentesCustom: no.children.map((f) => ({ subprodutoId: f.prodId, quantidade: f.qty })),
        });
    });
    return lista;
}

/** Dígitos da duração em "hh:mm:ss" enquanto o usuário digita; completo = preenche com zeros à direita. */
export function mascaraTempo(valor, completo = false) {
    let d = String(valor).replace(/\D/g, "").slice(0, 6);
    if (completo) d = d.padEnd(6, "0");
    return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 6)].filter(Boolean).join(":");
}
