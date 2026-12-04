import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Prévia do registro (GET /xkey_marketplace/:cadastro/:id): os campos do formulário e onde o registro é usado, com
 * Alterar e Excluir no rodapé (data-acao-xkm, tratados na tela), conforme as permissões.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function valor(c, r) {
    const v = r[c.chave];
    switch (c.tipo) {
        case "sn": return v === "S" ? "Sim" : "Não";
        case "data": return dataBr(v);
        case "opcao": return escapar((c.opcoes && c.opcoes[v]) || v || "");
        case "referencia": {
            const nome = c.chave === "categoria" ? r.categoria_nome : r.tabela_preco_nome;
            return v ? escapar(`${v} - ${nome || ""}`) : "Nenhuma";
        }
        default: return escapar(v === 0 ? "" : v);
    }
}

export function criarPrevia({ cadastro, tela }) {
    return criarPainelDetalhe({
        chave: `xkm_${cadastro}`,
        carregar: async (codigo) => {
            const r = await consultarApi(`/xkey_marketplace/${cadastro}/${encodeURIComponent(codigo)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => {
            const usos = d.uso ? Object.entries(d.uso).filter(([k]) => !["total", "texto"].includes(k)) : [];
            return {
                titulo: escapar(d.descricao),
                subtitulo: `${escapar(tela.titulo.replace(" MaestriaTech Marketplace", ""))} · código ${escapar(d.codigo)}${d.ativo === "N" ? " · inativo" : ""}`,
                corpo: [
                    bloco("Cadastro", tela.formulario.filter((c) => c.chave !== "descricao").map((c) => linha(c.rotulo, valor(c, d))).join("")),
                    d.uso ? bloco("Uso", usos.length ? `<div class="small">${escapar(d.uso.texto)}</div>` : "") : "",
                ].join(""),
                rodape: [
                    tela.pode.alterar ? `<button type="button" class="btn btn-primary" data-acao-xkm="alterar" data-codigo="${d.codigo}"><i class="fas fa-pen mr-1"></i>Alterar</button>` : "",
                    tela.pode.excluir ? `<button type="button" class="btn btn-light border" data-acao-xkm="excluir" data-codigo="${d.codigo}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : "",
                ].join(""),
            };
        },
    });
}
