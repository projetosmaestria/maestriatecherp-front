import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de localidade (município do cadastro de Localidades, GET /localidade/) compartilhada do Maestria ERP, no molde de
 * helpers/buscas/cliente.js: toda tela que escolhe uma cidade já cadastrada usa este módulo. Começou nas Cidades do
 * cadastro de projetos.
 *
 *   buscarLocalidade({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaLocalidade({ titulo, params })   só a configuração
 *   itemLocalidade(l) / textoLocalidade(l)       cartão e o texto "Cidade/UF"
 * params: filtros do /localidade/ (ex.: { uf: "SC" }).
 */

export const textoLocalidade = (l) => `${String(l.nome || "").trim()}/${l.uf || ""}`;

export function itemLocalidade(l) {
    return {
        codigo: l.ibge,
        titulo: textoLocalidade(l),
        subtitulo: `IBGE ${l.ibge}`,
        detalhes: [{ icone: "fa-map-marker-alt", texto: l.localidade === "CAPITAL" ? "Capital" : "" }],
    };
}

export function configBuscaLocalidade({ titulo = "Selecionar cidade", params = {} } = {}) {
    return {
        titulo,
        endpoint: "/localidade/",
        params,
        placeholder: "Nome da cidade ou código IBGE",
        // Lista pequena por estado: ordem alfabética
        ordem: { campo: "nome", ordem: "asc" },
        item: itemLocalidade,
    };
}

export function buscarLocalidade({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaLocalidade({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
