import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { ligarBuscas } from "../utils/buscas.js";
import { menuAcoes, ligarAcoes, avisarRecusa } from "../utils/acoes.js";
import { blocosDeposito, linkCheque } from "../utils/detalhe.js";
import { seloSituacao } from "../utils/listagem.js";

/*
 * Depósito de cheques (Novo, Alterar e Ver), como o TCad_DepositoCheques do desktop: data, empresa, conta (sem caixa),
 * plano financeiro, centro de custo, histórico e os cheques em carteira marcados. "Salvar" deixa o depósito a efetuar
 * (os cheques já saem da carteira); "Salvar e efetuar" também lança os créditos na conta. Ver: dados, cheques com o
 * lançamento de cada um, histórico de alterações e as ações (efetuar, estornar, excluir).
 */

let alterado = false;
let registro = null;
let disponiveis = [];
const marcados = new Map(); // código -> cheque
const tela = () => $(".tela").first();
const hoje = () => new Date().toLocaleDateString("sv-SE");

/** Total dos cheques marcados no cabeçalho do card. */
function mostrarTotal() {
    const lista = [...marcados.values()];
    const total = lista.reduce((s, c) => s + (Number(c.valor) || 0), 0);
    $("#total_cheques").text(lista.length ? `${lista.length} cheque(s) marcado(s) · ${moeda(total)}` : "Nenhum cheque marcado");
}

/** Linhas da tabela de cheques para escolher (Novo/Alterar): os marcados primeiro, depois os da busca. */
function desenharDisponiveis() {
    const vistos = new Set();
    const linhas = [];
    [...marcados.values(), ...disponiveis].forEach((c) => {
        if (vistos.has(c.codigo)) return;
        vistos.add(c.codigo);
        const marcado = marcados.has(c.codigo);
        linhas.push(`
            <tr data-cheque="${c.codigo}" class="${marcado ? "selected" : ""}" style="cursor:pointer">
                <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marcar-cheque" id="ch_${c.codigo}" ${marcado ? "checked" : ""}>
                    <label class="custom-control-label" for="ch_${c.codigo}"><span class="sr-only">Marcar o cheque nº ${escapar(c.numero)}</span></label></div></td>
                <td class="grid-numero font-weight-bold">${escapar(c.numero)}</td>
                <td><div class="grid-titulo">${escapar(c.cliente_nome || "—")}</div>${c.emitente && c.emitente !== c.cliente_nome ? `<div class="grid-subtitulo">Emitente: ${escapar(c.emitente)}</div>` : ""}${c.alinea ? '<span class="badge badge-danger">Devolvido</span>' : ""}<div class="grid-subtitulo d-sm-none">Vencimento ${dataBr(c.vencimento) || "—"}</div></td>
                <td class="d-none d-md-table-cell">${escapar([c.banco, c.agencia, c.conta].filter(Boolean).join(" / "))}</td>
                <td class="text-nowrap d-none d-sm-table-cell">${dataBr(c.vencimento) || "—"}</td>
                <td class="text-right grid-numero text-nowrap">${moeda(c.valor)}</td>
            </tr>`);
    });
    $("#tabela_cheques tbody").html(linhas.join("") || '<tr><td colspan="6" class="text-center text-muted py-3">Nenhum cheque em carteira com esses filtros.</td></tr>');
    mostrarTotal();
}

/** Cheques do depósito (Ver), com o lançamento de cada um. */
function desenharCheques(d) {
    $("#tabela_cheques tbody").html(d.cheques_lista.map((c) => `
        <tr>
            <td class="grid-numero font-weight-bold">${linkCheque(c)}</td>
            <td><div class="grid-titulo">${escapar(c.cliente_nome || "—")}</div>${c.emitente && c.emitente !== c.cliente_nome ? `<div class="grid-subtitulo">Emitente: ${escapar(c.emitente)}</div>` : ""}
                ${c.situacao !== "D" ? `<span class="badge badge-light border">${escapar(c.situacao_texto)}</span>` : ""}
                <div class="grid-subtitulo d-sm-none">Vencimento ${dataBr(c.vencimento) || "—"}</div>
                ${c.lancamento ? `<div class="grid-subtitulo d-lg-none">Lançamento nº ${escapar(c.lancamento.id)} em ${dataBr(c.lancamento.data)}${c.lancamento.conciliado ? " (conciliado)" : ""}</div>` : ""}</td>
            <td class="d-none d-md-table-cell">${escapar([c.banco, c.agencia, c.conta].filter(Boolean).join(" / "))}</td>
            <td class="text-nowrap d-none d-sm-table-cell">${dataBr(c.vencimento) || "—"}</td>
            <td class="d-none d-lg-table-cell">${c.lancamento ? `nº ${escapar(c.lancamento.id)} em ${dataBr(c.lancamento.data)}${c.lancamento.conciliado ? ' <span class="badge badge-success">conciliado</span>' : ""}` : '<span class="grid-subtitulo">—</span>'}</td>
            <td class="text-right grid-numero text-nowrap">${moeda(c.valor)}</td>
        </tr>`).join("") || '<tr><td colspan="6" class="text-center text-muted py-3">O depósito não tem cheques.</td></tr>');
    $("#total_cheques").text(`${d.cheques_lista.length} cheque(s) · ${moeda(d.valor_total)}`);
}

let pedido = 0;
async function carregarDisponiveis() {
    const meu = ++pedido;
    const params = new URLSearchParams(Object.fromEntries(Object.entries({
        deposito: tela().data("id") || "",
        texto: $("#cheques_texto").val().trim(),
        vencimento_inicial: $("#cheques_vencimento_inicial").val(),
        vencimento_final: $("#cheques_vencimento_final").val(),
        filial: $("#cheques_filial").val() || "",
    }).filter(([, v]) => v !== "")));
    const r = await api_requisicao("GET", `/deposito_cheque/cheques?${params}`);
    if (meu !== pedido) return;
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os cheques em carteira"); return; }
    disponiveis = r.dados.data || [];
    $("#aviso_mais_cheques").toggleClass("d-none", !r.dados.mais);
    desenharDisponiveis();
}

function marcar(codigo, sim) {
    const c = disponiveis.find((x) => x.codigo === codigo) || marcados.get(codigo);
    if (!c) return;
    if (sim) marcados.set(codigo, c); else marcados.delete(codigo);
    $(`#tabela_cheques tr[data-cheque="${codigo}"]`).toggleClass("selected", sim).find(".marcar-cheque").prop("checked", sim);
    alterado = true;
    if (marcados.size) $("#cheques_texto").removeClass("is-invalid");
    mostrarTotal();
}

function coletar() {
    return {
        data_deposito: $("#data_deposito").val(),
        filial: Number($("#filial").val()) || 0,
        conta: Number($("#conta").val()) || 0,
        plano: Number($("#plano").val()) || 0,
        centro: Number($("#centro").val()) || 0,
        historico: String($("#historico").val() || "").trim(),
        cheques: [...marcados.keys()],
    };
}

function validar(d, efetuar) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.data_deposito) p.push(["#data_deposito", "Data do depósito"]);
    else if (efetuar && d.data_deposito > hoje()) p.push(["#data_deposito", "Data do depósito (para efetuar, não pode ser futura)"]);
    if (!d.filial) p.push(["#filial", "Empresa"]);
    if (!d.conta) p.push(["#conta_texto", "Conta do depósito"]);
    if (!d.plano) p.push(["#plano_texto", "Plano financeiro"]);
    if (!d.historico) p.push(["#historico", "Histórico"]);
    if (!d.cheques.length) p.push(["#cheques_texto", "Ao menos um cheque marcado"]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo, efetuar) {
    const d = coletar();
    if (!validar(d, efetuar)) return;
    const total = [...marcados.values()].reduce((s, c) => s + (Number(c.valor) || 0), 0);
    if (efetuar) {
        const ok = await Swal.fire({
            icon: "question", title: "Salvar e efetuar o depósito?",
            html: `Grava o depósito de <b>${moeda(total)}</b> (${d.cheques.length} cheque(s)) e lança um crédito por cheque na conta <b>${escapar($("#conta_texto").val())}</b>, em <b>${dataBr(d.data_deposito)}</b>.`,
            showCancelButton: true, confirmButtonText: "Salvar e efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
    }
    const $botoes = $("#btn_salvar, #btn_salvar_efetuar").prop("disabled", true);
    const $b = $(efetuar ? "#btn_salvar_efetuar" : "#btn_salvar");
    const original = $b.html();
    $b.html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const corpo = { ...d, efetuar: !!efetuar };
    const r = modo === "edit" ? await api_requisicao("PUT", `/deposito_cheque/${tela().data("id")}`, corpo) : await api_requisicao("POST", "/deposito_cheque/", corpo);
    $botoes.prop("disabled", false);
    $b.html(original);
    if (!r.ok) {
        avisarRecusa(r, "Não foi possível gravar o depósito");
        if (r.status === 422) carregarDisponiveis();
        return;
    }
    alterado = false;
    toastr["success"](r.dados.message || "Depósito gravado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/check_deposits/view/${r.dados.codigo}`), 700);
}

function prepararEmpresas(p) {
    (p.empresas || []).forEach((e) => $("#filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
    // Com o parâmetro "Empresa no cheque descontado", os cheques podem ser filtrados pela empresa
    if (p.empresa_no_cheque) {
        (p.empresas || []).forEach((e) => $("#cheques_filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
        $("#grupo_cheques_filial").removeClass("d-none");
    }
}

/** Preenche a tela com o depósito. */
async function carregar(modo) {
    const r = await api_requisicao("GET", `/deposito_cheque/${tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Depósito não encontrado." }, "Depósito não disponível");
        location.href = `${base()}/financial/check_deposits`;
        return false;
    }
    const d = registro = r.dados;
    if (modo === "edit" && !d.acoes.alterar.pode) {
        await Swal.fire({ icon: "info", title: "Não é possível alterar", text: d.acoes.alterar.motivo, confirmButtonColor: "#3d5170" });
        location.href = `${base()}/financial/check_deposits/view/${d.codigo}`;
        return false;
    }
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_deposito").html(seloSituacao(d));
    $("#data_deposito").val(d.data_deposito || "");
    if (d.filial && !$(`#filial option[value="${d.filial}"]`).length) $("#filial").append(`<option value="${d.filial}">${escapar(d.empresa || d.filial)}</option>`);
    $("#filial").val(String(d.filial || ""));
    $("#conta").val(d.conta || "");
    $("#conta_texto").val(d.conta ? `${d.conta} - ${d.conta_nome}` : "");
    $("#plano").val(d.plano || "");
    $("#plano_texto").val(d.plano_texto || "");
    $("#centro").val(d.centro || "");
    $("#centro_texto").val(d.centro_texto || "");
    $("#historico").val(d.historico || "");
    d.cheques_lista.forEach((c) => marcados.set(c.codigo, c));
    if (modo === "view") {
        $("#form-cadastro").find("input, select, textarea").prop("disabled", true);
        $("#form-cadastro [data-busca]").prop("disabled", true);
        $("#form-cadastro .card").first().find(".ajuda").addClass("d-none");
        desenharCheques(d);
        $("#card_resumo").removeClass("d-none");
        $("#resumo_deposito").html(blocosDeposito(d, { resumido: true }));
        $("#menu_deposito").html(menuAcoes(d));
        if (d.acoes.alterar.pode) {
            const aviso = tela().attr("data-aviso-alterar");
            $("#btn_editar").removeClass("d-none").attr(aviso ? { href: "#", "data-sem-permissao": aviso } : { href: `${base()}/financial/check_deposits/edit/${d.codigo}` });
        }
    }
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const p = await api_requisicao("GET", "/deposito_cheque/novo");
        const preparo = p.ok ? p.dados : {};
        prepararEmpresas(preparo);
        if (modo !== "create") {
            if (!(await carregar(modo))) return;
            iniciarHistorico({ tabela: "depositos", registroId: registro.historico_id });
        }
        if (modo === "view") {
            ligarAcoes({ aoConcluir: (r) => {
                if (r && r.excluido) location.href = `${base()}/financial/check_deposits`;
                else location.reload();
            } });
            return;
        }

        if (modo === "create") {
            $("#data_deposito").val(preparo.hoje || hoje());
            if (preparo.filial_login) $("#filial").val(String(preparo.filial_login));
        }
        // Uma empresa só: não precisa escolher; nenhuma: avisa (o campo continua visível para a validação)
        const empresas = $("#filial option").length;
        if (empresas === 1) $("#grupo_empresa").addClass("d-none");
        else if (!empresas) Swal.fire("Sem empresa liberada", "Você não tem nenhuma empresa liberada para lançar depósitos. Peça a liberação em Colaboradores > Liberação de filial.", "warning");

        ligarBuscas($("#form-cadastro"), () => { alterado = true; });
        await carregarDisponiveis();

        $("#tabela_cheques").on("change", ".marcar-cheque", function () {
            marcar(Number($(this).closest("tr").data("cheque")), $(this).is(":checked"));
        }).on("click", "tbody tr[data-cheque] td", function (e) {
            if ($(e.target).closest(".custom-control").length) return;
            const codigo = Number($(this).closest("tr").data("cheque"));
            marcar(codigo, !marcados.has(codigo));
        });
        $("#btnMarcarTodos").on("click", () => disponiveis.forEach((c) => marcar(c.codigo, true)));
        $("#btnDesmarcarTodos").on("click", () => { [...marcados.keys()].forEach((c) => marcar(c, false)); desenharDisponiveis(); });
        let temporizador = null;
        $("#cheques_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(carregarDisponiveis, 350); })
            .on("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
        $("#cheques_vencimento_inicial, #cheques_vencimento_final, #cheques_filial").on("change", carregarDisponiveis);

        $("#btn_salvar").on("click", () => salvar(modo, false));
        $("#btn_salvar_efetuar").on("click", (e) => {
            if ($(e.currentTarget).is("[data-sem-permissao]")) return;
            salvar(modo, true);
        });
        // Campo corrigido deixa de ficar marcado como pendente
        $("#form-cadastro").on("input change", ".is-invalid", function () { if (String($(this).val() || "").trim()) $(this).removeClass("is-invalid"); });
        $("#form-cadastro").on("input change", "input:not(#cheques_texto, #cheques_vencimento_inicial, #cheques_vencimento_final), select:not(#cheques_filial), textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        alterado = false;
        $(modo === "create" ? "#conta_texto" : "#historico").trigger("focus");
    });
}
