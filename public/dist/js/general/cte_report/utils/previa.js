import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { seloSituacao, numeroCte, cidade } from "./listagem.js";

/*
 * Prévia do CT-e (GET /relatorio_cte/:id): dados do conhecimento, participantes, transporte, valores, notas
 * transportadas e o retorno da SEFAZ. Só leitura: a emissão e a transmissão continuam no SAX desktop.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "relatorio_cte",
        carregar: async (id) => {
            const r = await consultarApi(`/relatorio_cte/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (c) => ({
            titulo: `CT-e ${numeroCte(c)} ${seloSituacao(c)}`,
            subtitulo: `${escapar(c.empresa_nome)} · ${c.emissao ? dataBr(c.emissao) : ""}`,
            corpo: [
                bloco("Conhecimento", [
                    linha("Tipo", escapar(c.tipo_nome)), linha("CFOP", escapar(c.cfop)), linha("Transação", escapar(c.transacao)),
                    linha("Origem", c.importado ? "Importado do XML" : "Emitido no Maestria ERP"), linha("Protocolo", escapar(c.protocolo)),
                    c.chave ? `<div class="small text-muted text-break mt-1">Chave ${escapar(c.chave)}</div>` : "",
                ].join("")),
                bloco("Participantes", [
                    linha(`Tomador (${escapar(c.tomador_papel_nome.toLowerCase())})`, `${escapar(c.tomador_nome)}${c.tomador_interno ? ' <span class="badge badge-light border">interno</span>' : ""}`),
                    linha("Remetente", escapar(c.remetente_nome)), linha("Destinatário", escapar(c.destinatario_nome)), linha("Emitente", escapar(c.emitente_nome)),
                ].join("")),
                bloco("Transporte", [
                    linha("Modal", escapar(c.modal_nome)), linha("Serviço", escapar(c.servico_nome)),
                    linha("Início", escapar(cidade(c.municipio_inicio_nome, c.uf_inicio))), linha("Término", escapar(cidade(c.municipio_fim_nome, c.uf_fim))),
                    linha("Produto predominante", escapar(c.produto_predominante)), linha("Motorista", escapar(c.motorista)),
                    linha("Veículo", escapar([c.placa, c.renavan ? `Renavan ${c.renavan}` : ""].filter(Boolean).join(" · "))),
                ].join("")),
                bloco("Valores", [
                    linha("Prestação de serviço", `<b>${moeda(c.total_prestacao)}</b>`), linha("A receber", moeda(c.total_receber)), linha("Carga", moeda(c.total_carga)),
                ].join("")),
                bloco(`Notas transportadas (${c.notas.length})`, c.notas.map((n) => `<div class="pd-linha small"><span>${escapar(n.tipo)} ${escapar(n.numero)}${n.emissor ? ` <span class="text-muted">${escapar(n.emissor)}</span>` : ""}</span><span>${n.total ? moeda(n.total) : ""}</span></div>`).join("")),
                bloco("Retorno da SEFAZ", c.ultimo_motivo ? `<div class="small">${escapar(c.ultimo_motivo)}</div>` : ""),
                bloco("Observações", c.observacao ? `<div class="small" style="white-space:pre-line">${escapar(c.observacao)}</div>` : ""),
            ].join(""),
            rodape: "",
        }),
    });
}
