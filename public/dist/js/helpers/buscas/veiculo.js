import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de veículo compartilhada do Maestria ERP (cadastro de veículos, GET /veiculos), no molde de helpers/buscas/cliente.js:
 * toda tela que escolhe um veículo cadastrado usa este módulo. Começou no cadastro de MDF-e (veículo e reboque).
 *
 *   buscarVeiculo({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaVeiculo({ titulo, params })   só a configuração
 *   itemVeiculo(v) / textoVeiculo(v)          cartão e o texto "placa - modelo" gravado no campo
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const descricao = (v) => [textoValido(v.modelo && v.modelo.descricao), textoValido(v.marca && v.marca.descricao)].filter(Boolean).join(" · ");
export const textoVeiculo = (v) => [textoValido(v.placa), textoValido(v.modelo && v.modelo.descricao)].filter(Boolean).join(" - ");

export function itemVeiculo(v) {
    return {
        codigo: v.codigo,
        titulo: [textoValido(v.placa) || `Veículo ${v.codigo}`, v.uf_placa].filter(Boolean).join(" / "),
        subtitulo: descricao(v),
        detalhes: [
            { icone: "fa-hashtag", texto: textoValido(v.frota) ? `frota ${v.frota}` : "" },
            { icone: "fa-calendar-alt", texto: textoValido(v.ano) },
            { icone: "fa-id-card", texto: textoValido(v.renavam) ? `RENAVAM ${v.renavam}` : "" },
            { icone: "fa-trailer", texto: textoValido(v.reboque_placa) ? `reboque ${v.reboque_placa}` : "" },
        ],
    };
}

export function configBuscaVeiculo({ titulo = "Selecionar veículo", params = {} } = {}) {
    return {
        titulo,
        endpoint: "/veiculos",
        params,
        placeholder: "Placa, frota, modelo ou cliente",
        ordem: { campo: "placa", ordem: "asc" },
        item: itemVeiculo,
    };
}

export function buscarVeiculo({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaVeiculo({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
