import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > Magento 2, compartilhado por Produtos e Grades (tela "Produto Magento2" do desktop): por empresa com a
 * integração (liberada ao usuário) — enviar à loja, ativo na loja, visibilidade, SKU e as lojas (sites) em que aparece.
 * API: GET/PUT /integracao/magento2/vinculos/:tipo/:id e POST .../enviar (cadastro e fotos para a fila). Na grade, ao salvar
 * dá para aplicar o "enviar" e o "ativo" aos produtos dela (aplicar_produtos = 'S').
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenuMagento2() marca o item com a classe "item-magento2", escondido até GET /integracoes/ativas
 * confirmar (classe "magento2-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o clique mostra o aviso.
 */

const ACESSOS = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento";
const CAMINHO_433 = `${ACESSOS} &gt; Configurações &gt; 433 - Integrações Maestria ERP &gt; Marcar Sincronizar Dados Magento2 (433.68)`;
const aviso = (acao, caminho) => `Você não tem permissão para ${acao}.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${caminho}</small>`;
const AVISO_ALTERAR = aviso("alterar a marcação para o Magento 2", `${ACESSOS} &gt; Supervisor &gt; 1014 - Parâmetros das integrações &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433}`);
const AVISO_ENVIAR = aviso("enviar à loja Magento 2", CAMINHO_433);

let consulta = null;

/** Confere (uma vez por página) se o Magento 2 está ligado em alguma empresa liberada e mostra os itens do menu. */
export function verificarMagento2() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-magento2")) {
            $("head").append('<style id="estilo-item-magento2">.item-magento2{display:none!important}body.magento2-ativa .item-magento2{display:block!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "magento2") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("magento2-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "magento2" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuMagento2(html) {
    verificarMagento2();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="magento2")/, 'class="dropdown-item item-magento2"');
}

const chave = (e, campo, rotulo, marcada) => `<div class="custom-control custom-switch mb-2">
    <input type="checkbox" class="custom-control-input m2-${campo}" id="m2_${campo}_${e.empresa_id}" ${marcada ? "checked" : ""}>
    <label class="custom-control-label" for="m2_${campo}_${e.empresa_id}">${rotulo}</label></div>`;

function listaLojas(e, lojas) {
    // Loja inativa só aparece para quem já está nela
    const visiveis = lojas.filter((l) => l.ativo === "S" || e.lojas.includes(l.id));
    if (!visiveis.length) return '<p class="ajuda mb-0">Nenhuma loja cadastrada: vai para o site da integração.</p>';
    return `<div class="d-flex flex-wrap" style="gap:.25rem 1.25rem">${visiveis.map((l) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input m2-loja" id="m2_loja_${e.empresa_id}_${l.id}" value="${l.id}" ${e.lojas.includes(l.id) ? "checked" : ""}>
        <label class="custom-control-label" for="m2_loja_${e.empresa_id}_${l.id}">${escapar(l.descricao)}${l.ativo === "S" ? "" : " (inativa)"}</label></div>`).join("")}</div>
        <p class="ajuda mb-0">Sem nenhuma marcada, vai para o site da integração.</p>`;
}

function cartaoEmpresa(e, d) {
    const situacao = e.integracao_ativa === "S"
        ? `<span class="badge badge-success">Ligada, pelo ${e.processado_por === "WEB" ? "Maestria ERP" : "SAX desktop"}</span>`
        : '<span class="badge badge-secondary">Integração desligada</span>';
    const daGrade = e.grade_marcada === "S"
        ? `<div class="alert alert-info small py-2">A grade ${escapar(d.grade)} está marcada nesta empresa: este produto vai à loja com ela, com o "ativo" e as lojas da grade.</div>` : "";
    return `<div class="card mb-2 m2-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>${situacao}
        </div>${daGrade}
        <div class="form-row">
            <div class="form-group col-12 col-md-4 mb-2">${chave(e, "integrar", "Enviar à loja", e.integrar === "S")}${chave(e, "ativo", "Ativo na loja", e.ativo === "S")}</div>
            <div class="form-group col-12 col-md-4 mb-2">
                <label for="m2_visibilidade_${e.empresa_id}">Visibilidade</label>
                <select class="form-control form-control-sm m2-visibilidade" id="m2_visibilidade_${e.empresa_id}">
                    <option value="4" ${e.visibilidade === "4" ? "selected" : ""}>Catálogo e pesquisa</option>
                    <option value="1" ${e.visibilidade === "1" ? "selected" : ""}>Não aparece sozinho</option>
                </select>
            </div>
            <div class="form-group col-12 col-md-4 mb-2">
                <label for="m2_sku_${e.empresa_id}">SKU na loja</label>
                <input type="text" class="form-control form-control-sm m2-sku" id="m2_sku_${e.empresa_id}" maxlength="50" autocomplete="off" value="${escapar(e.sku)}" placeholder="Definido no primeiro envio">
            </div>
            <div class="form-group col-12 mb-0"><label>Lojas</label>${listaLojas(e, d.lojas)}</div>
        </div>
    </div></div>`;
}

const lerTela = ($m) => $m.find(".m2-empresa").map(function () {
    const $e = $(this);
    const sn = (sel) => ($e.find(sel).is(":checked") ? "S" : "N");
    return {
        empresa_id: Number($e.data("empresa")), integrar: sn(".m2-integrar"), ativo: sn(".m2-ativo"), visibilidade: $e.find(".m2-visibilidade").val(),
        sku: $e.find(".m2-sku").val().trim(), lojas: $e.find(".m2-loja:checked").map(function () { return Number(this.value); }).get(),
    };
}).get();

/** Abre a janela da marcação. tipo: produto | grade; codigo e descricao do registro. */
export async function abrirVinculoMagento2(tipo, codigo, descricao = "") {
    const grade = tipo === "grade";
    const rota = `/integracao/magento2/vinculos/${tipo}/${encodeURIComponent(codigo)}`;
    const $m = janela("Magento 2", escapar(`${grade ? "Grade" : "Produto"} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    const r = await api_requisicao("GET", rota);
    if (!r.ok) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar a marcação para o Magento 2."}</div>`);
    const d = r.dados;
    if (!d.empresas.length) return $m.find(".modal-body").html('<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração Magento 2 configurada (Parâmetros e Configurações &gt; Integrações &gt; Magento 2).</div>');
    $m.find(".modal-body").html(`${d.empresas.map((e) => cartaoEmpresa(e, d)).join("")}
        <p class="ajuda mb-1">Ao salvar uma alteração, ${grade ? "a grade marcada entra na fila da loja com as variações" : "o produto marcado entra na fila da loja"}. "Enviar agora" manda de novo o cadastro e as fotos.</p>
        <p class="ajuda mb-0">Desmarcar "Enviar à loja" só para os envios: o que já está na loja continua lá. Para tirar da venda, desligue "Ativo na loja" e deixe a marcação ligada até o envio. Trocar o SKU liga o registro ao produto da loja com esse SKU; se ele não existir lá, um novo é criado.</p>`);
    const bloqueio = (pode, texto) => (pode ? "" : `data-sem-permissao="${escapar(texto)}"`);
    $m.find(".modal-footer")
        .prepend(`<button type="button" class="btn btn-outline-primary m2-enviar" ${bloqueio(d.pode_enviar, AVISO_ENVIAR)}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`)
        .append(`<button type="button" class="btn btn-primary m2-salvar" ${bloqueio(d.pode_alterar, AVISO_ALTERAR)}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    const foto = () => JSON.stringify(lerTela($m));
    let gravado = foto();

    const salvar = async () => {
        const corpo = { empresas: lerTela($m) };
        if (grade) {
            // Como o desktop: pergunta se a marcação de cada empresa vale também para os produtos da grade
            const c = await Swal.fire({ icon: "question", title: "Aplicar aos produtos da grade?", showDenyButton: true, showCancelButton: true,
                text: "Gravar \"Enviar à loja\" e \"Ativo na loja\" também em cada produto desta grade? A grade marcada já leva as variações: aplique só se os produtos também precisarem da marcação própria.",
                confirmButtonText: "Sim, aplicar aos produtos", denyButtonText: "Só a grade", cancelButtonText: "Voltar" });
            if (c.isDismissed) return false;
            if (c.isConfirmed) corpo.aplicar_produtos = "S";
        }
        const $b = $m.find(".m2-salvar").prop("disabled", true);
        const g = await api_requisicao("PUT", rota, corpo);
        $b.prop("disabled", false);
        $m.find(".m2-sku").removeClass("is-invalid");
        if (!g.ok) {
            ((g.dados && g.dados.usados) || []).forEach((u) => $m.find(`#m2_sku_${u.empresa}`).addClass("is-invalid"));
            avisarErroApi(g, "Não foi possível gravar a marcação");
            return false;
        }
        toastr.success(g.dados.message);
        gravado = foto();
        return true;
    };
    $m.on("click", ".m2-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".m2-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        if (foto() !== gravado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed) return;
            if (!d.pode_alterar) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: AVISO_ALTERAR });
            if (!await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const e = await api_requisicao("POST", `${rota}/enviar`, {});
        $b.prop("disabled", false);
        if (!e.ok) return avisarErroApi(e, "Não foi possível enviar à loja Magento 2");
        Swal.fire({ icon: "success", title: "Na fila da loja", text: e.dados.message });
    });
}
