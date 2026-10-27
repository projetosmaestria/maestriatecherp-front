import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { compararCodigos, codigoPai, escapar } from "../utils/listagem.js";

const FORMATO_CODIGO = /^\d+(\.\d+)*$/;
const TIPOS = { T: "Titular", O: "Operacional" };
const TIPOS_CONTA = { A: "Ativo", P: "Passivo", R: "Resultado" };

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function mostrarSuperior(p) {
    $("#superior_cod").val(p ? p.cod_contabil : "");
    $("#superior-texto").text(p ? `${p.cod_contabil} · ${String(p.nome || "").trim()}` : "Nenhum (primeiro nível)");
}

// Planos cujo código começa por <prefixo> (a API busca o início do código contábil); sem prefixo, todos
async function buscarPlanos(prefixo) {
    const params = { limit: -1, ordem: JSON.stringify([{ campo: "cod_contabil", ordem: "asc" }]) };
    if (prefixo) params.texto = prefixo;
    const resposta = await api_get("/plano_financeiro/", params).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data.map((p) => ({ ...p, cod_contabil: String(p.cod_contabil || "").trim() })) : [];
}

function filhosDiretos(planos, codPai) {
    const nivel = codPai ? codPai.split(".").length + 1 : 1;
    return planos
        .filter((p) => p.cod_contabil.split(".").length === nivel && (!codPai || p.cod_contabil.startsWith(codPai + ".")))
        .sort((a, b) => compararCodigos(a.cod_contabil, b.cod_contabil));
}

// Próximo código da sequência abaixo do superior, com o mesmo número de dígitos dos irmãos (ex.: 01.01.004 -> 01.01.005)
async function sugerirCodigo(codPai) {
    const irmaos = filhosDiretos(await buscarPlanos(codPai), codPai);
    const nivel = codPai ? codPai.split(".").length + 1 : 1;
    const ultimo = irmaos.length ? irmaos[irmaos.length - 1].cod_contabil.split(".").pop() : "";
    const digitos = ultimo ? ultimo.length : nivel <= 2 ? 2 : 3;
    const proximo = String((parseInt(ultimo, 10) || 0) + 1).padStart(digitos, "0");
    $("#cod_contabil").val(codPai ? `${codPai}.${proximo}` : proximo);
    $("#cod_ajuda").text(irmaos.length
        ? `Próximo da sequência: o último abaixo deste superior é ${irmaos[irmaos.length - 1].cod_contabil}. Pode ser alterado.`
        : "Primeiro plano abaixo deste superior. Pode ser alterado.");
}

function itemPlano(p) {
    return {
        codigo: String(p.cod_contabil || "").trim(),
        titulo: String(p.nome || "").trim(),
        subtitulo: [TIPOS[p.tipo], TIPOS_CONTA[p.tipo_conta]].filter(Boolean).join(" · "),
        selo: p.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

// O superior escolhido define o código sugerido e herda o tipo de conta e receita/despesa
function ModalSuperior() {
    abrirBusca({
        titulo: "Plano superior",
        endpoint: "/plano_financeiro/",
        params: { tipo: "T" },
        placeholder: "Descrição ou código (ex.: 03.02)",
        ordem: { campo: "cod_contabil", ordem: "asc" },
        item: itemPlano,
        aoSelecionar: (p) => {
            const pai = { ...p, cod_contabil: String(p.cod_contabil || "").trim() };
            mostrarSuperior(pai);
            if (pai.tipo_conta) $("#tipo_conta").val(pai.tipo_conta);
            if (pai.receita_despesa !== undefined) $("#receita_despesa").val(pai.receita_despesa || "");
            if (pai.plano_contas) $("#plano_contas").val(pai.plano_contas);
            sugerirCodigo(pai.cod_contabil);
            alterado = true;
        },
        aoLimpar: () => {
            mostrarSuperior(null);
            sugerirCodigo("");
            alterado = true;
        },
        temValor: () => !!$("#superior_cod").val(),
    });
}

function preencher(p) {
    const cod = String(p.cod_contabil || "").trim();
    $("#titulo_codigo").text(cod);
    $("#cod_contabil").val(cod);
    $("#nome").val(String(p.nome || "").trim());
    $("#tipo").val(p.tipo || "O");
    $("#tipo_conta").val(p.tipo_conta || "A");
    $("#receita_despesa").val(p.receita_despesa || "");
    $("#plano_contas").val(p.plano_contas || "P");
    $("#cod_relacional").val(p.cod_relacional && p.cod_relacional !== "0" ? p.cod_relacional : "");
    $("#ativo").prop("checked", p.ativo !== "N");
    $("#total_result").prop("checked", p.total_result !== "N");

    const contabil = p.plano_contabil;
    $("#conta_contabil").text(contabil ? [contabil.cod_contabil, contabil.nome].filter(Boolean).join(" · ") : "Não vinculada");
    const receita = p.plano_contabil_receita;
    $("#conta_receita").text(receita ? [receita.codigo, receita.descricao].filter(Boolean).join(" · ") : "Não vinculada");
}

// Superior (pelo código) e lista dos planos logo abaixo, com link para cada um
async function carregarArredores(cod) {
    const paiCod = codigoPai(cod);
    const [doPai, descendentes] = await Promise.all([paiCod ? buscarPlanos(paiCod) : Promise.resolve([]), buscarPlanos(cod)]);
    mostrarSuperior(doPai.find((p) => p.cod_contabil === paiCod) || null);

    $("#btn_novo_subplano").replaceWith(
        `<a id="btn_novo_subplano" ${linkPermitido(`${urlBase()}/financial/financial_plan/create?pai=${encodeURIComponent(cod)}`, "novo")} class="btn btn-sm btn-outline-primary ml-auto"><i class="fas fa-plus mr-1"></i> Novo plano abaixo</a>`
    );

    const filhos = filhosDiretos(descendentes, cod);
    $("#resumo_subplanos").text(filhos.length ? `· ${filhos.length}` : "");
    if (!filhos.length) {
        $("#subplanos_status").text("Nenhum plano abaixo deste.");
        return;
    }
    $("#subplanos_status").addClass("d-none");
    $("#tabela_subplanos").removeClass("d-none").find("tbody").html(filhos.map((f) => `
        <tr>
            <td class="grid-numero text-nowrap">${escapar(f.cod_contabil)}</td>
            <td><a href="${urlBase()}/financial/financial_plan/view/${f.codigo}" class="grid-titulo">${escapar(String(f.nome || "").trim())}</a>
                <div class="grid-subtitulo">${escapar(TIPOS[f.tipo] || f.tipo)}</div></td>
            <td>${f.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'}</td>
        </tr>`).join(""));
}

// Lista todos os campos pendentes numa única mensagem e foca o primeiro
function validar(modo) {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];

    if (modo === "create") {
        const cod = $("#cod_contabil").val().trim();
        const pai = $("#superior_cod").val();
        if (!FORMATO_CODIGO.test(cod)) pendentes.push(["#cod_contabil", "Código só com números separados por ponto (ex.: 01.01.001)"]);
        else if (codigoPai(cod) !== pai) {
            pendentes.push(["#cod_contabil", pai ? `Código deve começar por ${pai}. e ter um nível a mais (ex.: ${pai}.001)` : "Sem plano superior, o código fica no primeiro nível (sem ponto)"]);
        }
    }
    if (!$("#nome").val().trim()) pendentes.push(["#nome", "Descrição"]);

    if (!pendentes.length) return true;

    pendentes.forEach(([campo]) => $(campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map(([, texto]) => `<li>${escapar(texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar(modo)) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        nome: $("#nome").val().trim().replace(/\s+/g, " ").toUpperCase(),
        tipo: $("#tipo").val(),
        tipo_conta: $("#tipo_conta").val(),
        receita_despesa: $("#receita_despesa").val(),
        plano_contas: $("#plano_contas").val(),
        cod_relacional: $("#cod_relacional").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        total_result: $("#total_result").is(":checked") ? "S" : "N",
    };
    if (modo === "create") dados.cod_contabil = $("#cod_contabil").val().trim();

    // A API valida a permissão (064.02 / 064.03), o código, o superior e a duplicidade; em erro os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/plano_financeiro/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/plano_financeiro/", dados);

    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o plano");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Plano financeiro atualizado." : "Plano financeiro cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/financial_plan"), 600);
}

async function carregar() {
    const p = await api_get_id("/plano_financeiro/", $("#id").val());
    if (!p || typeof p !== "object" || !p.cod_contabil) {
        Swal.fire({ icon: "error", title: "Plano financeiro não encontrado" }).then(() => (location.href = urlBase() + "/financial/financial_plan"));
        return;
    }
    preencher(p);
    carregarArredores(String(p.cod_contabil).trim());
    iniciarHistorico({ tabela: "plano_financeiro", registroId: $("#id").val() });
}

// Novo plano: superior vindo do botão "Novo plano abaixo" (?pai=01.01) ou primeiro nível
async function iniciarCriacao() {
    const pai = new URLSearchParams(location.search).get("pai") || "";
    const planos = pai ? await buscarPlanos(pai) : [];
    const superior = planos.find((p) => p.cod_contabil === pai) || null;
    mostrarSuperior(superior);
    if (superior) {
        $("#tipo_conta").val(superior.tipo_conta || "A");
        $("#receita_despesa").val(superior.receita_despesa || "");
        $("#plano_contas").val(superior.plano_contas || "P");
    }
    await sugerirCodigo(superior ? superior.cod_contabil : "");
    $("#nome").trigger("focus");
}

export function iniciarFormulario(modo) {
    $(function () {
        mostrarSuperior(null);
        if (modo !== "create") carregar();
        if (modo === "view") return;

        if (modo === "create") {
            iniciarCriacao();
            $("#superior-buscar").on("click", ModalSuperior);
        }

        $("#form-plano").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-plano").on("keydown", "input", (e) => {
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
        if (modo === "edit") $("#nome").trigger("focus");
    });
}
