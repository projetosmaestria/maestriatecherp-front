import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > Tray, compartilhado por Produtos, Grades e Padronizados (kits) (tela "Produto Tray" do desktop): um bloco por
 * empresa com a integração (liberada ao usuário) — integrar S/N, disponível na loja S/N, tipo do código, produto pai, saldo
 * enviado (calculado ou fixo), margem de segurança e os códigos do registro na loja, como etiquetas editáveis. API: GET/PUT
 * /integracao/tray/vinculos/:tipo/:id e POST .../enviar (cadastro, estoque e preço para a fila). Na grade, ao salvar dá para
 * aplicar o "integrar" e o "disponível" às variações (aplicar_produtos = 'S').
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenuTray() marca o item com a classe "item-tray", escondido até GET
 * /integracoes/ativas confirmar (classe "tray-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o
 * clique mostra o aviso.
 */

const ROTULO = { produto: "do produto", grade: "das variações da grade", padronizado: "do kit" };
const NOME = { produto: "Produto", grade: "Grade", padronizado: "Padronizado" };
const IDENTIFICADORES = [["TRAY_ID", "Código do produto"], ["VARIACAO_ID", "Código da variação"], ["REFERENCIA", "Referência"], ["SKU", "SKU"]];
const numeroTela = (v) => (Number(v) ? String(Number(v)).replace(".", ",") : "");
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
const AVISO_ALTERAR = `Você não tem permissão para alterar o vínculo com a Tray.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Integrar Objetos Tray (433.77)</small>`;
const AVISO_ENVIAR = `Você não tem permissão para enviar à Tray.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_433} &gt; Marcar Integrar Objetos Tray (433.77)</small>`;

let consulta = null;

/** Confere (uma vez por página) se a Tray está ligada em alguma empresa liberada e mostra os itens do menu. */
export function verificarTray() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-tray")) {
            $("head").append('<style id="estilo-item-tray">.item-tray{display:none!important}body.tray-ativa .item-tray{display:block!important}.ty-etiqueta.badge-danger .grid-numero,.ty-etiqueta.badge-danger .ty-etiqueta-remover{color:#fff!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "tray") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("tray-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "tray" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuTray(html) {
    verificarTray();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="tray")/, 'class="dropdown-item item-tray"');
}

const etiqueta = (codigo) => `<span class="badge badge-light border ty-etiqueta mr-1 mb-1" data-codigo="${escapar(codigo)}" style="font-size:.85rem;font-weight:500">
    <span class="grid-numero">${escapar(codigo)}</span><button type="button" class="btn btn-link btn-sm p-0 ml-1 ty-etiqueta-remover" aria-label="Remover o código ${escapar(codigo)}" style="line-height:1"><i class="fas fa-times"></i></button></span>`;

function linhaEmpresa(e, tipo) {
    const situacao = e.integracao_ativa === "S"
        ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
        : '<span class="badge badge-secondary">Integração desligada</span>';
    return `<div class="card mb-2 ty-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>${situacao}
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-md-3 mb-2">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input ty-integrar" id="ty_integrar_${e.empresa_id}" ${e.integrar === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="ty_integrar_${e.empresa_id}">Integrar com a loja</label>
                </div>
            </div>
            <div class="form-group col-12 col-md-3 mb-2">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input ty-ativo" id="ty_ativo_${e.empresa_id}" ${e.ativo === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="ty_ativo_${e.empresa_id}">Disponível na loja</label>
                </div>
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="ty_tipo_${e.empresa_id}">Os códigos abaixo são</label>
                <select class="form-control form-control-sm ty-tipo" id="ty_tipo_${e.empresa_id}">${IDENTIFICADORES.filter(([v]) => v !== "SKU" || tipo !== "padronizado").map(([v, t]) => `<option value="${v}" ${v === e.tipo_identificador ? "selected" : ""}>${t}</option>`).join("")}</select>
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="ty_codigo_${e.empresa_id}">Códigos na loja</label>
                <div class="ty-etiquetas d-flex flex-wrap align-items-center">${(e.codigos || []).map(etiqueta).join("")}</div>
                <div class="input-group input-group-sm">
                    <input type="text" inputmode="numeric" class="form-control ty-codigo-novo" id="ty_codigo_${e.empresa_id}" maxlength="60" placeholder="Código na Tray (só números)" autocomplete="off">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary ty-codigo-adicionar" aria-label="Adicionar o código"><i class="fas fa-plus"></i></button></div>
                </div>
                <p class="ajuda mb-0">Enter ou vírgula acrescenta o código. Sem código, o envio cria o anúncio na loja e grava o código aqui.</p>
            </div>
            <div class="form-group col-12 col-md-6 mb-2">
                <label for="ty_agrupador_${e.empresa_id}">Código do produto pai na loja</label>
                <input type="text" inputmode="numeric" class="form-control form-control-sm ty-agrupador" id="ty_agrupador_${e.empresa_id}" maxlength="10" autocomplete="off" value="${escapar(e.agrupador || "")}">
                <p class="ajuda mb-0">Só para variação: o anúncio a que ela pertence.</p>
            </div>
            <div class="form-group col-6 col-md-4 mb-2">
                <label for="ty_saldo_${e.empresa_id}">Saldo enviado</label>
                <select class="form-control form-control-sm ty-saldo" id="ty_saldo_${e.empresa_id}"><option value="CALCULADO">Calculado pelo estoque</option><option value="FIXO" ${e.saldo === "FIXO" ? "selected" : ""}>Fixo</option></select>
            </div>
            <div class="form-group col-6 col-md-4 mb-2">
                <label for="ty_fixo_${e.empresa_id}">Quantidade fixa</label>
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-right ty-fixo" id="ty_fixo_${e.empresa_id}" maxlength="12" value="${numeroTela(e.valor_fixo)}" placeholder="0">
            </div>
            <div class="form-group col-12 col-md-4 mb-2">
                <label for="ty_margem_${e.empresa_id}">Margem de segurança</label>
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-right ty-margem" id="ty_margem_${e.empresa_id}" maxlength="12" value="${numeroTela(e.margem)}" placeholder="0">
                <p class="ajuda mb-0">Quantidade que fica fora do saldo enviado.</p>
            </div>
        </div>
    </div></div>`;
}

/** A quantidade fixa só vale com o saldo fixo; a margem, só com o calculado. */
function ajustarSaldo($empresa) {
    const fixo = $empresa.find(".ty-saldo").val() === "FIXO";
    $empresa.find(".ty-fixo").prop("disabled", !fixo);
    $empresa.find(".ty-margem").prop("disabled", fixo);
}

function lerTela($m) {
    return $m.find(".ty-empresa").map(function () {
        const $e = $(this);
        return {
            empresa_id: Number($e.data("empresa")), integrar: $e.find(".ty-integrar").is(":checked") ? "S" : "N",
            ativo: $e.find(".ty-ativo").is(":checked") ? "S" : "N", tipo_identificador: $e.find(".ty-tipo").val(), agrupador: $e.find(".ty-agrupador").val().trim(),
            saldo: $e.find(".ty-saldo").val(), valor_fixo: $e.find(".ty-fixo").val().trim(), margem: $e.find(".ty-margem").val().trim(),
            codigos: $e.find(".ty-etiqueta").map(function () { return String($(this).data("codigo")); }).get(),
        };
    }).get();
}

/** Acrescenta o código digitado como etiqueta (sem repetir). Devolve false quando o código é inválido. */
function acrescentarCodigo($empresa) {
    const $c = $empresa.find(".ty-codigo-novo");
    const codigos = $c.val().split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    const invalidos = [];
    for (const codigo of codigos) {
        if (!/^\d{1,10}$/.test(codigo)) { invalidos.push(codigo); continue; }
        const ja = $empresa.find(".ty-etiqueta").filter(function () { return String($(this).data("codigo")).toLowerCase() === codigo.toLowerCase(); });
        if (!ja.length) $empresa.find(".ty-etiquetas").append(etiqueta(codigo));
    }
    $c.val(invalidos.join(" ")).toggleClass("is-invalid", invalidos.length > 0);
    if (invalidos.length) toastr.warning(`Código inválido: ${invalidos.join(", ")}. Use só números.`);
    return !invalidos.length;
}

/**
 * Abre a janela do vínculo. tipo: produto | grade | padronizado; codigo e descricao do registro.
 */
export async function abrirVinculoTray(tipo, codigo, descricao = "") {
    const $m = janela("Tray", escapar(`${NOME[tipo]} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    let d;
    const carregar = async () => {
        const r = await api_requisicao("GET", `/integracao/tray/vinculos/${tipo}/${encodeURIComponent(codigo)}`);
        if (!r.ok) {
            $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a Tray."}</div>`);
            return false;
        }
        d = r.dados;
        const empresas = d.empresas || [];
        $m.find(".modal-body").html(`
            <div class="alert alert-danger small py-2 d-none ty-usados" role="alert"></div>
            ${empresas.length ? empresas.map((e) => linhaEmpresa(e, tipo)).join("") : '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração Tray configurada (Parâmetros e Configurações &gt; Integrações &gt; Tray).</div>'}
            <p class="ajuda mb-0">Marcado, o cadastro, o estoque e o preço ${ROTULO[tipo]} vão para a loja pela fila da integração, e os pedidos da loja reconhecem o item pelo código. "Disponível na loja" libera a venda.</p>`);
        $m.find(".ty-empresa").each(function () { ajustarSaldo($(this)); });
        return empresas.length > 0;
    };
    if (!await carregar()) return;
    const $rodape = $m.find(".modal-footer");
    $rodape.prepend(`<button type="button" class="btn btn-outline-primary ty-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(AVISO_ENVIAR)}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    $rodape.append(`<button type="button" class="btn btn-primary ty-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    let alterado = false;

    $m.on("keydown", ".ty-codigo-novo", function (e) {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (acrescentarCodigo($(this).closest(".ty-empresa"))) alterado = true; }
    });
    $m.on("click", ".ty-codigo-adicionar", function () { if (acrescentarCodigo($(this).closest(".ty-empresa"))) alterado = true; });
    $m.on("click", ".ty-etiqueta-remover", function () { $(this).closest(".ty-etiqueta").remove(); alterado = true; });
    $m.on("change input", ".ty-integrar, .ty-ativo, .ty-tipo, .ty-agrupador, .ty-saldo, .ty-fixo, .ty-margem", () => { alterado = true; });
    $m.on("change", ".ty-saldo", function () { ajustarSaldo($(this).closest(".ty-empresa")); });

    const salvar = async () => {
        // Código digitado e ainda não confirmado entra junto
        let ok = true;
        $m.find(".ty-empresa").each(function () { if ($(this).find(".ty-codigo-novo").val().trim() && !acrescentarCodigo($(this))) ok = false; });
        if (!ok) return false;
        const empresas = lerTela($m);
        $m.find(".ty-etiqueta").removeClass("badge-danger text-white").addClass("badge-light");
        $m.find(".ty-usados").addClass("d-none").empty();
        const corpo = { empresas };
        if (tipo === "grade") {
            // Como o desktop: pergunta se a marcação de cada empresa vale também para os produtos da grade
            const c = await Swal.fire({ icon: "question", title: "Aplicar aos produtos da grade?", showDenyButton: true, showCancelButton: true,
                text: "Gravar \"Integrar com a loja\" e \"Disponível na loja\" também em todos os produtos desta grade, em cada empresa?",
                confirmButtonText: "Sim, aplicar aos produtos", denyButtonText: "Só os códigos da grade", cancelButtonText: "Voltar" });
            if (c.isDismissed) return false;
            if (c.isConfirmed) corpo.aplicar_produtos = "S";
        }
        const $b = $m.find(".ty-salvar").prop("disabled", true);
        const r = await api_requisicao("PUT", `/integracao/tray/vinculos/${tipo}/${encodeURIComponent(codigo)}`, corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            const usados = (r.dados && r.dados.usados) || [];
            if (r.status === 422 && usados.length) {
                // Destaca cada código já usado por outro registro na mesma empresa e explica de quem ele é
                usados.forEach((u) => $m.find(`.ty-empresa[data-empresa="${u.empresa}"] .ty-etiqueta`).filter(function () { return String($(this).data("codigo")).toLowerCase() === String(u.codigo).toLowerCase(); })
                    .removeClass("badge-light").addClass("badge-danger text-white"));
                $m.find(".ty-usados").removeClass("d-none").html(`<b><i class="fas fa-exclamation-triangle mr-1"></i>Nada foi gravado: código da loja já usado por outro registro na mesma empresa.</b>
                    <ul class="mb-0 mt-1 pl-3">${(r.dados.erros || []).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
                    <div class="mt-1">Tire o código em vermelho daqui ou do outro registro e salve de novo.</div>`);
                $m.find(".modal-body").scrollTop(0);
                return false;
            }
            avisarErroApi(r, "Não foi possível gravar o vínculo");
            return false;
        }
        toastr.success(r.dados.message || "Vínculo com a Tray gravado.");
        alterado = false;
        return true;
    };
    $m.on("click", ".ty-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".ty-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        // Código digitado e ainda não confirmado também é alteração: sem isto o envio sairia sem ele
        const digitado = $m.find(".ty-codigo-novo").get().some((c) => c.value.trim());
        if (alterado || digitado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas no vínculo. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/integracao/tray/vinculos/${tipo}/${encodeURIComponent(codigo)}/enviar`, {});
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar à Tray");
        Swal.fire({ icon: "success", title: "Na fila da Tray", text: r.dados.message });
    });
}
