import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, itensMenu } from "../../../helpers/acoes_registro.js";

/*
 * Peças comuns das telas de tarefas (listagem, prévia e formulário): nomes e selos de situação e prioridade,
 * barra de % concluído, o menu "Mais ações" e as ações rápidas de situação (PUT /projeto_tarefa/:id/situacao).
 */

export const SITUACOES = {
    A: { texto: "A fazer", cor: "secondary", icone: "fa-circle" },
    E: { texto: "Em andamento", cor: "info", icone: "fa-play-circle" },
    I: { texto: "Impedida", cor: "warning", icone: "fa-hand-paper" },
    R: { texto: "Em revisão", cor: "primary", icone: "fa-search" },
    C: { texto: "Concluída", cor: "success", icone: "fa-check-circle" },
    X: { texto: "Cancelada", cor: "dark", icone: "fa-ban" },
};
export const PRIORIDADES = {
    1: { texto: "Baixa", cor: "light border" },
    2: { texto: "Normal", cor: "secondary" },
    3: { texto: "Alta", cor: "warning" },
    4: { texto: "Urgente", cor: "danger" },
};
export const TIPOS_DEPENDENCIA = {
    TI: "Término → início",
    II: "Início → início",
    TT: "Término → término",
    IT: "Início → término",
};

/*
 * Donos da tarefa que não é de projeto (crm_tipo): oportunidade e lead do CRM, recebimento e pagamento do Financeiro.
 * A permissão é a do dono (conferida pela API em pode_alterar), não a 1045.
 */
export const DONOS = {
    O: { nome: "Oportunidade", daDo: "da oportunidade", abrir: "Abrir a oportunidade", so: "só oportunidades", icone: "fa-handshake", regra: "é preciso poder alterar a oportunidade (190.03)", liberar: "Alterar Registro (190.03) em CRM Lista de Oportunidades" },
    L: { nome: "Lead", daDo: "do lead", abrir: "Abrir o lead", so: "só leads", icone: "fa-handshake", regra: "é preciso poder alterar o lead (191.03)", liberar: "Alterar Registro (191.03) em CRM Lista de Leads" },
    R: { nome: "Recebimento", daDo: "do recebimento", abrir: "Abrir o recebimento", so: "só recebimentos", icone: "fa-hand-holding-usd", regra: "é preciso a permissão Adicionar Tarefa (102.28)", liberar: "Adicionar Tarefa (102.28) em Recebimentos" },
    G: { nome: "Pagamento", daDo: "do pagamento", abrir: "Abrir o pagamento", so: "só pagamentos", icone: "fa-file-invoice-dollar", regra: "é preciso a permissão Adicionar Tarefa (115.19)", liberar: "Adicionar Tarefa (115.19) em Pagamentos" },
};
export const donoDe = (tipo) => DONOS[tipo] || DONOS.O;
/** Para onde voltar depois de salvar ou cancelar: só o registro dono (conferido também no controller). */
export const caminhoDeVolta = (v) => (/^(crm\/[a-z_]+|financial\/(receipts|payments))\/view\/\d+$/.test(String(v || "")) ? String(v) : "");

export const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const hojeIso = () => new Date().toLocaleDateString("sv-SE");
export const horas = (v) => (v === null || v === undefined || v === "" ? "" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`);

export function seloSituacao(s) {
    const x = SITUACOES[s] || SITUACOES.A;
    return `<span class="badge badge-${x.cor}">${x.texto}</span>`;
}
export function seloPrioridade(p) {
    const x = PRIORIDADES[Number(p)] || PRIORIDADES[2];
    return Number(p) === 2 ? `<span class="grid-subtitulo">${x.texto}</span>` : `<span class="badge badge-${x.cor}">${x.texto}</span>`;
}
export function barraPercentual(v) {
    const n = Math.round(Math.min(Math.max(Number(v) || 0, 0), 100));
    return `<div class="d-flex align-items-center" style="gap:.4rem;min-width:90px" title="${n}% concluído">
        <div class="progress flex-grow-1" style="height:6px"><div class="progress-bar bg-${n >= 100 ? "success" : "info"}" style="width:${n}%"></div></div>
        <small class="grid-numero">${n}%</small></div>`;
}
/** Selos de alerta: atrasada (dias), aguardando predecessora. */
export function selosAlerta(t) {
    const selos = [];
    if (t.atrasada === "S") selos.push(`<span class="badge badge-danger" title="Fim previsto vencido">${Number(t.dias_atraso) > 0 ? `${t.dias_atraso} ${Number(t.dias_atraso) === 1 ? "dia" : "dias"} de atraso` : "Atrasada"}</span>`);
    if (t.aguardando === "S") selos.push('<span class="badge badge-light border" title="Uma tarefa que vem antes ainda não terminou"><i class="fas fa-hourglass-half mr-1"></i>Aguardando</span>');
    return selos.join(" ");
}

// ------------------------------------------------------------------------------------------------
// Mais ações
// ------------------------------------------------------------------------------------------------

/**
 * Itens do menu "Mais ações" de uma tarefa (t: linha da listagem ou tarefa lida). Situação: só as mudanças que fazem
 * sentido a partir da atual; concluir e cancelar ficam indisponíveis para quem não pode (o auxiliar).
 */
export function itensMenuTarefa(t) {
    const s = t.situacao;
    // Tarefa do CRM ou de título: a permissão é a do dono (conferida pela API em pode_alterar), não a 1045
    const crm = !!t.crm_tipo;
    const perm = (p) => (crm ? undefined : p);
    const podeConcluir = t.pode_concluir !== false && t.pode_concluir !== 0;
    const podeAlterar = t.pode_alterar !== false && t.pode_alterar !== 0;
    const semDireito = podeAlterar ? null : crm
        ? `Para alterar as tarefas ${donoDe(t.crm_tipo).daDo} ${donoDe(t.crm_tipo).regra}.`
        : "Você só altera tarefas em que é o responsável, auxiliar ou quem criou, ou dos projetos de que é o responsável.";
    // Título: o responsável muda a situação da tarefa mesmo sem poder alterá-la (pode_situacao da API)
    const podeSituacao = t.pode_situacao === undefined ? podeAlterar : !!t.pode_situacao;
    const naoMuda = podeSituacao ? null : semDireito;
    const naoConclui = podeConcluir ? naoMuda : crm ? semDireito : "Só o responsável, quem criou a tarefa ou o responsável do projeto conclui ou cancela.";
    const abertasFilhas = Number(t.qtd_subtarefas_abertas) > 0 ? `Ainda há ${t.qtd_subtarefas_abertas} subtarefa(s) aberta(s).` : null;
    const situacao = [];
    if (["A", "I", "R"].includes(s)) situacao.push(["situacao-E", "fa-play", s === "A" ? "Iniciar" : "Voltar para em andamento", { permissao: perm("alterar"), indisponivel: naoMuda }]);
    if (["A", "E"].includes(s)) situacao.push(["situacao-I", "fa-hand-paper", "Marcar como impedida", { permissao: perm("alterar"), indisponivel: naoMuda }]);
    if (s === "E") situacao.push(["situacao-R", "fa-search", "Enviar para revisão", { permissao: perm("alterar"), indisponivel: naoMuda }]);
    if (["A", "E", "I", "R"].includes(s)) situacao.push(["situacao-C", "fa-check", "Concluir", { permissao: perm("alterar"), indisponivel: naoConclui || abertasFilhas }]);
    if (["C", "X"].includes(s)) situacao.push(["situacao-A", "fa-undo", "Reabrir", { permissao: perm("alterar"), indisponivel: naoConclui }]);
    if (["A", "E", "I", "R"].includes(s)) situacao.push(["situacao-X", "fa-ban", "Cancelar a tarefa", { permissao: perm("alterar"), indisponivel: naoConclui }]);

    const estrutura = [
        ["subtarefa", "fa-level-down-alt", "Nova subtarefa", {
            permissao: perm("novo"),
            indisponivel: t.tipo === "M" ? "Um marco não tem subtarefas." : Number(t.nivel) >= 3 ? "Limite de 3 níveis: esta já é uma subtarefa de subtarefa." : crm && !podeAlterar ? semDireito : null,
        }],
        ["subir", "fa-arrow-up", "Subir na lista", { permissao: perm("alterar"), indisponivel: semDireito }],
        ["descer", "fa-arrow-down", "Descer na lista", { permissao: perm("alterar"), indisponivel: semDireito }],
    ];
    const projeto = [
        ["tarefas-projeto", "fa-stream", "Tarefas deste projeto"],
        ["nova-tarefa-projeto", "fa-plus", "Nova tarefa neste projeto", { permissao: "novo" }],
        ["cronograma", "fa-project-diagram", "Ver no cronograma (Gantt)"],
        ["painel", "fa-chart-line", "Painel do projeto", { permissao: "projeto" }],
        ["abrir-projeto", "fa-hard-hat", "Abrir o cadastro do projeto", { permissao: "projeto" }],
    ];
    if (crm) {
        const dono = donoDe(t.crm_tipo);
        const origem = [["abrir-oportunidade", dono.icone, dono.abrir]];
        return itensMenu([["Situação", situacao], ["Estrutura", estrutura], [dono.nome, origem]], { atributo: "acao-tarefa", codigo: t.id });
    }
    return itensMenu([["Situação", situacao], ["Estrutura", estrutura], ["Projeto", projeto]], { atributo: "acao-tarefa", codigo: t.id });
}

/**
 * Grava pela API (gravar(extras) → resultado de api_requisicao) e, quando a tarefa do CRM pede a observação de
 * encerramento para ser concluída (422 observacao_conclusao, parâmetro "Encerrar tarefa do CRM sem observação" = Não),
 * pede o texto e grava de novo. Devolve o resultado da última tentativa (cancelado: true quando o usuário desistiu).
 */
export async function gravarComEncerramento(gravar) {
    let r = await gravar({});
    while (!r.ok && r.status === 422 && r.dados && r.dados.codigo === "observacao_conclusao") {
        const p = await Swal.fire({
            title: "Observação de encerramento",
            html: `<p class="text-muted small mb-2">${escapar(r.mensagem || "Informe a observação para concluir a tarefa.")}</p>`,
            input: "textarea", inputPlaceholder: "O que foi feito ou o resultado do contato", inputAttributes: { maxlength: 5000, "aria-label": "Observação de encerramento" },
            showCancelButton: true, confirmButtonText: "Concluir a tarefa", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            inputValidator: (v) => (String(v || "").trim() ? undefined : "Informe a observação de encerramento."),
        });
        if (!p.isConfirmed) return { ...r, cancelado: true };
        r = await gravar({ observacao_conclusao: String(p.value).trim() });
    }
    return r;
}

/** Muda a situação pela API; devolve a tarefa gravada ou null (o aviso já foi mostrado). */
export async function mudarSituacao(id, situacao, versao) {
    const r = await gravarComEncerramento((extras) => api_requisicao("PUT", `/projeto_tarefa/${encodeURIComponent(id)}/situacao`, { situacao, versao, ...extras }));
    if (r.cancelado) return null;
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível mudar a situação");
        return null;
    }
    toastr["success"](`Situação: ${SITUACOES[situacao].texto.toLowerCase()}.`, `Tarefa ${id}`);
    return r.dados;
}

/**
 * Liga os cliques do menu "Mais ações" (grid e prévia). buscar(id) devolve a tarefa (linha ou prévia) com
 * projeto_id e versao; aoMudar() recarrega a grid/prévia depois de uma mudança.
 */
export function ligarMenuTarefa({ buscar, aoMudar }) {
    $(document).on("click", "[data-acao-tarefa]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-tarefa"));
        const id = $(this).data("codigo");
        const t = buscar(id) || {};
        const projeto = t.projeto_id;
        if (acao.startsWith("situacao-")) {
            const nova = acao.slice(9);
            if (nova === "X") {
                const ok = await Swal.fire({ icon: "question", title: "Cancelar a tarefa?", text: "A tarefa fica na lista como cancelada e não entra no % concluído.", showCancelButton: true, confirmButtonText: "Cancelar a tarefa", cancelButtonText: "Voltar" });
                if (!ok.isConfirmed) return;
            }
            if (await mudarSituacao(id, nova, t.versao)) aoMudar();
        } else if (acao === "subir" || acao === "descer") {
            const r = await api_requisicao("PUT", `/projeto_tarefa/${encodeURIComponent(id)}/mover`, { direcao: acao === "subir" ? "cima" : "baixo" });
            if (!r.ok) return avisarErroApi(r, "Não foi possível mudar a ordem");
            aoMudar();
        } else if (acao === "subtarefa") location.href = `${base()}/project/tasks/create?pai=${encodeURIComponent(id)}`;
        else if (acao === "tarefas-projeto") location.href = `${base()}/project/tasks?projeto=${encodeURIComponent(projeto)}`;
        else if (acao === "nova-tarefa-projeto") location.href = `${base()}/project/tasks/create?projeto=${encodeURIComponent(projeto)}`;
        else if (acao === "cronograma") location.href = `${base()}/project/schedule?projeto=${encodeURIComponent(projeto)}&tarefa=${encodeURIComponent(id)}`;
        else if (acao === "painel") location.href = `${base()}/project/project_panel?projeto=${encodeURIComponent(projeto)}`;
        else if (acao === "abrir-oportunidade" && t.crm_link) location.href = `${base()}/${t.crm_link}`;
        else if (acao === "abrir-projeto") location.href = `${base()}/project/projects/view/${encodeURIComponent(projeto)}`;
    });
}

export { escapar };
