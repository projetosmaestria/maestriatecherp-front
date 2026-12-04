import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Buscas dos vínculos das alçadas (mesmas configurações usadas em Tipos de pagamento, Contas a pagar e Agrupar títulos).
 * Campo de busca: <input id="X_texto" readonly> + <input type="hidden" id="X"> + botão [data-buscar="X"][data-busca="tipo"].
 * Vínculo vazio grava 0 ("todas"/"todos").
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const codigoNome = (codigo, nome) => (codigo ? `${codigo} - ${textoValido(nome) || "(sem nome)"}` : "");

const itemEmpresa = (r) => {
    const fantasia = textoValido(r.nome_fantasia || r.nome_reduz);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao || `Empresa ${r.codigo}`,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: r.cnpj || "" },
            { icone: "fa-map-marker-alt", texto: [r.cidade, r.uf || r.estado].filter(Boolean).join(" - ") },
        ],
    };
};

export const BUSCAS = {
    filial: {
        titulo: "Empresa", endpoint: "/empresa/", params: { situacao: "A" }, placeholder: "Código, nome, razão social ou CNPJ",
        ordem: { campo: "codigo", ordem: "asc" }, item: itemEmpresa,
        valor: (r) => r.codigo, texto: (r) => codigoNome(r.codigo, r.nome_fantasia || r.nome_reduz || r.razao_social),
    },
    plano_id: {
        titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo, titulo: r.nome, subtitulo: r.cod_contabil || "",
            selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
        }),
        valor: (r) => r.codigo, texto: (r) => codigoNome(r.codigo, r.nome),
    },
    centro_custo_id: {
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        valor: (r) => r.codigo, texto: (r) => codigoNome(r.codigo, r.nome),
    },
    projeto_id: {
        titulo: "Projeto (obra)", endpoint: "/projeto/", params: { ativo: "S" }, placeholder: "Descrição do projeto",
        ordem: { campo: "id_projeto", ordem: "desc" }, item: (r) => ({ codigo: r.id_projeto, titulo: r.descricao }),
        valor: (r) => r.id_projeto, texto: (r) => codigoNome(r.id_projeto, r.descricao),
    },
    // Busca de colaborador compartilhada do Maestria ERP (helpers/buscas/colaborador.js)
    usuario: { ...configBuscaColaborador({ titulo: "Usuário" }), valor: (r) => r.codigo, texto: textoColaborador },
};

/** Texto do campo a partir do registro salvo (mesmo formato "código - nome" da busca). */
export const textoVinculo = (codigo, nome) => (Number(codigo) ? codigoNome(codigo, nome) : "");

/** Liga os campos [data-buscar] de um container às buscas; aoMudar() roda depois de escolher ou limpar. */
export function ligarBuscas($container, aoMudar = () => {}) {
    $container.on("click", "[data-buscar]", function (e) {
        if ($(this).is("[readonly]:disabled, :disabled")) return;
        e.preventDefault();
        const id = $(this).data("buscar");
        const config = BUSCAS[$(this).data("busca")];
        if (!config) return;
        const { valor, texto, ...busca } = config;
        abrirBusca({
            ...busca,
            aoSelecionar: (r) => { $(`#${id}`).val(valor(r)); $(`#${id}_texto`).val(texto(r)); aoMudar(id); },
            aoLimpar: () => { $(`#${id}`).val(0); $(`#${id}_texto`).val(""); aoMudar(id); },
            temValor: () => Number($(`#${id}`).val()) > 0,
        });
    });
}
