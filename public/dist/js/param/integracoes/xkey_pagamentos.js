import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../helpers/buscas/financeiro.js";

/*
 * Parâmetros e Configurações > Integrações > MaestriaTech Pagamentos (link de pagamento) — página única no padrão de formulário.
 * Empresas: as liberadas ao usuário com a integração ativada na Loja (GET /integracoes/ativas, chave increazy).
 * Grava em PUT /empresa/:id/integracao_xkey_pagamentos; "Testar conexão" só consulta a lista de links, sem criar nenhum.
 * O token e o hash nunca voltam da API: em branco, mantêm os atuais.
 */

const RECURSO = "integracao_xkey_pagamentos";
const ROTA = "/param/integracoes/xkey-pagamentos";
const VINCULOS = ["tipo", "plano", "centro", "projeto", "atividade"];
let empresa = null;
let atual = null;
let cartas = [];
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const definir = (campo, codigo, texto) => { $(`#xp_${campo}`).val(codigo || ""); $(`#xp_${campo}_texto`).val(texto || "").removeClass("is-invalid"); };

const BUSCAS = {
    tipo: () => ({
        titulo: "Tipo de recebimento do crédito", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, detalhes: [{ icone: "fa-building", texto: r.filial ? `Filial ${r.filial}${r.nome_filial ? " - " + r.nome_filial : ""}` : "" }] }),
        aoSelecionar: (r) => definir("tipo", r.codigo, `${r.codigo} - ${r.nome}`),
    }),
    plano: () => ({ ...configBuscaPlanoFinanceiro(), aoSelecionar: (r) => definir("plano", r.codigo, textoPlanoFinanceiro(r)) }),
    centro: () => ({ ...configBuscaCentroCusto(), aoSelecionar: (r) => definir("centro", r.codigo, textoCentroCusto(r)) }),
    projeto: () => ({ ...configBuscaProjeto(), aoSelecionar: (r) => { definir("projeto", r.id_projeto, textoProjeto(r)); definir("atividade"); } }),
    atividade: () => {
        if (!$("#xp_projeto").val()) { toastr["info"]("Escolha o projeto antes da atividade."); return null; }
        return { ...configBuscaAtividade($("#xp_projeto").val()), aoSelecionar: (r) => definir("atividade", r.id_atividade, textoAtividade(r)) };
    },
};

function buscar(campo) {
    const c = BUSCAS[campo]();
    if (!c) return;
    const { aoSelecionar } = c;
    abrirBusca({
        ...c, temValor: () => !!$(`#xp_${campo}`).val(),
        aoSelecionar: (r) => { aoSelecionar(r); alterado = true; },
        aoLimpar: () => { definir(campo); if (campo === "projeto") definir("atividade"); alterado = true; },
    });
}

function ajudaCarta() {
    const c = cartas.find((x) => String(x.codigo) === $("#xp_carta").val());
    let texto = "Texto que acompanha o link de um título a receber. Sem carta, vai só o endereço do link.";
    if (!cartas.length) texto = "Nenhuma carta de WhatsApp ativa nesta empresa (Financeiro > Cobrança > modelos de carta). Vai só o endereço do link.";
    else if (c && !c.tem_link) texto = c.modelo_aprovado ? "Atenção: o modelo aprovado não tem o link de pagamento entre as variáveis; o cliente recebe a mensagem sem o link." : "O texto desta carta não tem a variável do link de pagamento: o endereço é acrescentado no fim da mensagem.";
    $("#xp_carta_ajuda").text(texto).toggleClass("text-danger", !!(c && !c.tem_link && c.modelo_aprovado));
}

function preencher(c) {
    atual = c;
    $("#xp_ativo").prop("checked", c.ativo === "S");
    $("#xp_url").val(c.url);
    [["token", c.acesso_configurado, "Fornecido pela MaestriaTech: autoriza a criação dos links."], ["hash", c.hash_configurado, "Fornecido pela MaestriaTech: usado para consultar se o link foi pago."]].forEach(([id, tem, ajuda]) => {
        $(`#xp_${id}`).val("").attr("placeholder", tem ? "•••••• configurado" : "Não configurado");
        $(`#xp_${id}_ajuda`).text(tem ? "Em branco, mantém o atual." : ajuda);
    });
    const lista = [...cartas];
    if (c.carta && !lista.some((x) => x.codigo === c.carta.codigo)) lista.push({ codigo: c.carta.codigo, nome: `${c.carta.nome || "não encontrada"} (inativa)`, tem_link: true });
    $("#xp_carta").html(`<option value="">Só o endereço do link</option>${lista.map((x) => `<option value="${x.codigo}">${escapar(x.nome)}</option>`).join("")}`).val(c.carta ? String(c.carta.codigo) : "");
    ajudaCarta();
    VINCULOS.forEach((k) => definir(k, c[k] && c[k].codigo, c[k] ? `${c[k].codigo} - ${c[k].nome || "não encontrado"}` : ""));
    const selo = !c.configurado ? ["secondary", "Não configurada"] : c.ativo !== "S" ? ["secondary", "Desligada"]
        : !c.url || !c.acesso_configurado || !c.hash_configurado ? ["warning", "Ligada, falta configurar"] : ["success", '<i class="fas fa-check mr-1"></i>Ligada'];
    $("#xp_estado").html(`<span class="badge badge-${selo[0]}">${selo[1]}</span>`);
    alterado = false;
}

function dadosTela() {
    const d = { ativo: $("#xp_ativo").is(":checked") ? "S" : "N", url: $("#xp_url").val().trim(), carta: $("#xp_carta").val() || "" };
    VINCULOS.forEach((k) => { d[k] = $(`#xp_${k}`).val() || ""; });
    ["token", "hash"].forEach((k) => { const v = $(`#xp_${k}`).val().trim(); if (v) d[k] = v; });
    return d;
}

function validar(d) {
    const falta = [];
    if (d.url && !/^https?:\/\/\S+$/i.test(d.url)) falta.push(["xp_url", "URL: use o endereço completo, começando com https://"]);
    if (d.ativo === "S") {
        if (!d.url) falta.push(["xp_url", "Para ligar, informe a URL"]);
        if (!d.token && !(atual && atual.acesso_configurado)) falta.push(["xp_token", "Para ligar, informe o token"]);
        if (!d.hash && !(atual && atual.hash_configurado)) falta.push(["xp_hash", "Para ligar, informe o hash de consulta"]);
    }
    $("#form_xp .is-invalid").removeClass("is-invalid");
    if (!falta.length) return true;
    falta.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${falta.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` }).then(() => $("#" + falta[0][0]).trigger("focus"));
    return false;
}

const resultado = (tipo, html) => $("#xp_resultado").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);

async function testar() {
    const d = dadosTela();
    const $b = $("#btn_xp_testar").prop("disabled", true);
    resultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Consultando o MaestriaTech Pagamentos...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/${RECURSO}/testar`, { url: d.url, hash: d.hash });
    $b.prop("disabled", false);
    if (!r.ok) { $("#xp_resultado").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
    if (!r.dados.ok) return resultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(r.dados.motivo)}`);
    resultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> A consulta dos links respondeu. O token só é conferido quando um link é gerado.${alterado ? "<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>" : ""}`);
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $b = $("#btn_xp_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/${RECURSO}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    preencher(r.dados.data);
    toastr["success"]("Integração com o MaestriaTech Pagamentos salva.");
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

function semEmpresa(titulo, texto) {
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#xp_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) { semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com o MaestriaTech Pagamentos ativado. Tente novamente em instantes."); return avisarErroApi(r, "Não foi possível carregar"); }
    const item = (r.dados.data || []).find((i) => i.chave === "increazy");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("O MaestriaTech Pagamentos não está ativado", "Nenhuma empresa liberada para você tem o MaestriaTech Pagamentos ativado. Ative-o na Loja de integrações para configurá-lo aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("O MaestriaTech Pagamentos não está ativado para esta empresa", `A empresa ${pedida} não tem o MaestriaTech Pagamentos ativado ou não está liberada para você. Ative-o na Loja de integrações ou escolha outra empresa no menu.`);
    }
    empresa = escolhida.codigo;
    $("#xp_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa)).prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}${ROTA}/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    history.replaceState(null, "", `${base()}${ROTA}/${empresa}`);

    const c = await api_requisicao("GET", `/empresa/${empresa}/${RECURSO}`);
    if (!c.ok) { semEmpresa("Não foi possível carregar", "A configuração do MaestriaTech Pagamentos não pôde ser lida."); return avisarErroApi(c, "Não foi possível carregar a integração"); }
    cartas = c.dados.cartas || [];
    const tipos = c.dados.tipos_do_link || [];
    $("#xp_sem_tipo").toggleClass("d-none", !!tipos.length);
    $("#xp_tipos").toggleClass("d-none", !tipos.length).text(`Tipos de recebimento com o link nesta empresa: ${tipos.map((t) => `${t.codigo} - ${t.nome}`).join(", ")}.`);
    $("#form_xp").removeClass("d-none");
    preencher(c.dados);

    $("#form_xp").on("input change", ".campo-xp", () => { alterado = true; }).on("change", "#xp_carta", ajudaCarta)
        .on("click", "[data-buscar]", function () { if (!this.hasAttribute("data-sem-permissao")) buscar($(this).data("buscar")); });
    $("#btn_xp_testar").on("click", testar);
    $("#btn_xp_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
    iniciarHistorico({ tabela: "integracao_increazy", registroId: empresa });
}

$(iniciar);
