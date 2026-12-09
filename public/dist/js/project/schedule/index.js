/*
 * Projetos > Tarefas > Cronograma (app/Views/project/schedule/index.php). Gantt de um projeto por vez:
 *  - visão Tarefas: árvore atividade → tarefa → subtarefa, % concluído, marcos, dependências, hoje, fins de semana e
 *    feriados, linha de base com o desvio e caminho crítico (calculado na API). Arrastar a barra muda o prazo: a API
 *    simula (sucessoras empurradas, mães recalculadas), a tela mostra a prévia e só grava com a confirmação (tudo ou nada).
 *  - visão Equipe: uma linha por pessoa com as tarefas dela no projeto e a faixa da carga de todos os projetos sobre a
 *    capacidade do dia (jornada − ausências − férias − feriados).
 * API: GET /projeto_cronograma/:projeto(?linha_base=N), /:projeto/equipe, POST /:projeto/simular, /:projeto/aplicar,
 * POST/DELETE /:projeto/linha_base. Decisões da etapa 4 em ../api/docs/projetos/gestao_projetos_decisoes.md.
 */
import { criarGantt, paraDia, paraData, dataBr } from "../../helpers/gantt.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca, escapar } from "../../helpers/modal_busca.js";
import { configBuscaProjeto } from "../../helpers/buscas/financeiro.js";

const CHAVE = "cronograma_projeto";
const SITUACOES = { A: "A fazer", E: "Em andamento", I: "Impedida", R: "Em revisão", C: "Concluída", X: "Cancelada" };
const base = () => window.base_url || "";
const toque = () => window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches;

const estado = { projeto: null, visao: "tarefas", escala: "dia", linhaBase: "", critico: false, dados: null, equipe: null, foco: null };
let gantt = null;

function salvar() {
    sessionStorage.setItem(CHAVE, JSON.stringify({ projeto: estado.projeto, visao: estado.visao, escala: estado.escala, linhaBase: estado.linhaBase, critico: estado.critico }));
}

const horas = (min) => {
    const m = Math.round(Number(min) || 0);
    const h = Math.floor(m / 60);
    return m % 60 ? `${h}h${String(m % 60).padStart(2, "0")}` : `${h}h`;
};
const nomeCurto = (n) => String(n || "").trim().split(/\s+/)[0] || "";
const dias = (n) => `${Math.abs(n)} ${Math.abs(n) === 1 ? "dia" : "dias"}`;

// ---------------------------------------------------------------- carregar
async function carregar() {
    if (!estado.projeto) return mostrarVazio("Escolha o projeto para ver o cronograma.");
    const consulta = estado.linhaBase === "" ? "" : `?linha_base=${encodeURIComponent(estado.linhaBase)}`;
    const r = await api_requisicao("GET", `/projeto_cronograma/${estado.projeto}${consulta}`);
    if (!r.ok) {
        if (r.status === 404) {
            estado.projeto = null;
            salvar();
            $("#filtro_projeto_texto").val("");
            return mostrarVazio(r.mensagem || "Projeto não encontrado.");
        }
        avisarErroApi(r, "Não foi possível carregar o cronograma");
        return mostrarVazio("Não foi possível carregar o cronograma.");
    }
    estado.dados = r.dados;
    estado.equipe = null;
    const p = r.dados.projeto;
    $("#filtro_projeto_texto").val(`${p.id} - ${p.nome}`);
    $("#btnPainel").attr("href", `${base()}/project/project_panel?projeto=${p.id}`);
    // Linhas de base: a escolhida (ou a última, que a API usa por padrão)
    const bases = r.dados.linhas_base || [];
    $("#filtro_base").html(`<option value="0">Sem linha de base</option>${bases.map((b) => `<option value="${b.numero}">Linha de base ${b.numero}${b.descricao ? ` - ${escapar(b.descricao)}` : ""} (${dataBr(b.data)})</option>`).join("")}`);
    $("#filtro_base").val(String(r.dados.linha_base || 0));
    $("#btnExcluirBase").toggleClass("disabled", !r.dados.linha_base);
    if (estado.visao === "equipe") await carregarEquipe();
    desenhar(true);
}

async function carregarEquipe() {
    const d = estado.dados;
    const inicio = paraData(paraDia(d.periodo.inicio) - 7);
    const fim = paraData(Math.max(paraDia(d.periodo.fim), paraDia(d.hoje)) + 21);
    const r = await api_requisicao("GET", `/projeto_cronograma/${estado.projeto}/equipe?inicio=${inicio}&fim=${fim}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível calcular a carga da equipe");
        estado.equipe = { pessoas: [], periodo: { inicio, fim } };
        return;
    }
    estado.equipe = r.dados;
}

function mostrarVazio(texto) {
    $("#cr_vazio").text(texto).prop("hidden", false);
    $("#cr_gantt, #cr_legenda, #cr_dica").prop("hidden", true);
    $("#cr_resumo").text("");
}

// ---------------------------------------------------------------- visão Tarefas
function dicaTarefa(t) {
    const partes = [`${t.id} - ${t.titulo}`, `Situação: ${SITUACOES[t.situacao] || t.situacao} · ${Math.round(t.percentual)}% concluído`];
    if (t.inicio_previsto || t.fim_previsto) partes.push(t.tipo === "M" ? `Data: ${dataBr(t.fim_previsto || t.inicio_previsto)}` : `Prazo: ${dataBr(t.inicio_previsto)} a ${dataBr(t.fim_previsto)}`);
    else partes.push("Sem prazo");
    if (t.nome_responsavel) partes.push(`Responsável: ${String(t.nome_responsavel).trim()}`);
    if (t.horas_previstas !== null && t.horas_previstas !== undefined) partes.push(`Horas previstas: ${t.horas_previstas}`);
    if (t.critica) partes.push("No caminho crítico: atrasar esta tarefa atrasa o projeto");
    else if (t.folga !== null && t.folga !== undefined) partes.push(`Folga: ${dias(t.folga)} (pode atrasar isso sem atrasar o projeto)`);
    if (t.base) partes.push(`Linha de base: ${dataBr(t.base.inicio)} a ${dataBr(t.base.fim)}${t.desvio_dias ? ` · desvio ${t.desvio_dias > 0 ? "+" : "−"}${dias(t.desvio_dias)}` : " · no prazo da base"}`);
    if (t.atrasada === "S") partes.push("Atrasada");
    return partes.join("\n");
}

function linhaDaTarefa(t, nivel) {
    const tipo = t.tipo === "M" ? "marco" : t.qtd_subtarefas ? "mae" : "tarefa";
    const fim = t.fim_previsto || (t.tipo === "M" ? t.inicio_previsto : null);
    const inicio = t.tipo === "M" ? fim : t.inicio_previsto || fim;
    const fechada = t.situacao === "C" || t.situacao === "X";
    const desvio = t.desvio_dias ? ` · ${t.desvio_dias > 0 ? "+" : "−"}${Math.abs(t.desvio_dias)}d` : "";
    return {
        id: t.id,
        tipo,
        nivel,
        titulo: t.titulo,
        subtitulo: [nomeCurto(t.nome_responsavel), t.inicio_previsto || t.fim_previsto ? `${dataBr(inicio).slice(0, 5)} a ${dataBr(fim).slice(0, 5)}` : "sem prazo"].filter(Boolean).join(" · "),
        link: `${base()}/project/tasks/view/${t.id}`,
        inicio,
        fim,
        percentual: t.percentual,
        classe: `sit-${t.situacao}${t.atrasada === "S" ? " atrasada" : ""}`,
        critica: !!t.critica,
        base: t.base,
        arrastavel: !!(t.pode_alterar && tipo !== "mae" && !fechada && inicio && fim),
        dica: dicaTarefa(t),
        rotuloBarra: tipo === "marco" ? t.titulo : `${Math.round(t.percentual)}%${nomeCurto(t.nome_responsavel) ? ` · ${nomeCurto(t.nome_responsavel)}` : ""}${desvio}`,
        tarefa: t,
    };
}

/** Árvore atividade → tarefa → subtarefa (a API devolve as tarefas na ordem da árvore). */
function linhasTarefas(d) {
    const raizes = [];
    let atual = null;
    for (const t of d.tarefas) {
        if (!t.pai_id || !atual) {
            atual = { raiz: t, itens: [] };
            raizes.push(atual);
        }
        atual.itens.push(t);
    }
    const comAtividade = d.atividades && d.atividades.length;
    if (!comAtividade) return raizes.flatMap((g) => g.itens.map((t) => linhaDaTarefa(t, Math.max(0, (Number(t.nivel) || 1) - 1))));
    const grupos = new Map();
    for (const g of raizes) {
        const chave = Number(g.raiz.atividade_id) || 0;
        if (!grupos.has(chave)) grupos.set(chave, []);
        grupos.get(chave).push(...g.itens);
    }
    const ordem = [...d.atividades.map((a) => a.id), 0].filter((id) => grupos.has(id));
    const linhas = [];
    for (const id of ordem) {
        const itens = grupos.get(id);
        const datas = itens.flatMap((t) => [t.inicio_previsto, t.fim_previsto]).filter(Boolean).sort();
        const nome = id ? (d.atividades.find((a) => a.id === id) || {}).nome : "Sem atividade";
        linhas.push({ id: `atividade-${id}`, tipo: "grupo", nivel: 0, titulo: nome, subtitulo: `${itens.length} ${itens.length === 1 ? "tarefa" : "tarefas"}`, inicio: datas[0] || null, fim: datas[datas.length - 1] || null, dica: nome });
        linhas.push(...itens.map((t) => linhaDaTarefa(t, Number(t.nivel) || 1)));
    }
    return linhas;
}

function resumoTarefas(d) {
    const folhas = d.tarefas.filter((t) => !t.qtd_subtarefas);
    const fins = d.tarefas.map((t) => t.fim_previsto).filter(Boolean).sort();
    const basesFim = d.tarefas.map((t) => t.base && t.base.fim).filter(Boolean).sort();
    const fim = fins[fins.length - 1];
    const partes = [`${d.tarefas.length} ${d.tarefas.length === 1 ? "tarefa" : "tarefas"}`];
    if (fim) partes.push(`término previsto ${dataBr(fim)}`);
    if (fim && basesFim.length) {
        const desvio = paraDia(fim) - paraDia(basesFim[basesFim.length - 1]);
        partes.push(desvio ? `${desvio > 0 ? "atrasado" : "adiantado"} ${dias(desvio)} em relação à linha de base ${d.linha_base}` : `no prazo da linha de base ${d.linha_base}`);
    }
    const criticas = folhas.filter((t) => t.critica).length;
    if (criticas) partes.push(`${criticas} no caminho crítico`);
    const atrasadas = folhas.filter((t) => t.atrasada === "S").length;
    if (atrasadas) partes.push(`${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}`);
    return partes.join(" · ");
}

// ---------------------------------------------------------------- visão Equipe
function classeCarga(dia) {
    if (dia.capacidade <= 0) return dia.carga > 0 ? "sobre" : dia.motivo ? "ausente" : "vazio";
    const taxa = dia.carga / dia.capacidade;
    return taxa > 1 ? "sobre" : taxa > 0.8 ? "cheio" : "livre";
}

function linhasEquipe(d, eq) {
    const porId = new Map(d.tarefas.map((t) => [Number(t.id), t]));
    const linhas = [];
    for (const p of eq.pessoas) {
        const barras = p.tarefas.map((x) => {
            const t = porId.get(Number(x.id));
            if (!t) return null;
            const fim = t.fim_previsto || t.inicio_previsto;
            return {
                id: t.id,
                titulo: t.titulo,
                inicio: t.inicio_previsto || fim,
                fim,
                classe: `sit-${t.situacao}${t.atrasada === "S" ? " atrasada" : ""}`,
                dica: `${t.id} - ${t.titulo}\n${x.papel === "R" ? "Responsável" : "Auxiliar"}${x.horas !== null && x.horas !== undefined ? ` · ${x.horas}h previstas para a pessoa${x.faltam !== undefined ? ` · faltam ${horas(x.faltam * 60)}${x.atrasada ? " (atrasada: em hoje)" : ""}` : ""}` : " · sem horas previstas"}\n${dataBr(t.inicio_previsto)} a ${dataBr(t.fim_previsto)} · ${SITUACOES[t.situacao] || ""}`,
                tarefa: t,
            };
        }).filter((b) => b && b.inicio);
        const sobre = p.dias.filter((x) => x.capacidade > 0 ? x.carga > x.capacidade : x.carga > 0).length;
        linhas.push({ id: `pessoa-${p.codigo}`, tipo: "pessoa", nivel: 0, titulo: p.nome, subtitulo: `${p.tarefas.length} ${p.tarefas.length === 1 ? "tarefa" : "tarefas"}${sobre ? ` · ${sobre} ${sobre === 1 ? "dia" : "dias"} acima da capacidade` : ""}`, barras, link: `${base()}/project/capacity/create?colaborador=${p.codigo}`, dica: p.nome });
        linhas.push({
            id: `carga-${p.codigo}`,
            tipo: "carga",
            nivel: 1,
            titulo: "Carga / capacidade",
            dias: p.dias.map((x) => {
                const classe = classeCarga(x);
                const pct = x.capacidade > 0 ? Math.round((x.carga / x.capacidade) * 100) : null;
                const linhasDica = [dataBr(x.data)];
                if (x.motivo) linhasDica.push(x.motivo);
                linhasDica.push(`Capacidade: ${horas(x.capacidade)}${x.jornada && x.jornada !== x.capacidade ? ` (jornada ${horas(x.jornada)})` : ""}`);
                linhasDica.push(`Carga (horas que faltam): ${horas(x.carga)}${pct !== null ? ` (${pct}%)` : ""}`);
                if (x.carga) linhasDica.push(`Neste projeto: ${horas(x.carga_projeto)}${x.outros_projetos ? ` · em mais ${x.outros_projetos} ${x.outros_projetos === 1 ? "projeto" : "projetos"}: ${horas(x.carga - x.carga_projeto)}` : ""}`);
                return { data: x.data, classe, dica: linhasDica.join("\n"), texto: x.carga ? (pct !== null ? String(pct) : "!") : "" };
            }),
        });
    }
    return linhas;
}

function resumoEquipe(eq) {
    const n = eq.pessoas.length;
    const sobre = eq.pessoas.filter((p) => p.dias.some((x) => (x.capacidade > 0 ? x.carga > x.capacidade : x.carga > 0))).length;
    return `${n} ${n === 1 ? "pessoa" : "pessoas"} na equipe${sobre ? ` · ${sobre} com dias acima da capacidade` : ""} · ${dataBr(eq.periodo.inicio)} a ${dataBr(eq.periodo.fim)}`;
}

// ---------------------------------------------------------------- desenhar
function legenda() {
    const cor = (c, t) => `<span><i class="cor" style="background:${c}"></i>${t}</span>`;
    if (estado.visao === "equipe") {
        return [cor("#c6ecd2", "Até 80% da capacidade"), cor("#fbe3a6", "De 80% a 100%"), cor("#f5b5b0", "Acima da capacidade"), cor("#d9dee4", "Ausência, férias ou feriado"),
            "<span>O número no quadro é a carga do dia em % da capacidade: as horas que faltam das tarefas de todos os projetos (previstas menos apontadas), de hoje até o prazo</span>"].join("");
    }
    return [cor("#c9d6e2", "A fazer"), cor("#8fb8de", "Em andamento"), cor("#f5c26b", "Impedida"), cor("#c3b5e8", "Em revisão"), cor("#a7dcb5", "Concluída"),
        `<span><i class="cor" style="background:#fff;border:2px solid #b42318"></i>Caminho crítico</span>`, cor("#9aa5b1", "Linha de base (barra fina)"),
        `<span><i class="fas fa-gem" style="color:#375265"></i>Marco</span>`, cor("rgba(214,69,69,.25)", "Feriado"), `<span><i class="cor" style="background:#d64545;width:2px"></i>Hoje</span>`].join("");
}

function desenhar(rolar = false) {
    const d = estado.dados;
    if (!d) return;
    $("#cr_vazio").prop("hidden", true);
    $("#cr_gantt, #cr_legenda").prop("hidden", false);
    $(".cr-so-tarefas").toggle(estado.visao === "tarefas");
    $("#btnCritico").toggleClass("active", estado.critico).attr("aria-pressed", estado.critico ? "true" : "false");
    let linhas;
    let periodo = d.periodo;
    if (estado.visao === "equipe") {
        const eq = estado.equipe || { pessoas: [], periodo: d.periodo };
        linhas = linhasEquipe(d, eq);
        periodo = eq.periodo;
        $("#cr_resumo").text(resumoEquipe(eq));
        $("#cr_dica").prop("hidden", false).text(eq.pessoas.length
            ? "Cada pessoa tem as tarefas dela neste projeto e, embaixo, a carga de cada dia somando todos os projetos (passe o mouse para ver as horas). A carga são as horas que faltam de cada tarefa (previstas menos apontadas), espalhadas de hoje até o prazo; os dias que já passaram ficam sem carga e a tarefa atrasada cai em hoje. A capacidade vem da jornada e das ausências em Horas > Capacidade da equipe, das férias e dos feriados."
            : "Ninguém está nas tarefas deste projeto ainda: escolha o responsável e os auxiliares nas tarefas.");
    } else {
        linhas = linhasTarefas(d);
        $("#cr_resumo").text(resumoTarefas(d));
        let dica = "";
        if (!d.tarefas.length) dica = "O projeto ainda não tem tarefas. Cadastre em Tarefas > Tarefas dos projetos.";
        else if (toque()) dica = "No celular o cronograma é só para consulta: para mudar prazos, abra a tarefa ou use o computador.";
        else if (!d.permissoes.alterar) dica = "Você pode consultar o cronograma. Para mudar prazos arrastando as barras é preciso a permissão de alterar tarefas de projeto (1045.03).";
        else dica = "Arraste a barra para mudar as datas ou a ponta direita para mudar só o fim. Antes de gravar aparece a prévia, com as tarefas seguintes que serão empurradas.";
        $("#cr_dica").prop("hidden", !dica).text(dica);
    }
    const dependencias = estado.visao === "tarefas" ? d.dependencias.map((x) => {
        const a = d.tarefas.find((t) => Number(t.id) === Number(x.predecessora_id));
        const b = d.tarefas.find((t) => Number(t.id) === Number(x.tarefa_id));
        return { de: x.predecessora_id, para: x.tarefa_id, tipo: x.tipo, critica: !!(a && b && a.critica && b.critica) };
    }) : [];
    gantt.desenhar({
        linhas,
        dependencias,
        periodo,
        hoje: d.hoje,
        feriados: d.feriados,
        escala: estado.escala,
        mostrarBase: estado.visao === "tarefas" && !!d.linha_base,
        mostrarCritico: estado.visao === "tarefas" && estado.critico,
        tituloColuna: estado.visao === "equipe" ? "Pessoa" : "Tarefa",
    });
    $("#cr_legenda").html(legenda());
    if (rolar) {
        const foco = estado.foco && d.tarefas.find((t) => Number(t.id) === Number(estado.foco));
        gantt.rolarPara(foco ? foco.inicio_previsto || foco.fim_previsto : null);
        estado.foco = null;
    }
}

// ---------------------------------------------------------------- arrastar: prévia e gravação
function tabelaPrevia(r) {
    const papel = { movida: "Arrastada", sucessora: "Empurrada", mae: "Tarefa-mãe (recalculada)" };
    const periodo = (a, b) => (a || b ? `${dataBr(a)} a ${dataBr(b)}` : "sem prazo");
    const linhas = r.alteracoes.map((a) => `<tr>
        <td>${escapar(`${a.id} - ${a.titulo}`)}<div class="small text-muted">${papel[a.papel] || a.papel}${a.motivo && a.papel !== "movida" ? ` · ${escapar(a.motivo)}` : ""}</div></td>
        <td><span class="antes">${periodo(a.inicio_antes, a.fim_antes)}</span><br>${periodo(a.inicio, a.fim)}</td>
        <td class="dias">${a.dias ? `${a.dias > 0 ? "+" : "−"}${dias(a.dias)}` : ""}</td></tr>`).join("");
    const avisos = (r.avisos || []).map((a) => `<div class="alert alert-warning py-1 px-2 small mb-2">${escapar(a)}</div>`).join("");
    return `${avisos}<div style="max-height:45vh;overflow:auto"><table class="gantt-previa"><thead><tr><th>Tarefa</th><th>Prazo</th><th>Mudança</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
}

async function aoMover(linha, inicio, fim) {
    const t = linha.tarefa;
    if (!t) return false;
    const pedido = { tarefa_id: t.id, inicio: t.tipo === "M" ? null : inicio, fim };
    const sim = await api_requisicao("POST", `/projeto_cronograma/${estado.projeto}/simular`, pedido);
    if (!sim.ok) {
        avisarErroApi(sim, "Não foi possível mudar o prazo");
        return false;
    }
    const r = sim.dados;
    if (!r.alteracoes || !r.alteracoes.length) return false;
    if (r.bloqueadas && r.bloqueadas.length) {
        await Swal.fire({
            icon: "warning",
            title: "Nada foi alterado",
            width: 720,
            html: `<p class="text-left">A mudança desloca tarefas que você não pode alterar, e o cronograma muda tudo ou nada:</p>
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
        title: empurradas ? `Mudar o prazo e empurrar ${empurradas} ${empurradas === 1 ? "tarefa" : "tarefas"}?` : "Mudar o prazo?",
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
    const ap = await api_requisicao("POST", `/projeto_cronograma/${estado.projeto}/aplicar`, { ...pedido, versao: t.versao, previa });
    if (!ap.ok) {
        await avisarErroApi(ap, "Não foi possível gravar o prazo");
        if (ap.status === 409) await carregar();
        return false;
    }
    toastr.success(ap.mensagem || "Prazo alterado.");
    estado.foco = t.id;
    const x = document.querySelector("#cr_gantt .gantt");
    const posicao = x ? { left: x.scrollLeft, top: x.scrollTop } : null;
    await carregar();
    const y = document.querySelector("#cr_gantt .gantt");
    if (posicao && y) { y.scrollLeft = posicao.left; y.scrollTop = posicao.top; }
    return true;
}

function aoClicar(linha, barra) {
    const t = (barra && barra.tarefa) || linha.tarefa;
    if (!t) return;
    Swal.fire({
        title: escapar(`${t.id} - ${t.titulo}`),
        html: `<div class="text-left small" style="white-space:pre-line">${escapar(dicaTarefa(t).split("\n").slice(1).join("\n"))}</div>`,
        showCancelButton: true,
        confirmButtonColor: "#375265",
        confirmButtonText: "Abrir tarefa",
        cancelButtonText: "Fechar",
        reverseButtons: true,
    }).then((r) => { if (r.isConfirmed) location.href = `${base()}/project/tasks/view/${t.id}`; });
}

// ---------------------------------------------------------------- linha de base
async function gravarLinhaBase() {
    if (!estado.projeto) return;
    const { value: descricao, isConfirmed } = await Swal.fire({
        title: "Gravar linha de base",
        html: '<p class="small text-left mb-2">Guarda os prazos de hoje de todas as tarefas, para comparar depois com o que mudar. Cada gravação ganha um número; as anteriores continuam disponíveis.</p>',
        input: "text",
        inputLabel: "Descrição (opcional)",
        inputPlaceholder: "Ex.: aprovada com o cliente",
        inputAttributes: { maxlength: 200 },
        showCancelButton: true,
        confirmButtonColor: "#375265",
        confirmButtonText: "Gravar",
        cancelButtonText: "Cancelar",
        reverseButtons: true,
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("POST", `/projeto_cronograma/${estado.projeto}/linha_base`, { descricao: descricao || "" });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a linha de base");
    toastr.success(r.mensagem || "Linha de base gravada.");
    estado.linhaBase = String(r.dados.numero);
    salvar();
    carregar();
}

async function excluirLinhaBase() {
    const numero = estado.dados && estado.dados.linha_base;
    if (!numero) return Swal.fire({ icon: "info", title: "Escolha a linha de base", text: "Escolha em \"Comparar com\" a linha de base que quer excluir.", confirmButtonColor: "#375265" });
    const conf = await Swal.fire({
        icon: "warning",
        title: `Excluir a linha de base ${numero}?`,
        text: "Os prazos guardados nela deixam de existir. As tarefas não mudam.",
        showCancelButton: true,
        confirmButtonColor: "#d64545",
        confirmButtonText: "Excluir",
        cancelButtonText: "Cancelar",
        reverseButtons: true,
        focusCancel: true,
    });
    if (!conf.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/projeto_cronograma/${estado.projeto}/linha_base/${numero}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a linha de base");
    toastr.success(r.mensagem || "Linha de base excluída.");
    estado.linhaBase = "";
    salvar();
    carregar();
}

// ---------------------------------------------------------------- início
function escolherProjeto(id) {
    estado.projeto = Number(id) || null;
    estado.linhaBase = "";
    salvar();
    carregar();
}

$(async function () {
    gantt = criarGantt(document.getElementById("cr_gantt"), { aoMover, aoClicar });
    let salvos = {};
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { salvos = {}; }
    let inicial = {};
    try { inicial = JSON.parse(document.getElementById("cr_tela").dataset.inicial || "{}") || {}; } catch (e) { inicial = {}; }
    estado.projeto = Number(salvos.projeto) || null;
    if (["tarefas", "equipe"].includes(salvos.visao)) estado.visao = salvos.visao;
    if (["dia", "semana", "mes"].includes(salvos.escala)) estado.escala = salvos.escala;
    estado.critico = !!salvos.critico;
    estado.linhaBase = /^\d+$/.test(String(salvos.linhaBase || "")) ? String(salvos.linhaBase) : "";
    // Abrir direto (?projeto=ID&visao=equipe&tarefa=ID) vale mais que o que ficou salvo
    if (inicial.projeto) {
        if (Number(inicial.projeto) !== estado.projeto) estado.linhaBase = "";
        estado.projeto = Number(inicial.projeto);
        estado.visao = inicial.visao || "tarefas";
        estado.foco = inicial.tarefa || null;
    }
    if (toque() && !salvos.escala) estado.escala = "semana";
    $("#filtro_visao").val(estado.visao);
    $("#filtro_escala").val(estado.escala);

    $("#btnBuscarProjeto, #filtro_projeto_texto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Escolher o projeto", filtros: true }),
        aoSelecionar: (r) => escolherProjeto(r.id_projeto),
    }));
    $("#filtro_visao").on("change", async function () {
        estado.visao = this.value === "equipe" ? "equipe" : "tarefas";
        salvar();
        if (estado.visao === "equipe" && estado.dados && !estado.equipe) await carregarEquipe();
        desenhar(true);
    });
    $("#filtro_escala").on("change", function () {
        estado.escala = ["dia", "semana", "mes"].includes(this.value) ? this.value : "dia";
        salvar();
        desenhar(true);
    });
    $("#filtro_base").on("change", function () {
        estado.linhaBase = String(this.value);
        salvar();
        carregar();
    });
    $("#btnCritico").on("click", () => {
        estado.critico = !estado.critico;
        salvar();
        desenhar();
    });
    $("#btnHoje").on("click", () => gantt.rolarPara());
    $("#btnPainel").on("click", (e) => { if (!estado.projeto) { e.preventDefault(); toastr.info("Escolha o projeto primeiro."); } });
    $("#btnGravarBase").on("click", (e) => { e.preventDefault(); gravarLinhaBase(); });
    $("#btnExcluirBase").on("click", (e) => { e.preventDefault(); excluirLinhaBase(); });
    $(".cr-exportar").on("click", function (e) {
        e.preventDefault();
        if (!estado.projeto) return toastr.info("Escolha o projeto primeiro.");
        const consulta = new URLSearchParams({ projeto: estado.projeto });
        if (estado.dados && estado.dados.linha_base) consulta.set("linha_base", estado.dados.linha_base);
        else consulta.set("linha_base", "0");
        location.href = `${base()}/project/schedule/exportar/${this.dataset.formato}?${consulta}`;
    });
    carregar();
});
