import { abrirBusca } from "./modal_busca.js";

/*
 * Campo "Código no ProJuris" dos cadastros (aba ProJuris do desktop), marcação em app/Views/includes/campo_projuris.php.
 * Como no desktop, o campo só aparece quando alguma empresa (liberada ao usuário) tem a integração com o ProJuris
 * ligada (GET /projuris/ativa). A lupa abre a lista do ProJuris (GET /projuris/cadastros/:lista, paginada pela API)
 * no modal de busca padrão, com o nome e o código do ProJuris.
 *
 *   iniciarCampoProjuris({ lista: "contas", modo, aoAlterar })     lista: contas | planos | usuarios | tipos_pagamento | unidades (+ nivel)
 *   preencherProjuris(valor)                                         ao carregar o registro
 *   valorProjuris()                                                  undefined com o campo oculto (a API mantém o que está gravado)
 */

const LISTAS = {
    contas: { titulo: "Conta no ProJuris", ajuda: "Conta do ProJuris equivalente a esta conta. Com a integração ligada, os títulos e as baixas usam este código." },
    planos: { titulo: "Plano de contas no ProJuris", ajuda: "Plano de contas do ProJuris equivalente a este plano financeiro. Os títulos importados do ProJuris com este plano recebem este plano financeiro." },
    usuarios: { titulo: "Usuário no ProJuris", ajuda: "Usuário do ProJuris que corresponde a este colaborador. Os títulos importados com este responsável ficam com este colaborador como vendedor." },
    tipos_pagamento: { titulo: "Tipo de pagamento no ProJuris", ajuda: "Tipo de pagamento do ProJuris (Boleto, Pix, Cartão...). Junto com a conta, define o tipo de recebimento dos títulos importados e das baixas enviadas." },
    unidades: {
        titulo: "Unidade no ProJuris",
        ajuda: "Unidade organizacional do ProJuris ligada a este cadastro. A sincronização com o ProJuris cria e atualiza estes vínculos; altere só para corrigir.",
    },
    clientes: { titulo: "", ajuda: "Código da pessoa no ProJuris. A sincronização com o ProJuris cria e atualiza este vínculo; altere só para corrigir um cliente ligado à pessoa errada." },
};
const NIVEIS = { 1: "Centro de custo no ProJuris", 2: "Projeto no ProJuris", 3: "Atividade no ProJuris" };

let consulta = null;
let ativo = false;
let config = null;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Alguma empresa liberada ao usuário tem a integração com o ProJuris ligada? (uma consulta por página) */
export async function integracaoAtiva() {
    if (!consulta) {
        consulta = fetch(api_url + "/projuris/ativa", { headers })
            .then((r) => (r.ok ? r.json() : { ativa: false }))
            .then((d) => !!(d && d.ativa))
            .catch(() => false);
    }
    return consulta;
}

function mostrarNome(nome, aviso = false) {
    $("#projuris_nome").html(!nome ? "" : aviso
        ? `<span class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(nome)}</span>`
        : `<i class="fas fa-link mr-1"></i>${escapar(nome)}`);
}

// Nome do código gravado (lista do ProJuris guardada 10 min pela API); sem resposta, fica só o código.
// O texto só muda quando a resposta chega (sem esvaziar antes): mudar a altura no blur desloca o botão clicado.
let ultimoBuscado = null;
async function buscarNome() {
    const codigo = String($("#projuris_id").val() || "").trim();
    if (codigo === ultimoBuscado) return;
    ultimoBuscado = codigo;
    if (!codigo || !config || config.lista === "clientes") { mostrarNome(""); return; }
    try {
        const params = new URLSearchParams({ texto: codigo, limit: 500, ...(config.nivel ? { nivel: config.nivel } : {}) });
        const r = await fetch(`${api_url}/projuris/cadastros/${config.lista}?${params}`, { headers });
        if (String($("#projuris_id").val() || "").trim() !== codigo) return;
        if (!r.ok) { mostrarNome(""); return; }
        const d = await r.json();
        const item = (d.data || []).find((x) => String(x.codigo).toUpperCase() === codigo.toUpperCase());
        if (item) mostrarNome(item.nome + (item.detalhe ? ` (${item.detalhe})` : ""));
        else mostrarNome("Código não encontrado na lista do ProJuris", true);
    } catch (e) { mostrarNome(""); }
}

function definir(valor, nome) {
    $("#projuris_id").val(valor || "").removeClass("is-invalid").trigger("change");
    ultimoBuscado = String(valor || "");
    mostrarNome(valor ? nome : "");
    if (config && config.aoAlterar) config.aoAlterar();
}

function abrir() {
    const def = LISTAS[config.lista];
    abrirBusca({
        titulo: (config.nivel && NIVEIS[config.nivel]) || def.titulo,
        endpoint: `/projuris/cadastros/${config.lista}`,
        params: config.nivel ? { nivel: config.nivel } : {},
        placeholder: "Nome ou código no ProJuris",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe || "" }),
        aoSelecionar: (r) => definir(r.codigo, r.nome + (r.detalhe ? ` (${r.detalhe})` : "")),
        aoLimpar: () => definir("", ""),
        temValor: () => !!String($("#projuris_id").val() || "").trim(),
    });
}

/** Mostra o campo se a integração estiver ligada e prepara a busca. Devolve se ficou visível. */
export async function iniciarCampoProjuris({ lista, nivel = 0, modo = "view", aoAlterar = null }) {
    config = { lista, nivel, aoAlterar };
    ativo = await integracaoAtiva();
    if (!ativo) return false;
    const def = LISTAS[lista] || LISTAS.contas;
    $("#projuris_ajuda").text(def.ajuda);
    $("#card_projuris").prop("hidden", false);
    if (lista === "clientes") $("#projuris_buscar").remove();
    if (modo !== "view") {
        $("#projuris_buscar").on("click", abrir);
        $("#projuris_limpar").on("click", () => definir("", ""));
        $("#projuris_id").on("change", function () {
            if (lista === "tipos_pagamento") $(this).val(String($(this).val() || "").trim().toUpperCase());
        });
        $("#projuris_id").on("blur", buscarNome);
    }
    buscarNome();
    return true;
}

export function preencherProjuris(valor) {
    $("#projuris_id").val(valor === null || valor === undefined || String(valor) === "0" ? "" : String(valor).trim());
    if (ativo) buscarNome();
}

/** Valor para gravar; undefined quando o campo não aparece (a API mantém o código gravado). */
export function valorProjuris() {
    if (!ativo || $("#card_projuris").prop("hidden")) return undefined;
    return String($("#projuris_id").val() || "").trim();
}

/** Para a validação da tela: problema de formato ou "". */
export function problemaProjuris() {
    const v = valorProjuris();
    if (!v || !config) return "";
    if (config.lista === "tipos_pagamento") return "";
    return /^\d{1,10}$/.test(v) ? "" : "Código no ProJuris: só números";
}
