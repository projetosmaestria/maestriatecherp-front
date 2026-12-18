import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros } from "./listagem.js";

/*
 * Prévia do tipo de veículo na listagem (GET /tipo_veiculos/:id): valor por km, uso e os veículos com o tipo, sem
 * sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const u = d.uso;
    const veiculos = d.veiculos.map((v) => `<div class="small">${escapar(v.placa || `Veículo ${v.codigo}`)}${v.detalhe ? ` <span class="text-muted">· ${escapar(v.detalhe)}</span>` : ""}</div>`).join("");
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Tipo ${d.codigo}${d.tem_valor_km ? ` · ${moeda(d.valor_km)} por km` : ""}${d.tem_ativo && d.ativo === "N" ? " · Inativo" : ""}`,
        corpo: [
            bloco("Uso", [
                linha("Veículos", String(u.veiculos)), linha("Previsões de viagem de orçamento", String(u.previsoes)), linha("Produtos com carga para o tipo", String(u.cargas)),
            ].join("")),
            veiculos ? bloco("Veículos com o tipo", veiculos + (u.veiculos > d.veiculos.length ? `<div class="small text-muted">e mais ${u.veiculos - d.veiculos.length}</div>` : "")) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/vehicle_types/view/${d.codigo}`, rotuloAbrir: "Abrir tipo",
            editar: linkPermitido(`${base()}/general/vehicle_types/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "tipos_veiculo",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/tipo_veiculos/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
