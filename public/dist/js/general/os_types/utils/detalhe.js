import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, selosExigencias } from "./listagem.js";

/* Prévia do tipo de OS na listagem (GET /tipo_os_cadastro/:id): exigências, lista de status e uso em OS. */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
export const corStatus = (s) => (s.cor ? `<span class="cor-status" style="background:${escapar(s.cor)}"></span>` : "");
const qtd = (n) => (Number(n) || 0).toLocaleString("pt-BR");

/** Texto do uso (prévia e tela). */
export const htmlUso = (d) => `<p class="mb-0 small">${d.uso.os
    ? `Usado em <b>${qtd(d.uso.os)}</b> ordem(ns) de serviço: não pode ser excluído.`
    : "Ainda não foi usado em ordens de serviço: pode ser excluído."}</p>`;

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const sn = (v) => (v === "S" ? "Sim" : "Não");
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Tipo de OS ${d.codigo} ${selosExigencias(d)}`,
        corpo: [
            bloco("Exigências", [linha("Exigir laudo", sn(d.exigir_laudo)), linha("Exigir status", sn(d.exigir_status))].join("")),
            d.status.length ? bloco(`Status (${d.status.length})`, d.status.map((s) => linha(`${s.item}. ${corStatus(s)}${escapar(s.descricao)}`, s.obrigatorio === "S" ? "Obrigatório" : "")).join("")) : "",
            bloco("Uso", htmlUso(d)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/os_types/view/${d.codigo}`, rotuloAbrir: "Abrir tipo de OS",
            editar: linkPermitido(`${base()}/general/os_types/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "tipos_os",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/tipo_os_cadastro/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
