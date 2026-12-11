import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { escapar, qtd, urlBalanco, base } from "./utils/comum.js";

/*
 * Novo balanço: setor, alcance (setor inteiro, grupo/subgrupo/marca ou produtos escolhidos), previsão de encerramento e
 * colaboradores. A prévia (POST /balanco/previa) mostra quantos produtos entram e se já há um balanço igual aberto; a
 * abertura (POST /balanco) tira a foto do estoque e leva para a tela do balanço.
 */

const produtos = new Map();
let opcoes = { setores: [], grupos: [], subgrupos: [], marcas: [], colaboradores: [] };
let alterado = false;
let pedidoPrevia = 0;

const select2 = (sel, placeholder) => $(sel).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder, allowClear: true });

function corpo() {
    const alcance = $("#alcance").val();
    return {
        setor: $("#setor").val(),
        grupo: alcance === "filtro" ? $("#grupo").val() : "",
        subgrupo: alcance === "filtro" ? $("#subgrupo").val() : "",
        marca: alcance === "filtro" ? $("#marca").val() : "",
        produtos: alcance === "produtos" ? [...produtos.keys()] : [],
        previsao_data: $("#previsao_data").val(),
        previsao_hora: $("#previsao_hora").val(),
        colaboradores: $("#colaboradores").val() || [],
    };
}

function desenharProdutos() {
    $("#lista_produtos").html([...produtos.values()].map((p) => `<span class="badge badge-light border p-2">${escapar(textoProduto(p))}
        <a href="#" class="ml-1 text-danger btn-tirar-produto" data-codigo="${escapar(p.codigo)}" aria-label="Tirar ${escapar(p.descricao)}"><i class="fas fa-times"></i></a></span>`).join(""));
    $("#qtd_produtos").text(produtos.size ? `(${produtos.size})` : "");
}

function subgrupos() {
    const grupo = $("#grupo").val();
    const $s = $("#subgrupo").empty().append(new Option("Todos os subgrupos", ""));
    opcoes.subgrupos.filter((s) => String(s.grupo) === String(grupo)).forEach((s) => $s.append(new Option(s.nome, s.codigo)));
    $s.prop("disabled", !grupo).trigger("change.select2");
}

async function atualizarPrevia() {
    const $p = $("#previa_abertura");
    const c = corpo();
    if (!c.setor) {
        $p.attr("class", "alert alert-light border mb-3").text("Escolha o setor para ver quantos produtos entram no balanço.");
        return;
    }
    if ($("#alcance").val() === "produtos" && !produtos.size) {
        $p.attr("class", "alert alert-light border mb-3").text("Adicione os produtos que serão contados.");
        return;
    }
    const pedido = ++pedidoPrevia;
    $p.attr("class", "alert alert-light border mb-3").html('<span class="spinner-border spinner-border-sm mr-2"></span>Calculando…');
    const r = await api_requisicao("POST", "/balanco/previa", c);
    if (pedido !== pedidoPrevia) return;
    if (!r.ok) {
        $p.attr("class", "alert alert-warning mb-3").html(escapar(r.mensagem || "Não foi possível calcular a prévia."));
        return;
    }
    const d = r.dados;
    const partes = [`<b>${qtd(d.total, 0)}</b> produto(s) entram no balanço`];
    if (d.inativos) partes.push(`${qtd(d.inativos, 0)} inativo(s) com saldo`);
    if (d.em_outro_balanco) partes.push(`${qtd(d.em_outro_balanco, 0)} ficam de fora por já estarem em outro balanço aberto do setor`);
    const igual = d.balanco_igual_aberto
        ? `<div class="mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>Já existe o <a href="${urlBalanco(d.balanco_igual_aberto)}">balanço ${escapar(d.balanco_igual_aberto)}</a> aberto com o mesmo setor e os mesmos filtros: encerre ou exclua esse antes.</div>` : "";
    $p.attr("class", `alert ${d.balanco_igual_aberto || !d.total ? "alert-warning" : "alert-info"} mb-3`).html(`${partes.join(" · ")}.${igual}${!d.total ? '<div class="mt-1">Nenhum produto entra: confira o setor e os filtros.</div>' : ""}`);
}

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/balanco/opcoes");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível carregar os setores");
        return;
    }
    opcoes = r.dados;
    opcoes.setores.forEach((s) => $("#setor").append(new Option(`${s.codigo} - ${s.nome}`, s.codigo)));
    opcoes.grupos.forEach((g) => $("#grupo").append(new Option(g.nome, g.codigo)));
    opcoes.marcas.forEach((m) => $("#marca").append(new Option(m.nome, m.codigo)));
    opcoes.colaboradores.forEach((c) => $("#colaboradores").append(new Option(c.nome, c.codigo)));
    if (opcoes.setores.length === 1) $("#setor").val(String(opcoes.setores[0].codigo));
}

function validar() {
    const pendentes = [];
    $(".campo-alerta").addClass("d-none").text("");
    const c = corpo();
    if (!c.setor) {
        pendentes.push(["#setor", "Setor"]);
        $("#setor_alerta").removeClass("d-none").text("Escolha o setor.");
    }
    if ($("#alcance").val() === "produtos" && !produtos.size) {
        pendentes.push(["#btn_adicionar_produto", "Produtos escolhidos"]);
        $("#produtos_alerta").removeClass("d-none").text("Adicione ao menos um produto.");
    }
    if (c.previsao_hora && !c.previsao_data) pendentes.push(["#previsao_data", "Data da previsão (a hora sem a data não vale)"]);
    if (pendentes.length) {
        Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, n]) => `<li>${escapar(n)}</li>`).join("")}</ul>` })
            .then(() => $(pendentes[0][0]).trigger("focus"));
        return false;
    }
    return true;
}

$(async function () {
    await carregarOpcoes();
    select2("#grupo", "Todos os grupos");
    select2("#subgrupo", "Todos os subgrupos");
    select2("#marca", "Todas as marcas");
    select2("#colaboradores", "Escolha os colaboradores");

    let temporizador = null;
    const previaDepois = () => { clearTimeout(temporizador); temporizador = setTimeout(atualizarPrevia, 250); };

    $("#alcance").on("change", function () {
        $("#bloco_filtro").toggleClass("d-none", this.value !== "filtro");
        $("#bloco_produtos").toggleClass("d-none", this.value !== "produtos");
        previaDepois();
    });
    $("#grupo").on("change", () => { subgrupos(); previaDepois(); });
    $("#setor, #subgrupo, #marca").on("change", previaDepois);
    $("#form-balanco").on("change input", () => { alterado = true; });

    $("#btn_adicionar_produto").on("click", () => buscarProduto({
        titulo: "Adicionar produto ao balanço",
        params: {},
        detalhe: (p) => (produtos.has(Number(p.codigo)) ? "Já está na lista" : ""),
        aoSelecionar: (p) => {
            produtos.set(Number(p.codigo), p);
            alterado = true;
            desenharProdutos();
            previaDepois();
        },
    }));
    $("#lista_produtos").on("click", ".btn-tirar-produto", function (e) {
        e.preventDefault();
        produtos.delete(Number($(this).data("codigo")));
        desenharProdutos();
        previaDepois();
    });

    $("#btn_salvar").on("click", async function () {
        if (!validar()) return;
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Abrindo…');
        const r = await api_requisicao("POST", "/balanco", corpo());
        if (!r.ok) {
            $b.prop("disabled", false).html('<i class="fas fa-play mr-1"></i> Abrir balanço');
            avisarErroApi(r, "Não foi possível abrir o balanço");
            return;
        }
        alterado = false;
        await Swal.fire({ icon: "success", title: "Balanço aberto", text: r.dados.message, confirmButtonColor: "#1e1d3f" });
        location.href = urlBalanco(r.dados.codigo);
    });

    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#btn_cancelar").attr("href", `${base()}/purchase/inventory_counts`);
    previaDepois();
    $("#setor").trigger("focus");
});
