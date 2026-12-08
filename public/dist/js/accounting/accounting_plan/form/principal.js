import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu, ligarAcoes, definirOpcoes, opcoes, planoIdentico } from "../utils/acoes.js";

/*
 * Cadastro de conta contábil (criar, editar e visualizar), como u_cadastroPlanoContabil.pas do desktop, com as
 * correções do commit 5f8a1eee2 do desktop:
 *   - código no padrão 00.00.000.000.0000.0000 (2, 2, 3, 3, 4 e 4 dígitos), sem repetir, com a conta superior já
 *     cadastrada; conta com subcontas não muda de código;
 *   - tipo de conta obrigatório (vem da conta superior) e a natureza herdada nas contas de resultado;
 *   - sintética/analítica automático: o primeiro nível e a conta que recebe subcontas ficam sintéticos;
 *   - com o plano idêntico ao plano financeiro (parâmetro do sistema), a conta é cadastrada no plano financeiro.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 com o plano idêntico).
 */

const MASCARA = [2, 2, 3, 3, 4, 4];
const MASCARA_TEXTO = "00.00.000.000.0000.0000";
let alterado = false;
let registro = null;
let superiorAtual = null;

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/accounting_plan";

/** Código digitado: com pontos, ou só os números no tamanho de um nível (0101001 -> 01.01.001), como a API. */
function normalizarCodigo(valor) {
    const t = String(valor || "").replace(/\s+/g, "");
    if (/^\d+$/.test(t)) {
        const partes = [];
        let resto = t;
        for (const tam of MASCARA) {
            if (!resto) break;
            partes.push(resto.slice(0, tam));
            resto = resto.slice(tam);
        }
        if (!resto && partes.every((p, i) => p.length === MASCARA[i])) return partes.join(".");
    }
    return t;
}

/** Problema do código no padrão (texto) ou "". */
function problemaDoCodigo(cod) {
    if (!cod) return "Informe o código contábil.";
    if (!/^\d+(\.\d+)*$/.test(cod)) return `Use só números separados por ponto, no padrão ${MASCARA_TEXTO}.`;
    const g = cod.split(".");
    if (g.length > MASCARA.length) return `O código tem no máximo ${MASCARA.length} níveis (${MASCARA_TEXTO}).`;
    const errado = g.findIndex((parte, i) => parte.length !== MASCARA[i]);
    if (errado >= 0) return `No padrão ${MASCARA_TEXTO}, o ${errado + 1}º grupo tem ${MASCARA[errado]} dígito(s).`;
    return "";
}

const codigoPai = (cod) => (cod.includes(".") ? cod.slice(0, cod.lastIndexOf(".")) : "");

async function carregarOpcoes() {
    const r = await api_get("/plano_contabil/opcoes").catch(() => null);
    if (r && typeof r === "object") definirOpcoes(r);
    const tipos = Array.isArray(opcoes().tipos_conta) ? opcoes().tipos_conta : [
        { valor: "A", texto: "Ativo" }, { valor: "P", texto: "Passivo" }, { valor: "R", texto: "Resultado" }, { valor: "L", texto: "Patrimônio líquido" },
    ];
    $("#tipo_conta").append(tipos.map((t) => $("<option>").val(t.valor).text(t.texto)));
}

function lerDados() {
    const relatorios = {};
    $(".campo-relatorio").each(function () { relatorios[$(this).data("relatorio")] = $(this).is(":checked"); });
    return {
        cod_contabil: normalizarCodigo($("#cod_contabil").val()),
        nome: $("#nome").val().trim(),
        tipo_conta: $("#tipo_conta").val(),
        deb_cre: $("#deb_cre").val(),
        ativa: $("#ativa").is(":checked") ? "S" : "N",
        cod_relacional: $("#cod_relacional").val().trim(),
        relatorios,
    };
}

/** Sintética/analítica como vai ficar (o primeiro nível e a conta com subcontas são sintéticos). */
function mostrarAnaSin(cod) {
    let texto = "Analítica (recebe lançamentos)";
    if (registro && Number(registro.subcontas)) texto = `Sintética (${registro.subcontas} subconta(s))`;
    else if (cod && !cod.includes(".")) texto = "Sintética (primeiro nível)";
    $("#info_ana_sin").text(texto);
}

/**
 * Conta superior do código digitado (01.01.001 → 01.01): mostra onde a conta fica e, na inclusão, traz o tipo e a
 * natureza dela quando ainda não foram escolhidos.
 */
let consultaSuperior = 0;
async function conferirSuperior(modo) {
    const cod = normalizarCodigo($("#cod_contabil").val());
    const $info = $("#info_superior");
    const $alerta = $("#alerta_codigo").addClass("d-none").text("");
    mostrarAnaSin(cod);
    superiorAtual = null;
    if (!cod) { $info.html(""); return; }
    const problema = problemaDoCodigo(cod);
    if (problema) {
        $info.html("");
        if (modo !== "view") $alerta.removeClass("d-none").text(problema);
        return;
    }
    const pai = codigoPai(cod);
    if (!pai) {
        $info.html('<i class="fas fa-folder-open text-warning mr-1"></i>Conta de primeiro nível (grupo do plano).');
        return;
    }
    const minha = ++consultaSuperior;
    const r = await api_get("/plano_contabil/", { texto: pai, limit: 20 }).catch(() => null);
    if (minha !== consultaSuperior) return;
    const superior = r && Array.isArray(r.data) ? r.data.find((c) => c.cod_contabil === pai) : null;
    if (!superior) {
        $info.html("");
        $alerta.removeClass("d-none").text(`A conta superior ${pai} não está cadastrada${modo === "view" ? "." : ": cadastre-a antes."}`);
        return;
    }
    superiorAtual = superior;
    $info.html(`<span class="text-muted">Conta superior:</span> <span class="grid-numero">${escapar(superior.cod_contabil)}</span> ${escapar(superior.nome)}`
        + ` <span class="text-muted">· ${escapar(superior.tipo_conta_nome || "")}${superior.deb_cre ? ` · ${escapar(superior.deb_cre_nome)}` : ""}</span>`);
    if (modo === "create") {
        if (!$("#tipo_conta").val() && superior.tipo_conta) $("#tipo_conta").val(superior.tipo_conta);
        if (!$("#deb_cre").val() && superior.deb_cre && (superior.tipo_conta === "R" || $("#tipo_conta").val() === "R")) $("#deb_cre").val(superior.deb_cre);
    }
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = lerDados();
    const problema = problemaDoCodigo(d.cod_contabil);
    if (problema && !$("#cod_contabil").prop("disabled")) pendentes.push({ campo: "#cod_contabil", texto: `Código contábil: ${problema}` });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome da conta" });
    if (!d.tipo_conta) pendentes.push({ campo: "#tipo_conta", texto: "Tipo de conta" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = lerDados();
    if ($("#cod_contabil").prop("disabled")) delete dados.cod_contabil;
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 com o plano idêntico); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/plano_contabil/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/plano_contabil/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a conta");
        return;
    }

    alterado = false;
    const r = resultado.dados || {};
    toastr["success"](modo === "edit" ? "Conta atualizada." : `Conta ${r.cod_contabil || ""} cadastrada (reduzido ${r.reduzido || ""}).`, "Sucesso");
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

function mostrar(r, modo) {
    registro = r;
    $("#cod_contabil").val(r.cod_contabil);
    $("#nome").val(r.nome);
    // Tipo gravado fora da lista de inclusão (ex.: Compensação, gravado pelo desktop): fica como opção
    if (r.tipo_conta && !$(`#tipo_conta option[value="${r.tipo_conta}"]`).length) {
        $("#tipo_conta").append($("<option>").val(r.tipo_conta).text(r.tipo_conta_nome || r.tipo_conta));
    }
    $("#tipo_conta").val(r.tipo_conta || "");
    $("#deb_cre").val(r.deb_cre || "");
    $("#ativa").prop("checked", r.ativa !== "N");
    $("#cod_relacional").val(r.cod_relacional || "");
    Object.entries(r.relatorios || {}).forEach(([chave, marcado]) => $(`#${chave}`).prop("checked", !!marcado));
    $("#titulo_conta").text(`${r.cod_contabil} ${r.nome}`);

    $("#info_reduzido").text(r.reduzido);
    $("#info_nivel").text(r.nivel);
    $("#info_subcontas").text(Number(r.subcontas) ? Number(r.subcontas).toLocaleString("pt-BR") : "Nenhuma");
    const financeiro = Array.isArray(r.plano_financeiro) ? r.plano_financeiro : [];
    $("#info_financeiro").html(financeiro.length
        ? financeiro.map((f) => `<a href="${urlBase()}/financial/financial_plan/view/${encodeURIComponent(f.codigo)}">${escapar(f.cod_contabil)} ${escapar(f.nome)}</a>`).join("<br>")
        : "Nenhum");
    $("#info_cadastro").text(dataBr(r.data_cadastro) || "—");
    $("#info_alteracao").text(dataBr(r.data_alteracao) || "—");

    const avisos = [];
    if (r.superior_cod && !r.superior) avisos.push(`A conta superior ${r.superior_cod} não está cadastrada.`);
    else if (r.titular_desatualizado) avisos.push("O titular gravado é diferente da conta superior pelo código: use \"Atualizar titular das contas\" (Mais ações).");
    if (avisos.length) $("#aviso_estrutura").removeClass("d-none").html(`<i class="fas fa-exclamation-triangle mr-1"></i>${escapar(avisos.join(" "))}`);

    if (modo === "view") {
        $("#menu_mais_acoes").html(itensMenu(r));
        if (planoIdentico() && !$("#btn_editar").attr("data-sem-permissao")) $("#btn_editar").attr({ href: "#", "data-plano-identico": "1" });
        return;
    }
    // Conta com subcontas não muda de código (as subcontas ficariam sem a conta superior)
    if (Number(r.subcontas)) {
        $("#cod_contabil").prop("disabled", true);
        $("#ajuda_codigo").text(`A conta tem ${r.subcontas} subconta(s): o código não muda. Para padronizar os códigos, use "Ajustar estrutura do código" na listagem.`);
    }
}

async function carregar(modo) {
    const r = await api_get(`/plano_contabil/${encodeURIComponent($("#id").val())}`).catch(() => null);
    if (!r || typeof r !== "object" || r.cod_contabil === undefined) {
        Swal.fire({ icon: "error", title: "Conta não encontrada", text: "Ela pode ter sido excluída." })
            .then(() => (location.href = LISTAGEM()));
        return false;
    }
    mostrar(r, modo);
    return true;
}

/** Com o plano idêntico, incluir e alterar ficam no plano financeiro: explica e volta (como os botões desabilitados do desktop). */
async function barrarPlanoIdentico(modo) {
    if (modo === "view" || !planoIdentico()) return false;
    const r = await Swal.fire({
        icon: "info",
        title: "Plano contábil idêntico ao plano financeiro",
        text: opcoes().mensagem_identico,
        showCancelButton: true,
        confirmButtonText: "Abrir o plano financeiro",
        cancelButtonText: modo === "edit" ? "Ver a conta" : "Voltar",
    });
    if (r.isConfirmed) location.href = `${urlBase()}/financial/financial_plan`;
    else location.href = modo === "edit" ? `${LISTAGEM()}/view/${encodeURIComponent($("#id").val())}` : LISTAGEM();
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarOpcoes();
        if (await barrarPlanoIdentico(modo)) return;
        if (planoIdentico()) {
            $("#aviso_identico").removeClass("d-none").html(`<i class="fas fa-info-circle mr-1"></i>${escapar(opcoes().mensagem_identico)}`);
        }
        if (modo !== "create") {
            iniciarHistorico({ tabela: "plano_contabil", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
        }
        await conferirSuperior(modo);
        if (modo === "view") {
            // Ações do plano pela tela da conta: recarrega os dados depois
            ligarAcoes("#menu_mais_acoes", { registro: () => registro, aoConcluir: () => location.reload() });
            return;
        }

        let temporizador = null;
        $("#cod_contabil").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(() => conferirSuperior(modo), 350);
        });
        // Só os números de um nível viram o código com pontos ao sair do campo
        $("#cod_contabil").on("blur", function () {
            const normal = normalizarCodigo($(this).val());
            if (normal !== $(this).val()) $(this).val(normal);
        });
        $("#nome").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-plano").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        ($("#cod_contabil").prop("disabled") ? $("#nome") : $("#cod_contabil")).trigger("focus");
    });
}
