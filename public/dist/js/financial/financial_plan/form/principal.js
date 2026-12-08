import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { compararCodigos, codigoPai, escapar } from "../utils/listagem.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";
import { buscarContaReceita, textoContaReceita } from "../../../helpers/buscas/contabil.js";

const FORMATO_CODIGO = /^\d+(\.\d+)*$/;
const TIPOS = { T: "Titular", O: "Operacional" };
const TIPOS_CONTA = { A: "Ativo", P: "Passivo", R: "Resultado" };
const RECEITA_DESPESA = { R: "Receita", D: "Despesa" };
const AVISO_CUIDADO = "Essa alteração deve ser feita com cuidado, pois afeta a natureza da conta e todos os lançamentos anteriores vinculados a essa conta passam a ter essa nova informação como vínculo.";

let alterado = false;
let modoAtual = "create";
// Edição: como o plano foi carregado (para avisar ao trocar o superior ou o código)
let original = { id: "", cod: "", lancamentos: [], qtdDescendentes: 0, receitaDespesa: "", receita: "" };
// Superior e código ficam travados na edição até o usuário confirmar o aviso (uma vez por campo)
const liberado = { superior: false, codigo: false };
let perguntando = false;

function urlBase() {
    return window.base_url || "";
}

// Conta do plano referencial da Receita Federal (só analítica; a busca e a API conferem)
function mostrarReceita(r) {
    $("#receita_id").val(r ? String(r.id) : "");
    const sintetica = r && r.tipo === "S" ? " (sintética: escolha uma conta analítica)" : "";
    $("#receita-texto").text(r ? textoContaReceita(r) + sintetica : "Sem conta da Receita").toggleClass("text-danger", !!sintetica);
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
    const irmaos = filhosDiretos(await buscarPlanos(codPai), codPai).filter((p) => String(p.codigo) !== String(original.id));
    const nivel = codPai ? codPai.split(".").length + 1 : 1;
    const ultimo = irmaos.length ? irmaos[irmaos.length - 1].cod_contabil.split(".").pop() : "";
    const digitos = ultimo ? ultimo.length : nivel <= 2 ? 2 : 3;
    const proximo = String((parseInt(ultimo, 10) || 0) + 1).padStart(digitos, "0");
    $("#cod_contabil").val(codPai ? `${codPai}.${proximo}` : proximo);
    $("#cod_ajuda").text(irmaos.length
        ? `Próximo da sequência: o último abaixo deste superior é ${irmaos[irmaos.length - 1].cod_contabil}. Pode ser alterado.`
        : "Primeiro plano abaixo deste superior. Pode ser alterado.");
}

/**
 * Receita/despesa só vale para conta de Resultado: com Ativo ou Passivo fica desabilitada e em branco (como no desktop).
 * Ao voltar para Resultado, recupera o que estava gravado (ou o herdado do superior).
 */
function aplicarNatureza(sugestao = null) {
    if (modoAtual === "view") return;
    const resultado = $("#tipo_conta").val() === "R";
    const $rd = $("#receita_despesa");
    if (!resultado) {
        if ($rd.val()) $rd.data("guardado", $rd.val());
        $rd.val("").prop("disabled", true);
    } else {
        $rd.prop("disabled", false);
        const volta = sugestao !== null ? sugestao : $rd.data("guardado") || "";
        if (!$rd.val() && volta) $rd.val(volta);
    }
    // Obrigatório em conta de Resultado (os painéis de caixa e competência somam por receita/despesa)
    $("label[for=receita_despesa]").toggleClass("obrigatorio", resultado);
    $rd.find("option[value='']").text(resultado ? "Selecione" : "Não se aplica");
    $("#rd_ajuda").text(resultado ? "Obrigatório na conta de Resultado: receita ou despesa." : "Só para conta de Resultado: com Ativo ou Passivo fica em branco.");
    avisoLegado();
}

// Plano antigo gravado como Ativo/Passivo com receita/despesa (o desktop não grava assim): explica o que acontece ao salvar
function avisoLegado() {
    const tipoConta = $("#tipo_conta").val();
    const legado = original.receitaDespesa && ["A", "P"].includes(tipoConta);
    const $alerta = $("#rd_alerta");
    if (!legado) {
        $alerta.addClass("d-none").text("");
        return;
    }
    const rd = RECEITA_DESPESA[original.receitaDespesa] || original.receitaDespesa;
    $alerta.removeClass("d-none").addClass("text-warning").text(modoAtual === "view"
        ? `Este plano está como ${TIPOS_CONTA[tipoConta]} com "${rd}" gravado, mas Receita/despesa só vale para conta de Resultado.`
        : `Este plano estava gravado como ${TIPOS_CONTA[tipoConta]} com "${rd}", mas Receita/despesa só vale para conta de Resultado. Se ele é uma conta de receita ou despesa, mude o tipo de conta para Resultado; se ficar como ${TIPOS_CONTA[tipoConta]}, Receita/despesa será limpa ao salvar e o plano deixa de ser somado como receita/despesa nos painéis de caixa e de competência.`);
}

function itemPlano(p) {
    return {
        codigo: String(p.cod_contabil || "").trim(),
        titulo: String(p.nome || "").trim(),
        subtitulo: [TIPOS[p.tipo], TIPOS_CONTA[p.tipo_conta]].filter(Boolean).join(" · "),
        selo: p.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

// O superior escolhido define o código sugerido e herda o tipo de conta (e receita/despesa, se for Resultado)
function ModalSuperior() {
    abrirBusca({
        titulo: "Plano superior",
        endpoint: "/plano_financeiro/",
        params: { tipo: "T", ativo: "S" },
        placeholder: "Descrição ou código (ex.: 03.02)",
        ordem: { campo: "cod_contabil", ordem: "asc" },
        item: itemPlano,
        aoSelecionar: (p) => {
            const pai = { ...p, cod_contabil: String(p.cod_contabil || "").trim() };
            // Sem ciclo: o superior não pode ser o próprio plano nem um plano abaixo dele
            if (original.cod && (pai.cod_contabil === original.cod || pai.cod_contabil.startsWith(original.cod + "."))) {
                Swal.fire({ icon: "warning", title: "Plano superior inválido", text: `O plano superior não pode ser o próprio plano ${original.cod} nem um plano abaixo dele.` });
                return;
            }
            const mesmoSuperior = pai.cod_contabil === $("#superior_cod").val() && modoAtual === "edit";
            mostrarSuperior(pai);
            if (pai.tipo_conta) $("#tipo_conta").val(pai.tipo_conta);
            if (pai.plano_contas && modoAtual === "create") $("#plano_contas").val(pai.plano_contas);
            aplicarNatureza(pai.tipo_conta === "R" ? pai.receita_despesa || "" : "");
            if (mesmoSuperior && codigoPai($("#cod_contabil").val().trim()) === pai.cod_contabil) return;
            if (modoAtual === "edit" && pai.cod_contabil === codigoPai(original.cod)) $("#cod_contabil").val(original.cod);
            else sugerirCodigo(pai.cod_contabil);
            alterado = true;
        },
        aoLimpar: () => {
            mostrarSuperior(null);
            aplicarNatureza();
            if (modoAtual === "edit" && !codigoPai(original.cod)) $("#cod_contabil").val(original.cod);
            else sugerirCodigo("");
            alterado = true;
        },
        temValor: () => !!$("#superior_cod").val(),
    });
}

/** Aviso antes de liberar o superior ou o código na edição (uma vez por campo). Devolve true se liberado. */
async function confirmarCuidado(campo) {
    if (modoAtual !== "edit" || liberado[campo]) return true;
    if (perguntando) return false;
    perguntando = true;
    const itens = [];
    if (original.lancamentos.length) itens.push(`Lançamentos ligados a este plano: ${original.lancamentos.join(", ")}.`);
    else itens.push("Este plano ainda não tem lançamentos.");
    if (original.qtdDescendentes) {
        itens.push(`Os ${original.qtdDescendentes} plano(s) abaixo dele mudam junto (o código deles passa a começar pelo novo código), mantendo os próprios lançamentos.`);
    }
    itens.push("Modelos de DRE que usam estes códigos acompanham a troca.");
    const resposta = await Swal.fire({
        icon: "warning",
        title: campo === "codigo" ? "Alterar o código do plano" : "Alterar o plano superior",
        html: `<p class="text-left">${escapar(AVISO_CUIDADO)}</p><ul class="text-left small mb-0">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`,
        showCancelButton: true,
        confirmButtonText: "Entendi, liberar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        returnFocus: false,
    });
    perguntando = false;
    if (!resposta.isConfirmed) return false;
    liberado[campo] = true;
    // Trocar o superior sugere um novo código: o aviso vale para os dois
    if (campo === "superior") liberado.codigo = true;
    $("#cod_contabil").prop("readonly", false);
    return true;
}

function preencher(p) {
    const cod = String(p.cod_contabil || "").trim();
    original = {
        id: String(p.codigo),
        cod,
        lancamentos: Array.isArray(p.lancamentos) ? p.lancamentos : [],
        qtdDescendentes: Number(p.qtd_descendentes) || 0,
        receitaDespesa: p.receita_despesa || "",
        receita: "",
    };
    $("#titulo_codigo").text(cod);
    $("#cod_contabil").val(cod);
    $("#nome").val(String(p.nome || "").trim());
    $("#tipo").val(p.tipo || "O");
    $("#tipo_conta").val(p.tipo_conta || "A");
    $("#receita_despesa").val(p.receita_despesa || "").data("guardado", p.receita_despesa || "");
    $("#plano_contas").val(p.plano_contas || "P");
    $("#cod_relacional").val(p.cod_relacional && p.cod_relacional !== "0" ? p.cod_relacional : "");
    $("#ativo").prop("checked", p.ativo !== "N");
    $("#total_result").prop("checked", p.total_result !== "N");
    preencherProjuris(p.projuris_id);
    aplicarNatureza();
    avisoLegado();

    const contabil = p.plano_contabil;
    $("#conta_contabil").text(contabil ? [contabil.cod_contabil, contabil.nome].filter(Boolean).join(" · ") : "Não vinculada");
    const receita = p.plano_contabil_receita;
    mostrarReceita(receita && receita.id ? receita : null);
    original.receita = $("#receita_id").val();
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

const codigoMudou = () => modoAtual === "edit" && $("#cod_contabil").val().trim() !== original.cod;

// Lista todos os campos pendentes numa única mensagem e foca o primeiro
function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];

    if (modoAtual === "create" || codigoMudou()) {
        const cod = $("#cod_contabil").val().trim();
        const pai = $("#superior_cod").val();
        if (!FORMATO_CODIGO.test(cod)) pendentes.push(["#cod_contabil", "Código só com números separados por ponto (ex.: 01.01.001)"]);
        else if (codigoPai(cod) !== pai) {
            pendentes.push(["#cod_contabil", pai ? `Código deve começar por ${pai}. e ter um nível a mais (ex.: ${pai}.001)` : "Sem plano superior, o código fica no primeiro nível (sem ponto)"]);
        }
    }
    if (!$("#nome").val().trim()) pendentes.push(["#nome", "Descrição"]);
    if ($("#tipo_conta").val() === "R" && !$("#receita_despesa").val()) pendentes.push(["#receita_despesa", "Receita ou despesa (obrigatório em conta de Resultado)"]);
    if (problemaProjuris()) pendentes.push(["#projuris_id", problemaProjuris()]);

    if (!pendentes.length) return true;

    pendentes.forEach(([campo]) => $(campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map(([, texto]) => `<li>${escapar(texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;

    const dados = {
        nome: $("#nome").val().trim().replace(/\s+/g, " "),
        tipo: $("#tipo").val(),
        tipo_conta: $("#tipo_conta").val(),
        receita_despesa: $("#tipo_conta").val() === "R" ? $("#receita_despesa").val() : "",
        plano_contas: $("#plano_contas").val(),
        cod_relacional: $("#cod_relacional").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        total_result: $("#total_result").is(":checked") ? "S" : "N",
    };
    if (modoAtual === "create") dados.cod_contabil = $("#cod_contabil").val().trim();
    // Plano de contas do ProJuris: só com a integração ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) dados.projuris_id = projuris;
    // Conta da Receita: só vai quando muda (vazio tira a conta), para uma conta antiga não travar outra alteração
    const receitaId = $("#receita_id").val();
    if (receitaId !== (modoAtual === "create" ? "" : original.receita)) dados.receita_id = receitaId || null;

    // Troca de código/superior: confirma o resultado antes de gravar (o ID e os lançamentos continuam os mesmos)
    if (codigoMudou()) {
        const novo = $("#cod_contabil").val().trim();
        const abaixo = original.qtdDescendentes
            ? `<li>Os ${original.qtdDescendentes} plano(s) abaixo dele passam de ${escapar(original.cod)}.… para ${escapar(novo)}.…</li>` : "";
        const resposta = await Swal.fire({
            icon: "question",
            title: "Confirmar a mudança do plano",
            html: `<ul class="text-left mb-2"><li>Código: <b>${escapar(original.cod)}</b> → <b>${escapar(novo)}</b></li>
                <li>Plano superior: <b>${escapar(codigoPai(original.cod) || "nenhum")}</b> → <b>${escapar(codigoPai(novo) || "nenhum")}</b></li>${abaixo}</ul>
                <p class="text-left small mb-0">${escapar(AVISO_CUIDADO)}</p>`,
            showCancelButton: true,
            confirmButtonText: "Gravar a mudança",
            cancelButtonText: "Voltar",
            confirmButtonColor: "#375265",
        });
        if (!resposta.isConfirmed) return;
        dados.cod_contabil = novo;
        if (original.qtdDescendentes) dados.levar_subplanos = true;
    }

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API valida a permissão (064.02 / 064.03), o código, o superior, a natureza e a duplicidade; em erro os dados ficam na tela
    const resultado = modoAtual === "edit"
        ? await api_requisicao("PUT", "/plano_financeiro/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/plano_financeiro/", dados);

    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o plano");
        return;
    }

    alterado = false;
    const movidos = resultado.dados && Number(resultado.dados.descendentes_movidos);
    toastr["success"](modoAtual === "edit"
        ? `Plano financeiro atualizado.${movidos ? ` ${movidos} plano(s) abaixo dele acompanharam o novo código.` : ""}`
        : "Plano financeiro cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/financial_plan"), 900);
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
        $("#plano_contas").val(superior.plano_contas || "P");
    }
    aplicarNatureza(superior && superior.tipo_conta === "R" ? superior.receita_despesa || "" : "");
    await sugerirCodigo(superior ? superior.cod_contabil : "");
    $("#nome").trigger("focus");
}

// Edição: o código fica travado até o aviso ser confirmado (no primeiro clique ou na primeira tecla)
function ligarTravaCodigo() {
    const teclasLivres = new Set(["Tab", "Shift", "Escape", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Control", "Alt", "Meta"]);
    $("#cod_contabil").on("mousedown touchstart keydown", async function (e) {
        if (liberado.codigo) return;
        if (e.type === "keydown" && (teclasLivres.has(e.key) || e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        if (await confirmarCuidado("codigo")) $(this).trigger("focus").trigger("select");
    });
}

export function iniciarFormulario(modo) {
    modoAtual = modo;
    $(function () {
        mostrarSuperior(null);
        if (modo !== "create") carregar();
        iniciarCampoProjuris({ lista: "planos", modo });
        if (modo === "view") return;

        if (modo === "create") iniciarCriacao();
        if (modo === "edit") ligarTravaCodigo();
        $("#superior-buscar").on("click", async () => {
            if (await confirmarCuidado("superior")) ModalSuperior();
        });
        $("#tipo_conta").on("change", () => aplicarNatureza());
        $("#receita-buscar").on("click", () => buscarContaReceita({
            aoSelecionar: (r) => { mostrarReceita(r); alterado = true; },
            aoLimpar: () => { mostrarReceita(null); alterado = true; },
            temValor: () => !!$("#receita_id").val(),
        }));

        $("#form-plano").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", salvar);
        $("#form-plano").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar();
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
