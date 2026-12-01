import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi, seloNota } from "./listagem.js";

/*
 * Prévia da nota de serviço (GET /nfse_qive/nota): dados da NFS-e, prestador, tomador, intermediário e o serviço, com
 * o XML original e, quando a Qive manda, o XML no padrão ABRASF.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const pessoa = (nome, doc) => [linha("Nome", escapar(nome)), linha("CNPJ/CPF", escapar(doc))].join("");
const LAYOUTS = { nacional: "Padrão nacional", abrasf: "ABRASF", desconhecido: "Não reconhecido" };
const AVISO_NAO_LIDA = '<div class="alert alert-warning py-1 px-2 small mb-2">O XML desta nota não está no padrão nacional nem no ABRASF, por isso os dados não aparecem aqui. Baixe o XML para ver a nota.</div>';

function desenhar(d) {
    const r = d.resumo;
    const lida = r.layout !== "desconhecido";
    const link = (formato) => `${base()}/general/qive_service_invoices/xml?${new URLSearchParams({ ...d.parametros, id: d.id, ...(formato ? { formato } : {}) })}`;
    return {
        titulo: `NFS-e ${escapar(r.numero || "sem número")}${seloNota(r)}`,
        subtitulo: escapar(r.prestador),
        corpo: (lida ? "" : AVISO_NAO_LIDA) + [
            bloco("Nota", [
                linha("Emissão", dataBr(r.emissao)), linha("Competência", dataBr(r.competencia)), linha("Município", escapar(r.municipio)),
                linha("Código de verificação", escapar(r.codigo_verificacao)), linha("Layout do XML", LAYOUTS[r.layout] || ""),
                r.chave_nfse ? `<div class="small text-muted mt-1">Chave da NFS-e</div><div class="small id-qive">${escapar(r.chave_nfse)}</div>` : "",
                `<div class="small text-muted mt-1">Id na Qive</div><div class="small id-qive">${escapar(d.id)}</div>`,
            ].join("")),
            bloco("Valores", lida ? [
                linha("Serviços", moeda(r.valor)), linha("ISS", moeda(r.valor_iss)), linha("ISS retido", r.iss_retido ? "Sim" : "Não"), linha("Valor líquido", moeda(r.valor_liquido)),
            ].join("") : ""),
            bloco("Prestador", pessoa(r.prestador, r.prestador_doc)),
            bloco("Tomador", pessoa(r.tomador, r.tomador_doc)),
            bloco("Intermediário", pessoa(r.intermediario, r.intermediario_doc)),
            bloco("Serviço", [linha("Item / código", escapar(r.item_servico)), r.discriminacao ? `<div class="small discriminacao mt-1">${escapar(r.discriminacao)}</div>` : ""].join("")),
        ].join(""),
        rodape: [
            d.tem_xml ? `<a href="${link()}" class="btn btn-primary"><i class="fas fa-file-code mr-1"></i>Baixar XML</a>` : "",
            d.tem_xml_abrasf ? `<a href="${link("abrasf")}" class="btn btn-light border" title="O mesmo XML convertido pela Qive para o padrão ABRASF"><i class="fas fa-file-code mr-1"></i>XML ABRASF</a>` : "",
        ].join(""),
    };
}

/** parametros() devolve os filtros da consulta atual (empresa, tipo, período e "Apenas CNPJ"). */
export function criarPrevia(parametros) {
    return criarPainelDetalhe({
        chave: "nfse_qive",
        carregar: async (id) => {
            const p = parametros();
            const r = await consultarApi("/nfse_qive/nota", { ...p, id });
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return { ...r.dados, parametros: p };
        },
        desenhar,
    });
}
