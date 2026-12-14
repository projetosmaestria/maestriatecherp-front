import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { dataBr } from "../../../helpers/acoes_registro.js";
import { escapar, textoValido, SITUACOES } from "./comum.js";

/*
 * Visão "Calendário" de Projetos > Tarefas dos projetos e Minhas tarefas (gestão de projetos, etapa 5, decisões 8,
 * 9 e 17), com o fullcalendar (public/plugins/fullcalendar, carregado pelo controller). Mês, semana e lista; cada
 * tarefa é uma barra do início previsto ao prazo, marco é um ponto, a cor é a da situação (as mesmas do
 * cronograma, dist/css/gantt.css) e os feriados ficam sombreados (GET /projeto_tarefa/feriados). As tarefas vêm da
 * listagem com os mesmos filtros da tela (GET /projeto_tarefa com periodo_inicio/periodo_fim, até 1.000 por período).
 * Arrastar ou esticar a barra usa a mesma simulação do cronograma (POST /projeto_cronograma/:projeto/simular e
 * /aplicar): prévia quando empurra as sucessoras, tudo ou nada, 409 quando outra pessoa alterou no meio. No celular
 * o calendário abre na lista e só consulta.
 */

const LIMITE = 1000;
const CORES = {
    A: { fundo: "#c9d6e2", borda: "#9fb3c8" },
    E: { fundo: "#8fb8de", borda: "#2f6fa8" },
    I: { fundo: "#f5c26b", borda: "#b26a00" },
    R: { fundo: "#c3b5e8", borda: "#6b4fbb" },
    C: { fundo: "#a7dcb5", borda: "#2e8b57" },
    X: { fundo: "#e4e7eb", borda: "#cbd2d9" },
};
const MARCO = "#375265";
const celular = () => window.matchMedia("(max-width: 767.98px)").matches;
const iso = (v) => String(v || "").slice(0, 10);
function somarDias(data, dias) {
    const d = new Date(`${iso(data)}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
}
const diasTexto = (n) => `${Math.abs(n)} ${Math.abs(n) === 1 ? "dia" : "dias"}`;

/**
 * Tarefa da mãe (recalculada pelas subtarefas), concluída ou cancelada: não se arrasta (como no cronograma). Tarefa do
 * CRM também não (a mudança de datas passa pelo cronograma do projeto): o prazo muda no formulário.
 */
const podeMover = (t) => !t.crm_tipo && !(Number(t.qtd_subtarefas) > 0) && !["C", "X"].includes(t.situacao) && !!t.fim_previsto;

function evento(t) {
    const marco = t.tipo === "M";
    const cor = CORES[t.situacao] || CORES.A;
    const inicio = marco ? iso(t.fim_previsto) : iso(t.inicio_previsto || t.fim_previsto);
    const editavel = !celular() && podeMover(t);
    return {
        id: String(t.id),
        title: `${marco ? "◆ " : ""}${t.titulo}`,
        start: inicio <= iso(t.fim_previsto) ? inicio : iso(t.fim_previsto),
        end: somarDias(t.fim_previsto, 1),
        allDay: true,
        display: marco ? "list-item" : "block",
        backgroundColor: marco ? MARCO : cor.fundo,
        borderColor: marco ? (t.situacao === "C" ? CORES.C.borda : MARCO) : cor.borda,
        textColor: "#1f2933",
        classNames: ["cal-tarefa", `sit-${t.situacao}`, t.atrasada === "S" ? "cal-atrasada" : "", marco ? "cal-marco" : ""].filter(Boolean),
        editable: editavel,
        startEditable: editavel,
        durationEditable: editavel && !marco,
        extendedProps: { tarefa: t },
    };
}

function dica(t) {
    const periodo = t.tipo === "M" ? `Marco em ${dataBr(t.fim_previsto)}` : `${dataBr(t.inicio_previsto || t.fim_previsto)} a ${dataBr(t.fim_previsto)}`;
    return [`${t.id} - ${t.titulo}`, t.crm_tipo ? textoValido(t.origem_texto) : textoValido(t.nome_projeto), `${SITUACOES[t.situacao] ? SITUACOES[t.situacao].texto : ""} · ${periodo}`,
        textoValido(t.nome_responsavel) ? `Responsável: ${textoValido(t.nome_responsavel)}` : "Sem responsável",
        t.atrasada === "S" ? "Prazo vencido" : "", Number(t.qtd_subtarefas) > 0 ? "Tarefa-mãe: as datas vêm das subtarefas" : ""].filter(Boolean).join("\n");
}

// ---------------------------------------------------------------- prévia da mudança (a mesma do cronograma)
function tabelaPrevia(r) {
    const papel = { movida: "Arrastada", sucessora: "Empurrada", mae: "Tarefa-mãe (recalculada)" };
    const periodo = (a, b) => (a || b ? `${dataBr(a)} a ${dataBr(b)}` : "sem prazo");
    const linhas = r.alteracoes.map((a) => `<tr>
        <td>${escapar(`${a.id} - ${a.titulo}`)}<div class="small text-muted">${papel[a.papel] || a.papel}${a.motivo && a.papel !== "movida" ? ` · ${escapar(a.motivo)}` : ""}</div></td>
        <td><span class="antes">${periodo(a.inicio_antes, a.fim_antes)}</span><br>${periodo(a.inicio, a.fim)}</td>
        <td class="dias">${a.dias ? `${a.dias > 0 ? "+" : "−"}${diasTexto(a.dias)}` : ""}</td></tr>`).join("");
    const avisos = (r.avisos || []).map((a) => `<div class="alert alert-warning py-1 px-2 small mb-2">${escapar(a)}</div>`).join("");
    return `${avisos}<div style="max-height:45vh;overflow:auto"><table class="gantt-previa"><thead><tr><th>Tarefa</th><th>Prazo</th><th>Mudança</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
}

/** Simula, mostra a prévia, confirma e grava. Devolve true quando gravou. */
async function mudarDatas(t, inicio, fim) {
    const pedido = { tarefa_id: t.id, inicio: t.tipo === "M" ? null : inicio, fim };
    const caminho = `/projeto_cronograma/${encodeURIComponent(t.projeto_id)}`;
    const sim = await api_requisicao("POST", `${caminho}/simular`, pedido);
    if (!sim.ok) {
        await avisarErroApi(sim, "Não foi possível mudar as datas");
        return false;
    }
    const r = sim.dados || {};
    if (!r.alteracoes || !r.alteracoes.length) return false;
    if (r.bloqueadas && r.bloqueadas.length) {
        await Swal.fire({
            icon: "warning",
            title: "Nada foi alterado",
            width: 720,
            html: `<p class="text-left">A mudança desloca tarefas que você não pode alterar, e a mudança de datas é tudo ou nada:</p>
                <ul class="text-left small">${r.bloqueadas.map((b) => `<li>${escapar(b)}</li>`).join("")}</ul>
                <p class="text-left small mb-2">Peça ao responsável dessas tarefas ou ao responsável do projeto, ou a liberação de "Alterar tarefas de outros" (1045.06).</p>${tabelaPrevia(r)}`,
            confirmButtonColor: "#375265",
            confirmButtonText: "Entendi",
        });
        return false;
    }
    const empurradas = r.alteracoes.filter((a) => a.papel === "sucessora").length;
    const conf = await Swal.fire({
        icon: empurradas ? "warning" : "question",
        title: empurradas ? `Mudar as datas e empurrar ${empurradas} ${empurradas === 1 ? "tarefa" : "tarefas"}?` : "Mudar as datas?",
        width: 760,
        html: tabelaPrevia(r) + (empurradas ? '<p class="small text-muted text-left mt-2 mb-0">As tarefas seguintes só são empurradas para a frente, nunca puxadas de volta. Os responsáveis recebem um aviso no sino.</p>' : ""),
        showCancelButton: true,
        confirmButtonColor: "#375265",
        confirmButtonText: "Gravar",
        cancelButtonText: "Cancelar",
        reverseButtons: true,
        focusCancel: true,
    });
    if (!conf.isConfirmed) return false;
    const previa = r.alteracoes.map((a) => ({ id: a.id, papel: a.papel, inicio: a.inicio, fim: a.fim }));
    const ap = await api_requisicao("POST", `${caminho}/aplicar`, { ...pedido, versao: t.versao, previa });
    if (!ap.ok) {
        await avisarErroApi(ap, "Não foi possível gravar as datas");
        return ap.status === 409 ? null : false;
    }
    toastr["success"](ap.mensagem || "Prazo alterado.", `Tarefa ${t.id}`);
    return true;
}

/**
 * Cria o calendário em `container`.
 *   getFiltros(), getOpcoes(): filtros da tela e { principais }
 *   aoCarregar(total, mostradas): resumo dos filtros
 *   abrirPrevia(id), aoMudar(id)
 * Devolve { recarregar, buscar(id), ajustar() }.
 */
export function criarCalendario({ container, getFiltros, getOpcoes, aoCarregar, abrirPrevia, aoMudar }) {
    const el = $(container)[0];
    const porId = new Map();

    function tarefas(info, sucesso, falha) {
        const params = {
            periodo_inicio: iso(info.startStr),
            periodo_fim: somarDias(info.endStr, -1),
            offset: 0,
            limit: LIMITE,
            ordem: JSON.stringify([{ campo: "prazo_prioridade", ordem: "asc" }]),
        };
        Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
        if (getOpcoes().principais) params.nivel_max = 1;
        api_get("/projeto_tarefa/", params)
            .then((r) => {
                const lista = r && Array.isArray(r.data) ? r.data : [];
                porId.clear();
                lista.forEach((t) => porId.set(String(t.id), t));
                sucesso(lista.filter((t) => t.fim_previsto).map(evento));
                if (aoCarregar) aoCarregar(Number(r && r.total) || 0, lista.length);
            })
            .catch((e) => {
                toastr["error"]("Não foi possível carregar as tarefas do calendário. Tente novamente.");
                falha(e);
            });
    }

    function feriados(info, sucesso) {
        api_get("/projeto_tarefa/feriados", { inicio: iso(info.startStr), fim: somarDias(info.endStr, -1) })
            .then((lista) => {
                const vistos = new Set();
                sucesso((Array.isArray(lista) ? lista : []).filter((f) => {
                    const chave = `${f.inicio}|${f.fim}|${f.descricao}`;
                    if (vistos.has(chave)) return false;
                    vistos.add(chave);
                    return true;
                }).map((f) => ({
                    start: f.inicio,
                    end: somarDias(f.fim, 1),
                    allDay: true,
                    display: "background",
                    title: f.descricao,
                    classNames: ["cal-feriado"],
                    backgroundColor: "rgba(214, 69, 69, .12)",
                })));
            })
            .catch(() => sucesso([])); // sem feriados não impede o calendário
    }

    async function aoMover(info) {
        const t = info.event.extendedProps.tarefa;
        if (!t) return info.revert();
        const inicio = iso(info.event.startStr);
        const fim = info.event.end ? somarDias(info.event.endStr, -1) : inicio;
        const gravou = await mudarDatas(t, inicio, t.tipo === "M" ? inicio : fim);
        if (!gravou) info.revert();
        if (gravou !== false) {
            calendario.refetchEvents();
            if (gravou && aoMudar) aoMudar(t.id);
        }
    }

    const calendario = new FullCalendar.Calendar(el, {
        locale: "pt-br",
        initialView: celular() ? "listMonth" : "dayGridMonth",
        headerToolbar: { left: "prev,next today", center: "title", right: "dayGridMonth,dayGridWeek,listMonth" },
        buttonText: { today: "Hoje", dayGridMonth: "Mês", dayGridWeek: "Semana", listMonth: "Lista" },
        height: "auto",
        firstDay: 0,
        dayMaxEvents: 6,
        moreLinkText: (n) => `+${n} tarefas`,
        noEventsText: "Nenhuma tarefa com prazo neste período.",
        eventOrder: "start,-duration,title",
        editable: !celular(),
        eventSources: [{ id: "tarefas", events: tarefas }, { id: "feriados", events: feriados }],
        eventDidMount: (arg) => {
            const t = arg.event.extendedProps.tarefa;
            arg.el.setAttribute("title", t ? dica(t) : `Feriado: ${arg.event.title}`);
        },
        eventClick: (arg) => {
            const t = arg.event.extendedProps.tarefa;
            if (!t) return;
            arg.jsEvent.preventDefault();
            abrirPrevia(String(t.id));
        },
        eventDrop: aoMover,
        eventResize: aoMover,
    });

    let desenhado = false;
    function ajustar() {
        if (!desenhado) {
            calendario.render();
            desenhado = true;
        } else calendario.updateSize();
    }

    // Celular ⇄ desktop: no celular só a lista, sem arrastar
    const mq = window.matchMedia("(max-width: 767.98px)");
    const aoTrocarTamanho = () => {
        calendario.setOption("editable", !mq.matches);
        if (mq.matches && calendario.view.type !== "listMonth") calendario.changeView("listMonth");
        if (desenhado) calendario.refetchEvents();
    };
    if (mq.addEventListener) mq.addEventListener("change", aoTrocarTamanho);

    return {
        recarregar: () => { if (desenhado) calendario.refetchEvents(); else ajustar(); },
        buscar: (id) => porId.get(String(id)) || null,
        ajustar,
    };
}
