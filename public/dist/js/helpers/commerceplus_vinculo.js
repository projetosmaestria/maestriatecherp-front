import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > Commerceplus, compartilhado por Produtos e Grades (tela "Produto Commerceplus" do desktop): uma linha por
 * empresa com a integração (liberada ao usuário) — integrar S/N, ativo na loja S/N e os códigos (SKU) do registro na loja,
 * como etiquetas editáveis. API: GET/PUT /integracao/commerceplus/vinculos/:tipo/:id e POST .../enviar (cadastro, estoque e
 * preço para a fila). Na grade, ao salvar dá para aplicar o "integrar" e o "ativo" às variações (aplicar_produtos = 'S').
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenuCommerceplus() marca o item com a classe "item-commerceplus", escondido até GET
 * /integracoes/ativas confirmar (classe "commerceplus-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o
 * clique mostra o aviso.
 */

const ROTULO = { produto: "do produto", grade: "das variações da grade" };
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
const AVISO_ALTERAR = `Você não tem permissão para alterar o vínculo com a Commerceplus.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Integrar Objetos Commerceplus (433.53)</small>`;
const AVISO_ENVIAR = `Você não tem permissão para enviar à Commerceplus.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_433} &gt; Marcar Integrar Objetos Commerceplus (433.53)</small>`;

let consulta = null;

/** Confere (uma vez por página) se a Commerceplus está ligada em alguma empresa liberada e mostra os itens do menu. */
export function verificarCommerceplus() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-commerceplus")) {
            $("head").append('<style id="estilo-item-commerceplus">.item-commerceplus{display:none!important}body.commerceplus-ativa .item-commerceplus{display:block!important}.cp-etiqueta.badge-danger .grid-numero,.cp-etiqueta.badge-danger .cp-etiqueta-remover{color:#fff!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "commerceplus") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("commerceplus-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "commerceplus" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuCommerceplus(html) {
    verificarCommerceplus();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="commerceplus")/, 'class="dropdown-item item-commerceplus"');
}

const etiqueta = (codigo) => `<span class="badge badge-light border cp-etiqueta mr-1 mb-1" data-codigo="${escapar(codigo)}" style="font-size:.85rem;font-weight:500">
    <span class="grid-numero">${escapar(codigo)}</span><button type="button" class="btn btn-link btn-sm p-0 ml-1 cp-etiqueta-remover" aria-label="Remover o código ${escapar(codigo)}" style="line-height:1"><i class="fas fa-times"></i></button></span>`;

function linhaEmpresa(e) {
    const situacao = e.integracao_ativa === "S"
        ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
        : '<span class="badge badge-secondary">Integração desligada</span>';
    return `<div class="card mb-2 cp-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>${situacao}
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-md-3 mb-2">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input cp-integrar" id="cp_integrar_${e.empresa_id}" ${e.integrar === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="cp_integrar_${e.empresa_id}">Integrar com a loja</label>
                </div>
            </div>
            <div class="form-group col-12 col-md-3 mb-2">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input cp-ativo" id="cp_ativo_${e.empresa_id}" ${e.ativo === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="cp_ativo_${e.empresa_id}">Ativo na loja</label>
                </div>
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="cp_codigo_${e.empresa_id}">Códigos na loja</label>
                <div class="cp-etiquetas d-flex flex-wrap align-items-center">${(e.codigos || []).map(etiqueta).join("")}</div>
                <div class="input-group input-group-sm">
                    <input type="text" class="form-control cp-codigo-novo" id="cp_codigo_${e.empresa_id}" maxlength="20" placeholder="SKU do produto na loja" autocomplete="off">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary cp-codigo-adicionar" aria-label="Adicionar o código"><i class="fas fa-plus"></i></button></div>
                </div>
                <p class="ajuda mb-0">O SKU do produto na loja. Enter ou vírgula acrescenta o código. Sem código, vale o código do produto no Maestria ERP. Um mesmo SKU aponta para um só registro do Maestria ERP na empresa.</p>
            </div>
        </div>
    </div></div>`;
}

function lerTela($m) {
    return $m.find(".cp-empresa").map(function () {
        const $e = $(this);
        return {
            empresa_id: Number($e.data("empresa")), integrar: $e.find(".cp-integrar").is(":checked") ? "S" : "N",
            ativo: $e.find(".cp-ativo").is(":checked") ? "S" : "N",
            codigos: $e.find(".cp-etiqueta").map(function () { return String($(this).data("codigo")); }).get(),
        };
    }).get();
}

/** Acrescenta o código digitado como etiqueta (sem repetir). Devolve false quando o código é inválido. */
function acrescentarCodigo($empresa) {
    const $c = $empresa.find(".cp-codigo-novo");
    const codigos = $c.val().split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    const invalidos = [];
    for (const codigo of codigos) {
        if (!/^[0-9A-Za-z_-]{1,20}$/.test(codigo)) { invalidos.push(codigo); continue; }
        const ja = $empresa.find(".cp-etiqueta").filter(function () { return String($(this).data("codigo")).toLowerCase() === codigo.toLowerCase(); });
        if (!ja.length) $empresa.find(".cp-etiquetas").append(etiqueta(codigo));
    }
    $c.val(invalidos.join(" ")).toggleClass("is-invalid", invalidos.length > 0);
    if (invalidos.length) toastr.warning(`Código inválido: ${invalidos.join(", ")}. Use o SKU do produto na loja (letras, números, _ e -, até 20).`);
    return !invalidos.length;
}

/**
 * Abre a janela do vínculo. tipo: produto | grade; codigo e descricao do registro.
 */
export async function abrirVinculoCommerceplus(tipo, codigo, descricao = "") {
    const $m = janela("Commerceplus", escapar(`${tipo === "grade" ? "Grade" : "Produto"} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    let d;
    const carregar = async () => {
        const r = await api_requisicao("GET", `/integracao/commerceplus/vinculos/${tipo}/${encodeURIComponent(codigo)}`);
        if (!r.ok) {
            $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a Commerceplus."}</div>`);
            return false;
        }
        d = r.dados;
        const empresas = d.empresas || [];
        $m.find(".modal-body").html(`
            <div class="alert alert-danger small py-2 d-none cp-usados" role="alert"></div>
            ${empresas.length ? empresas.map(linhaEmpresa).join("") : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração Commerceplus configurada (Parâmetros e Configurações &gt; Integrações &gt; Commerceplus).</div>'}
            <p class="ajuda mb-0">Marcado, o cadastro, o estoque e o preço ${ROTULO[tipo]} vão para a loja pela fila da integração, e os pedidos da loja reconhecem o item pelo SKU. "Ativo na loja" libera a venda do produto novo; o que já existe na loja é ativado ou desativado no painel dela.</p>`);
        return empresas.length > 0;
    };
    if (!await carregar()) return;
    const $rodape = $m.find(".modal-footer");
    $rodape.prepend(`<button type="button" class="btn btn-outline-primary cp-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(AVISO_ENVIAR)}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    $rodape.append(`<button type="button" class="btn btn-primary cp-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    let alterado = false;

    $m.on("keydown", ".cp-codigo-novo", function (e) {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (acrescentarCodigo($(this).closest(".cp-empresa"))) alterado = true; }
    });
    $m.on("click", ".cp-codigo-adicionar", function () { if (acrescentarCodigo($(this).closest(".cp-empresa"))) alterado = true; });
    $m.on("click", ".cp-etiqueta-remover", function () { $(this).closest(".cp-etiqueta").remove(); alterado = true; });
    $m.on("change input", ".cp-integrar, .cp-ativo", () => { alterado = true; });

    const salvar = async () => {
        // Código digitado e ainda não confirmado entra junto
        let ok = true;
        $m.find(".cp-empresa").each(function () { if ($(this).find(".cp-codigo-novo").val().trim() && !acrescentarCodigo($(this))) ok = false; });
        if (!ok) return false;
        const empresas = lerTela($m);
        $m.find(".cp-etiqueta").removeClass("badge-danger text-white").addClass("badge-light");
        $m.find(".cp-usados").addClass("d-none").empty();
        const corpo = { empresas };
        if (tipo === "grade") {
            // Como o desktop: pergunta se a marcação de cada empresa vale também para os produtos da grade
            const c = await Swal.fire({ icon: "question", title: "Aplicar aos produtos da grade?", showDenyButton: true, showCancelButton: true,
                text: "Gravar \"Integrar com a loja\" e \"Ativo na loja\" também em todos os produtos desta grade, em cada empresa?",
                confirmButtonText: "Sim, aplicar aos produtos", denyButtonText: "Só os códigos da grade", cancelButtonText: "Voltar" });
            if (c.isDismissed) return false;
            if (c.isConfirmed) corpo.aplicar_produtos = "S";
        }
        const $b = $m.find(".cp-salvar").prop("disabled", true);
        const r = await api_requisicao("PUT", `/integracao/commerceplus/vinculos/${tipo}/${encodeURIComponent(codigo)}`, corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            const usados = (r.dados && r.dados.usados) || [];
            if (r.status === 422 && usados.length) {
                // Destaca cada código já usado por outro registro na mesma empresa e explica de quem ele é
                usados.forEach((u) => $m.find(`.cp-empresa[data-empresa="${u.empresa}"] .cp-etiqueta`).filter(function () { return String($(this).data("codigo")).toLowerCase() === String(u.codigo).toLowerCase(); })
                    .removeClass("badge-light").addClass("badge-danger text-white"));
                $m.find(".cp-usados").removeClass("d-none").html(`<b><i class="fas fa-exclamation-triangle mr-1"></i>Nada foi gravado: código da loja já usado por outro registro na mesma empresa.</b>
                    <ul class="mb-0 mt-1 pl-3">${(r.dados.erros || []).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
                    <div class="mt-1">Tire o código em vermelho daqui ou do outro registro e salve de novo.</div>`);
                $m.find(".modal-body").scrollTop(0);
                return false;
            }
            avisarErroApi(r, "Não foi possível gravar o vínculo");
            return false;
        }
        toastr.success(r.dados.message || "Vínculo com a Commerceplus gravado.");
        alterado = false;
        return true;
    };
    $m.on("click", ".cp-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".cp-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        // Código digitado e ainda não confirmado também é alteração: sem isto o envio sairia sem ele
        const digitado = $m.find(".cp-codigo-novo").get().some((c) => c.value.trim());
        if (alterado || digitado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas no vínculo. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/integracao/commerceplus/vinculos/${tipo}/${encodeURIComponent(codigo)}/enviar`, {});
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar à Commerceplus");
        Swal.fire({ icon: "success", title: "Na fila da Commerceplus", text: r.dados.message });
    });
}
