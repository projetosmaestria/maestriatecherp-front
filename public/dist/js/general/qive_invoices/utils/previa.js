import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi, seloSax } from "./listagem.js";
import { botaoFaturar } from "./faturar.js";

/*
 * Prévia da nota (GET /notas_qive/nota): dados da NF-e, a nota no Maestria ERP e a conferência para o faturamento como entrada
 * (o fornecedor do emitente e os produtos procurados pelo mesmo critério do SAX desktop), com o DANFE e o XML.
 */

const MAX_PRODUTOS = 15;
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");
const municipio = (p) => [p.municipio, p.uf].filter(Boolean).join("/");

function conferencia(d) {
    const forn = d.fornecedor
        ? `<div class="conferencia-item"><i class="fas fa-check-circle mt-1"></i><div>Fornecedor <b>${escapar(d.fornecedor.codigo)} - ${escapar(d.fornecedor.nome)}</b></div></div>`
        : `<div class="conferencia-item"><i class="fas fa-times-circle mt-1"></i><div>Emitente não cadastrado como fornecedor (${escapar(d.resumo.emitente_doc)})</div></div>`;
    const produtos = d.produtos.slice(0, MAX_PRODUTOS).map((p) => `
        <div class="conferencia-item">
            <i class="fas ${p.cadastrado ? "fa-check-circle" : "fa-times-circle"} mt-1" aria-label="${p.cadastrado ? "Cadastrado" : "Sem cadastro"}"></i>
            <div class="small" style="min-width:0">
                <b>${escapar(p.codigo)}</b> ${escapar(p.descricao)}
                <div class="text-muted">${p.cadastrado
                    ? `Maestria ERP: ${escapar(p.produto ? `${p.produto.codigo} - ${p.produto.descricao}` : "")} (pelo ${escapar(p.achado_por)})`
                    : "Sem cadastro no Maestria ERP"}</div>
            </div>
        </div>`).join("");
    const resto = d.produtos.length > MAX_PRODUTOS ? `<small class="text-muted">e mais ${d.produtos.length - MAX_PRODUTOS} produto(s)</small>` : "";
    const situacao = d.pronta_para_faturar
        ? '<div class="alert alert-success py-1 px-2 small mb-2"><i class="fas fa-check mr-1"></i>Pronta para faturar.</div>'
        : `<div class="alert alert-warning py-1 px-2 small mb-2">${d.pendencias.map(escapar).join("<br>")}<br>O que falta pode ser cadastrado na conferência do XML, ao lançar a entrada.</div>`;
    return `${situacao}${forn}${produtos}${resto}`;
}

function desenhar(d) {
    const r = d.resumo;
    const n = d.danfe;
    const nota = new URLSearchParams({ ...d.parametros, chave: d.chave });
    return {
        titulo: `NF-e ${escapar(r.numero)}${r.serie ? ` · série ${escapar(r.serie)}` : ""} ${seloSax(r)}`,
        subtitulo: escapar(r.emitente),
        corpo: [
            bloco("Nota", [
                linha("Emissão", dataBr(r.emissao)), linha("Valor", moeda(r.valor)), linha("Natureza", escapar(r.natureza)),
                linha("Nota no Maestria ERP", escapar(r.nota_sax || "Ainda não lançada")), linha("Protocolo", escapar(n.protocolo)),
                `<div class="small text-muted mt-1">Chave de acesso</div><div class="small chave-acesso">${escapar(chaveFormatada(d.chave))}</div>`,
            ].join("")),
            bloco("Emitente", [linha("Nome", escapar(n.emitente.nome)), linha("CNPJ/CPF", escapar(n.emitente.documento)), linha("Município", escapar(municipio(n.emitente)))].join("")),
            bloco("Destinatário", [linha("Nome", escapar(n.destinatario.nome)), linha("CNPJ/CPF", escapar(n.destinatario.documento)), linha("Município", escapar(municipio(n.destinatario)))].join("")),
            bloco(`Conferência para faturar (${d.produtos.length} produto${d.produtos.length === 1 ? "" : "s"})`, conferencia(d)),
        ].join(""),
        rodape: `
            ${botaoFaturar(r)}
            <a href="${base()}/general/qive_invoices/danfe?${nota}" target="_blank" rel="noopener" class="btn ${r.nota_sax ? "btn-primary" : "btn-light border"}"><i class="fas fa-file-pdf mr-1"></i>DANFE</a>
            <a href="${base()}/general/qive_invoices/xml?${nota}" class="btn btn-light border"><i class="fas fa-file-code mr-1"></i>Baixar XML</a>`,
    };
}

/** parametros() devolve { empresa, tipo } da consulta atual. */
export function criarPrevia(parametros) {
    return criarPainelDetalhe({
        chave: "notas_qive",
        carregar: async (chave) => {
            const p = parametros();
            const r = await consultarApi("/notas_qive/nota", { ...p, chave });
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return { ...r.dados, parametros: p };
        },
        desenhar,
    });
}
