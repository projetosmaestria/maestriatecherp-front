import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi, seloSax } from "./listagem.js";
import { botaoFaturar } from "./faturar.js";

/*
 * Prévia do conhecimento (GET /cte_qive/conhecimento): dados do CT-e, as partes, os valores, o faturamento no Maestria ERP e a
 * conferência antes de faturar (remetente e transportadora como fornecedores, destinatário como
 * cliente), com o XML para baixar.
 */

const MAX_NOTAS = 10;
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");
const ROTULOS_TOMADOR = { remetente: "Remetente", expedidor: "Expedidor", recebedor: "Recebedor", destinatario: "Destinatário", outros: "Outros" };

function parte(titulo, p) {
    if (!p || !p.nome) return "";
    return bloco(titulo, [linha("Nome", escapar(p.nome)), linha("CNPJ/CPF", escapar(p.doc)), linha("Município", escapar([p.municipio, p.uf].filter(Boolean).join("/")))].join(""));
}

function conferencia(c) {
    const itens = c.itens.map((i) => `
        <div class="conferencia-item">
            <i class="fas ${i.ok ? "fa-check-circle" : "fa-times-circle"} mt-1" aria-label="${i.ok ? "Cadastrado" : "Sem cadastro"}"></i>
            <div class="small" style="min-width:0">
                <b>${escapar(i.rotulo)}</b>
                <div class="text-muted">${i.ok ? `${escapar(i.cadastro.codigo)} - ${escapar(i.cadastro.nome)}` : `Não cadastrado (${escapar(i.doc || "sem CNPJ/CPF")})`}</div>
            </div>
        </div>`).join("");
    const situacao = c.pronto
        ? '<div class="alert alert-success py-1 px-2 small mb-2"><i class="fas fa-check mr-1"></i>Pronto para faturar.</div>'
        : `<div class="alert alert-warning py-1 px-2 small mb-2">${c.pendencias.map(escapar).join("<br>")}<br>Cadastre o que falta e confira de novo antes de lançar o frete.</div>`;
    return `${situacao}${itens}`;
}

function desenhar(d) {
    const r = d.resumo;
    const p = d.partes;
    const xml = new URLSearchParams({ ...d.parametros, chave: d.chave });
    const notas = r.notas_transportadas || [];
    const tomador = r.tomador_papel ? `${escapar(ROTULOS_TOMADOR[r.tomador_papel] || "")}${r.tomador ? `: ${escapar(r.tomador)}` : ""}` : "";
    return {
        titulo: `CT-e ${escapar(r.numero)}${r.serie ? ` · série ${escapar(r.serie)}` : ""} ${seloSax(r)}`,
        subtitulo: escapar(r.emitente),
        corpo: [
            bloco("Conhecimento", [
                linha("Emissão", dataBr(r.emissao)), linha("Valor", moeda(r.valor)),
                r.valor_prestacao !== r.valor ? linha("Total da prestação", moeda(r.valor_prestacao)) : "",
                linha("ICMS", r.valor_icms ? moeda(r.valor_icms) : ""), linha("CFOP", escapar(r.cfop)), linha("Natureza", escapar(r.natureza)),
                linha("Tipo", escapar(r.tipo_cte)), linha("Tomador", tomador), linha("Faturamento no Maestria ERP", escapar(r.nota_sax || "Ainda não faturado")),
                linha("Protocolo", escapar(r.protocolo)),
                `<div class="small text-muted mt-1">Chave de acesso</div><div class="small chave-acesso">${escapar(chaveFormatada(d.chave))}</div>`,
            ].join("")),
            bloco("Transporte", [
                linha("Percurso", escapar(r.percurso)), linha("Modal", escapar(r.modal)), linha("Produto predominante", escapar(r.produto_predominante)),
                linha("Valor da carga", r.valor_carga ? moeda(r.valor_carga) : ""),
                notas.length ? `<div class="small text-muted mt-1">NF-e transportada${notas.length === 1 ? "" : "s"}</div>${notas.slice(0, MAX_NOTAS).map((n) => `<div class="small chave-acesso">${escapar(chaveFormatada(n))}</div>`).join("")}${notas.length > MAX_NOTAS ? `<small class="text-muted">e mais ${notas.length - MAX_NOTAS}</small>` : ""}` : "",
            ].join("")),
            parte("Emitente (transportadora)", p.emitente),
            parte("Remetente", p.remetente),
            parte("Destinatário", p.destinatario),
            bloco("Conferência para faturar", conferencia(d.conferencia)),
        ].join(""),
        rodape: `${botaoFaturar(r)} <a href="${base()}/general/qive_transport_documents/xml?${xml}" class="btn ${r.nota_sax ? "btn-primary" : "btn-light border"}"><i class="fas fa-file-code mr-1"></i>Baixar XML</a>`,
    };
}

/** parametros() devolve a consulta atual { empresa, tipo, de, ate, somente_cnpj }. */
export function criarPrevia(parametros) {
    return criarPainelDetalhe({
        chave: "cte_qive",
        carregar: async (chave) => {
            const p = parametros();
            const r = await consultarApi("/cte_qive/conhecimento", { ...p, chave });
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return { ...r.dados, parametros: p };
        },
        desenhar,
    });
}
