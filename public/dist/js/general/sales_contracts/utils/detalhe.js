import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { menuContrato, PERIODOS } from "./acoes.js";

/*
 * Prévia do contrato na listagem de Vendas > Contratos (helpers/painel_detalhe.js), com GET /pedidos_venda/:id/resumo
 * (bloco "contrato"): partes, vigência com o selo de vencimento, itens, parcelas com a situação do título, adendos,
 * renovação, assinatura eletrônica, último status e observações. Rodapé: Abrir, Editar e o menu Mais ações.
 */

const SITUACOES = {
    EA: ["Em aberto", "warning"], RE: ["Reprovado", "danger"], AI: ["Convertido em pedido", "success"], AP: ["Pedido parcial", "success"],
    FP: ["Faturado parcial", "info"], FI: ["Faturado", "primary"], BM: ["Baixado", "secondary"], CA: ["Cancelado", "secondary"],
};
const TITULOS = {
    sem_titulo: ["sem título", "light border"], aberto: ["em aberto", "info"], vencido: ["vencido", "danger"], parcial: ["pago em parte", "warning"], baixado: ["pago", "success"],
};
const ASSINATURA = { ENVIADO: ["Aguardando assinatura", "info"], ASSINADO: ["Assinado", "success"], RECUSADO: ["Recusado", "danger"], CANCELADO: ["Assinatura cancelada", "secondary"], ERRO: ["Erro no envio", "danger"] };
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
// Item: a descrição quebra em várias linhas e o valor fica sempre inteiro à direita (.pd-linha-item em telas.css)
const linhaItem = (rotulo, valor) => `<div class="pd-linha pd-linha-item"><span>${rotulo}</span><span>${valor}</span></div>`;

function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

/** Selo da vigência: "vence em N dias", "vencido há N dias"... (contrato.vigencia da API). */
export function seloVigencia(v) {
    if (!v || !v.vigencia_situacao) return "";
    const dias = Math.abs(Number(v.dias_para_vencer) || 0);
    const mapa = {
        vencido: [`vencido há ${dias} ${dias === 1 ? "dia" : "dias"}`, "danger"],
        vencendo: [dias === 0 ? "vence hoje" : `vence em ${dias} ${dias === 1 ? "dia" : "dias"}`, "warning"],
        vigente: ["vigente", "success"], futuro: ["ainda não começou", "light border"], encerrado: ["encerrado", "secondary"],
    };
    const [texto, cor] = mapa[v.vigencia_situacao] || [];
    return texto ? `<span class="badge badge-${cor}">${escapar(texto)}</span>` : "";
}

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/pedidos_venda/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente." };
    return r.dados;
}

function parcelas(k) {
    if (!k.titulos.length) return '<p class="text-muted mb-0">Sem parcelas.</p>';
    const lista = k.titulos.slice(0, 12).map((p) => {
        const [t, cor] = TITULOS[p.situacao_titulo] || ["", "light"];
        return linha(`${p.parcela}ª · ${dataBr(p.vencimento)}`, `<span class="grid-numero">${moeda(p.valor)}</span> <span class="badge badge-${cor}">${t}</span>`);
    }).join("");
    const pagos = k.titulos.filter((p) => p.situacao_titulo === "baixado").length;
    return `${lista}<div class="grid-subtitulo mt-1">${k.titulos.length} parcela(s) · ${pagos} paga(s)${k.titulos.length > 12 ? " · as 12 primeiras" : ""}</div>`;
}

export function desenharResumo(d) {
    const k = d.contrato || {};
    const [situacao, cor] = SITUACOES[d.situacao] || [d.situacao_nome || d.situacao, "secondary"];
    const corSt = corStatus(d.status_cor);
    const ass = k.assinatura && ASSINATURA[k.assinatura.situacao];
    const selos = [
        `<span class="badge badge-${cor}">${escapar(situacao)}</span>`,
        seloVigencia(k.vigencia),
        k.contrato_pai ? `<span class="badge badge-light border">Adendo do ${escapar(k.contrato_pai)}</span>` : "",
        k.renovado_para || k.renovacao === "RENOVADO" ? '<span class="badge badge-light border">Renovado</span>' : "",
        ass ? `<span class="badge badge-${ass[1]}">${ass[0]}</span>` : "",
    ].filter(Boolean).join(" ");
    const nome = textoValido(d.cliente_nome) || `Cliente ${d.cliente_codigo}`;
    const titulo = `Contrato ${escapar(d.codigo)}`;
    const subtitulo = `${escapar(nome)}<br>${selos}`;
    const itensHtml = [...d.itens.map((i) => linhaItem(`${escapar(textoValido(i.descricao) || `Produto ${i.produto}`)} <small class="text-muted">· ${qtd(i.quantidade)} ${escapar(i.unidade || "")}</small>`, `<span class="grid-numero">${moeda(i.total)}</span>`)),
        ...d.servicos.map((s) => linhaItem(`${escapar(textoValido(s.descricao) || `Serviço ${s.servico}`)} <small class="text-muted">· serviço</small>`, `<span class="grid-numero">${moeda(s.total)}</span>`))].join("")
        || '<p class="text-muted mb-0">Sem itens.</p>';
    const adendos = (k.adendos || []).map((a) => `<a href="${base()}/sales/details_view/${a.codigo}" class="badge badge-light border mr-1">${escapar(a.codigo)} · ${moeda(a.total)}</a>`).join("");
    const status = d.status_nome ? `${corSt ? `<i class="fas fa-circle mr-1" style="color:${corSt}"></i>` : ""}${escapar(d.status_nome)}` : "";
    const corpo = `
        ${k.somente_consulta ? `<div class="alert alert-warning small">${escapar(k.somente_consulta)}</div>` : ""}
        <section class="pd-secao">
            <h3>Partes</h3>
            ${linha("Cliente", `<a href="${base()}/general/clients/view/${encodeURIComponent(d.cliente_codigo)}">${escapar(nome)}</a>`)}
            ${linha("CPF/CNPJ", textoValido(d.cliente_documento) ? `<span class="grid-numero">${escapar(d.cliente_documento)}</span>` : "")}
            ${linha("Cliente financeiro", escapar(textoValido(k.cliente_financeiro_nome)))}
            ${linha("Responsável financeiro", escapar(textoValido(k.responsavel_nome)))}
            ${linha("Representante legal", escapar(textoValido(k.represent_legal)))}
            ${linha("Vendedor", escapar(textoValido(d.vendedor_nome)))}
            ${linha("Empresa", escapar(textoValido(d.empresa)))}
        </section>
        <section class="pd-secao">
            <h3>Vigência e cobrança</h3>
            ${linha("Vigência", k.inicio_vigencia ? `${dataBr(k.inicio_vigencia)} a ${dataBr(k.fim_vigencia)}` : "")}
            ${linha("Periodicidade", escapar(PERIODOS[k.periodicidade] || ""))}
            ${linha("Dia de vencimento", k.dia_vencimento ? escapar(k.dia_vencimento) : "")}
            ${linha("Desconto até o vencimento", k.desconto_vencimento ? moeda(k.desconto_vencimento) : "")}
            ${linha("Último reajuste", dataBr(k.ultimo_reajuste))}
            ${linha("Renovação de", k.renovado_de ? `<a href="${base()}/sales/details_view/${k.renovado_de}">contrato ${escapar(k.renovado_de)}</a>` : "")}
            ${linha("Renovado por", k.renovado_para ? `<a href="${base()}/sales/details_view/${k.renovado_para}">contrato ${escapar(k.renovado_para)}</a>` : "")}
            ${linha("<strong>Valor do contrato</strong>", `<strong class="grid-numero">${moeda(d.valores.total)}</strong>`)}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itensHtml}</section>
        <section class="pd-secao"><h3>Parcelas e títulos</h3>${parcelas(k)}</section>
        ${adendos ? `<section class="pd-secao"><h3>Adendos</h3>${adendos}</section>` : ""}
        <section class="pd-secao"><h3>Situação</h3>
            ${linha("Status", status)}
            ${linha("Cadastro", dataBr(d.data_cadastro))}
            ${linha("Cancelamento", dataBr(d.data_cancelamento))}
            ${k.cancelamento ? `<div class="grid-subtitulo">${escapar(k.cancelamento.motivo || k.cancelamento.motivo_cadastro || "")}</div>` : ""}
            ${d.ultima_observacao ? `<div class="border-left pl-2 mt-2"><small class="text-muted">Última observação · ${dataBr(d.ultima_observacao.data)}</small><div style="white-space:pre-line">${escapar(d.ultima_observacao.texto)}</div></div>` : ""}
        </section>`;
    const editavel = d.situacao === "EA" && !k.somente_consulta;
    const rodape = rodapePrevia({
        abrir: `${base()}/sales/details_view/${encodeURIComponent(d.codigo)}`,
        rotuloAbrir: "Abrir",
        editar: editavel ? linkPermitido(`${base()}/sales/details/${encodeURIComponent(d.codigo)}`, "alterar") : "",
        menu: menuContrato({ ...d, ...k, codigo: d.codigo, situacao: d.situacao, contrato: k }),
    });
    return { titulo, subtitulo, corpo, rodape };
}
