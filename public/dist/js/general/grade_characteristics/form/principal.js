import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { escapar } from "../utils/listagem.js";
import { itensMenu, ligarAcoesCaracteristica } from "../utils/acoes.js";

/*
 * Formulário único (criar, editar, visualizar) de Cadastros > Produtos > Características de grade: identificação,
 * valores (texto, reduzido, ID externo e a estrutura do item — os subprodutos que compõem o valor) e a seção
 * "Integrações", que só aparece com Mercos, MaestriaTech Marketplace, Magento ou Wapstore ligados. A API confere tudo de novo
 * (422 com a lista, 409 quando um valor removido está em uso) e mantém o código dos valores ao gravar.
 */

let alterado = false;
let valores = [];
let leitura = false;
let integracoes = { ativa: false, tipo: false };
let proximaOrdem = 1;

const urlBase = () => window.base_url || "";
const numeroTexto = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 7, useGrouping: false }));
const lerNumero = (t) => {
    const s = String(t ?? "").trim();
    if (!s) return null;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? n : NaN;
};
// Repetição sem diferenciar maiúsculas, minúsculas nem acentos (ÚNICO = UNICO), como a API
const chave = (t) => String(t ?? "").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");

// ---------- Valores ----------

function usoValor(v) {
    const qtd = Number(v.qtd_produtos) || 0;
    if (!qtd) return '<span class="text-muted small">Sem uso</span>';
    return `<span class="small" title="Variações de grade com este valor">${qtd} variaç${qtd === 1 ? "ão" : "ões"} em ${Number(v.qtd_grades) || 0} grade${Number(v.qtd_grades) === 1 ? "" : "s"}</span>`;
}

function linhaEstrutura(e, i, j) {
    const dis = leitura ? "disabled" : "";
    const sub = [e.unidade ? `Unidade ${escapar(e.unidade)}` : "", e.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : ""].filter(Boolean).join(" · ");
    return `
        <div class="row align-items-end border-top pt-2 mt-2 es-linha" data-linha="${j}">
            <div class="col-12 col-md-6">
                <div class="grid-titulo">${escapar(e.subproduto)} - ${escapar(e.descricao || "")}</div>
                ${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}
            </div>
            <div class="col-5 col-md-2">
                <div class="form-group mb-1">
                    <label for="es_qtd_${i}_${j}" class="small mb-0 obrigatorio">Quantidade</label>
                    <input type="text" inputmode="decimal" class="form-control form-control-sm text-right es-campo" data-campo="quantidade" id="es_qtd_${i}_${j}" value="${escapar(numeroTexto(e.quantidade))}" ${dis}>
                </div>
            </div>
            <div class="col-5 col-md-2">
                <div class="form-group mb-1">
                    <label for="es_perda_${i}_${j}" class="small mb-0">Perda</label>
                    <input type="text" inputmode="decimal" class="form-control form-control-sm text-right es-campo" data-campo="perda" id="es_perda_${i}_${j}" value="${escapar(numeroTexto(e.perda || ""))}" ${dis}>
                </div>
            </div>
            <div class="col-2 col-md-2 text-right">
                ${leitura ? "" : '<button type="button" class="btn btn-sm btn-outline-danger es-remover mb-1" title="Tirar da estrutura"><i class="fas fa-trash-alt"></i></button>'}
            </div>
        </div>`;
}

function blocoEstrutura(v, i) {
    const lista = v.estrutura || [];
    const vazio = `<p class="text-muted small mb-0">${leitura ? "Sem estrutura." : "Sem subprodutos. Use \"Adicionar subproduto\" para compor este valor."}</p>`;
    return `
        <div class="collapse ${v.estruturaAberta ? "show" : ""} mt-2 vl-estrutura" id="estrutura_${i}">
            <div class="border rounded p-2 bg-light">
                <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <b class="small">Estrutura do item ${escapar(v.valor || "")}</b>
                    ${leitura ? "" : '<button type="button" class="btn btn-sm btn-outline-primary es-adicionar"><i class="fas fa-plus mr-1"></i>Adicionar subproduto</button>'}
                </div>
                ${lista.length ? lista.map((e, j) => linhaEstrutura(e, i, j)).join("") : vazio}
            </div>
        </div>`;
}

function desenhar() {
    $("#resumo_valores").text(valores.length ? `(${valores.length})` : "");
    if (!valores.length) {
        $("#lista_valores").html('<p class="text-muted mb-0">Nenhum valor. Adicione ao menos um.</p>');
        return;
    }
    const dis = leitura ? "disabled" : "";
    $("#lista_valores").html(valores.map((v, i) => {
        const emUso = Number(v.qtd_produtos) > 0;
        const qtdEstrutura = (v.estrutura || []).length;
        return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row align-items-end">
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="valor_${i}" class="obrigatorio">Valor ${i + 1}</label>
                        <input type="text" class="form-control vl-campo" data-campo="valor" id="valor_${i}" maxlength="40" autocomplete="off" value="${escapar(v.valor)}" ${dis}>
                    </div>
                </div>
                <div class="col-7 col-md-3">
                    <div class="form-group">
                        <label for="valor_reduzido_${i}">Valor reduzido</label>
                        <input type="text" class="form-control vl-campo" data-campo="valor_reduzido" id="valor_reduzido_${i}" maxlength="100" autocomplete="off" value="${escapar(v.valor_reduzido || "")}" ${dis}>
                    </div>
                </div>
                <div class="col-5 col-md-2">
                    <div class="form-group">
                        <label for="id_externo_${i}">ID externo</label>
                        <input type="text" class="form-control vl-campo" data-campo="id_externo" id="id_externo_${i}" maxlength="10" autocomplete="off" value="${escapar(v.id_externo || "")}" ${dis}>
                    </div>
                </div>
                <div class="col-12 col-md-3">
                    <div class="form-group d-flex flex-wrap align-items-center justify-content-between" style="gap:.25rem">
                        ${usoValor(v)}
                        <div class="btn-group">
                            <button type="button" class="btn btn-sm btn-light border vl-estrutura-abrir" data-toggle="collapse" data-target="#estrutura_${i}" aria-expanded="${v.estruturaAberta ? "true" : "false"}" title="Estrutura do item (subprodutos)"><i class="fas fa-sitemap mr-1"></i>${qtdEstrutura || ""}</button>
                            ${leitura ? "" : `
                            <button type="button" class="btn btn-sm btn-light border vl-subir" title="Subir" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                            <button type="button" class="btn btn-sm btn-light border vl-descer" title="Descer" ${i === valores.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                            <button type="button" class="btn btn-sm btn-outline-danger vl-remover" ${emUso ? 'disabled title="Valor usado em variações de grade: não pode ser removido"' : 'title="Remover"'}><i class="fas fa-trash-alt"></i></button>`}
                        </div>
                    </div>
                </div>
            </div>
            ${blocoEstrutura(v, i)}
        </div>`;
    }).join(""));
}

// ---------- Gravação ----------

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendencias = [];
    if (!$("#descricao").val().trim()) pendencias.push({ campo: "#descricao", texto: "Descrição" });
    const ordem = $("#ordem").val();
    if (ordem === "" || !/^\d+$/.test(ordem) || Number(ordem) < 1) pendencias.push({ campo: "#ordem", texto: "Ordem (número inteiro a partir de 1)" });
    if (!valores.length) pendencias.push({ campo: "#btn_adicionar_valor", texto: "Ao menos um valor" });
    const vistos = new Map();
    valores.forEach((v, i) => {
        const valor = String(v.valor || "").trim();
        if (!valor) pendencias.push({ campo: `#valor_${i}`, texto: `Valor ${i + 1}` });
        else if (vistos.has(chave(valor))) pendencias.push({ campo: `#valor_${i}`, texto: `Valor repetido: ${vistos.get(chave(valor))} e ${valor}` });
        else vistos.set(chave(valor), valor);
        (v.estrutura || []).forEach((e, j) => {
            const q = lerNumero(e.quantidade);
            if (!(q > 0)) pendencias.push({ campo: `#es_qtd_${i}_${j}`, texto: `Valor ${valor || i + 1}: quantidade do subproduto ${e.subproduto}`, abrir: i });
            const p = lerNumero(e.perda);
            if (p !== null && !(p >= 0)) pendencias.push({ campo: `#es_perda_${i}_${j}`, texto: `Valor ${valor || i + 1}: perda do subproduto ${e.subproduto}`, abrir: i });
        });
    });
    if (!pendencias.length) return true;
    pendencias.forEach((p) => {
        if (p.abrir !== undefined) $(`#estrutura_${p.abrir}`).collapse("show");
        $(p.campo).addClass("is-invalid");
    });
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendencias[0].campo).trigger("focus"));
    return false;
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim(),
        descricao_reduzida: $("#descricao_reduzida").val().trim(),
        ordem: Number($("#ordem").val()),
        valores: valores.map((v) => ({
            codigo: v.codigo || 0,
            valor: String(v.valor || "").trim(),
            valor_reduzido: String(v.valor_reduzido || "").trim(),
            id_externo: String(v.id_externo || "").trim(),
            estrutura: (v.estrutura || []).map((e) => ({ subproduto: e.subproduto, quantidade: lerNumero(e.quantidade), perda: lerNumero(e.perda) || 0 })),
        })),
    };
    // Só manda os campos das integrações quando a seção aparece (oculta = a API mantém o que está gravado)
    if (integracoes.ativa) {
        dados.site = $("#site").is(":checked") ? "S" : "N";
        dados.caracteristica_visual = $("#caracteristica_visual").is(":checked") ? "S" : "N";
        if (integracoes.tipo) dados.tipo_xplug = $("#tipo_xplug").val();
    }
    return dados;
}

async function salvar(modo) {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/carac_grade/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/carac_grade/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        if (resultado.status === 409 && resultado.dados && Array.isArray(resultado.dados.bloqueados)) {
            return Swal.fire({
                icon: "warning", title: "Valor em uso", confirmButtonColor: "#1e1d3f",
                html: `<p class="text-left mb-1"><b>Nada foi gravado. Estes valores não podem sair da lista:</b></p><ul class="text-left small">${resultado.dados.bloqueados.map((b) => `<li>${escapar(b)}</li>`).join("")}</ul>`
                    + '<p class="text-left small mb-0">Troque o valor nas grades que o usam (ou retire a estrutura do item) antes de removê-lo.</p>',
            });
        }
        avisarErroApi(resultado, "Não foi possível salvar a característica");
        return;
    }
    alterado = false;
    const codigo = resultado.dados.codigo;
    toastr["success"](resultado.dados.mensagem || (modo === "edit" ? "Característica atualizada." : `Característica ${codigo} cadastrada.`), "Sucesso");
    (resultado.dados.avisos || []).forEach((a) => toastr["warning"](a));
    setTimeout(() => (location.href = urlBase() + "/general/grade_characteristics/view/" + codigo), 1200);
}

function aplicarIntegracoes(c) {
    $("#card_integracoes").toggleClass("d-none", !integracoes.ativa);
    $("#grupo_tipo_xplug").toggleClass("d-none", !integracoes.tipo);
    if (!c) return;
    $("#site").prop("checked", c.site === "S");
    $("#caracteristica_visual").prop("checked", c.caracteristica_visual === "S");
    $("#tipo_xplug").val(c.tipo_xplug || "");
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/carac_grade/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Característica não encontrada." }, "Característica não disponível");
        location.href = urlBase() + "/general/grade_characteristics";
        return false;
    }
    const c = resultado.dados;
    integracoes = c.integracoes || integracoes;
    proximaOrdem = Number(c.proxima_ordem) || 1;
    $("#descricao").val(c.descricao || "");
    $("#descricao_reduzida").val(c.descricao_reduzida || "");
    // Ordem vazia ou 0 (gravada pelo desktop): sugere o fim da lista
    if (Number(c.ordem) > 0) $("#ordem").val(c.ordem);
    else {
        $("#ordem").val(leitura ? "" : proximaOrdem);
        if (!leitura) $("#ajuda_ordem").text("A ordem estava vazia: sugerimos o fim da lista.");
    }
    valores = (c.valores || []).map((v) => ({ ...v, estrutura: (v.estrutura || []).map((e) => ({ ...e })) }));
    const qtd = Number(c.qtd_grades) || 0;
    $("#uso").text(qtd ? `${qtd} grade${qtd === 1 ? "" : "s"}` : "Nenhuma grade");
    aplicarIntegracoes(c);
    $("#menu_mais_acoes").html(itensMenu(c));
    if (Number(c.qtd_fora_lista) > 0) {
        $("#aviso_fora_lista").removeClass("d-none").html(`<i class="fas fa-exclamation-triangle mr-1"></i>${c.qtd_fora_lista} variaç${c.qtd_fora_lista === 1 ? "ão de grade usa" : "ões de grade usam"} um valor que não está na lista.
            <a href="#" data-acao-carac="fora_lista" data-codigo="${escapar(c.codigo)}" class="alert-link">Ver e substituir</a>`);
    }
    return true;
}

async function carregarContexto() {
    const r = await api_requisicao("GET", "/carac_grade/contexto");
    if (r.ok && r.dados) {
        integracoes = r.dados.integracoes || integracoes;
        proximaOrdem = Number(r.dados.proxima_ordem) || 1;
    }
    $("#ordem").val(proximaOrdem);
    $("#ajuda_ordem").text("Posição nas variações das grades. Sugerimos o fim da lista.");
    aplicarIntegracoes(null);
}

export function iniciarFormulario(modo) {
    $(async function () {
        leitura = modo === "view";
        ligarAcoesCaracteristica();
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "carac_grade", registroId: $("#id").val() });
        } else {
            await carregarContexto();
        }
        desenhar();
        if (leitura) return;

        const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
        const mudou = () => { desenhar(); alterado = true; };
        // Lembra quais estruturas estão abertas para redesenhar sem fechá-las
        $("#lista_valores").on("shown.bs.collapse hidden.bs.collapse", ".vl-estrutura", function (e) {
            const i = indice(this);
            if (valores[i]) valores[i].estruturaAberta = e.type === "shown";
        });
        $("#btn_adicionar_valor").on("click", () => {
            valores.push({ codigo: 0, valor: "", valor_reduzido: "", id_externo: "", qtd_produtos: 0, estrutura: [] });
            mudou();
            $(`#valor_${valores.length - 1}`).trigger("focus");
        });
        $("#lista_valores").on("input", ".vl-campo", function () {
            valores[indice(this)][$(this).data("campo")] = $(this).val();
            alterado = true;
        });
        $("#lista_valores").on("click", ".vl-remover", function () { valores.splice(indice(this), 1); mudou(); });
        $("#lista_valores").on("click", ".vl-subir, .vl-descer", function () {
            const i = indice(this);
            const j = $(this).hasClass("vl-subir") ? i - 1 : i + 1;
            [valores[i], valores[j]] = [valores[j], valores[i]];
            mudou();
        });
        // Estrutura do item: subprodutos pela busca de produto compartilhada
        $("#lista_valores").on("click", ".es-adicionar", function () {
            const i = indice(this);
            buscarProduto({
                titulo: `Subproduto do valor ${valores[i].valor || i + 1}`,
                detalhe: (p) => ((valores[i].estrutura || []).some((e) => Number(e.subproduto) === Number(p.codigo)) ? "Já está na estrutura" : ""),
                aoSelecionar: (p) => {
                    const lista = valores[i].estrutura || (valores[i].estrutura = []);
                    if (lista.some((e) => Number(e.subproduto) === Number(p.codigo))) {
                        toastr["warning"](`O produto ${p.codigo} já está na estrutura deste valor.`);
                        return;
                    }
                    lista.push({ subproduto: Number(p.codigo), descricao: String(p.descricao || "").trim(), unidade: p.unidade || "", ativo: p.ativo || "S", quantidade: 1, perda: 0 });
                    valores[i].estruturaAberta = true;
                    mudou();
                    $(`#es_qtd_${i}_${lista.length - 1}`).trigger("focus").trigger("select");
                },
            });
        });
        $("#lista_valores").on("input", ".es-campo", function () {
            const i = indice(this);
            const j = Number($(this).closest(".es-linha").data("linha"));
            valores[i].estrutura[j][$(this).data("campo")] = $(this).val();
            alterado = true;
        });
        $("#lista_valores").on("click", ".es-remover", function () {
            const i = indice(this);
            valores[i].estrutura.splice(Number($(this).closest(".es-linha").data("linha")), 1);
            mudou();
        });
        // Enter no último valor adiciona outro; nos demais campos, salva
        $("#form-cadastro").on("keydown", "input", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if ($(this).hasClass("vl-campo") && $(this).data("campo") === "valor" && indice(this) === valores.length - 1 && $(this).val().trim()) $("#btn_adicionar_valor").trigger("click");
            else salvar(modo);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#descricao, #descricao_reduzida, #ordem").on("input", () => (alterado = true));
        $("#site, #caracteristica_visual, #tipo_xplug").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        if (modo === "create" && !valores.length) {
            valores.push({ codigo: 0, valor: "", valor_reduzido: "", id_externo: "", qtd_produtos: 0, estrutura: [] });
            desenhar();
        }
        $("#descricao").trigger("focus");
    });
}
