import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > Mercos, compartilhado pelos 7 cadastros que o desktop liga à Mercos: clientes, fornecedores
 * (transportadoras), produtos, formas de pagamento, tipos de recebimento, status e tipos de pedido.
 * Uma linha por empresa com a integração (liberada ao usuário): integrar S/N (menos produto, que segue o "Site" e os
 * parâmetros), segmento do cliente na Mercos e os códigos do registro na Mercos (no produto, um código por unidade de
 * medida). API: GET/PUT /mercos/vinculos/:tipo/:id (consultar e alterar com 1014.01/1014.03 ou 433.11).
 *
 * Campo de integração (regra do CLAUDE.md): o item e o botão só aparecem com a Mercos ligada em alguma empresa
 * liberada ao usuário — GET /integracoes/ativas põe a classe "mercos-ativa" no <body>. Sem a permissão, os botões
 * continuam visíveis e o clique mostra o aviso.
 *
 * Colaboradores (Mais ações > Mercos): abrirVinculoColaboradorMercos(codigo, nome) — por empresa com a integração
 * (cada conta Mercos tem o seu número do usuário): código do usuário na Mercos (o criador do pedido vira o vendedor) e o
 * setor de estoque por tipo de pedido dos pedidos importados. O que vem do desktop (vale com uma conta Mercos só na
 * base) aparece com a etiqueta "do SAX desktop". API: GET/PUT /mercos/colaborador/:id.
 *
 * Uso: nos cadastros com "Mais ações", item ["mercos", "fa-handshake", "Mercos"] + marcarItemMercos(html) e
 * abrirVinculoMercos(tipo, codigo, descricao) no clique; nas listagens sem menu, botaoMercosGrid(tipo, codigo, descricao)
 * dentro do .btn-group da linha (o clique é tratado aqui).
 */

export const TIPOS_MERCOS = {
    cliente: "Cliente", fornecedor: "Fornecedor", produto: "Produto", forma_pagamento: "Forma de pagamento",
    tipo_recebimento: "Tipo de recebimento", status: "Status", tipo_pedido: "Tipo de pedido",
};
const AJUDA = {
    cliente: "Marcado, o cliente é integrado com a Mercos nesta empresa. O código liga o cliente da Mercos a este do Maestria ERP nos pedidos importados; o segmento é o da carteira do cliente na Mercos.",
    fornecedor: "O código liga a transportadora da Mercos a este fornecedor nos pedidos importados.",
    produto: "Os produtos vão à Mercos conforme os parâmetros da integração (\"Site\" no cadastro). Cada unidade de medida tem o seu código na Mercos; os pedidos importados reconhecem o item pelo código e pela unidade.",
    forma_pagamento: "O código liga a condição de pagamento da Mercos a esta forma de pagamento nos pedidos importados.",
    tipo_recebimento: "O código liga a forma de pagamento da Mercos a este tipo de recebimento nos pedidos importados.",
    status: "O código liga o status do pedido na Mercos a este status do Maestria ERP.",
    tipo_pedido: "O código liga o tipo de pedido da Mercos a este tipo de pedido do Maestria ERP.",
};
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
const AVISO_ALTERAR = `Você não tem permissão para alterar o vínculo com a Mercos.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Sincronizar Dados Mercos (433.11)</small>`;

let consulta = null;
const segmentosPorEmpresa = new Map();

/** Confere (uma vez por página) se a Mercos está ligada em alguma empresa liberada e mostra os itens e botões. */
export function verificarMercos() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-mercos")) {
            $("head").append(`<style id="estilo-item-mercos">.item-mercos,.botao-mercos{display:none!important}
                body.mercos-ativa .item-mercos{display:block!important}body.mercos-ativa .botao-mercos{display:inline-block!important}
                .mc-etiqueta.badge-danger .grid-numero,.mc-etiqueta.badge-danger .mc-etiqueta-remover{color:#fff!important}</style>`);
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "mercos") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("mercos-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "mercos" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMercos(html) {
    verificarMercos();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="mercos")/, 'class="dropdown-item item-mercos"');
}

/** Botão ▾ com o item "Mercos", para as listagens que não têm "Mais ações" (dentro do .btn-group da linha). */
export function botaoMercosGrid(tipo, codigo, descricao = "") {
    verificarMercos();
    return `<button type="button" class="btn btn-sm btn-light border dropdown-toggle dropdown-toggle-split botao-mercos" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Mais ações">
            <span class="sr-only">Mais ações</span></button>
        <div class="dropdown-menu dropdown-menu-right"><h6 class="dropdown-header">Integrações</h6>
            <a class="dropdown-item" href="#" data-mercos-tipo="${escapar(tipo)}" data-codigo="${escapar(codigo)}" data-descricao="${escapar(descricao)}"><i class="fas fa-handshake fa-fw mr-2 text-muted"></i>Mercos</a></div>`;
}
if (!window.__mercosVinculoGrid) {
    window.__mercosVinculoGrid = true;
    $(document).on("click", "[data-mercos-tipo]", function (e) {
        e.preventDefault();
        abrirVinculoMercos(String($(this).data("mercos-tipo")), String($(this).data("codigo")), String($(this).data("descricao") || ""));
    });
}

const etiqueta = (c, unidades) => {
    const sigla = c.unidade_id ? ((unidades.find((u) => Number(u.unidade_id) === Number(c.unidade_id)) || {}).sigla || `unid. ${c.unidade_id}`) : "";
    return `<span class="badge badge-light border mc-etiqueta mr-1 mb-1" data-codigo="${escapar(c.codigo)}" data-unidade="${c.unidade_id || ""}" style="font-size:.85rem;font-weight:500">
        <span class="grid-numero">${escapar(c.codigo)}</span>${sigla ? ` <small class="text-muted">${escapar(sigla)}</small>` : ""}<button type="button" class="btn btn-link btn-sm p-0 ml-1 mc-etiqueta-remover" aria-label="Remover o código ${escapar(c.codigo)}" style="line-height:1"><i class="fas fa-times"></i></button></span>`;
};

function linhaEmpresa(e, d) {
    const situacao = e.integracao_ativa === "S"
        ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
        : '<span class="badge badge-secondary">Integração desligada</span>';
    const unidades = d.unidades || [];
    const id = e.empresa_id;
    const integrar = d.integrar_por_empresa ? `<div class="form-group col-12 col-md-4 mb-2">
            <div class="custom-control custom-switch mt-md-4">
                <input type="checkbox" class="custom-control-input mc-integrar" id="mc_integrar_${id}" ${e.integrar === "S" ? "checked" : ""}>
                <label class="custom-control-label" for="mc_integrar_${id}">Integrar com a Mercos</label>
            </div></div>` : "";
    const segmento = d.segmento ? `<div class="form-group col-12 col-md-4 mb-2">
            <label for="mc_segmento_${id}">Segmento na Mercos</label>
            <select class="form-control mc-segmento" id="mc_segmento_${id}" data-valor="${e.segmento || ""}"><option value="">${e.segmento ? escapar(String(e.segmento)) : "Nenhum"}</option></select>
        </div>` : "";
    const largura = 12 - (d.integrar_por_empresa ? 4 : 0) - (d.segmento ? 4 : 0);
    const unidade = unidades.length ? `<select class="form-control mc-unidade" aria-label="Unidade de medida" style="max-width:110px">
            ${unidades.map((u) => `<option value="${u.unidade_id}" ${u.padrao_saida === "S" ? "selected" : ""}>${escapar(u.sigla || u.unidade_id)}</option>`).join("")}</select>` : "";
    return `<div class="card mb-2 mc-empresa" data-empresa="${id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(`${id} - ${e.empresa_nome || ""}`)}</div>${situacao}
        </div>
        <div class="form-row">${integrar}${segmento}
            <div class="form-group col-12 col-md-${largura || 12} mb-2">
                <label for="mc_codigo_${id}">Códigos na Mercos</label>
                <div class="mc-etiquetas d-flex flex-wrap align-items-center">${(e.codigos || []).map((c) => etiqueta(c, unidades)).join("")}</div>
                <div class="input-group input-group-sm">
                    <input type="text" class="form-control mc-codigo-novo" id="mc_codigo_${id}" maxlength="20" inputmode="numeric" placeholder="Código (id) na Mercos" autocomplete="off">
                    ${unidade ? `<div class="input-group-append">${unidade}</div>` : ""}
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary mc-codigo-adicionar" aria-label="Adicionar o código"><i class="fas fa-plus"></i></button></div>
                </div>
                ${d.tipo === "produto" && !unidades.length ? '<p class="campo-alerta mb-0">O produto não tem unidade de medida cadastrada: cadastre a unidade antes de ligar o código.</p>' : ""}
            </div>
        </div>
    </div></div>`;
}

function lerTela($m, d) {
    return $m.find(".mc-empresa").map(function () {
        const $e = $(this);
        const e = {
            empresa_id: Number($e.data("empresa")),
            codigos: $e.find(".mc-etiqueta").map(function () {
                const unidade = Number($(this).data("unidade")) || null;
                return d.tipo === "produto" ? { codigo: String($(this).data("codigo")), unidade_id: unidade } : String($(this).data("codigo"));
            }).get(),
        };
        if (d.integrar_por_empresa) e.integrar = $e.find(".mc-integrar").is(":checked") ? "S" : "N";
        if (d.segmento) {
            const $s = $e.find(".mc-segmento");
            e.segmento = $s.is("input") ? ($s.val().trim() || null) : ($s.val() || null);
        }
        return e;
    }).get();
}

/** Acrescenta o código digitado como etiqueta (sem repetir). Devolve false quando o código é inválido. */
function acrescentarCodigo($empresa, d) {
    const $c = $empresa.find(".mc-codigo-novo");
    const unidade = d.tipo === "produto" ? (Number($empresa.find(".mc-unidade").val()) || null) : null;
    const codigos = $c.val().split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    const invalidos = [];
    for (const codigo of codigos) {
        if (!/^\d{1,20}$/.test(codigo) || !(Number(codigo) > 0)) { invalidos.push(codigo); continue; }
        if (d.tipo === "produto") {
            if (!unidade) { invalidos.push(codigo); continue; }
            // Um código por unidade: o novo troca o da mesma unidade
            $empresa.find(".mc-etiqueta").filter(function () { return Number($(this).data("unidade")) === unidade; }).remove();
        }
        const ja = $empresa.find(".mc-etiqueta").filter(function () { return String($(this).data("codigo")) === codigo; });
        if (!ja.length) $empresa.find(".mc-etiquetas").append(etiqueta({ codigo, unidade_id: unidade }, d.unidades || []));
    }
    $c.val(invalidos.join(" ")).toggleClass("is-invalid", invalidos.length > 0);
    if (invalidos.length) toastr.warning(`Código inválido: ${invalidos.join(", ")}. Use o número (id) do registro na Mercos${d.tipo === "produto" ? " e escolha a unidade" : ""}.`);
    return !invalidos.length;
}

/** Segmentos da Mercos (lidos uma vez por empresa); sem acesso à Mercos, o campo vira número. */
async function carregarSegmentos($m) {
    for (const el of $m.find(".mc-segmento").toArray()) {
        const $s = $(el);
        const empresa = Number($s.closest(".mc-empresa").data("empresa"));
        const valor = String($s.data("valor") || "");
        if (!segmentosPorEmpresa.has(empresa)) {
            segmentosPorEmpresa.set(empresa, api_requisicao("GET", `/mercos/segmentos?empresa=${encodeURIComponent(empresa)}`).then((r) => (r.ok ? r.dados.data || [] : null)).catch(() => null));
        }
        const lista = await segmentosPorEmpresa.get(empresa);
        if (!lista) {
            $s.replaceWith(`<input type="text" class="form-control mc-segmento" id="${el.id}" inputmode="numeric" maxlength="12" value="${escapar(valor)}" placeholder="Número do segmento">
                <p class="ajuda mb-0">Não foi possível ler os segmentos da Mercos agora: informe o número.</p>`);
            continue;
        }
        const extra = valor && !lista.some((s) => String(s.id) === valor) ? `<option value="${escapar(valor)}">${escapar(valor)} (não encontrado na Mercos)</option>` : "";
        $s.html(`<option value="">Nenhum</option>${extra}${lista.map((s) => `<option value="${s.id}">${escapar(s.nome)}</option>`).join("")}`).val(valor);
    }
}

/**
 * Abre a janela do vínculo. tipo: cliente | fornecedor | produto | forma_pagamento | tipo_recebimento | status | tipo_pedido.
 */
export async function abrirVinculoMercos(tipo, codigo, descricao = "") {
    const $m = janela("Mercos", escapar(`${TIPOS_MERCOS[tipo] || "Registro"} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    let d;
    const desenhar = () => {
        const empresas = d.empresas || [];
        const conflitos = d.conflitos || [];
        $m.find(".modal-body").html(`
            <div class="alert alert-danger small py-2 d-none mc-usados" role="alert"></div>
            ${conflitos.length ? `<div class="alert alert-warning small py-2" role="status"><b><i class="fas fa-exclamation-triangle mr-1"></i>Código da Mercos também ligado a outro registro</b> (gravado antes, pelo SAX desktop):
                <ul class="mb-0 mt-1 pl-3">${conflitos.map((c) => `<li>Empresa ${c.empresa}: o código ${escapar(c.codigo)} também está ligado a: ${escapar(TIPOS_MERCOS[tipo] || "registro")} ${escapar(c.registro)}${c.descricao ? ` (${escapar(c.descricao)})` : ""}</li>`).join("")}</ul>
                <div class="mt-1">Na importação vale um só deles: deixe o código só no registro certo.</div></div>` : ""}
            ${empresas.length ? empresas.map((e) => linhaEmpresa(e, d)).join("") : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração Mercos (Parâmetros e Configurações &gt; Integrações &gt; Mercos).</div>'}
            <p class="ajuda mb-0">${AJUDA[tipo] || ""} Um mesmo código da Mercos aponta para um só registro do Maestria ERP na empresa.</p>`);
        carregarSegmentos($m);
        return empresas.length > 0;
    };
    const r = await api_requisicao("GET", `/mercos/vinculos/${encodeURIComponent(tipo)}/${encodeURIComponent(codigo)}`);
    if (!r.ok) {
        if (r.status === 403) { $m.modal("hide"); return avisarErroApi(r, "Sem acesso ao vínculo com a Mercos"); }
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar((r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a Mercos.")}</div>`);
        return;
    }
    d = r.dados;
    if (!desenhar()) return;
    $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary mc-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);

    $m.on("keydown", ".mc-codigo-novo", function (e) {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); acrescentarCodigo($(this).closest(".mc-empresa"), d); }
    });
    $m.on("click", ".mc-codigo-adicionar", function () { acrescentarCodigo($(this).closest(".mc-empresa"), d); });
    $m.on("click", ".mc-etiqueta-remover", function () { $(this).closest(".mc-etiqueta").remove(); });

    const salvar = async () => {
        // Código digitado e ainda não confirmado entra junto
        let ok = true;
        $m.find(".mc-empresa").each(function () { if ($(this).find(".mc-codigo-novo").val().trim() && !acrescentarCodigo($(this), d)) ok = false; });
        if (!ok) return false;
        const empresas = lerTela($m, d);
        const problemas = empresas.filter((e) => e.segmento && !/^\d{1,12}$/.test(String(e.segmento)))
            .map((e) => `Empresa ${e.empresa_id}: o segmento deve ser o número do segmento na Mercos.`);
        if (problemas.length) { Swal.fire({ icon: "warning", title: "Revise o vínculo", html: problemas.map(escapar).join("<br>") }); return false; }
        $m.find(".mc-etiqueta").removeClass("badge-danger text-white").addClass("badge-light");
        $m.find(".mc-usados").addClass("d-none").empty();
        const $b = $m.find(".mc-salvar").prop("disabled", true);
        const g = await api_requisicao("PUT", `/mercos/vinculos/${encodeURIComponent(tipo)}/${encodeURIComponent(codigo)}`, { empresas });
        $b.prop("disabled", false);
        if (!g.ok) {
            const usados = (g.dados && g.dados.usados) || [];
            if (g.status === 422 && usados.length) {
                usados.forEach((u) => $m.find(`.mc-empresa[data-empresa="${u.empresa}"] .mc-etiqueta`).filter(function () { return String($(this).data("codigo")) === String(u.codigo); })
                    .removeClass("badge-light").addClass("badge-danger text-white"));
                $m.find(".mc-usados").removeClass("d-none").html(`<b><i class="fas fa-exclamation-triangle mr-1"></i>Nada foi gravado: código da Mercos já usado por outro registro na mesma empresa.</b>
                    <ul class="mb-0 mt-1 pl-3">${(g.dados.erros || []).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
                    <div class="mt-1">Tire o código em vermelho daqui ou do outro registro e salve de novo.</div>`);
                $m.find(".modal-body").scrollTop(0);
                return false;
            }
            if (g.status === 422 && g.dados && Array.isArray(g.dados.erros)) {
                Swal.fire({ icon: "warning", title: "Revise o vínculo", html: `<ul class="text-left mb-0">${g.dados.erros.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` });
                return false;
            }
            avisarErroApi(g, "Não foi possível gravar o vínculo");
            return false;
        }
        toastr.success(g.dados.message || "Vínculo com a Mercos gravado.");
        return true;
    };
    $m.on("click", ".mc-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
}

/** Colaboradores > Mais ações > Mercos: por empresa, código do usuário na Mercos e setor de estoque por tipo de pedido. */
export async function abrirVinculoColaboradorMercos(codigo, nome = "") {
    const $m = janela("Mercos", escapar(`Colaborador ${codigo}${nome ? ` · ${nome}` : ""}`), "modal-lg");
    const r = await api_requisicao("GET", `/mercos/colaborador/${encodeURIComponent(codigo)}`);
    if (!r.ok) {
        if (r.status === 403) { $m.modal("hide"); return avisarErroApi(r, "Sem acesso ao vínculo com a Mercos"); }
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar((r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a Mercos.")}</div>`);
        return;
    }
    const d = r.dados;
    if (!(d.empresas || []).length) {
        $m.find(".modal-body").html('<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração Mercos (Parâmetros e Configurações &gt; Integrações &gt; Mercos).</div>');
        return;
    }
    const opcoesTipo = (atual) => `<option value="">Escolha o tipo de pedido</option>${(d.tipos_pedido || []).map((t) => `<option value="${t.valor}" ${Number(atual) === t.valor ? "selected" : ""}>${escapar(t.texto)}</option>`).join("")}`;
    // Cada empresa só usa os seus setores; um setor herdado de outra empresa aparece marcado para ser trocado
    const opcoesSetor = (atual, empresa) => `<option value="">Escolha o setor</option>${(d.setores || [])
        .filter((s) => s.empresa === empresa || Number(atual) === s.valor)
        .map((s) => `<option value="${s.valor}" ${Number(atual) === s.valor ? "selected" : ""}>${escapar(s.empresa === empresa ? s.texto : `${s.texto} (de outra empresa: troque)`)}</option>`).join("")}`;
    const linha = (empresa, s = {}) => `<div class="form-row align-items-end mc-setor-linha">
        <div class="form-group col-12 col-md-6 mb-2"><label class="small mb-1">Tipo de pedido</label><select class="form-control mc-tipo">${opcoesTipo(s.tipo_pedido_id)}</select></div>
        <div class="form-group col-10 col-md-5 mb-2"><label class="small mb-1">Setor de estoque</label><select class="form-control mc-setor">${opcoesSetor(s.setor_id, empresa)}</select></div>
        <div class="form-group col-2 col-md-1 mb-2 text-right"><button type="button" class="btn btn-light border mc-setor-remover" aria-label="Remover a linha" title="Remover"><i class="fas fa-trash-alt"></i></button></div>
    </div>`;
    const doDesktop = '<span class="badge badge-light border ml-1">do SAX desktop</span>';
    const cartao = (e) => {
        const id = e.empresa_id;
        const situacao = e.integracao_ativa === "S"
            ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
            : '<span class="badge badge-secondary">Integração desligada</span>';
        return `<div class="card mb-2 mc-colab-empresa" data-empresa="${id}"><div class="card-body p-3">
            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem"><div class="grid-titulo">${escapar(`${id} - ${e.empresa_nome || ""}`)}</div>${situacao}</div>
            <div class="form-group mb-3">
                <label for="mc_colab_codigo_${id}">Código do usuário na Mercos${e.mercos_origem === "desktop" ? doDesktop : ""}</label>
                <input type="text" id="mc_colab_codigo_${id}" class="form-control mc-colab-codigo" maxlength="10" inputmode="numeric" autocomplete="off" value="${escapar(e.mercos_id || "")}" placeholder="Id do usuário na Mercos" style="max-width:220px">
            </div>
            <div class="small font-weight-bold mb-1">Setor de estoque por tipo de pedido${e.setores_origem === "desktop" ? doDesktop : ""}</div>
            <div class="mc-setores">${(e.setores_por_tipo || []).map((s) => linha(id, s)).join("")}</div>
            <button type="button" class="btn btn-outline-secondary btn-sm mc-setor-incluir"><i class="fas fa-plus mr-1"></i>Incluir tipo de pedido</button>
        </div></div>`;
    };
    const temDesktop = (d.empresas || []).some((e) => e.mercos_origem === "desktop" || e.setores_origem === "desktop");
    $m.find(".modal-body").html(`
        <p class="ajuda">Em cada empresa: o número do usuário na Mercos (o pedido feito por ele entra no Maestria ERP com este colaborador como vendedor, quando o cliente não tem vendedor; cada usuário aponta para um só colaborador na empresa) e o setor de onde sai o estoque dos pedidos dele, por tipo de pedido. Sem linha para o tipo, vale o setor padrão da integração.${temDesktop ? " O que está marcado \"do SAX desktop\" foi gravado pelo desktop e vale enquanto a base usa uma conta Mercos só; ao salvar, passa a ser desta empresa." : ""}</p>
        ${(d.empresas || []).map(cartao).join("")}`);
    $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary mc-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    $m.on("click", ".mc-setor-incluir", function () {
        const $e = $(this).closest(".mc-colab-empresa");
        $e.find(".mc-setores").append(linha(Number($e.data("empresa"))));
        $e.find(".mc-setor-linha:last .mc-tipo").trigger("focus");
    });
    $m.on("click", ".mc-setor-remover", function () { $(this).closest(".mc-setor-linha").remove(); });
    $m.on("click", ".mc-salvar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const problemas = [];
        const empresas = $m.find(".mc-colab-empresa").map(function () {
            const $e = $(this);
            const empresa = Number($e.data("empresa"));
            const mercos = $e.find(".mc-colab-codigo").val().trim();
            const setores = $e.find(".mc-setor-linha").map(function () {
                return { tipo_pedido_id: Number($(this).find(".mc-tipo").val()) || null, setor_id: Number($(this).find(".mc-setor").val()) || null };
            }).get().filter((s) => s.tipo_pedido_id || s.setor_id);
            if (mercos && (!/^\d{1,10}$/.test(mercos) || !(Number(mercos) > 0))) problemas.push(`Empresa ${empresa}: o código na Mercos deve ser o número (id) do usuário na Mercos.`);
            const vistos = new Set();
            setores.forEach((s, i) => {
                if (!s.tipo_pedido_id) problemas.push(`Empresa ${empresa}, linha ${i + 1}: escolha o tipo de pedido.`);
                else if (!s.setor_id) problemas.push(`Empresa ${empresa}, linha ${i + 1}: escolha o setor de estoque.`);
                else if (vistos.has(s.tipo_pedido_id)) problemas.push(`Empresa ${empresa}, linha ${i + 1}: o tipo de pedido está repetido (um setor por tipo de pedido).`);
                vistos.add(s.tipo_pedido_id);
            });
            return { empresa_id: empresa, mercos_id: mercos, setores };
        }).get();
        if (problemas.length) return Swal.fire({ icon: "warning", title: "Revise o vínculo", html: `<ul class="text-left mb-0">${problemas.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` });
        const $b = $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", `/mercos/colaborador/${encodeURIComponent(codigo)}`, { empresas });
        $b.prop("disabled", false);
        if (!g.ok) {
            if (g.status === 422 && g.dados && Array.isArray(g.dados.erros)) {
                return Swal.fire({ icon: "warning", title: "Revise o vínculo", html: `<ul class="text-left mb-0">${g.dados.erros.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` });
            }
            return avisarErroApi(g, "Não foi possível gravar o vínculo");
        }
        toastr.success(g.dados.message || "Vínculo com a Mercos gravado.");
        $m.modal("hide");
    });
}
