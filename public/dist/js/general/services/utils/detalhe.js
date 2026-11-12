import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia do serviço na listagem (GET /servico_cadastro/:id): classificação, valores e onde ele é usado. */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const n = (v) => (Number(v) || 0).toLocaleString("pt-BR");

// Rótulos dos usos (a API devolve a quantidade de cada um)
const USOS = [
    ["notas", "Notas fiscais"], ["orcamentos", "Orçamentos de venda"], ["compras", "Pedidos de compra"], ["cotacoes", "Cotações de compra"],
    ["solicitacoes", "Solicitações de serviço"], ["ordens_servico", "Ordens de serviço"], ["produtos", "Produtos (estrutura)"], ["grades", "Grades (estrutura)"],
    ["padronizados", "Padronizados"], ["condicoes", "Condições de orçamento"], ["espelho", "Espelho de notas"], ["fornecedores", "Fornecedores vinculados"],
];

/** Texto do uso (prévia e tela). */
export function htmlUso(d) {
    const itens = USOS.filter(([k]) => d.uso[k]).map(([k, t]) => linha(t, n(d.uso[k]))).join("");
    if (!d.uso.texto) {
        return `${itens}<p class="mb-0 small${itens ? " mt-2" : ""}">Sem movimento: pode ser excluído${d.uso.fornecedores ? " (os fornecedores vinculados saem junto)" : ""}.</p>`;
    }
    return `${itens}<p class="small mt-2 mb-0">Com movimento: não pode ser excluído. Para tirá-lo de uso, inative-o.</p>`;
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const oficina = d.modelo ? linha("Modelo", escapar(`${d.modelo_nome}${d.marca_nome ? ` (${d.marca_nome})` : ""}`)) : "";
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Serviço ${d.codigo} · ${seloSituacao(d.ativo)}`,
        corpo: [
            bloco("Serviço", [linha("Grupo", escapar(d.grupo ? `${d.grupo} - ${d.grupo_nome}` : "—")), linha("Tipo", escapar(d.tipo_servico_nome || "—")), oficina,
                d.outro_codigo ? linha("Outro código", escapar(d.outro_codigo)) : "", linha("Cadastro", dataBr(d.cadastro) || "—")].join("")),
            bloco("Valores", [linha("Preço de venda", moeda(d.valor)), linha("Custo médio", moeda(d.custo_medio)), linha("Último custo", moeda(d.ultimo_custo)),
                linha("Garantia", d.garantia ? `${d.garantia} ${d.garantia === 1 ? "mês" : "meses"}` : "—")].join("")),
            bloco("Uso", htmlUso(d)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/services/view/${d.codigo}`, rotuloAbrir: "Abrir serviço",
            editar: linkPermitido(`${base()}/general/services/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "servicos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/servico_cadastro/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
