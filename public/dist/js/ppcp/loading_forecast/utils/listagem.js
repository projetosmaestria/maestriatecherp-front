import { formatarValor } from "../../../helpers/colunas_grid.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * PPCP > Previsão de carregamento: desenho dos pedidos (cabeçalho com cliente, dealer, região, VT, survey, projeto e a
 * contagem por situação) e da tabela de itens com as colunas escolhidas pelo usuário.
 */

export const SITUACOES = {
    carregado: { texto: "Carregado", classe: "badge-primary" },
    concluido: { texto: "Concluído", classe: "badge-success" },
    aguardando: { texto: "Aguardando informações", classe: "badge-warning" },
    pendente: { texto: "Pendente", classe: "badge-danger" },
};

export const escapar = (t) => $("<div>").text(t ?? "").html();
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

function seloSituacao(situacao, abreviado = false) {
    const s = SITUACOES[situacao];
    if (!s) return "";
    return `<span class="badge ${s.classe}">${escapar(abreviado ? s.texto.split(" ")[0] : s.texto)}</span>`;
}

/** Selo da data de uma etapa do projeto (VT, survey, projeto): feita em dd/mm/aaaa ou pendente. */
function chipEtapa(rotulo, data) {
    return data
        ? `<span class="pc-chip ok" title="${escapar(rotulo)} feita em ${dataBr(data)}"><i class="fas fa-check mr-1"></i>${escapar(rotulo)} ${dataBr(data)}</span>`
        : `<span class="pc-chip pend" title="${escapar(rotulo)} ainda não feita (cadastro do projeto)"><i class="far fa-clock mr-1"></i>${escapar(rotulo)} pendente</span>`;
}

function celula(coluna, item) {
    const valor = item[coluna.dado];
    switch (coluna.tipo) {
        case "situacao":
            return seloSituacao(item.situacao);
        case "tipo_item":
            return valor ? `<span class="badge badge-light border">${escapar(valor)}</span>` : '<span class="grid-subtitulo">—</span>';
        case "produto":
            return `<span class="grid-titulo">${escapar(item.descricao || "")}</span>${item.complemento ? `<span class="grid-subtitulo">${escapar(item.complemento)}</span>` : ""}`;
        case "etapas":
            return item.etapas ? `<span class="grid-numero">${item.etapas_finalizadas}/${item.etapas}</span>` : '<span class="grid-subtitulo">—</span>';
        case "data":
            if (coluna.dado === "data_programada" && item.atrasado === "S" && valor) return `<span title="Data programada vencida">${dataBr(valor)} <i class="fas fa-exclamation-circle"></i></span>`;
            return formatarValor(coluna, valor);
        default:
            return formatarValor(coluna, valor);
    }
}

/** Tabela de itens do pedido com as colunas escolhidas. */
function tabelaItens(pedido, colunas) {
    const cabecalho = colunas.map((c) => `<th class="${["numero", "quantidade"].includes(c.tipo) ? "text-right" : ""}">${escapar(c.rotulo)}</th>`).join("");
    const linhas = pedido.itens.map((item) => `<tr>${colunas.map((c) => {
        const classes = [["numero", "quantidade"].includes(c.tipo) ? "text-right text-nowrap" : "", c.tipo === "data" ? "text-nowrap" : "", c.dado === "data_programada" && item.atrasado === "S" ? "vencida" : ""].filter(Boolean).join(" ");
        return `<td class="${classes}" data-rotulo="${escapar(c.rotulo)}">${celula(c, item)}</td>`;
    }).join("")}</tr>`).join("");
    return `<table class="table grid-padrao mb-0"><thead><tr>${cabecalho}</tr></thead><tbody>${linhas}</tbody></table>`;
}

/** Cartão de um pedido: cabeçalho clicável (abre/fecha os itens), seleção e botão do checklist. */
export function desenharPedido(pedido, { colunas, aberto, marcado }) {
    const cliente = pedido.cliente_apelido && pedido.cliente_apelido !== pedido.cliente_nome ? pedido.cliente_apelido : pedido.cliente_nome;
    const local = [pedido.cidade, pedido.uf].filter(Boolean).join(" / ");
    const contagem = Object.entries(pedido.contagem || {}).filter(([, n]) => n > 0)
        .map(([s, n]) => `<span class="badge ${SITUACOES[s].classe}" title="${escapar(SITUACOES[s].texto)}">${n} ${escapar(SITUACOES[s].texto.split(" ")[0].toLowerCase())}</span>`).join(" ");
    const aviso = avisoPermissao("checklist");
    const idCaixa = `marcar_pedido_${pedido.pedido}`;
    return `
    <article class="pc-pedido${aberto ? " aberto" : ""}${pedido.atrasados ? " atrasado" : ""}" data-pedido="${pedido.pedido}">
        <div class="pc-cab" role="button" tabindex="0" aria-expanded="${aberto ? "true" : "false"}">
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input pc-marcar" id="${idCaixa}" value="${pedido.pedido}"${marcado ? " checked" : ""}>
                <label class="custom-control-label" for="${idCaixa}"><span class="sr-only">Marcar o pedido ${escapar(pedido.pedido_numero)}</span></label>
            </div>
            <div class="pc-cab-principal">
                <span class="grid-titulo">${escapar(cliente || "Sem cliente")}</span>
                <span class="grid-subtitulo">
                    Pedido <strong>${escapar(pedido.pedido_numero)}</strong>${pedido.data_pedido ? ` · de ${dataBr(pedido.data_pedido)}` : ""}
                    ${local ? ` · <i class="fas fa-map-marker-alt"></i> ${escapar(local)}` : ""}${pedido.regiao ? ` · ${escapar(pedido.regiao)}` : ""}
                    ${pedido.situacao_pedido_texto ? ` · ${escapar(pedido.situacao_pedido_texto)}` : ""}
                </span>
                <div class="pc-chips">
                    ${pedido.dealer ? `<span class="pc-chip" title="Dealer / marca (rede do cliente)"><i class="fas fa-tag mr-1"></i>${escapar(pedido.dealer)}</span>` : ""}
                    ${pedido.projeto ? `<span class="pc-chip" title="Projeto do pedido"><i class="fas fa-drafting-compass mr-1"></i>${escapar(pedido.projeto)}</span>` : '<span class="pc-chip pend" title="O pedido não tem projeto: VT, survey e projeto ficam pendentes">Sem projeto</span>'}
                    ${chipEtapa("VT", pedido.data_vt)} ${chipEtapa("Survey", pedido.data_survey)} ${chipEtapa("Projeto", pedido.data_projeto)}
                </div>
            </div>
            <div class="pc-cab-acoes">
                <span class="d-none d-md-inline">${contagem}</span>
                <span class="badge badge-light border">${pedido.qtd_itens} ${pedido.qtd_itens === 1 ? "item" : "itens"}</span>
                <button type="button" class="btn btn-sm btn-outline-primary pc-checklist" data-pedido="${pedido.pedido}"${aviso ? ` data-sem-permissao="${escapar(aviso)}"` : ""} title="Checklist de carregamento deste pedido (PDF)">
                    <i class="fas fa-clipboard-check"></i><span class="d-none d-lg-inline ml-1">Checklist</span>
                </button>
                <i class="fas fa-chevron-down text-muted pc-seta" aria-hidden="true"></i>
            </div>
        </div>
        <div class="pc-itens">
            <div class="d-md-none mb-2">${contagem}</div>
            ${tabelaItens(pedido, colunas)}
        </div>
    </article>`;
}

/** Cartões de indicadores (clique filtra pela situação). */
export function desenharIndicadores(ind, situacaoAtual) {
    const n = (v) => Number(v || 0).toLocaleString("pt-BR");
    const cartao = (chave, rotulo, valor, detalhe = "", icone = "") => {
        const filtro = SITUACOES[chave] ? chave : "";
        const tag = filtro ? "button" : "div";
        return `<${tag} ${filtro ? `type="button" data-situacao="${filtro}" title="Mostrar só os itens com a situação ${escapar(rotulo)}"` : ""} class="indicador${filtro && filtro === situacaoAtual ? " ativo" : ""}">
            <span class="indicador-rotulo">${icone}${escapar(rotulo)}</span>
            <span class="indicador-valor ${filtro}">${n(valor)}</span>
            ${detalhe ? `<span class="indicador-detalhe">${detalhe}</span>` : ""}
        </${tag}>`;
    };
    return [
        cartao("pedidos", "Pedidos", ind.pedidos, "", '<i class="fas fa-file-invoice"></i>'),
        cartao("itens", "Itens", ind.itens, ind.atrasados ? `<span class="text-danger">${n(ind.atrasados)} com a data vencida</span>` : "no prazo", '<i class="fas fa-boxes"></i>'),
        cartao("concluido", "Concluídos", ind.concluido, "falta carregar"),
        cartao("carregado", "Carregados", ind.carregado),
        cartao("aguardando", "Aguardando informações", ind.aguardando, "VT, survey ou projeto"),
        cartao("pendente", "Pendentes", ind.pendente, "em produção"),
    ].join("");
}
