import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { resumoTarefas, secaoTarefas } from "../../titulos_tarefas.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar, definirCobrancaRegistrada, definirUsaIndice } from "./acoes.js";
import { seloBoletoBanco } from "../../cobranca_bancaria/boleto_banco.js";

/*
 * Prévia do título a receber na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /contas_receber/:id/resumo: cliente (contato com ligar, WhatsApp, e-mail e mapa), valores e situação,
 * classificação, cobrança (bloqueto, linha digitável, promessa, cartório/caução/perdido), origem (nota, agrupamento,
 * rateio) e baixa.
 */

export async function carregarResumo(codigo) {
    const [r, tarefas] = await Promise.all([api_requisicao("GET", `/contas_receber/${encodeURIComponent(codigo)}/resumo`), resumoTarefas("R", codigo)]);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return { ...r.dados, tarefas };
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const SITUACOES = {
    recebido: ["Recebido", "success"], vencido: ["Vencido", "danger"], vence_hoje: ["Vence hoje", "warning"], aberto: ["A vencer", "light border"],
    agrupado: ["Agrupado", "secondary"], perdido: ["Perdido", "dark"], cartorio: ["Em cartório", "danger"], caucao: ["Em caução", "info"], descontado: ["Descontado", "primary"],
};

export function desenharResumo(t) {
    const c = t.cliente || {};
    definirCobrancaRegistrada(t.cobranca_registrada);
    definirUsaIndice(t.usa_indice);
    lembrar({ tem_indice: t.tem_indice, tem_moeda: t.tem_moeda, cartorio: (t.cobranca || {}).cartorio, protesto: (t.cobranca || {}).protesto, caucao: (t.cobranca || {}).caucao, perdido: (t.cobranca || {}).perdido, boleto_banco: t.boleto_banco, codigo: t.codigo, documento: t.documento, valor: t.valor, acrescimo: t.acrescimo, valor_pago: t.valor_pago, data_pagamento: t.data_pagamento, vencimento: t.vencimento,
        situacao: t.situacao, filial: t.filial, linha_digitavel: t.linha_digitavel, cad_nf: t.nota ? t.nota.codigo : null, cliente: { codigo: c.codigo, nome: c.nome, apelido: c.apelido, celular: c.celular, telefone: c.telefone } });
    // Nome em destaque conforme o parâmetro do sistema EXIBIR_NOME_CLI_FOR (R = razão social, F = fantasia)
    const [principal, outro] = t.nome_exibido === "F" ? [c.apelido, c.nome] : [c.nome, c.apelido];
    const nome = textoValido(principal) || textoValido(outro) || `Cliente ${c.codigo}`;
    const segundo = textoValido(outro) && textoValido(outro) !== nome ? textoValido(outro) : "";
    const [rotulo, cor] = SITUACOES[t.situacao] || ["—", "secondary"];
    const titulo = escapar(nome);
    const subtitulo = `${segundo ? `${escapar(segundo)}<br>` : ""}Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}${t.parcela ? ` · parcela ${t.parcela}` : ""} · <span class="badge badge-${cor}">${rotulo}</span>${t.provisao ? ' <span class="badge badge-light border">Provisão</span>' : ""}${c.bloqueado === "S" ? ' <span class="badge badge-danger">Cliente bloqueado</span>' : ""}`;
    const tel = [c.celular, c.telefone, c.telefone_res].map(digitos).find((d) => d.length >= 10 && !/^0+$/.test(d.slice(2)));
    const endereco = [[c.endereco, c.numero].map(textoValido).filter(Boolean).join(", "), textoValido(c.bairro), [c.cidade, c.estado].map(textoValido).filter(Boolean).join("/")].filter(Boolean).join(" · ");
    const total = (Number(t.valor) || 0) - (Number(t.desconto) || 0) + (Number(t.juros) || 0) + (Number(t.multa) || 0) + (Number(t.acrescimo) || 0);
    const cobranca = t.cobranca || {};
    const corpo = `
        <section class="pd-secao">
            <h3>Valores</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador${t.situacao === "vencido" ? " alerta" : ""}"><small>Valor</small><strong>${moeda(t.valor)}</strong><small>vence ${dataBr(t.vencimento)}</small></div>
                ${t.situacao === "recebido"
                    ? `<div class="pd-indicador"><small>Recebido</small><strong>${moeda(t.valor_pago)}</strong><small>em ${dataBr(t.data_pagamento)}</small></div>`
                    : `<div class="pd-indicador"><small>A receber</small><strong>${moeda(total)}</strong><small>${t.acrescimo || t.juros || t.desconto ? "com acréscimos e descontos" : "em aberto"}</small></div>`}
            </div>
            ${t.baixa && t.baixa.conta ? linha("Recebido na conta", escapar(t.baixa.conta)) : ""}
            ${linha("Promessa do título", t.promessa ? dataBr(t.promessa) : "")}
            ${linha("Promessa do cliente", t.promessa_cliente ? dataBr(t.promessa_cliente) : "")}
        </section>
        <section class="pd-secao">
            <h3>Cliente</h3>
            ${linha("CNPJ/CPF", `<span class="grid-numero">${escapar(c.cpf || "")}</span>`)}
            ${tel ? `<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${tel}">${escapar(tel.replace(/^(\d{2})(\d+)(\d{4})$/, "($1) $2-$3"))}</a>${tel.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${tel}" target="_blank" rel="noopener" title="WhatsApp"><i class="fab fa-whatsapp"></i></a>` : ""}</div>` : ""}
            ${textoValido(c.email) ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(c.email)}">${escapar(c.email)}</a></div>` : ""}
            ${endereco ? `<div class="pd-contato"><i class="fas fa-map-marker-alt fa-fw"></i><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}" target="_blank" rel="noopener">${escapar(endereco)}</a></div>` : ""}
        </section>
        <section class="pd-secao">
            <h3>Classificação</h3>
            ${linha("Empresa", escapar(t.empresa || String(t.filial)))}
            ${linha("Vendedor", escapar(t.vendedor))}
            ${linha("Plano financeiro", escapar(t.plano))}
            ${linha("Centro de custo", escapar(t.centro_custo))}
            ${linha("Tipo de recebimento", escapar(t.tipo_recebimento))}
            ${linha("Competência", escapar(t.competencia))}
            ${linha("Lançamento", dataBr(t.lancamento))}
            ${linha("Projeto", escapar(t.projeto))}
        </section>
        <section class="pd-secao">
            <h3>Cobrança e origem</h3>
            ${linha("Bloqueto", escapar(t.num_bloqueto))}
            ${t.linha_digitavel ? `<div class="pd-linha d-block"><span>Linha digitável</span><div class="grid-numero small mt-1" style="word-break:break-all;overflow-wrap:anywhere">${escapar(t.linha_digitavel)}</div></div>` : ""}
            ${linha("Boleto no banco", seloBoletoBanco(t.boleto_banco))}
            ${linha("Remessa", cobranca.em_remessa ? "enviado em remessa de cobrança" : "")}
            ${linha("Cartório", cobranca.cartorio ? `desde ${dataBr(cobranca.cartorio)}` : "")}
            ${linha("Protesto", cobranca.protesto ? `desde ${dataBr(cobranca.protesto)}` : "")}
            ${linha("Caução", cobranca.caucao ? `desde ${dataBr(cobranca.caucao)}` : "")}
            ${linha("Perdido", cobranca.perdido ? `desde ${dataBr(cobranca.perdido)}` : "")}
            ${linha("Motivo do perdido", escapar(cobranca.motivo_perdido))}
            ${linha("Descontado", cobranca.descontado ? `em ${dataBr(cobranca.descontado.data)}${cobranca.descontado.conta ? ` · ${escapar(cobranca.descontado.conta)}` : ""}` : "")}
            ${linha("Históricos de cobrança", t.historicos_cobranca ? `${t.historicos_cobranca}${t.ultimo_historico ? ` (último em ${dataBr(t.ultimo_historico)})` : ""}` : "")}
            ${t.nota ? linha("Faturamento", `<a href="${base()}/financial/billings/view/${t.nota.codigo}">NF ${escapar(t.nota.numero)}${t.nota.serie ? ` ${escapar(t.nota.serie)}` : ""} · ${dataBr(t.nota.data)}</a>`) : linha("Origem", "lançado manualmente")}
            ${t.agrupamento.origem ? linha("Agrupamento", "gerado a partir de outros títulos") : ""}
            ${t.agrupamento.destino ? linha("Agrupamento", "agrupado/desmembrado em outro título") : ""}
            ${t.rateio.linhas ? linha("Rateio", `${t.rateio.linhas} parte${t.rateio.linhas === 1 ? "" : "s"}`) : ""}
        </section>
        ${secaoTarefas(t.codigo, t.tarefas, "acao-receber")}
        ${t.historico ? `<section class="pd-secao"><h3>Histórico do lançamento</h3><div style="white-space:pre-line">${escapar(t.historico)}</div></section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/financial/receipts/view/${encodeURIComponent(t.codigo)}`,
        rotuloAbrir: "Abrir título",
        editar: linkPermitido(`${base()}/financial/receipts/edit/${encodeURIComponent(t.codigo)}`, "alterar"),
        menu: itensMenu({ tem_indice: t.tem_indice, tem_moeda: t.tem_moeda, cartorio: cobranca.cartorio, protesto: cobranca.protesto, caucao: cobranca.caucao, perdido: cobranca.perdido, boleto_banco: t.boleto_banco, codigo: t.codigo, documento: t.documento, valor: t.valor, acrescimo: t.acrescimo, valor_pago: t.valor_pago, data_pagamento: t.data_pagamento,
            vencimento: t.vencimento, situacao: t.situacao, linha_digitavel: t.linha_digitavel, cad_nf: t.nota ? t.nota.codigo : null, filial: t.filial,
            cliente: { codigo: c.codigo, nome: c.nome, apelido: c.apelido, celular: c.celular, telefone: c.telefone } }),
    });
    return { titulo, subtitulo, corpo, rodape };
}
