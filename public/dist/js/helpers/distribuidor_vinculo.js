import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Produtos > Mais ações > API Distribuidor: a situação do produto no distribuidor em cada empresa com a integração (liberada ao
 * usuário): não enviado, ativo ou inativo. API: GET/PUT /integracao/distribuidor/produto/:id e POST .../enviar (põe na fila).
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de integração):
 * marcarItemMenuDistribuidor() marca o item com a classe "item-distribuidor", escondido até GET /integracoes/ativas confirmar
 * (classe "distribuidor-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o clique mostra o aviso.
 */

const CAMINHO = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 1069 - API Distribuidor &gt; Marcar Enviar produtos (1069.03)";
const aviso = (acao) => `Você não tem permissão para ${acao}.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO}</small>`;
const SITUACOES = [["", "Não enviar"], ["S", "Ativo no distribuidor"], ["N", "Inativo no distribuidor"]];

let consulta = null;

/** Confere (uma vez por página) se a integração está ligada em alguma empresa liberada e mostra o item do menu. */
export function verificarDistribuidor() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-distribuidor")) {
            $("head").append('<style id="estilo-item-distribuidor">.item-distribuidor{display:none!important}body.distribuidor-ativa .item-distribuidor{display:block!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "distribuidor") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("distribuidor-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "distribuidor" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuDistribuidor(html) {
    verificarDistribuidor();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="distribuidor")/, 'class="dropdown-item item-distribuidor"');
}

function linhaEmpresa(e) {
    const selo = e.integracao_ativa !== "S" ? '<span class="badge badge-secondary">Integração desligada</span>'
        : e.processado_por !== "WEB" ? '<span class="badge badge-info">Ligada, pelo SAX desktop</span>'
            : e.enviar_produtos !== "S" ? '<span class="badge badge-warning">Envio de produtos desligado</span>' : '<span class="badge badge-success">Ligada, pelo Maestria ERP</span>';
    return `<div class="card mb-2 ds-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem"><div class="grid-titulo">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>${selo}</div>
        <div class="form-row">
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="ds_situacao_${e.empresa_id}">No distribuidor</label>
                <select class="form-control ds-situacao" id="ds_situacao_${e.empresa_id}">${SITUACOES.map(([v, t]) => `<option value="${v}" ${v === (e.situacao || "") ? "selected" : ""}>${t}</option>`).join("")}</select>
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label>Código enviado</label>
                <div class="grid-numero pt-md-2">${e.codigo_enviado ? escapar(e.codigo_enviado) : '<span class="text-danger">sem código: preencha a identificação no cadastro do produto</span>'}</div>
            </div>
        </div>
    </div></div>`;
}

/** Abre a janela do produto. */
export async function abrirVinculoDistribuidor(codigo, descricao = "") {
    const $m = janela("API Distribuidor", escapar(`Produto ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    const rota = `/integracao/distribuidor/produto/${encodeURIComponent(codigo)}`;
    const r = await api_requisicao("GET", rota);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar o produto na API Distribuidor."}</div>`);
        return;
    }
    const d = r.dados;
    const empresas = d.empresas || [];
    $m.find(".modal-body").html(`${empresas.length ? empresas.map(linhaEmpresa).join("") : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração API Distribuidor configurada (Parâmetros e Configurações &gt; Integrações &gt; API Distribuidor).</div>'}
        <p class="ajuda mb-0">O nome, o preço e o estoque vão juntos ao distribuidor, pela fila da integração, sempre que mudam no Maestria ERP. "Inativo" tira o produto da venda lá; "Não enviar" só para de atualizar, e o produto continua no distribuidor como estava. Produto inativo no Maestria ERP vai como inativo.</p>`);
    if (!empresas.length) return;
    const $rodape = $m.find(".modal-footer");
    $rodape.prepend(`<button type="button" class="btn btn-outline-primary ds-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(aviso("enviar produtos ao distribuidor"))}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    $rodape.append(`<button type="button" class="btn btn-primary ds-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(aviso("alterar o produto no distribuidor"))}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    let alterado = false;
    $m.on("change", ".ds-situacao", () => { alterado = true; });

    const salvar = async () => {
        const corpo = { empresas: $m.find(".ds-empresa").map(function () { return { empresa_id: Number($(this).data("empresa")), situacao: $(this).find(".ds-situacao").val() }; }).get() };
        const $b = $m.find(".ds-salvar").prop("disabled", true);
        const g = await api_requisicao("PUT", rota, corpo);
        $b.prop("disabled", false);
        if (!g.ok) { avisarErroApi(g, "Não foi possível gravar"); return false; }
        toastr.success(g.dados.message);
        alterado = false;
        return true;
    };
    $m.on("click", ".ds-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".ds-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        if (alterado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const e = await api_requisicao("POST", `${rota}/enviar`, {});
        $b.prop("disabled", false);
        if (!e.ok) return avisarErroApi(e, "Não foi possível enviar ao distribuidor");
        Swal.fire({ icon: "success", title: "Na fila do distribuidor", text: e.dados.message });
    });
}
