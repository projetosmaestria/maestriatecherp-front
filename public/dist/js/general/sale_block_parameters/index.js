import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Cadastros > Parâmetros de bloqueio de vendas (TForm_ParametrosBloqueiaVenda do desktop): um
 * card por assunto (os campos e rótulos vêm de GET /bloqueio_venda), a explicação de cada parâmetro e a tabela das
 * etapas da venda (mensagem ou bloqueio). Gravar: PUT /bloqueio_venda.
 */

// Explicação de cada parâmetro (o que a conferência do desktop faz: _Shared/uClienteUtils.pas)
const AJUDA = {
    cliente_bloqueado: "Bloqueia o cliente marcado como bloqueado no cadastro.",
    cliente_inativo: "Bloqueia o cliente inativo no cadastro.",
    cheques_devolvidos: "Bloqueia quem tem cheque devolvido em carteira, recebimento em aberto de cheque devolvido ou redepósito não conciliado.",
    dias_atraso: "Bloqueia quem tem recebimento vencido há mais dias que isto. Se o cliente tiver dias próprios no cadastro, valem os dele. Também vale para o débito de sucata.",
    dias_sem_comprar: "Bloqueia quem não tem nota de venda neste período.",
    cheques_carteira: "Bloqueia quem tem mais que este valor em cheques em carteira.",
    dias_serasa: "Bloqueia quando a última consulta do cliente no SERASA tem mais dias que isto.",
    controle_sucata: "Bloqueia quem tem débito de sucata vencido (pelos dias de atraso acima).",
    comparar_a_vencer: "Soma ao valor comparado com o limite de crédito os recebimentos ainda a vencer.",
    comparar_vencidos: "Soma os recebimentos vencidos (há mais dias que o campo abaixo).",
    dias_vencidos: "Só os vencidos há mais dias que isto entram na soma.",
    comparar_pedidos_abertos: "Soma os pedidos aprovados ainda não faturados.",
    comparar_pedido_atual: "Soma o pedido que está sendo feito.",
    comparar_cheques_carteira: "Soma os cheques em carteira.",
    comparar_cheques_devolvidos: "Soma os cheques devolvidos.",
    credito_zerado: "Sem isto, o cliente com limite de crédito zero não passa pela comparação.",
    desconto_maximo: "Bloqueia o desconto maior que este, nas finalizações.",
    variacao_maxima: "Bloqueia o item vendido abaixo do preço de tabela mais que este percentual, nas finalizações.",
    margem_minima: "Margem mínima exigida no orçamento de venda.",
    rentabilidade: "Confere a rentabilidade de cada item do orçamento.",
    exibir_motivos: "Mostra a mensagem com os motivos do bloqueio.",
    exibir_consulta: "Abre a consulta detalhada do cliente junto com o aviso.",
    liberacao_manual: "Quem tem a permissão pode liberar a venda bloqueada na hora.",
};
const SUFIXO = { dias: "dias", moeda: "R$", percentual: "%" };
const COLUNA = { cliente: "#coluna_esquerda", aviso: "#coluna_esquerda", credito: "#coluna_direita", precos: "#coluna_direita", grupo: "#coluna_direita" };

let dados = null;
let original = "";
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const formatar = (c, v) => (c.tipo === "dias" ? String(v || 0) : num(v, c.casas || 2));

function campo(c, valor, desligado) {
    const id = `campo_${c.chave}`;
    const dis = desligado ? "disabled" : "";
    const ajuda = `<div class="ajuda">${escapar(AJUDA[c.chave] || "")}${desligado === "indisponivel" ? " <b>Este banco ainda não tem este parâmetro (atualize o SAX desktop).</b>" : ""}</div>`;
    if (c.tipo === "sn") {
        return `<div class="parametro-linha"><div class="custom-control custom-switch">
            <input type="checkbox" class="custom-control-input parametro" id="${id}" data-chave="${c.chave}" ${valor === "S" ? "checked" : ""} ${dis}>
            <label class="custom-control-label" for="${id}">${escapar(c.rotulo)}</label></div>${ajuda}</div>`;
    }
    const rotulo = c.rotulo.replace(/ \((dias|R\$|%)\)$/, "");
    return `<div class="parametro-linha"><label for="${id}" class="mb-1">${escapar(rotulo)}</label>
        <div class="input-group input-group-sm campo-numero">
            ${c.tipo === "moeda" ? '<div class="input-group-prepend"><span class="input-group-text">R$</span></div>' : ""}
            <input type="text" inputmode="${c.tipo === "dias" ? "numeric" : "decimal"}" class="form-control text-right parametro" id="${id}" data-chave="${c.chave}" value="${escapar(formatar(c, valor))}" placeholder="0" ${dis}>
            ${c.tipo !== "moeda" ? `<div class="input-group-append"><span class="input-group-text">${SUFIXO[c.tipo]}</span></div>` : ""}
        </div>${ajuda}</div>`;
}

function desenhar() {
    $("#coluna_esquerda, #coluna_direita").empty();
    for (const g of dados.grupos) {
        const grupoDesligado = g.chave === "grupo" && !dados.bloqueio_grupo;
        const corpo = g.campos.map((c) => campo(c, dados.campos[c.chave], dados.indisponiveis.includes(c.chave) ? "indisponivel" : grupoDesligado ? "grupo" : "")).join("");
        const nota = g.chave === "credito" ? '<p class="ajuda mt-0">Bloqueia quando o limite de crédito do cliente é menor que a soma do que estiver marcado.</p>'
            : grupoDesligado ? '<p class="ajuda mt-0"><b>Desligado:</b> o bloqueio por grupo de empresas está desligado nos Parâmetros do sistema. Os valores ficam guardados.</p>'
                : g.chave === "grupo" ? '<p class="ajuda mt-0">Bloqueia a venda quando outra empresa do mesmo grupo do cliente tem o problema marcado.</p>' : "";
        $(COLUNA[g.chave] || "#coluna_direita").append(`<div class="card ${grupoDesligado ? "card-desligado" : ""}" id="card_${g.chave}">
            <div class="card-header"><h2 class="card-title">${escapar(g.rotulo)}</h2></div>
            <div class="card-body py-2">${nota}${corpo}</div></div>`);
    }
    $("#momentos").html(dados.etapas.map((m) => {
        const v = dados.momentos[m.chave];
        return `<tr data-etapa="${m.chave}"><th scope="row" class="font-weight-normal">${escapar(m.rotulo)}</th>
            <td class="text-center"><div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input momento-msg" id="msg_${m.chave}" ${v.mensagem === "S" ? "checked" : ""}><label class="custom-control-label" for="msg_${m.chave}"><span class="sr-only">Mensagem em ${escapar(m.rotulo)}</span></label></div></td>
            <td class="text-center"><div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input momento-bloq" id="bloq_${m.chave}" ${v.bloqueio === "S" ? "checked" : ""}><label class="custom-control-label" for="bloq_${m.chave}"><span class="sr-only">Bloqueio em ${escapar(m.rotulo)}</span></label></div></td></tr>`;
    }).join(""));
    atualizarMomentos();
}

/** O bloqueio liga a mensagem (cbx*BloqClick do desktop). */
function atualizarMomentos() {
    $("#momentos tr").each(function () {
        const bloq = $(this).find(".momento-bloq").is(":checked");
        const $msg = $(this).find(".momento-msg");
        if (bloq) $msg.prop("checked", true);
        $msg.prop("disabled", bloq);
    });
}

function coletar() {
    const campos = {};
    for (const g of dados.grupos) {
        for (const c of g.campos) {
            const $el = $(`#campo_${c.chave}`);
            campos[c.chave] = c.tipo === "sn" ? ($el.is(":checked") ? "S" : "N") : $el.val();
        }
    }
    const momentos = Object.fromEntries(dados.etapas.map((m) => [m.chave, {
        mensagem: $(`#msg_${m.chave}`).is(":checked") ? "S" : "N", bloqueio: $(`#bloq_${m.chave}`).is(":checked") ? "S" : "N",
    }]));
    return { campos, momentos };
}

function validar(corpo) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    for (const g of dados.grupos) {
        for (const c of g.campos) {
            if (c.tipo === "sn" || dados.indisponiveis.includes(c.chave)) continue;
            const n = lerNumero(corpo.campos[c.chave]);
            if (!Number.isFinite(n) || n < 0 || n > c.max || (c.tipo === "dias" && !Number.isInteger(n))) {
                p.push([`#campo_${c.chave}`, `${c.rotulo.replace(/ \((dias|R\$|%)\)$/, "")}: ${c.tipo === "dias" ? "um número inteiro de dias" : "um valor"} de 0 a ${c.max.toLocaleString("pt-BR")}.`]);
            }
        }
    }
    if (!p.length) return true;
    p.forEach(([alvo]) => $(alvo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os parâmetros", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]);
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

const alterado = () => dados && JSON.stringify(coletar()) !== original;

async function carregar() {
    const r = await api_requisicao("GET", "/bloqueio_venda");
    if (!r.ok || !r.dados) {
        $("#status_parametros").text(r.status === 403 ? "" : "Não foi possível carregar os parâmetros agora. Tente novamente.");
        if (r.status) avisarErroApi(r, "Parâmetros não disponíveis");
        return false;
    }
    dados = r.dados;
    $("#status_parametros").addClass("d-none");
    $("#form-parametros").removeClass("d-none");
    $("#aviso_sem_linha").toggleClass("d-none", !!dados.gravado);
    desenhar();
    original = JSON.stringify(coletar());
    return true;
}

async function salvar() {
    const corpo = coletar();
    if (!validar(corpo)) return;
    if (JSON.stringify(corpo) === original && dados.gravado) {
        toastr["info"]("Nenhum parâmetro foi alterado.");
        return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = await api_requisicao("PUT", "/bloqueio_venda", corpo);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar os parâmetros");
    toastr["success"](r.dados.message, "Sucesso");
    await carregar();
}

$(async function () {
    if (!await carregar()) return;
    iniciarHistorico({ tabela: "bloq_venda", registroId: dados.historico_id });
    $("#form-parametros")
        .on("change", ".momento-bloq", atualizarMomentos)
        .on("blur", "input[type=text].parametro", function () {
            const c = dados.grupos.flatMap((g) => g.campos).find((x) => x.chave === $(this).data("chave"));
            const v = lerNumero($(this).val());
            if (c && Number.isFinite(v)) $(this).val(formatar(c, v));
        });
    $("#btn_salvar").on("click", salvar);
    $("#btn_desfazer").on("click", () => { desenhar(); toastr["info"]("Voltaram os valores gravados."); });
    window.addEventListener("beforeunload", (e) => { if (!alterado()) return; e.preventDefault(); e.returnValue = ""; });
});
