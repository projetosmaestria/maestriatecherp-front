import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela, falhou } from "../../../helpers/acoes_registro.js";
import { integracaoLigada } from "../../../helpers/integracoes_ativas.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import {
    configBuscaTipoRecebimento, textoTipoRecebimento, configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../../helpers/buscas/financeiro.js";
import {
    htmlAcesso, htmlRemetente, preencherAcesso, lerAcesso, preencherRemetente, lerRemetente, validarCampos, mostrarPendencias, ligarCep, copiarRemetente, testarAcesso,
} from "../../../helpers/correios_campos.js";

/*
 * Clientes > Mais ações > Contrato dos Correios (433.110): acesso próprio do cliente nos Correios, remetente e dados do título a
 * receber do frete. Ativo, a etiqueta das notas do cliente sai por ele. API: GET/PUT /cliente/:id/correios e POST .../testar.
 * Campo de integração: o item só aparece com os Correios ligados em alguma empresa liberada ao usuário.
 */

let conferido = false;

/** Marca o item "correios" do HTML do menu para só aparecer com a integração ligada. */
export function marcarItemCorreios(html) {
    if (!conferido) {
        conferido = true;
        $("head").append("<style>.item-correios{display:none!important}body.correios-ativa .item-correios{display:block!important}</style>");
        integracaoLigada("correios").then((sim) => $("body").toggleClass("correios-ativa", sim));
    }
    return html.replace(/<a class="dropdown-item"(?=[^>]*>\s*<i class="fas fa-box )/, '<a class="dropdown-item item-correios"');
}

const VINCULOS = {
    tipo: ["Tipo de recebimento", configBuscaTipoRecebimento, textoTipoRecebimento, "codigo"], plano: ["Plano financeiro", configBuscaPlanoFinanceiro, textoPlanoFinanceiro, "codigo"],
    centro: ["Centro de custo", configBuscaCentroCusto, textoCentroCusto, "codigo"], projeto: ["Projeto", configBuscaProjeto, textoProjeto, "id_projeto"],
    atividade: ["Atividade", () => configBuscaAtividade($("#cc_projeto").val()), textoAtividade, "id_atividade"],
};
const definir = (campo, codigo = "", texto = "") => { $(`#cc_${campo}`).val(codigo); $(`#cc_${campo}_texto`).val(texto).removeClass("is-invalid"); };

const campoBusca = ([campo, [rotulo]]) => `<div class="col-lg-6 col-12 form-group"><label for="cc_${campo}_texto"${["tipo", "plano"].includes(campo) ? ' class="obrigatorio"' : ""}>${rotulo}</label><input type="hidden" id="cc_${campo}">
    <div class="input-group"><input type="text" id="cc_${campo}_texto" class="form-control" readonly placeholder="Nenhum"><div class="input-group-append">
    <button type="button" class="btn btn-outline-secondary" data-buscar="${campo}" title="Buscar ${rotulo.toLowerCase()}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div></div></div>`;

const chave = (id, rotulo, ajuda) => `<div class="custom-control custom-switch mb-3"><input type="checkbox" class="custom-control-input" id="${id}"><label class="custom-control-label" for="${id}">${rotulo}</label><p class="ajuda mb-0">${ajuda}</p></div>`;

const formulario = (d) => `<form id="cc_form" novalidate onsubmit="return false">
    ${d.avisos.length ? `<div class="alert alert-warning py-2">${d.avisos.map(escapar).join("<br>")}</div>` : ""}
    ${chave("cc_ativo", "Contrato ativo", "Ativo, a etiqueta das notas deste cliente sai pelo contrato dele, com o remetente abaixo. O destinatário é o informado em cada nota.")}
    <h6 class="font-weight-bold">Acesso</h6>
    <div class="row">${htmlAcesso("cc")}</div>
    <div class="alert small py-2 d-none" id="cc_resultado" role="status" aria-live="polite"></div>
    <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem"><h6 class="font-weight-bold mb-0">Remetente</h6>
        <button type="button" class="btn btn-outline-secondary btn-sm" id="cc_copiar"><i class="fas fa-copy mr-1"></i> Copiar do cadastro do cliente</button></div>
    <div class="row">${htmlRemetente("cc")}</div>
    <h6 class="font-weight-bold">Cobrança do frete</h6>
    ${chave("cc_gerar", "Gerar título a receber do frete", "Ao gerar a etiqueta, o preço é cotado nos Correios e vira um título deste cliente.")}
    <div class="row" id="cc_cobranca">
        <div class="col-lg-3 col-6 form-group"><label for="cc_acrescimo">Acréscimo (%)</label><input type="text" id="cc_acrescimo" class="form-control" inputmode="decimal" maxlength="6"></div>
        <div class="col-lg-3 col-6 form-group"><label for="cc_dias">Vencimento (dias)</label><input type="text" id="cc_dias" class="form-control" inputmode="numeric" maxlength="3"></div>
        <div class="col-lg-6 col-12 form-group"><label for="cc_empresa">Empresa do título</label><select id="cc_empresa" class="form-control"><option value="0">A mesma da nota</option>${d.empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")}</select></div>
        ${Object.entries(VINCULOS).map(campoBusca).join("")}
    </div></form>`;

function preencher(d) {
    $("#cc_ativo").prop("checked", d.ativo === "S");
    preencherAcesso("cc", d);
    preencherRemetente("cc", d.remetente);
    $("#cc_gerar").prop("checked", d.gerar === "S");
    $("#cc_acrescimo").val(String(d.acrescimo).replace(".", ","));
    $("#cc_dias").val(d.dias);
    $("#cc_empresa").val(String(d.empresa));
    Object.keys(VINCULOS).forEach((k) => (d[k] ? definir(k, d[k].codigo, `${d[k].codigo} - ${d[k].nome || "não encontrado"}`) : definir(k)));
    $("#cc_cobranca").toggleClass("d-none", d.gerar !== "S");
}

const dadosJanela = () => ({
    ativo: $("#cc_ativo").is(":checked") ? "S" : "N", ...lerAcesso("cc"), remetente: lerRemetente("cc"), gerar: $("#cc_gerar").is(":checked") ? "S" : "N",
    acrescimo: $("#cc_acrescimo").val().trim(), dias: $("#cc_dias").val().trim(), empresa: Number($("#cc_empresa").val()) || 0, ...Object.fromEntries(Object.keys(VINCULOS).map((k) => [k, Number($(`#cc_${k}`).val()) || 0])),
});

function validar(d, senhaConfigurada) {
    const f = validarCampos("cc", d, { exigir: d.ativo === "S", senhaConfigurada });
    if (d.gerar === "S") {
        const p = Number(d.acrescimo.replace(",", "."));
        if (!(p >= 0 && p <= 999.99)) f.push(["cc_acrescimo", "Acréscimo: informe um percentual de 0 a 999,99"]);
        if (!/^\d+$/.test(d.dias || "0") || Number(d.dias) > 365) f.push(["cc_dias", "Vencimento: informe de 0 a 365 dias"]);
        if (!d.tipo) f.push(["cc_tipo_texto", "Informe o tipo de recebimento"]);
        if (!d.plano) f.push(["cc_plano_texto", "Informe o plano financeiro"]);
    }
    return mostrarPendencias($("#cc_form"), f, "Revise o contrato");
}

export async function abrirContratoCorreios(codigo, nome = "") {
    const $m = janela("Contrato dos Correios", escapar(`Cliente ${codigo}${nome ? ` · ${nome}` : ""}`), "modal-lg");
    const url = `/cliente/${encodeURIComponent(codigo)}/correios`;
    const r = await api_requisicao("GET", url, null, { silencioso: true });
    if (!r.ok) { falhou($m, r); return; }
    const d = r.dados;
    $m.find(".modal-body").html(formulario(d));
    preencher(d);
    ligarCep("cc");
    $m.find(".modal-footer").append('<button type="button" class="btn btn-outline-primary" id="cc_testar"><i class="fas fa-plug mr-1"></i> Testar conexão</button><button type="button" class="btn btn-primary" id="cc_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>');
    $m.on("change", "#cc_gerar", function () { $("#cc_cobranca").toggleClass("d-none", !this.checked); });
    $m.on("click", "#cc_copiar", () => copiarRemetente("cc", d.cadastro, "do cliente"));
    $m.on("click", "#cc_testar", () => testarAcesso({ url: `${url}/testar`, corpo: lerAcesso("cc"), $botao: $("#cc_testar"), $resultado: $("#cc_resultado") }).then(() => { const el = $("#cc_resultado")[0]; if (el) el.scrollIntoView({ block: "center" }); }));
    $m.on("click", "[data-buscar]", function () {
        const campo = $(this).data("buscar");
        if (campo === "atividade" && !$("#cc_projeto").val()) { toastr.info("Escolha o projeto antes da atividade."); return; }
        const [, config, texto, pk] = VINCULOS[campo];
        const trocar = (codigoNovo, textoNovo) => { definir(campo, codigoNovo, textoNovo); if (campo === "projeto") definir("atividade"); };
        abrirBusca({ ...config(), aoSelecionar: (x) => trocar(x[pk], texto(x)), aoLimpar: () => trocar(), temValor: () => !!$(`#cc_${campo}`).val() });
    });
    $m.on("click", "#cc_salvar", async function () {
        const dados = dadosJanela();
        if (!validar(dados, d.acesso_configurado)) return;
        const $b = $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", url, dados);
        $b.prop("disabled", false);
        if (!g.ok) { avisarErroApi(g, "Não foi possível salvar o contrato"); return; }
        toastr.success(g.dados.message);
        (g.dados.data.avisos || []).forEach((a) => toastr.warning(a));
        $m.modal("hide");
    });
}
