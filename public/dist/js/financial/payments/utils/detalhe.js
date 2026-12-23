import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { resumoTarefas, secaoTarefas } from "../../titulos_tarefas.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { alcadaDaSituacao, seloAlcada } from "./alcada.js";
import { situacoesBanco, linhasBanco } from "./banco.js";

/*
 * Prévia do título a pagar na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /contas_pagar/:id/resumo: fornecedor (contato e dados de pagamento), valores e situação, classificação
 * (plano, centro de custo, tipo), aprovação, nota de origem, rateio, agrupamento e baixa.
 */

export async function carregarResumo(codigo) {
    const id = encodeURIComponent(codigo);
    const [r, s, banco, tarefas] = await Promise.all([
        api_requisicao("GET", `/contas_pagar/${id}/resumo`),
        api_requisicao("GET", `/alcadas/situacoes?codigos=${id}`),
        situacoesBanco([codigo]).catch(() => ({})),
        resumoTarefas("G", codigo),
    ]);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    // Aprovação por alçada (título fora da alçada não vem); com dúvida em aberto, os detalhes dela (quem pode ver o título)
    const alcada = s.ok && s.dados ? alcadaDaSituacao(s.dados[String(codigo)]) : null;
    if (alcada && alcada.situacao === "P") {
        const d = await api_requisicao("GET", `/alcadas/titulos/${id}`);
        alcada.pendencia = d.ok && d.dados ? d.dados.pendencia : null;
    }
    return { ...r.dados, tarefas, alcada, banco: banco[String(codigo)] || null };
}

// dataBr já acrescenta a hora quando o texto tem (AAAA-MM-DD HH:MM)
const dataHora = (d) => dataBr(d);

/** Linhas da aprovação na prévia: na alçada, a situação da cadeia; fora dela, Aprovado/Aguardando e o aprovador. */
function linhasAprovacao(t) {
    const a = t.alcada;
    if (!a) {
        return linha("Aprovação", t.aprovado ? `<span class="badge badge-success">Aprovado</span>${t.data_aprovacao ? ` <small>${dataBr(t.data_aprovacao)}</small>` : ""}` : '<span class="badge badge-warning">Aguardando aprovação</span>')
            + linha("Aprovador", escapar(t.aprovador));
    }
    const p = a.pendencia;
    return linha("Aprovação", seloAlcada(a))
        + (a.nivel_atual ? linha("Etapa", `${escapar(a.nivel_atual)} de ${escapar(a.nivel_exigido)} (nível exigido)`) : linha("Nível exigido", escapar(a.nivel_exigido)))
        + (a.prazo_sla ? linha("Decidir até", `${dataHora(a.prazo_sla)}${a.prazo_vencido ? ' <span class="badge badge-danger">vencido</span>' : ""}`) : "")
        + (a.situacao === "AP" && t.data_aprovacao ? linha("Autorizado em", dataBr(t.data_aprovacao)) : "")
        + (p ? linha("Dúvida em aberto", `${escapar(p.duvida)}<br><small>para ${escapar(p.destinatario_rotulo || "")} · até ${dataHora(p.prazo)}${p.vencida ? ' <span class="badge badge-danger">vencida</span>' : ""}</small>`) : "")
        + (a.situacao === "P" && !p ? linha("Dúvida em aberto", "sim") : "")
        + `<div class="mt-2"><button type="button" class="btn btn-sm btn-outline-primary" data-acao-pagar="alcada" data-codigo="${escapar(t.codigo)}"><i class="fas fa-sitemap mr-1"></i>Ver aprovação por alçada</button></div>`;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const SITUACOES = { pago: ["Pago", "success"], vencido: ["Vencido", "danger"], aberto: ["A vencer", "warning"], agrupado: ["Agrupado", "secondary"], perdido: ["Perdido", "dark"] };

export function desenharResumo(t) {
    lembrar({ tem_moeda: t.tem_moeda, perdido: t.perdido, aceite: t.aceite, situacao: t.situacao, codigo: t.codigo, documento: t.documento, valor_pago: t.valor_pago, aprovado: t.aprovado, nota: t.nota, cad_nf: t.nota ? t.nota.codigo : null, alcada: t.alcada });
    const f = t.fornecedor || {};
    // Nome em destaque conforme o parâmetro do sistema EXIBIR_NOME_CLI_FOR (R = razão social, F = fantasia)
    const [principal, outro] = t.nome_exibido === "F" ? [f.nome_fantasia, f.razao_social] : [f.razao_social, f.nome_fantasia];
    const nome = textoValido(principal) || textoValido(outro) || `Fornecedor ${f.codigo}`;
    const segundo = textoValido(outro) && textoValido(outro) !== nome ? textoValido(outro) : "";
    const [rotulo, cor] = SITUACOES[t.situacao] || ["—", "secondary"];
    const titulo = escapar(nome);
    const subtitulo = `${segundo ? `${escapar(segundo)}<br>` : ""}Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}${t.parcela ? ` · parcela ${t.parcela}` : ""} · <span class="badge badge-${cor}">${rotulo}</span>${t.provisao ? ' <span class="badge badge-light border">Provisão</span>' : ""}`;
    const tel = [f.celular, f.telefone].map(digitos).find((d) => d.length >= 10 && !/^0+$/.test(d.slice(2)));
    const contaBanco = [textoValido(f.banco) && !/^0+-?0*$/.test(f.banco) ? `Banco ${escapar(f.banco)}` : "", textoValido(f.agencia) ? `Ag. ${escapar(f.agencia)}` : "", textoValido(f.conta) ? `Conta ${escapar(f.conta)}` : ""].filter(Boolean).join(" · ");
    const corpo = `
        <section class="pd-secao">
            <h3>Valores</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador${t.situacao === "vencido" ? " alerta" : ""}"><small>Valor</small><strong>${moeda(t.valor)}</strong><small>vence ${dataBr(t.vencimento)}</small></div>
                <div class="pd-indicador"><small>Pago</small><strong>${moeda(t.valor_pago)}</strong><small>${t.data_pagamento ? `em ${dataBr(t.data_pagamento)}` : "em aberto"}</small></div>
                ${t.juros || t.desconto ? `<div class="pd-indicador"><small>Juros / desconto</small><strong>${moeda(t.juros)}</strong><small>desconto ${moeda(t.desconto)}</small></div>` : ""}
            </div>
            ${t.baixa && t.baixa.conta ? linha("Pago pela conta", escapar(t.baixa.conta)) : ""}
        </section>
        <section class="pd-secao">
            <h3>Fornecedor</h3>
            ${linha("CNPJ/CPF", `<span class="grid-numero">${escapar(f.cnpj || "")}</span>`)}
            ${tel ? `<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${tel}">${escapar(tel.replace(/^(\d{2})(\d+)(\d{4})$/, "($1) $2-$3"))}</a>${tel.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${tel}" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i></a>` : ""}</div>` : ""}
            ${f.email ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(f.email)}">${escapar(f.email)}</a></div>` : ""}
            ${linha("Chave PIX", escapar(textoValido(f.chave_pix)))}
            ${linha("Conta", contaBanco)}
        </section>
        <section class="pd-secao">
            <h3>Classificação</h3>
            ${linha("Empresa", escapar(t.empresa || String(t.filial)))}
            ${linha("Plano financeiro", escapar(t.plano))}
            ${linha("Centro de custo", escapar(t.centro_custo))}
            ${t.retrabalho ? linha("Retrabalho", `<a href="${base()}/ppcp/reworks/view/${escapar(t.retrabalho.codigo)}">${escapar(t.retrabalho.texto)}</a>`) : ""}
            ${linha("Tipo de pagamento", escapar(t.tipo_pagamento))}
            ${linha("Competência", escapar(t.competencia))}
            ${linha("Lançamento", dataBr(t.lancamento))}
            ${t.rateio.linhas ? linha("Rateio", `${t.rateio.linhas} parte${t.rateio.linhas === 1 ? "" : "s"}`) : ""}
        </section>
        <section class="pd-secao">
            <h3>Aprovação e origem</h3>
            ${linhasAprovacao(t)}
            ${linhasBanco(t.banco)}
            ${linha("Aceite", t.aceite ? "sim" : "")}
            ${linha("Perdido", t.perdido ? `desde ${dataBr(t.perdido)}` : "")}
            ${t.nota ? linha("Faturamento", `<a href="${base()}/financial/billings/view/${t.nota.codigo}">NF ${escapar(t.nota.numero)} · ${dataBr(t.nota.data)}</a>`) : ""}
            ${t.agrupamento.origem ? linha("Agrupamento", "gerado a partir de outros títulos") : ""}
            ${t.agrupamento.destino ? linha("Agrupamento", "agrupado/desmembrado em outros títulos") : ""}
            ${linha("Históricos", t.historicos ? String(t.historicos) : "")}
        </section>
        ${secaoTarefas(t.codigo, t.tarefas, "acao-pagar")}
        ${t.historico ? `<section class="pd-secao"><h3>Histórico do lançamento</h3><div style="white-space:pre-line">${escapar(t.historico)}</div></section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/financial/payments/view/${encodeURIComponent(t.codigo)}`,
        rotuloAbrir: "Abrir título",
        editar: linkPermitido(`${base()}/financial/payments/edit/${encodeURIComponent(t.codigo)}`, "alterar"),
        menu: itensMenu({ perdido: t.perdido, aceite: t.aceite, situacao: t.situacao, data_pagamento: t.data_pagamento, codigo: t.codigo, aprovado: t.aprovado, valor_pago: t.valor_pago, documento: t.documento, cad_nf: t.nota ? t.nota.codigo : null, alcada: t.alcada }),
    });
    return { titulo, subtitulo, corpo, rodape };
}
