import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { ligarAcoes } from "../utils/inutilizar.js";

/*
 * Cadastro de série (criar, editar e visualizar), como o SAX desktop (VENDAS/CadSerie.pas): o modelo do
 * documento trava os campos que não se aplicam a ele. A API confere tudo de novo (422 com a lista dos
 * problemas) e protege a numeração: o último número só é gravado se mudou aqui e se ninguém faturou na
 * série desde que o formulário foi aberto (409 com o número atual).
 */

let alterado = false;
let cfops = [];
let modelos = {};

const MODELO_EDITAVEL = ["55", "57", "99"];
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/series");
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const preencherSelect = (seletor, opcoes, formatar = (o) => o.texto) => {
    const $s = $(seletor).empty();
    opcoes.forEach((o) => $s.append(new Option(formatar(o), o.valor)));
};

/** Listas do formulário (empresas do usuário, modelos aceitos pelo banco e opções fixas). */
async function carregarOpcoes() {
    const resultado = await api_requisicao("GET", "/serie/opcoes");
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível abrir o cadastro de séries");
        voltar();
        return false;
    }
    const o = resultado.dados;
    modelos = Object.fromEntries(o.modelos.map((m) => [m.valor, m]));
    preencherSelect("#filial", o.empresas);
    preencherSelect("#mod_sintegra", [{ valor: "", texto: "Escolha o modelo" }, ...o.modelos], (m) => (m.valor ? `${m.valor} - ${m.texto}` : m.texto));
    preencherSelect("#emissao_nfe", o.transmissoes, (t) => `${t.valor} - ${t.texto}`);
    preencherSelect("#num_auto", o.numeracoes);
    preencherSelect("#repetir", o.repeticoes);
    preencherSelect("#origem", o.origens);
    $("#grupo_item_lista_obrigatorio").toggleClass("d-none", !o.item_lista_disponivel);
    return true;
}

/**
 * Campos travados pelo modelo do documento (CadSerie.pas, cmbSintegraChange): Modelo digitado só na NF-e,
 * CT-e e NFS-e; transmissão só na NF-e; "Gerar" sempre Sim na NF-e, NFS-e e cupom fiscal; ECF e origem
 * própria só no cupom fiscal. `trocou`: o usuário escolheu outro modelo (o Modelo passa a ser o código).
 */
function aplicarModelo(trocou) {
    const mod = $("#mod_sintegra").val();
    const leitura = $("#form-serie").data("leitura") === 1;
    const editavel = MODELO_EDITAVEL.includes(mod);
    if (trocou) $("#modelo").val(mod);
    $("#modelo").prop("disabled", leitura || !editavel);

    $("#grupo_emissao_nfe").toggleClass("d-none", mod !== "55");
    if (mod !== "55") $("#emissao_nfe").val("1");

    const geraSempre = ["55", "99", "33"].includes(mod);
    if (geraSempre) $("#gerar").val("S");
    $("#gerar").prop("disabled", leitura || geraSempre);

    $("#grupo_num_ecf").toggleClass("invisible", mod !== "33");
    if (mod !== "33" && trocou) $("#num_ecf").val("1");
    if (mod === "33") $("#origem").val("P");
    $("#origem").prop("disabled", leitura || mod === "33");

    $("#ajuda_serie").text(mod === "55" ? "Só números: 0 a 889 na transmissão normal, 900 a 999 na SCAN." : "Até 3 caracteres.");
}

function desenharCfops() {
    const leitura = $("#form-serie").data("leitura") === 1;
    $("#lista_cfops").html(cfops.length
        ? cfops.map((c) => `<span class="badge badge-light border mr-2 mb-2 p-2">${escapar(c)}${leitura ? "" : ` <button type="button" class="close ml-2 cfop-remover" data-cfop="${escapar(c)}" aria-label="Remover CFOP ${escapar(c)}"><span aria-hidden="true">&times;</span></button>`}</span>`).join("")
        : '<span class="grid-subtitulo mb-2">Nenhum CFOP.</span>');
}

function incluirCfop() {
    const cfop = $("#cfop_novo").val().replace(/\D/g, "");
    if (!/^\d{4}$/.test(cfop)) {
        $("#cfop_novo").addClass("is-invalid");
        toastr["warning"]("Informe o CFOP com 4 dígitos.");
        return;
    }
    $("#cfop_novo").removeClass("is-invalid").val("").trigger("focus");
    if (cfops.includes(cfop)) return;
    cfops.push(cfop);
    alterado = true;
    desenharCfops();
}

function preencher(s) {

    // Empresa de outra filial que não está na lista do usuário: mantém visível
    if (!$(`#filial option[value="${s.filial}"]`).length) $("#filial").append(new Option(s.empresa || s.filial, s.filial));
    if (!$(`#mod_sintegra option[value="${s.mod_sintegra}"]`).length) $("#mod_sintegra").append(new Option(`${s.mod_sintegra} - ${s.modelo_nome}`, s.mod_sintegra));
    const campos = ["filial", "nome", "serie", "mod_sintegra", "modelo", "emissao_nfe", "gerar", "num_auto", "repetir", "origem", "num_ecf",
        "prim_nf", "ult_nf", "max_vend", "max_prod", "max_serv", "max_parc", "serie_impr", "modelo_impr",
        "dados_adicionais1", "dados_adicionais2", "dados_adicionais3", "dados_adicionais4", "dados_adicionais5"];
    campos.forEach((c) => $("#" + c).val(s[c] ?? ""));
    ["dados_adicionais_servico", "imprimir_nota_manual", "imprimir_convenio", "item_lista_obrigatorio"].forEach((c) => $("#" + c).prop("checked", s[c] === "S"));
    $("#ult_nf_lido").val(s.ult_nf);
    $("#impressora").text(s.impressora || "—");
    cfops = [...(s.cfops_convenio || [])];
    desenharCfops();
    aplicarModelo(false);
    if (s.usada_em_faturamento) {
        $(".campo-documento").prop("disabled", true);
        $("#aviso_faturada").removeClass("d-none");
    }
}

async function carregar() {
    const resultado = await api_requisicao("GET", `/serie/${$("#id").val()}/completo`);
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Série não encontrada");
        voltar();
        return;
    }
    preencher(resultado.dados);
}

function dadosDaTela() {
    const valor = (c) => $("#" + c).val();
    const dados = { cfops_convenio: cfops };
    ["filial", "nome", "serie", "mod_sintegra", "modelo", "emissao_nfe", "gerar", "num_auto", "repetir", "origem", "num_ecf",
        "prim_nf", "ult_nf", "max_vend", "max_prod", "max_serv", "max_parc", "serie_impr", "modelo_impr",
        "dados_adicionais1", "dados_adicionais2", "dados_adicionais3", "dados_adicionais4", "dados_adicionais5"]
        .forEach((c) => (dados[c] = typeof valor(c) === "string" ? valor(c).trim() : valor(c)));
    ["nome", "serie", "modelo", "serie_impr", "dados_adicionais1", "dados_adicionais2", "dados_adicionais3", "dados_adicionais4", "dados_adicionais5"]
        .forEach((c) => (dados[c] = String(dados[c] || "").toUpperCase()));
    ["dados_adicionais_servico", "imprimir_nota_manual", "imprimir_convenio", "item_lista_obrigatorio"].forEach((c) => (dados[c] = $("#" + c).is(":checked") ? "S" : "N"));
    dados.ult_nf_lido = $("#ult_nf_lido").val();
    return dados;
}

function validar(dados) {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    const exigir = (campo, rotulo, ok) => {
        if (ok) return;
        $("#" + campo).addClass("is-invalid");
        faltando.push(rotulo);
    };
    exigir("filial", "Empresa", dados.filial);
    exigir("nome", "Nome", dados.nome);
    exigir("serie", "Série", dados.serie);
    exigir("mod_sintegra", "Modelo do documento", dados.mod_sintegra);
    exigir("modelo", "Modelo", !MODELO_EDITAVEL.includes(dados.mod_sintegra) || dados.modelo);
    exigir("ult_nf", "Último número maior ou igual ao primeiro", Number(dados.ult_nf || 0) >= Number(dados.prim_nf || 0));
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    const dados = dadosDaTela();
    if (!validar(dados)) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/serie/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/serie/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        // Alguém faturou na série enquanto o formulário estava aberto: nada foi gravado
        if (resultado.status === 409 && resultado.dados && resultado.dados.ult_nf_atual !== undefined) {
            const escolha = await Swal.fire({
                icon: "warning",
                title: "A numeração mudou",
                text: resultado.mensagem,
                showCancelButton: true,
                confirmButtonText: "Recarregar a série",
                cancelButtonText: "Continuar editando",
            });
            if (escolha.isConfirmed) {
                alterado = false;
                location.reload();
            }
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar a série");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Série atualizada." : "Série cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modo) {
    $(async function () {
        $("#form-serie").data("leitura", modo === "view" ? 1 : 0);
        if (!(await carregarOpcoes())) return;

        if (modo === "create") {
            $("#origem").val("P");
            $("#num_auto").val("0");
            $("#repetir").val("NAO");
            $("#emissao_nfe").val("1");
            desenharCfops();
            aplicarModelo(false);
        } else {
            await carregar();
            iniciarHistorico({ tabela: "series", registroId: $("#id").val() });
        }
        if (modo === "view") {
            ligarAcoes();
            return;
        }

        $("#mod_sintegra").on("change", () => aplicarModelo(true));
        $("#form-serie").on("input change", () => (alterado = true));
        $("#cfop_incluir").on("click", incluirCfop);
        $("#cfop_novo").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                incluirCfop();
            }
        });
        $("#lista_cfops").on("click", ".cfop-remover", function () {
            cfops = cfops.filter((c) => c !== String($(this).data("cfop")));
            alterado = true;
            desenharCfops();
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-serie").on("keydown", "input:not(#cfop_novo)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#filial").trigger("focus");
    });
}
