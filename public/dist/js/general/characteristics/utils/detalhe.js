import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloTipo, selosCalculo } from "./listagem.js";

/*
 * Prévia da característica na listagem e o bloco "Uso" da tela (GET /caracteristica_cadastro/:id): onde ela tem
 * valor, se entra no cálculo de peso/volume e alguns produtos de exemplo.
 */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const qtd = (n) => (Number(n) || 0).toLocaleString("pt-BR");

/** Texto do uso (prévia e tela). */
export function htmlUso(d) {
    const u = d.uso;
    const total = u.produtos + u.padronizados + u.orcamentos;
    const calculo = d.calculo.peso || d.calculo.volume
        ? `<p class="small mb-2">${selosCalculo(d.calculo)} Entra no cálculo ${[d.calculo.peso && "do peso", d.calculo.volume && "do volume"].filter(Boolean).join(" e ")} dos produtos (Parâmetros do sistema).</p>` : "";
    const textos = d.tipo === "TEXTO" && u.texto_produtos + u.texto_padronizados
        ? `<p class="small text-muted mb-2">${qtd(u.texto_produtos + u.texto_padronizados)} valor(es) não são números: para trocar o tipo para numérico, corrija-os antes.</p>` : "";
    const exemplos = d.exemplos.length
        ? `<div class="small text-muted mt-2 mb-1">Alguns produtos:</div><div class="pd-exemplos">${d.exemplos.map((e) => linha(`<span class="pd-produto">${escapar(`${e.codigo} - ${e.descricao}`)}</span>`, `${escapar(e.valor)} ${escapar(d.unidade)}`)).join("")}</div>` : "";
    return `${calculo}
        ${linha("Produtos", qtd(u.produtos))}${linha("Padronizados", qtd(u.padronizados))}${linha("Orçamentos/pedidos", qtd(u.orcamentos))}
        ${textos}${exemplos}
        <p class="small mb-0 mt-2">${total || d.calculo.peso || d.calculo.volume ? "Em uso: não pode ser excluída." : "Sem uso: pode ser excluída."}</p>`;
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Característica ${d.codigo} · ${escapar(d.unidade)} · ${seloTipo(d.tipo)}`,
        corpo: [
            bloco("Característica", [linha("Descrição reduzida", escapar(d.descricao_reduzida || "—")), linha("Unidade", escapar(d.unidade)), linha("Tipo", seloTipo(d.tipo))].join("")),
            bloco("Uso", htmlUso(d)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/characteristics/view/${d.codigo}`, rotuloAbrir: "Abrir característica",
            editar: linkPermitido(`${base()}/general/characteristics/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "caracteristicas",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/caracteristica_cadastro/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
