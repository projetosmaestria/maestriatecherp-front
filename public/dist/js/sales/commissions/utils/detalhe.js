import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr, base, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu, lembrar, linkTela, linhaTituloPagar } from "./acoes.js";
import { selos, textoFaturamento, nomeCliente } from "./listagem.js";

/*
 * Prévia da comissão na listagem (painel lateral, helpers/painel_detalhe.js), com GET /comissao_gerenciador/:id/resumo:
 * a comissão (base, %, valor, liberação, pagamento), o faturamento (bloqueado sem 072.04), o título a receber (comissão
 * por parcela), os itens que formaram a comissão (do faturamento ou do pedido; total só com 072.07; botão "Editar itens",
 * utils/itens.js) e os títulos a pagar do pagamento.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/comissao_gerenciador/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor !== "" && valor !== null && valor !== undefined ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const MSG_RESTRITOS = "Você não tem permissão para ver os dados restritos das comissões.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 072 - Gerenciador de comissão &gt; Marcar Visualizar dados restritos (072.04)</small>";
const restrito = (v, formatar) => (v === null || v === undefined ? bloqueado("restrito", MSG_RESTRITOS) : formatar(v));
const pct = (v) => `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const valorCor = (v) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}">${moeda(v)}</span>`;

function secaoComissao(c) {
    const liberacao = c.liberado === "S"
        ? `<span class="badge badge-success">Liberada</span>${c.tipo_lib_texto ? ` ${escapar(c.tipo_lib_texto)}` : ""}${c.data_lib ? ` em ${dataBr(c.data_lib)}` : ""}`
        : '<span class="badge badge-secondary">Bloqueada</span>';
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Base (${c.base_exibida === "efetiva" ? "efetiva" : "venda/parcela"})</small><strong>${valorCor(c.base)}</strong></div>
            <div class="pd-indicador"><small>Comissão</small><strong>${restrito(c.comissao, valorCor)}</strong><small>${c.percentual === null ? "" : pct(c.percentual)}</small></div>
            <div class="pd-indicador"><small>Paga</small><strong>${restrito(c.comissao_paga, valorCor)}</strong><small>${c.data_pgto ? `gerado em ${dataBr(c.data_pgto)}` : "sem pagamento"}</small></div>
        </div>
        ${linha("Vendedor/indicação", `${escapar(c.vendedor_nome || `Colaborador ${c.vendedor}`)}${c.vendedor_tipo === "I" ? ' <span class="badge badge-light border">Indicação</span>' : ""}`)}
        ${linha("Liberação", liberacao)}
        ${linha("Cadastro", dataBr(c.data_cadastro))}
        ${linha("Vencimento", dataBr(c.vencimento))}
        ${linha("Empresa", c.filial_nome ? escapar(c.filial_nome) : Number(c.filial) ? escapar(c.filial) : "")}
        ${linha("Formato", Number(c.titulo_receber) > 0 ? `Por parcela${c.parcela_texto ? ` (${escapar(c.parcela_texto)})` : ""}` : "Pelo faturamento")}`;
}

function secaoFaturamento(d) {
    const f = d.faturamento;
    if (!f) return "";
    if (f.bloqueado) return bloqueado("Faturamento: dados restritos", f.bloqueado);
    if (f.excluido) return `<p class="text-muted mb-0">O faturamento ${escapar(f.codigo)} foi excluído: esta comissão não pode ser paga.</p>`;
    return `
        ${linha("Faturamento", `<span class="grid-numero">${escapar([f.serie, f.numero].filter(Boolean).join(" "))}</span>${f.cancelada === "S" ? ' <span class="badge badge-warning">Cancelado</span>' : ""}`)}
        ${linha("Cliente", escapar(nomeCliente(d.comissao)))}
        ${linha("Emissão", dataBr(f.emissao))}
        ${linha("Transação", escapar(f.transacao || ""))}
        ${linha("Total", valorCor(f.total))}
        ${linha("Pedido", Number(f.pedido) ? escapar(f.pedido) : "")}`;
}

function secaoTituloReceber(t) {
    if (!t) return "";
    if (t.excluido) return `<section class="pd-secao"><h3>Título a receber</h3><p class="text-muted mb-0">O título ${escapar(t.codigo)} foi excluído.</p></section>`;
    const situacao = t.data_pagamento ? `<span class="badge badge-success">Recebido em ${dataBr(t.data_pagamento)}</span>` : '<span class="badge badge-warning">Em aberto</span>';
    return `
        <section class="pd-secao"><h3>Título a receber</h3>
            ${linha("Título", linkTela(`${base()}/financial/receipts/view/${encodeURIComponent(t.codigo)}`, "receber", `${escapar(t.codigo)}${t.documento ? ` · ${escapar(t.documento)}` : ""}`, 'target="_blank" rel="noopener"'))}
            ${linha("Parcela", t.parcela ? escapar(t.parcela) : "")}
            ${linha("Valor", valorCor(t.valor))}
            ${linha("Vencimento", dataBr(t.vencimento))}
            ${linha("Situação", situacao)}
        </section>`;
}

function secaoItens(itens, c) {
    if (!itens) return "";
    if (itens.bloqueado) return `<section class="pd-secao"><h3>Itens da comissão</h3>${bloqueado("Itens: dados restritos", itens.bloqueado)}</section>`;
    const lista = itens.lista || [];
    const vazio = "Nenhum item de comissão registrado para este faturamento.";
    // Um item por linha (sem tabela: o painel é estreito): descrição e detalhes à esquerda, que quebram em várias linhas;
    // a comissão sempre inteira à direita, com o % embaixo (.pd-linha-item em telas.css); a base fica nos detalhes
    const linhas = lista.map((i) => `<div class="pd-linha pd-linha-item">
        <span>${escapar(i.descricao || i.item || "")}<div class="grid-subtitulo">${escapar(i.tipo || "")}${i.item ? ` · ${escapar(i.item)}` : ""}${i.pedido ? ` · pedido ${escapar(i.pedido)}` : ""}${i.quantidade !== null ? ` · qtd. ${qtd(i.quantidade)}` : ""} · base ${moeda(i.base)}${itens.total_visivel && i.total !== null ? ` · total ${moeda(i.total)}` : ""}</div></span>
        <span class="text-right">${valorCor(i.comissao)}<div class="grid-subtitulo grid-numero">${pct(i.percentual)}</div></span>
    </div>`);
    // Comissões por item: editar (sem pagamento) ou só ver; sem a permissão, o clique mostra o aviso
    const pago = c && c.selos && c.selos.paga;
    const aviso = avisoPermissao("itens");
    const botao = c ? `<button type="button" class="btn btn-sm btn-outline-secondary ml-auto" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-comissao="itens" data-codigo="${escapar(c.codigo)}"`}><i class="fas ${pago ? "fa-list-ol" : "fa-pen"} mr-1"></i>${pago ? "Ver itens" : "Editar itens"}</button>` : "";
    const origem = itens.origem === "pedido" ? ' <span class="badge badge-info ml-1">sobre o pedido</span>' : "";
    // Título e botão na mesma linha (sem float: o primeiro item não fica espremido ao lado do botão)
    return `<section class="pd-secao"><h3 class="d-flex align-items-center flex-wrap">Itens da comissão <small class="text-muted ml-1">· ${lista.length}</small>${origem}${botao}</h3>${linhas.length ? `<div class="pd-itens-comissao">${linhas.join("")}</div>` : `<p class="text-muted mb-0">${vazio}</p>`}</section>`;
}

function secaoTitulosPagar(d) {
    const lista = d.titulos_pagar || [];
    if (!lista.length) return d.comissao.selos && d.comissao.selos.paga
        ? '<section class="pd-secao"><h3>Títulos a pagar</h3><p class="text-muted mb-0">Pagamento gerado fora do gerenciador ou título já excluído.</p></section>'
        : "";
    return `<section class="pd-secao"><h3>Títulos a pagar do pagamento</h3>${tabela([["Título"], ["Fornecedor"], ["Vencimento"], ["Valor", 1]], lista.map(linhaTituloPagar), "")}</section>`;
}

/** Botões de ação do rodapé conforme a situação da comissão (sem a permissão, o clique mostra o aviso). */
function botaoAcao(acao, icone, texto, codigo, classe = "btn-light border") {
    const aviso = avisoPermissao(acao);
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-comissao="${acao}" data-codigo="${escapar(codigo)}"`;
    return `<button type="button" class="btn ${classe}" ${atributos}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
}

export function desenharResumo(d) {
    const c = d.comissao;
    lembrar(c);
    const s = selos(c);
    const titulo = `${textoFaturamento(c)} · ${escapar(c.vendedor_nome || "")}`;
    const subtitulo = `Comissão ${escapar(c.codigo)} · ${escapar(nomeCliente(c))}${s ? ` · ${s}` : ""}`;
    const temHistorico = String($(".tela").data("historico")) === "1";

    const corpo = `
        <section class="pd-secao"><h3>Comissão</h3>${secaoComissao(c)}</section>
        <section class="pd-secao"><h3>Faturamento</h3>${secaoFaturamento(d)}</section>
        ${secaoTituloReceber(d.titulo_receber)}
        ${secaoItens(d.itens, c)}
        ${secaoTitulosPagar(d)}
        ${temHistorico ? `<section class="pd-secao"><button type="button" class="btn btn-sm btn-outline-secondary" data-acao-comissao="historico" data-codigo="${escapar(c.codigo)}"><i class="fas fa-history mr-1"></i>Histórico de alterações</button></section>` : ""}`;

    const pago = c.selos && c.selos.paga;
    const acoes = pago
        ? botaoAcao("estornar", "fa-undo", "Estornar pagamento", c.codigo)
        : [
            c.liberado === "S" ? botaoAcao("bloquear", "fa-lock", "Bloquear", c.codigo) : botaoAcao("liberar", "fa-unlock", "Liberar", c.codigo),
            c.selecionavel ? botaoAcao("pagar", "fa-money-check-alt", "Gerar pagamento", c.codigo) : "",
        ].join("");
    const faturamentoExcluido = c.selos && c.selos.faturamento_excluido;
    const abrir = faturamentoExcluido ? "" : `<button type="button" class="btn btn-primary" data-acao-comissao="faturamento" data-codigo="${escapar(c.codigo)}"${avisoPermissao("faturamento") ? ` data-sem-permissao="${escapar(avisoPermissao("faturamento"))}"` : ""}><i class="fas fa-external-link-alt mr-1"></i>Abrir faturamento</button>`;
    const rodape = `
        ${abrir}
        ${acoes}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(c)}</div>
        </div>`;
    return { titulo, subtitulo, corpo, rodape };
}
