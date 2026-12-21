import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > SIS eCommerce, compartilhado por Produtos, Grades e Padronizados (tela de produto SISeCommerce do desktop):
 * uma linha por empresa com a integração (liberada ao usuário) — integrar S/N, prazo adicional (dias, guardado como no
 * desktop) e os códigos do registro na loja (id_sku), como etiquetas editáveis. API: GET/PUT
 * /integracao/sisecommerce/vinculos/:tipo/:id e POST .../enviar (estoque e preço para a fila; não vale para o padronizado).
 * Na grade, como a pergunta do desktop, ao salvar dá para aplicar o "integrar" a todos os produtos da grade
 * (aplicar_produtos = 'S').
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenuSis() marca o item com a classe "item-sisecommerce", escondido até GET /integracoes/ativas
 * confirmar (classe "sis-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o clique mostra o aviso.
 */

const ROTULO = { produto: "do produto", grade: "da grade", padronizado: "do padronizado" };
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
const AVISO_ALTERAR = `Você não tem permissão para alterar o vínculo com a SIS eCommerce.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Sincronizar Dados SISeCommerce (433.71)</small>`;
const AVISO_ENVIAR = `Você não tem permissão para enviar à SIS eCommerce.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_433} &gt; Marcar Sincronizar Dados SISeCommerce (433.71)</small>`;

let consulta = null;

/** Confere (uma vez por página) se a SIS eCommerce está ligada em alguma empresa liberada e mostra os itens do menu. */
export function verificarSisEcommerce() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-sisecommerce")) {
            $("head").append('<style id="estilo-item-sisecommerce">.item-sisecommerce{display:none!important}body.sis-ativa .item-sisecommerce{display:block!important}.sis-etiqueta.badge-danger .grid-numero,.sis-etiqueta.badge-danger .sis-etiqueta-remover{color:#fff!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "sisecommerce") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("sis-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "sisecommerce" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuSis(html) {
    verificarSisEcommerce();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="sisecommerce")/, 'class="dropdown-item item-sisecommerce"');
}

const etiqueta = (codigo) => `<span class="badge badge-light border sis-etiqueta mr-1 mb-1" data-codigo="${escapar(codigo)}" style="font-size:.85rem;font-weight:500">
    <span class="grid-numero">${escapar(codigo)}</span><button type="button" class="btn btn-link btn-sm p-0 ml-1 sis-etiqueta-remover" aria-label="Remover o código ${escapar(codigo)}" style="line-height:1"><i class="fas fa-times"></i></button></span>`;

function linhaEmpresa(e) {
    const situacao = e.integracao_ativa === "S"
        ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
        : '<span class="badge badge-secondary">Integração desligada</span>';
    return `<div class="card mb-2 sis-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>${situacao}
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-md-3 mb-2">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input sis-integrar" id="sis_integrar_${e.empresa_id}" ${e.integrar === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="sis_integrar_${e.empresa_id}">Integrar com a loja</label>
                </div>
            </div>
            <div class="form-group col-12 col-md-3 mb-2">
                <label for="sis_prazo_${e.empresa_id}">Prazo adicional (dias)</label>
                <input type="number" class="form-control sis-prazo" id="sis_prazo_${e.empresa_id}" min="0" max="999" step="1" inputmode="numeric" value="${Number(e.prazo_adicional) || 0}">
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="sis_codigo_${e.empresa_id}">Códigos na loja</label>
                <div class="sis-etiquetas d-flex flex-wrap align-items-center">${(e.codigos || []).map(etiqueta).join("")}</div>
                <div class="input-group input-group-sm">
                    <input type="text" class="form-control sis-codigo-novo" id="sis_codigo_${e.empresa_id}" maxlength="20" placeholder="Número do produto na loja" autocomplete="off">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary sis-codigo-adicionar" aria-label="Adicionar o código"><i class="fas fa-plus"></i></button></div>
                </div>
                <p class="ajuda mb-0">O número (id_sku) do produto na loja. Enter ou vírgula acrescenta o código. Um mesmo código da loja aponta para um só registro do Maestria ERP na empresa.</p>
            </div>
        </div>
    </div></div>`;
}

function lerTela($m) {
    return $m.find(".sis-empresa").map(function () {
        const $e = $(this);
        return {
            empresa_id: Number($e.data("empresa")), integrar: $e.find(".sis-integrar").is(":checked") ? "S" : "N",
            prazo_adicional: $e.find(".sis-prazo").val() === "" ? 0 : Number($e.find(".sis-prazo").val()),
            codigos: $e.find(".sis-etiqueta").map(function () { return String($(this).data("codigo")); }).get(),
        };
    }).get();
}

/** Acrescenta o código digitado como etiqueta (sem repetir). Devolve false quando o código é inválido. */
function acrescentarCodigo($empresa) {
    const $c = $empresa.find(".sis-codigo-novo");
    const codigos = $c.val().split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    const invalidos = [];
    for (const codigo of codigos) {
        if (!/^[0-9A-Za-z_-]{1,20}$/.test(codigo)) { invalidos.push(codigo); continue; }
        const ja = $empresa.find(".sis-etiqueta").filter(function () { return String($(this).data("codigo")).toLowerCase() === codigo.toLowerCase(); });
        if (!ja.length) $empresa.find(".sis-etiquetas").append(etiqueta(codigo));
    }
    $c.val(invalidos.join(" ")).toggleClass("is-invalid", invalidos.length > 0);
    if (invalidos.length) toastr.warning(`Código inválido: ${invalidos.join(", ")}. Use o número do produto na loja (letras, números, _ e -, até 20).`);
    return !invalidos.length;
}

/**
 * Abre a janela do vínculo. tipo: produto | grade | padronizado; codigo e descricao do registro.
 */
export async function abrirVinculoSisEcommerce(tipo, codigo, descricao = "") {
    const $m = janela("SIS eCommerce", escapar(`${tipo === "grade" ? "Grade" : tipo === "padronizado" ? "Padronizado" : "Produto"} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    let d;
    const carregar = async () => {
        const r = await api_requisicao("GET", `/integracao/sisecommerce/vinculos/${tipo}/${encodeURIComponent(codigo)}`);
        if (!r.ok) {
            $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a SIS eCommerce."}</div>`);
            return false;
        }
        d = r.dados;
        const empresas = d.empresas || [];
        $m.find(".modal-body").html(`
            <div class="alert alert-danger small py-2 d-none sis-usados" role="alert"></div>
            ${empresas.length ? empresas.map(linhaEmpresa).join("") : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração SIS eCommerce configurada (Parâmetros e Configurações &gt; Integrações &gt; SIS eCommerce).</div>'}
            <p class="ajuda mb-0">Marcado e com o código da loja, ${tipo === "padronizado" ? "o padronizado é reconhecido nos itens dos pedidos lidos da loja" : `o estoque e o preço ${ROTULO[tipo]} vão para a loja pela fila da integração, e os pedidos da loja reconhecem o item`}. O prazo adicional fica guardado como no SAX desktop (a SIS eCommerce não o recebe pela integração).</p>`);
        return empresas.length > 0;
    };
    if (!await carregar()) return;
    const $rodape = $m.find(".modal-footer");
    if (tipo !== "padronizado") {
        $rodape.prepend(`<button type="button" class="btn btn-outline-primary sis-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(AVISO_ENVIAR)}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    }
    $rodape.append(`<button type="button" class="btn btn-primary sis-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    let alterado = false;

    $m.on("keydown", ".sis-codigo-novo", function (e) {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (acrescentarCodigo($(this).closest(".sis-empresa"))) alterado = true; }
    });
    $m.on("click", ".sis-codigo-adicionar", function () { if (acrescentarCodigo($(this).closest(".sis-empresa"))) alterado = true; });
    $m.on("click", ".sis-etiqueta-remover", function () { $(this).closest(".sis-etiqueta").remove(); alterado = true; });
    $m.on("change input", ".sis-integrar, .sis-prazo", () => { alterado = true; });

    const salvar = async () => {
        // Código digitado e ainda não confirmado entra junto
        let ok = true;
        $m.find(".sis-empresa").each(function () { if ($(this).find(".sis-codigo-novo").val().trim() && !acrescentarCodigo($(this))) ok = false; });
        if (!ok) return false;
        const empresas = lerTela($m);
        const problemas = empresas.filter((e) => !Number.isInteger(e.prazo_adicional) || e.prazo_adicional < 0 || e.prazo_adicional > 999)
            .map((e) => `Empresa ${e.empresa_id}: o prazo adicional deve ser um número inteiro de 0 a 999 dias.`);
        if (problemas.length) { Swal.fire({ icon: "warning", title: "Revise o vínculo", html: problemas.map(escapar).join("<br>") }); return false; }
        $m.find(".sis-etiqueta").removeClass("badge-danger text-white").addClass("badge-light");
        $m.find(".sis-usados").addClass("d-none").empty();
        const corpo = { empresas };
        if (tipo === "grade") {
            // Como o desktop: pergunta se o "integrar" de cada empresa vale também para os produtos da grade
            const c = await Swal.fire({ icon: "question", title: "Aplicar aos produtos da grade?", showDenyButton: true, showCancelButton: true,
                text: "Marcar ou desmarcar \"Integrar com a loja\" também em todos os produtos desta grade, em cada empresa?",
                confirmButtonText: "Sim, aplicar aos produtos", denyButtonText: "Só a grade", cancelButtonText: "Voltar" });
            if (c.isDismissed) return false;
            if (c.isConfirmed) corpo.aplicar_produtos = "S";
        }
        const $b = $m.find(".sis-salvar").prop("disabled", true);
        const r = await api_requisicao("PUT", `/integracao/sisecommerce/vinculos/${tipo}/${encodeURIComponent(codigo)}`, corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            const usados = (r.dados && r.dados.usados) || [];
            if (r.status === 422 && usados.length) {
                // Destaca cada código já usado por outro registro na mesma empresa e explica de quem ele é
                usados.forEach((u) => $m.find(`.sis-empresa[data-empresa="${u.empresa}"] .sis-etiqueta`).filter(function () { return String($(this).data("codigo")).toLowerCase() === String(u.codigo).toLowerCase(); })
                    .removeClass("badge-light").addClass("badge-danger text-white"));
                $m.find(".sis-usados").removeClass("d-none").html(`<b><i class="fas fa-exclamation-triangle mr-1"></i>Nada foi gravado: código da loja já usado por outro registro na mesma empresa.</b>
                    <ul class="mb-0 mt-1 pl-3">${(r.dados.erros || []).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
                    <div class="mt-1">Tire o código em vermelho daqui ou do outro registro e salve de novo.</div>`);
                $m.find(".modal-body").scrollTop(0);
                return false;
            }
            avisarErroApi(r, "Não foi possível gravar o vínculo");
            return false;
        }
        toastr.success(r.dados.message || "Vínculo com a SIS eCommerce gravado.");
        alterado = false;
        return true;
    };
    $m.on("click", ".sis-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".sis-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        if (alterado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas no vínculo. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/integracao/sisecommerce/vinculos/${tipo}/${encodeURIComponent(codigo)}/enviar`, {});
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar à SIS eCommerce");
        Swal.fire({ icon: "success", title: "Na fila da SIS eCommerce", text: r.dados.message });
    });
}
