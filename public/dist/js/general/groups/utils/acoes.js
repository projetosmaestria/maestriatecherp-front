import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm, janela, escapar } from "../../../helpers/acoes_registro.js";
import { iniciarFotosCadastro } from "../../../helpers/fotos_cadastro.js";
import { abrirCategoriasXkey, marcarItemMenu as marcarXkey } from "../../../helpers/xkeymarketplace_catalogo.js";

/*
 * Menu "Mais ações" do grupo (linha da listagem e barra do cadastro). Sem a permissão o item aparece e o
 * clique mostra o aviso (data-aviso-<ação> da .tela):
 *   Produtos deste grupo    009.01  abre Cadastros > Produtos filtrada pelo grupo (filtro avançado "Grupo")
 *   Subgrupos deste grupo   012.01  abre Cadastros > Produtos > Subgrupos filtrada pelo grupo
 *   Fotos do grupo          011.01  fotos do cadastro em janela, só consulta (inclusão no cadastro do grupo)
 *   MaestriaTech Marketplace        1014/315  categoria principal e categorias da loja por empresa (helpers/xkeymarketplace_catalogo.js);
 *                           só aparece com a integração ligada em alguma empresa liberada
 * Os atalhos gravam o filtro avançado da outra tela no sessionStorage (abrirTelaFiltrada).
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos deste grupo"],
        ["subgrupos", "fa-sitemap", "Subgrupos deste grupo"],
        ["fotos", "fa-images", "Fotos do grupo"],
    ]],
    ["Integrações", [
        ["xkeymarketplace", "fa-store", "MaestriaTech Marketplace"],
    ]],
];

// Produtos: abre todos (ativos e inativos), sem os filtros rápidos da última consulta
const FILTROS_PRODUTOS = { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" };
const rotulo = (r) => `${r.codigo} - ${r.nome || ""}`;

export function itensMenu(r) {
    lembrar(r);
    return marcarXkey(montarItens(GRUPOS, { atributo: "acao-grupo", codigo: r.codigo }));
}

/** Abre a seção "Fotos" do cadastro do grupo e rola até ela (menu e link com #fotos). */
export function abrirSecaoFotos() {
    $("#secao_fotos_grupo").collapse("show");
    document.getElementById("grupo_fotos").scrollIntoView({ behavior: "smooth", block: "center" });
}

/** Fotos do grupo em janela, como o "Fotos" da consulta do desktop (FotosGrupo.pas): ampliar e baixar. */
function abrirFotos(r) {
    const $m = janela("Fotos do grupo", escapar(rotulo(r)), "modal-lg");
    $m.find(".modal-body").html(`
        <div class="alert alert-warning py-2 small d-none" id="fotos_janela_aviso"></div>
        <div class="fotos-produto" id="fotos_janela_lista"><p class="text-muted mb-0">Carregando...</p></div>`);
    $m.find(".modal-footer").prepend(`<a href="${base()}/general/groups/view/${encodeURIComponent(r.codigo)}#fotos" class="btn btn-outline-primary mr-auto"><i class="fas fa-camera mr-1"></i> Incluir ou alterar no cadastro</a>`);
    iniciarFotosCadastro({ caminho: `/grupo/${encodeURIComponent(r.codigo)}/fotos`, ids: { lista: "#fotos_janela_lista", aviso: "#fotos_janela_aviso" }, texto: "Foto do grupo", leitura: true });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            abrirTelaFiltrada({ chave: "produtos", rota: "general/products", condicao: condicaoEm("grupo", r.codigo, rotulo(r)), filtros: FILTROS_PRODUTOS });
            break;
        case "subgrupos":
            abrirTelaFiltrada({ chave: "subgrupos_produtos", rota: "general/subgroups", condicao: condicaoEm("grupo", r.codigo, rotulo(r)), filtros: { texto: "", cod_grupo: "", ativo: "" } });
            break;
        case "fotos":
            // No cadastro, a própria seção de fotos
            if (document.getElementById("secao_fotos_grupo")) abrirSecaoFotos();
            else abrirFotos(r);
            break;
        case "xkeymarketplace":
            abrirCategoriasXkey("grupo", r.codigo, r.nome);
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-grupo]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-grupo"), r);
    });
}

