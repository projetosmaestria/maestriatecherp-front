import { api_requisicao } from "../../../helpers/api/requisicao.js";

/*
 * Endereço de entrega do formulário de orçamento, OS e pedido (computador e celular; API pedido_venda_entrega.js):
 *   - cliente escolhido ou trocado: mostra o endereço de entrega do cadastro ou, sem ele, o principal;
 *   - "Alterar endereço" (017.32 em aberto, 019.29 no pedido aprovado) abre a janela com CEP e os endereços do cadastro;
 *   - corpoEntrega(): { entrega } só quando o usuário mudou; sem ela a API usa o do cliente ou mantém o gravado.
 */

const CAMPOS = ["cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado"];
const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO", "EX"];
const ORIGENS = { entrega: "Endereço de entrega do cadastro do cliente.", principal: "Endereço principal do cadastro do cliente." };
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const digitos = (v) => String(v ?? "").replace(/\D/g, "");
const cepMascara = (v) => digitos(v).slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");

let atual = {};
let alterado = false;
let doCadastro = null; // { cliente, padrao, principal, entrega }

const resumo = (e) => [
    [e.endereco, e.numero, e.complemento].filter(Boolean).join(", "), e.bairro,
    [e.cidade, e.estado].filter(Boolean).join("/"), e.cep ? `CEP ${e.cep}` : "",
].filter(Boolean).join(" · ");

function mostrar(origem = "") {
    $("#endereco_entrega_resumo").text(resumo(atual) || "O cliente não tem endereço no cadastro.");
    $("#endereco_entrega_origem").text(origem);
}

async function buscarDoCliente(cliente) {
    if (doCadastro && String(doCadastro.cliente) === String(cliente)) return doCadastro;
    const r = await api_requisicao("GET", `/pedidos_venda/enderecos_cliente?cliente=${encodeURIComponent(cliente)}`, null, { silencioso: true });
    if (!r.ok || !r.dados) return null;
    doCadastro = { cliente, ...r.dados };
    return doCadastro;
}

/** Cliente novo no formulário: volta ao endereço padrão dele. */
async function aoTrocarCliente(cliente) {
    alterado = false;
    atual = {};
    if (!cliente) {
        $("#endereco_entrega_resumo").text("Escolha o cliente para ver o endereço.");
        $("#endereco_entrega_origem").text("");
        return;
    }
    $("#endereco_entrega_resumo").text("Buscando o endereço...");
    const d = await buscarDoCliente(cliente);
    if (String($("#cliente_id").val()) !== String(cliente) || alterado) return;
    if (!d) {
        $("#endereco_entrega_resumo").text("Não foi possível buscar o endereço. Ao gravar, vale o do cadastro do cliente.");
        return;
    }
    atual = { ...d[d.padrao] };
    mostrar(ORIGENS[d.padrao]);
}

const campo = (nome, rotulo, coluna, extra = "", obrigatorio = false) => `<div class="${coluna}"><div class="form-group">
    <label for="ent_${nome}">${rotulo}${obrigatorio ? ' <span class="text-danger">*</span>' : ""}</label>
    <input type="text" class="form-control" id="ent_${nome}" ${extra}></div></div>`;

function criarModal() {
    if ($("#modal-endereco-entrega").length) return;
    $("body").append(`<div class="modal fade" id="modal-endereco-entrega" tabindex="-1" role="dialog" aria-labelledby="titulo_endereco_entrega" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document"><div class="modal-content">
            <div class="modal-header"><h5 class="modal-title" id="titulo_endereco_entrega">Endereço de entrega</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button></div>
            <div class="modal-body">
                <div id="ent_opcoes" class="mb-3"></div>
                <div class="row">
                    ${campo("cep", "CEP", "col-6 col-md-3", 'inputmode="numeric" maxlength="9" autocomplete="off"', true)}
                    ${campo("endereco", "Endereço", "col-12 col-md-6", 'maxlength="100"', true)}
                    ${campo("numero", "Número", "col-6 col-md-3", 'maxlength="60"')}
                    ${campo("complemento", "Complemento", "col-12 col-md-6", 'maxlength="255"')}
                    ${campo("bairro", "Bairro", "col-12 col-md-6", 'maxlength="100"', true)}
                    ${campo("cidade", "Cidade", "col-8 col-md-6", 'maxlength="100"', true)}
                    <div class="col-4 col-md-3"><div class="form-group"><label for="ent_estado">UF <span class="text-danger">*</span></label>
                        <select class="form-control" id="ent_estado"><option value=""></option>${UFS.map((u) => `<option>${u}</option>`).join("")}</select></div></div>
                </div>
                <p class="ajuda mb-0">Vale só para este registro: o cadastro do cliente não muda. A nota faturada pelo pedido leva este endereço.</p>
                <div id="ent_erro" class="campo-alerta text-danger mt-2" role="alert"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="ent_aplicar">Usar este endereço</button>
            </div>
        </div></div></div>`);

    const $m = $("#modal-endereco-entrega");
    $m.on("input", "#ent_cep", function () {
        this.value = cepMascara(this.value);
        if (digitos(this.value).length === 8) buscarCep();
    });
    // Cidade digitada à mão: o código do CEP anterior não vale mais
    $m.on("input change", "#ent_cidade, #ent_estado", () => $m.data("ibge", ""));
    $m.on("click", ".ent-opcao", function () { preencher(doCadastro[$(this).data("qual")]); });
    $m.on("click", "#ent_aplicar", aplicar);
}

function preencher(e) {
    CAMPOS.forEach((c) => $(`#ent_${c}`).val(e[c] || "").removeClass("is-invalid"));
    $("#modal-endereco-entrega").data("ibge", e.codigo_ibge || "");
    $("#ent_erro").text("");
}

function buscarCep() {
    const cep = digitos($("#ent_cep").val());
    $("#ent_erro").text("");
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (digitos($("#ent_cep").val()) !== cep) return;
        if (r.erro) { $("#ent_erro").text("CEP não encontrado. Preencha o endereço à mão."); return; }
        // CEP de cidade inteira vem sem rua e sem bairro: ficam os digitados
        for (const [c, v] of [["endereco", r.logradouro], ["bairro", r.bairro], ["cidade", r.localidade], ["estado", r.uf]]) if (v) $(`#ent_${c}`).val(v);
        $("#modal-endereco-entrega").data("ibge", r.ibge || "");
        $("#ent_numero").trigger("focus");
    }).fail(() => $("#ent_erro").text("Não foi possível consultar o CEP agora. Preencha o endereço à mão."));
}

function aplicar() {
    const novo = Object.fromEntries(CAMPOS.map((c) => [c, String($(`#ent_${c}`).val() || "").trim()]));
    const faltam = [["cep", "CEP com 8 números", digitos(novo.cep).length === 8], ["endereco", "endereço", novo.endereco], ["bairro", "bairro", novo.bairro], ["cidade", "cidade", novo.cidade], ["estado", "UF", novo.estado]]
        .filter(([, , ok]) => !ok);
    CAMPOS.forEach((c) => $(`#ent_${c}`).toggleClass("is-invalid", faltam.some(([f]) => f === c)));
    if (faltam.length) {
        $("#ent_erro").text(`Informe: ${faltam.map(([, rotulo]) => rotulo).join(", ")}.`);
        $(`#ent_${faltam[0][0]}`).trigger("focus");
        return;
    }
    if (CAMPOS.some((c) => (atual[c] || "") !== novo[c])) {
        atual = { ...novo, codigo_ibge: $("#modal-endereco-entrega").data("ibge") || "" };
        alterado = true;
        window.formularioVendaAlterado = true;
        mostrar("Alterado neste registro. Grave para valer.");
    }
    $("#modal-endereco-entrega").modal("hide");
}

async function abrir() {
    const cliente = $("#cliente_id").val();
    if (!cliente) {
        Swal.fire({ icon: "info", title: "Escolha o cliente", text: "O endereço de entrega começa pelo cadastro do cliente.", confirmButtonText: "Entendi" });
        return;
    }
    criarModal();
    preencher(atual);
    $("#ent_opcoes").empty();
    $("#modal-endereco-entrega").modal("show");
    const d = await buscarDoCliente(cliente);
    if (!d) return;
    const opcao = (qual, rotulo) => (d[qual] && d[qual].endereco
        ? `<button type="button" class="btn btn-outline-secondary btn-sm btn-block text-left mt-0 mb-2 ent-opcao" style="display: block; white-space: normal; height: auto" data-qual="${qual}"><b>${rotulo}</b><br><span class="small">${esc(resumo(d[qual]))}</span></button>` : "");
    const botoes = opcao("entrega", "Entrega do cadastro") + opcao("principal", "Endereço principal");
    $("#ent_opcoes").html(botoes ? `<div class="small text-muted mb-1">Usar um endereço do cadastro:</div>${botoes}` : "");
}

/** Vai no corpo da gravação. */
export function corpoEntrega() {
    return alterado ? { entrega: { ...atual } } : {};
}

$(function () {
    const $bloco = $("#endereco_entrega");
    if (!$bloco.length || !$("#btnEnderecoEntrega").length) return;
    try { atual = JSON.parse($bloco.attr("data-endereco") || "{}"); } catch (e) { atual = {}; }
    $("#btnEnderecoEntrega").on("click", function () { if (!$(this).is("[data-sem-permissao]")) abrir(); });
    // O cliente é trocado por várias rotinas que só gravam o campo oculto (busca, código digitado, cadastro rápido)
    let cliente = $("#codigo").val() ? String($("#cliente_id").val() || "") : "";
    setInterval(() => {
        const agora = String($("#cliente_id").val() || "");
        if (agora === cliente) return;
        cliente = agora;
        aoTrocarCliente(agora);
    }, 500);
});
