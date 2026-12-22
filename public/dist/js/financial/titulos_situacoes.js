import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela, falhou, itensMenu } from "../helpers/acoes_registro.js";

/*
 * Situações de cobrança dos títulos: cartório, protesto, caução, perdido e aceite, comuns a Recebimentos e a Pagamentos.
 *
 *   itensSituacao("R" | "P", t)            itens do "Mais ações" do título, conforme a situação dele
 *   abrirSituacao({ tipo, acao, codigos, aoConcluir })   janela da ação para um ou vários títulos
 *   ligarSituacoesLote({ tipo, marcados, aoConcluir })   menu "Situação" do cabeçalho (#menuSituacoes), dos marcados
 *
 * A janela abre com a conferência da API (POST /contas_<receber|pagar>/situacoes/previa): os títulos que impedem, com o
 * motivo, e os avisos (outra situação que será encerrada, boleto no banco). A gravação é tudo ou nada.
 * Permissões (data-aviso-<situação> da .tela): 102.16, 102.18 e 102.11 (perdido, também em Pagamentos) e 115.09.
 */

const LADO = { R: { rota: "contas_receber", pago: "recebido" }, P: { rota: "contas_pagar", pago: "pago" } };
const ACOES = {
    cartorio_enviar: { permissao: "cartorio", icone: "fa-gavel", texto: "Enviar para cartório", botao: "Enviar para cartório", data: "Data do envio" },
    cartorio_retirar: { permissao: "cartorio", icone: "fa-undo", texto: "Retirar do cartório", botao: "Retirar do cartório", data: "Data da retirada", ajuda: "O título também sai do protesto." },
    protesto_enviar: { permissao: "cartorio", icone: "fa-stamp", texto: "Enviar para protesto", botao: "Enviar para protesto", data: "Data do envio" },
    protesto_retirar: { permissao: "cartorio", icone: "fa-undo", texto: "Retirar do protesto", botao: "Retirar do protesto", data: "Data da retirada", ajuda: "O título também sai do cartório." },
    caucao_enviar: { permissao: "caucao", icone: "fa-lock", texto: "Enviar para caução", botao: "Enviar para caução", data: "Data do envio" },
    caucao_retirar: { permissao: "caucao", icone: "fa-lock-open", texto: "Retirar da caução", botao: "Retirar da caução", ajuda: "O título volta para a situação normal." },
    perdido_marcar: { permissao: "perdido", icone: "fa-user-slash", texto: "Marcar como perdido", botao: "Marcar como perdido", data: "Data da perda", motivo: true },
    perdido_estornar: { permissao: "perdido", icone: "fa-undo", texto: "Estornar perdido", botao: "Estornar perdido", ajuda: "O título volta para os pendentes." },
    aceite_dar: { permissao: "aceite", icone: "fa-clipboard-check", texto: "Dar aceite", botao: "Dar aceite", aceite: true },
    aceite_retirar: { permissao: "aceite", icone: "fa-undo", texto: "Retirar aceite", botao: "Retirar aceite", ajuda: "O tipo de pagamento, a multa e os juros continuam no título." },
};
const DO_LADO = {
    R: ["cartorio_enviar", "cartorio_retirar", "protesto_enviar", "protesto_retirar", "caucao_enviar", "caucao_retirar", "perdido_marcar", "perdido_estornar"],
    P: ["aceite_dar", "aceite_retirar", "perdido_marcar", "perdido_estornar"],
};
const comData = (d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900-01-01";

export const ehSituacao = (acao) => Object.prototype.hasOwnProperty.call(ACOES, acao);

/** Itens do menu do título. Título já baixado ou agrupado: o item aparece esmaecido e o clique explica. */
export function itensSituacao(tipo, t) {
    const pago = Number(t.valor_pago) > 0 || comData(t.data_pagamento);
    const agrupado = t.situacao === "agrupado" || Number(t.agrup_destino) > 0;
    const indisponivel = pago ? `Este título já foi ${LADO[tipo].pago}. Estorne a baixa antes.` : agrupado ? "Este título foi agrupado ou desmembrado em outro. Use o título de destino." : "";
    const perdido = comData(t.perdido || t.inadimplencia);
    const acoes = tipo === "R"
        ? [comData(t.cartorio) ? "cartorio_retirar" : "cartorio_enviar", comData(t.protesto) ? "protesto_retirar" : "protesto_enviar", comData(t.caucao) ? "caucao_retirar" : "caucao_enviar"]
        : [t.aceite ? "aceite_retirar" : "aceite_dar"];
    return [...acoes, perdido ? "perdido_estornar" : "perdido_marcar"].map((a) => [a, ACOES[a].icone, ACOES[a].texto, { permissao: ACOES[a].permissao, indisponivel }]);
}

const listaImpedem = (impedem, total) => `<div class="alert alert-light border text-left mb-3">
    <b><i class="fas fa-exclamation-triangle text-warning mr-1"></i>${impedem.length === 1 ? (total === 1 ? "Este título não pode mudar" : "1 título impede a ação") : `${impedem.length} títulos impedem a ação`}</b>
    <ul class="mb-0 mt-1 pl-3">${impedem.slice(0, 20).map((i) => `<li>${escapar(i.codigo)}${i.documento ? ` · doc. ${escapar(i.documento)}` : ""}${i.pessoa ? ` · ${escapar(i.pessoa)}` : ""}: ${escapar(i.motivo)}</li>`).join("")}${impedem.length > 20 ? `<li>e mais ${impedem.length - 20}</li>` : ""}</ul>
    ${total > 1 ? '<div class="mt-2">Nada é gravado enquanto houver um título assim. Desmarque esses títulos e tente de novo.</div>' : ""}</div>`;

const listaAvisos = (avisos) => (avisos.length ? `<div class="alert alert-light border mb-3">${avisos.map((a) => `<div><i class="fas fa-info-circle text-info mr-1"></i>${escapar(a)}</div>`).join("")}</div>` : "");

async function camposAceite(p) {
    const r = await api_requisicao("GET", `/tipo_recebimento/?ativo=S&limit=300&offset=0&ordem=${encodeURIComponent(JSON.stringify([{ campo: "nome", ordem: "asc" }]))}`, null, { silencioso: true });
    const tipos = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    const t = p.titulo;
    const atual = t && t.tipo_pagamento ? t.tipo_pagamento : null;
    const vazio = t ? (atual && !atual.ativo ? `Escolha outro tipo (${atual.nome} está inativo)` : "Selecione") : "Manter o de cada título";
    const valor = (v) => (t ? escapar(Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : "");
    return `<div class="form-group"><label for="ts_tipo"${t ? ' class="obrigatorio"' : ""}>Tipo de pagamento</label>
            <select id="ts_tipo" class="form-control"><option value="">${escapar(vazio)}</option>${tipos.map((x) => `<option value="${escapar(x.codigo)}"${atual && atual.ativo && Number(x.codigo) === Number(atual.codigo) ? " selected" : ""}>${escapar(x.nome)}</option>`).join("")}</select></div>
        <div class="form-row">
            <div class="form-group col-6"><label for="ts_multa">Multa (%)</label><input id="ts_multa" class="form-control" inputmode="decimal" maxlength="6" value="${valor(t && t.perc_multa)}"></div>
            <div class="form-group col-6"><label for="ts_juros">Juros (%)</label><input id="ts_juros" class="form-control" inputmode="decimal" maxlength="6" value="${valor(t && t.perc_juros)}"></div>
        </div>
        ${t ? "" : '<p class="ajuda mt-0">Em branco, cada título mantém o tipo, a multa e os juros que já tem.</p>'}`;
}

/** Janela da ação. Só grava com a confirmação, tudo ou nada. */
export async function abrirSituacao({ tipo, acao, codigos, aoConcluir = () => {} }) {
    const a = ACOES[acao];
    const rota = `/${LADO[tipo].rota}/situacoes`;
    const lista = codigos.map(String);
    const $m = janela(a.texto, lista.length === 1 ? `Título ${escapar(lista[0])}` : `${lista.length} títulos marcados`, "modal-md");
    const conferencia = await api_requisicao("POST", `${rota}/previa`, { codigos: lista, acao }, { silencioso: true });
    if (!conferencia.ok) return falhou($m, conferencia);
    const p = conferencia.dados;
    const t = p.titulo;
    const resumo = t
        ? `<p class="mb-3"><b>${escapar(t.pessoa)}</b><br>${t.documento ? `Documento ${escapar(t.documento)} · ` : ""}${moeda(t.valor)}${t.vencimento ? ` · vence ${dataBr(t.vencimento)}` : ""}${acao === "perdido_estornar" && t.motivo_perdido ? `<br><span class="text-muted">Motivo do perdido: ${escapar(t.motivo_perdido)}</span>` : ""}</p>`
        : `<p class="mb-3"><b>${p.total} títulos</b>, somando ${moeda(p.valor_total)}.</p>`;
    if (p.impedem.length) return $m.find(".modal-body").html(resumo + listaImpedem(p.impedem, p.total));

    const aceite = a.aceite ? await camposAceite(p) : "";
    $m.find(".modal-body").html(`${resumo}${listaAvisos(p.avisos)}
        <form id="ts_form" novalidate>
            ${a.data ? `<div class="form-group"><label for="ts_data" class="obrigatorio">${a.data}</label><input type="date" id="ts_data" class="form-control" value="${escapar(p.hoje)}" max="${escapar(p.hoje)}"></div>` : ""}
            ${a.motivo ? `<div class="form-group"><label for="ts_motivo" class="obrigatorio">Motivo</label><textarea id="ts_motivo" class="form-control" rows="3" maxlength="${p.limite_motivo}" placeholder="Ex.: Empresa encerrou as atividades"></textarea></div>` : ""}
            ${aceite}
            ${a.ajuda ? `<p class="ajuda mt-0 mb-0">${a.ajuda}</p>` : ""}
        </form>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="submit" form="ts_form" class="btn btn-primary"><i class="fas ${a.icone} mr-1"></i>${a.botao}</button>`);
    // Data da perda e retirada costumam ser de hoje: o foco vai para o que falta preencher
    $m.find(a.motivo ? "#ts_motivo" : a.data ? "#ts_data" : a.aceite ? "#ts_tipo" : ".modal-footer .btn-primary").trigger("focus");

    $m.on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("submit", "#ts_form", async (e) => {
        e.preventDefault();
        const corpo = { codigos: lista, acao, confirmar: p.avisos.length > 0 };
        const pendentes = [];
        $m.find(".is-invalid").removeClass("is-invalid");
        if (a.data) {
            corpo.data = String($m.find("#ts_data").val() || "");
            if (!corpo.data) pendentes.push(["#ts_data", a.data]);
        }
        if (a.motivo) {
            corpo.motivo = String($m.find("#ts_motivo").val() || "").trim();
            if (!corpo.motivo) pendentes.push(["#ts_motivo", "Motivo"]);
        }
        if (a.aceite) {
            corpo.tipo_pagamento = $m.find("#ts_tipo").val() || "";
            corpo.perc_multa = $m.find("#ts_multa").val();
            corpo.perc_juros = $m.find("#ts_juros").val();
            if (t && !corpo.tipo_pagamento) pendentes.push(["#ts_tipo", "Tipo de pagamento"]);
        }
        if (pendentes.length) {
            pendentes.forEach(([campo]) => $m.find(campo).addClass("is-invalid"));
            toastr["warning"](`Preencha: ${pendentes.map(([, nome]) => nome).join(", ")}.`);
            return $m.find(pendentes[0][0]).trigger("focus");
        }
        const $botao = $m.find(".modal-footer .btn-primary").prop("disabled", true);
        let r = await api_requisicao("POST", rota, corpo);
        // A situação de algum título mudou depois da conferência: mostra os avisos novos e pergunta de novo
        if (!r.ok && r.status === 409 && r.dados && r.dados.confirmar) {
            const c = await Swal.fire({ icon: "question", title: "Confirma?", html: (r.dados.avisos || []).map(escapar).join("<br>"), showCancelButton: true, confirmButtonText: a.botao, cancelButtonText: "Cancelar" });
            if (!c.isConfirmed) return $botao.prop("disabled", false);
            r = await api_requisicao("POST", rota, { ...corpo, confirmar: true });
        }
        $botao.prop("disabled", false);
        if (!r.ok) {
            // O texto dos impedimentos vem com as quebras prontas e os nomes já escapados pela API
            if (r.dados && r.dados.impedem) return Swal.fire({ icon: "warning", title: "Nada foi alterado", html: listaImpedem(r.dados.impedem, lista.length) });
            return avisarErroApi(r, "Não foi possível gravar");
        }
        toastr["success"](r.dados.message);
        $m.modal("hide");
        aoConcluir();
    });
}

/** Menu "Situação" do cabeçalho: as mesmas ações, para os títulos marcados na grade. */
export function ligarSituacoesLote({ tipo, marcados, aoConcluir }) {
    const itens = DO_LADO[tipo].map((a) => [a, ACOES[a].icone, ACOES[a].texto, { permissao: ACOES[a].permissao }]);
    const metade = tipo === "R" ? 6 : 2;
    $("#menuSituacoes").html(itensMenu([[tipo === "R" ? "Cartório, protesto e caução" : "Aceite", itens.slice(0, metade)], ["Perdido", itens.slice(metade)]], { atributo: "situacao-lote", codigo: "" }))
        .on("click", "[data-situacao-lote]", function (e) {
            e.preventDefault();
            const codigos = marcados();
            if (!codigos.length) return toastr["info"]("Marque na primeira coluna os títulos.");
            abrirSituacao({ tipo, acao: $(this).data("situacao-lote"), codigos, aoConcluir });
        });
}
export function atualizarBotaoSituacoes(qtd) {
    $("#btnSituacoes").prop("disabled", qtd === 0).html(`<i class="fas fa-gavel mr-1"></i> Situação${qtd ? ` (${qtd})` : ""}`);
}
