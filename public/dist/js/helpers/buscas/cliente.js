import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de cliente única do Maestria ERP: toda tela que escolhe um cliente usa este módulo, para o modal ser igual em
 * todo lugar (mesmo título, mesmos detalhes no cartão, mesma ordem) e uma mudança aqui valer em todas as telas.
 *
 *   buscarCliente({ titulo, aoSelecionar, aoLimpar, temValor, params, aoEditar })   abre o modal (ativos por padrão)
 *   configBuscaCliente({ titulo, params, aoEditar })   só a configuração, para telas que já têm um "campo de busca" próprio
 *                                            (ex.: { ...configBuscaCliente(), ...campo("cliente_id", ...) })
 *   itemCliente(r)       cartão do resultado (fantasia em destaque, razão social abaixo, CPF/CNPJ, cidade/UF e telefone)
 *   nomeCliente(r)       razão social ou, sem ela, o nome fantasia
 *   textoCliente(r)      "código - nome", o texto gravado no campo da tela
 * aoEditar(r) (opcional): botão "Alterar cadastro do cliente" em cada cartão, sem escolher o cliente (lançamento de
 * orçamento/pedido, que edita o cadastro num modal sem sair da tela).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

/** CPF ou CNPJ formatado (o cadastro antigo guarda com ou sem pontuação). */
export function documento(doc) {
    const d = String(doc ?? "").replace(/\D/g, "");
    if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    return textoValido(doc);
}

export const nomeCliente = (r) => textoValido(r && r.nome) || textoValido(r && r.apelido) || (r && r.codigo ? `Cliente ${r.codigo}` : "");
export const textoCliente = (r) => `${r.codigo} - ${nomeCliente(r)}`;

// Nome fantasia em destaque e a razão social abaixo (padrão de telas do CLAUDE.md)
export function itemCliente(r) {
    const razao = textoValido(r.nome);
    const fantasia = textoValido(r.apelido);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao,
        subtitulo: fantasia && razao && fantasia.toUpperCase() !== razao.toUpperCase() ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.doc || r.cpf) },
            { icone: "fa-map-marker-alt", texto: [textoValido(r.cidade), textoValido(r.estado)].filter(Boolean).join(" - ") },
            { icone: "fa-phone-alt", texto: textoValido(r.celular) || textoValido(r.telefone) },
        ],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

/** Configuração do modal de busca de cliente (sem o que fazer ao escolher). */
export function configBuscaCliente({ titulo = "Selecionar cliente", params = { ativo: "S" }, aoEditar = null } = {}) {
    return {
        ...(aoEditar ? { acaoItem: { icone: "fa-pen", titulo: "Alterar cadastro do cliente", aoClicar: aoEditar } } : {}),
        titulo,
        endpoint: "/cliente/",
        params,
        placeholder: "Nome, apelido, CPF/CNPJ, cidade ou código",
        // Mais recentes sem busca; ordem alfabética enquanto busca (padrão dos modais de listas grandes)
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome", ordem: "asc" },
        item: itemCliente,
    };
}

/** Abre o modal de busca de cliente. */
export function buscarCliente({ titulo, params, aoSelecionar, aoLimpar, temValor, aoEditar } = {}) {
    return abrirBusca({ ...configBuscaCliente({ titulo, params, aoEditar }), aoSelecionar, aoLimpar, temValor });
}
