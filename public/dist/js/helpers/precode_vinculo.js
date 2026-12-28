import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > Precode, compartilhado por Produtos e Grades (tela "Produto Precode" do desktop): a configuração do registro
 * em cada empresa com a integração ativa. API: GET/PUT /precode/vinculos/:tipo/:id e POST .../estoque (pendências de estoque
 * do produto). O envio à Precode é feito pelo SAX desktop.
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada (regra dos campos de integração):
 * marcarItemMenuPrecode() o esconde até GET /integracoes/ativas confirmar (classe "precode-ativa" no <body>).
 */

let consulta = null;

function verificarPrecode() {
    if (consulta) return;
    if (!document.getElementById("estilo-item-precode")) {
        $("head").append('<style id="estilo-item-precode">.item-precode{display:none!important}body.precode-ativa .item-precode{display:block!important}</style>');
    }
    consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
        $("body").toggleClass("precode-ativa", !!(r.ok && ((r.dados.empresas_chaves || {}).precode || []).length));
    }).catch(() => {});
}

/** Marca o item "precode" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenuPrecode(html) {
    verificarPrecode();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="precode")/, 'class="dropdown-item item-precode"');
}

const opcoes = (lista, atual) => Object.entries(lista).map(([k, v]) => `<option value="${k}" ${k === atual ? "selected" : ""}>${escapar(v)}</option>`).join("");
const chave = (e, campo, rotulo) => `<div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="pv_${campo}_${e.empresa}" data-campo="${campo}" ${e[campo] === "S" ? "checked" : ""}><label class="custom-control-label" for="pv_${campo}_${e.empresa}">${rotulo}</label></div>`;
const selecao = (e, campo, rotulo, lista) => `<div class="form-group col-12 col-md-4 mb-2"><label for="pv_${campo}_${e.empresa}">${rotulo}</label><select id="pv_${campo}_${e.empresa}" class="form-control" data-campo="${campo}">${opcoes(lista, e[campo])}</select></div>`;

function cartao(e, d) {
    const id = (campo) => `pv_${campo}_${e.empresa}`;
    const extras = e.centros.filter((c) => !d.centros.some((x) => Number(x.id) === c)).map((c) => ({ id: c, nome: `Centro ${c} (inativo)` }));
    const centros = [...d.centros, ...extras];
    return `<div class="card mb-2 pv-empresa" data-empresa="${e.empresa}"><div class="card-body p-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem"><div class="grid-titulo">${escapar(`${e.empresa} - ${e.nome}`)}</div>
            ${d.tipo === "produto" ? '<button type="button" class="btn btn-sm btn-outline-secondary pv-estoque"><i class="fas fa-boxes mr-1"></i>Enviar estoque</button>' : ""}</div>
        <div class="form-row">
            <div class="col-12 col-md-6">${chave(e, "integrar", "Integrar com a Precode")}</div>
            <div class="col-12 col-md-6">${chave(e, "ativo", "Ativo no painel da Precode")}</div>
            ${selecao(e, "sincronizar", "Estoque enviado", d.opcoes.sincronizar)}
            ${e.usa_tipo_estoque ? selecao(e, "tipo_estoque", "Tipo de estoque", d.opcoes.tipo_estoque) : ""}
            ${selecao(e, "saldo", "Saldo disponível", d.opcoes.saldo)}
            <div class="form-group col-6 col-md-4 mb-2 pv-fixo"><label for="${id("saldo_fixo")}">Saldo fixo</label><input id="${id("saldo_fixo")}" class="form-control" inputmode="decimal" autocomplete="off" data-campo="saldo_fixo" value="${String(e.saldo_fixo).replace(".", ",")}"></div>
            ${e.usa_prazo ? `<div class="form-group col-6 col-md-4 mb-2 pv-fixo"><label for="${id("prazo_adicional")}">Prazo adicional (dias)</label><input id="${id("prazo_adicional")}" class="form-control" inputmode="numeric" autocomplete="off" data-campo="prazo_adicional" value="${e.prazo_adicional}"></div>` : ""}
            ${centros.length ? `<div class="col-12 mb-2 pv-fixo"><div class="mb-1">Centros de distribuição do saldo fixo</div>${centros.map((c) => `<div class="custom-control custom-checkbox custom-control-inline"><input type="checkbox" class="custom-control-input pv-centro" id="${id(`centro${c.id}`)}" value="${c.id}" ${e.centros.includes(Number(c.id)) ? "checked" : ""}><label class="custom-control-label" for="${id(`centro${c.id}`)}">${escapar(c.nome)}</label></div>`).join("")}</div>` : ""}
            ${d.tipo === "grade" ? `<div class="form-group col-12 col-md-4 mb-2"><label for="${id("agrupador")}">Código agrupador</label><input id="${id("agrupador")}" class="form-control" maxlength="20" autocomplete="off" data-campo="agrupador" value="${escapar(e.agrupador)}"></div>` : ""}
            <div class="form-group col-12 ${d.tipo === "grade" ? "col-md-8" : ""} mb-0"><label for="${id("codigos")}">Códigos na Precode</label><input id="${id("codigos")}" class="form-control pv-codigos" autocomplete="off" value="${escapar(e.codigos.join(", "))}">
                <p class="ajuda mb-0">Separe os códigos por vírgula. Até 20 caracteres cada um.</p></div>
        </div></div></div>`;
}

function mostrarFixo($cartao) {
    $cartao.find(".pv-fixo").toggleClass("d-none", $cartao.find("[data-campo=saldo]").val() !== "FIXO");
}

function lerTela($m) {
    return $m.find(".pv-empresa").map(function () {
        const $e = $(this);
        const r = { empresa: Number($e.data("empresa")), codigos: $e.find(".pv-codigos").val().split(/[,;]+/).map((x) => x.trim()).filter(Boolean) };
        $e.find("[data-campo]").each(function () {
            const valor = this.type === "checkbox" ? (this.checked ? "S" : "N") : this.value.trim();
            const numero = ["saldo_fixo", "prazo_adicional"].includes(this.dataset.campo);
            r[this.dataset.campo] = numero ? Number(valor.replace(/\./g, valor.includes(",") ? "" : ".").replace(",", ".") || 0) : valor;
            if (Number.isNaN(r[this.dataset.campo])) r[this.dataset.campo] = -1;
        });
        if ($e.find(".pv-centro").length) r.centros = $e.find(".pv-centro:checked").map(function () { return Number(this.value); }).get();
        return r;
    }).get();
}

/** Abre a janela. tipo: produto | grade; codigo e descricao do registro. */
export async function abrirVinculoPrecode(tipo, codigo, descricao = "") {
    const url = `/precode/vinculos/${tipo}/${encodeURIComponent(codigo)}`;
    const $m = janela("Precode", escapar(`${tipo === "grade" ? "Grade" : "Produto"} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    const r = await api_requisicao("GET", url);
    if (!r.ok) { $m.modal("hide"); return avisarErroApi(r, "Não foi possível abrir a configuração Precode"); }
    const d = r.dados;
    if (!d.empresas.length) {
        $m.find(".modal-body").html('<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a Integração Precode ativa.</div>');
        return;
    }
    $m.find(".modal-body").html(`${d.empresas.map((e) => cartao(e, d)).join("")}<p class="ajuda mb-0">O SAX desktop envia as alterações à Precode.</p>`);
    $m.find(".pv-empresa").each(function () { mostrarFixo($(this)); });
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary pv-salvar"><i class="fas fa-save mr-1"></i>Salvar</button>');
    let salvo = JSON.stringify(lerTela($m));

    async function salvar() {
        const corpo = { empresas: lerTela($m) };
        if (tipo === "grade") {
            const c = await Swal.fire({ icon: "question", title: "Aplicar aos produtos da grade?", text: "Gravar esta configuração também em todos os produtos da grade?", showDenyButton: true, showCancelButton: true, confirmButtonText: "Sim, aplicar aos produtos", denyButtonText: "Só a grade", cancelButtonText: "Voltar" });
            if (c.isDismissed) return false;
            corpo.aplicar_produtos = c.isConfirmed ? "S" : "N";
        }
        const $b = $m.find(".pv-salvar").prop("disabled", true);
        const g = await api_requisicao("PUT", url, corpo);
        $b.prop("disabled", false);
        if (!g.ok) { avisarErroApi(g, "Não foi possível gravar a configuração"); return false; }
        salvo = JSON.stringify(lerTela($m));
        toastr.success(g.dados.message);
        return true;
    }

    $m.on("change", "[data-campo=saldo]", function () { mostrarFixo($(this).closest(".pv-empresa")); });
    $m.on("click", ".pv-salvar", async () => { if (await salvar()) $m.modal("hide"); });
    $m.on("click", ".pv-estoque", async function () {
        const empresa = Number($(this).closest(".pv-empresa").data("empresa"));
        const pendente = JSON.stringify(lerTela($m)) !== salvo;
        const c = await Swal.fire({ icon: "question", title: "Enviar o estoque?", text: `${pendente ? "As alterações desta janela serão salvas. " : ""}O estoque do produto na empresa ${empresa} vai para a fila de envio à Precode.`, showCancelButton: true, confirmButtonText: pendente ? "Salvar e enviar" : "Enviar", cancelButtonText: "Voltar" });
        if (!c.isConfirmed || (pendente && !await salvar())) return;
        const e = await api_requisicao("POST", `${url}/estoque`, { empresa });
        if (!e.ok) return avisarErroApi(e, "Não foi possível enviar o estoque");
        toastr.success(e.dados.message);
    });
}
