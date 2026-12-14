/*
 * Dados adicionais do cadastro de clientes (campos que antes só o SAX desktop gravava): condições comerciais e padrões,
 * CRM, observações, dados pessoais, referências, restrições externas (Serasa), produção e e-commerce.
 * Os campos e os tipos vêm da view (app/Views/general/clients/form_dados_adicionais.php, JSON #tipos_dados_adicionais);
 * a API é controllers/geral/cliente_dados_adicionais.js. Usado por form/principal.js nos três modos.
 *
 *   iniciarDadosAdicionais({ modo, opcoes })   opções das listas (GET /cliente/parametros → opcoes.adicionais) e eventos
 *   preencherDadosAdicionais(cliente)
 *   coletarDadosAdicionais(dados, cliente)      acrescenta os campos ao corpo do POST/PUT
 *   validarDadosAdicionais(pendentes)           acrescenta { campo, texto } dos campos inválidos
 */
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

let tipos = {};
let opcoesAd = null;
let modoAtual = "create";

const somenteDigitos = (v) => String(v || "").replace(/\D/g, "");
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const pessoaFisica = () => $("#tipo_f").is(":checked");
const grupoDe = (campo) => $(`#${campo}`).closest("[data-grupo-adicional]").data("grupo-adicional") || "";
// Campos que só seguem em certas condições
const PESSOAIS = () => $("#secao_pessoais").find("input, select, textarea").map((i, e) => e.id).get();

function aviso(acao) {
    const texto = avisoPermissao(acao);
    if (!texto) return true;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: texto, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return false;
}

function definir(campo, valor, texto) {
    $(`#${campo}`).val(valor || 0).trigger("change");
    $(`#${campo}_texto`).val(valor && String(valor) !== "0" ? texto : "");
}

const BUSCAS = {
    fornecedor_padrao_id: () => abrirBusca({
        ...configBuscaFornecedor({ titulo: "Fornecedor padrão" }),
        aoSelecionar: (f) => definir("fornecedor_padrao_id", f.codigo, textoFornecedor(f)),
        aoLimpar: () => definir("fornecedor_padrao_id", 0, ""),
        temValor: () => !!Number($("#fornecedor_padrao_id").val()),
    }),
    representante_id: () => abrirBusca({
        ...configBuscaCliente({ titulo: "Representante legal" }),
        aoSelecionar: (c) => {
            if (String(c.codigo) === String($("#id").val() || "")) {
                toastr["warning"]("Escolha outro cliente como representante legal.");
                return;
            }
            definir("representante_id", c.codigo, textoCliente(c));
        },
        aoLimpar: () => definir("representante_id", 0, ""),
        temValor: () => !!$("#representante_id").val() && String($("#representante_id").val()) !== "0",
    }),
    lig_id_plano_financeiro: () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro padrão" }),
        aoSelecionar: (p) => definir("lig_id_plano_financeiro", p.codigo, textoPlanoFinanceiro(p)),
        aoLimpar: () => definir("lig_id_plano_financeiro", 0, ""),
        temValor: () => !!Number($("#lig_id_plano_financeiro").val()),
    }),
};

/** Opções de um select a partir de [{ codigo, descricao, ativo }]. */
function opcoesSelect(id, itens, vazio, rotulo = (i) => i.descricao) {
    const $s = $(`#${id}`);
    if (!$s.length) return;
    $s.empty().append(new Option(vazio, "0"));
    (itens || []).forEach((i) => $s.append(new Option(`${rotulo(i)}${i.ativo === "N" ? " (inativa)" : ""}`, i.codigo)));
}

/** Valor gravado que não está nas opções (ex.: inativo ou de empresa não liberada): mostrado mesmo assim. */
function garantirOpcao(id, valor) {
    const $s = $(`#${id}`);
    if (!valor || String(valor) === "0" || $s.find(`option[value="${valor}"]`).length) return;
    $s.append(new Option(`Código ${valor}`, valor));
}

export function iniciarDadosAdicionais({ modo, opcoes }) {
    modoAtual = modo;
    try {
        tipos = JSON.parse(document.getElementById("tipos_dados_adicionais")?.textContent || "{}");
    } catch (e) {
        tipos = {};
    }
    opcoesAd = (opcoes && opcoes.adicionais) || {};
    opcoesSelect("transacao_padrao_id", opcoesAd.transacoes, "Nenhuma", (t) => `${t.descricao} (empresa ${t.filial})`);
    opcoesSelect("empresa_padrao_id", opcoesAd.empresas, "Nenhuma", (e) => `${e.codigo} - ${e.descricao}`);
    opcoesSelect("midia_crm_id", opcoesAd.midias, "Nenhuma");
    opcoesSelect("campanha_crm_id", opcoesAd.campanhas, "Nenhuma");
    opcoesSelect("evento_crm_id", opcoesAd.eventos, "Nenhum");
    // E-commerce só com integração de loja virtual ligada numa empresa liberada
    $("#card_secao_ecommerce").toggleClass("d-none", !opcoesAd.integracao_loja);
    // Opção do Simples para IBS/CBS: some sem o script da reforma tributária na base
    $(".grupo-opcao-simples-ibscbs").toggleClass("d-none", !opcoesAd.tem_opcao_simples_ibscbs);
    if (modo === "create") {
        // Recadastro: no cadastro novo é a data de hoje (gravada pela API); plano financeiro só depois de gravar
        $("#data_recad").prop("disabled", true);
        $("#lig_id_plano_financeiro_texto").prop("disabled", true).closest(".form-group").find("button").prop("disabled", true);
        $("#tipo_assinante").val("OU");
        $("#estado_civil").val("S");
        $("#regime_bens_conjuge").val("P");
        $("#tipo_upload").val("RST");
    }
    if (modo === "view") return;

    // Campos com permissão própria: sem ela o campo não muda e o clique mostra o aviso (nada some da tela)
    [["#data_recad", "recadastro"], ["#perc_desc_adicional_financeiro", "desconto-financeiro"], ["#data_ult_contato", "ult-contato"]].forEach(([seletor, acao]) => {
        if (!avisoPermissao(acao)) return;
        $(seletor).prop("readonly", true).on("mousedown keydown", (e) => {
            if (e.key === "Tab") return;
            e.preventDefault();
            aviso(acao);
        });
    });
    $("#form-cliente").on("click", ".btn-buscar, .campo-busca", function () {
        const nome = $(this).data("campo");
        if (BUSCAS[nome] && !$(this).prop("disabled")) BUSCAS[nome]();
    });
    $("#regime_tribut").on("change", atualizarOpcaoSimples);
    atualizarOpcaoSimples();
    $("#cpf_conjuge").on("input", function () {
        const d = somenteDigitos($(this).val()).slice(0, 11);
        $(this).val(d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2"));
    });
}

/** A opção do Simples para IBS/CBS só se aplica ao regime Simples (S ou SE), como no desktop. */
function atualizarOpcaoSimples() {
    if (modoAtual === "view") return;
    $("#opcao_simples_ibscbs").prop("disabled", !["S", "SE"].includes($("#regime_tribut").val()));
}

export function preencherDadosAdicionais(c) {
    Object.entries(tipos).forEach(([campo, tipo]) => {
        const $c = $(`#${campo}`);
        if (!$c.length) return;
        let v = c[campo];
        if (tipo === "sn") { $c.prop("checked", v === "S"); return; }
        if (tipo === "vinculo") {
            if ($c.is("select")) { garantirOpcao(campo, v); $c.val(String(Number(v) ? v : 0)); }
            return; // vínculos por busca: abaixo, com o texto
        }
        if (["moeda", "decimal", "inteiro"].includes(tipo)) v = Number(v) ? (tipo === "inteiro" ? String(Number(v)) : Number(v).toFixed(2)) : "";
        if (/^cep_/.test(campo) && !/[1-9]/.test(String(v || ""))) v = "";
        if (/^(telefone|tel|tollfree)/.test(campo) && !/[1-9]/.test(somenteDigitos(v))) v = "";
        if ((tipo === "lista" || tipo === "listanum") && (v === null || v === undefined)) v = $c.find("option").first().val();
        $c.val(v === null || v === undefined ? "" : String(v));
    });
    const textos = c.vinculos_textos || {};
    ["fornecedor_padrao_id", "representante_id", "lig_id_plano_financeiro"].forEach((campo) => {
        const v = c[campo];
        $(`#${campo}`).val(v || 0);
        $(`#${campo}_texto`).val(v && String(v) !== "0" ? textos[campo] || String(v) : "");
    });
    // Só consulta: último contato sem a 482.07 (com ela é o campo data_ult_contato), último catálogo (479.08), códigos do site
    const sc = c.somente_consulta || {};
    const info = (id, bloqueado, valor, permissao) => $(id).html(bloqueado
        ? `<span class="text-muted" title="Sem a permissão ${permissao}"><i class="fas fa-lock mr-1"></i>Sem permissão (${permissao})</span>`
        : (valor ? esc(dataBr(valor)) : '<span class="text-muted">—</span>'));
    info("#info_ult_contato", sc.bloqueado_contato, sc.data_ult_contato, "482.07");
    info("#info_ult_catalogo", sc.bloqueado_catalogo, sc.data_ult_catalogo, "479.08");
    $("#info_cod_site").text(sc.cod_site || "—");
    $("#info_id_saxweb").text(sc.id_saxweb || "—");
    atualizarOpcaoSimples();
}

/** Campos que seguem no corpo: produção só com a seção na tela, e-commerce só com a integração, pessoais só de pessoa física. */
function enviar(campo) {
    if (!$(`#${campo}`).length) return false;
    const grupo = grupoDe(campo);
    if (grupo === "ecommerce" && !(opcoesAd && opcoesAd.integracao_loja)) return false;
    if (campo === "opcao_simples_ibscbs" && !(opcoesAd && opcoesAd.tem_opcao_simples_ibscbs)) return false;
    if (!pessoaFisica() && PESSOAIS().includes(campo)) return false;
    if (campo === "data_recad" && modoAtual === "create") return false;
    if (campo === "lig_id_plano_financeiro" && modoAtual === "create") return false;
    return true;
}

export function coletarDadosAdicionais(dados, cliente) {
    Object.entries(tipos).forEach(([campo, tipo]) => {
        if (!enviar(campo)) return;
        const $c = $(`#${campo}`);
        let v;
        if (tipo === "sn") v = $c.is(":checked") ? "S" : "N";
        else if (tipo === "vinculo") v = $c.is("select") ? Number($c.val()) || 0 : ($c.val() && String($c.val()) !== "0" ? $c.val() : 0);
        else if (tipo === "listanum") v = Number($c.val()) || 0;
        else if (["moeda", "decimal"].includes(tipo)) v = Math.round((Number($c.val()) || 0) * 100) / 100;
        else if (tipo === "inteiro") v = Number(somenteDigitos($c.val())) || 0;
        else if (tipo === "blob") v = String($c.val() ?? "").replace(/\s+$/, "");
        else v = String($c.val() ?? "").trim();
        if (tipo === "email") v = v.toLowerCase();
        dados[campo] = v;
    });
    // % de desconto adicional financeiro só segue quando mudou (a API confere a 001.37)
    const pdf = "perc_desc_adicional_financeiro";
    if (cliente && dados[pdf] !== undefined && Number(dados[pdf]) === Number(cliente[pdf] || 0)) delete dados[pdf];
    return dados;
}

export function validarDadosAdicionais(pendentes) {
    const hoje = new Date();
    const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    Object.entries(tipos).forEach(([campo, tipo]) => {
        if (!enviar(campo)) return;
        const $c = $(`#${campo}`);
        const rotulo = $(`label[for=${campo}]`).first().text().trim() || campo;
        const secao = $c.closest(".card").find(".card-title, .card-header span").first().text().trim();
        const nome = secao && !rotulo.includes(secao) ? `${rotulo} (${secao.split("·")[0].trim()})` : rotulo;
        const v = String($c.val() ?? "").trim();
        if (!v) return;
        if (["moeda", "decimal", "inteiro"].includes(tipo)) {
            const n = Number(v);
            const min = Number($c.attr("min") || 0);
            const max = $c.attr("max") !== undefined ? Number($c.attr("max")) : 99999999.99;
            if (!Number.isFinite(n) || n < min || n > max) pendentes.push({ campo: `#${campo}`, texto: `${nome}: informe um valor entre ${min} e ${max}` });
        }
        if (tipo === "email" && !/^\S+@\S+\.\S+$/.test(v)) pendentes.push({ campo: `#${campo}`, texto: `${nome}: e-mail inválido` });
        if (tipo === "data" && campo !== "monitorado_ate" && v > hojeIso) pendentes.push({ campo: `#${campo}`, texto: `${nome}: a data não pode ser futura` });
    });
}
