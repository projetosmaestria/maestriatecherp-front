import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/*
 * Prévia do mapa na listagem (GET /mapa_carga/:id): entrega, totais e os pedidos na ordem de entrega, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
export const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") + (String(v).length > 10 ? ` ${String(v).slice(11, 16)}` : "") : "");
const MAX_PEDIDOS = 12;

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const pedidos = d.pedidos.slice(0, MAX_PEDIDOS).map((p) => `<div>${p.sequencia ? `<span class="text-muted">${p.sequencia}.</span> ` : ""}<b>${escapar(p.codigo)}</b> ${escapar(p.cliente)} · ${moeda(p.total)}</div>`).join("");
    const resto = d.pedidos.length > MAX_PEDIDOS ? `<small class="text-muted">e mais ${d.pedidos.length - MAX_PEDIDOS}</small>` : "";
    return {
        titulo: `Mapa ${escapar(d.codigo)} ${seloSituacao(d)}`,
        subtitulo: escapar(d.texto_responsavel),
        corpo: [
            bloco("Entrega", [
                linha("Transportadora", escapar(d.texto_transportadora)), linha("Veículo", escapar(d.texto_veiculo)), linha("Vendedor", escapar(d.texto_vendedor)),
                linha("Cadastro", dataBr(d.cadastro)), linha("Observação", escapar(d.observacao)),
            ].join("")),
            bloco("Totais", [
                linha("Pedidos", d.qtd_pedidos), linha("Total", moeda(d.total)), linha("Peso líquido", `${num(d.peso)} kg`), linha("Volume", num(d.volume)),
            ].join("")),
            bloco("Pedidos na ordem de entrega", pedidos ? `<div class="small">${pedidos}${resto}</div>` : '<span class="text-muted">Nenhum pedido no mapa.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/load_maps/view/${d.codigo}`, rotuloAbrir: "Abrir mapa",
            editar: d.acoes.includes("alterar") ? linkPermitido(`${base()}/general/load_maps/edit/${d.codigo}`, "alterar") : "", menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "mapas_carga",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/mapa_carga/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
