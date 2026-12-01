import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/*
 * Prévia da expedição na listagem (GET /expedicoes/:id): entrega, totais e as notas na ordem de entrega (a grid
 * "Notas Fiscais" de baixo do desktop), sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
export const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") + (String(v).length > 10 ? ` ${String(v).slice(11, 16)}` : "") : "");
const MAX_NOTAS = 12;

function desenhar(d) {
    registros.set(String(d.codigo), d);
    const notas = d.notas.slice(0, MAX_NOTAS).map((n) => `<div>${n.sequencia ? `<span class="text-muted">${n.sequencia}.</span> ` : ""}<b>${escapar(n.numero)}</b> ${escapar(n.cliente)} · ${moeda(n.total)}
        <span class="text-muted">· ${escapar(n.texto_situacao_nfe)}</span></div>`).join("");
    const resto = d.notas.length > MAX_NOTAS ? `<small class="text-muted">e mais ${d.notas.length - MAX_NOTAS}</small>` : "";
    return {
        titulo: `Expedição ${escapar(d.codigo)} ${seloSituacao(d)}`,
        subtitulo: escapar(d.texto_responsavel),
        corpo: [
            bloco("Entrega", [
                linha("Transportadora", escapar(d.texto_transportadora)), linha("Veículo", escapar(d.texto_veiculo)), linha("Vendedor", escapar(d.texto_vendedor)),
                linha("Cadastro", dataBr(d.cadastro)),
            ].join("")),
            bloco("Totais", [linha("Notas", d.qtd_notas), linha("Total", moeda(d.total)), linha("Peso líquido", `${num(d.peso)} kg`)].join("")),
            bloco("Notas na ordem de entrega", notas ? `<div class="small">${notas}${resto}</div>` : '<span class="text-muted">Nenhuma nota na expedição.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/expeditions/view/${d.codigo}`, rotuloAbrir: "Abrir expedição",
            editar: d.acoes.includes("alterar") ? linkPermitido(`${base()}/general/expeditions/edit/${d.codigo}`, "alterar") : "", menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "expedicoes",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/expedicoes/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
