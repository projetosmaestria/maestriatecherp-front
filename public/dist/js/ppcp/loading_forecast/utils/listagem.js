import { formatarValor } from "../../../helpers/colunas_grid.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * PPCP > Previsão de carregamento: desenho dos pedidos (cabeçalho com cliente, dealer, região, VT, survey, projeto e a
 * contagem por situação) e da tabela de itens com as colunas escolhidas pelo usuário. Survey e data programada são
 * editáveis (utils/datas.js): sem a permissão, o botão leva data-sem-permissao (aviso do template).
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

/**
 * Ícone do selo da rede: a miniatura da logo cadastrada em Clientes > Rede e Grupos (pela rota do Maestria ERP, que repassa
 * a imagem da API com o token), na altura do selo; sem logo (ou se a imagem não carregar), a etiqueta de sempre.
 */
function iconeRede(pedido) {
    const etiqueta = '<i class="fas fa-tag mr-1"></i>';
    if (pedido.rede_tem_logo !== "S" || !pedido.dealer_id) return etiqueta;
    const url = `${window.base_url || ""}/general/group_mesh/logo/${encodeURIComponent(pedido.dealer_id)}?v=${encodeURIComponent(pedido.rede_logo_versao || "")}`;
    return `<img class="logo-rede-selo" src="${url}" alt="" loading="lazy" onerror="this.outerHTML='${etiqueta.replace(/"/g, "&quot;")}'">`;
}

/** Atributo do aviso de permissão (o clique mostra o "Acesso Negado" do template). */
const semPermissao = (acao) => {
    const aviso = avisoPermissao(acao);
    return aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
};

/** Ícone discreto de "data já alterada": abre o histórico simplificado (não depende da permissão de alterar). */
const iconeHistorico = (campo, titulo, extra = "") =>
    `<button type="button" class="btn btn-link btn-sm p-0 ml-1 text-muted pc-historico" data-campo="${campo}"${extra} title="${escapar(titulo)}" aria-label="${escapar(titulo)}"><i class="fas fa-history"></i></button>`;

/** Survey no cabeçalho: selo clicável (editar) e o ícone do histórico quando já foi alterado. */
function chipSurvey(pedido) {
    const data = pedido.data_survey;
    const titulo = pedido.projeto_id
        ? `Survey ${data ? `feito em ${dataBr(data)}` : "pendente"}: clique para alterar (grava no projeto do pedido)`
        : "O pedido não tem projeto: vincule um projeto ao pedido para informar o survey";
    const conteudo = data ? `<i class="fas fa-check mr-1"></i>Survey ${dataBr(data)}` : '<i class="far fa-clock mr-1"></i>Survey pendente';
    return `<button type="button" class="pc-chip pc-editavel ${data ? "ok" : "pend"} pc-editar-survey"${pedido.projeto_id ? semPermissao("survey") : ""} title="${escapar(titulo)}">${conteudo}<i class="fas fa-pen ml-1 pc-lapis" aria-hidden="true"></i></button>`
        + (pedido.survey_alterado ? iconeHistorico("survey", "Survey já alterado: ver o histórico") : "");
}

/** Coluna "Projeto" (como na planilha): data em verde, "FALTA PROJETO" em vermelho, "Entregue" em cinza. */
function seloProjeto(valor) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor || ""))) return `<span class="badge badge-success" title="Projeto concluído em ${dataBr(valor)}">${dataBr(valor)}</span>`;
    if (valor === "Entregue") return '<span class="badge badge-secondary" title="Item carregado ou concluído sem a data do projeto">Entregue</span>';
    if (valor) return `<span class="badge badge-danger" title="Pedido sem projeto ou projeto sem a data de conclusão">${escapar(valor)}</span>`;
    return '<span class="grid-subtitulo">—</span>';
}

/** Data programada: valor clicável (editar) e o ícone do histórico; item sem OP não tem o que editar. */
function dataProgramada(item) {
    const valor = item.data_programada;
    if (!Number(item.ops)) return '<span class="grid-subtitulo" title="Item sem ordem de produção">—</span>';
    const vencida = item.atrasado === "S" && valor;
    const texto = valor ? `${dataBr(valor)}${vencida ? ' <i class="fas fa-exclamation-circle"></i>' : ""}` : "Programar";
    const titulo = `${vencida ? "Data programada vencida. " : ""}Clique para alterar a data programada (previsão das OPs do item)`;
    // Botão e ícone juntos (no celular a célula vira "rótulo ... valor")
    return `<span class="text-nowrap"><button type="button" class="btn btn-link btn-sm p-0 pc-editavel pc-editar-programada${vencida ? " text-danger font-weight-bold" : ""}"${semPermissao("programada")} data-produto="${escapar(item.produto)}" title="${escapar(titulo)}">${texto}<i class="fas fa-pen ml-1 pc-lapis" aria-hidden="true"></i></button>`
        + (item.programada_alterada ? iconeHistorico("programada", "Data programada já alterada: ver o histórico", ` data-produto="${escapar(item.produto)}"`) : "") + "</span>";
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
        case "projeto_planilha":
            return seloProjeto(valor);
        case "data":
            if (coluna.dado === "data_programada") return dataProgramada(item);
            return formatarValor(coluna, valor);
        default:
            return formatarValor(coluna, valor);
    }
}

/** Tabela de itens do pedido com as colunas escolhidas. */
function tabelaItens(pedido, colunas) {
    const cabecalho = colunas.map((c) => `<th class="${["numero", "quantidade"].includes(c.tipo) ? "text-right" : ""}">${escapar(c.rotulo)}</th>`).join("");
    const linhas = pedido.itens.map((item, indice) => `<tr data-item="${indice}">${colunas.map((c) => {
        const classes = [["numero", "quantidade"].includes(c.tipo) ? "text-right text-nowrap" : "", ["data", "projeto_planilha"].includes(c.tipo) ? "text-nowrap" : "", c.dado === "data_programada" && item.atrasado === "S" ? "vencida" : ""].filter(Boolean).join(" ");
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
                    ${pedido.dealer ? `<span class="pc-chip" title="Dealer / marca (rede do cliente)">${iconeRede(pedido)}${escapar(pedido.dealer)}</span>` : ""}
                    ${pedido.projeto ? `<span class="pc-chip" title="Projeto do pedido"><i class="fas fa-drafting-compass mr-1"></i>${escapar(pedido.projeto)}</span>` : '<span class="pc-chip pend" title="O pedido não tem projeto: VT, survey e projeto ficam pendentes">Sem projeto</span>'}
                    ${chipEtapa("VT", pedido.data_vt)} <span class="text-nowrap">${chipSurvey(pedido)}</span> ${chipEtapa("Projeto", pedido.data_projeto)}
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
