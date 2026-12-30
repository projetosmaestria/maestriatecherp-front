import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, prioridadeServico, problemasAplicacao } from "./aplicacao.js";
import { linhaItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade, seloSituacao } from "../utils/listagem.js";
import { textoTransacao } from "../utils/detalhe.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de CFOP (Nova, Alterar e Ver), como o TCad_RegraCFOP do desktop: CFOP (os 3 últimos dígitos) e o sentido,
 * descrição, aplicação, situação e inventário; condições da operação, do emitente e do destinatário; produtos e
 * serviços (form/aplicacao.js); e as transações que usam a regra. Mostra os CFOPs de 4 dígitos que a regra gera.
 * Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // simulação, data de início e aprovação (helpers/regra_imposto.js)
const $tela = () => $(".tela").first();
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const marcado = (id) => ($(`#${id}`).is(":checked") ? "S" : "N");
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1 nos produtos: específica. O cálculo fica com ela antes das condicionais e das gerais.",
    2: "Prioridade 2 nos produtos: condicional. Vale quando nenhuma regra específica da transação se aplica ao produto.",
    3: "Prioridade 3 nos produtos: geral. Vale quando nenhuma específica ou condicional da transação se aplica ao produto.",
    4: "Esta regra não vale para produtos.",
};
const TEXTO_SERVICO = { 1: " Nos serviços: específica (prioridade 1).", 2: " Nos serviços: geral (prioridade 2).", 3: " Não vale para serviços." };

/** Sufixo digitado (3 dígitos; "5.102" fica 102). '' quando inválido. */
function sufixo() {
    const s = String($("#cfop").val() || "").replace(/\D/g, "");
    if (!s || s.length > 4) return "";
    const x = s.slice(-3).padStart(3, "0");
    return Number(x) > 0 ? x : "";
}

/** CFOPs de 4 dígitos que a regra gera, pelo sentido e pelo domínio (entrada 1/2/3, saída 5/6/7). */
function atualizarCfops() {
    const entSai = $("#ent_sai").val();
    const dominio = $("#dominio").val();
    const digitos = tela.primeiro_digito[entSai];
    $("#cfop_prefixo").text(digitos && dominio && dominio !== "*" ? `${digitos[dominio]}.` : entSai === "S" ? "5/6/7." : entSai === "E" ? "1/2/3." : "_.");
    const s = sufixo();
    if (!digitos || !s) return $("#cfops_gerados").html("Informe o sentido e os 3 dígitos do CFOP: a regra gera o CFOP de 4 dígitos pelo domínio da operação.");
    const doms = dominio && dominio !== "*" ? [dominio] : ["E", "I", "N"];
    const itens = doms.map((d) => `<span class="badge badge-light border mr-1">${digitos[d]}.${s}</span> <span class="small mr-2">${escapar(tela.dominios[d].toLowerCase())}</span>`).join("");
    $("#cfops_gerados").html(`Gera: ${itens}`);
}

function atualizarPrioridade() {
    if (!tela) return;
    const p = prioridadeAtual();
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p] + TEXTO_SERVICO[prioridadeServico()])}`);
}
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };

function preencherSelects() {
    $("#ent_sai").html(opcoes([["", "Escolha"], ...Object.entries(tela.ent_sai)], ""));
    $("#dominio").html(opcoes(Object.entries(tela.dominios), "*"));
    ["substituicao", "contribuinte", "suframa"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.sim_nao), "*")));
    ["atividade_emitente", "atividade_destinatario"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.atividades), "*")));
}

/** Transações que usam a regra, com as de empresas não liberadas ao usuário (a API manda só a quantidade destas). */
const totalTransacoes = (d) => d.transacoes.length + (Number(d.transacoes_ocultas) || 0);

function preencher(d, { copia = false } = {}) {
    $("#ent_sai").val(d.ent_sai);
    $("#cfop").val(d.cfop);
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, tela.tamanho_descricao) : d.descricao || "");
    $("#aplicacao").val(d.aplicacao);
    $("#ativo").prop("checked", d.ativo === "S");
    $("#inventario").prop("checked", d.inventario === "S");
    $("#substituicao").val(d.operacao.substituicao || "*");
    $("#dominio").val(d.operacao.dominio || "*");
    $("#atividade_emitente").val(d.emitente.atividade || "*");
    $("#contribuinte").val(d.destinatario.contribuinte || "*");
    $("#suframa").val(d.destinatario.suframa || "*");
    $("#atividade_destinatario").val(d.destinatario.atividade || "*");
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`${seloSituacao(d.textos.situacao)} <span class="badge badge-light border">${escapar(d.textos.cfop.rotulo)} ${escapar(d.cfop)}</span>`);
    $("#lista_transacoes").html(totalTransacoes(d)
        ? d.transacoes.map((x) => `<tr><td class="grid-numero text-nowrap" style="width:7rem">${escapar(x.codigo)}</td><td>${escapar(x.nome)}</td>
            <td class="small text-muted text-nowrap">Empresa ${escapar(x.filial)}</td>
            <td class="small text-nowrap">${x.ent_sai && x.ent_sai !== d.ent_sai ? '<span class="text-warning">Transação de outro sentido: a regra não vale nela</span>' : escapar(tela.ent_sai[x.ent_sai] || "")}</td></tr>`).join("")
            + (d.transacoes_ocultas ? `<tr><td colspan="4" class="small">${linhaItensOcultos(d.transacoes_ocultas, "transacoes", false)}</td></tr>` : "")
        : '<tr><td class="text-muted small">Nenhuma transação lista esta regra: ela não é usada no cálculo até ser escolhida no cadastro de uma transação.</td></tr>');
    if (d.transacoes_outro_sentido) {
        $("#aviso_outro_sentido").removeClass("d-none").text(`${d.transacoes_outro_sentido} transação(ões) de outro sentido listam esta regra; nelas ela nunca é escolhida (o cálculo só olha as regras do sentido da transação).`);
    }
}

function coletar() {
    return {
        ent_sai: $("#ent_sai").val(), cfop: sufixo() || $("#cfop").val().trim(), descricao: $("#descricao").val().trim(), aplicacao: $("#aplicacao").val().trim(),
        ativo: marcado("ativo"), inventario: marcado("inventario"),
        operacao: { substituicao: $("#substituicao").val(), dominio: $("#dominio").val() },
        emitente: { atividade: $("#atividade_emitente").val() },
        destinatario: { contribuinte: $("#contribuinte").val(), suframa: $("#suframa").val(), atividade: $("#atividade_destinatario").val() },
        ...coletarAplicacao(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.ent_sai) p.push(["#ent_sai", "Escolha se a regra é de entrada ou de saída."]);
    if (!sufixo()) p.push(["#cfop", "Informe o CFOP: os 3 dígitos depois do primeiro (ex.: 102 para 5.102)."]);
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    problemasAplicacao().forEach((x) => p.push([x.alvo, x.texto]));
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]).first();
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

/** Inativar a regra que está em transações: confirma (as transações deixam de ter este CFOP no cálculo). */
async function confirmarInativacao(d) {
    if (!registro || d.ativo === "S" || registro.ativo !== "S" || !totalTransacoes(registro)) return true;
    const ok = await Swal.fire({
        icon: "question", title: "Inativar a regra",
        html: `A regra está em ${totalTransacoes(registro)} transação(ões). Inativa, ela deixa de valer no cálculo dessas transações.<br><small class="text-muted">${escapar(registro.transacoes.slice(0, 5).map(textoTransacao).join(", "))}${linhaItensOcultos(registro.transacoes_ocultas, "transacoes", registro.transacoes.length > 0)}</small>`,
        showCancelButton: true, confirmButtonText: "Inativar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    return ok.isConfirmed;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d) || !seguranca.podeSalvar() || !await confirmarInativacao(d)) return;
    Object.assign(d, seguranca.extras());
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_cfop/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_cfop/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "CFOP já cadastrado", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/cfop_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/cfop_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra": traz todos os dados, inclusive as listas; o CFOP fica para a pessoa trocar. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_cfop/", placeholder: "Descrição, CFOP ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.cfop.rotulo} ${r.cfop.sufixo} · ${r.condicoes} · produtos: ${r.produtos.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/cfop_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_cfop/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/cfop_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects();
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_cfop/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de CFOP não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/cfop_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_cfop", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_cfop/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                $("#cfop").val("");
                toastr["info"](`Copiado da regra ${dados.codigo}. Informe o CFOP: só pode haver uma regra por CFOP e sentido.`);
            } else {
                $("#ativo, #inventario").prop("checked", true);
            }
        }
        await iniciarAplicacao({ tela, dados, modo, aoAlterar: marcarAlterado });
        atualizarCfops();
        atualizarPrioridade();

        if (modo !== "create") avisarPendente({ imposto: "CFOP", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/cfop_rules`; } });
            return;
        }
        // Regra que está em transações não troca de sentido (a API também recusa)
        if (registro && totalTransacoes(registro)) {
            $("#ent_sai").prop("disabled", true).closest(".form-group").attr("title", "A regra está em transações: não pode trocar de entrada para saída.");
        }
        $("#ent_sai, #dominio").on("change", atualizarCfops);
        $("#cfop").on("input", atualizarCfops).on("blur", function () { if (sufixo()) $(this).val(sufixo()); });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "CFOP", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/cfop_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $(modo === "create" ? "#ent_sai" : "#descricao").trigger("focus");
    });
}
