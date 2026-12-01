import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { carregarResumo, blocoMovimento, blocoTotais, blocoGeracao } from "../utils/detalhe.js";
import { configurarAcoes, lembrar, abrirGerar, abrirPares, urlInforme } from "../utils/acoes.js";

/*
 * Ordem IRPF (desktop: u_cadastroOrdensIrpf.pas), um módulo para os três modos:
 *   - create: empresa (a do login, entre as liberadas), ano-calendário (o ano passado, como o desktop) e exercício (ano + 1);
 *   - edit: os mesmos campos; com movimento gerado, empresa e ano ficam travados (a API também recusa a troca);
 *   - view: a ordem, os totais do movimento do ano, os proprietários × locatários e o histórico.
 */

const urlBase = () => window.base_url || "";
let modo = "create";
let alterado = false;

function exercicio() {
    const ano = parseInt($("#ano").val(), 10);
    $("#exercicio_ir").val(Number.isFinite(ano) ? ano + 1 : "");
}

async function carregarOpcoes() {
    const r = await api_get("/imposto_renda/opcoes").catch(() => null);
    (r && Array.isArray(r.empresas) ? r.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return r || {};
}

function preencher(r) {
    lembrar(r);
    if (r.filial && !$(`#filial option[value="${r.filial}"]`).length) $("#filial").append(new Option(`${r.filial} - ${r.empresa_nome}`, r.filial));
    $("#filial").val(String(r.filial));
    $("#ano").val(r.ano);
    $("#exercicio_ir").val(r.exercicio_ir);
    if (modo === "edit" && Number(r.qtd_linhas) > 0) {
        $("#filial, #ano").prop("disabled", true);
        $("#aviso_movimento").removeClass("d-none").html(`<i class="fas fa-info-circle mr-1"></i>Esta ordem tem ${Number(r.qtd_linhas).toLocaleString("pt-BR")} linha(s) de movimento gerado: a empresa e o ano-calendário não podem ser trocados. Para outro ano, cadastre uma nova ordem.`);
    }
}

/** Validação da tela: lista todos os campos pendentes numa mensagem e foca o primeiro. */
function validar() {
    const pendentes = [];
    const ano = parseInt($("#ano").val(), 10);
    const atual = new Date().getFullYear();
    if (!$("#filial").val()) pendentes.push(["#filial", "Empresa"]);
    if (!Number.isFinite(ano)) pendentes.push(["#ano", "Ano-calendário"]);
    else if (ano < 2000 || ano > atual) pendentes.push(["#ano", `Ano-calendário entre 2000 e ${atual}`]);
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Confira os campos", html: `<b>${pendentes.map((p) => escapar(p[1])).join("<br>")}</b>` })
        .then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const id = $("#id").val();
    const ano = parseInt($("#ano").val(), 10);
    const corpo = { filial: Number($("#filial").val()), ano, exercicio_ir: ano + 1 };
    const $botao = $("#btn_salvar").prop("disabled", true);
    const resultado = id ? await api_requisicao("PUT", `/imposto_renda/${encodeURIComponent(id)}`, corpo) : await api_requisicao("POST", "/imposto_renda/", corpo);
    $botao.prop("disabled", false);
    if (!resultado.ok) {
        // Ordem do mesmo ano e empresa: oferece abrir a que já existe
        if (resultado.status === 409 && resultado.dados && resultado.dados.ordem) {
            const r = await Swal.fire({
                icon: "info", title: "Ordem já cadastrada", text: resultado.mensagem,
                showCancelButton: true, confirmButtonText: `Abrir a ordem ${resultado.dados.ordem}`, cancelButtonText: "Fechar",
            });
            if (r.isConfirmed) {
                alterado = false;
                location.href = `${urlBase()}/realty/income_tax_orders/view/${resultado.dados.ordem}`;
            }
            return;
        }
        avisarErroApi(resultado, "Não foi possível gravar");
        return;
    }
    alterado = false;
    toastr["success"](resultado.dados.message, "Sucesso");
    location.href = `${urlBase()}/realty/income_tax_orders/view/${resultado.dados.id}`;
}

function mostrarResultado(r) {
    $("#resultado_movimento").html(`<h3 class="h6 text-muted">Quantidades</h3>${blocoMovimento(r)}`);
    $("#resultado_totais").html(Number(r.qtd_linhas) ? `<h3 class="h6 text-muted">Totais</h3>${blocoTotais(r)}` : "");
    $("#resultado_geracao").html(blocoGeracao(r));
    $("#irpf_subtitulo").text(`${r.filial} - ${r.empresa_nome} · ano-calendário ${r.ano} · exercício ${r.exercicio_ir}`);
}

export async function iniciarFormulario(modoTela) {
    modo = modoTela;
    const opcoes = await carregarOpcoes();
    const id = $("#id").val();

    if (modo === "create") {
        if (Number(opcoes.filial_inicial)) $("#filial").val(String(opcoes.filial_inicial));
        $("#ano").val(opcoes.ano_inicial || new Date().getFullYear() - 1);
        exercicio();
    } else {
        let r;
        try {
            r = await carregarResumo(id);
        } catch (erro) {
            await Swal.fire({ icon: "warning", title: "Ordem IRPF", html: erro.status === 403 ? erro.mensagem : escapar(erro.mensagem) });
            location.href = `${urlBase()}/realty/income_tax_orders`;
            return;
        }
        preencher(r);
        if (modo === "view") {
            configurarAcoes({ ehSupervisor: !!opcoes.supervisor, depoisDeMudar: async () => mostrarResultado(await carregarResumo(id)) });
            mostrarResultado(r);
            $("#btn_gerar").on("click", (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirGerar(r); });
            if (!$("#btn_informe").is("[data-sem-permissao]")) $("#btn_informe").attr("href", urlInforme(r));
            abrirPares(r, $("#pares_lista"));
        }
        iniciarHistorico({ tabela: "ordens_irpf", registroId: id });
    }

    if (modo !== "view") {
        $("#ano").on("input change", exercicio);
        $("#btn_salvar").on("click", salvar);
        $("#form-irpf").on("change input", "select, input", () => { alterado = true; });
        alterado = false;
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
    }
}
