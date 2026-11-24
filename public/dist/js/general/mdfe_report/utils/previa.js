import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { seloSituacao, peso, placaUf, dataHora } from "./listagem.js";

/*
 * Prévia do MDF-e (GET /relatorio_mdfe/:id): datas, trajeto, veículo, condutores, valores, documentos transportados e
 * o retorno da SEFAZ. Só leitura: a emissão, a transmissão e o encerramento ficam no gerenciador de MDF-e.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "relatorio_mdfe",
        carregar: async (id) => {
            const r = await consultarApi(`/relatorio_mdfe/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (m) => ({
            titulo: `MDF-e ${escapar(m.numero)} ${seloSituacao(m)}`,
            subtitulo: `${escapar(m.empresa_nome)} · ${escapar(m.ambiente)}`,
            corpo: [
                bloco("Datas", [
                    linha("Emissão", escapar(dataHora(m.emissao, m.hora_emissao))), linha("Transmissão", escapar(dataHora(m.transmissao, m.hora_transmissao))),
                    linha("Encerramento", escapar(dataHora(m.encerramento, m.hora_encerramento)) || '<span class="text-muted">—</span>'),
                    linha("Dias até o encerramento", m.dias === null ? "" : String(m.dias)), linha("Protocolo", escapar(m.protocolo)),
                    m.chave ? `<div class="small text-muted text-break mt-1">Chave ${escapar(m.chave)}</div>` : "",
                ].join("")),
                bloco("Transporte", [
                    linha("Carregamento", escapar([m.uf_carregamento, m.cep_carregamento && `CEP ${m.cep_carregamento}`].filter(Boolean).join(" · "))),
                    linha("Descarregamento", escapar([m.uf_descarregamento, m.cep_descarregamento && `CEP ${m.cep_descarregamento}`].filter(Boolean).join(" · "))),
                    linha("Veículo", escapar(placaUf(m.placa, m.veiculo_uf))), linha("Reboque", escapar(placaUf(m.reboque_placa, m.reboque_uf))),
                ].join("")),
                bloco(`Condutores (${m.condutores.length})`, m.condutores.map((c) => `<div class="small pd-condutor">${escapar(c.nome)}<span class="text-muted">${c.cpf ? ` · CPF ${escapar(c.cpf)}` : ""}${c.cnh ? ` · CNH ${escapar(c.cnh)}` : ""}</span></div>`).join("")),
                bloco("Valores", [linha("Carga", `<b>${moeda(m.valor_carga)}</b>`), linha("Peso bruto", peso(m.peso_bruto))].join("")),
                bloco(`Documentos (${m.documentos.length})`, m.documentos.map((d) => `<div class="pd-linha small"><span>${escapar(d.tipo)} ${escapar([d.serie, d.numero].filter(Boolean).join("-"))}</span><span class="text-muted text-truncate" style="max-width:60%" title="${escapar(d.chave)}">${escapar(d.chave)}</span></div>`).join("")),
                bloco("Retorno da SEFAZ", m.ultimo_motivo ? `<div class="small">${escapar(m.ultimo_motivo)}</div>` : ""),
            ].join(""),
            rodape: "",
        }),
    });
}
