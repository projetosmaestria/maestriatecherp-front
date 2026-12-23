import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > Wapstore, compartilhado por Produtos, Grades e Padronizados (kits) (aba "Wapstore" dos cadastros do desktop):
 * enviar à loja S/N, ativo na loja S/N, código na loja e fotos que vão — do próprio cadastro, valem para todas as empresas — e,
 * por empresa com a integração, a reserva do estoque (produto) e as categorias da loja (produto e kit; a grade usa as do grupo
 * e do subgrupo). API: GET/PUT /integracao/wapstore/vinculos/:tipo/:id e POST .../enviar; as categorias são lidas na loja em
 * GET /integracao/wapstore/empresa/:id/categorias. Na grade, ao salvar dá para aplicar a marcação às variações.
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de integração):
 * marcarItemMenuWapstore() marca o item com a classe "item-wapstore", escondido até GET /integracoes/ativas confirmar (classe
 * "wapstore-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o clique mostra o aviso.
 */

const NOME = { produto: "Produto", grade: "Grade", padronizado: "Padronizado" };
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
const AVISO_ALTERAR = `Você não tem permissão para alterar o vínculo com a Wapstore.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Integrar Objetos Wapstore (433.35)</small>`;
const AVISO_ENVIAR = `Você não tem permissão para enviar à Wapstore.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>${CAMINHO_433} &gt; Marcar Integrar Objetos Wapstore (433.35)</small>`;
const FOTO = { produto: "produto/foto/arquivo", grade: "grade/foto/arquivo", padronizado: "padronizado_cadastro/foto" };
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let consulta = null;

/** Confere (uma vez por página) se a Wapstore está ligada em alguma empresa liberada e mostra os itens do menu. */
export function verificarWapstore() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-wapstore")) {
            $("head").append('<style id="estilo-item-wapstore">.item-wapstore{display:none!important}body.wapstore-ativa .item-wapstore{display:block!important}</style>');
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "wapstore") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("wapstore-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "wapstore" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuWapstore(html) {
    verificarWapstore();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="wapstore")/, 'class="dropdown-item item-wapstore"');
}

const chave = (id, classe, rotulo, marcado, ajuda) => `<div class="form-group col-12 col-md-4 mb-2"><div class="custom-control custom-switch">
    <input type="checkbox" class="custom-control-input ${classe}" id="${id}" ${marcado ? "checked" : ""}><label class="custom-control-label" for="${id}">${rotulo}</label></div><p class="ajuda mb-0">${ajuda}</p></div>`;

const etiqueta = (c) => `<span class="badge badge-light border ws-categoria mr-1 mb-1 text-wrap text-left" data-id="${c.id}" data-descricao="${escapar(c.descricao || "")}" data-principal="${c.principal === "S" ? "S" : "N"}" style="font-size:.85rem;font-weight:500">
    <button type="button" class="btn btn-link btn-sm p-0 mr-1 ws-principal" title="${c.principal === "S" ? "Categoria principal" : "Tornar principal"}" aria-label="${c.principal === "S" ? "Categoria principal" : "Tornar principal"}: ${escapar(c.descricao || c.id)}" aria-pressed="${c.principal === "S"}" style="line-height:1"><i class="${c.principal === "S" ? "fas" : "far"} fa-star"></i></button>${escapar(c.descricao || `Categoria ${c.id}`)}<button type="button" class="btn btn-link btn-sm p-0 ml-1 ws-categoria-remover" aria-label="Remover a categoria ${escapar(c.descricao || c.id)}" style="line-height:1"><i class="fas fa-times"></i></button></span>`;

function blocoEmpresa(e, d) {
    const n = e.empresa_id;
    const situacao = e.integracao_ativa === "S" ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>` : '<span class="badge badge-secondary">Integração desligada</span>';
    const saldo = Number(e.saldo_reserva) ? String(Number(e.saldo_reserva)).replace(".", ",") : "";
    return `<div class="card mb-2 ws-empresa" data-empresa="${n}"><div class="card-body p-3">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem"><div class="grid-titulo">${escapar(`${n} - ${e.empresa_nome || ""}`)}</div>${situacao}</div>
        ${d.usa_reserva ? `<div class="form-row">
            <div class="form-group col-6 mb-2"><label for="ws_reserva_${n}">Reserva do estoque</label>
                <select class="form-control form-control-sm ws-reserva" id="ws_reserva_${n}"><option value="">Sem reserva</option><option value="RESERVA" ${e.reserva === "RESERVA" ? "selected" : ""}>Quantidade</option><option value="RESERVA_PERCENTUAL" ${e.reserva === "RESERVA_PERCENTUAL" ? "selected" : ""}>Percentual do saldo</option></select></div>
            <div class="form-group col-6 mb-2"><label for="ws_saldo_${n}">Quanto reservar</label>
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-right ws-saldo" id="ws_saldo_${n}" maxlength="6" value="${saldo}" placeholder="0"></div>
            <div class="col-12"><p class="ajuda">O que fica reservado não é oferecido na loja.</p></div></div>` : ""}
        ${d.usa_categorias ? `<label for="ws_busca_cat_${n}">Categorias da loja</label>
            <div class="ws-categorias">${(e.categorias || []).map(etiqueta).join("")}</div>
            <input type="search" class="form-control form-control-sm ws-busca-categoria" id="ws_busca_cat_${n}" autocomplete="off" placeholder="Busque a categoria pelo nome">
            <div class="list-group mt-1 d-none ws-lista-categorias" style="max-height:220px;overflow:auto"></div>
            <p class="ajuda mb-0">A estrela marca a categoria principal, obrigatória para o cadastro ir à loja.</p>` : ""}
    </div></div>`;
}

/** Abre a janela do vínculo. tipo: produto | grade | padronizado; codigo e descricao do registro. */
export async function abrirVinculoWapstore(tipo, codigo, descricao = "") {
    const $m = janela("Wapstore", escapar(`${NOME[tipo]} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    const rota = `/integracao/wapstore/vinculos/${tipo}/${encodeURIComponent(codigo)}`;
    const r = await api_requisicao("GET", rota);
    if (!r.ok) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar o vínculo com a Wapstore."}</div>`);
    const d = r.dados;
    const empresas = d.empresas || [];
    if (!empresas.length) return $m.find(".modal-body").html('<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração Wapstore configurada (Parâmetros e Configurações &gt; Integrações &gt; Wapstore).</div>');
    const fotos = d.fotos || [];
    $m.find(".modal-body").html(`
        <div class="alert alert-danger small py-2 d-none ws-erros" role="alert"></div>
        ${d.sku ? "" : '<div class="alert alert-warning small py-2" role="status"><i class="fas fa-exclamation-triangle mr-1"></i>Este cadastro está sem a Identificação 1, usada como SKU na loja.</div>'}
        <div class="form-row">
            ${chave("ws_v_integrar", "ws-integrar", "Enviar à loja", d.integrar === "S", "O cadastro, o estoque e o preço vão para a loja pela fila.")}
            ${chave("ws_v_destacar", "ws-destacar", "Ativo na loja", d.destacar === "S", "Desligado, fica cadastrado na loja sem aparecer para venda.")}
            <div class="form-group col-12 col-md-4 mb-2"><label for="ws_v_codigo">Código na loja</label>
                <input type="text" inputmode="numeric" class="form-control form-control-sm ws-codigo" id="ws_v_codigo" maxlength="10" autocomplete="off" value="${escapar(d.wapstore_id || "")}">
                <p class="ajuda mb-0">Em branco, o envio cadastra na loja e grava o código aqui.</p></div>
        </div>
        <label class="mb-1">Fotos que vão à loja</label>
        <div class="d-flex flex-wrap mb-3" style="gap:.25rem 1.25rem">${fotos.length ? fotos.map((f, i) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ws-foto" id="ws_foto_${f.codigo}" value="${f.codigo}" ${f.enviar === "S" ? "checked" : ""}><label class="custom-control-label" for="ws_foto_${f.codigo}"><img src="${window.api_url}/${FOTO[tipo]}/${f.codigo}?v=${f.seq}" alt="" class="border rounded d-block mb-1" style="width:72px;height:72px;object-fit:contain" onerror="this.remove()">${escapar(`Foto ${i + 1}${f.descricao ? ` · ${f.descricao}` : ""}`)}</label></div>`).join("") : '<span class="text-muted small">Sem fotos no cadastro.</span>'}</div>
        ${d.usa_reserva || d.usa_categorias ? empresas.map((e) => blocoEmpresa(e, d)).join("") : '<p class="ajuda mb-0">A categoria da grade na loja é a do grupo e do subgrupo dela.</p>'}`);
    const ajustar = () => $m.find(".ws-empresa").each(function () { $(this).find(".ws-saldo").prop("disabled", !$(this).find(".ws-reserva").val()); });
    ajustar();

    const $rodape = $m.find(".modal-footer");
    $rodape.prepend(`<button type="button" class="btn btn-outline-primary ws-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(AVISO_ENVIAR)}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    $rodape.append(`<button type="button" class="btn btn-primary ws-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    let alterado = false;
    $m.on("change input", ".ws-integrar, .ws-destacar, .ws-codigo, .ws-foto, .ws-reserva, .ws-saldo", () => { alterado = true; ajustar(); });

    // ---- categorias: lidas da loja na primeira busca de cada empresa
    const categorias = new Map();
    const lerCategorias = (empresa) => {
        if (!categorias.has(empresa)) categorias.set(empresa, api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}/categorias`).then((x) => { if (!x.ok) categorias.delete(empresa); return x; }));
        return categorias.get(empresa);
    };
    const escolhidas = ($e) => $e.find(".ws-categoria").map(function () { return { id: Number($(this).attr("data-id")), descricao: $(this).attr("data-descricao"), principal: $(this).attr("data-principal") }; }).get();
    const mostrarCategorias = async ($e) => {
        const $lista = $e.find(".ws-lista-categorias").removeClass("d-none");
        if (!$lista.children().length) $lista.html('<div class="list-group-item py-2 small text-muted">Lendo as categorias da loja...</div>');
        const x = await lerCategorias(Number($e.data("empresa")));
        if (!x.ok) return $lista.html(`<div class="list-group-item py-2 small text-danger">${escapar((x.dados && x.dados.message) || "Não foi possível ler as categorias da loja.")}</div>`);
        const busca = semAcento($e.find(".ws-busca-categoria").val().trim());
        const ja = new Set(escolhidas($e).map((c) => c.id));
        const achadas = (x.dados.data || []).filter((c) => !ja.has(c.id) && semAcento(c.caminho).includes(busca));
        $lista.html(achadas.slice(0, 50).map((c) => `<button type="button" class="list-group-item list-group-item-action py-2 small ws-categoria-opcao" data-id="${c.id}" data-nome="${escapar(c.nome)}">${escapar(c.caminho)}${c.ativa === "N" ? ' <span class="text-muted">(inativa)</span>' : ""}</button>`).join("")
            || '<div class="list-group-item py-2 small text-muted">Nenhuma categoria encontrada.</div>');
        if (achadas.length > 50 || x.dados.incompleta) $lista.append(`<div class="list-group-item py-2 small text-muted">${x.dados.incompleta ? "A loja não devolveu todas as categorias. Tente de novo." : "Digite mais para reduzir a lista."}</div>`);
    };
    const redesenhar = ($e, lista) => {
        if (lista.length && !lista.some((c) => c.principal === "S")) lista[0].principal = "S";
        $e.find(".ws-categorias").html(lista.map(etiqueta).join(""));
        alterado = true;
    };
    $m.on("focus input", ".ws-busca-categoria", function () { mostrarCategorias($(this).closest(".ws-empresa")); });
    $m.on("click", ".ws-categoria-opcao", function () {
        const $e = $(this).closest(".ws-empresa");
        redesenhar($e, [...escolhidas($e), { id: Number($(this).data("id")), descricao: String($(this).attr("data-nome")), principal: "N" }]);
        $e.find(".ws-busca-categoria").val("");
        $e.find(".ws-lista-categorias").addClass("d-none").empty();
    });
    $m.on("click", ".ws-categoria-remover, .ws-principal", function () {
        const $e = $(this).closest(".ws-empresa");
        const id = Number($(this).closest(".ws-categoria").attr("data-id"));
        const lista = escolhidas($e);
        redesenhar($e, $(this).is(".ws-principal") ? lista.map((c) => ({ ...c, principal: c.id === id ? "S" : "N" })) : lista.filter((c) => c.id !== id));
    });

    const salvar = async () => {
        const corpo = {
            integrar: $m.find(".ws-integrar").is(":checked") ? "S" : "N", destacar: $m.find(".ws-destacar").is(":checked") ? "S" : "N", wapstore_id: $m.find(".ws-codigo").val().trim(),
            fotos: $m.find(".ws-foto:checked").map(function () { return Number($(this).val()); }).get(),
            empresas: $m.find(".ws-empresa").map(function () {
                const $e = $(this);
                const e = { empresa_id: Number($e.data("empresa")) };
                if (d.usa_reserva) Object.assign(e, { reserva: $e.find(".ws-reserva").val(), saldo_reserva: $e.find(".ws-saldo").val().trim() });
                if (d.usa_categorias) e.categorias = escolhidas($e);
                return e;
            }).get(),
        };
        $m.find(".ws-erros").addClass("d-none").empty();
        if (tipo === "grade") {
            const c = await Swal.fire({ icon: "question", title: "Aplicar aos produtos da grade?", showDenyButton: true, showCancelButton: true,
                text: "Gravar \"Enviar à loja\" e \"Ativo na loja\" também em todos os produtos desta grade?", confirmButtonText: "Sim, aplicar aos produtos", denyButtonText: "Só na grade", cancelButtonText: "Voltar" });
            if (c.isDismissed) return false;
            if (c.isConfirmed) corpo.aplicar_produtos = "S";
        }
        const $b = $m.find(".ws-salvar").prop("disabled", true);
        const g = await api_requisicao("PUT", rota, corpo);
        $b.prop("disabled", false);
        if (!g.ok) {
            const erros = (g.dados && g.dados.erros) || [];
            if (g.status !== 422 || !erros.length) { avisarErroApi(g, "Não foi possível gravar o vínculo"); return false; }
            $m.find(".ws-erros").removeClass("d-none").html(`<b><i class="fas fa-exclamation-triangle mr-1"></i>Nada foi gravado.</b><ul class="mb-0 mt-1 pl-3">${erros.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`);
            $m.find(".modal-body").scrollTop(0);
            return false;
        }
        toastr.success(g.dados.message || "Vínculo com a Wapstore gravado.");
        alterado = false;
        return true;
    };
    $m.on("click", ".ws-salvar", async function () { if (!$(this).is("[data-sem-permissao]") && await salvar()) $m.modal("hide"); });
    $m.on("click", ".ws-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        if (alterado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas no vínculo. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const e = await api_requisicao("POST", `${rota}/enviar`, {});
        $b.prop("disabled", false);
        if (!e.ok) return avisarErroApi(e, "Não foi possível enviar à Wapstore");
        Swal.fire({ icon: "success", title: "Na fila da Wapstore", text: e.dados.message });
    });
}
