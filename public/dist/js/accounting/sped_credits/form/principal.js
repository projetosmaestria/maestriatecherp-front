import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Regra de crédito do SPED Fiscal (criar, editar e visualizar), como u_cadastroParamCreditosSped.pas do desktop:
 * empresa → transação de entrada → série e CFOP da transação (GET /contabil_sped_creditos/opcoes) e os cinco
 * indicadores. A API confere tudo de novo: 422 com a lista dos problemas, 409 com a regra repetida e avisos (série ou
 * CFOP que não está mais na transação) que não impedem gravar.
 */

const CAMPOS_SN = ["creditar_icms", "creditar_icmsst", "creditar_ipi", "icmsst_outras_despesas", "ipi_outras_despesas"];
const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/sped_credits";
let alterado = false;
let opcoes = { empresas: [], transacoes: [], series: [] };
let registro = null;

const opcao = (valor, texto) => $("<option>").val(valor).text(texto);

async function carregarOpcoes(filial) {
    const r = await api_requisicao("GET", `/contabil_sped_creditos/opcoes${filial ? `?filial=${encodeURIComponent(filial)}` : ""}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível carregar as transações e séries");
        return false;
    }
    opcoes = r.dados || opcoes;
    return true;
}

function preencherEmpresas(atual) {
    const $f = $("#filial").empty().append(opcao("", "Escolha a empresa"));
    (opcoes.empresas || []).forEach((e) => $f.append(opcao(e.valor, e.texto)));
    if (atual && !$f.find(`option[value="${atual}"]`).length) $f.append(opcao(atual, `${atual} (empresa não liberada)`));
    $f.val(atual ? String(atual) : "");
}

function transacaoAtual() {
    return (opcoes.transacoes || []).find((t) => String(t.codigo) === String($("#transacao").val())) || null;
}

function preencherTransacoes(atual, nomeAtual) {
    const $t = $("#transacao").empty().append(opcao("", (opcoes.transacoes || []).length ? "Escolha a transação" : "A empresa não tem transação de entrada"));
    (opcoes.transacoes || []).forEach((t) => $t.append(opcao(t.codigo, t.nome)));
    if (atual && !$t.find(`option[value="${atual}"]`).length) $t.append(opcao(atual, nomeAtual || `${atual} (transação não encontrada)`));
    $t.val(atual ? String(atual) : "");
}

/** Séries e CFOPs da transação escolhida; o valor gravado que saiu da transação continua na lista, marcado. */
function preencherSerieCfop(serieAtual, serieNome, cfopAtual) {
    const t = transacaoAtual();
    const $s = $("#serie").empty();
    const $c = $("#cfop").empty();
    if (!t && !serieAtual) {
        $s.append(opcao("", "Escolha antes a transação"));
        $c.append(opcao("", "Escolha antes a transação"));
        return;
    }
    const series = t ? t.series : [];
    $s.append(opcao("", series.length ? "Escolha a série" : "A transação não tem série"));
    series.forEach((s) => $s.append(opcao(s.codigo, s.nome)));
    if (serieAtual && !$s.find(`option[value="${serieAtual}"]`).length) {
        const daEmpresa = (opcoes.series || []).find((s) => String(s.codigo) === String(serieAtual));
        $s.append(opcao(serieAtual, `${daEmpresa ? daEmpresa.nome : serieNome || serieAtual} (fora da transação)`));
    }
    $s.val(serieAtual ? String(serieAtual) : (series.length === 1 ? String(series[0].codigo) : ""));

    const cfops = t ? t.cfops : [];
    $c.append(opcao("", cfops.length ? "Escolha o CFOP" : "A transação não tem CFOP de entrada"));
    cfops.forEach((c) => $c.append(opcao(c.cfop, `${c.cfop} - ${c.descricao}`)));
    if (cfopAtual && !$c.find(`option[value="${cfopAtual}"]`).length) $c.append(opcao(cfopAtual, `${cfopAtual} (fora da transação)`));
    $c.val(cfopAtual || "");
}

function lerDados() {
    const d = { filial: $("#filial").val(), transacao: $("#transacao").val(), serie: $("#serie").val(), cfop: $("#cfop").val() };
    CAMPOS_SN.forEach((c) => { d[c] = $(`#${c}`).is(":checked") ? "S" : "N"; });
    return d;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = lerDados();
    const pendentes = [];
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!d.transacao) pendentes.push({ campo: "#transacao", texto: "Transação de entrada" });
    if (!d.serie) pendentes.push({ campo: "#serie", texto: "Série" });
    if (!d.cfop) pendentes.push({ campo: "#cfop", texto: "CFOP" });
    if (d.creditar_icms === "S" && d.creditar_icmsst === "S" && d.creditar_ipi === "S") {
        pendentes.push({ campo: "#creditar_icms", texto: "Desmarque pelo menos um dos créditos (ICMS, ICMS ST ou IPI): sem regra, o SPED já credita os três" });
    }
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

function mostrarAvisos(avisos) {
    const lista = Array.isArray(avisos) ? avisos : [];
    $("#avisos_regra").toggleClass("d-none", !lista.length)
        .html(lista.length ? `<i class="fas fa-exclamation-triangle mr-1"></i>${lista.map(escapar).join("<br>")}` : "");
}

async function salvar(modo) {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contabil_sped_creditos/" + encodeURIComponent($("#id").val()), lerDados())
        : await api_requisicao("POST", "/contabil_sped_creditos/", lerDados());
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        // 409: regra repetida — oferece abrir a que já existe
        if (resultado.status === 409 && resultado.dados && resultado.dados.existente) {
            const r = await Swal.fire({
                icon: "warning", title: "Regra já cadastrada", text: resultado.mensagem,
                showCancelButton: true, confirmButtonText: "Abrir a regra existente", cancelButtonText: "Continuar aqui", confirmButtonColor: "#1e1d3f",
            });
            if (r.isConfirmed) {
                alterado = false;
                location.href = `${LISTAGEM()}/view/${encodeURIComponent(resultado.dados.existente)}`;
            }
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar a regra");
        return;
    }
    alterado = false;
    const salvo = resultado.dados || {};
    const mensagem = modo === "edit" ? "Regra de crédito atualizada." : "Regra de crédito cadastrada.";
    if (Array.isArray(salvo.avisos) && salvo.avisos.length) {
        await Swal.fire({ icon: "info", title: mensagem, html: `<p>Confira:</p><ul class="text-left mb-0">${salvo.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        location.href = LISTAGEM();
        return;
    }
    toastr["success"](mensagem, "Sucesso");
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

async function carregarRegistro() {
    const r = await api_requisicao("GET", "/contabil_sped_creditos/" + encodeURIComponent($("#id").val()));
    if (!r.ok) {
        await avisarErroApi(r, "Regra de crédito não encontrada");
        location.href = LISTAGEM();
        return null;
    }
    return r.dados;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            iniciarHistorico({ tabela: "sped_fiscal_creditos", registroId: $("#id").val() });
            registro = await carregarRegistro();
            if (!registro) return;
            await carregarOpcoes(registro.filial);
            preencherEmpresas(registro.filial);
            preencherTransacoes(registro.transacao, registro.transacao_nome);
            preencherSerieCfop(registro.serie, registro.serie_nome, registro.cfop);
            CAMPOS_SN.forEach((c) => $(`#${c}`).prop("checked", registro[c] === "S"));
            $("#titulo_codigo").text(`Código ${registro.numero}`);
            mostrarAvisos(registro.avisos);
        } else {
            await carregarOpcoes();
            // A API já devolve as transações da primeira empresa liberada
            preencherEmpresas(opcoes.filial || "");
            if ($("#filial").val()) preencherTransacoes(); else $("#transacao").empty().append(opcao("", "Escolha antes a empresa"));
            preencherSerieCfop();
            // Nova regra: o padrão é não creditar os três (é para isso que a regra existe); o usuário marca o que credita
            CAMPOS_SN.forEach((c) => $(`#${c}`).prop("checked", false));
        }
        if (modo === "view") return;

        $("#filial").on("change", async function () {
            const filial = $(this).val();
            if (!filial) {
                $("#transacao").empty().append(opcao("", "Escolha antes a empresa"));
                preencherSerieCfop();
                return;
            }
            if (await carregarOpcoes(filial)) {
                preencherTransacoes();
                preencherSerieCfop();
            }
        });
        $("#transacao").on("change", () => preencherSerieCfop());
        $("#form-credito").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        // Campo corrigido deixa de aparecer como pendente
        $(document).on("change input", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" && !$("#filial").val() ? "#filial" : "#transacao").trigger("focus");
    });
}
