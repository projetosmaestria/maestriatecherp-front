import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr, moeda, janela, tabela, botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { carregarResumo, blocoPar, blocoTotais, selos, mesCurto } from "./utils/detalhe.js";
import { itensMenu, ligarAcoes, urlInforme } from "./utils/acoes.js";

/*
 * Visualização da Consulta Dimob (desktop: u_consultaDimob.pas): o par proprietário × locatário com os totais do ano, os
 * meses do movimento e, no mês escolhido, os recebimentos, a taxa de administração e o imposto (sqlAluguelDimob,
 * sqlTaxaDimob, sqlImpostoDimob); as notas fiscais do proprietário no ano com as notas de cada mês; a alteração dos 6
 * valores do mês (u_alteracaoMvtoIrpf, 462.02) e o histórico de alterações.
 */

const id = $("#id").val();
const url = (sufixo = "") => `/dimob/${encodeURIComponent(id)}${sufixo}`;
let registro = null;
let meses = [];
let mesAtual = null;
let detalheAtual = "recebimentos";

const valor = (v) => `<td class="text-right text-nowrap grid-numero">${Number(v) ? moeda(v) : "—"}</td>`;
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mesAno = (m) => `${String(m.competencia).padStart(2, "0")}/${registro.ano}`;

function aviso(texto, tipo = "warning") {
    return `<div class="alert alert-${tipo} mb-0">${texto}</div>`;
}

/** Par e totais (e o menu Mais ações do par). */
function desenharPar() {
    $("#dimob_ano").text(registro.ano);
    $("#dimob_subtitulo").text(`${registro.proprietario_nome} × ${registro.locatario_nome} · ${registro.imovel_nome || `locação ${registro.locacao}`}`);
    $("#resultado_par").html(`${blocoPar(registro)}${selos(registro) ? `<div class="mt-2">${selos(registro)}</div>` : ""}`);
    $("#resultado_totais").html(blocoTotais(registro));
    $("#menu_par").html(botaoMaisAcoes(itensMenu(registro)));
}

/** Grid dos meses do movimento. */
function desenharMeses() {
    $("#meses_qtd").text(`(${meses.length})`);
    const linhas = meses.map((m) => `<tr class="linha-mes${mesAtual && mesAtual.id === m.id ? " table-active" : ""}" data-mes-id="${escapar(m.id)}" style="cursor:pointer" tabindex="0">
        <td class="text-nowrap"><b>${escapar(m.mes || mesCurto(m.competencia))}</b>${m.mes_informe ? ' <span class="badge badge-light border" title="Mês com I.R. no informe">IR</span>' : ""}</td>
        <td>${escapar(m.locatario)} - ${escapar(m.locatario_nome)}
            ${m.empresa_assume === "S" ? '<span class="badge badge-warning">Empresa assume</span>' : ""}${m.outro_locatario ? ' <span class="badge badge-info">Outro locatário</span>' : ""}</td>
        ${valor(m.aluguel_dimob)}${valor(m.taxa_dimob)}${valor(m.ir_dimob)}${valor(m.base_informe)}${valor(m.taxa_informe)}${valor(m.ir_informe)}
    </tr>`);
    const tot = (c) => meses.reduce((s, m) => s + (Number(m[c]) || 0), 0);
    if (linhas.length) {
        linhas.push(`<tr class="font-weight-bold"><td colspan="2">Total do ano</td>${["aluguel_dimob", "taxa_dimob", "ir_dimob", "base_informe", "taxa_informe", "ir_informe"].map((c) => valor(tot(c))).join("")}</tr>`);
    }
    $("#meses_lista").html(tabela([
        ["Mês"], ["Locatário"], ["Aluguel (Dimob)", true], ["Taxa (Dimob)", true], ["I.R. (Dimob)", true], ["Rendimento (informe)", true], ["Taxa (informe)", true],
        ["I.R. retido (informe)", true],
    ], linhas, "Nenhum mês no movimento deste par. Gere o movimento do ano na Consulta imposto de renda."));
}

/** Detalhe do mês escolhido (recebimentos, taxa ou imposto). */
async function carregarDetalhe() {
    if (!mesAtual) return;
    $("#abas_mes .nav-link").removeClass("active").filter(`[data-detalhe="${detalheAtual}"]`).addClass("active");
    $("#detalhe_mes").html('<p class="text-muted mb-0">Carregando...</p>');
    const r = await api_requisicao("GET", url(`/meses/${encodeURIComponent(mesAtual.id)}/${detalheAtual}`));
    if (!r.ok) {
        $("#detalhe_mes").html(aviso(r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar agora.")));
        return;
    }
    const d = r.dados.data || [];
    const titulo = (x) => `${escapar(x.titulo || "")}${x.documento ? `<div class="grid-subtitulo">${escapar(x.documento)}</div>` : ""}`;
    if (detalheAtual === "recebimentos") {
        $("#detalhe_mes").html(tabela([["Título"], ["Pagamento"], ["Ordem de aluguel"], ["Tipo"], ["Aluguel", true], ["Desconto", true], ["Utilizado", true], ["Valor", true], ["Observação"]],
            d.map((x) => `<tr><td>${titulo(x)}</td><td class="text-nowrap">${dataBr(x.data_pgto)}${x.parcial === "S" ? ' <span class="badge badge-light border">Parcial</span>' : ""}</td>
                <td class="grid-numero">${escapar(x.ordem_locacao)}${x.decimo === "S" ? ' <span class="badge badge-light border">13º</span>' : ""}</td><td>${escapar(x.tipo)}</td>
                ${valor(x.valor_aluguel)}${valor(x.valor_desconto)}${valor(x.valor_utilizado)}${valor(x.valor)}<td class="small">${escapar(x.observacao)}</td></tr>`),
            "Nenhum recebimento ligado a este mês (meses só com pagamento ao proprietário, ou recebimento já declarado em outro ano)."));
    } else if (detalheAtual === "taxa") {
        $("#detalhe_mes").html(tabela([["Título a pagar"], ["Pagamento"], ["Ordem de repasse"], ["Valor", true], ["Observação"]],
            d.map((x) => `<tr><td>${titulo(x)}</td><td class="text-nowrap">${dataBr(x.data_pgto)}</td><td class="grid-numero">${escapar(x.ordem_repasse)}</td>
                ${valor(x.valor)}<td class="small">${escapar(x.observacao)}</td></tr>`),
            "Nenhuma taxa de administração ligada a este mês."));
    } else {
        $("#detalhe_mes").html(tabela([["Título"], ["Pagamento"], ["Valor do I.R.", true], ["Valor original", true], ["Base de cálculo", true], ["Observação"]],
            d.map((x) => `<tr><td>${titulo(x)}</td><td class="text-nowrap">${dataBr(x.data_pgto)}</td>${valor(x.valor)}${valor(x.valor_original)}${valor(x.base_calculo)}
                <td class="small">${escapar(x.observacao)}${Number(x.valor) === 0 && Number(x.valor_original) ? ' <span class="badge badge-warning">Empresa assume</span>' : ""}</td></tr>`),
            "Nenhum lançamento de I.R. ligado a este mês."));
    }
}

function escolherMes(idMes) {
    mesAtual = meses.find((m) => String(m.id) === String(idMes)) || null;
    desenharMeses();
    if (!mesAtual) { $("#card_mes").addClass("d-none"); return; }
    $("#card_mes").removeClass("d-none");
    $("#mes_titulo").html(`${escapar(mesAtual.mes)} de ${escapar(registro.ano)} <small class="text-muted">${escapar(mesAtual.locatario_nome)}</small>`);
    carregarDetalhe();
}

/** Carrega o par e os meses (de novo depois de alterar valores). */
async function carregar() {
    try {
        const r = await carregarResumo(id);
        registro = r;
        meses = r.meses_lista || [];
    } catch (erro) {
        await Swal.fire({ icon: "warning", title: "Consulta Dimob", html: erro.status === 403 ? erro.mensagem : escapar(erro.mensagem) });
        location.href = `${window.base_url || ""}/realty/dimob`;
        return false;
    }
    desenharPar();
    if (mesAtual) mesAtual = meses.find((m) => m.id === mesAtual.id) || null;
    desenharMeses();
    if (mesAtual) escolherMes(mesAtual.id); else $("#card_mes").addClass("d-none");
    return true;
}

/** Notas fiscais do proprietário no ano e as notas de um mês. */
async function carregarNotas() {
    const r = await api_requisicao("GET", url("/notas"));
    if (!r.ok) { $("#notas_lista").html(aviso(escapar(r.mensagem || "Não foi possível carregar as notas agora."))); return; }
    const d = r.dados.data || [];
    $("#notas_lista").html(tabela([["Mês"], ["Cliente"], ["Notas", true], ["Serviços", true], ["Repasse", true], ["Aluguel", true], ["IRRF", true], ["PIS", true], ["COFINS", true], ["CSLL", true]],
        d.map((x) => `<tr class="linha-nota" data-cliente="${escapar(x.cliente)}" data-mes="${escapar(x.mes_ano)}" style="cursor:pointer" tabindex="0">
            <td class="text-nowrap"><b>${escapar(x.mes_ano)}</b></td><td class="grid-numero">${escapar(x.cliente)}</td><td class="text-right">${escapar(x.notas)}</td>
            ${valor(x.servicos)}${valor(x.repasse)}${valor(x.aluguel)}${valor(x.irrf)}${valor(x.pis)}${valor(x.cofins)}${valor(x.csll)}</tr>`),
        "Nenhuma nota fiscal de serviço do proprietário neste ano."));
}

async function carregarNotasDoMes($linha) {
    $("#notas_lista .linha-nota").removeClass("table-active");
    $linha.addClass("table-active");
    const [mm, aaaa] = String($linha.data("mes")).split("/");
    $("#notas_mes").html('<p class="text-muted mb-0">Carregando...</p>');
    const r = await api_requisicao("GET", url(`/notas/mes?${new URLSearchParams({ cliente: $linha.data("cliente"), mes: `${aaaa}-${mm}` })}`));
    if (!r.ok) { $("#notas_mes").html(aviso(escapar(r.mensagem || "Não foi possível carregar as notas do mês."))); return; }
    const d = r.dados.data || [];
    $("#notas_mes").html(`<h3 class="h6">Notas de ${escapar($linha.data("mes"))}</h3>${tabela([["Nota"], ["Data"], ["Empresa"], ["Total da nota", true], ["Serviços", true], ["IRRF", true], ["PIS", true], ["COFINS", true], ["CSLL", true]],
        d.map((x) => `<tr><td class="grid-numero">${escapar(x.documento)}</td><td class="text-nowrap">${dataBr(x.data)}</td><td>${escapar(x.filial)}</td>
            ${valor(x.total_nf)}${valor(x.servicos)}${valor(x.irrf)}${valor(x.pis)}${valor(x.cofins)}${valor(x.csll)}</tr>`),
        "Nenhuma nota no mês.")}`);
}

/* ---------------------------------------------------------------------------------------------------------------
 * Alterar valores do mês (462.02)
 * ------------------------------------------------------------------------------------------------------------- */

const CAMPOS = [
    ["valor_aluguel_dimob", "aluguel_dimob", "Aluguel", "Dimob"],
    ["valor_taxa_dimob", "taxa_dimob", "Taxa de administração", "Dimob"],
    ["valor_ir_dimob", "ir_dimob", "I.R.", "Dimob"],
    ["base_calculo", "base_informe", "Rendimento bruto", "Informe de rendimentos"],
    ["valor_taxa", "taxa_informe", "Taxa de administração", "Informe de rendimentos"],
    ["valor_ir", "ir_informe", "I.R. retido", "Informe de rendimentos"],
];

/** "1.234,56" / "1234.56" → número; null se inválido. */
function lerValor(texto) {
    const s = String(texto || "").trim();
    if (!s) return null;
    const x = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(x) ? x : null;
}

function abrirAlteracao(m) {
    const permissao = avisoPermissao("alterar");
    if (permissao) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: permissao });
    if (!m) {
        return Swal.fire({ icon: "info", title: "Alterar valores", text: "Clique num mês do movimento e use \"Alterar valores do mês\"." });
    }
    const $m = janela("Alterar valores do mês", `${escapar(mesAno(m))} · ${escapar(registro.proprietario_nome)} × ${escapar(m.locatario_nome)}`, "modal-md");
    const grupo = (titulo) => `<h3 class="h6 mt-2">${titulo}</h3><div class="row">${CAMPOS.filter((c) => c[3] === titulo).map(([campo, dado, rotulo]) => `
        <div class="col-12 col-sm-4"><div class="form-group">
            <label for="alt_${campo}">${rotulo}</label>
            <input type="text" inputmode="decimal" class="form-control text-right" id="alt_${campo}" value="${escapar(numeroBr(m[dado]))}" autocomplete="off">
        </div></div>`).join("")}</div>`;
    $m.find(".modal-body").html(`
        <p class="small text-muted">Os valores do mês valem para a Dimob e para o informe de rendimentos do proprietário. Se o movimento do ano for gerado de novo, os valores calculados voltam.</p>
        ${grupo("Dimob")}${grupo("Informe de rendimentos")}`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="alt_gravar"><i class="fas fa-save mr-1"></i>Gravar</button>');
    $m.on("shown.bs.modal", () => $m.find("#alt_valor_aluguel_dimob").trigger("focus").trigger("select"));
    $m.on("click", "#alt_gravar", async () => {
        const pendentes = [];
        const corpo = {};
        CAMPOS.forEach(([campo, , rotulo, grupoNome]) => {
            const v = lerValor($m.find(`#alt_${campo}`).val());
            if (v === null) pendentes.push([`#alt_${campo}`, `${rotulo} (${grupoNome}): informe um número`]);
            else if (v < 0) pendentes.push([`#alt_${campo}`, `${rotulo} (${grupoNome}): não pode ser negativo`]);
            else corpo[campo] = Math.round(v * 100) / 100;
        });
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Confira os valores", html: pendentes.map((p) => escapar(p[1])).join("<br>") });
            $m.find(pendentes[0][0]).trigger("focus");
            return;
        }
        const confirmar = await Swal.fire({
            icon: "question", title: `Confirma gravar as alterações de valores do mês/ano ${mesAno(m)}?`,
            html: `Proprietário: <b>${escapar(registro.proprietario_nome)}</b><br>Locatário: <b>${escapar(m.locatario_nome)}</b>`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar",
        });
        if (!confirmar.isConfirmed) return;
        const $botao = $m.find("#alt_gravar").prop("disabled", true);
        const resultado = await api_requisicao("PUT", url(`/meses/${encodeURIComponent(m.id)}`), corpo);
        $botao.prop("disabled", false);
        if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível alterar os valores"); return; }
        $m.modal("hide");
        toastr["success"](resultado.dados.message || "Valores alterados.", "Sucesso");
        await carregar();
        recarregarHistorico();
    });
    return $m;
}

/** Recomeça o histórico (depois de alterar os valores): sem os eventos antigos, para não listar tudo em dobro. */
function recarregarHistorico() {
    const $secao = $("#secao_historico");
    $secao.off("show.bs.collapse");
    $secao.find(".historico-mais").off("click");
    $secao.find(".historico-lista").empty();
    iniciarHistorico({ tabela: "mvto_irpf_cnpj", registroId: id });
    if ($secao.hasClass("show")) $secao.trigger("show.bs.collapse");
}

$(async function () {
    ligarAcoes({ aoAlterar: () => abrirAlteracao(mesAtual) });
    if (!(await carregar())) return;
    carregarNotas();
    iniciarHistorico({ tabela: "mvto_irpf_cnpj", registroId: id });

    $("#meses_lista").on("click", ".linha-mes", function () { escolherMes($(this).data("mes-id")); });
    $("#meses_lista").on("keydown", ".linha-mes", function (e) { if (e.key === "Enter") escolherMes($(this).data("mes-id")); });
    $("#abas_mes").on("click", ".nav-link", function (e) {
        e.preventDefault();
        detalheAtual = String($(this).data("detalhe"));
        carregarDetalhe();
    });
    $("#btn_alterar_mes").on("click", (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirAlteracao(mesAtual); });
    $("#notas_lista").on("click", ".linha-nota", function () { carregarNotasDoMes($(this)); });
    $("#btn_informe").on("click", (e) => {
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        location.href = urlInforme(registro, { comLocatario: true });
    });

    // Vindo de "Alterar valores do mês" da listagem: pede para escolher o mês
    if (new URLSearchParams(location.search).get("alterar") === "1") {
        history.replaceState(null, "", location.pathname);
        document.getElementById("card_meses").scrollIntoView();
        toastr["info"]("Clique no mês que quer alterar e use \"Alterar valores do mês\".");
    }
});
