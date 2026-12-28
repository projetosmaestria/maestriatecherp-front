import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de variável de DRE (criar, editar e visualizar). Na origem "Calculada pelo sistema" a variável escolhe o
 * cálculo (CMV, faturamento, frete, juros, multas ou descontos; pode haver várias do mesmo cálculo, cada uma com o seu identificador) e de onde
 * vêm as transações: as marcadas com "Gerar BI" ou uma lista própria (seleção múltipla). Os cálculos dos títulos
 * (juros, multas e descontos) não têm transações: os campos somem. A calculada não passa a ser digitada; a API confere de novo (422 com a lista dos problemas).
 */

let alterado = false;
let salvando = false;
// Catálogo da API (GET /dre_variavel/calculaveis): { calculo, nome, como_calcula, usa_transacoes, variaveis }
let catalogo = [];
let calculadaGravada = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/dre_variables");
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const calculada = () => $("#origem").val() === "C";
const calculoEscolhido = () => catalogo.find((c) => c.calculo === $("#calculo").val());
const usaTransacoes = () => (calculoEscolhido() || {}).usa_transacoes !== false;
const porLista = () => calculada() && usaTransacoes() && $("#transacoes_modo").val() === "L";

async function carregarCatalogo() {
    const r = await api_requisicao("GET", "/dre_variavel/calculaveis").catch(() => null);
    catalogo = r && r.ok && Array.isArray(r.dados) ? r.dados.map((c) => ({ ...c, calculo: c.calculo || c.identificador })) : [];
    const $s = $("#calculo");
    const atual = $s.val();
    $s.find("option:not([value=''])").remove();
    catalogo.forEach((c) => $("<option>").val(c.calculo).text(c.nome).appendTo($s));
    if (atual) $s.val(atual);
}

/** Transações de saída de venda, prestação, devolução de compra e outra e as de devolução de venda das empresas liberadas (GET /dre_variavel/transacoes). */
async function carregarTransacoes() {
    const r = await api_requisicao("GET", "/dre_variavel/transacoes").catch(() => null);
    const lista = r && r.ok && Array.isArray(r.dados) ? r.dados : [];
    const $s = $("#transacoes");
    const escolhidas = $s.val() || [];
    $s.empty();
    // Agrupadas por empresa quando há mais de uma
    const empresas = [...new Set(lista.map((t) => t.filial))];
    empresas.forEach((f) => {
        const daEmpresa = lista.filter((t) => t.filial === f);
        const $destino = empresas.length > 1 ? $("<optgroup>").attr("label", `${f} - ${daEmpresa[0].empresa || "Empresa " + f}`).appendTo($s) : $s;
        daEmpresa.forEach((t) => {
            const selos = [t.tipo_nome, t.gerar_bi === "S" ? "Gerar BI" : "", t.ativa === "N" ? "inativa" : ""].filter(Boolean).join(" · ");
            $("<option>").val(t.valor).text(`${t.codigo} - ${t.nome} (${selos})`).appendTo($destino);
        });
    });
    $s.val(escolhidas);
}

/** Inclui na lista as transações gravadas que não vieram nas opções (empresa não liberada, tipo mudado, apagada). */
function garantirOpcoes(transacoes) {
    const $s = $("#transacoes");
    transacoes.forEach((t) => {
        const valor = `${t.filial}:${t.codigo}`;
        if ($s.find(`option[value="${valor}"]`).length) return;
        $("<option>").val(valor).text(`${t.codigo} - ${t.nome}${t.empresa ? ` (${t.empresa})` : ""}`).appendTo($s);
    });
}

function iniciarListaTransacoes() {
    $("#transacoes").select2({
        theme: "bootstrap4",
        width: "100%",
        language: "pt-BR",
        placeholder: "Escolha uma ou mais transações",
        closeOnSelect: false,
    });
}

function explicar() {
    const ehCalculada = calculada();
    $("#bloco_calculo").toggleClass("d-none", !ehCalculada);
    $("#bloco_transacoes").toggleClass("d-none", !porLista());
    $("#bloco_transacoes_modo").toggleClass("d-none", !usaTransacoes());
    const escolhido = calculoEscolhido();
    $("#ajuda_origem").text(ehCalculada
        ? "Calculada: o DRE Gerencial calcula o valor sozinho, pelas notas de venda ou pelos títulos do período, conforme o cálculo escolhido."
        : "Digitada: o valor é informado no DRE Gerencial, por mês e empresa, e fica gravado para o DRE e a exportação repetirem o número.");
    let ajuda = escolhido && escolhido.como_calcula ? escolhido.como_calcula : "O que o DRE Gerencial calcula nesta variável.";
    if (escolhido) {
        const outras = (escolhido.variaveis || []).filter((v) => String(v.codigo) !== String($("#id").val() || ""));
        if (outras.length) ajuda += ` Já usam este cálculo: ${outras.map((v) => v.nome).join(", ")}.`;
    }
    $("#ajuda_calculo").text(ajuda);
    $("#ajuda_transacoes_modo").text(porLista()
        ? "Só as transações escolhidas abaixo, com ou sem \"Gerar BI\"; o filtro de transações de \"Opções do CMV\" no DRE Gerencial não muda esta variável. Devoluções: só as feitas a partir de uma nota de venda destas transações; a transação de devolução escolhida na lista soma as notas dela."
        : "As notas das transações de saída marcadas com \"Gerar BI\" no cadastro de transações (as mesmas dos painéis de vendas). No DRE Gerencial vale também o filtro de transações de \"Opções do CMV\". Devoluções: todas as de venda, menos as feitas a partir de uma nota de venda que não entra (ex.: venda entre lojas sem \"Gerar BI\").");
}

let sugerido = { nome: "", identificador: "" };

/** Ao escolher o cálculo: sugere nome e identificador (único) quando estão vazios ou ainda com a sugestão do cálculo anterior. */
function sugerir() {
    const c = catalogo.find((x) => x.calculo === $("#calculo").val());
    if (!c) return;
    const livre = (campo) => ["", sugerido[campo]].includes($(`#${campo}`).val().trim());
    if (livre("nome")) $("#nome").val((sugerido.nome = c.nome));
    if (livre("identificador")) {
        const usados = new Set(catalogo.flatMap((x) => (x.variaveis || []).map((v) => String(v.identificador || "").toLowerCase())));
        let sugestao = c.calculo;
        for (let n = 2; usados.has(sugestao); n++) sugestao = `${c.calculo}_${n}`;
        $("#identificador").val((sugerido.identificador = sugestao));
    }
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    $("#transacoes").next(".select2").find(".select2-selection").removeClass("border-danger");
    const faltando = [];
    const identificador = $("#identificador").val().trim().toLowerCase();
    if (!$("#nome").val().trim()) {
        $("#nome").addClass("is-invalid");
        faltando.push("Nome da variável");
    }
    if (!identificador) {
        $("#identificador").addClass("is-invalid");
        faltando.push("Identificador");
    } else if (!/^[a-z][a-z0-9_]{0,49}$/.test(identificador)) {
        $("#identificador").addClass("is-invalid");
        faltando.push("Identificador: comece com letra e use só letras sem acento, números e sublinhado");
    }
    if (calculada() && !$("#calculo").val()) {
        $("#calculo").addClass("is-invalid");
        faltando.push("Cálculo do sistema");
    }
    if (porLista() && !($("#transacoes").val() || []).length) {
        $("#transacoes").addClass("is-invalid").next(".select2").find(".select2-selection").addClass("border-danger");
        faltando.push("Transações da variável: escolha ao menos uma");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` })
        .then(() => {
            const $primeiro = $(".is-invalid").first();
            if ($primeiro.is("#transacoes")) $primeiro.select2("open");
            else $primeiro.trigger("focus");
        });
    return false;
}

async function salvar(modo) {
    if (salvando || !validar()) return;
    salvando = true;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // Textos como o usuário digitou; o identificador é um código (minúsculas)
    const dados = {
        nome: $("#nome").val().trim(),
        identificador: $("#identificador").val().trim().toLowerCase(),
        origem: $("#origem").val(),
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    if (calculada()) {
        dados.calculo = $("#calculo").val();
        dados.transacoes_modo = porLista() ? "L" : "B";
        if (dados.transacoes_modo === "L") dados.transacoes = $("#transacoes").val() || [];
    }
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/dre_variavel/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/dre_variavel/", dados);
    if (!resultado.ok) {
        salvando = false;
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a variável");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Variável atualizada." : "Variável cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar(modo) {
    const v = await api_get_id("/dre_variavel/", $("#id").val());
    if (!v || typeof v !== "object" || !v.nome) {
        Swal.fire({ icon: "error", title: "Variável não encontrada" }).then(voltar);
        return;
    }
    $("#nome").val(v.nome || "");
    $("#identificador").val(v.identificador || "");
    $("#origem").val(v.origem === "C" ? "C" : "D");
    $("#calculo").val(v.calculo || "");
    $("#transacoes_modo").val(v.transacoes_modo === "L" ? "L" : "B").trigger("change");
    const transacoes = Array.isArray(v.transacoes) ? v.transacoes : [];
    garantirOpcoes(transacoes);
    $("#transacoes").val(transacoes.map((t) => `${t.filial}:${t.codigo}`)).trigger("change");
    $("#descricao").val(v.descricao || "");
    $("#ativo").prop("checked", v.ativo !== "N");
    $("#data_cadastro").text(dataBr(v.data_cadastro));
    $("#uso_modelos").html(v.modelos ? `${v.modelos} · <span class="grid-subtitulo">${escapar(v.nomes_modelos)}</span>` : '<span class="grid-subtitulo">Nenhum</span>');
    $("#uso_valores").text(v.valores_digitados ? `${Number(v.valores_digitados).toLocaleString("pt-BR")} valor(es)` : "Nenhum");
    if (v.calculada_pelo_sistema) {
        // Calculada pelo sistema não passa a ser digitada (o cálculo e as transações podem mudar)
        calculadaGravada = true;
        $("#origem").prop("disabled", true);
        $("#alerta_identificador").removeClass("d-none").html('<i class="fas fa-lock mr-1"></i>Calculada pelo sistema: a origem não pode passar a ser digitada.');
    }
    explicar();
    alterado = false;
    if (modo === "view") $("#form-dre-variavel :input").not(".btn, a").prop("disabled", true);
}

export function iniciarFormulario(modo) {
    $(function () {
        iniciarListaTransacoes();
        $("#origem").on("change", explicar);
        $("#transacoes_modo").on("change", explicar);
        $("#calculo").on("change", () => {
            if (modo === "create") sugerir();
            explicar();
        });
        explicar();
        const pronto = Promise.all([carregarCatalogo(), carregarTransacoes()]).then(explicar);
        if (modo !== "create") {
            pronto.then(() => carregar(modo));
            iniciarHistorico({ tabela: "dre_variavel", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-dre-variavel").on("input change", () => (alterado = true));
        $("#identificador").on("blur", function () { $(this).val($(this).val().trim().toLowerCase()); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-dre-variavel").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}
