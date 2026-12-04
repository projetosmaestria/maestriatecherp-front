import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de locação (contrato de locação da Imobiliária) única do Maestria ERP, no molde de helpers/buscas/cliente.js e
 * fornecedor.js: toda tela que escolhe uma locação usa este módulo, para o modal ser igual em todo lugar e uma
 * mudança aqui valer em todas. API: GET /locacao/ (só as locações das empresas liberadas ao usuário).
 *
 *   buscarLocacao({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal (só as ativas por padrão)
 *   configBuscaLocacao({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemLocacao(r)       cartão do resultado: nº e locatário em destaque, empresa, imóveis, vigência e o selo da situação
 *   nomeLocatario(r)     nome do locatário ou, sem ele, o apelido
 *   textoLocacao(r)      "nº - locatário", o texto gravado no campo da tela
 * params: filtros do /locacao/ ({ situacao: "A" } por padrão — ativas; {} para todas; { filial } para uma empresa).
 * O registro escolhido traz `numero` (número da locação) e `codigo` (o mesmo número no formato das URLs da API).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const SITUACOES = { I: { texto: "Inativa", cor: "secondary" }, C: { texto: "Cancelada", cor: "danger" } };

export const nomeLocatario = (r) => textoValido(r && r.locatario_nome) || textoValido(r && r.locatario_fantasia) || (r && r.locatario ? `Cliente ${r.locatario}` : "");
export const textoLocacao = (r) => `${r.numero} - ${nomeLocatario(r)}`;

export function itemLocacao(r) {
    const fantasia = textoValido(r.locatario_fantasia);
    const nome = nomeLocatario(r);
    const vigencia = [dataBr(r.vigencia_inicial), dataBr(r.vigencia_final)].filter(Boolean).join(" a ");
    return {
        codigo: r.codigo,
        titulo: `Locação ${r.numero} · ${nome}`,
        subtitulo: fantasia && fantasia.toUpperCase() !== nome.toUpperCase() ? fantasia : "",
        detalhes: [
            { icone: "fa-building", texto: textoValido(r.empresa_nome) ? `Empresa ${r.filial} - ${r.empresa_nome}` : "" },
            { icone: "fa-store", texto: textoValido(r.imoveis_texto) ? `Imóveis: ${r.imoveis_texto}` : "" },
            { icone: "fa-calendar-alt", texto: vigencia ? `Vigência ${vigencia}` : "" },
        ],
        selo: SITUACOES[r.situacao] || null,
    };
}

/** Configuração do modal de busca de locação (sem o que fazer ao escolher). */
export function configBuscaLocacao({ titulo = "Selecionar locação", params = { situacao: "A" } } = {}) {
    return {
        titulo,
        endpoint: "/locacao/",
        params,
        placeholder: "Número, locatário (nome, apelido ou documento), imóvel ou empresa",
        // Mais recentes sem busca; ordem alfabética do locatário enquanto busca (lista grande)
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "locatario", ordem: "asc" },
        item: itemLocacao,
    };
}

/** Abre o modal de busca de locação. */
export function buscarLocacao({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaLocacao({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
