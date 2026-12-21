import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";
import { api_get } from "./api/get.js";

/*
 * Produtos > Mais ações > Balanças (tela "Produto Balança" do desktop, uFrmProdutoBalancaFilial): em cada empresa com a
 * integração ligada (liberada ao usuário), em quais balanças etiquetadoras o produto vai e de qual tabela sai o
 * preço. API: GET/PUT /balanca_carga/produto/:id (009.01 / 009.03). A carga é montada pela API e gravada na pasta da
 * balança pelo Maestria ERP Balança (Parâmetros e Configurações > Integrações > Balanças).
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada (regra dos campos de integração):
 * marcarItemBalanca() esconde o item até GET /balanca_carga/ativa confirmar (classe "bal-ativa" no <body>).
 * Sem a permissão de alterar o produto, o botão Salvar continua visível e o clique mostra o aviso.
 */

let consulta = null;

/** Confere (uma vez por página) se alguma empresa liberada tem a integração com balanças ligada e mostra o item. */
export function verificarBalancas() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-balanca")) {
            $("head").append('<style id="estilo-item-balanca">.item-balanca{display:none!important}body.bal-ativa .item-balanca{display:block!important}</style>');
        }
        consulta = api_requisicao("GET", "/balanca_carga/ativa").then((r) => {
            const ativa = !!(r.ok && r.dados && r.dados.ativa);
            $("body").toggleClass("bal-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "balancas" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemBalanca(html) {
    verificarBalancas();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="balancas")/, 'class="dropdown-item item-balanca"');
}

let tabelas = null;
async function tabelasAtivas() {
    if (!tabelas) {
        tabelas = api_get("/tabela_precos/", { limit: 300, offset: 0 })
            .then((r) => (r && Array.isArray(r.data) ? r.data : []).filter((t) => t.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo)))
            .catch(() => []);
    }
    return tabelas;
}

function cartaoEmpresa(e, lista) {
    const opcoes = lista.map((t) => `<option value="${t.codigo}" ${Number(t.codigo) === Number(e.tabela_preco_id) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.descricao}`)}</option>`).join("");
    const inativa = e.tabela_preco_id && !lista.some((t) => Number(t.codigo) === Number(e.tabela_preco_id))
        ? `<option value="${e.tabela_preco_id}" selected>${escapar(`${e.tabela_preco_id} - ${e.tabela_preco_nome || "tabela inativa"}`)}</option>` : "";
    const balancas = e.balancas.length ? e.balancas.map((b) => `<div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input bal-marcar" id="bal_${e.empresa_id}_${b.id}" value="${b.id}" ${b.marcada ? "checked" : ""}>
            <label class="custom-control-label" for="bal_${e.empresa_id}_${b.id}">${escapar(b.modelo_nome)}${b.caminho ? ` <span class="grid-subtitulo">· ${escapar(b.caminho)}</span>` : ""}</label>
        </div>`).join("") : '<p class="text-muted mb-0">Nenhuma balança ativa nesta empresa.</p>';
    return `<div class="card mb-2 bal-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        <div class="grid-titulo mb-2">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>
        <div class="form-row">
            <div class="form-group col-12 col-md-6 mb-2">
                <label>Balanças</label>${balancas}
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="bal_tabela_${e.empresa_id}" class="obrigatorio">Tabela de preço</label>
                <select class="form-control bal-tabela" id="bal_tabela_${e.empresa_id}"><option value="">Escolha…</option>${inativa}${opcoes}</select>
                <p class="ajuda mb-0">O preço enviado à balança sai desta tabela.</p>
            </div>
        </div>
    </div></div>`;
}

/** Abre a janela das balanças do produto. aviso = data-aviso-alterar da tela (vazio com a permissão 009.03). */
export async function abrirBalancasProduto(codigo, descricao = "", aviso = "") {
    const $m = janela("Balanças", escapar(`Produto ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    const [r, lista] = await Promise.all([api_requisicao("GET", `/balanca_carga/produto/${encodeURIComponent(codigo)}`), tabelasAtivas()]);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar as balanças do produto."}</div>`);
        return;
    }
    const empresas = r.dados.empresas || [];
    $m.find(".modal-body").html(`${empresas.length ? empresas.map((e) => cartaoEmpresa(e, lista)).join("")
        : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração com balanças ligada (Parâmetros e Configurações &gt; Integrações &gt; Balanças).</div>'}
        <p class="ajuda mb-0">Marcado, o produto entra na carga da balança com o código, a descrição reduzida e o preço da tabela; a venda é por peso ou por unidade conforme a unidade de medida do produto ("Venda na balança"). Produto inativo ou sem preço na tabela fica fora da carga.</p>`);
    if (!empresas.length) return;
    $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary bal-salvar" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-save mr-1"></i>Salvar</button>`);

    const salvar = async () => {
        const dados = $m.find(".bal-empresa").map(function () {
            const $e = $(this);
            return { empresa_id: Number($e.data("empresa")), tabela_preco_id: Number($e.find(".bal-tabela").val()) || 0, balancas: $e.find(".bal-marcar:checked").map(function () { return Number(this.value); }).get() };
        }).get();
        const faltam = dados.filter((d) => d.balancas.length && !d.tabela_preco_id);
        $m.find(".bal-tabela").removeClass("is-invalid");
        if (faltam.length) {
            faltam.forEach((d) => $m.find(`#bal_tabela_${d.empresa_id}`).addClass("is-invalid"));
            await Swal.fire({ icon: "warning", title: "Revise as balanças", html: faltam.map((d) => `Empresa ${d.empresa_id}: escolha a tabela de preço.`).join("<br>") });
            $m.find(".bal-tabela.is-invalid").first().trigger("focus");
            return false;
        }
        const $b = $m.find(".bal-salvar").prop("disabled", true);
        try {
            for (const d of dados) {
                const antes = empresas.find((e) => e.empresa_id === d.empresa_id);
                const mudou = !antes || Number(antes.tabela_preco_id) !== d.tabela_preco_id
                    || antes.balancas.filter((x) => x.marcada).map((x) => x.id).sort().join(",") !== [...d.balancas].sort().join(",");
                if (!mudou) continue;
                const s = await api_requisicao("PUT", `/balanca_carga/produto/${encodeURIComponent(codigo)}`, d);
                if (!s.ok) { avisarErroApi(s, `Não foi possível gravar as balanças da empresa ${d.empresa_id}`); return false; }
            }
        } finally {
            $b.prop("disabled", false);
        }
        toastr.success("Balanças do produto gravadas.");
        return true;
    };
    $m.on("click", ".bal-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
}
