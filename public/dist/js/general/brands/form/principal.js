import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { iniciarFotosCadastro } from "../../../helpers/fotos_cadastro.js";
import { escapar } from "../utils/listagem.js";
import { itensMenu, ligarAcoes } from "../utils/acoes.js";

/*
 * Cadastro de marca (criar, editar e visualizar). Site = NO_SITE (fila das integrações ao gravar, na API);
 * códigos da Wapstore e da VTEX só com a integração ligada (GET /marca/contexto) e só então enviados.
 * Fotos: seção recolhível comum (helpers/fotos_cadastro.js), gravadas na hora pela API (/marca/:id/fotos).
 */

let alterado = false;
let integracoes = {};

// Campos de texto gravados pela tela; os marcados como obrigatórios entram na validação
const CAMPOS = { descricao: { rotulo: "Descrição", obrigatorio: true } };
// Códigos das integrações: chave da integração -> campo
const CODIGOS = { wapstore: "wapstore_id", vtex: "vtex_id" };

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {};
    Object.keys(CAMPOS).forEach((campo) => (dados[campo] = String($("#" + campo).val() ?? "").trim()));
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    dados.no_site = $("#no_site").is(":checked") ? "S" : "N";
    Object.entries(CODIGOS).forEach(([integracao, campo]) => {
        if (integracoes[integracao]) dados[campo] = String($("#" + campo).val() ?? "").trim();
    });
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = Object.entries(CAMPOS).filter(([campo, c]) => c.obrigatorio && !d[campo]).map(([campo, c]) => ({ campo: "#" + campo, texto: c.rotulo }));
    Object.entries(CODIGOS).forEach(([integracao, campo]) => {
        if (integracoes[integracao] && d[campo] && !/^[1-9]\d*$/.test(d[campo])) pendentes.push({ campo: "#" + campo, texto: `${$(`label[for=${campo}]`).text()}: só números` });
    });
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/marca/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/marca/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Cadastro atualizado." : `Cadastro ${id} incluído.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/brands/view/" + id), 600);
}

/** Integrações ligadas: mostra só os códigos das que estão ativas. */
async function carregarContexto() {
    const r = await api_requisicao("GET", "/marca/contexto");
    integracoes = (r.ok && r.dados && r.dados.integracoes) || {};
    let algum = false;
    Object.keys(CODIGOS).forEach((integracao) => {
        $(`[data-integracao=${integracao}]`).toggleClass("d-none", !integracoes[integracao]);
        algum = algum || !!integracoes[integracao];
    });
    $("#card_integracoes").toggleClass("d-none", !algum);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/marca/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Registro não encontrado." }, "Cadastro não disponível");
        location.href = urlBase() + "/general/brands";
        return false;
    }
    const r = resultado.dados;
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(r[campo] ?? ""));
    Object.values(CODIGOS).forEach((campo) => $("#" + campo).val(r[campo] ? String(r[campo]) : ""));
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#no_site").prop("checked", r.no_site === "S");
    const qtd = Number(r.qtd_produtos) || 0;
    $("#uso").text(qtd ? `${qtd.toLocaleString("pt-BR")} produto(s)` : "Nenhum produto");
    $("#menu_mais_acoes").html(itensMenu(r));
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarContexto();
        if (modo !== "create") {
            if (!(await carregar())) return;
            ligarAcoes();
            iniciarHistorico({ tabela: "cad_pmar", registroId: $("#id").val() });
            // Fotos da marca: gravam na hora (também na visualização), conforme a permissão 010.03 conferida na API
            iniciarFotosCadastro({
                caminho: `/marca/${$("#id").val()}/fotos`,
                ids: { lista: "#lista_fotos_marca", qtd: "#fotos_marca_qtd", situacao: "#fotos_marca_situacao", aviso: "#fotos_marca_aviso", botao: "#btn_incluir_foto_marca", arquivo: "#foto_marca_arquivo" },
                avisoPermissao: () => $("#marca_fotos").attr("data-aviso-fotos") || "",
                texto: "Foto da marca",
            });
        }
        if (modo === "view") return;

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input, select", () => (alterado = true));
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
