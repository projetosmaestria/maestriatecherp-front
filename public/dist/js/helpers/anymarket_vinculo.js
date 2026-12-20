import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > AnyMarket, compartilhado por Produtos, Grades e Padronizados (telas "Produto AnyMarket" do desktop): uma
 * linha por empresa com a integração (liberada ao usuário) — integrar S/N, prazo adicional (dias, vai com o estoque),
 * controle de preço (SKU, anúncio de cada marketplace ou custo), atualizar o cadastro (catálogo, etapa 2) e os códigos do
 * registro na AnyMarket (código do SKU ou id do produto), como etiquetas editáveis. O padronizado (kit) só tem códigos.
 * API: GET/PUT /integracao/anymarket/vinculos/:tipo/:id e POST .../enviar (estoque e preço para a fila; não vale para o
 * padronizado).
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenuAnyMarket() põe no item a classe "item-anymarket", escondido até GET
 * /integracao/anymarket/ativa confirmar (classe "am-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o
 * clique mostra o aviso.
 */

const ROTULO = { produto: "do produto", grade: "da grade", padronizado: "do padronizado" };
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações SAX";
const AVISO_ALTERAR = `Você não tem permissão para alterar o vínculo com a AnyMarket.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Integrar Objetos AnyMarket (433.50)</small>`;
const AVISO_ENVIAR = `Você não tem permissão para enviar à AnyMarket.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_433} &gt; Marcar Integrar Objetos AnyMarket (433.50)</small>`;
const CONTROLES = [["SKU", "Preço do SKU"], ["SKU_MARKETPLACE", "Preço em cada marketplace"], ["COST", "Custo (a AnyMarket calcula o preço)"]];

let consulta = null;

/** Confere (uma vez por página) se a AnyMarket está ligada em alguma empresa liberada e mostra os itens do menu. */
export function verificarAnyMarket() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-anymarket")) {
            $("head").append('<style id="estilo-item-anymarket">.item-anymarket{display:none!important}body.am-ativa .item-anymarket{display:block!important}.am-etiqueta.badge-danger .grid-numero,.am-etiqueta.badge-danger .am-etiqueta-remover,.am-etiqueta.badge-danger .am-etiqueta-tipo{color:#fff!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracao/anymarket/ativa").then((r) => {
            const ativa = !!(r.ok && r.dados && r.dados.ativa);
            $("body").toggleClass("am-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "anymarket" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuAnyMarket(html) {
    verificarAnyMarket();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="anymarket")/, 'class="dropdown-item item-anymarket"');
}

const etiqueta = (c) => `<span class="badge badge-light border am-etiqueta mr-1 mb-1" data-codigo="${escapar(c.codigo)}" data-tipo="${escapar(c.tipo)}" style="font-size:.85rem;font-weight:500">
    <span class="am-etiqueta-tipo text-muted small mr-1">${c.tipo === "ID" ? "ID" : "SKU"}</span><span class="grid-numero">${escapar(c.codigo)}</span><button type="button" class="btn btn-link btn-sm p-0 ml-1 am-etiqueta-remover" aria-label="Remover o código ${escapar(c.codigo)}" style="line-height:1"><i class="fas fa-times"></i></button></span>`;

function linhaEmpresa(e, tipo) {
    const comFilial = tipo !== "padronizado";
    const situacao = e.integracao_ativa === "S"
        ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo SAX Web" : ", pelo SAX desktop"}</span>`
        : '<span class="badge badge-secondary">Integração desligada</span>';
    const id = e.empresa_id;
    return `<div class="card mb-2 am-empresa" data-empresa="${id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(`${id} - ${e.empresa_nome || ""}`)}</div>${situacao}
        </div>
        ${comFilial ? `<div class="form-row">
            <div class="form-group col-12 col-md-4 mb-2">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input am-integrar" id="am_integrar_${id}" ${e.integrar === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="am_integrar_${id}">Integrar com a AnyMarket</label>
                </div>
            </div>
            <div class="form-group col-6 col-md-3 mb-2">
                <label for="am_prazo_${id}">Prazo adicional (dias)</label>
                <input type="number" class="form-control am-prazo" id="am_prazo_${id}" min="0" max="999" step="1" inputmode="numeric" value="${Number(e.prazo_adicional) || 0}">
            </div>
            <div class="form-group col-6 col-md-5 mb-2">
                <label for="am_controle_${id}">Controle de preço</label>
                <select class="form-control am-controle" id="am_controle_${id}">${CONTROLES.map(([v, t]) => `<option value="${v}" ${(e.controle_preco || "SKU") === v ? "selected" : ""}>${t}</option>`).join("")}</select>
            </div>
            <div class="form-group col-12 mb-2">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input am-atualizar" id="am_atualizar_${id}" ${e.atualizar_cadastro === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="am_atualizar_${id}">Atualizar o cadastro na AnyMarket</label>
                </div>
                <p class="ajuda mb-0">Nome, descrição, medidas e fotos vão do SAX para a AnyMarket quando o catálogo for enviado (hoje pelo SAX desktop).</p>
            </div>
        </div>` : ""}
        <div class="form-group mb-0">
            <label for="am_codigo_${id}">Códigos na AnyMarket</label>
            <div class="am-etiquetas d-flex flex-wrap align-items-center">${(e.codigos || []).map(etiqueta).join("")}</div>
            <div class="input-group input-group-sm">
                <div class="input-group-prepend">
                    <select class="custom-select custom-select-sm am-codigo-tipo" aria-label="Tipo do código" style="max-width:7.5rem">
                        <option value="SKU">SKU</option><option value="ID">ID do produto</option>
                    </select>
                </div>
                <input type="text" class="form-control am-codigo-novo" id="am_codigo_${id}" maxlength="20" placeholder="Código na AnyMarket" autocomplete="off">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary am-codigo-adicionar" aria-label="Adicionar o código"><i class="fas fa-plus"></i></button></div>
            </div>
            <p class="ajuda mb-0">Enter ou vírgula acrescenta o código. SKU é o código do SKU (partnerId) na AnyMarket; ID é o número do produto lá. Um mesmo código aponta para um só registro do SAX na empresa.</p>
        </div>
    </div></div>`;
}

function lerTela($m, tipo) {
    return $m.find(".am-empresa").map(function () {
        const $e = $(this);
        const codigos = $e.find(".am-etiqueta").map(function () { return { codigo: String($(this).data("codigo")), tipo: String($(this).data("tipo")) }; }).get();
        if (tipo === "padronizado") return { empresa_id: Number($e.data("empresa")), codigos };
        return {
            empresa_id: Number($e.data("empresa")), integrar: $e.find(".am-integrar").is(":checked") ? "S" : "N",
            prazo_adicional: $e.find(".am-prazo").val() === "" ? 0 : Number($e.find(".am-prazo").val()),
            controle_preco: $e.find(".am-controle").val(), atualizar_cadastro: $e.find(".am-atualizar").is(":checked") ? "S" : "N", codigos,
        };
    }).get();
}

/** Acrescenta o código digitado como etiqueta (sem repetir). Devolve false quando o código é inválido. */
function acrescentarCodigo($empresa) {
    const $c = $empresa.find(".am-codigo-novo");
    const tipoCodigo = $empresa.find(".am-codigo-tipo").val() || "SKU";
    const codigos = $c.val().split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    const invalidos = [];
    for (const codigo of codigos) {
        if (!/^[0-9A-Za-z_.-]{1,20}$/.test(codigo)) { invalidos.push(codigo); continue; }
        const ja = $empresa.find(".am-etiqueta").filter(function () { return String($(this).data("codigo")).toLowerCase() === codigo.toLowerCase() && String($(this).data("tipo")) === tipoCodigo; });
        if (!ja.length) $empresa.find(".am-etiquetas").append(etiqueta({ codigo, tipo: tipoCodigo }));
    }
    $c.val(invalidos.join(" ")).toggleClass("is-invalid", invalidos.length > 0);
    if (invalidos.length) toastr.warning(`Código inválido: ${invalidos.join(", ")}. Use o código da AnyMarket (letras, números, _ . e -, até 20).`);
    return !invalidos.length;
}

/**
 * Abre a janela do vínculo. tipo: produto | grade | padronizado; codigo e descricao do registro.
 */
export async function abrirVinculoAnyMarket(tipo, codigo, descricao = "") {
    const $m = janela("AnyMarket", escapar(`${tipo === "grade" ? "Grade" : tipo === "padronizado" ? "Padronizado" : "Produto"} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    let d;
    const carregar = async () => {
        const r = await api_requisicao("GET", `/integracao/anymarket/vinculos/${tipo}/${encodeURIComponent(codigo)}`);
        if (!r.ok) {
            $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a AnyMarket."}</div>`);
            return false;
        }
        d = r.dados;
        const empresas = d.empresas || [];
        $m.find(".modal-body").html(`
            <div class="alert alert-danger small py-2 d-none am-usados" role="alert"></div>
            ${empresas.length ? empresas.map((e) => linhaEmpresa(e, tipo)).join("") : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração AnyMarket configurada (Parâmetros e Configurações &gt; Integrações &gt; AnyMarket).</div>'}
            <p class="ajuda mb-0">${tipo === "padronizado"
                ? "Com o código da AnyMarket, o padronizado (kit) é reconhecido nos itens dos pedidos e desmembrado nos produtos dele."
                : `Marcado e com o código da AnyMarket, o estoque e o preço ${ROTULO[tipo]} vão para os anúncios pela fila da integração, e os pedidos reconhecem o item. O prazo adicional soma dias à entrega (produto sob encomenda).`}</p>`);
        return empresas.length > 0;
    };
    if (!await carregar()) return;
    const $rodape = $m.find(".modal-footer");
    if (tipo !== "padronizado") {
        $rodape.prepend(`<button type="button" class="btn btn-outline-primary am-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(AVISO_ENVIAR)}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    }
    $rodape.append(`<button type="button" class="btn btn-primary am-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    let alterado = false;

    $m.on("keydown", ".am-codigo-novo", function (e) {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (acrescentarCodigo($(this).closest(".am-empresa"))) alterado = true; }
    });
    $m.on("click", ".am-codigo-adicionar", function () { if (acrescentarCodigo($(this).closest(".am-empresa"))) alterado = true; });
    $m.on("click", ".am-etiqueta-remover", function () { $(this).closest(".am-etiqueta").remove(); alterado = true; });
    $m.on("change input", ".am-integrar, .am-prazo, .am-controle, .am-atualizar", () => { alterado = true; });

    const salvar = async () => {
        // Código digitado e ainda não confirmado entra junto
        let ok = true;
        $m.find(".am-empresa").each(function () { if ($(this).find(".am-codigo-novo").val().trim() && !acrescentarCodigo($(this))) ok = false; });
        if (!ok) return false;
        const empresas = lerTela($m, tipo);
        const problemas = empresas.filter((e) => tipo !== "padronizado" && (!Number.isInteger(e.prazo_adicional) || e.prazo_adicional < 0 || e.prazo_adicional > 999))
            .map((e) => `Empresa ${e.empresa_id}: o prazo adicional deve ser um número inteiro de 0 a 999 dias.`);
        if (problemas.length) { Swal.fire({ icon: "warning", title: "Revise o vínculo", html: problemas.map(escapar).join("<br>") }); return false; }
        $m.find(".am-etiqueta").removeClass("badge-danger text-white").addClass("badge-light");
        $m.find(".am-usados").addClass("d-none").empty();
        const $b = $m.find(".am-salvar").prop("disabled", true);
        const r = await api_requisicao("PUT", `/integracao/anymarket/vinculos/${tipo}/${encodeURIComponent(codigo)}`, { empresas });
        $b.prop("disabled", false);
        if (!r.ok) {
            const usados = (r.dados && r.dados.usados) || [];
            if (r.status === 422 && usados.length) {
                // Destaca cada código já usado por outro registro na mesma empresa e explica de quem ele é
                usados.forEach((u) => $m.find(`.am-empresa[data-empresa="${u.empresa}"] .am-etiqueta`).filter(function () { return String($(this).data("codigo")).toLowerCase() === String(u.codigo).toLowerCase(); })
                    .removeClass("badge-light").addClass("badge-danger text-white"));
                $m.find(".am-usados").removeClass("d-none").html(`<b><i class="fas fa-exclamation-triangle mr-1"></i>Nada foi gravado: código da AnyMarket já usado por outro registro na mesma empresa.</b>
                    <ul class="mb-0 mt-1 pl-3">${(r.dados.erros || []).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
                    <div class="mt-1">Tire o código em vermelho daqui ou do outro registro e salve de novo.</div>`);
                $m.find(".modal-body").scrollTop(0);
                return false;
            }
            avisarErroApi(r, "Não foi possível gravar o vínculo");
            return false;
        }
        toastr.success(r.dados.message || "Vínculo com a AnyMarket gravado.");
        alterado = false;
        return true;
    };
    $m.on("click", ".am-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".am-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        if (alterado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas no vínculo. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/integracao/anymarket/vinculos/${tipo}/${encodeURIComponent(codigo)}/enviar`, {});
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar à AnyMarket");
        Swal.fire({ icon: "success", title: "Na fila da AnyMarket", text: r.dados.message });
    });
}
