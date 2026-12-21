import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar, moeda } from "./acoes_registro.js";

/*
 * Mais ações > AnyMarket, compartilhado por Produtos, Grades e Padronizados (telas "Produto AnyMarket" do desktop): uma
 * linha por empresa com a integração (liberada ao usuário) — integrar S/N, prazo adicional (dias, vai com o estoque),
 * controle de preço (SKU, anúncio de cada marketplace ou custo), atualizar o cadastro (catálogo) e os códigos do
 * registro na AnyMarket (código do SKU ou id do produto), como etiquetas editáveis. O padronizado (kit) só tem códigos.
 * API: GET/PUT /integracao/anymarket/vinculos/:tipo/:id e POST .../enviar (cadastro, fotos, estoque e preço para a fila;
 * não vale para o padronizado).
 *
 * "Produto na AnyMarket" (produto e grade, empresa com a integração ligada): consulta dos produtos já cadastrados na
 * AnyMarket (GET /integracao/anymarket/empresa/:id/produtos, paginada, pelo SKU/partnerId ou pelo título dentro da
 * página) com o registro do Maestria ERP já ligado a cada SKU ou a sugestão pelo código, e "Ligar" (POST .../vinculos/:tipo/:id/
 * ligar): grava os códigos sem digitar e marca o registro na empresa. Produto da AnyMarket com vários SKUs: "Ligar" em
 * cada SKU; para a grade, "Ligar" no produto (cada variação acha o SKU pelo código).
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenuAnyMarket() põe no item a classe "item-anymarket", escondido até GET
 * /integracao/anymarket/ativa confirmar (classe "am-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o
 * clique mostra o aviso.
 */

const ROTULO = { produto: "do produto", grade: "da grade", padronizado: "do padronizado" };
const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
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
        ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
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
                <p class="ajuda mb-0">Marcado, ao salvar o cadastro no Maestria ERP ${ROTULO[tipo].replace(/^d[oa] /, tipo === "grade" ? "a " : "o ")} vai para a fila e o título, a descrição, o EAN, as medidas, a marca e as categorias são atualizados na AnyMarket. Desmarcado, o cadastro só vai pelo "Enviar agora": se ainda não existe na AnyMarket é criado; se já existe, só é ligado (os códigos são gravados) e o cadastro lá não muda. As fotos vão nos dois casos. Vale com "Enviar o catálogo" ligado na integração.</p>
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
            <p class="ajuda mb-0">Enter ou vírgula acrescenta o código. SKU é o código do SKU (partnerId) na AnyMarket; ID é o número do produto lá. Um mesmo código aponta para um só registro do Maestria ERP na empresa.</p>
        </div>
        ${comFilial && e.integracao_ativa === "S" ? blocoConsulta(id, tipo) : ""}
    </div></div>`;
}

/** Seção "Produto na AnyMarket" da empresa: consulta dos produtos que já estão lá e "Ligar". */
function blocoConsulta(id, tipo) {
    return `<div class="am-consulta mt-3 pt-2 border-top">
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
            <span class="font-weight-bold">Produto na AnyMarket</span>
            <button type="button" class="btn btn-sm btn-outline-secondary ml-auto am-consulta-abrir" aria-expanded="false"><i class="fas fa-search mr-1"></i>Procurar na AnyMarket</button>
        </div>
        <p class="ajuda mb-0">${tipo === "grade"
            ? "A grade já está cadastrada na AnyMarket? Procure o produto lá e clique em \"Ligar\": o código do produto é gravado e cada variação é ligada ao SKU com o mesmo código, sem digitar."
            : "O produto já está cadastrado na AnyMarket? Procure-o lá e clique em \"Ligar\": os códigos do SKU são gravados sem digitar."}</p>
        <div class="am-consulta-corpo d-none mt-2">
            <div class="form-row">
                <div class="col-12 col-md-5 mb-2">
                    <label for="am_busca_sku_${id}" class="small mb-1">SKU (partnerId)</label>
                    <input type="search" class="form-control form-control-sm am-busca-sku" id="am_busca_sku_${id}" maxlength="60" autocomplete="off" placeholder="Código exato do SKU">
                </div>
                <div class="col-12 col-md-7 mb-2">
                    <label for="am_busca_titulo_${id}" class="small mb-1">Título</label>
                    <div class="input-group input-group-sm">
                        <input type="search" class="form-control am-busca-titulo" id="am_busca_titulo_${id}" maxlength="100" autocomplete="off" placeholder="Parte do título">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-primary am-buscar" aria-label="Buscar na AnyMarket"><i class="fas fa-search"></i></button></div>
                    </div>
                </div>
            </div>
            <p class="ajuda mt-n1 mb-2">Pelo SKU a AnyMarket acha o produto direto; o título é procurado na página mostrada (use "Próxima" para ver mais).</p>
            <div class="am-ligar-resultado" role="status" aria-live="polite"></div>
            <div class="am-produtos"></div>
            <div class="am-paginas d-flex flex-wrap align-items-center mt-1" style="gap:.5rem"></div>
        </div>
    </div>`;
}

const POR_PAGINA = 20;

const textoVariacoes = (v) => {
    if (!v) return "";
    if (Array.isArray(v)) return v.map((x) => (x && typeof x === "object" ? `${x.type?.name || x.tipo || x.name || ""}: ${x.description || x.valor || x.value || ""}` : String(x))).join(", ");
    if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${k}: ${x && typeof x === "object" ? (x.description || x.name || "") : x}`).join(", ");
    return String(v);
};

/** Cartão de um produto da AnyMarket, com os SKUs e o botão "Ligar" (no produto ou em cada SKU). */
function cartaoProduto(p, tipo, codigo, podeLigar) {
    const sem = podeLigar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`;
    // SKU já ligado a outro registro: o botão fica discreto (a API recusa e explica de quem é o código)
    const outro = (x) => (tipo === "produto" ? x.produto_sax && Number(x.produto_sax.produto_id) !== Number(codigo) : false);
    const botao = (skuId, rotulo, discreto) => `<button type="button" class="btn btn-sm ${discreto ? "btn-outline-secondary" : "btn-primary"} am-ligar text-nowrap" data-produto="${p.id}" ${skuId ? `data-sku="${skuId}"` : ""} ${sem}><i class="fas fa-link mr-1"></i>${rotulo}</button>`;
    const umSku = p.skus.length === 1;
    const ligarNoProduto = tipo === "grade" || (tipo === "produto" && umSku);
    const gradeEsta = p.grade_sax && Number(p.grade_sax.grade_id) === Number(codigo);
    const seloGrade = p.grade_sax ? `<span class="badge ${gradeEsta ? "badge-success" : "badge-secondary"} text-wrap text-left">${gradeEsta ? "Ligado a esta grade" : escapar(`Ligado à grade ${p.grade_sax.grade_id}${p.grade_sax.descricao ? ` - ${p.grade_sax.descricao}` : ""}`)}</span>` : "";
    const skus = p.skus.map((x) => {
        const esteSax = tipo === "produto" && x.produto_sax && Number(x.produto_sax.produto_id) === Number(codigo);
        const sugestaoEste = x.sugestao_sax && (tipo === "produto" ? Number(x.sugestao_sax.produto_id) === Number(codigo) : Number(x.sugestao_sax.grade_id) === Number(codigo));
        let selo = "";
        if (x.produto_sax) selo = `<span class="badge ${esteSax ? "badge-success" : "badge-secondary"} text-wrap text-left">${esteSax ? "Ligado a este produto" : escapar(`Ligado ao produto ${x.produto_sax.produto_id}${x.produto_sax.descricao ? ` - ${x.produto_sax.descricao}` : ""}`)}</span>`;
        else if (x.sugestao_sax) selo = `<span class="badge ${sugestaoEste ? "badge-info" : "badge-light border"} text-wrap text-left" title="O código do SKU é igual ao código do produto no Maestria ERP">${escapar(`Sugestão: ${sugestaoEste ? (tipo === "grade" ? `variação ${x.sugestao_sax.produto_id} desta grade` : "este produto") : `produto ${x.sugestao_sax.produto_id}${x.sugestao_sax.descricao ? ` - ${x.sugestao_sax.descricao}` : ""}`}`)}</span>`;
        const variacoes = textoVariacoes(x.variacoes);
        const detalhes = [x.ean ? `EAN ${escapar(x.ean)}` : "", x.preco ? `${moeda(x.preco)}${x.preco_venda && x.preco_venda !== x.preco ? ` · venda ${moeda(x.preco_venda)}` : ""}` : "", variacoes ? escapar(variacoes) : ""].filter(Boolean).join(" · ");
        return `<div class="am-sku d-flex flex-wrap align-items-center py-1 border-top" style="gap:.25rem .5rem">
            <div class="flex-grow-1" style="min-width:0">
                <div class="small text-break"><span class="text-muted">SKU</span> <span class="grid-numero">${escapar(x.partner_id || "sem código")}</span> <span class="text-muted">· id ${x.id}</span>${x.titulo && x.titulo !== p.titulo ? ` · ${escapar(x.titulo)}` : ""}${x.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>'}</div>
                ${detalhes ? `<div class="grid-subtitulo text-break">${detalhes}</div>` : ""}
                ${selo ? `<div class="mt-1">${selo}</div>` : ""}
            </div>
            ${tipo === "produto" && !umSku && !esteSax ? botao(x.id, "Ligar este SKU", outro(x)) : ""}
        </div>`;
    }).join("");
    const jaLigado = tipo === "grade" ? gradeEsta : p.skus.some((x) => x.produto_sax && Number(x.produto_sax.produto_id) === Number(codigo));
    return `<div class="card mb-2 am-produto"><div class="card-body p-2">
        <div class="d-flex flex-wrap align-items-start" style="gap:.5rem">
            <div class="flex-grow-1" style="min-width:0">
                <div class="grid-titulo text-break">${escapar(p.titulo || `Produto ${p.id}`)}</div>
                <div class="grid-subtitulo text-break">Produto <span class="grid-numero">${p.id}</span> na AnyMarket${p.marca ? ` · ${escapar(p.marca)}` : ""}${p.categoria ? ` · ${escapar(p.categoria)}` : ""} · ${p.skus.length} SKU(s)${p.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>'}</div>
                ${seloGrade ? `<div class="mt-1">${seloGrade}</div>` : ""}
            </div>
            ${ligarNoProduto && !jaLigado ? botao(tipo === "produto" ? p.skus[0].id : null, "Ligar", tipo === "produto" ? outro(p.skus[0]) : !!p.grade_sax) : ""}
        </div>
        ${skus}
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
                : `Marcado e com o código da AnyMarket, o estoque e o preço ${ROTULO[tipo]} vão para os anúncios pela fila da integração, e os pedidos reconhecem o item. Com "Enviar o catálogo" ligado na integração, o cadastro e as fotos também vão. O prazo adicional soma dias à entrega (produto sob encomenda).`}</p>`);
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
        const linhas = (r.dados.empresas || []).map((e) => {
            const partes = [e.catalogo ? "cadastro e fotos" : "", e.estoque ? `estoque (${e.estoque})` : "", e.preco ? `preço (${e.preco})` : ""].filter(Boolean);
            const nome = (d.empresas || []).find((x) => Number(x.empresa_id) === Number(e.empresa));
            return `<li><b>${escapar(`${e.empresa}${nome && nome.empresa_nome ? ` - ${nome.empresa_nome}` : ""}`)}</b>: ${partes.length ? escapar(partes.join(", ")) : "nada a enviar"}${e.catalogo ? "" : ' <small class="text-muted">(catálogo não enviado: "Enviar o catálogo" desligado na integração)</small>'}${e.por === "DESKTOP" ? ' <small class="text-muted">— pelo SAX desktop</small>' : ""}</li>`;
        }).join("");
        Swal.fire({ icon: "success", title: "Na fila da AnyMarket", html: `${escapar(r.dados.message)}${linhas ? `<ul class="text-left small mt-2 mb-0">${linhas}</ul>` : ""}` });
    });

    // ------------------------------------------------------------------ Produto na AnyMarket: consulta e "Ligar"
    const estado = new Map(); // empresa → { offset, total }
    const buscar = async ($e, offset = 0) => {
        const empresa = Number($e.data("empresa"));
        const sku = $e.find(".am-busca-sku").val().trim();
        const busca = $e.find(".am-busca-titulo").val().trim();
        const $lista = $e.find(".am-produtos").html('<div class="text-muted small py-2"><span class="spinner-border spinner-border-sm mr-2"></span>Consultando a AnyMarket…</div>');
        $e.find(".am-paginas").empty();
        const q = new URLSearchParams({ offset: String(offset), limit: String(POR_PAGINA) });
        if (sku) q.set("sku", sku);
        if (busca) q.set("busca", busca);
        const r = await api_requisicao("GET", `/integracao/anymarket/empresa/${empresa}/produtos?${q.toString()}`);
        if (!r.ok) {
            $lista.html(`<div class="alert alert-warning small py-2 mb-0">${escapar((r.dados && r.dados.message ? String(r.dados.message).replace(/<br\s*\/?>/g, " ") : "") || "Não foi possível consultar os produtos da AnyMarket.")}</div>`);
            return;
        }
        const res = r.dados;
        estado.set(empresa, { offset: Number(res.offset) || 0, total: Number(res.total) || 0 });
        // O que já é deste registro e as sugestões pelo código vêm primeiro
        const peso = (p) => {
            if (tipo === "grade") return p.grade_sax && Number(p.grade_sax.grade_id) === Number(codigo) ? 0 : p.skus.some((x) => x.sugestao_sax && Number(x.sugestao_sax.grade_id) === Number(codigo)) ? 1 : 2;
            if (p.skus.some((x) => x.produto_sax && Number(x.produto_sax.produto_id) === Number(codigo))) return 0;
            return p.skus.some((x) => x.sugestao_sax && Number(x.sugestao_sax.produto_id) === Number(codigo)) ? 1 : 2;
        };
        const lista = (res.data || []).map((p, i) => ({ p, i })).sort((a, b) => peso(a.p) - peso(b.p) || a.i - b.i).map((x) => x.p);
        $lista.html(lista.length ? lista.map((p) => cartaoProduto(p, tipo, codigo, d.pode_alterar)).join("")
            : `<div class="text-muted small py-2">${sku ? `Nenhum produto da AnyMarket com o SKU "${escapar(sku)}".` : busca ? `Nenhum título com "${escapar(busca)}" nesta página. Veja a próxima página ou procure pelo SKU.` : "Nenhum produto cadastrado na AnyMarket desta empresa."}</div>`);
        if (!sku && res.total > POR_PAGINA) {
            const ini = res.offset + 1;
            const fim = Math.min(res.offset + POR_PAGINA, res.total);
            $e.find(".am-paginas").html(`<small class="text-muted mr-auto">${ini.toLocaleString("pt-BR")}–${fim.toLocaleString("pt-BR")} de ${res.total.toLocaleString("pt-BR")} produtos na AnyMarket</small>
                <button type="button" class="btn btn-sm btn-light border am-pagina" data-offset="${Math.max(0, res.offset - POR_PAGINA)}" ${res.offset > 0 ? "" : "disabled"}><i class="fas fa-chevron-left mr-1"></i>Anterior</button>
                <button type="button" class="btn btn-sm btn-light border am-pagina" data-offset="${res.offset + POR_PAGINA}" ${fim < res.total ? "" : "disabled"}>Próxima<i class="fas fa-chevron-right ml-1"></i></button>`);
        }
    };
    const temporizadores = new Map();
    $m.on("click", ".am-consulta-abrir", function () {
        const $e = $(this).closest(".am-empresa");
        const $c = $e.find(".am-consulta-corpo");
        const abrir = $c.hasClass("d-none");
        $c.toggleClass("d-none", !abrir);
        $(this).attr("aria-expanded", abrir ? "true" : "false").html(abrir ? '<i class="fas fa-times mr-1"></i>Fechar a consulta' : '<i class="fas fa-search mr-1"></i>Procurar na AnyMarket');
        if (abrir) {
            if (!$e.find(".am-produto").length) buscar($e, 0);
            $e.find(".am-busca-sku").trigger("focus");
        }
    });
    $m.on("input", ".am-busca-sku, .am-busca-titulo", function () {
        const $e = $(this).closest(".am-empresa");
        const empresa = Number($e.data("empresa"));
        clearTimeout(temporizadores.get(empresa));
        temporizadores.set(empresa, setTimeout(() => buscar($e, 0), 600));
    });
    $m.on("keydown", ".am-busca-sku, .am-busca-titulo", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const $e = $(this).closest(".am-empresa");
        clearTimeout(temporizadores.get(Number($e.data("empresa"))));
        buscar($e, 0);
    });
    $m.on("click", ".am-buscar", function () { buscar($(this).closest(".am-empresa"), 0); });
    $m.on("click", ".am-pagina", function () { buscar($(this).closest(".am-empresa"), Number($(this).data("offset")) || 0); });

    const resultadoLigar = ($e, classe, html) => {
        $e.find(".am-ligar-resultado").html(`<div class="alert alert-${classe} small py-2">${html}</div>`);
        $e.find(".am-ligar-resultado")[0].scrollIntoView({ block: "nearest" });
    };
    const ligar = async ($e, produtoId, skuId) => {
        const empresa = Number($e.data("empresa"));
        const corpo = { empresa_id: empresa, produto_anymarket_id: produtoId };
        if (skuId) corpo.sku_id = skuId;
        $e.find(".am-ligar").prop("disabled", true);
        const r = await api_requisicao("POST", `/integracao/anymarket/vinculos/${tipo}/${encodeURIComponent(codigo)}/ligar`, corpo);
        $e.find(".am-ligar").prop("disabled", false);
        if (!r.ok) {
            const dados = r.dados || {};
            const partes = String(dados.message || "Não foi possível ligar.").split(/<br\s*\/?>/);
            if (r.status === 422 && Array.isArray(dados.skus) && dados.skus.length && !skuId) {
                // O produto da AnyMarket tem vários SKUs: escolher qual deles é este produto
                const sem = d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR)}"`;
                resultadoLigar($e, "warning", `<b>${escapar(partes[0])}</b><div class="d-flex flex-wrap mt-2" style="gap:.5rem">${dados.skus.map((x) => `<button type="button" class="btn btn-sm btn-outline-primary am-ligar" data-produto="${produtoId}" data-sku="${x.id}" ${sem}><i class="fas fa-link mr-1"></i>${escapar(`${x.partner_id || `id ${x.id}`}${x.titulo ? ` - ${x.titulo}` : ""}`)}</button>`).join("")}</div>`);
                return;
            }
            if (r.status === 422) {
                const lista = partes.length > 1 ? (dados.erros && dados.erros.length ? dados.erros : partes.slice(1)) : [];
                resultadoLigar($e, "danger", `<b><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(partes[0])}</b>${lista.length ? `<ul class="mb-0 mt-1 pl-3">${lista.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}${dados.variacoes_sem_sku && dados.variacoes_sem_sku.length ? `<div class="mt-1">Variações sem SKU na AnyMarket: ${escapar(dados.variacoes_sem_sku.join(", "))}</div>` : ""}${lista.some((x) => /já é d/.test(x)) ? '<div class="mt-1">Tire o código do outro registro (Mais ações &gt; AnyMarket dele) e ligue de novo.</div>' : ""}`);
                return;
            }
            avisarErroApi(r, "Não foi possível ligar à AnyMarket");
            return;
        }
        const res = r.dados;
        // Atualiza os códigos e a marcação da empresa com o que foi gravado
        const e = (res.empresas || []).find((x) => Number(x.empresa_id) === empresa);
        if (e) {
            $e.find(".am-etiquetas").html((e.codigos || []).map(etiqueta).join(""));
            $e.find(".am-integrar").prop("checked", e.integrar === "S");
        }
        if (d && Array.isArray(d.empresas)) d.empresas = d.empresas.map((x) => (Number(x.empresa_id) === empresa && e ? { ...x, ...e } : x));
        const extras = [];
        if (tipo === "grade") extras.push(`${Number(res.skus_ligados) || 0} variação(ões) ligada(s) a um SKU.`);
        if (res.variacoes_sem_sku && res.variacoes_sem_sku.length) extras.push(`Variações sem SKU na AnyMarket (não ligadas): ${res.variacoes_sem_sku.join(", ")}.`);
        if (res.skus_sem_variacao && res.skus_sem_variacao.length) extras.push(`SKUs da AnyMarket sem variação no Maestria ERP: ${res.skus_sem_variacao.join(", ")}.`);
        resultadoLigar($e, extras.length > 1 || (res.variacoes_sem_sku || []).length ? "warning" : "success",
            `<b><i class="fas fa-check-circle mr-1"></i>${escapar(res.message || "Ligado à AnyMarket.")}</b>${extras.length ? `<ul class="mb-0 mt-1 pl-3">${extras.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}
            <div class="mt-1">Os códigos já estão gravados. Use "Enviar agora" para mandar já o estoque e o preço (e o cadastro e as fotos, com "Enviar o catálogo" ligado na integração).</div>`);
        toastr.success("Ligado ao produto da AnyMarket.");
        const est = estado.get(empresa);
        buscar($e, est ? est.offset : 0);
    };
    $m.on("click", ".am-ligar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const $e = $(this).closest(".am-empresa");
        if (alterado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de ligar?", text: "Há alterações não salvas no vínculo. Elas precisam ser gravadas antes de ligar ao produto da AnyMarket.", showCancelButton: true, confirmButtonText: "Salvar e ligar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        ligar($e, Number($(this).data("produto")), $(this).data("sku") ? Number($(this).data("sku")) : null);
    });
}
