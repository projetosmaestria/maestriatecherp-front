import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, moeda, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade } from "../../../helpers/buscas/financeiro.js";
import { menuAcoes, ligarAcoes, avisarRecusa } from "../utils/acoes.js";
import { selosCenario } from "../utils/listagem.js";

/*
 * Cenário (Novo, Alterar e Ver), como o TFRM_CadastroCenario + TFRM_ConsultaPrevisao do desktop numa página só:
 * descrição, ano, empresa, centro de custo, projeto/atividade (com o módulo de projetos) e teto de gastos; depois, a
 * previsão mensal de cada conta do plano financeiro (analíticas editáveis, sintéticas com a soma das analíticas de
 * resultado abaixo delas: receita soma, despesa subtrai), com os totais de receita, despesa e resultado, o filtro por
 * tipo de conta, "Listar todas", replicar/repetir o valor e remover a conta. A API refaz as somas ao gravar.
 */

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const LIMITE = 99999999.99;
let alterado = false;
let registro = null;
let preparo = {};
let contas = [];            // previsão em edição (as sintéticas são recalculadas na tela)
const originais = new Map(); // conta -> meses lidos da API, para gravar só o que mudou
const tela = () => $(".tela").first();
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const arred = (v) => Math.round((Number(v) || 0) * 100) / 100;

/** "1.500,50", "1500,5" ou "1500.50" -> 1500.5; vazio -> 0; texto inválido -> NaN. */
function lerValor(texto) {
    const t = String(texto ?? "").trim().replace(/\s|R\$/g, "");
    if (!t) return 0;
    const n = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    return /^-?\d+(\.\d+)?$/.test(n) ? arred(parseFloat(n)) : NaN;
}

/* ------------------------------------------------------------------ previsão */

function somarSinteticas() {
    const analiticas = contas.filter((c) => !c.sintetica && c.resultado && c.receita_despesa);
    contas.filter((c) => c.sintetica).forEach((s) => {
        const prefixo = `${s.cod_contabil}.`;
        const soma = Array(12).fill(0);
        analiticas.forEach((a) => {
            if (!s.cod_contabil || !a.cod_contabil.startsWith(prefixo)) return;
            const sinal = a.receita_despesa === "D" ? -1 : 1;
            a.meses.forEach((v, i) => { soma[i] += sinal * v; });
        });
        s.meses = soma.map(arred);
    });
}

function totais() {
    const receita = Array(12).fill(0);
    const despesa = Array(12).fill(0);
    contas.forEach((c) => {
        if (c.sintetica || !c.receita_despesa) return;
        const alvo = c.receita_despesa === "R" ? receita : despesa;
        c.meses.forEach((v, i) => { alvo[i] += v; });
    });
    return { receita: receita.map(arred), despesa: despesa.map(arred), resultado: receita.map((r, i) => arred(r - despesa[i])) };
}

const somaAno = (meses) => arred(meses.reduce((t, v) => t + v, 0));
const nivel = (c) => Math.min((String(c.cod_contabil).match(/\./g) || []).length, 4);
const temValor = (c) => c.meses.some((v) => Math.abs(v) >= 0.005);

/** Contas que passam pelos filtros da grade. */
function visiveis() {
    const texto = String($("#previsao_texto").val() || "").trim().toLowerCase();
    const tipo = $("#previsao_tipo").val() || "";
    const soValor = $("#previsao_mostrar").val() === "valor";
    const todas = $("#previsao_listar_todas").is(":checked");
    return contas.filter((c) => (todas || c.resultado)
        && (!tipo || c.tipo_conta === tipo)
        && (!soValor || temValor(c))
        && (!texto || `${c.cod_contabil} ${c.nome}`.toLowerCase().includes(texto)));
}

function celulaConta(c) {
    const rd = c.receita_despesa === "R" ? '<span class="badge badge-success ml-1">R</span>' : c.receita_despesa === "D" ? '<span class="badge badge-danger ml-1">D</span>' : "";
    return `<td class="previsao-conta nivel-${nivel(c)}" title="${escapar(`${c.cod_contabil} ${c.nome}`)}">
        <span class="grid-numero">${escapar(c.cod_contabil)}</span> ${escapar(c.nome)}${rd}
        ${c.ativa === false ? '<span class="badge badge-secondary ml-1">Inativa</span>' : ""}
        ${!c.resultado ? '<span class="badge badge-light border ml-1" title="Não entra no resultado">Fora do resultado</span>' : ""}</td>`;
}

function desenharPrevisao() {
    const leitura = tela().data("modo") === "view";
    const lista = visiveis();
    const linhas = lista.map((c) => {
        const editavel = !leitura && !c.sintetica;
        const meses = c.meses.map((v, i) => (editavel
            ? `<td class="mes"><input type="text" class="form-control form-control-sm valor-mes" inputmode="decimal" autocomplete="off"
                data-conta="${c.conta}" data-mes="${i}" value="${v ? numero(v) : ""}" placeholder="0,00" aria-label="${escapar(`${c.cod_contabil} ${c.nome} - ${MESES[i]}`)}"></td>`
            : `<td class="text-right grid-numero text-nowrap ${v < 0 ? "text-danger" : ""}" data-mes="${i}">${v ? numero(v) : '<span class="text-muted">—</span>'}</td>`)).join("");
        const acoes = leitura ? "" : `<td class="text-nowrap">${c.sintetica ? "" : `<button type="button" class="btn btn-sm btn-light border btn-remover-conta" data-conta="${c.conta}"
            title="Tirar a conta do cenário"><i class="fas fa-times"></i><span class="sr-only">Remover conta</span></button>`}</td>`;
        return `<tr data-conta="${c.conta}" class="${c.sintetica ? "sintetica" : ""}">${celulaConta(c)}${meses}
            <td class="text-right grid-numero text-nowrap font-weight-bold total-ano">${numero(somaAno(c.meses))}</td>${acoes}</tr>`;
    });
    $("#tabela_previsao tbody").html(linhas.join("") || `<tr><td colspan="15" class="text-center text-muted py-3">${contas.length ? "Nenhuma conta com esses filtros." : "O cenário não tem contas. Use \"Atualizar contas do plano\" em Mais ações."}</td></tr>`);
    atualizarTotais();
}

/** Recalcula sintéticas, totais da linha e rodapé sem redesenhar os campos (para não perder o foco). */
function atualizarTotais() {
    somarSinteticas();
    contas.forEach((c) => {
        const $tr = $(`#tabela_previsao tbody tr[data-conta="${c.conta}"]`);
        if (!$tr.length) return;
        $tr.find(".total-ano").text(numero(somaAno(c.meses)));
        if (c.sintetica) c.meses.forEach((v, i) => $tr.find(`td[data-mes="${i}"]`).toggleClass("text-danger", v < 0).html(v ? numero(v) : '<span class="text-muted">—</span>'));
    });
    const t = totais();
    const linha = (rotulo, valores, cor) => `<tr><td class="previsao-conta">${rotulo}</td>${valores.map((v) => `<td class="text-right grid-numero text-nowrap ${cor && v < 0 ? "text-danger" : ""}">${numero(v)}</td>`).join("")}
        <td class="text-right grid-numero text-nowrap ${cor && somaAno(valores) < 0 ? "text-danger" : ""}">${numero(somaAno(valores))}</td>${tela().data("modo") === "view" ? "" : "<td></td>"}</tr>`;
    $("#tabela_previsao tfoot").html(linha("Receitas", t.receita) + linha("Despesas", t.despesa) + linha("Resultado", t.resultado, true));
    const preenchidas = contas.filter((c) => !c.sintetica && temValor(c)).length;
    const resultado = somaAno(t.resultado);
    $("#resumo_previsao").html(`${contas.length} contas · ${preenchidas} com valor · Resultado no ano <b class="${resultado < 0 ? "text-danger" : ""}">${moeda(resultado)}</b>`);
}

function mudarValor(conta, mes, valor) {
    const c = contas.find((x) => x.conta === conta);
    if (!c) return;
    c.meses[mes] = valor;
    const original = originais.get(conta) || [];
    $(`#tabela_previsao input[data-conta="${conta}"][data-mes="${mes}"]`).val(valor ? numero(valor) : "").removeClass("is-invalid")
        .toggleClass("alterado", Math.abs((original[mes] || 0) - valor) >= 0.005);
    alterado = true;
}

/** Contas com algum mês diferente do lido. */
function contasAlteradas() {
    return contas.filter((c) => !c.sintetica && c.meses.some((v, i) => Math.abs(v - ((originais.get(c.conta) || [])[i] || 0)) >= 0.005))
        .map((c) => ({ conta: c.conta, meses: c.meses }));
}

function ligarPrevisao() {
    let temporizador = null;
    $("#previsao_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(desenharPrevisao, 250); })
        .on("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
    $("#previsao_tipo, #previsao_mostrar, #previsao_listar_todas").on("change", desenharPrevisao);
    if (tela().data("modo") === "view") return;

    const $tabela = $("#tabela_previsao");
    $tabela.on("focus", ".valor-mes", function () { this.select(); });
    $tabela.on("change", ".valor-mes", function () {
        const v = lerValor($(this).val());
        if (Number.isNaN(v) || Math.abs(v) > LIMITE) {
            $(this).addClass("is-invalid");
            toastr["warning"](Number.isNaN(v) ? "Digite só números (ex.: 1.500,00)." : "O valor de um mês vai até 99.999.999,99.");
            return;
        }
        mudarValor(Number($(this).data("conta")), Number($(this).data("mes")), v);
        atualizarTotais();
    });
    // Enter / ↑ / ↓ andam pela coluna do mês
    $tabela.on("keydown", ".valor-mes", function (e) {
        if (!["Enter", "ArrowDown", "ArrowUp"].includes(e.key)) return;
        e.preventDefault();
        $(this).trigger("change");
        const mes = $(this).data("mes");
        const campos = $tabela.find(`.valor-mes[data-mes="${mes}"]`);
        const i = campos.index(this) + (e.key === "ArrowUp" ? -1 : 1);
        if (i >= 0 && i < campos.length) campos.eq(i).trigger("focus");
    });

    // Botão direito (ou toque longo): replicar para os meses seguintes, repetir no ano, zerar
    const $menu = $("#menu_valor");
    let alvo = null;
    $tabela.on("contextmenu", ".valor-mes", function (e) {
        e.preventDefault();
        $(this).trigger("change");
        alvo = { conta: Number($(this).data("conta")), mes: Number($(this).data("mes")) };
        const largura = $menu.outerWidth() || 260;
        $menu.css({ left: Math.min(e.clientX, window.innerWidth - largura - 8), top: Math.min(e.clientY, window.innerHeight - 140), display: "block" });
    });
    $(document).on("click scroll", (e) => { if (!$(e.target).closest("#menu_valor").length) $menu.hide(); });
    $menu.on("click", "[data-replicar]", function (e) {
        e.preventDefault();
        $menu.hide();
        if (!alvo) return;
        const c = contas.find((x) => x.conta === alvo.conta);
        const modo = $(this).data("replicar");
        const valor = modo === "zerar" ? 0 : c.meses[alvo.mes];
        const inicio = modo === "seguintes" ? alvo.mes + 1 : 0;
        for (let i = inicio; i < 12; i++) mudarValor(c.conta, i, valor);
        atualizarTotais();
        toastr["info"](modo === "zerar" ? `Conta ${c.cod_contabil} zerada no ano.`
            : modo === "seguintes" ? `${numero(valor)} replicado de ${MESES[alvo.mes]} até Dez.` : `${numero(valor)} repetido nos 12 meses.`);
    });

    $tabela.on("click", ".btn-remover-conta", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const conta = Number($(this).data("conta"));
        const c = contas.find((x) => x.conta === conta);
        const ok = await Swal.fire({
            icon: "warning", title: "Remover a conta do cenário?",
            html: `A conta <b>${escapar(`${c.cod_contabil} ${c.nome}`)}</b> sai do cenário${temValor(c) ? `, com os valores lançados (${moeda(somaAno(c.meses))} no ano)` : ""}. Ela volta zerada com "Atualizar contas do plano".`,
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/cenario/${tela().data("id")}/conta/${conta}`);
        if (!r.ok) { avisarRecusa(r, "Não foi possível remover a conta"); return; }
        contas = contas.filter((x) => x.conta !== conta);
        originais.delete(conta);
        desenharPrevisao();
        toastr["success"](r.dados.message);
    });
}

/* ------------------------------------------------------------------ dados do cenário */

function prepararCampos(p) {
    $("#filial").append('<option value="0">Todas as empresas</option>');
    (p.empresas || []).forEach((e) => $("#filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
    if (p.com_projetos) $(".grupo-projeto").removeClass("d-none");
    if (!p.teto_ativo) {
        $("#ajuda_teto").append(" O teto de gastos está desligado em Parâmetros > Parâmetros do sistema (assunto \"Financeiro: cenários e teto de gastos\"): o cenário fica gravado, mas o limite só vale com o parâmetro ligado.");
    }
    // Com o parâmetro "só contas de resultado", a previsão já vem só com elas
    if (p.somente_resultado) {
        $("#previsao_tipo").closest(".form-group").addClass("d-none");
        $("#grupo_listar_todas").addClass("d-none");
    }
}

function preencher(c) {
    $("#nome").val(c.nome || "");
    $("#ano").val(c.ano || "");
    if (c.filial && !$(`#filial option[value="${c.filial}"]`).length) $("#filial").append(`<option value="${c.filial}">${escapar(c.empresa || c.filial)}</option>`);
    $("#filial").val(String(c.filial || 0));
    $("#centro").val(c.centro || "");
    $("#centro_texto").val(c.centro_texto || "");
    $("#projeto").val(c.projeto || "");
    $("#projeto_texto").val(c.projeto_texto || "");
    $("#atividade").val(c.atividade || "");
    $("#atividade_texto").val(c.atividade_texto || "");
    $("#teto_gastos").prop("checked", c.teto_gastos === "S");
    // Projeto gravado sem o módulo de projetos: mostra (só leitura), para não sumir
    if ((c.projeto || c.atividade) && !preparo.com_projetos) $(".grupo-projeto").removeClass("d-none").find("input, button").prop("disabled", true);
}

function coletar() {
    return {
        nome: String($("#nome").val() || "").trim(),
        ano: Number($("#ano").val()) || 0,
        filial: Number($("#filial").val()) || 0,
        centro: Number($("#centro").val()) || 0,
        projeto: Number($("#projeto").val()) || 0,
        atividade: Number($("#atividade").val()) || 0,
        teto_gastos: $("#teto_gastos").is(":checked") ? "S" : "N",
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.nome) p.push(["#nome", "Descrição"]);
    if (d.ano < 2000 || d.ano > 2100) p.push(["#ano", "Ano (entre 2000 e 2100)"]);
    if (!d.filial && !d.centro && !d.projeto && !d.atividade) p.push(["#filial", "Empresa (\"Todas as empresas\" só com centro de custo ou projeto)"]);
    if (d.atividade && !d.projeto) p.push(["#projeto_texto", "Projeto (a atividade precisa do projeto)"]);
    $("#tabela_previsao .valor-mes.is-invalid").each(function () { p.push([this, `Valor inválido em ${$(this).attr("aria-label")}`]); });
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

const mudouDados = (d) => !registro || ["nome", "ano", "filial", "centro", "projeto", "atividade", "teto_gastos"].some((k) => String(d[k] ?? "") !== String(registro[k] ?? ""));

async function salvar(modo) {
    $("#tabela_previsao .valor-mes:focus").trigger("change");
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true);
    const original = $b.html();
    $b.html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const terminar = () => { $b.prop("disabled", false).html(original); };

    if (modo === "create") {
        const duplicar = Number(tela().data("duplicar")) || 0;
        const r = await api_requisicao("POST", "/cenario/", { ...d, ...(duplicar ? { duplicar_de: duplicar } : {}) });
        terminar();
        if (!r.ok) { avisarRecusa(r, "Não foi possível gravar o cenário"); return; }
        alterado = false;
        toastr["success"](r.dados.message, "Sucesso");
        // Em seguida, lançar a previsão
        setTimeout(() => (location.href = `${base()}/financial/scenarios/edit/${r.dados.codigo}`), 600);
        return;
    }

    const id = tela().data("id");
    const mensagens = [];
    if (mudouDados(d)) {
        const r = await api_requisicao("PUT", `/cenario/${id}`, d);
        if (!r.ok) { terminar(); avisarRecusa(r, "Não foi possível alterar o cenário"); return; }
        registro = { ...registro, ...d };
        mensagens.push(r.dados.message);
    }
    const valores = contasAlteradas();
    if (valores.length) {
        const r = await api_requisicao("PUT", `/cenario/${id}/previsao`, { valores });
        if (!r.ok) { terminar(); avisarRecusa(r, mensagens.length ? "Os dados foram alterados, mas a previsão não foi gravada" : "Não foi possível gravar a previsão"); return; }
        valores.forEach((v) => originais.set(v.conta, [...v.meses]));
        mensagens.push(r.dados.message);
    }
    terminar();
    alterado = false;
    toastr["success"](mensagens.join(" ") || "Nada mudou.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/scenarios/view/${id}`), 600);
}

function ligarBuscas() {
    const campo = (nome, chave, texto, depois = () => {}) => ({
        aoSelecionar: (r) => { $(`#${nome}`).val(r[chave]); $(`#${nome}_texto`).val(texto(r)).removeClass("is-invalid"); alterado = true; depois(); },
        aoLimpar: () => { $(`#${nome}`).val(""); $(`#${nome}_texto`).val(""); alterado = true; depois(); },
        temValor: () => !!$(`#${nome}`).val(),
    });
    const limparAtividade = () => { $("#atividade").val(""); $("#atividade_texto").val(""); };
    $("#form-cadastro").on("click", "[data-busca]", function () {
        if ($(this).prop("disabled")) return;
        switch ($(this).data("busca")) {
            case "centro": return abrirBusca({ ...configBuscaCentroCusto(), ...campo("centro", "codigo", textoCentroCusto) });
            case "projeto": return abrirBusca({ ...configBuscaProjeto(), ...campo("projeto", "id_projeto", textoProjeto, limparAtividade) });
            case "atividade": {
                const projeto = $("#projeto").val();
                if (!projeto) { toastr["info"]("Escolha o projeto antes da atividade."); return; }
                return abrirBusca({ ...configBuscaAtividade(projeto), ...campo("atividade", "id_atividade", textoAtividade) });
            }
            default:
        }
    });
}

/* ------------------------------------------------------------------ início */

async function carregar(modo) {
    const r = await api_requisicao("GET", `/cenario/${tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Cenário não encontrado." }, "Cenário não disponível");
        location.href = `${base()}/financial/scenarios`;
        return false;
    }
    const c = registro = r.dados;
    $("#titulo_codigo").text(`nº ${c.codigo}`);
    $("#selos_cenario").html(selosCenario(c));
    preencher(c);
    contas = (c.contas || []).map((x) => ({ ...x, meses: x.meses.map((v) => arred(v)) }));
    contas.forEach((x) => originais.set(x.conta, [...x.meses]));
    if (c.orfas) $("#aviso_orfas").removeClass("d-none").text(`${c.orfas} conta(s) da previsão não existem mais no plano financeiro e não aparecem aqui.`);
    desenharPrevisao();
    if (modo === "view") {
        $("#form-cadastro .card").first().find("input, select, button").prop("disabled", true);
        $("#form-cadastro .card").first().find(".ajuda").addClass("d-none");
        $("#menu_cenario").html(menuAcoes(c));
        $("#btn_editar").attr("href", null).replaceWith(`<a ${linkPermitido(`${base()}/financial/scenarios/edit/${c.codigo}`, "alterar")} class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>`);
    }
    return true;
}

async function prepararDuplicacao(origem) {
    const r = await api_requisicao("GET", `/cenario/${origem}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível ler o cenário a duplicar"); return; }
    const c = r.dados;
    preencher({ ...c, nome: `${c.nome} (cópia)`.slice(0, 100), ano: Number(c.ano) + 1 });
    $("#aviso_duplicar").removeClass("d-none")
        .html(`Os valores da previsão do cenário <b>${escapar(`${c.codigo} - ${c.nome}`)}</b> (${escapar(c.ano)}) são copiados para o novo cenário. Ajuste a descrição, o ano e o que mudar.`);
    $("#ajuda_novo").addClass("d-none");
}

export function iniciarFormulario(modo) {
    $(async function () {
        const p = await api_requisicao("GET", "/cenario/novo");
        preparo = p.ok ? p.dados : {};
        prepararCampos(preparo);
        if (modo !== "create") {
            if (!(await carregar(modo))) return;
            ligarPrevisao();
            iniciarHistorico({ tabela: "cenarios", registroId: registro.codigo });
        }
        if (modo === "view") {
            ligarAcoes({ aoConcluir: (r) => {
                if (r && r.excluido) location.href = `${base()}/financial/scenarios`;
                else location.reload();
            } });
            return;
        }

        if (modo === "create") {
            $("#ano").val(preparo.ano || new Date().getFullYear());
            const empresas = preparo.empresas || [];
            const padrao = preparo.filial_login || (empresas.length === 1 ? empresas[0].filial : "");
            $("#filial").val(String(padrao || (empresas[0] ? empresas[0].filial : 0)));
            if (preparo.exigir_empresa) $("#rotulo_filial").addClass("obrigatorio");
            const duplicar = Number(tela().data("duplicar")) || 0;
            if (duplicar) await prepararDuplicacao(duplicar);
        }

        ligarBuscas();
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", ".is-invalid:not(.valor-mes)", function () { if (String($(this).val() || "").trim()) $(this).removeClass("is-invalid"); });
        $("#nome, #ano, #filial, #teto_gastos").on("input change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        alterado = false;
        $("#nome").trigger("focus");
    });
}
