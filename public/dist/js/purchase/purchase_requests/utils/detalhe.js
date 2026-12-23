import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, urlDe, situacaoDe, urlCompra } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da solicitação de compra na listagem (painel lateral, helpers/painel_detalhe.js), com
 * GET /solicitacoes_compra/:id/resumo: dados, observação, motivo da rejeição, cotação e orçamento ligados, estoque atual
 * e real por setor (fórmula de Parâmetros), outras solicitações aguardando do produto, última compra e último custo
 * (custos só com 009.11; sem ela o bloco aparece com cadeado).
 *
 * Serviço (chave "S-12", GET /solicitacoes_compra/servico/:id/resumo): escopo, local, prazo, anexos, últimas contratações,
 * fornecedores que já prestaram o serviço (último custo só com 009.11), outras aguardando e a cotação ligada.
 *
 * Produto sem cadastro (chave "N-12", GET /solicitacoes_compra/sem_cadastro/:id/resumo): descrição, unidade, grupo,
 * especificação, link de referência, anexos, a cotação ligada e outros pedidos parecidos aguardando.
 *
 * Os dois: seções "Compra" (orçamento/pedido ligado, fornecedor, situação, previsão de entrega, pedida e recebida) e
 * "Faturamento" (notas de entrada do pedido), da situação calculada pela API (htmlCompra/htmlFaturamento, usadas também
 * na tela da solicitação). Links: orçamento 027.01, pedido 028.01 e nota 033.01 (sem a permissão, o clique mostra o aviso).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

export async function carregarResumo(chave) {
    const prefixo = ({ S: "servico/", N: "sem_cadastro/" })[String(chave).charAt(0).toUpperCase()] || "";
    const codigo = String(chave).replace(/^[PSN]-/i, "");
    const r = await api_requisicao("GET", `/solicitacoes_compra/${/^[SN]-/i.test(String(chave)) ? prefixo : ""}${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function bloqueado(mensagem) {
    return `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem)}"><i class="fas fa-lock mr-1"></i>Sem permissão para ver</a>`;
}

function estoque(o, casas) {
    const e = o.estoque;
    if (!e) return '<p class="text-muted mb-0">Não foi possível calcular o estoque agora.</p>';
    if (!e.setores.length) return `<p class="text-muted mb-0">Sem estoque nos setores das empresas liberadas para você.</p>`;
    const abaixo = o.produto_info && o.produto_info.estoque_min > 0 && e.total_atual < o.produto_info.estoque_min;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Estoque atual</small><strong class="${e.total_atual <= 0 ? "text-danger" : ""}">${qtd(e.total_atual, casas)}</strong><small>${escapar(o.unidade)}</small></div>
            <div class="pd-indicador"><small>Estoque real</small><strong class="${e.total_real <= 0 ? "text-danger" : ""}">${qtd(e.total_real, casas)}</strong><small>pela fórmula de Parâmetros</small></div>
            ${o.produto_info && o.produto_info.estoque_min > 0 ? `<div class="pd-indicador"><small>Mínimo</small><strong class="${abaixo ? "text-danger" : ""}">${qtd(o.produto_info.estoque_min, casas)}</strong><small>${abaixo ? "abaixo do mínimo" : "acima do mínimo"}</small></div>` : ""}
        </div>
        ${e.setores.map((s) => linha(`${escapar(s.nome)}<div class="grid-subtitulo">${escapar(s.empresa || `Empresa ${s.filial}`)}</div>`,
            `<span class="grid-numero text-nowrap">${qtd(s.atual, casas)}</span><div class="grid-subtitulo text-nowrap">real ${qtd(s.real, casas)}</div>`)).join("")}
        ${e.componentes && e.componentes.length ? `<div class="grid-subtitulo mt-1" title="Fórmula do estoque real em Parâmetros do sistema">Real = ${escapar(e.componentes.join(", "))}</div>` : ""}`;
}

function cotacao(o) {
    const k = o.cotacao_info;
    if (!k) return "";
    const orc = (k.orcamentos || []).map((x) => `<a href="${base()}/purchase/purchase_quotes/view/${x.orcamento}">orçamento ${x.orcamento}</a>${x.fornecedor ? ` · ${escapar(x.fornecedor)}` : ""}`).join("<br>");
    return `<section class="pd-secao"><h3>Cotação</h3>
        ${linha("Cotação", `<a href="${base()}/purchase/quotations/view/${k.codigo}">${k.codigo}</a> · ${escapar(k.situacao_nome)}`)}
        ${linha("Quantidade cotada", k.quantidade !== null ? `${qtd(k.quantidade, o.decimais_quantidade)} ${escapar(o.unidade)}` : "")}
        ${linha("Orçamento gerado", orc)}
    </section>`;
}

/** Seção "Compra": orçamento ou pedido (link), fornecedor, situação, datas, previsão de entrega e recebido X de Y. */
export function htmlCompra(o, { casas = 3, titulo = true } = {}) {
    const c = o.compra;
    if (!c) return "";
    const rotulo = c.tipo === "P" ? "Pedido" : "Orçamento";
    const link = c.existe ? `<a ${linkPermitido(urlCompra(c), c.tipo === "P" ? "abrir-pedido" : "abrir-orcamento")}>${rotulo} ${escapar(c.numero)}</a>` : `${rotulo} ${escapar(c.numero)}`;
    const previsao = c.previsao_entrega ? `${dataBr(c.previsao_entrega)}${c.previsao_hora ? ` às ${escapar(c.previsao_hora)}` : ""}${c.previsao_vencida ? ' <span class="badge badge-danger">vencida</span>' : ""}` : "";
    const aviso = situacaoDe(o) === "W" && o.aviso_compra
        ? `<div class="alert alert-warning py-1 px-2 small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>A solicitação voltou a aguardar: ${escapar(o.aviso_compra)}. Use <b>Voltar para aguardando</b> para soltá-la e levar a outra cotação ou orçamento.</div>`
        : "";
    return `<section class="pd-secao">${titulo ? "<h3>Compra</h3>" : ""}${aviso}
        ${linha(rotulo, `${link} · ${escapar(String(c.situacao_nome || "").toLowerCase())}${c.origem === "vinculo" ? '<div class="grid-subtitulo">vinculada direto, sem cotação</div>' : ""}`)}
        ${linha("Fornecedor", escapar(c.fornecedor_nome || ""))}
        ${c.comprador_nome ? linha("Comprador", escapar(c.comprador_nome)) : ""}
        ${linha(c.tipo === "P" ? "Data do pedido" : "Cadastrado em", dataBr(c.tipo === "P" ? c.data_pedido || c.data : c.data))}
        ${linha("Previsão de entrega", previsao)}
        ${c.quantidade_pedida !== null && c.quantidade_pedida !== undefined ? linha("Pedido / recebido", `<span class="grid-numero text-nowrap">${qtd(c.quantidade_pedida, casas)} / ${qtd(c.quantidade_recebida, casas)}</span>${c.unidade ? ` <span class="grid-subtitulo">${escapar(c.unidade)}</span>` : ""}`) : ""}
    </section>`;
}

/** Seção "Faturamento": uma linha por nota de entrada do pedido (série-número com link, entrada, emissão, fornecedor, quantidade). */
export function htmlFaturamento(o, { casas = 3, titulo = true } = {}) {
    const notas = o.faturamento || [];
    if (!notas.length) return "";
    const atend = o.atendimento && o.atendimento.por_nota ? `<p class="small mb-2"><i class="fas fa-check-circle text-success mr-1"></i>Atendida em <b>${dataBr(o.atendimento.data)}</b> pela nota ${escapar(o.atendimento.nota || "")}.</p>` : "";
    return `<section class="pd-secao">${titulo ? "<h3>Faturamento</h3>" : ""}${atend}
        ${notas.map((n) => linha(
            `<a ${linkPermitido(`${base()}/financial/billings/view/${encodeURIComponent(n.codigo)}`, "ver-nota")}>Nota ${escapar(n.nota)}</a>${n.cancelada ? ' <span class="badge badge-danger">cancelada</span>' : ""}
                <div class="grid-subtitulo">${n.entrada ? `entrada ${dataBr(n.entrada)}` : ""}${n.entrada && n.emissao ? " · " : ""}${n.emissao ? `emissão ${dataBr(n.emissao)}` : ""}${n.fornecedor ? ` · ${escapar(n.fornecedor)}` : ""}</div>`,
            n.quantidade !== null && n.quantidade !== undefined ? `<span class="grid-numero text-nowrap">${qtd(n.quantidade, casas)}</span>` : "")).join("")}
    </section>`;
}

function outras(o) {
    if (!o.outras_aguardando.length) return "";
    return `<section class="pd-secao"><h3>Outras aguardando deste produto</h3>${o.outras_aguardando.map((x) => linha(
        `<a href="${base()}/purchase/purchase_requests/view/${x.codigo}">Solicitação ${x.codigo}</a><div class="grid-subtitulo">${dataBr(x.data)}${x.solicitante_nome ? ` · ${escapar(x.solicitante_nome)}` : ""}${x.cotacao ? ` · cotação ${x.cotacao}` : ""}</div>`,
        `<span class="grid-numero text-nowrap">${qtd(x.quantidade, o.decimais_quantidade)}</span>`)).join("")}</section>`;
}

function compras(o) {
    const c = o.ultima_compra;
    const custo = o.custos && o.custos.bloqueado ? bloqueado(o.custos.mensagem) : `<span class="grid-numero">${moeda(o.custos.ultimo_custo)}</span>`;
    const unit = c && c.unitario !== null ? ` · ${moeda(c.unitario)}/${escapar(c.unidade || "un")}` : "";
    return `<section class="pd-secao"><h3>Compras do produto</h3>
        ${linha("Última compra", c ? `${dataBr(c.data)} · NF ${escapar(c.numero)}<div class="grid-subtitulo">${escapar(c.fornecedor || "")} · ${qtd(c.quantidade)} ${escapar(c.unidade || "")}${c.fator && c.fator !== 1 && c.unidade_base ? ` (= ${qtd(c.quantidade_base)} ${escapar(c.unidade_base)})` : ""}${unit}</div>` : '<span class="grid-subtitulo">sem compra registrada</span>')}
        ${linha("Último custo", custo)}
    </section>`;
}

/* ---------- Serviço ---------- */

const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Lista de anexos com o botão de abrir (fetch com os headers da API; usado pela prévia e pelo formulário). */
export function htmlAnexos(o, anexos) {
    if (!anexos || !anexos.length) return "";
    return anexos.map((a) => linha(
        `<a href="#" class="${o.tipo === "N" ? "abrir-anexo-sc" : "abrir-anexo-servico"}" data-solicitacao="${escapar(o.codigo)}" data-anexo="${escapar(a.id)}" data-nome="${escapar(a.nome)}"><i class="fas fa-paperclip mr-1"></i>${escapar(a.nome)}</a>`,
        `<span class="grid-subtitulo text-nowrap">${tamanho(a.tamanho)}${a.enviar_fornecedor === "S" ? ' · <span title="Aparece no link da cotação">vai ao fornecedor</span>' : ""}</span>`)).join("");
}

/** Baixa o anexo pela API (com o token) e abre numa aba nova. `tipo`: "servico" ou "sem_cadastro". */
export async function abrirAnexo(solicitacao, anexo, nome, tipo = "servico") {
    try {
        const r = await fetch(`${api_url}/solicitacoes_compra/${tipo === "sem_cadastro" ? "sem_cadastro" : "servico"}/${encodeURIComponent(solicitacao)}/anexo/${encodeURIComponent(anexo)}`, { headers });
        if (!r.ok) throw new Error(String(r.status));
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement("a");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        if (!/\.(pdf|png|jpe?g|gif|webp|txt)$/i.test(nome || "")) a.download = nome || "anexo";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível abrir o anexo", text: "Tente de novo em instantes." });
    }
}
$(document).on("click", ".abrir-anexo-servico, .abrir-anexo-sc", function (e) {
    e.preventDefault();
    abrirAnexo($(this).data("solicitacao"), $(this).data("anexo"), String($(this).data("nome") || ""), $(this).hasClass("abrir-anexo-sc") ? "sem_cadastro" : "servico");
});

function cotacaoServico(o) {
    const k = o.cotacao_info;
    const perdida = (k && k.servico_saiu) || o.cotacao_perdida;
    if (!k) return "";
    const orc = (k.orcamentos || []).map((x) => `<a href="${base()}/purchase/purchase_quotes/view/${x.orcamento}">orçamento ${x.orcamento}</a>${x.fornecedor ? ` · ${escapar(x.fornecedor)}` : ""}`).join("<br>");
    return `<section class="pd-secao"><h3>Cotação</h3>
        ${perdida ? '<div class="alert alert-warning py-1 px-2 small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>O serviço saiu desta cotação (alterada pelo SAX desktop ou cancelada): a solicitação está livre para outra cotação.</div>' : ""}
        ${linha("Cotação", `<a href="${base()}/purchase/quotations/view/${k.codigo}">${k.codigo}</a> · ${escapar(k.situacao_nome)}`)}
        ${linha("Quantidade cotada", k.quantidade !== null ? `${qtd(k.quantidade, 2)} <span class="grid-subtitulo">(somada às outras solicitações do serviço)</span>` : "")}
        ${linha("Orçamento gerado", orc || (o.orcamento ? `<a href="${base()}/purchase/purchase_quotes/view/${o.orcamento}">orçamento ${o.orcamento}</a>` : ""))}
    </section>`;
}

function desenharServico(o) {
    const [nomeSituacao, cor] = SITUACOES[situacaoDe(o)] || [o.situacao_nome, "secondary"];
    const titulo = escapar(o.descricao || "Serviço");
    const subtitulo = `Solicitação ${escapar(o.numero)} · ${qtd(o.quantidade, 2)} ${escapar(o.unidade || "")}<br>
        <span class="badge badge-info">Serviço</span> <span class="badge badge-${cor}">${escapar(nomeSituacao)}</span>${o.nao_cadastrado ? ' <span class="badge badge-warning">Serviço não cadastrado</span>' : ""}${o.data_vencida ? ' <span class="badge badge-danger">data desejada vencida</span>' : ""}`;
    const bloqueado = o.custos && o.custos.bloqueado;
    const contratacoes = (o.ultimas_contratacoes || []).map((x) => linha(
        `<a href="${base()}/purchase/purchase_quotes/view/${x.orcamento}">Orçamento ${x.orcamento}</a><div class="grid-subtitulo">${dataBr(x.data)} · ${escapar(x.fornecedor || "")}</div>`,
        `<span class="grid-numero text-nowrap">${qtd(x.quantidade, 2)}</span>${x.unitario !== null && x.unitario !== undefined ? `<div class="grid-subtitulo text-nowrap">${moeda(x.unitario)}/un</div>` : ""}`)).join("");
    const fornecedores = (o.fornecedores_servico || []).map((x) => linha(
        `${escapar(x.fornecedor)}<div class="grid-subtitulo">${[x.cidade && x.uf ? `${escapar(x.cidade)}/${escapar(x.uf)}` : "", x.ultima_compra ? `última em ${dataBr(x.ultima_compra)}` : ""].filter(Boolean).join(" · ")}</div>`,
        bloqueado ? bloqueado_(o.custos.mensagem) : (x.ultimo_custo ? `<span class="grid-numero">${moeda(x.ultimo_custo)}</span>` : '<span class="grid-subtitulo">—</span>'))).join("");
    const outrasS = (o.outras_aguardando || []).map((x) => linha(
        `<a href="${base()}/purchase/purchase_requests/servico/view/${x.codigo}">Solicitação ${escapar(x.numero)}</a><div class="grid-subtitulo">${dataBr(x.data)}${x.solicitante_nome ? ` · ${escapar(x.solicitante_nome)}` : ""}${x.cotacao ? ` · cotação ${x.cotacao}` : ""}</div>`,
        `<span class="grid-numero text-nowrap">${qtd(x.quantidade, 2)} ${escapar(x.unidade || "")}</span>`)).join("");
    const corpo = `
        ${o.nao_cadastrado ? `<div class="alert alert-warning small mb-2"><i class="fas fa-link mr-1"></i>O serviço não está no cadastro. Use <b>Associar ao cadastro</b> (Mais ações) ou leve-o para uma cotação: lá o comprador cadastra ou associa o serviço com a oferta escolhida.</div>` : ""}
        <section class="pd-secao">
            ${linha("Serviço", o.servico ? `<span class="grid-numero">${escapar(o.servico)}</span>${o.grupo ? `<div class="grid-subtitulo">${escapar(o.grupo)}</div>` : ""}` : `<span class="grid-subtitulo">descrição livre: ${escapar(o.descricao_livre || "")}</span>`)}
            ${o.servico && o.descricao_livre ? linha("Pedido original", escapar(o.descricao_livre)) : ""}
            ${linha("Solicitante", escapar(o.solicitante_nome || ""))}
            ${o.retrabalho_id ? linha("Retrabalho", `<a href="${base()}/ppcp/reworks/view/${escapar(o.retrabalho_id)}">${escapar(o.retrabalho_texto || o.retrabalho_id)}</a>`) : ""}
            ${linha("Empresa", escapar(o.empresa || `Empresa ${o.filial}`))}
            ${linha("Solicitada em", dataBr(o.data))}
            ${linha("Data desejada", o.data_desejada ? dataBr(o.data_desejada) : '<span class="grid-subtitulo">não informada</span>')}
            ${linha("Local de execução", escapar(o.local_execucao || ""))}
            ${linha("Setor", o.setor ? escapar(`${o.setor} - ${o.setor_nome || ""}`) : "")}
            ${linha("Centro de custo", o.centro_custo ? escapar(`${o.centro_custo} - ${o.centro_custo_nome || ""}`) : "")}
        </section>
        <section class="pd-secao"><h3>Escopo</h3><div class="small" style="white-space:pre-line">${escapar(o.escopo || "")}</div></section>
        ${textoValido(o.observacao) ? `<section class="pd-secao"><h3>Observação</h3><div class="small" style="white-space:pre-line">${escapar(o.observacao)}</div></section>` : ""}
        ${o.situacao === "R" && o.motivo_rejeicao ? `<section class="pd-secao"><h3>Motivo da rejeição</h3><div class="small text-danger" style="white-space:pre-line">${escapar(o.motivo_rejeicao)}</div></section>` : ""}
        ${o.anexos && o.anexos.length ? `<section class="pd-secao"><h3>Anexos</h3>${htmlAnexos(o, o.anexos)}</section>` : ""}
        ${cotacaoServico(o)}
        ${htmlCompra(o, { casas: 2 })}
        ${htmlFaturamento(o, { casas: 2 })}
        ${o.servico ? `<section class="pd-secao"><h3>Últimas contratações</h3>${contratacoes || '<p class="text-muted mb-0">Nenhum orçamento ou pedido de compra com este serviço nas empresas liberadas para você.</p>'}</section>
        <section class="pd-secao"><h3>Fornecedores que já prestaram</h3>${fornecedores || '<p class="text-muted mb-0">Nenhum fornecedor registrado para este serviço.</p>'}</section>` : ""}
        ${outrasS ? `<section class="pd-secao"><h3>Outras aguardando deste serviço</h3>${outrasS}</section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: urlDe(o),
        rotuloAbrir: "Abrir solicitação",
        editar: !o.bloqueio_alteracao ? linkPermitido(urlDe(o, "edit"), "alterar") : "",
        menu: itensMenu(o),
    });
    return { titulo, subtitulo, corpo, rodape };
}
const bloqueado_ = (m) => bloqueado(m);

/** Data esperada; na urgência, em vermelho, com o prazo normal de compra e a justificativa do solicitante. */
function linhasData(o) {
    const data = o.data_expec_receb ? dataBr(o.data_expec_receb) : '<span class="grid-subtitulo">não informada</span>';
    if (!o.urgente) return linha("Data esperada", data);
    return linha("Data esperada", `<span class="text-danger font-weight-bold">${data}</span><div class="grid-subtitulo">prazo normal ${dataBr(o.data_prevista)}</div>`)
        + linha("Justificativa da urgência", o.justificativa_urgencia ? `<span style="white-space:pre-line">${escapar(o.justificativa_urgencia)}</span>` : '<span class="grid-subtitulo">não informada</span>');
}
const seloUrgencia = (o) => (o.urgente ? ' <span class="badge badge-danger">Urgente</span>' : "");

/* ---------- Produto sem cadastro ---------- */

function desenharSemCadastro(o) {
    const [nomeSituacao, cor] = SITUACOES[situacaoDe(o)] || [o.situacao_nome, "secondary"];
    const casas = o.decimais_quantidade ?? 3;
    const titulo = escapar(o.descricao || "Produto sem cadastro");
    const subtitulo = `Solicitação ${escapar(o.numero)} · ${qtd(o.quantidade, casas)} ${escapar(o.unidade || "")}<br>
        <span class="badge badge-warning">Sem cadastro</span> <span class="badge badge-${cor}">${escapar(nomeSituacao)}</span>${seloUrgencia(o)}${o.data_vencida ? ' <span class="badge badge-danger">data esperada vencida</span>' : ""}`;
    const link = /^https?:\/\//i.test(String(o.link_referencia || "")) ? o.link_referencia : "";
    // Sem cotação ligada a API pode mandar um objeto vazio: só vale com o número da cotação
    const k = o.cotacao_info && o.cotacao_info.codigo ? o.cotacao_info : null;
    const aviso = o.convertida
        ? `<div class="alert alert-info small mb-2"><i class="fas fa-check-circle mr-1"></i>Já foi ligada ao produto ${o.produto_cadastrado ? escapar(`${o.produto_cadastrado.codigo} - ${o.produto_cadastrado.descricao}`) : ""}: agora é a <a href="${base()}/purchase/purchase_requests/view/${encodeURIComponent(o.solicitacao_compra)}">solicitação ${escapar(o.solicitacao_compra)}</a>.</div>`
        : (o.situacao === "W" ? `<div class="alert alert-warning small mb-2"><i class="fas fa-info-circle mr-1"></i>${o.em_cotacao ? "Na cotação o comprador cadastra ou associa o produto, com a oferta escolhida." : "O comprador leva a uma cotação e cadastra o produto; se ele já existe, use <b>Associar a um produto do cadastro</b> (Mais ações)."}</div>` : "");
    const outras = (o.outras_parecidas || []).map((x) => linha(
        `<a href="${base()}/purchase/purchase_requests/sem_cadastro/view/${x.codigo}">${escapar(x.numero)}</a> · ${escapar(x.descricao)}<div class="grid-subtitulo">${dataBr(x.data)}${x.cotacao ? ` · cotação ${x.cotacao}` : ""}</div>`,
        `<span class="grid-numero text-nowrap">${qtd(x.quantidade, casas)} ${escapar(x.unidade || "")}</span>`)).join("");
    const corpo = `${aviso}
        <section class="pd-secao">
            ${linha("Unidade", escapar(o.unidade || ""))}
            ${linha("Grupo", o.grupo ? escapar(`${o.grupo} - ${o.grupo_nome || ""}`) : '<span class="grid-subtitulo">não informado</span>')}
            ${link ? linha("Referência", `<a href="${escapar(link)}" target="_blank" rel="noopener noreferrer" class="text-break">${escapar(link)}</a>`) : ""}
            ${linha("Solicitante", escapar(o.solicitante_nome || ""))}
            ${o.retrabalho_id ? linha("Retrabalho", `<a href="${base()}/ppcp/reworks/view/${escapar(o.retrabalho_id)}">${escapar(o.retrabalho_texto || o.retrabalho_id)}</a>`) : ""}
            ${linha("Empresa", escapar(o.empresa || `Empresa ${o.filial}`))}
            ${linha("Solicitada em", dataBr(o.data))}
            ${linhasData(o)}
        </section>
        ${textoValido(o.especificacao) ? `<section class="pd-secao"><h3>Especificação</h3><div class="small" style="white-space:pre-line">${escapar(o.especificacao)}</div></section>` : ""}
        ${textoValido(o.observacao) ? `<section class="pd-secao"><h3>Observação</h3><div class="small" style="white-space:pre-line">${escapar(o.observacao)}</div></section>` : ""}
        ${o.situacao === "R" && o.motivo_rejeicao ? `<section class="pd-secao"><h3>Motivo da rejeição</h3><div class="small text-danger" style="white-space:pre-line">${escapar(o.motivo_rejeicao)}</div></section>` : ""}
        ${o.anexos && o.anexos.length ? `<section class="pd-secao"><h3>Anexos</h3>${htmlAnexos(o, o.anexos)}</section>` : ""}
        ${k ? `<section class="pd-secao"><h3>Cotação</h3>${linha("Cotação", `<a href="${base()}/purchase/quotations/view/${k.codigo}">${k.codigo}</a> · ${escapar(k.situacao_nome)}`)}${o.cotacao_perdida ? '<div class="grid-subtitulo">a solicitação saiu desta cotação e está livre para outra</div>' : ""}</section>` : ""}
        ${outras ? `<section class="pd-secao"><h3>Pedidos parecidos aguardando</h3>${outras}</section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: urlDe(o),
        rotuloAbrir: "Abrir solicitação",
        editar: !o.bloqueio_alteracao ? linkPermitido(urlDe(o, "edit"), "alterar") : "",
        menu: itensMenu(o),
    });
    return { titulo, subtitulo, corpo, rodape };
}

export function desenharResumo(o) {
    lembrar(o);
    if (o.tipo === "S") return desenharServico(o);
    if (o.tipo === "N") return desenharSemCadastro(o);
    const [nomeSituacao, cor] = SITUACOES[situacaoDe(o)] || [o.situacao_nome, "secondary"];
    const casas = o.decimais_quantidade ?? 3;
    const titulo = escapar(o.descricao || `Produto ${o.produto}`);
    const subtitulo = `Solicitação ${escapar(o.codigo)} · ${qtd(o.quantidade, casas)} ${escapar(o.unidade)}<br>
        <span class="badge badge-${cor}">${escapar(nomeSituacao)}</span>${seloUrgencia(o)}${o.geracao === "A" ? ' <span class="badge badge-info">Automática</span>' : ""}${o.data_vencida ? ' <span class="badge badge-danger">data esperada vencida</span>' : ""}`;
    const corpo = `
        <section class="pd-secao">
            ${linha("Produto", `<span class="grid-numero">${escapar(o.produto)}</span>${o.referencia ? ` · ref. ${escapar(o.referencia)}` : ""}${o.produto_info && o.produto_info.grupo ? `<div class="grid-subtitulo">${escapar(o.produto_info.grupo)}${o.produto_info.marca ? ` · ${escapar(o.produto_info.marca)}` : ""}</div>` : ""}`)}
            ${linha("Solicitante", escapar(o.solicitante_nome || ""))}
            ${o.retrabalho_id ? linha("Retrabalho", `<a href="${base()}/ppcp/reworks/view/${escapar(o.retrabalho_id)}">${escapar(o.retrabalho_texto || o.retrabalho_id)}</a>`) : ""}
            ${linha("Empresa", escapar(o.empresa || `Empresa ${o.filial}`))}
            ${linha("Solicitada em", dataBr(o.data))}
            ${linhasData(o)}
        </section>
        ${textoValido(o.observacao) ? `<section class="pd-secao"><h3>Observação</h3><div class="small" style="white-space:pre-line">${escapar(o.observacao)}</div></section>` : ""}
        ${o.situacao === "R" && o.motivo_rejeicao ? `<section class="pd-secao"><h3>Motivo da rejeição</h3><div class="small text-danger" style="white-space:pre-line">${escapar(o.motivo_rejeicao)}</div></section>` : ""}
        ${cotacao(o)}
        ${htmlCompra(o, { casas })}
        ${htmlFaturamento(o, { casas })}
        <section class="pd-secao"><h3>Estoque por setor</h3>${estoque(o, casas)}</section>
        ${outras(o)}
        ${compras(o)}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/purchase/purchase_requests/view/${encodeURIComponent(o.codigo)}`,
        rotuloAbrir: "Abrir solicitação",
        editar: !o.bloqueio_alteracao ? linkPermitido(`${base()}/purchase/purchase_requests/edit/${encodeURIComponent(o.codigo)}`, "alterar") : "",
        menu: itensMenu(o),
    });
    return { titulo, subtitulo, corpo, rodape };
}
