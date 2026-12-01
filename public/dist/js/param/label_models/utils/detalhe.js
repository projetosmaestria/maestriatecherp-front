import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { svgEtiqueta, ajustarTextos, exemplosDoCatalogo } from "./desenho.js";
import { menuModelo } from "./acoes.js";
import { ORIGENS, UNIDADES, selos } from "./listagem.js";

/*
 * Prévia do modelo na listagem: miniatura da etiqueta com os dados de exemplo da origem, mídia, quantidade, empresa,
 * uso (emissões) e o rodapé "Abrir", "Editar" e "Mais ações".
 */

const mm = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const catalogos = {};

async function catalogo(origem) {
    if (!catalogos[origem]) {
        const r = await api_requisicao("GET", `/etiquetas/catalogo/${origem}`);
        catalogos[origem] = r.ok ? r.dados : { grupos: [] };
    }
    return catalogos[origem];
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

export function criarPreviaModelo() {
    return criarPainelDetalhe({
        chave: "modelos_etiqueta",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/etiquetas/modelos/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return { modelo: r.dados, valores: exemplosDoCatalogo(await catalogo(r.dados.origem)) };
        },
        desenhar: ({ modelo: m, valores }) => {
            const midia = m.midia;
            setTimeout(() => document.querySelectorAll(".painel-detalhe .et-miniatura").forEach(ajustarTextos), 50);
            const editar = m.sistema === "S" ? "" : linkPermitido(`${base()}/param/label_models/edit/${m.id}`, "alterar");
            return {
                titulo: `${escapar(m.nome)}`,
                subtitulo: `${selos(m)} <span class="ml-1">${escapar(ORIGENS[m.origem] || m.origem)}</span>`,
                corpo: `
                    <div class="text-center my-2" style="background:#eef1f4;border-radius:8px;padding:12px">
                        <div style="max-width:${midia.etiqueta.largura >= midia.etiqueta.altura ? "100%" : "70%"};margin:0 auto">${svgEtiqueta(midia, m.layout, valores, { classe: "et-miniatura" })}</div>
                        <div class="grid-subtitulo mt-1">Com dados de exemplo · o PDF real sai em "Pré-visualizar PDF"</div>
                    </div>
                    ${m.descricao ? `<p class="small mb-2">${escapar(m.descricao)}</p>` : ""}
                    <div class="pd-secao"><h3>Mídia</h3>
                    ${linha("Gabarito", escapar(m.gabarito_nome))}
                    ${linha("Etiqueta", `${mm(midia.etiqueta.largura)} × ${mm(midia.etiqueta.altura)} mm`)}
                    ${linha("Papel", `${midia.tipo === "rolo" ? "Rolo" : "Folha"} ${mm(midia.papel.largura)} × ${mm(midia.papel.altura)} mm${midia.colunas * midia.linhas > 1 ? ` · ${midia.colunas} × ${midia.linhas} etiquetas` : ""}`)}
                    ${m.ajuste_x || m.ajuste_y ? linha("Ajuste X/Y", `${mm(m.ajuste_x)} / ${mm(m.ajuste_y)} mm`) : ""}</div>
                    <div class="pd-secao"><h3>Geração</h3>
                    ${linha("Quantidade", escapar(UNIDADES[m.unidade] || m.unidade) + (m.volumes_produto === "S" ? " × volumes do produto" : ""))}
                    ${linha("Empresa", m.filial ? `${escapar(m.filial)} - ${escapar(m.filial_nome || "")}` : "Todas")}
                    ${linha("Elementos", String((m.layout.elementos || []).length))}</div>
                    <div class="pd-secao"><h3>Uso</h3>
                    ${linha("Emissões", m.emissoes ? Number(m.emissoes).toLocaleString("pt-BR") : "Nenhuma")}
                    ${m.data_alteracao ? linha("Alterado em", escapar(dataBr(m.data_alteracao))) : ""}</div>`,
                rodape: rodapePrevia({ abrir: `${base()}/param/label_models/view/${m.id}`, rotuloAbrir: "Abrir modelo", editar, menu: menuModelo(m) }),
            };
        },
    });
}
