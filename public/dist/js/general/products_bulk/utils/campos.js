import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "./listagem.js";

/*
 * Passo 2 da Alteração dinâmica de produtos: os campos que podem ser marcados, as buscas de cada um, as variáveis do
 * modelo de descrição, o bloco da Precode e a montagem do corpo "alteracoes" da prévia/efetivação.
 */

export const ROTULOS = {
    grupo: "Grupo", subgrupo: "Subgrupo", categoria: "Categoria", marca: "Marca", modelo: "Modelo", class_fiscal: "Classificação fiscal (NCM)",
    ativo: "Situação", compra_automatica: "Compra automática", estrutura: "Estrutura", descricao: "Descrição", cross_docking: "Cross-docking Precode", skus_precode: "IDs (SKUs) Precode",
};
// Campos com valor escolhido numa busca (e se aceitam "remover")
const CODIGOS = ["grupo", "subgrupo", "categoria", "marca", "modelo", "class_fiscal"];
const ACEITA_REMOVER = new Set(["subgrupo", "categoria", "marca", "modelo"]);

let aoMudar = () => {};
let opcoes = { precode: { empresas: [], centros: [] }, caracteristicas: [] };

const ultimoTrecho = (texto) => {
    const niveis = String(texto || "").split(";").map((t) => t.replace(/^[\s-]+/, "").replace(/[\s:.]+$/, "").trim()).filter(Boolean);
    const ultimo = niveis.pop() || "";
    return ultimo.length < 25 && niveis.length ? `${niveis.pop()} › ${ultimo}` : ultimo;
};

export function acessoNegado(aviso) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}
const permissao = () => avisoPermissao("alterar");

export function marcarCampo(campo, marcado) {
    $(`#marcar_${campo}`).prop("checked", marcado);
    $(`.ad-campo[data-campo=${campo}]`).toggleClass("ad-marcado", marcado);
    aoMudar();
}

function definir(campo, valor, texto) {
    $(`#novo_${campo}`).val(valor);
    $(`#novo_${campo}_texto`).val(texto);
    $(`#remover_${campo}`).prop("checked", false);
    marcarCampo(campo, true);
}

const limparCampo = (campo) => () => { definir(campo, "", ""); marcarCampo(campo, false); };
const temValor = (campo) => () => $(`#novo_${campo}`).val() !== "";

const BUSCAS = {
    grupo: () => abrirBusca({
        titulo: "Novo grupo", endpoint: "/grupo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome, subtitulo: `${Number(g.qtd_subgrupos) || 0} subgrupo(s) · ${Number(g.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: (g) => {
            definir("grupo", g.codigo, `${g.codigo} - ${g.nome}`);
            // O subgrupo escolhido antes pode não existir no grupo novo
            if ($("#novo_subgrupo").val()) { definir("subgrupo", "", ""); marcarCampo("subgrupo", false); toastr["info"]("Escolha de novo o subgrupo, dentro do grupo novo."); }
        },
        aoLimpar: limparCampo("grupo"), temValor: temValor("grupo"),
    }),
    subgrupo: () => {
        const grupo = $("#marcar_grupo").is(":checked") ? $("#novo_grupo").val() : "";
        return abrirBusca({
            titulo: grupo ? `Novo subgrupo (grupo ${grupo})` : "Novo subgrupo (no grupo de cada produto)",
            endpoint: "/subgrupo/", params: grupo ? { cod_grupo: grupo } : {}, placeholder: "Descrição ou código", ordem: { campo: "descricao", ordem: "asc" },
            item: (s) => ({ codigo: s.codigo, titulo: s.descricao, subtitulo: `Código ${s.codigo}${s.cod_grupo !== undefined ? ` · grupo ${s.cod_grupo}${s.grupo_nome ? ` - ${s.grupo_nome}` : ""}` : ""}` }),
            aoSelecionar: (s) => definir("subgrupo", s.codigo, `${s.codigo} - ${s.descricao}`),
            aoLimpar: limparCampo("subgrupo"), temValor: temValor("subgrupo"),
        });
    },
    categoria: () => abrirBusca({
        titulo: "Nova categoria", endpoint: "/categoria/", params: { ativo: "S" }, placeholder: "Descrição ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.descricao }),
        aoSelecionar: (c) => definir("categoria", c.codigo, `${c.codigo} - ${c.descricao}`),
        aoLimpar: limparCampo("categoria"), temValor: temValor("categoria"),
    }),
    marca: () => abrirBusca({
        titulo: "Nova marca", endpoint: "/marca/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao, subtitulo: `${Number(m.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: (m) => definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`),
        aoLimpar: limparCampo("marca"), temValor: temValor("marca"),
    }),
    modelo: () => abrirBusca({
        titulo: "Novo modelo", endpoint: "/modelo_produto/", params: {}, placeholder: "Descrição ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.id, titulo: m.descricao }),
        aoSelecionar: (m) => definir("modelo", m.id, `${m.id} - ${m.descricao}`),
        aoLimpar: limparCampo("modelo"), temValor: temValor("modelo"),
    }),
    class_fiscal: () => abrirBusca({
        titulo: "Nova classificação fiscal (NCM)", endpoint: "/class_fiscal/", placeholder: "NCM (ex.: 8539.51) ou descrição", ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: `${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`, subtitulo: ultimoTrecho(c.descricao) }),
        aoSelecionar: (c) => definir("class_fiscal", c.codigo, `${c.ncm} - ${ultimoTrecho(c.descricao)}`),
        aoLimpar: limparCampo("class_fiscal"), temValor: temValor("class_fiscal"),
    }),
    fornecedor: () => buscarFornecedor({
        titulo: "Fornecedor da compra automática",
        aoSelecionar: (f) => { $("#novo_fornecedor").val(f.codigo); $("#novo_fornecedor_texto").val(textoFornecedor(f)); marcarCampo("compra_automatica", true); },
        aoLimpar: () => { $("#novo_fornecedor").val(""); $("#novo_fornecedor_texto").val(""); aoMudar(); },
        temValor: () => $("#novo_fornecedor").val() !== "",
    }),
    estrutura: () => abrirBusca({
        titulo: "Componente", endpoint: "/produto/cadastro", params: $("#estrutura_acao").val() === "inserir" ? { ativo: "S" } : {},
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)", ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => ({
            codigo: p.codigo, titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`, subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
            detalhes: [{ icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" }, { icone: "fa-cube", texto: p.unidade || "" }],
        }),
        aoSelecionar: (p) => definir("estrutura", p.codigo, `${p.codigo} - ${String(p.descricao || "").trim()}`),
        aoLimpar: limparCampo("estrutura"), temValor: temValor("estrutura"),
    }),
};

/* ------------------------------------------------------------------ descrição: variáveis */

function desenharVariaveis() {
    const grupos = [
        ["Produto", ["PRODUTO.CÓDIGO", "PRODUTO.DESCRIÇÃO", "PRODUTO.DESCRIÇÃO REDUZIDA"]],
        ["Grade", ["GRADE.CÓDIGO", "GRADE.DESCRIÇÃO", "GRADE.DESCRIÇÃO REDUZIDA"]],
        ["Grupo", ["GRUPO.CÓDIGO", "GRUPO.DESCRIÇÃO", "GRUPO.DESCRIÇÃO REDUZIDA"]],
        ["Subgrupo", ["SUBGRUPO.CÓDIGO", "SUBGRUPO.DESCRIÇÃO", "SUBGRUPO.DESCRIÇÃO REDUZIDA"]],
        ...opcoes.caracteristicas.map((c) => {
            const nome = String(c.descricao || "").toUpperCase();
            return [`Característica ${c.descricao}`, ["VALOR", "VALOR_REDUZIDO", "DESCRIÇÃO", "DESCRIÇÃO REDUZIDA"].map((p) => `${nome}.${p}`)];
        }),
    ];
    $("#variaveis_descricao").html(grupos.map(([titulo, vars]) => `<span class="ad-grupo-var">${escapar(titulo)}</span>${vars
        .map((v) => `<button type="button" class="btn btn-light border ad-var" data-var="[${escapar(v)}]">${escapar(v.split(".").slice(1).join("."))}</button>`).join("")}`).join(""));
}

function inserirVariavel(texto) {
    const el = document.getElementById("novo_descricao");
    const ini = el.selectionStart ?? el.value.length;
    const fim = el.selectionEnd ?? el.value.length;
    const antes = el.value.slice(0, ini);
    const espaco = antes && !/\s$/.test(antes) ? " " : "";
    el.value = `${antes}${espaco}${texto}${el.value.slice(fim)}`;
    const pos = (antes + espaco + texto).length;
    el.focus();
    el.setSelectionRange(pos, pos);
    marcarCampo("descricao", true);
}

/* ------------------------------------------------------------------ Precode */

function linhaSku(empresa = "", id = "") {
    const filiais = opcoes.precode.empresas.map((e) => `<option value="${e.filial}" ${String(e.filial) === String(empresa) ? "selected" : ""}>${escapar(`${e.filial} - ${e.nome}`)}</option>`).join("");
    return `<div class="ad-sku"><select class="form-control sku-empresa" aria-label="Filial">${filiais}</select>
        <input type="text" class="form-control sku-id" maxlength="20" placeholder="ID na Precode" value="${escapar(id)}" aria-label="ID na Precode">
        <button type="button" class="btn btn-light border sku-remover" title="Remover"><i class="fas fa-times"></i></button></div>`;
}

function ajustarFilialPrecode() {
    const e = opcoes.precode.empresas.find((x) => String(x.filial) === $("#cd_empresa").val()) || {};
    $(".cd-prazo").toggleClass("d-none", !e.prazo_adicional);
    $(".cd-tipo").toggleClass("d-none", !e.tipo_estoque);
}

/* ------------------------------------------------------------------ corpo */

const numeroBr = (v) => String(v || "").trim();

/** { alteracoes, pendentes: [{ foco, texto }] } para a prévia/efetivação. */
export function montarAlteracoes() {
    const alteracoes = {};
    const pendentes = [];
    const marcado = (c) => $(`#marcar_${c}`).is(":checked");
    for (const campo of CODIGOS) {
        if (!marcado(campo)) continue;
        if (ACEITA_REMOVER.has(campo) && $(`#remover_${campo}`).is(":checked")) { alteracoes[campo] = { valor: 0 }; continue; }
        const valor = $(`#novo_${campo}`).val();
        if (!valor) pendentes.push({ foco: `#novo_${campo}_texto`, texto: `${ROTULOS[campo]}: escolha o novo valor${ACEITA_REMOVER.has(campo) ? " ou marque a opção de remover" : ""}` });
        else alteracoes[campo] = { valor, ...(campo === "class_fiscal" ? { limpar_cest: $("#limpar_cest").is(":checked") } : {}) };
    }
    if (marcado("ativo")) {
        if (!$("#novo_ativo").val()) pendentes.push({ foco: "#novo_ativo", texto: "Situação: escolha Ativo ou Inativo" });
        else alteracoes.ativo = { valor: $("#novo_ativo").val() };
    }
    if (marcado("compra_automatica")) {
        const habilitar = $("#novo_compra_automatica").val();
        const fornecedor = $("#novo_fornecedor").val();
        if (habilitar === "S" && !fornecedor) pendentes.push({ foco: "#novo_fornecedor_texto", texto: "Compra automática: escolha o fornecedor" });
        else alteracoes.compra_automatica = { habilitar, fornecedor: fornecedor || 0 };
    }
    if (marcado("estrutura")) {
        const acao = $("#estrutura_acao").val();
        const subproduto = $("#novo_estrutura").val();
        const quantidade = numeroBr($("#estrutura_quantidade").val());
        if (!subproduto) pendentes.push({ foco: "#novo_estrutura_texto", texto: "Estrutura: escolha o componente" });
        else if (acao === "inserir" && !quantidade) pendentes.push({ foco: "#estrutura_quantidade", texto: "Estrutura: informe a quantidade do componente" });
        else alteracoes.estrutura = { acao, subproduto, quantidade };
    }
    if (marcado("descricao")) {
        const modelo = String($("#novo_descricao").val() || "").trim();
        if (!modelo) pendentes.push({ foco: "#novo_descricao", texto: "Descrição: escreva o modelo (use as variáveis da lista)" });
        else alteracoes.descricao = { modelo };
    }
    if (marcado("cross_docking")) {
        alteracoes.cross_docking = {
            empresa: $("#cd_empresa").val(), integrar: $("#cd_integrar").is(":checked") ? "S" : "N", site_ativo: $("#cd_site").is(":checked") ? "S" : "N",
            sincronizar: $("#cd_sincronizar").val(), saldo: $("#cd_saldo").val(), saldo_fixo: numeroBr($("#cd_saldo_fixo").val()),
            prazo_adicional: $(".cd-prazo").hasClass("d-none") ? null : numeroBr($("#cd_prazo").val()), tipo_estoque: $(".cd-tipo").hasClass("d-none") ? null : $("#cd_tipo").val(),
            centros: $("#cd_centros input:checked").map((_, el) => Number(el.value)).get(),
        };
    }
    if (marcado("skus_precode")) {
        const itens = $("#skus_lista .ad-sku").map((_, el) => ({ empresa: $(el).find(".sku-empresa").val(), precode_id: String($(el).find(".sku-id").val() || "").trim() })).get();
        if (itens.some((i) => !i.precode_id)) pendentes.push({ foco: "#skus_lista .sku-id", texto: "IDs Precode: preencha o ID de cada linha (ou remova a linha)" });
        else alteracoes.skus_precode = { itens };
    }
    if (!Object.keys(alteracoes).length && !pendentes.length) pendentes.push({ foco: "#marcar_grupo", texto: "Marque ao menos uma alteração (classificação, situação, compra automática, estrutura, descrição ou Precode)" });
    return { alteracoes, pendentes };
}

/** Volta o passo 2 ao início. */
export function limparCampos() {
    $(".ad-marcar").prop("checked", false);
    $(".ad-campo").removeClass("ad-marcado");
    $("[id^=novo_]").val("");
    $(".ad-remover, #limpar_cest").prop("checked", false);
    $("#novo_compra_automatica").val("S");
    $("#estrutura_acao").val("inserir");
    $("#estrutura_quantidade").val("");
    $("#skus_lista").empty();
}

/** Liga os eventos do passo 2. `o` = GET /produto_alteracao/opcoes. */
export function iniciarCampos(o, { aoAlterar }) {
    opcoes = o;
    aoMudar = aoAlterar;
    // O que o banco da empresa não tem não aparece
    if (!o.campos.modelo) $("#campo_modelo_wrap").remove();
    if (!o.campos.compra_automatica) $("#campo_compra_automatica").remove();
    if (!o.campos.descricao) $("#secao_descricao").remove(); else desenharVariaveis();
    if (o.campos.precode) {
        $("#secao_precode").removeClass("d-none");
        $("#cd_empresa").html(o.precode.empresas.map((e) => `<option value="${e.filial}">${escapar(`${e.filial} - ${e.nome}`)}</option>`).join(""));
        $("#cd_centros").html(o.precode.centros.length ? o.precode.centros.map((c) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="cd_centro_${c.id}" value="${c.id}"><label class="custom-control-label" for="cd_centro_${c.id}">${escapar(c.descricao)}</label></div>`).join("") : '<span class="small text-muted">Nenhum centro de distribuição ativo.</span>');
        ajustarFilialPrecode();
    }

    $(".ad-marcar").on("change", function () {
        const campo = $(this).closest(".ad-campo").data("campo");
        const aviso = this.checked ? permissao() : "";
        if (aviso) { this.checked = false; return acessoNegado(aviso); }
        marcarCampo(campo, this.checked);
    });
    $(".btn-buscar").on("click", function () {
        const aviso = permissao();
        if (aviso) return acessoNegado(aviso);
        BUSCAS[$(this).data("busca")]();
    });
    $(".ad-texto-busca").on("click", function () { $(this).closest(".input-group").find(".btn-buscar").trigger("click"); });
    $(".ad-remover").on("change", function () {
        const campo = $(this).data("campo");
        const aviso = this.checked ? permissao() : "";
        if (aviso) { this.checked = false; return acessoNegado(aviso); }
        if (this.checked) { $(`#novo_${campo}`).val(""); $(`#novo_${campo}_texto`).val(""); marcarCampo(campo, true); } else aoMudar();
        $(`#novo_${campo}_texto`).attr("placeholder", this.checked ? `Os produtos ficarão sem ${ROTULOS[campo].toLowerCase()}` : `Escolha o novo ${ROTULOS[campo].toLowerCase()}`);
    });
    $("#novo_ativo").on("change", function () {
        const aviso = permissao();
        if (aviso && this.value) { this.value = ""; return acessoNegado(aviso); }
        marcarCampo("ativo", this.value !== "");
    });
    $("#novo_compra_automatica, #limpar_cest").on("change", () => aoMudar());
    $("#estrutura_acao").on("change", () => { $("#estrutura_quantidade").prop("disabled", $("#estrutura_acao").val() === "remover"); aoMudar(); });
    $("#estrutura_quantidade").on("input", () => { if ($("#estrutura_quantidade").val()) marcarCampo("estrutura", true); else aoMudar(); });
    $("#novo_descricao").on("input", () => marcarCampo("descricao", String($("#novo_descricao").val()).trim() !== ""));
    $("#variaveis_descricao").on("click", ".ad-var", function () { inserirVariavel($(this).data("var")); });
    // Precode
    $("#cd_empresa").on("change", () => { ajustarFilialPrecode(); aoMudar(); });
    $("#cd_saldo").on("change", () => { $("#cd_saldo_fixo").prop("disabled", $("#cd_saldo").val() !== "FIXO"); aoMudar(); });
    // Mexer num campo do cross-docking marca o bloco (a caixa do próprio bloco tem o seu evento)
    $("#secao_precode").on("change input", "[data-campo=cross_docking] input:not(.ad-marcar), [data-campo=cross_docking] select", () => {
        if (!$("#marcar_cross_docking").is(":checked")) marcarCampo("cross_docking", true); else aoMudar();
    });
    $("#btnAddSku").on("click", () => { $("#skus_lista").append(linhaSku(o.precode.empresas[0] && o.precode.empresas[0].filial)); marcarCampo("skus_precode", true); });
    $("#skus_lista").on("click", ".sku-remover", function () { $(this).closest(".ad-sku").remove(); aoMudar(); }).on("input change", "input, select", () => aoMudar());
}
