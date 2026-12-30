import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, seloLiquidacao, registros } from "./listagem.js";

/*
 * Prévia do link na listagem (GET /link_pagamento/:id), como o painel de detalhe do desktop: QR code e o texto do link
 * (URL ou Pix Copia e Cola) com copiar/abrir/enviar/atualizar, o título vinculado (ou o orçamento com produtos e
 * serviços), a composição do agrupamento, os títulos do mesmo agrupamento, a cobrança Pix e a situação da liquidação.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const PIX_STATUS = { ATIVA: "Ativa", CONCLUIDA: "Paga", EXPIRADA: "Expirada", REMOVIDA_PELO_USUARIO_RECEBEDOR: "Removida", REMOVIDA_PELO_PSP: "Removida pelo banco", ERRO: "Erro" };

/** QR code (SVG) do texto do link; vazio quando a biblioteca não carregou. */
function qrCode(texto) {
    if (!texto || typeof window.qrcode !== "function") return "";
    try {
        const qr = window.qrcode(0, "M");
        qr.addData(texto);
        qr.make();
        return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) {
        return "";
    }
}

/** Botão de ação da prévia (com o aviso de permissão no lugar da ação quando falta). */
function botao(d, acao, icone, texto, classe = "btn-light border") {
    const aviso = avisoPermissao(acao);
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-link-acao="${acao}" data-codigo="${d.id}"`;
    const classeIcone = icone.startsWith("fab ") ? icone : `fas ${icone}`;
    return `<button type="button" class="btn btn-sm ${classe}" ${atributos}><i class="${classeIcone} mr-1"></i>${texto}</button>`;
}

function blocoLink(d) {
    const pendente = d.status === "SUCCESS" && ["pendente", "erro"].includes(d.liquidacao);
    const acoes = [
        d.pode.atualizar ? botao(d, "atualizar", pendente ? "fa-check-double" : "fa-sync-alt", pendente ? "Efetivar o pagamento" : "Atualizar situação", "btn-primary") : "",
        d.pode.copiar ? botao(d, "copiar", "fa-copy", "Copiar") : "",
        d.bbpay && d.status === "WAITING" && d.texto_qrcode ? botao(d, "copiar_pix", "fa-qrcode", "Copiar o Pix") : "",
        d.bbpay && d.status === "WAITING" && d.linha_digitavel ? botao(d, "copiar_boleto", "fa-barcode", "Copiar a linha digitável") : "",
        d.pode.abrir ? botao(d, "abrir", "fa-external-link-alt", "Abrir") : "",
        d.pode.enviar ? botao(d, "enviar", "fab fa-whatsapp", "Enviar") : "",
    ].join("");
    const qr = d.status === "WAITING" ? qrCode((d.bbpay && d.texto_qrcode) || d.texto_link) : "";
    const semCelular = d.status === "WAITING" && !d.cliente_celular ? '<div class="grid-subtitulo mt-1">Cliente sem celular no cadastro: o envio pelo WhatsApp não está disponível.</div>' : "";
    return `
        <div class="lp-qr mb-2">
            ${qr ? `<div class="lp-qr-imagem" role="img" aria-label="QR code ${d.bbpay && d.texto_qrcode ? "do Pix" : "do link"}">${qr}</div>` : ""}
            <div class="lp-qr-texto">
                <div class="mb-1">${seloSituacao(d)} ${seloLiquidacao(d)}</div>
                ${d.texto_link ? `<code title="${escapar(d.texto_link)}">${escapar(d.texto_link)}</code>` : d.status === "WAITING" ? '<span class="grid-subtitulo">Link sem endereço.</span>' : ""}
                ${acoes ? `<div class="lp-acoes">${acoes}</div>` : ""}
                ${semCelular}
            </div>
        </div>`;
}

function avisoLiquidacao(d) {
    if (d.status !== "SUCCESS") return "";
    if (d.liquidacao === "erro") return `<div class="alert alert-danger py-1 px-2 small">A efetivação falhou: ${escapar(d.mensagem_erro || "erro não informado")}. Corrija e use "Efetivar o pagamento".</div>`;
    if (d.liquidacao === "pendente") return `<div class="alert alert-warning py-1 px-2 small">Pagamento confirmado e ainda não efetivado${d.fora_janela_servico ? "" : " (o serviço de integração do SAX desktop também efetiva automaticamente os links dos últimos 5 dias)"}. Use "Efetivar o pagamento".</div>`;
    if (d.liquidacao === "agrupado") return '<div class="alert alert-info py-1 px-2 small">O título deste link foi substituído por um agrupamento/desmembramento: baixe o título gerado no contas a receber.</div>';
    if (d.liquidacao === "sem_titulo") return '<div class="alert alert-secondary py-1 px-2 small">O título vinculado a este link não existe mais.</div>';
    return "";
}

export function blocosLink(d) {
    const t = d.titulo;
    const o = d.orcamento;
    const c = d.composicao;
    const pix = d.cobranca_pix;
    const linkTitulo = (codigo) => `<a href="${base()}/financial/receipts/view/${escapar(codigo)}">${escapar(codigo)}</a>`;
    return [
        blocoLink(d),
        avisoLiquidacao(d),
        bloco("Link", [
            linha("Tipo", escapar(d.tipo)),
            linha("Identificador", escapar(d.slug)),
            d.bbpay ? linha("Solicitação no BB Pay", escapar(d.solicitacao_id || "")) : "",
            d.linha_digitavel ? linha("Linha digitável", `<span class="text-break">${escapar(d.linha_digitavel)}</span>`) : "",
            linha("Descrição", escapar(d.nome_link)),
            linha("Criado em", dataBr(d.criado_em)),
            linha("Origem", d.origem === "ORCAMENTO" ? (d.orcamento_os ? "Ordem de serviço" : "Orçamento/pedido") : d.agrupamento ? "Contas a receber (agrupa vários títulos)" : "Contas a receber"),
            linha("Valor do link", d.valor_link !== null ? moeda(d.valor_link) : ""),
            d.valor_juros ? linha("Juros", moeda(d.valor_juros)) : "",
            d.valor_desconto ? linha("Desconto", moeda(d.valor_desconto)) : "",
            linha("Valor cobrado", d.valor_cobrado !== null ? `<b>${moeda(d.valor_cobrado)}</b>` : ""),
            d.metodo !== "NENHUM" ? linha("Método", escapar(d.metodo_descricao) + (d.parcelas_pagas > 1 ? ` · ${d.parcelas_pagas}x` : "") + (d.bandeira ? ` · ${escapar(d.bandeira)}` : "")) : "",
            d.nsu ? linha("NSU", escapar(d.nsu)) : "",
            d.data_efetivacao ? linha("Efetivado em", dataBr(d.data_efetivacao)) : "",
        ].join("")),
        t ? bloco("Título", [
            linha("Título", `${linkTitulo(t.codigo)} · ${escapar(t.documento)}${t.parcela ? ` (parcela ${escapar(t.parcela)})` : ""}`),
            linha("Cliente", escapar(`${t.cliente} - ${t.cliente_nome || ""}`)),
            linha("Valor", moeda(t.valor)),
            linha("Pago", t.valor_pago ? `${moeda(t.valor_pago)}${t.data_pagamento ? ` em ${dataBr(t.data_pagamento)}` : ""}` : ""),
            linha("Vencimento", dataBr(t.vencimento)),
            linha("Situação", t.baixado ? '<span class="badge badge-success">Baixado</span>' : '<span class="badge badge-light border">Em aberto</span>'),
        ].join("")) : "",
        c ? bloco("Composição do agrupamento", tabela([["Tipo"], ["Título"], ["Documento"], ["Vencimento"], ["Valor", true]], [
            ...c.origens.map((x) => `<tr><td>Origem</td><td>${x.codigo ? linkTitulo(x.codigo) : "—"}</td><td>${escapar(x.documento)}</td><td>${dataBr(x.vencimento)}</td><td class="text-right">${moeda(x.valor)}</td></tr>`),
            ...c.novos.map((x) => `<tr><td>${x.tipo === "LINK" ? "Parcela do link" : "Restante"}</td><td>${x.codigo ? linkTitulo(x.codigo) : '<span class="grid-subtitulo">a gerar</span>'}</td><td>${escapar(x.documento)}</td><td>${dataBr(x.vencimento)}</td><td class="text-right">${moeda(x.valor)}</td></tr>`),
        ], "Sem composição gravada.")) : "",
        d.agrupamento_titulo && d.agrupamento_titulo.length ? bloco("Mesmo agrupamento do título", tabela([["Tipo"], ["Título"], ["Documento"], ["Valor", true], ["Pago", true]],
            d.agrupamento_titulo.map((x) => `<tr><td>${x.tipo === "GERADO" ? "Gerado" : "Originador"}</td><td>${linkTitulo(x.codigo)}</td><td>${escapar(x.documento)}</td><td class="text-right">${moeda(x.valor)}</td><td class="text-right">${x.valor_pago ? moeda(x.valor_pago) : "—"}</td></tr>`), "")) : "",
        o ? bloco(`Orçamento/pedido nº ${escapar(o.codigo)}`, [
            linha("Cliente", escapar(o.cliente_nome)),
            linha("Total", `${moeda(o.total_geral)} <span class="grid-subtitulo">(produtos ${moeda(o.total_produtos)} + serviços ${moeda(o.total_servicos)})</span>`),
            linha("Situação", escapar(o.situacao)),
            o.produtos.length ? tabela([["Produto"], ["Qtd.", true], ["Total", true]], o.produtos.map((x) => `<tr><td>${escapar(`${x.produto} - ${x.descricao || ""}`)}</td><td class="text-right">${x.quantidade.toLocaleString("pt-BR")}</td><td class="text-right">${moeda(x.total)}</td></tr>`), "") : "",
            o.servicos.length ? tabela([["Serviço"], ["Qtd.", true], ["Total", true]], o.servicos.map((x) => `<tr><td>${escapar(`${x.servico} - ${x.descricao || ""}`)}</td><td class="text-right">${x.quantidade.toLocaleString("pt-BR")}</td><td class="text-right">${moeda(x.total)}</td></tr>`), "") : "",
        ].join("")) : "",
        pix ? bloco("Cobrança PIX", [
            linha("Situação no Sicredi", escapar(PIX_STATUS[pix.status] || pix.status || "")),
            linha("Valor", pix.valor !== null ? moeda(pix.valor) : ""),
            linha("Válido até", dataBr(pix.expira_em)),
            linha("Pago em", dataBr(pix.pago_em)),
            linha("Última consulta", dataBr(pix.ultima_consulta)),
            pix.mensagem_erro ? linha("Aviso", escapar(pix.mensagem_erro)) : "",
        ].join("")) : "",
    ].join("");
}

function desenhar(d) {
    registros.set(String(d.id), d);
    return {
        titulo: escapar(d.cliente_nome || d.nome_link || `Link ${d.slug}`),
        subtitulo: `${escapar(d.tipo)}${d.valor_cobrado !== null ? ` · ${moeda(d.valor_cobrado)}` : ""}`,
        corpo: blocosLink(d),
        rodape: rodapePrevia({
            abrir: d.ct_receb_id ? `${base()}/financial/receipts/view/${d.ct_receb_id}` : "#",
            rotuloAbrir: d.ct_receb_id ? "Abrir título" : "Sem título",
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "links_pagamento",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/link_pagamento/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
