import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { base, dataBr, escapar, moeda, qtd, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { menuAcoes, motivoSemTransmitir } from "./acoes.js";
import { seloSituacao } from "./listagem.js";
import { documentoFormatado, textoOrigem } from "./pagamento.js";
import { chaveFormatada, urlAlterar } from "./transmissao.js";

/*
 * Prévia lateral do MDF-e na listagem (GET /mdfe/:id, o mesmo da tela do registro): situação, transmissão, veículo, condutores,
 * percurso, carga, pagamento do frete e documentos, com as ações da linha no rodapé.
 */

const DOCUMENTOS = 8;
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${escapar(valor)}</span></div>` : "");
const bloco = (titulo, html) => `<section class="pd-secao"><h3>${titulo}</h3>${html || '<p class="small text-muted mb-0">Nada informado.</p>'}</section>`;
const local = (l) => (l ? [l.municipio, l.uf].filter(Boolean).join("/") : "");
const dataHora = (data, hora) => (data ? `${dataBr(data)}${hora ? ` ${String(hora).slice(0, 5)}` : ""}` : "");

function avisos(m) {
    const textos = [];
    if (m.erro_gravacao) textos.push("Houve erro na gravação deste MDF-e. Exclua e refaça o MDF-e.");
    if (["P", "T", "R", "N"].includes(m.situacao)) textos.push(motivoSemTransmitir(m));
    return textos.filter(Boolean).map((t) => `<div class="alert alert-warning small mb-2">${escapar(t)}</div>`).join("");
}

function transmissao(m) {
    const t = m.transmissao || {};
    return [
        t.chave ? `<div class="pd-linha"><span>Chave</span><span class="text-monospace small">${escapar(chaveFormatada(t.chave))}</span></div>` : "",
        linha("Protocolo", t.protocolo), linha("Ambiente", t.ambiente), linha("Emissão", dataHora(t.data_emissao, t.hora_emissao)),
        linha("Transmissão", dataHora(t.data_transmissao, t.hora_transmissao)), linha("Encerramento", dataHora(t.data_encerramento, t.hora_encerramento)),
        linha("Último retorno", t.ultimo_retorno),
    ].join("");
}

function pagamento(m) {
    if (m.pagamento_origem === undefined) return "";
    const itens = Array.isArray(m.pagamentos) ? m.pagamentos : [];
    return linha("Origem", textoOrigem(m.pagamento_origem)) + itens.map((p) => linha(escapar([p.responsavel_nome, documentoFormatado(p.responsavel_documento)].filter(Boolean).join(" - ") || "Contrato"),
        `${moeda(p.valor_contrato)} ${p.forma === "A_PRAZO" ? "a prazo" : "à vista"}`)).join("");
}

function documentos(m) {
    const notas = m.notas || [];
    const itens = notas.slice(0, DOCUMENTOS).map((n) => `<li class="py-1"><b>${String(n.chave || "").slice(20, 22) === "57" ? "CT-e" : "NF-e"}</b> <span class="text-monospace">${escapar(chaveFormatada(n.chave))}</span></li>`).join("");
    return notas.length ? `<ul class="list-unstyled small mb-0">${itens}</ul>${notas.length > DOCUMENTOS ? `<p class="small text-muted mb-0">E mais ${notas.length - DOCUMENTOS}: abra o MDF-e para ver todos.</p>` : ""}` : "";
}

function desenhar(m) {
    const v = m.veiculo || {};
    const c = m.carga || {};
    const p = m.percurso || {};
    const id = encodeURIComponent(m.codigo);
    return {
        titulo: `${escapar(m.serie_nome || "MDF-e")} ${m.serie ? `série ${escapar(m.serie)} ` : ""}nº ${escapar(m.numero)}`,
        subtitulo: `${seloSituacao(m.situacao, m.situacao_nome, m.cancelada)} <span class="ml-1">${escapar(m.empresa)}</span>`,
        corpo: [
            avisos(m),
            bloco("Transmissão", transmissao(m)),
            bloco("Veículo", [
                linha("Placa", [v.placa, v.uf].filter(Boolean).join("/")), linha("RENAVAM", v.renavam),
                linha("Proprietário", v.proprietario ? v.proprietario.nome : v.placa ? "Próprio" : ""),
                linha("Reboque", m.reboque ? [m.reboque.placa, m.reboque.uf].filter(Boolean).join("/") : ""),
            ].join("")),
            bloco("Condutores", (m.condutores || []).map((x) => linha(escapar(x.nome || "Condutor"), documentoFormatado(x.cpf_cnpj) || "Sem CPF")).join("")),
            bloco("Percurso", [linha("Carregamento", local(p.carregamento)), linha("Passagem", (p.trajeto || []).join(", ")), linha("Descarregamento", local(p.descarregamento))].join("")),
            bloco("Carga", [
                linha("Produto", c.produto), linha("Valor", c.valor ? moeda(c.valor) : ""), linha("Peso bruto", c.peso_bruto ? `${qtd(c.peso_bruto)} ${c.unidade_peso || ""}` : ""),
                linha("Documentos", [c.quantidade_nfe ? `${c.quantidade_nfe} NF-e` : "", c.quantidade_cte ? `${c.quantidade_cte} CT-e` : ""].filter(Boolean).join(" e ")),
            ].join("")),
            bloco("Pagamento do frete", pagamento(m)),
            bloco("Documentos", documentos(m)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/sales/mdfe/view/${id}`, rotuloAbrir: "Abrir MDF-e",
            editar: m.pode_excluir ? linkPermitido(urlAlterar(m.codigo), "alterar") : "", menu: menuAcoes(m),
        }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "mdfe",
    carregar: async (id) => {
        const r = await api_requisicao("GET", `/mdfe/${encodeURIComponent(id)}`, null, { silencioso: true });
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
