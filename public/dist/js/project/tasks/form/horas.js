import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { base } from "../../../helpers/acoes_registro.js";
import {
    abrirLancamento, carregarContexto, avisoPermissao, minutosTexto, moeda, seloSituacaoHora, escapar, dataBr, ORIGENS,
} from "../../timesheet/utils/comum.js";

/*
 * Seção "Horas" da tarefa (consulta e alteração): totais apontados × previstos, lançamentos (da tarefa e das
 * subtarefas), "Lançar horas" com a tarefa já escolhida e atalho para iniciar o cronômetro nela.
 * Sem 1046.04 o custo não vem da API e aparece com cadeado; sem ver as horas de todos, a lista traz só as próprias.
 */

let tarefaAtual = null;

function totalHtml(rotulo, valor, extra = "", classe = "") {
    return `<div class="horas-total ${classe}"><span>${rotulo}</span><b>${valor}</b>${extra ? `<small>${extra}</small>` : ""}</div>`;
}

function desenhar(r) {
    const t = r.totais || {};
    const previstas = r.horas_previstas;
    const minutosPrevistos = previstas ? Math.round(previstas * 60) : 0;
    const excedeu = minutosPrevistos && t.minutos > minutosPrevistos;
    const pct = minutosPrevistos ? Math.round((t.minutos / minutosPrevistos) * 100) : null;
    $("#resumo_horas").text(t.quantidade ? `· ${minutosTexto(t.minutos)}${minutosPrevistos ? ` de ${minutosTexto(minutosPrevistos)} previstas` : ""}` : "· nenhuma");
    $("#horas_totais").html([
        totalHtml("Apontadas", minutosTexto(t.minutos), pct === null ? "sem horas previstas" : `${pct}% das previstas`, `horas-total-principal${excedeu ? " horas-excedidas" : ""}`),
        totalHtml("Previstas", minutosPrevistos ? minutosTexto(minutosPrevistos) : "—", excedeu ? `excedeu ${minutosTexto(t.minutos - minutosPrevistos)}` : ""),
        r.aprovacao
            ? totalHtml("Aguardando aprovação", minutosTexto(t.lancados), `${minutosTexto(t.aprovados)} aprovadas`, t.lancados ? "horas-total-alerta" : "")
            : totalHtml("Lançamentos", String(t.quantidade || 0)),
        "custo" in t
            ? totalHtml("Custo da mão de obra", moeda(t.custo))
            : `<div class="horas-total horas-total-bloqueado" id="horas_custo_bloqueado" title="Ver custo (1046.04)"><span>Custo da mão de obra</span><b><i class="fas fa-lock mr-1"></i>Restrito</b></div>`,
    ].join(""));

    const lista = r.data || [];
    if (!lista.length) {
        $("#lista_horas").html(`<div class="text-muted small">${t.quantidade ? "Você vê só as próprias horas, e não há lançamentos seus nesta tarefa." : "Nenhuma hora lançada nesta tarefa."}</div>`);
        return;
    }
    const comCusto = "custo" in t;
    $("#lista_horas").html(`<div class="table-responsive"><table class="table table-sm mb-0 horas-tarefa-tabela"><thead><tr>
            <th>Data</th><th>Colaborador</th><th class="text-right">Horas</th>${comCusto ? '<th class="text-right d-none d-md-table-cell">Custo</th>' : ""}<th class="text-right">Situação</th>
        </tr></thead><tbody>${lista.map((d) => `
        <tr data-id="${d.id}" title="Abrir o lançamento">
            <td class="text-nowrap">${dataBr(d.data)}${d.inicio ? `<div class="grid-subtitulo">${d.inicio}–${d.fim}</div>` : ""}</td>
            <td>${escapar(d.nome_colaborador || "")}<div class="grid-subtitulo">${escapar([Number(d.tarefa_id) !== Number(tarefaAtual.id) ? d.nome_tarefa : "", d.descricao, ORIGENS[d.origem] && d.origem !== "M" ? ORIGENS[d.origem] : ""].filter(Boolean).join(" · "))}</div></td>
            <td class="text-right grid-numero">${minutosTexto(d.minutos)}</td>
            ${comCusto ? `<td class="text-right grid-numero d-none d-md-table-cell">${moeda(d.custo)}</td>` : ""}
            <td class="text-right">${seloSituacaoHora(d.situacao)}</td>
        </tr>`).join("")}</tbody></table></div>${lista.length >= 200 ? '<div class="ajuda mt-1">Mostrando os 200 lançamentos mais recentes.</div>' : ""}`);
}

async function carregar() {
    const r = await api_requisicao("GET", `/projeto_apontamento/tarefa/${encodeURIComponent(tarefaAtual.id)}`);
    if (!r.ok) {
        $("#lista_horas").html(`<div class="text-muted small">${escapar(r.mensagem || "Não foi possível carregar as horas.")}</div>`);
        return;
    }
    desenhar(r.dados);
}

export function iniciarHorasTarefa(tarefa) {
    tarefaAtual = tarefa;
    // Marco não recebe horas; cancelada/concluída ainda mostra as horas, mas não oferece lançar
    const fechada = ["C", "X"].includes(tarefa.situacao);
    if (tarefa.tipo === "M") {
        $("#secao_horas").closest(".card").addClass("d-none");
        return;
    }
    if (fechada) $("#btnLancarHorasTarefa, #btnCronometroTarefa").addClass("d-none");
    carregar();

    const texto = `${tarefa.id} - ${tarefa.titulo}${tarefa.nome_projeto ? ` (${tarefa.nome_projeto})` : ""}`;
    $("#btnLancarHorasTarefa").on("click", () => abrirLancamento({
        padrao: { tarefa_id: tarefa.id, tarefa_texto: texto },
        aoGravar: carregar,
    }));
    $("#lista_horas").on("click", "tr[data-id]", function () {
        abrirLancamento({ id: $(this).data("id"), aoGravar: carregar });
    });
    $("#horas_totais").on("click", "#horas_custo_bloqueado", () => avisoPermissao("custo", "Ver o custo exige a permissão Ver custo (1046.04)."));
    $("#btnCronometroTarefa").on("click", async () => {
        const ctx = await carregarContexto(true);
        if (!ctx.permissoes?.proprias) return avisoPermissao("proprias", "Usar o cronômetro exige a permissão Lançar as próprias (1046.01).");
        const r = await api_requisicao("POST", "/projeto_apontamento/cronometro", { tarefa_id: Number(tarefa.id) });
        if (!r.ok) return avisarErroApi(r, "Cronômetro não iniciado");
        const ir = await Swal.fire({
            icon: "success", title: "Cronômetro iniciado",
            text: "O tempo está contando nesta tarefa. Pare em Horas > Minhas horas para gravar o lançamento.",
            showCancelButton: true, confirmButtonText: "Ir para Minhas horas", cancelButtonText: "Ficar aqui",
        });
        if (ir.isConfirmed) location.href = `${base()}/project/timesheet/week`;
    });
}
