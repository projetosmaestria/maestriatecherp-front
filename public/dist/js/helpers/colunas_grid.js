import { api_get } from "./api/get.js";
import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * Colunas configuráveis das grids de listagem: cada usuário escolhe quais colunas exibir (dentre as possíveis da
 * tela) e a ordem; "Restaurar padrão" volta às colunas padrão. Catálogo e preferência vêm de GET /grid_preferencia/:tela.
 *
 * const estado = await carregarColunasGrid("produtos");   // { colunas, padrao, atuais }
 * abrirSeletorColunas({ tela: "produtos", estado, aoAplicar: (chaves) => recriarGrid(chaves) });
 * formatarValor(coluna, valor)  // texto pronto para a célula conforme o tipo (texto, numero, quantidade, moeda, data, sn)
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export async function carregarColunasGrid(tela) {
    const r = await api_get(`/grid_preferencia/${tela}`, {}).catch(() => null);
    const colunas = r && Array.isArray(r.colunas) ? r.colunas : [];
    const padrao = r && Array.isArray(r.padrao) ? r.padrao : colunas.filter((c) => c.padrao || c.fixa).map((c) => c.coluna);
    return { colunas, padrao, atuais: r && Array.isArray(r.escolhidas) ? r.escolhidas : padrao };
}

/**
 * Colunas guardadas no navegador, para a tela sem catálogo na API (ex.: Painel do escritório, que não é de uma empresa só).
 * Passe a mesma `chaveLocal` para abrirSeletorColunas.
 */
export function colunasLocais(chaveLocal, colunas) {
    const padrao = colunas.filter((c) => c.padrao || c.fixa).map((c) => c.coluna);
    let salvas = null;
    try { salvas = JSON.parse(localStorage.getItem(chaveLocal) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const validas = Array.isArray(salvas) ? salvas.filter((c) => colunas.some((x) => x.coluna === c)) : [];
    const fixas = colunas.filter((c) => c.fixa && !validas.includes(c.coluna)).map((c) => c.coluna);
    return { colunas, padrao, atuais: validas.length ? [...fixas, ...validas] : padrao };
}

/** Grava (ou, sem `chaves`, apaga) a escolha: no navegador com `chaveLocal`, senão na API. */
async function gravarEscolha({ tela, chaveLocal, chaves }) {
    if (!chaveLocal) return chaves ? api_requisicao("PUT", `/grid_preferencia/${tela}`, { colunas: chaves }) : api_requisicao("DELETE", `/grid_preferencia/${tela}`);
    try {
        if (chaves) localStorage.setItem(chaveLocal, JSON.stringify(chaves)); else localStorage.removeItem(chaveLocal);
    } catch (e) { /* armazenamento indisponível: vale até sair da tela */ }
    return { ok: true, dados: null };
}

/** Metadados das colunas escolhidas, na ordem. */
export function colunasEscolhidas(estado) {
    const porChave = new Map(estado.colunas.map((c) => [c.coluna, c]));
    return estado.atuais.map((c) => porChave.get(c)).filter(Boolean);
}

/**
 * responsivePriority de uma coluna escolhida (o DataTables Responsive esconde primeiro o número maior).
 * As principais da tela (prioridade 1 a 3 em `principais`, ex.: o nome) ficam sempre na frente; as que a tela lista com
 * 4 ou mais (ex.: valor, situação) vêm logo depois, nessa ordem; as demais seguem a ordem escolhida pelo usuário, então
 * as primeiras continuam visíveis e as últimas vão antes para o "+". A seleção e as ações usam 1 a 3 na própria tela.
 */
export function prioridadeColuna(principais, coluna, indice) {
    const p = Number((principais || {})[coluna.coluna]);
    return p >= 1 && p < 100 ? p : 100 + indice;
}

/** Valor formatado (HTML seguro) para colunas genéricas. */
export function formatarValor(coluna, valor) {
    const vazio = '<span class="grid-subtitulo">—</span>';
    if (valor === null || valor === undefined || valor === "") return coluna.tipo === "sn" ? "Não" : vazio;
    switch (coluna.tipo) {
        case "moeda":
            return `<span class="grid-numero">${Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
        case "quantidade":
        case "numero":
            return `<span class="grid-numero${Number(valor) < 0 ? " text-danger" : ""}">${Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}</span>`;
        case "data":
            return /^\d{4}-\d{2}-\d{2}/.test(String(valor)) ? String(valor).slice(0, 10).split("-").reverse().join("/") : vazio;
        case "sn":
            return valor === "S" ? '<span class="badge badge-light border">Sim</span>' : "Não";
        default:
            return escapar(valor);
    }
}

// Textos do modal; a tela pode trocar (ex.: "Personalizar painel" da Movimentação de estoque usa o mesmo seletor)
const TEXTOS_SELETOR = {
    titulo: "Colunas da grid",
    busca: "Buscar coluna",
    ajuda: "Marque as colunas que quer ver e use as setas para mudar a ordem. A escolha vale só para você.",
    vazio: "Nenhuma coluna encontrada.",
    minimo: "Marque ao menos uma coluna.",
    restaurado: "Colunas padrão restauradas.",
    padrao: "Volta às colunas e à ordem originais da tela",
};

/** Modal "Colunas da grid": marcar/desmarcar, buscar, mudar a ordem e restaurar o padrão (`textos` troca os textos). */
export function abrirSeletorColunas({ tela, chaveLocal = "", estado, aoAplicar, textos = {} }) {
    const t = { ...TEXTOS_SELETOR, ...textos };
    const porChave = new Map(estado.colunas.map((c) => [c.coluna, c]));
    // Lista de trabalho: as escolhidas na ordem atual, depois as demais na ordem do catálogo
    let lista = [
        ...estado.atuais.filter((c) => porChave.has(c)).map((c) => ({ ...porChave.get(c), marcada: true })),
        ...estado.colunas.filter((c) => !estado.atuais.includes(c.coluna)).map((c) => ({ ...c, marcada: false })),
    ];

    $("#modal-colunas-grid").remove();
    $("body").append(`
        <div class="modal fade" id="modal-colunas-grid" tabindex="-1" role="dialog" aria-labelledby="titulo_colunas_grid" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="titulo_colunas_grid">${escapar(t.titulo)}</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="px-3 pt-3">
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" class="form-control" id="busca_colunas_grid" placeholder="${escapar(t.busca)}" autocomplete="off">
                        </div>
                        <p class="ajuda mt-2 mb-0">${escapar(t.ajuda)}</p>
                    </div>
                    <div class="modal-body pt-2">
                        <ul class="lista-colunas-grid" id="lista_colunas_grid"></ul>
                    </div>
                    <div class="modal-footer justify-content-between">
                        <button type="button" class="btn btn-link px-0" id="btn_colunas_padrao" title="${escapar(t.padrao)}"><i class="fas fa-undo mr-1"></i>Restaurar padrão</button>
                        <div>
                            <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary" id="btn_colunas_aplicar"><i class="fas fa-check mr-1"></i>Aplicar</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`);
    const $modal = $("#modal-colunas-grid");

    function desenhar() {
        const busca = String($("#busca_colunas_grid").val() || "").trim().toLowerCase();
        const marcadas = lista.filter((c) => c.marcada);
        $("#lista_colunas_grid").html(lista.map((c, i) => {
            if (busca && !`${c.rotulo} ${c.grupo}`.toLowerCase().includes(busca)) return "";
            const pos = marcadas.indexOf(c);
            const setas = c.marcada ? `
                <button type="button" class="btn btn-sm btn-light border" data-mover="-1" data-indice="${i}" ${pos <= 0 ? "disabled" : ""} title="Mover para a esquerda" aria-label="Subir"><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-light border" data-mover="1" data-indice="${i}" ${pos === marcadas.length - 1 ? "disabled" : ""} title="Mover para a direita" aria-label="Descer"><i class="fas fa-arrow-down"></i></button>` : "";
            return `
                <li class="${c.marcada ? "marcada" : ""}">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="col_grid_${i}" data-indice="${i}" ${c.marcada ? "checked" : ""} ${c.fixa ? "disabled" : ""}>
                        <label class="custom-control-label" for="col_grid_${i}">${escapar(c.rotulo)}
                            ${c.fixa ? '<small class="text-muted">(sempre visível)</small>' : ""}
                            ${c.padrao && !c.fixa ? '<small class="text-muted">padrão</small>' : ""}
                            ${c.grupo ? `<small class="d-block text-muted">${escapar(c.grupo)}</small>` : ""}</label>
                    </div>
                    <div class="lista-colunas-setas">${setas}</div>
                </li>`;
        }).join("") || `<li class="text-muted">${escapar(t.vazio)}</li>`);
    }

    // Marcadas sempre antes das desmarcadas, mantendo a ordem relativa
    const reordenar = () => { lista = [...lista.filter((c) => c.marcada), ...lista.filter((c) => !c.marcada)]; };

    $modal.on("input", "#busca_colunas_grid", desenhar);
    $modal.on("change", "#lista_colunas_grid input[type=checkbox]", function () {
        const c = lista[Number($(this).data("indice"))];
        c.marcada = this.checked;
        // Recém-marcada vai para o fim das marcadas
        if (c.marcada) { lista.splice(lista.indexOf(c), 1); lista.splice(lista.filter((x) => x.marcada).length, 0, c); }
        reordenar();
        desenhar();
    });
    $modal.on("click", "[data-mover]", function () {
        const i = Number($(this).data("indice"));
        const j = i + Number($(this).data("mover"));
        if (j < 0 || j >= lista.length || !lista[j].marcada) return;
        [lista[i], lista[j]] = [lista[j], lista[i]];
        desenhar();
    });
    $modal.on("click", "#btn_colunas_aplicar", async () => {
        const chaves = lista.filter((c) => c.marcada).map((c) => c.coluna);
        if (!lista.some((c) => c.marcada && !c.fixa)) return toastr["warning"](t.minimo);
        const r = await gravarEscolha({ tela, chaveLocal, chaves });
        if (!r.ok) return avisarErroApi(r, "Não foi possível salvar as colunas");
        estado.atuais = (r.dados && r.dados.escolhidas) || chaves;
        $modal.modal("hide");
        aoAplicar(estado.atuais);
    });
    $modal.on("click", "#btn_colunas_padrao", async () => {
        const r = await gravarEscolha({ tela, chaveLocal });
        if (!r.ok) return avisarErroApi(r, "Não foi possível restaurar o padrão");
        estado.atuais = (r.dados && r.dados.escolhidas) || estado.padrao;
        $modal.modal("hide");
        toastr["success"](t.restaurado);
        aoAplicar(estado.atuais);
    });
    $modal.on("shown.bs.modal", () => $("#busca_colunas_grid").trigger("focus"));
    $modal.on("hidden.bs.modal", () => $modal.remove());

    desenhar();
    $modal.modal("show");
}
