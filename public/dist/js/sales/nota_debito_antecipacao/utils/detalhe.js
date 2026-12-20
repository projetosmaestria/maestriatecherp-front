import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base, moeda, dataBr, qtd } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao, htmlPrazo } from "./listagem.js";

/*
 * Prévia da antecipação (GET /nota_debito_antecipacao/:id): cliente, pedido, recebimento, prazo, notas de débito e de
 * venda, os itens da nota de débito que seria emitida (pendente) com o que falta configurar, o histórico de
 * alterações (permissão 065.01) e as ações no rodapé.
 */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const ou = (v) => (v === null || v === undefined || v === "" || v === 0 ? "—" : escapar(v));
const SITUACAO_PEDIDO = { AI: "Aprovado", AP: "Aprovado em parte", FP: "Faturado em parte", FI: "Faturado", FT: "Faturado", CA: "Cancelado", EA: "Em aberto" };

function htmlPrevia(d) {
    if (d.situacao !== "PENDENTE" || !d.previa) return "";
    const p = d.previa;
    const problemas = (p.problemas || []).length
        ? `<div class="alert alert-warning small py-2 mb-2"><i class="fas fa-exclamation-triangle mr-1"></i><b>Antes de emitir:</b><ul class="mb-0 pl-3">${p.problemas.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul></div>`
        : "";
    const itens = (p.itens || []).length
        ? `<div class="pd-exemplos">${p.itens.map((i) => linha(
            `<span class="pd-produto">Produto ${escapar(i.produto)}</span><br><small class="text-muted">${qtd(i.quantidade)} × ${moeda(i.unitario)}${Number(i.desconto) ? ` − desc. ${moeda(i.desconto)}` : ""} · CFOP ${escapar(i.cfop)}</small>`,
            moeda(i.valor),
        )).join("")}</div>`
        : (problemas ? "" : '<p class="small text-muted mb-0">Sem itens para a nota.</p>');
    return problemas + itens;
}

function htmlHistorico() {
    if ($(".tela").data("historico") !== "S") return "";
    return `
        <div class="secoes-recolhiveis mt-2"><div class="card mb-0">
            <div class="card-header">
                <a data-toggle="collapse" href="#secao_historico_nd" role="button" aria-expanded="false" aria-controls="secao_historico_nd">
                    <span>Histórico de alterações <span class="historico-total"></span></span>
                    <i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="secao_historico_nd" class="collapse"><div class="card-body p-2">
                <p class="historico-status text-muted mb-0">Carregando...</p>
                <ul class="historico-lista"></ul>
                <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
            </div></div>
        </div></div>`;
}

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    const cliente = [
        linha("Cliente", `<a href="${base()}/general/clients/view/${escapar(d.cliente)}">${escapar(`${d.cliente} - ${d.cliente_nome || ""}`)}</a>`),
        linha("CPF/CNPJ", ou(d.cliente_documento)),
        linha("Cidade", ou([d.cliente_cidade, d.cliente_uf].filter(Boolean).join("/"))),
    ].join("");
    const recebimento = [
        linha("Pedido", Number(d.pedido) > 0 ? `<a href="${base()}/sales/details_view/${escapar(d.pedido)}" target="_blank" rel="noopener">${escapar(d.pedido)}</a>${d.pedido_situacao ? ` <small class="text-muted">${escapar(SITUACAO_PEDIDO[d.pedido_situacao] || d.pedido_situacao)}</small>` : ""}` : "—"),
        linha("Empresa", ou(d.empresa_nome ? `${d.filial} - ${d.empresa_nome}` : d.filial)),
        linha("Recebido em", escapar(dataBr(d.data_recebimento))),
        linha("Valor", `<b>${moeda(d.valor)}</b>`),
        Number(d.valor_dispensado) > 0 ? linha("Faturado em até 5 dias", moeda(d.valor_dispensado)) : "",
        Number(d.valor_dispensado) > 0 ? linha("Valor da nota de débito", `<b>${moeda(d.valor_nota)}</b>`) : "",
        linha("Origem", Number(d.titulo) > 0 ? `<a href="${base()}/financial/receipts/view/${escapar(d.titulo)}">Baixa do título ${escapar(d.titulo)}</a>`
            : Number(d.credito) > 0 ? `<a href="${base()}/financial/client_credits/view/${escapar(d.credito)}">Crédito manual ${escapar(d.credito)}</a>` : "—"),
        d.situacao === "PENDENTE" ? linha("Emitir até", htmlPrazo(d)) : "",
        d.motivo ? linha("Motivo", escapar(d.motivo)) : "",
        linha("Registrada", `${escapar(dataBr(d.criado_em))}${d.usuario_nome ? ` por ${escapar(d.usuario_nome)}` : ""}`),
    ].join("");
    const notas = [
        linha("Nota de débito", Number(d.nota_debito) > 0 ? `<a href="${base()}/financial/billings/view/${escapar(d.nota_debito)}">${escapar(d.nota_debito_texto || d.nota_debito)}</a>${d.nota_debito_cancelada ? ' <span class="badge badge-danger">cancelada</span>' : d.nota_debito_chave ? ' <span class="badge badge-success">transmitida</span>' : ' <span class="badge badge-light border">não transmitida</span>'}` : "—"),
        linha("Nota de venda", Number(d.nota_venda) > 0 ? `<a href="${base()}/financial/billings/view/${escapar(d.nota_venda)}">${escapar(d.nota_venda_texto || d.nota_venda)}</a>${d.nota_venda_emissao ? ` <small class="text-muted">${escapar(dataBr(d.nota_venda_emissao))}</small>` : ""}` : "—"),
    ].join("");
    const pode = d.pode || {};
    const emitir = pode.emitir
        ? `<a href="#" data-acao-nd="emitir" data-codigo="${d.id}" class="btn btn-primary"><i class="fas fa-file-invoice-dollar mr-1"></i>Emitir nota de débito</a>`
        : Number(d.nota_debito) > 0 ? `<a href="${base()}/financial/billings/view/${escapar(d.nota_debito)}" class="btn btn-primary"><i class="fas fa-file-invoice mr-1"></i>Ver nota de débito</a>` : "";
    // O histórico abre só quando a seção é expandida (depois de o painel inserir o HTML)
    setTimeout(() => iniciarHistorico({ tabela: "nota_debito_antecipacao", registroId: d.id, secao: "#secao_historico_nd" }), 0);
    return {
        titulo: escapar(d.cliente_nome || `Cliente ${d.cliente}`),
        subtitulo: `${seloSituacao(d)} <span class="ml-1">pedido ${escapar(d.pedido)} · ${moeda(d.valor)}</span>`,
        corpo: [
            bloco("Antecipação", recebimento),
            d.situacao === "PENDENTE" ? bloco("Nota de débito que será emitida", htmlPrevia(d)) : "",
            bloco("Notas", notas),
            bloco("Cliente", cliente),
            htmlHistorico(),
        ].join(""),
        rodape: `${emitir}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(d)}</div>
            </div>`,
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "nota_debito_antecipacao",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/nota_debito_antecipacao/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
