import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaContaMovimento, textoContaMovimento } from "../../helpers/buscas/conta_movimento.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../helpers/buscas/financeiro.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Transferência entre contas ("Efetuar transferência de valores" do desktop, FINANCEIRO/TRANSFERENCIAS.pas).
 * Escolhe as contas (com os saldos e como ficam depois), o valor, a data, o plano financeiro (padrão do parâmetro de
 * transferências), o centro de custo, o histórico e se já entra conciliado. A API confere tudo de novo e grava os dois
 * lançamentos numa transação só (POST /transferencia_contas); o recibo em PDF sai por financial/account_transfers/recibo.
 */

const urlBase = () => window.base_url || "";
const CONTAS = { origem: "Conta de origem", destino: "Conta de destino" };
const estado = { contas: { origem: null, destino: null }, planoPadrao: null, hoje: "", feitas: [], alterado: false };

const lerValor = (v) => {
    const s = String(v ?? "").trim().replace(/^R\$\s*/, "");
    if (!s) return 0;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
const valorBr = (n) => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const outro = (p) => (p === "origem" ? "destino" : "origem");
const urlRecibo = (t) => `${urlBase()}/financial/account_transfers/recibo?debito=${encodeURIComponent(t.debito)}&credito=${encodeURIComponent(t.credito)}`;

// ---------------------------------------------------------------- contas

function mostrarConta(p) {
    const c = estado.contas[p];
    $(`#${p}`).val(c ? c.codigo : "");
    $(`#${p}_texto`).val(c ? textoContaMovimento(c) : "").removeClass("is-invalid");
    $(`#${p}_saldos`).prop("hidden", !c);
    if (c) {
        $(`#${p}_saldo_sistema`).text(moeda(c.saldo_sistema)).toggleClass("negativo", c.saldo_sistema < 0);
        $(`#${p}_saldo_conciliado`).text(moeda(c.saldo_conciliado)).toggleClass("negativo", c.saldo_conciliado < 0);
    }
    atualizarSaldosDepois();
}

/** Saldo do sistema de cada conta depois da transferência, com o valor digitado. */
function atualizarSaldosDepois() {
    const v = lerValor($("#valor").val());
    for (const p of ["origem", "destino"]) {
        const c = estado.contas[p];
        if (!c) continue;
        const depois = Number.isFinite(v) && v > 0 ? c.saldo_sistema + (p === "origem" ? -v : v) : c.saldo_sistema;
        $(`#${p}_saldo_depois`).text(moeda(depois)).toggleClass("negativo", depois < 0);
    }
}

function escolherConta(p) {
    abrirBusca({
        ...configBuscaContaMovimento({ titulo: CONTAS[p], endpoint: "/transferencia_contas/contas", params: {} }),
        aoSelecionar: (r) => {
            const o = estado.contas[outro(p)];
            if (o && Number(o.codigo) === Number(r.codigo)) {
                toastr.warning(`Essa conta já é a ${CONTAS[outro(p)].toLowerCase()}. Escolha outra ou use Inverter.`);
                return;
            }
            estado.contas[p] = r;
            estado.alterado = true;
            mostrarConta(p);
        },
        aoLimpar: () => { estado.contas[p] = null; mostrarConta(p); },
        temValor: () => !!estado.contas[p],
    });
}

function inverter() {
    [estado.contas.origem, estado.contas.destino] = [estado.contas.destino, estado.contas.origem];
    mostrarConta("origem");
    mostrarConta("destino");
}

// ---------------------------------------------------------------- plano, centro e histórico

function definirPlano(p) {
    $("#plano").val(p ? p.codigo : "");
    $("#plano_texto").val(p ? textoPlanoFinanceiro(p) : "").removeClass("is-invalid");
}

function escolherPlano() {
    abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro (operacional)" }),
        params: { ativo: "S", tipo: "O" },
        aoSelecionar: (r) => { definirPlano(r); estado.alterado = true; },
        aoLimpar: () => definirPlano(null),
        temValor: () => !!$("#plano").val(),
    });
}

function escolherCentro() {
    abrirBusca({
        ...configBuscaCentroCusto({ titulo: "Centro de custo" }),
        aoSelecionar: (r) => { $("#centro").val(r.codigo); $("#centro_texto").val(textoCentroCusto(r)); },
        aoLimpar: () => { $("#centro").val(""); $("#centro_texto").val(""); },
        temValor: () => !!$("#centro").val(),
    });
}

function escolherHistorico() {
    abrirBusca({
        titulo: "Históricos padrão",
        endpoint: "/transferencia_contas/historicos",
        placeholder: "Descrição ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao, subtitulo: `Cód. ${r.codigo}` }),
        aoSelecionar: (r) => { $("#historico").val(String(r.descricao || "").slice(0, 250)).trigger("input"); },
    });
}

// ---------------------------------------------------------------- validação e gravação

function coletar() {
    return {
        origem: $("#origem").val(),
        destino: $("#destino").val(),
        valor: lerValor($("#valor").val()),
        data: $("#data").val(),
        plano: $("#plano").val(),
        centro: $("#centro").val() || 0,
        historico: String($("#historico").val() || "").trim(),
        conciliar: $("#conciliar").is(":checked"),
    };
}

/** Lista os pendentes numa mensagem só, marca os campos e foca o primeiro. */
function validar(d) {
    const pendentes = [];
    const marcar = (seletor, texto) => { pendentes.push({ seletor, texto }); $(seletor).addClass("is-invalid"); };
    $("#form-transferencia .is-invalid").removeClass("is-invalid");
    if (!d.origem) marcar("#origem_texto", "Conta de origem");
    if (!d.destino) marcar("#destino_texto", "Conta de destino");
    if (d.origem && d.origem === d.destino) marcar("#destino_texto", "Conta de destino diferente da de origem");
    if (!(d.valor > 0)) marcar("#valor", "Valor maior que zero");
    if (!d.data) marcar("#data", "Data da transferência");
    if (!d.plano) marcar("#plano_texto", "Plano financeiro");
    if (!pendentes.length) return true;
    Swal.fire({
        icon: "warning",
        title: "Preencha os campos",
        html: `<ul style="text-align:left;margin:0">${pendentes.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].seletor).trigger("focus"));
    return false;
}

async function confirmar(d) {
    const { origem, destino } = estado.contas;
    const negativa = origem.saldo_sistema - d.valor < 0;
    const r = await Swal.fire({
        icon: "question",
        title: "Confirmar a transferência?",
        html: `
            <p class="mb-2"><strong>${moeda(d.valor)}</strong> em ${escapar(dataBr(d.data))}${d.conciliar ? ", já conciliado" : ""}</p>
            <p class="mb-1 small">De <strong>${escapar(textoContaMovimento(origem))}</strong></p>
            <p class="mb-2 small">Para <strong>${escapar(textoContaMovimento(destino))}</strong></p>
            ${negativa ? `<div class="alert alert-warning small py-2 mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>O saldo do sistema da conta de origem fica negativo (${moeda(origem.saldo_sistema - d.valor)}).</div>` : ""}
            <div class="custom-control custom-checkbox text-left d-inline-block"><input type="checkbox" class="custom-control-input" id="abrir_recibo"><label class="custom-control-label" for="abrir_recibo">Abrir o recibo depois de transferir</label></div>`,
        showCancelButton: true,
        confirmButtonText: "Transferir",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f",
        focusCancel: false,
        preConfirm: () => ({ recibo: $("#abrir_recibo").is(":checked") }),
    });
    return r.isConfirmed ? r.value : null;
}

async function transferir() {
    const d = coletar();
    if (!validar(d)) return;
    const escolha = await confirmar(d);
    if (!escolha) return;
    // Abre a aba já no clique (bloqueio de pop-up) e só depois aponta para o recibo
    const aba = escolha.recibo ? window.open("", "_blank") : null;
    const r = await api_requisicao("POST", "/transferencia_contas", d);
    if (!r.ok) {
        if (aba) aba.close();
        await avisarErroApi(r, "Não foi possível fazer a transferência");
        return;
    }
    const feita = r.dados;
    estado.feitas.unshift(feita);
    desenharFeitas();
    if (aba) aba.location.href = urlRecibo(feita);
    toastr.success(`${moeda(feita.valor)} de ${feita.origem.nome} para ${feita.destino.nome}.`, "Transferência realizada");
    limpar({ manterConciliar: true });
}

function desenharFeitas() {
    $("#card_feitas").prop("hidden", !estado.feitas.length);
    $("#lista_feitas").html(estado.feitas.map((t) => `
        <tr>
            <td>
                <div class="grid-titulo">${escapar(t.origem.codigo)} - ${escapar(t.origem.nome)} → ${escapar(t.destino.codigo)} - ${escapar(t.destino.nome)}</div>
                <div class="grid-subtitulo">Lançamentos ${escapar(t.debito)} e ${escapar(t.credito)}${t.conciliado ? " · conciliado" : ""}</div>
            </td>
            <td class="text-right grid-numero">${moeda(t.valor)}</td>
            <td class="grid-numero">${escapar(dataBr(t.data))}</td>
            <td class="text-right"><a class="btn btn-sm btn-outline-secondary" target="_blank" rel="noopener" href="${escapar(urlRecibo(t))}"><i class="fas fa-print mr-1"></i>Recibo</a></td>
        </tr>`).join(""));
}

function limpar({ manterConciliar = false } = {}) {
    estado.contas = { origem: null, destino: null };
    mostrarConta("origem");
    mostrarConta("destino");
    $("#valor").val("");
    $("#data").val(estado.hoje);
    definirPlano(estado.planoPadrao);
    $("#centro, #centro_texto, #historico").val("");
    if (!manterConciliar) $("#conciliar").prop("checked", false);
    $("#form-transferencia .is-invalid").removeClass("is-invalid");
    estado.alterado = false;
}

// ---------------------------------------------------------------- início

async function iniciar() {
    let opcoes = null;
    try {
        opcoes = await api_get("/transferencia_contas/opcoes");
    } catch (e) {
        opcoes = null;
    }
    const d = new Date();
    estado.hoje = (opcoes && opcoes.hoje) || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    estado.planoPadrao = (opcoes && opcoes.plano_padrao) || null;
    if (!estado.planoPadrao) $("#ajuda_plano").text("Só planos operacionais. Dica: o parâmetro de transferências do sistema preenche este campo.");
    limpar();

    $("#form-transferencia")
        .on("click", "[data-buscar-conta]", function () { escolherConta($(this).data("buscar-conta")); })
        .on("input change", "input, textarea", function () { $(this).removeClass("is-invalid"); estado.alterado = true; });
    $("#origem_texto, #destino_texto").on("click", function () { escolherConta(this.id.replace("_texto", "")); });
    $("#plano_texto").on("click", escolherPlano);
    $("#centro_texto").on("click", escolherCentro);
    $("#btn_plano").on("click", escolherPlano);
    $("#btn_centro").on("click", escolherCentro);
    $("#btn_historico").on("click", escolherHistorico);
    $("#btn_inverter").on("click", inverter);
    $("#valor")
        .on("input", atualizarSaldosDepois)
        .on("blur", function () {
            const v = lerValor($(this).val());
            if (Number.isFinite(v) && v > 0) $(this).val(valorBr(v));
        });
    $("#btn_transferir").on("click", transferir);
    $("#btn_limpar").on("click", () => limpar());
    window.addEventListener("beforeunload", (e) => {
        if (!estado.alterado || (!estado.contas.origem && !estado.contas.destino && !$("#valor").val())) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

$(iniciar);
