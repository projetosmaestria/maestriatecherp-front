import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { integracoesAtivas } from "../../helpers/integracoes_ativas.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, nomeFornecedor } from "../../helpers/buscas/fornecedor.js";
import {
    htmlAcesso, htmlRemetente, preencherAcesso, lerAcesso, preencherRemetente, lerRemetente, validarCampos, mostrarPendencias, ligarCep, copiarRemetente, testarAcesso,
} from "../../helpers/correios_campos.js";

/*
 * Parâmetros e Configurações > Integrações > Correios — página única no padrão de formulário. Empresas: as liberadas ao usuário com
 * os Correios ativados na Loja de integrações. Grava em PUT /empresa/:id/integracao_correios (acesso, remetente, transportadoras,
 * embalagens e opções). "Testar conexão" só pede o acesso; não cria etiqueta.
 */

const ROTA = "/param/integracoes/correios";
const MEDIDAS = [["altura", "Altura"], ["largura", "Largura"], ["comprimento", "Comprimento"], ["diametro", "Diâmetro"]];
const DECLARADO = ["019", "035", "064", "065"];
let empresa = null;
let atual = null;
let servicos = [];
let alterado = false;
let linha = 0;

const base = () => window.base_url || "";
const decimal = (v) => (Number(v) > 0 ? String(Number(v)).replace(".", ",") : "");
const mudou = () => { alterado = true; };
const url = (fim = "") => `/empresa/${empresa}/integracao_correios${fim}`;

// ---------- Transportadoras ----------

function linhaTransportadora(t = {}) {
    linha += 1;
    const id = `co_t${linha}`;
    return `<div class="border rounded p-3 mb-2 co-transportadora" data-codigo="${t.transportadora || ""}">
        <div class="form-row align-items-end">
            <div class="form-group col-lg-4 col-12"><label for="${id}_nome">Transportadora</label><div class="input-group">
                <input type="text" id="${id}_nome" class="form-control co-t-nome" readonly placeholder="Escolha" value="${t.transportadora ? escapar(`${t.transportadora} - ${t.nome || "não encontrada"}`) : ""}">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary co-t-buscar" title="Buscar transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div></div></div>
            <div class="form-group col-lg-3 col-sm-6 col-12"><label for="${id}_servico">Código do serviço</label>
                <input type="text" id="${id}_servico" class="form-control co-t-servico" list="co_servicos" maxlength="20" autocomplete="off" placeholder="Ex.: 03298" value="${escapar(t.servico || "")}"></div>
            <div class="form-group col-lg-3 col-sm-6 col-12"><label for="${id}_adicional">Serviço adicional</label><select id="${id}_adicional" class="form-control co-t-adicional">${Object.entries(atual.adicionais).sort()
        .map(([c, n]) => `<option value="${c}" ${c === (t.adicional || "000") ? "selected" : ""}>${c === "000" ? "Nenhum" : `${c} - ${escapar(n)}`}</option>`).join("")}</select></div>
            <div class="form-group col-lg-2 col-12 d-flex align-items-center justify-content-between" style="min-height:40px">
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input co-t-declarar" id="${id}_declarar" ${t.declarar === "S" ? "checked" : ""}><label class="custom-control-label" for="${id}_declarar">Declarar valor</label></div>
                <button type="button" class="btn btn-light border co-remover" title="Remover a transportadora" aria-label="Remover a transportadora"><i class="fas fa-trash-alt"></i></button></div>
        </div>
        <div class="ajuda co-t-descricao mt-n2"></div>
    </div>`;
}

function descreverServico($l) {
    const codigo = $l.find(".co-t-servico").val().trim().toUpperCase();
    const s = servicos.find((x) => x.codigo === codigo);
    $l.find(".co-t-descricao").text(s ? `Serviço ${s.codigo}: ${s.descricao}` : "");
}

function mostrarServicos(lista) {
    lista.forEach((s) => { const ja = servicos.find((x) => x.codigo === s.codigo); if (ja) ja.descricao = s.descricao; else servicos.push({ ...s }); });
    $("#co_servicos").html(servicos.map((s) => `<option value="${escapar(s.codigo)}">${escapar(s.descricao)}</option>`).join(""));
    $(".co-transportadora").each(function () { descreverServico($(this)); });
}

// ---------- Embalagens ----------

function linhaEmbalagem(e = { tipo: "002" }) {
    linha += 1;
    const id = `co_e${linha}`;
    return `<div class="border rounded p-3 mb-2 co-embalagem"><div class="form-row align-items-end">
        <div class="form-group col-lg-3 col-12"><label for="${id}_tipo">Tipo</label><select id="${id}_tipo" class="form-control co-e-tipo">${Object.entries(atual.tipos).sort()
        .map(([c, n]) => `<option value="${c}" ${c === e.tipo ? "selected" : ""}>${escapar(n)}</option>`).join("")}</select></div>
        ${MEDIDAS.map(([k, rotulo]) => `<div class="form-group col-lg-2 col-6" data-medida="${k}"><label for="${id}_${k}">${rotulo} (cm)</label><input type="text" id="${id}_${k}" class="form-control grid-numero" inputmode="decimal" maxlength="7" value="${decimal(e[k])}"></div>`).join("")}
        <div class="form-group col-lg-3 col-12 ml-lg-auto d-flex align-items-center justify-content-between" style="min-height:40px">
            <div class="custom-control custom-radio"><input type="radio" name="co_padrao" class="custom-control-input co-e-padrao" id="${id}_padrao" ${e.padrao === "S" ? "checked" : ""}><label class="custom-control-label" for="${id}_padrao">Padrão</label></div>
            <button type="button" class="btn btn-light border co-remover" title="Remover a embalagem" aria-label="Remover a embalagem"><i class="fas fa-trash-alt"></i></button></div>
    </div></div>`;
}

const medidasDo = (tipo) => atual.exigidas[tipo] || [];
function mostrarMedidas($l) {
    const usa = medidasDo($l.find(".co-e-tipo").val());
    $l.find("[data-medida]").each(function () { $(this).toggleClass("d-none", !usa.includes($(this).data("medida"))); });
}

function vazios() {
    $("#co_sem_transportadora").toggleClass("d-none", $(".co-transportadora").length > 0);
    $("#co_sem_embalagem").toggleClass("d-none", $(".co-embalagem").length > 0);
}

// ---------- Tela ----------

function estado(c) {
    const completa = c.usuario && c.acesso_configurado && c.cartao;
    const [cor, texto] = c.ativo !== "S" ? ["secondary", "Desligada"] : completa ? ["success", '<i class="fas fa-check mr-1"></i>Ligada'] : ["warning", "Ligada, falta o acesso"];
    $("#co_estado").html(`<span class="badge badge-${cor}">${texto}</span>`);
    $("#co_avisos").toggleClass("d-none", !c.avisos.length).html(c.avisos.length ? `<ul class="mb-0 pl-3">${c.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : "");
}

function preencher(c) {
    atual = c;
    $("#co_ativo").prop("checked", c.ativo === "S");
    preencherAcesso("co", c);
    $("#co_contrato").val(c.contrato);
    preencherRemetente("co", c.remetente);
    $("#co_plp").prop("checked", c.plp_automatica === "S");
    $("#co_diametro").prop("checked", c.informar_diametro === "S");
    $("#co_transportadoras").html(c.transportadoras.map(linhaTransportadora).join(""));
    $("#co_embalagens").html(c.embalagens.map(linhaEmbalagem).join(""));
    $(".co-embalagem").each(function () { mostrarMedidas($(this)); });
    mostrarServicos(c.servicos);
    vazios();
    estado(c);
    $("#form_correios .is-invalid").removeClass("is-invalid");
    alterado = false;
}

function dadosTela() {
    const sn = (id) => ($(id).is(":checked") ? "S" : "N");
    return {
        ativo: sn("#co_ativo"), ...lerAcesso("co"), contrato: $("#co_contrato").val().trim(), remetente: lerRemetente("co"), plp_automatica: sn("#co_plp"), informar_diametro: sn("#co_diametro"),
        transportadoras: $(".co-transportadora").map(function () {
            const $l = $(this);
            return { transportadora: Number($l.attr("data-codigo")) || 0, servico: $l.find(".co-t-servico").val().trim().toUpperCase(), adicional: $l.find(".co-t-adicional").val(), declarar: $l.find(".co-t-declarar").is(":checked") ? "S" : "N" };
        }).get(),
        embalagens: $(".co-embalagem").map(function () {
            const $l = $(this);
            const tipo = $l.find(".co-e-tipo").val();
            const usa = medidasDo(tipo);
            return { tipo, ...Object.fromEntries(MEDIDAS.map(([k]) => [k, usa.includes(k) ? $l.find(`[data-medida=${k}] input`).val().trim() : ""])), padrao: $l.find(".co-e-padrao").is(":checked") ? "S" : "N" };
        }).get(),
    };
}

function validar(d) {
    const f = validarCampos("co", d, { exigir: d.ativo === "S", senhaConfigurada: atual.acesso_configurado });
    if (d.contrato && !/^\d+$/.test(d.contrato)) f.push(["co_contrato", "Contrato: use só números"]);
    const vistas = new Set();
    $(".co-transportadora").each(function (i) {
        const t = d.transportadoras[i];
        if (!t.transportadora) f.push([$(this).find(".co-t-nome").attr("id"), `Transportadora da linha ${i + 1}: escolha a transportadora`]);
        else if (vistas.has(t.transportadora)) f.push([$(this).find(".co-t-nome").attr("id"), `Transportadora da linha ${i + 1}: está repetida`]);
        vistas.add(t.transportadora);
        if (!/^[0-9A-Z]+$/.test(t.servico)) f.push([$(this).find(".co-t-servico").attr("id"), `Transportadora da linha ${i + 1}: informe o código do serviço`]);
    });
    $(".co-embalagem").each(function (i) {
        medidasDo(d.embalagens[i].tipo).filter((k) => !(Number(d.embalagens[i][k].replace(",", ".")) > 0))
            .forEach((k) => f.push([$(this).find(`[data-medida=${k}] input`).attr("id"), `Embalagem da linha ${i + 1}: informe ${k === "largura" || k === "altura" ? "a" : "o"} ${MEDIDAS.find(([m]) => m === k)[1].toLowerCase()}`]));
    });
    return mostrarPendencias($("#form_correios"), f, "Revise a integração");
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $b = $("#btn_co_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", url(), d);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Não foi possível salvar a integração"); return; }
    preencher(r.dados.data);
    toastr.success(r.dados.message);
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function buscarServicos() {
    const $b = $("#btn_co_servicos").prop("disabled", true);
    const r = await api_requisicao("POST", url("/servicos"), { ...lerAcesso("co"), contrato: $("#co_contrato").val().trim() });
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Não foi possível buscar os serviços"); return; }
    if (!r.dados.ok) { Swal.fire({ icon: "warning", title: "Serviços do contrato", text: r.dados.motivo }); return; }
    mostrarServicos(r.dados.servicos);
    const lista = r.dados.servicos;
    Swal.fire({
        icon: lista.length ? "success" : "info", title: lista.length ? `${lista.length} serviços no contrato` : "Nenhum serviço no contrato",
        html: lista.length ? `<div class="text-left" style="max-height:50vh;overflow:auto">${lista.map((s) => `<div><b class="grid-numero">${escapar(s.codigo)}</b> ${escapar(s.descricao)}</div>`).join("")}</div><p class="ajuda mt-3 mb-0">Os códigos já aparecem como sugestão no campo "Código do serviço".</p>` : "Confira o contrato e o cartão de postagem.",
    });
}

function ligarEventos() {
    const $f = $("#form_correios");
    $f.on("input change", "input, select", mudou);
    $("#btn_co_salvar").on("click", salvar);
    $("#btn_co_testar").on("click", () => testarAcesso({ url: url("/testar"), corpo: lerAcesso("co"), $botao: $("#btn_co_testar"), $resultado: $("#co_resultado") }).then(() => $("#co_resultado")[0].scrollIntoView({ block: "center", behavior: "smooth" })));
    $("#btn_co_servicos").on("click", buscarServicos);
    $("#btn_co_copiar").on("click", async () => { if (await copiarRemetente("co", atual.empresa, "da empresa")) mudou(); });
    ligarCep("co", mudou);
    $("#btn_co_transportadora").on("click", () => { $("#co_transportadoras").append(linhaTransportadora()); vazios(); mudou(); $(".co-transportadora:last .co-t-buscar").trigger("focus"); });
    $("#btn_co_embalagem").on("click", () => { $("#co_embalagens").append(linhaEmbalagem({ tipo: "002", padrao: $(".co-embalagem").length ? "N" : "S" })); mostrarMedidas($(".co-embalagem:last")); vazios(); mudou(); $(".co-embalagem:last .co-e-tipo").trigger("focus"); });
    $f.on("click", ".co-remover", function () { $(this).closest(".co-transportadora, .co-embalagem").remove(); vazios(); mudou(); });
    $f.on("change", ".co-e-tipo", function () { mostrarMedidas($(this).closest(".co-embalagem")); });
    $f.on("input", ".co-t-servico", function () { descreverServico($(this).closest(".co-transportadora")); });
    // Serviço adicional de valor declarado sem o valor é recusado na cotação dos Correios
    $f.on("change", ".co-t-adicional", function () { if (DECLARADO.includes($(this).val())) $(this).closest(".co-transportadora").find(".co-t-declarar").prop("checked", true); });
    $f.on("click", ".co-t-buscar", function () {
        const $l = $(this).closest(".co-transportadora");
        buscarFornecedor({
            titulo: "Selecionar transportadora",
            aoSelecionar: (r) => {
                const outra = $(".co-transportadora").not($l).filter(function () { return $(this).attr("data-codigo") === String(r.codigo); });
                if (outra.length) { toastr.warning("Esta transportadora já está na lista."); return; }
                $l.attr("data-codigo", r.codigo).find(".co-t-nome").val(`${r.codigo} - ${nomeFornecedor(r)}`).removeClass("is-invalid");
                mudou();
            },
        });
    });
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
}

function semEmpresa(titulo, texto, empresaLoja = "") {
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    if (empresaLoja) $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresaLoja)}`);
    $("#co_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const empresas = ((await integracoesAtivas()).find((i) => i.chave === "correios") || {}).empresas || [];
    if (!empresas.length) { semEmpresa("Os Correios não estão ativados", "Nenhuma empresa liberada para você tem a integração com os Correios ativada. Ative-a na Loja de integrações para configurá-la aqui."); return; }
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        semEmpresa("Os Correios não estão ativados para esta empresa", `A empresa ${pedida} não tem a integração ativada ou não está liberada para você. Ative-a na Loja de integrações ou escolha outra empresa no menu.`, pedida);
        return;
    }
    empresa = escolhida.codigo;
    $("#co_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa)).prop("disabled", empresas.length < 2)
        .on("change", function (e) { e.stopPropagation(); location.href = `${base()}${ROTA}/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) history.replaceState(null, "", `${base()}${ROTA}/${empresa}`);
    const c = await api_requisicao("GET", url());
    if (!c.ok) { avisarErroApi(c, "Não foi possível carregar a integração"); return; }
    $("#co_campos_acesso").html(htmlAcesso("co", "col-lg-6 col-12") + $("#co_campo_contrato").html());
    $("#co_campos_remetente").html(htmlRemetente("co"));
    $("#form_correios").removeClass("d-none");
    preencher(c.dados);
    ligarEventos();
    iniciarHistorico({ tabela: "integracao_correios", registroId: empresa });
}

$(iniciar);
