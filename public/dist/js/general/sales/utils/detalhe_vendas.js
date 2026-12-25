import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { menuVenda } from "./mais_acoes_vendas.js";

/*
 * Prévia de orçamento, ordem de serviço ou pedido na listagem de Vendas (painel lateral, helpers/painel_detalhe.js), com
 * os dados de GET /pedidos_venda/:id/resumo: cliente e contato, vendedor, situação e status, valores, principais itens,
 * laudo técnico (OS), parcelas, entrega e observações. O rodapé tem Abrir, Editar e o mesmo menu "Mais ações" da linha da grid.
 */

const SITUACOES = {
    EA: ["Em aberto", "warning"], RE: ["Reprovado", "danger"], AI: ["Aprovado", "success"], AP: ["Aprovado parcial", "success"],
    FP: ["Faturado parcial", "info"], FI: ["Faturado", "primary"], BM: ["Baixado", "secondary"], CA: ["Cancelado", "secondary"],
};
const FRETES = { C: "CIF (por conta do emitente)", F: "FOB (por conta do destinatário)", T: "Por conta de terceiros", R: "Próprio do remetente", D: "Próprio do destinatário", S: "Sem frete" };
const digitos = (t) => String(t || "").replace(/\D/g, "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

// Cor do status do desktop (inteiro BGR) -> #rrggbb
function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

let telaAtual = "orcamentos";
export function definirTela(tela) { telaAtual = tela; }

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/pedidos_venda/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;

function telefone(numero, icone, titulo) {
    const t = telefoneValido(numero);
    if (!t) return "";
    const d = digitos(t);
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas ${icone} fa-fw" title="${titulo}"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`;
}

function valores(v) {
    return `
        ${linha("Produtos", v.produtos ? `<span class="grid-numero">${moeda(v.produtos)}</span>` : "")}
        ${linha("Serviços", v.servicos ? `<span class="grid-numero">${moeda(v.servicos)}</span>` : "")}
        ${linha("Desconto", v.desconto ? `<span class="grid-numero text-danger">- ${moeda(v.desconto)}</span>` : "")}
        ${linha("Frete", v.frete ? `<span class="grid-numero">${moeda(v.frete)}</span>` : "")}
        ${linha("Seguro", v.seguro ? `<span class="grid-numero">${moeda(v.seguro)}</span>` : "")}
        ${linha("Outras despesas", v.outras ? `<span class="grid-numero">${moeda(v.outras)}</span>` : "")}
        ${linha("IPI e ICMS ST", v.impostos ? `<span class="grid-numero">${moeda(v.impostos)}</span>` : "")}
        ${linha("<strong>Total</strong>", `<strong class="grid-numero">${moeda(v.total)}</strong>`)}`;
}

function itens(d) {
    const q = d.quantidades;
    if (!q.itens && !q.servicos) return '<p class="text-muted mb-0">Sem produtos nem serviços.</p>';
    const produtos = d.itens.map((i) => `
        <div class="pd-linha"><span><span class="grid-titulo d-block">${escapar(textoValido(i.descricao) || `Produto ${i.produto}`)}</span>
            <small class="text-muted">${qtd(i.quantidade)} ${escapar(i.unidade || "")} × ${moeda(i.unitario)}${i.faturado ? ` · faturado ${qtd(i.faturado)}` : i.separado ? ` · separado ${qtd(i.separado)}` : ""}</small></span>
            <span class="grid-numero">${moeda(i.total)}</span></div>`).join("");
    const servicos = d.servicos.map((s) => `
        <div class="pd-linha"><span><span class="grid-titulo d-block">${escapar(textoValido(s.descricao) || `Serviço ${s.servico}`)}</span>
            <small class="text-muted">${qtd(s.quantidade, 2)} · serviço</small></span><span class="grid-numero">${moeda(s.total)}</span></div>`).join("");
    const resto = [q.itens > d.itens.length ? `${q.itens} produtos no total` : "", q.servicos > d.servicos.length ? `${q.servicos} serviços no total` : ""].filter(Boolean).join(" · ");
    // Janelas com todos os itens (menu "Mais ações"); sem a permissão o link mostra o aviso
    const verTodos = (acao, texto) => {
        const aviso = avisoPermissao(acao);
        return `<a href="#" class="small mr-3" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-venda="${acao}" data-codigo="${escapar(d.codigo)}"`}>${texto}</a>`;
    };
    const links = [q.itens ? verTodos("produtos", `Ver os ${q.itens} produto(s)`) : "", q.servicos ? verTodos("servicos", `Ver os ${q.servicos} serviço(s)`) : ""].join("");
    return `${produtos}${servicos}${resto ? `<div class="grid-subtitulo mt-1">Os de maior valor · ${resto}</div>` : ""}<div class="mt-1">${links}</div>`;
}

/** Laudo técnico da OS (técnico, data, começo do texto e fotos), com o atalho para a janela do laudo. */
function laudo(d) {
    const l = d.laudo;
    if (l.bloqueado) return bloqueado("Laudo técnico: sem permissão", l.mensagem);
    const abrir = `<a href="#" class="small" data-acao-venda="laudo" data-codigo="${escapar(d.codigo)}">${l.vazio ? "Preencher o laudo" : "Abrir o laudo e as fotos"}</a>`;
    if (l.vazio) return `<p class="text-muted mb-1">Sem laudo técnico.</p>${abrir}`;
    return `${linha("Técnico", escapar(textoValido(l.tecnico)))}
        ${linha("Data", `${dataBr(l.data)}${l.hora ? ` às ${escapar(l.hora)}` : ""}`)}
        ${linha("Fotos", l.fotos ? String(l.fotos) : "nenhuma")}
        ${textoValido(l.descricao) ? `<div class="mt-1" style="white-space:pre-line">${escapar(l.descricao.length >= 400 ? `${l.descricao}…` : l.descricao)}</div>` : ""}
        <div class="mt-1">${abrir}</div>`;
}

function parcelas(d) {
    if (!d.parcelas.length) return '<p class="text-muted mb-0">Sem parcelas.</p>';
    const lista = d.parcelas.map((p) => linha(`${p.parcela}ª · ${dataBr(p.vencimento)}${p.tipo ? ` · ${escapar(p.tipo)}` : ""}`,
        `<span class="grid-numero">${moeda(p.valor)}</span>${p.faturado === "S" ? ' <span class="badge badge-primary">faturada</span>' : ""}`)).join("");
    return `${d.forma_pagamento ? `<div class="grid-subtitulo mb-1">${escapar(d.forma_pagamento)}</div>` : ""}${lista}${d.quantidades.parcelas > d.parcelas.length ? `<div class="grid-subtitulo">${d.quantidades.parcelas} parcelas no total</div>` : ""}`;
}

function entrega(d) {
    const endereco = [[textoValido(d.entrega_endereco), textoValido(d.entrega_numero)].filter(Boolean).join(", "), textoValido(d.entrega_bairro),
        [textoValido(d.entrega_cidade), textoValido(d.entrega_uf)].filter(Boolean).join("/")].filter(Boolean).join(" · ");
    const previsao = d.previsao_entrega ? `${dataBr(d.previsao_entrega)}${d.hora_previsao ? ` às ${d.hora_previsao}` : ""}` : "";
    const conteudo = [
        linha("Previsão de entrega", previsao),
        linha("Entregue em", dataBr(d.data_entrega)),
        linha("Validade", d.situacao === "EA" ? dataBr(d.data_validade) : ""),
        linha("Frete", escapar(FRETES[d.tipo_frete] || "")),
        linha("Transportadora", escapar(textoValido(d.transportadora))),
        endereco ? `<div class="grid-subtitulo mt-1"><i class="fas fa-map-marker-alt mr-1"></i>${escapar(endereco)}</div>` : "",
        textoValido(d.info_entrega) ? `<div class="grid-subtitulo">${escapar(d.info_entrega)}</div>` : "",
    ].join("");
    return conteudo || '<p class="text-muted mb-0">Sem dados de entrega.</p>';
}

function observacoes(d) {
    const partes = [];
    if (textoValido(d.observacoes)) partes.push(`<div style="white-space:pre-line">${escapar(d.observacoes)}</div>`);
    if (d.ultima_observacao) {
        const o = d.ultima_observacao;
        partes.push(`<div class="border-left pl-2 mt-2"><small class="text-muted">Última observação · ${dataBr(o.data)}${o.usuario ? ` · ${escapar(o.usuario)}` : ""}</small><div style="white-space:pre-line">${escapar(o.texto)}</div></div>`);
    }
    if (d.observacoes_bloqueadas) partes.push(`<div class="mt-1">${bloqueado("Observações: sem permissão", d.observacoes_bloqueadas.mensagem)}</div>`);
    if (d.quantidades.observacoes > 1 && !d.observacoes_bloqueadas) {
        partes.push(`<a href="#" class="small" data-acao-venda="observacoes" data-codigo="${escapar(d.codigo)}">Ver as ${d.quantidades.observacoes} observações</a>`);
    }
    // Anexos do registro (Mais ações > Anexos)
    if (d.anexos > 0) {
        partes.push(`<div class="mt-1"><a href="#" class="small" data-acao-venda="anexos" data-codigo="${escapar(d.codigo)}"><i class="fas fa-paperclip mr-1"></i>${d.anexos} ${d.anexos === 1 ? "anexo" : "anexos"}</a></div>`);
    }
    return partes.join("") || '<p class="text-muted mb-0">Sem observações.</p>';
}

export function desenharResumo(d) {
    const [situacao, cor] = SITUACOES[d.situacao] || [d.situacao_nome || d.situacao, "secondary"];
    const nome = textoValido(d.cliente_nome) || `Cliente ${d.cliente_codigo}`;
    const apelido = textoValido(d.cliente_apelido);
    const corSt = corStatus(d.status_cor);
    const status = d.status_nome ? `<span class="badge badge-light border">${corSt ? `<i class="fas fa-circle mr-1" style="color:${corSt}"></i>` : ""}${escapar(d.status_nome)}</span>` : "";
    const selos = [
        `<span class="badge badge-${cor}">${escapar(situacao)}</span>`, status,
        d.destacar === "S" ? '<span class="badge badge-warning">Destacado</span>' : "",
        d.pronta_entrega === "S" ? '<span class="badge badge-info">Pronta-entrega</span>' : "",
        d.aprovado_cliente_em ? '<span class="badge badge-success">Aprovado pelo cliente</span>' : "",
    ].filter(Boolean).join(" ");
    // Solicitação de aprovação (Mais ações > Solicitar aprovação): quando, quem e o que pediu (o status já aparece nos selos)
    const sa = d.solicitacao_aprovacao;
    const solicitacao = sa ? `
        <section class="pd-secao">
            <h3>Aguardando aprovação</h3>
            ${linha("Solicitada em", sa.em ? `${dataBr(String(sa.em).slice(0, 10))} ${escapar(String(sa.em).slice(11, 16))}` : "")}
            ${linha("Solicitada por", escapar(textoValido(sa.por)))}
            ${linha("Descrição", escapar(textoValido(sa.descricao)))}
        </section>` : "";
    const titulo = `${escapar(d.entidade)} ${escapar(d.codigo)}`;
    const subtitulo = `${escapar(nome)}${apelido && !nome.toLowerCase().includes(apelido.toLowerCase()) ? ` · ${escapar(apelido)}` : ""}<br>${selos}`;
    const contatos = [
        telefone(d.cliente_celular, "fa-mobile-alt", "Celular"),
        telefone(d.cliente_telefone, "fa-phone", "Telefone"),
        textoValido(d.cliente_email) ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(d.cliente_email)}">${escapar(d.cliente_email)}</a></div>` : "",
    ].join("");

    const corpo = `${solicitacao}
        <section class="pd-secao">
            <h3>Cliente</h3>
            ${linha("Código", `<a href="${base()}/general/clients/view/${encodeURIComponent(d.cliente_codigo)}">${escapar(d.cliente_codigo)}</a>`)}
            ${linha(digitos(d.cliente_documento).length > 11 ? "CNPJ" : "CPF", textoValido(d.cliente_documento) ? `<span class="grid-numero">${escapar(d.cliente_documento)}</span>` : "")}
            ${linha("Cidade", escapar([textoValido(d.cliente_cidade), textoValido(d.cliente_uf)].filter(Boolean).join("/")))}
            ${linha("Contato", escapar(textoValido(d.contato)))}
            ${contatos}
        </section>
        <section class="pd-secao">
            <h3>Venda</h3>
            ${linha("Vendedor", escapar(textoValido(d.vendedor_nome)))}
            ${linha("Empresa", escapar(textoValido(d.empresa)))}
            ${linha("Tipo de pedido", escapar(textoValido(d.tipo_pedido)))}
            ${linha("Identificação interna", escapar(textoValido(d.id_interna)))}
            ${linha("Cadastro", dataBr(d.data_cadastro))}
            ${linha("Aprovado pelo cliente em", dataBr(d.aprovado_cliente_em))}
            ${linha("Aprovação", dataBr(d.data_pedido))}
            ${linha("Crédito na conta corrente do vendedor", d.credito_conta_corrente > 0 ? moeda(d.credito_conta_corrente) : "")}
            ${linha("Cancelamento", dataBr(d.data_cancelamento))}
            ${linha("Baixa", dataBr(d.data_baixa))}
            ${linha("Andamento", [d.faturado ? "já tem faturamento" : "", d.separado ? "produtos em separação" : ""].filter(Boolean).join(" · "))}
        </section>
        <section class="pd-secao"><h3>Valores</h3>${valores(d.valores)}</section>
        <section class="pd-secao"><h3>Principais itens</h3>${itens(d)}</section>
        ${d.laudo ? `<section class="pd-secao"><h3>Laudo técnico</h3>${laudo(d)}</section>` : ""}
        <section class="pd-secao"><h3>Parcelas</h3>${parcelas(d)}</section>
        <section class="pd-secao"><h3>Entrega</h3>${entrega(d)}</section>
        <section class="pd-secao"><h3>Observações</h3>${observacoes(d)}</section>`;

    // Editar: em aberto (tudo) ou pedido aprovado (dados gerais), como o menu da linha
    const editavel = ["EA", "AI", "AP"].includes(d.situacao);
    const rodape = rodapePrevia({
        abrir: `${base()}/sales/details_view/${encodeURIComponent(d.codigo)}`,
        rotuloAbrir: "Abrir",
        editar: editavel ? linkPermitido(`${base()}/sales/details/${encodeURIComponent(d.codigo)}`, "alterar") : "",
        menu: menuVenda(d, telaAtual),
    });
    return { titulo, subtitulo, corpo, rodape };
}
