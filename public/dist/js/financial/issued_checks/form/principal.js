import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar, moeda, base } from "../../../helpers/acoes_registro.js";
import { BUSCAS, textoConta, ligarBuscas } from "../utils/campos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { blocosCheque } from "../utils/detalhe.js";
import { seloSituacao } from "../utils/listagem.js";

/*
 * Cheque emitido (Novo, Alterar e Ver), como o TCad_ChequesEmitidos do desktop. Novo: escolhe a conta e a folha em
 * branco do talão, o fornecedor, o valor, as datas e o plano do débito. Alterar: o que a situação permite
 * (campos_alteraveis da API) — aberto com valor troca a folha (número/conta), vencimento, plano, centro e histórico;
 * nas outras situações, só o histórico. Ver: dados, lançamento, histórico de alterações e as ocorrências.
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();

function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const valorTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hoje = () => new Date().toLocaleDateString("sv-SE");
const contar = () => $("#historico_qtd").text(String($("#historico").val() || "").length);

/** Folhas em branco da conta no select (mais a folha atual do cheque, na alteração). */
async function carregarFolhas(conta, { atual = null, escolher = "" } = {}) {
    const $s = $("#folha").html('<option value="">Carregando…</option>');
    if (!conta) return $s.html('<option value="">Escolha a conta</option>');
    const r = await api_requisicao("GET", `/cheque_emitido/folhas?conta=${conta}`);
    const folhas = r.ok ? r.dados.data : [];
    const opcoes = [];
    if (atual && String(atual.conta) === String(conta)) opcoes.push(`<option value="${atual.codigo}">${escapar(atual.numero)} (número atual)</option>`);
    folhas.forEach((f) => opcoes.push(`<option value="${f.codigo}">${escapar(f.numero)}</option>`));
    $s.html(opcoes.length ? opcoes.join("") : '<option value="">Nenhuma folha em branco nesta conta</option>');
    $("#ajuda_folha").html(folhas.length
        ? `${folhas.length} folha(s) em branco${folhas.length >= 300 ? " (as primeiras 300)" : ""}.`
        : `Sem folhas em branco: cadastre o talão em <a href="${base()}/financial/check_books">Talões de cheques</a>.`);
    if (escolher && $s.find(`option[value="${escolher}"]`).length) $s.val(String(escolher));
    else if (atual && String(atual.conta) === String(conta)) $s.val(String(atual.codigo));
    return $s;
}

function escolherConta(c, opcoes = {}) {
    $("#conta").val(c ? c.codigo : "");
    $("#conta_texto").val(c ? textoConta(c) : "").removeClass("is-invalid");
    alterado = true;
    return carregarFolhas(c ? c.codigo : "", opcoes);
}

function historicoPadrao() {
    const f = $("#fornecedor_texto").val();
    return f ? `Pagamento do Fornecedor: ${f.replace(" - ", "/")}` : "";
}
function escolherFornecedor(f) {
    const anterior = historicoPadrao();
    $("#fornecedor").val(f ? f.codigo : "");
    $("#fornecedor_texto").val(f ? textoFornecedor(f) : "").removeClass("is-invalid");
    // Como o desktop: o histórico vazio (ou o padrão) acompanha o fornecedor
    const h = $("#historico").val().trim();
    if (!h || h === anterior) { $("#historico").val(historicoPadrao()); contar(); }
    alterado = true;
}

function coletar(modo) {
    const d = { historico: String($("#historico").val() || "").trim() };
    const pode = (c) => modo === "create" || (registro && registro.campos_alteraveis.includes(c));
    if (pode("folha")) d.folha = Number($("#folha").val()) || 0;
    if (pode("vencimento")) d.vencimento = $("#vencimento").val();
    if (pode("plano")) { d.plano = Number($("#plano").val()) || 0; d.centro = Number($("#centro").val()) || 0; }
    if (modo === "create") {
        d.fornecedor = Number($("#fornecedor").val()) || 0;
        d.valor = numeroDigitado($("#valor").val());
        d.emissao = $("#emissao").val();
    }
    return d;
}

function validar(modo, d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (d.folha !== undefined && !d.folha) p.push(["#folha", "Número do cheque (folha do talão)"]);
    if (modo === "create") {
        if (!$("#conta").val()) p.push(["#conta_texto", "Conta"]);
        if (!d.fornecedor) p.push(["#fornecedor_texto", "Fornecedor"]);
        if (!(d.valor > 0)) p.push(["#valor", "Valor (maior que zero)"]);
    }
    if (d.vencimento !== undefined && !d.vencimento) p.push(["#vencimento", "Vencimento"]);
    if (d.plano !== undefined && !d.plano) p.push(["#plano_texto", "Plano financeiro"]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar(modo);
    if (!validar(modo, d)) return;
    if (modo === "create") {
        const ok = await Swal.fire({
            icon: "question", title: "Gravar o cheque?",
            html: `Cheque nº <b>${escapar($("#folha option:selected").text())}</b> de <b>${moeda(d.valor)}</b> para ${escapar($("#fornecedor_texto").val())}. O valor é debitado na conta ${escapar($("#conta_texto").val())}.`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/cheque_emitido/${tela().data("id")}`, d) : await api_requisicao("POST", "/cheque_emitido/", d);
    $b.prop("disabled", false).html(`<i class="fas fa-save mr-1"></i> ${modo === "edit" ? "Salvar" : "Gravar cheque"}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar o cheque");
        // Folha usada por outra pessoa enquanto a tela estava aberta: recarrega as folhas
        if (r.status === 409 && modo === "create") carregarFolhas($("#conta").val());
        return;
    }
    alterado = false;
    toastr["success"](r.dados.message || "Cheque gravado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/issued_checks/view/${r.dados.codigo}`), 700);
}

/** Preenche a tela com o cheque e bloqueia o que a situação não deixa mudar. */
async function carregar(modo) {
    const r = await api_requisicao("GET", `/cheque_emitido/${tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Cheque não encontrado." }, "Cheque não disponível");
        location.href = `${base()}/financial/issued_checks`;
        return false;
    }
    const d = registro = r.dados;
    if (modo === "edit" && !d.acoes.alterar.pode) {
        await Swal.fire({ icon: "info", title: "Não é possível alterar", text: d.acoes.alterar.motivo, confirmButtonColor: "#3d5170" });
        location.href = `${base()}/financial/issued_checks/view/${d.codigo}`;
        return false;
    }
    $("#titulo_numero").text(`nº ${d.numero}`);
    $("#selos_cheque").html(seloSituacao(d));
    $("#conta").val(d.conta);
    $("#conta_texto").val(textoConta({ codigo: d.conta, nome: d.conta_nome, banco: d.banco, agencia: d.agencia, conta_corrente: d.conta_corrente }));
    $("#folha").html(`<option value="${d.codigo}">${escapar(d.numero)}</option>`);
    $("#rotulo_favorecido").text(d.tipo_favorecido === "C" ? "Cliente" : "Fornecedor");
    $("#fornecedor").val(d.fornecedor || d.cliente || "");
    $("#fornecedor_texto").val(d.favorecido ? `${d.fornecedor || d.cliente} - ${d.favorecido}` : "");
    $("#valor").val(d.valor ? valorTexto(d.valor) : "");
    $("#emissao").val(d.emissao || "");
    $("#vencimento").val(d.vencimento || "");
    const mv = d.lancamento || {};
    $("#plano").val(mv.plano || ""); $("#plano_texto").val(mv.plano ? `${mv.plano} - ${mv.plano_nome || ""}` : "");
    $("#centro").val(mv.centro || ""); $("#centro_texto").val(mv.centro ? `${mv.centro} - ${mv.centro_nome || ""}` : "");
    $("#historico").val(d.historico || "");
    contar();
    $("#resumo_cheque").html(blocosCheque(d));

    // Campos: no Ver, nada muda; no Alterar, só os que a situação permite
    const pode = new Set(modo === "edit" ? d.campos_alteraveis : []);
    const travar = (seletores, livre) => $(seletores).prop("disabled", !livre);
    travar("#fornecedor_texto, #btnBuscarFornecedor, #valor, #emissao", false);
    travar("#conta_texto, #btnBuscarConta, #folha", pode.has("folha"));
    travar("#vencimento", pode.has("vencimento"));
    travar("#plano_texto, #centro_texto, [data-busca=plano], [data-busca=centro]", pode.has("plano") && !!d.lancamento);
    travar("#historico", modo === "edit");
    if (modo === "edit") {
        if (pode.has("folha")) await carregarFolhas(d.conta, { atual: d });
        const fixos = ["fornecedor e valor", !pode.has("folha") && "número/conta", !pode.has("vencimento") && "vencimento", !(pode.has("plano") && d.lancamento) && "plano e centro de custo"].filter(Boolean);
        $("#aviso_campos").removeClass("d-none").html(`<i class="fas fa-info-circle mr-1"></i>Com a situação <b>${escapar(d.situacao_texto)}</b>, ficam como estão: ${escapar(fixos.join(", "))}.`
            + (pode.has("folha") ? " Trocar o número troca com uma folha em branco: a folha fica com o número antigo, e o lançamento da conta vai junto." : ""));
    }
    if (modo === "view") {
        $("#menu_cheque").html(menuAcoes(d));
        if (d.acoes.alterar.pode) $("#btn_editar").removeClass("d-none").attr("href", `${base()}/financial/issued_checks/edit/${d.codigo}`);
        if (d.em_branco) $("#btn_editar").removeClass("d-none").attr("href", `${base()}/financial/issued_checks/create?folha=${d.codigo}`).html('<i class="fas fa-pen-alt mr-1"></i> Preencher');
    }
    return true;
}

/** Novo a partir de uma folha (menu "Preencher este cheque" da listagem). */
async function folhaInicial(codigo) {
    const r = await api_requisicao("GET", `/cheque_emitido/${codigo}`);
    if (!r.ok || !r.dados.em_branco) return;
    const f = r.dados;
    await escolherConta({ codigo: f.conta, nome: f.conta_nome, banco: f.banco, agencia: f.agencia, conta_corrente: f.conta_corrente }, { escolher: f.codigo });
}

export function iniciarFormulario(modo) {
    $(async function () {
        ligarBuscas($("#form-cadastro"), () => (alterado = true));
        if (modo !== "create") {
            if (!(await carregar(modo))) return;
            iniciarHistorico({ tabela: "che_emit", registroId: registro.historico_id });
        }
        if (modo === "view") {
            ligarAcoes({ registro: () => registro, aoConcluir: (r) => {
                if (r && r.excluido) location.href = `${base()}/financial/issued_checks`;
                else location.reload();
            } });
            return;
        }

        $("#btnBuscarConta, #conta_texto").on("click", function () {
            if ($(this).prop("disabled")) return;
            abrirBusca({ ...BUSCAS.conta, titulo: "Conta do cheque", aoSelecionar: (c) => escolherConta(c, { atual: registro }) });
        });
        $("#folha").on("change", () => (alterado = true));
        if (modo === "create") {
            $("#emissao").val(hoje());
            $("#vencimento").val(hoje());
            $("#btnBuscarFornecedor, #fornecedor_texto").on("click", () => buscarFornecedor({ titulo: "Fornecedor do cheque", aoSelecionar: escolherFornecedor }));
            $("#valor").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
            const folha = Number(tela().data("folha")) || 0;
            if (folha) await folhaInicial(folha);
        }

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#historico").on("input", contar);
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        contar();
        alterado = false;
        $(modo === "create" ? ($("#conta").val() ? "#btnBuscarFornecedor" : "#btnBuscarConta") : "#historico").trigger("focus");
    });
}

