import { api_requisicao } from "./api/requisicao.js";
import { avisoPermissao } from "./permissao.js";

/*
 * Peças comuns do menu "Mais ações" das listagens (linha da grid e rodapé da prévia), com as ações do menu de
 * contexto da consulta do SAX desktop. Cada tela define os grupos de itens e o que cada um faz.
 *
 *   itensMenu(grupos, { atributo: "acao-fornecedor", codigo })   HTML dos itens (dentro de um .dropdown-menu);
 *       sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso
 *   janela(titulo, subtitulo)            modal das consultas (devolve o $modal; o corpo começa "Carregando…")
 *   consultar(url)                       GET na API; rejeita com a resposta (status/mensagem) para falhou()
 *   falhou($m, resposta)                 mostra o aviso da API no corpo da janela (403 com o caminho da permissão)
 *   tabela(cabecalho, linhas, vazio)     tabela .grid-padrao; cabecalho = [["Título", alinharDireita?], ...]
 *   listaPaginada({ $m | titulo, subtitulo, url, desenhar, vazio })   lista com "Carregar mais" (limit/offset)
 *   cartao(topo, corpo)                  cartão simples para listas (históricos, observações)
 *   abrirTelaFiltrada({ chave, rota, condicao, filtros })   abre outra listagem com o filtro avançado gravado
 */

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const qtd = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") + String(d).slice(10, 16).replace("T", " ") : "");
export const base = () => window.base_url || "";
/**
 * Quantidade de um item de nota na unidade do documento ("20 UND") e, quando a unidade tem fator, a quantidade na
 * unidade base abaixo ("= 125 M2"). Usa os campos quantidade, unidade, fator, quantidade_base e unidade_base da API.
 */
export function qtdUnidade(x, casas = 3) {
    const fator = Number(x && x.fator) || 1;
    const baseUn = fator !== 1 && x.unidade_base ? `<div class="grid-subtitulo" title="Na unidade base do produto (fator ${qtd(fator, 7)})">= ${qtd(x.quantidade_base, casas)} ${escapar(x.unidade_base)}</div>` : "";
    return `${qtd(x && x.quantidade, casas)}${x && x.unidade ? " " + escapar(x.unidade) : ""}${baseUn}`;
}

/*
 * Cada item é [ação, ícone, texto, opções?]. Opções: `permissao` (nome do data-aviso-<nome> da .tela, quando várias
 * ações dividem uma permissão; sem ela vale o nome da ação) e `indisponivel` (motivo de o item não valer para o
 * registro, ex.: pela situação, como os itens desabilitados do desktop: o item aparece esmaecido e o clique explica).
 */
export function itensMenu(grupos, { atributo, codigo }) {
    return grupos.filter(([, itens]) => itens.length).map(([titulo, itens], g) => `${g ? '<div class="dropdown-divider"></div>' : ""}<h6 class="dropdown-header">${titulo}</h6>${itens.map(([acao, icone, texto, opcoes = {}]) => {
        const aviso = avisoPermissao(opcoes.permissao || acao);
        const classeIcone = icone.startsWith("fab ") ? icone : `fas ${icone}`;
        if (!aviso && opcoes.indisponivel) {
            return `<a class="dropdown-item text-muted" href="#" aria-disabled="true" data-indisponivel="${escapar(opcoes.indisponivel)}" title="${escapar(opcoes.indisponivel)}"><i class="${classeIcone} fa-fw mr-2"></i>${texto}</a>`;
        }
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-${atributo}="${acao}" data-codigo="${escapar(codigo)}"`;
        return `<a class="dropdown-item" href="#" ${atributos}><i class="${classeIcone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    }).join("")}`).join("");
}
if (!window.__itemIndisponivel) {
    window.__itemIndisponivel = true;
    $(document).on("click", "[data-indisponivel]", function (e) {
        e.preventDefault();
        Swal.fire({ icon: "info", title: "Indisponível para este registro", text: $(this).attr("data-indisponivel"), confirmButtonText: "Entendi" });
    });
}

/** Botão ▾ ao lado de "Ver" na linha da grid, com o menu "Mais ações". */
export function botaoMaisAcoes(html) {
    return `
        <button type="button" class="btn btn-sm btn-light border dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Mais ações">
            <span class="sr-only">Mais ações</span>
        </button>
        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${html}</div>`;
}

/*
 * O menu "Mais ações" é alto (até 560px). Antes de abrir, mede o espaço livre abaixo e acima do botão (sem contar a
 * barra superior, que fica por cima do menu) e limita a altura do menu ao lado que comporta mais: abre para baixo
 * quando cabe ali (ou quando há mais espaço embaixo) e só sobe quando em cima há mais espaço; o que passar rola dentro
 * do menu. Assim ele nunca sai cortado, nem com a lista de um registro só. Vale para todos os menus da classe.
 */
function ajustarMenuAcoes(e) {
    const menu = $(e.target).children(".dropdown-menu.menu-acoes-registro, .dropdown-menu.menu-acoes-cliente").get(0);
    const botao = e.relatedTarget || $(e.target).children("[data-toggle=dropdown]").get(0);
    if (!menu || !botao) return;
    const r = botao.getBoundingClientRect();
    const barra = document.querySelector(".main-header");
    const topo = Math.max(0, barra ? barra.getBoundingClientRect().bottom : 0);
    const abaixo = window.innerHeight - r.bottom - 12;
    const acima = r.top - topo - 12;
    // Altura natural do menu (fechado ele está com display:none)
    menu.style.maxHeight = "";
    const estilo = menu.style.cssText;
    menu.style.cssText += ";display:block;visibility:hidden;position:absolute";
    const altura = Math.min(menu.scrollHeight, 560);
    menu.style.cssText = estilo;
    const paraCima = $(e.target).hasClass("dropup") ? altura <= acima || acima >= abaixo : altura > abaixo && acima > abaixo;
    menu.style.maxHeight = `${Math.max(140, Math.min(560, paraCima ? acima : abaixo))}px`;
}
if (!window.__menuAcoesRegistro) {
    window.__menuAcoesRegistro = true;
    $(document).on("show.bs.dropdown", ajustarMenuAcoes);
}

/** Rodapé da prévia: Abrir cadastro, Editar e o menu Mais ações. */
export function rodapePrevia({ abrir, editar, menu, rotuloAbrir = "Abrir cadastro" }) {
    return `
        <a href="${abrir}" class="btn btn-primary"><i class="fas fa-external-link-alt mr-1"></i>${rotuloAbrir}</a>
        ${editar ? `<a ${editar} class="btn btn-light border"><i class="fas fa-pen mr-1"></i>Editar</a>` : ""}
        ${menu ? `<div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu}</div>
        </div>` : ""}`;
}

export function janela(titulo, subtitulo, tamanho = "modal-xl") {
    $("#modal-acao-registro").remove();
    $("body").append(`
        <div class="modal fade" id="modal-acao-registro" tabindex="-1" role="dialog" aria-labelledby="titulo_acao_registro" aria-hidden="true">
            <div class="modal-dialog ${tamanho} modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_acao_registro">${titulo}</h5><div class="grid-subtitulo">${subtitulo || ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer"><button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button></div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-acao-registro");
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
    return $m;
}

export async function consultar(url) {
    const r = await api_requisicao("GET", url);
    if (!r.ok) throw r;
    return r.dados;
}

export function falhou($m, r) {
    $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r && r.status === 403 ? r.mensagem : escapar((r && r.mensagem) || "Não foi possível carregar agora. Tente novamente.")}</div>`);
}

export const tabela = (cabecalho, linhas, vazio) => (linhas.length
    ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr>${cabecalho.map(([t, d, classe]) => `<th${d || classe ? ` class="${[d && "text-right", classe].filter(Boolean).join(" ")}"` : ""}>${t}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`
    : `<p class="text-muted mb-0">${vazio}</p>`);

export const cartao = (topo, corpo) => `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">${topo}</div>${corpo ? `<div class="mt-1">${corpo}</div>` : ""}</div>`;

/**
 * Lista com "Carregar mais": a API devolve { data, total } com limit/offset. `filtros` (opcional) desenha uma barra
 * acima da lista; `params()` devolve os parâmetros extras lidos dela. Devolve recarregar().
 */
export function listaPaginada({ $m, titulo, subtitulo, url, desenhar, vazio, cabecalho = null, filtros = "", params = () => ({}), resumo = null }) {
    $m = $m || janela(titulo, subtitulo);
    let offset = 0;
    $m.find(".modal-body").html(`${filtros}<div class="tela-resumo mb-2 ac-resumo"></div><div class="lista-acao"></div><div class="text-center mt-2"><button type="button" class="btn btn-light border d-none ac-mais">Carregar mais</button></div>`);
    async function carregar(reiniciar) {
        if (reiniciar) offset = 0;
        const q = new URLSearchParams({ limit: 50, offset, ...params() });
        let d;
        try { d = await consultar(`${url}${url.includes("?") ? "&" : "?"}${q}`); } catch (r) { return falhou($m, r); }
        const itens = d.data.map(desenhar);
        if (!offset) {
            $m.find(".lista-acao").html(cabecalho ? tabela(cabecalho, itens, vazio) : (itens.join("") || `<p class="text-muted mb-0">${vazio}</p>`));
        } else if (cabecalho) {
            $m.find(".lista-acao tbody").append(itens.join(""));
        } else {
            $m.find(".lista-acao").append(itens.join(""));
        }
        offset += d.data.length;
        $m.find(".ac-resumo").html(resumo ? resumo(d) : `${Number(d.total).toLocaleString("pt-BR")} registro${d.total === 1 ? "" : "s"}`);
        $m.find(".ac-mais").toggleClass("d-none", offset >= d.total);
    }
    $m.on("click", ".ac-mais", () => carregar(false));
    let temporizador = null;
    $m.on("input", ".ac-filtro-texto", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregar(true), 350); });
    $m.on("change", ".ac-filtro", () => carregar(true));
    carregar(true);
    return { $m, recarregar: () => carregar(true) };
}

/** Abre outra listagem com o filtro avançado gravado (e os filtros rápidos, se informados). */
export function abrirTelaFiltrada({ chave, rota, condicao, filtros = null }) {
    try {
        sessionStorage.setItem(`${chave}_filtro_avancado`, JSON.stringify({ aplicado: condicao, carregado: null }));
        if (filtros) sessionStorage.setItem(`${chave}_filtros`, JSON.stringify(filtros));
        else sessionStorage.removeItem(`${chave}_filtros`);
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/${rota}`;
}

/** Condição "campo está em [código]" do filtro avançado, com o rótulo exibido na etiqueta. */
export const condicaoEm = (campo, codigo, rotulo) => ({ op: "E", itens: [{ campo, operador: "em", valor: [String(codigo)], rotulos: { [String(codigo)]: rotulo } }] });
