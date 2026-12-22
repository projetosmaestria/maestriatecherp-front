import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, escapar as esc, dataBr, base } from "../../helpers/acoes_registro.js";
import { buscarAlunoTurma, textoAlunoTurma } from "../../helpers/buscas/aluno_turma.js";
import { frequenciaContrato } from "../presencas/frequencia.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Pedagogia > Turmas > Transferências (1062; desktop u_transferenciaturma, u_consultatransferencias): o formulário da
 * transferência (app/Views/pedagogia/cadastros/campos/transferencias.php), a prévia da listagem, o menu Mais ações, o
 * desenho das colunas e o termo de transferência. Decisões de 22/12/2026:
 *
 *   O aluno vem da busca compartilhada (helpers/buscas/aluno_turma.js); em mais de uma turma, escolhe-se a origem.
 *   Destino: mesmo curso e pacote, aceitando matrícula e não encerrada (inclusive as que vão começar), em cartões com
 *   os horários, a última aula e os alunos; turma lotada pede confirmação (409 precisa_confirmar, form.js).
 *   Data escolhida (padrão hoje): nem futura, nem antes da entrada na origem ou do início da turma de destino.
 *   Observação obrigatória (até 5.000), a única coisa que muda depois (1062.03). Desfazer (1062.04) só enquanto o
 *   aluno não tem chamada, nota nem reposição na turma de destino.
 * API: /turma_transferencia (GET /contratos, /origens, /destinos, /:id/resumo, /:id/termo), que confere tudo de novo.
 */

const API = "/turma_transferencia";
const vazio = '<span class="grid-subtitulo">—</span>';
const qtd = (n, um, varios) => `${Number(n || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const SITUACOES_DESTINO = {
    ATIVO: ["Na turma", "badge-success"],
    TRANSFERIDO: ["Transferido de novo", "badge-warning"],
    REMOVIDO: ["Removido da turma", "badge-secondary"],
    FORA: ["Fora da turma", "badge-secondary"],
};
const seloDestino = (s) => (SITUACOES_DESTINO[s] ? `<span class="badge ${SITUACOES_DESTINO[s][1]}">${SITUACOES_DESTINO[s][0]}</span>` : "");

// Status do contrato com a cor do cadastro de status (cor do Delphi: inteiro BGR)
function seloStatus(texto, cor) {
    if (!texto) return "";
    const c = Number(cor) || 0;
    const hex = c > 0 && c !== 16777215 ? `#${[c & 255, (c >> 8) & 255, (c >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join("")}` : "";
    return `<span class="badge badge-light border">${hex ? `<i class="fas fa-circle mr-1" style="color:${hex};font-size:.6em;vertical-align:middle"></i>` : ""}${esc(texto)}</span>`;
}

const listaHorarios = (horarios) => (horarios && horarios.length
    ? horarios.map((h) => `<div>${esc(h.nome_dia)} ${esc(h.inicio)}–${esc(h.fim)}${h.professor || h.sala ? ` <span class="grid-subtitulo">${esc([h.professor, h.sala].filter(Boolean).join(" · "))}</span>` : ""}</div>`).join("")
    : '<span class="grid-subtitulo">Sem horários cadastrados</span>');
const ultimaAula = (a) => (a ? `${esc(a.descricao || "Aula")} em ${dataBr(a.data)}` : "Nenhuma aula dada ainda");

// ---------------------------------------------------------------- formulário

const estado = { modo: "create", contrato: null, nome: "", origens: [], destinos: [], marcarAlterado: () => {} };
let temporizador = null;

function origemEscolhida() {
    return estado.origens.find((o) => String(o.controle) === String($("#origem").val())) || null;
}

function desenharOrigem() {
    const o = origemEscolhida();
    if (!o) {
        $("#info_origem").empty();
        return;
    }
    $("#info_origem").html(`<div class="border rounded p-2 small">
        <div class="d-flex flex-wrap" style="gap:.25rem 1.5rem">
            <div><span class="text-muted">Curso</span> ${esc(o.nome_curso)}${o.nome_pacote ? ` · ${esc(o.nome_pacote)}` : ""}</div>
            <div><span class="text-muted">Entrada do aluno</span> ${o.entrada ? dataBr(o.entrada) : "—"}</div>
            <div><span class="text-muted">Última aula da turma</span> ${ultimaAula(o.ultima_aula)}</div>
        </div>
        <div class="mt-1"><span class="text-muted">Horários</span> ${listaHorarios(o.horarios)}</div></div>`);
}

function cartaoDestino(t) {
    const selos = [];
    if (t.lotada === "S") selos.push('<span class="badge badge-danger">Lotada</span>');
    if (t.iniciada !== "S" && t.inicio) selos.push(`<span class="badge badge-info">Começa em ${dataBr(t.inicio)}</span>`);
    if (t.no_status_inicio === "S") selos.push(`<span class="badge badge-light border">${esc(t.nome_status || "Status inicial")}</span>`);
    const capacidade = Number(t.capacidade) ? `${Number(t.alunos) || 0} de ${t.capacidade} alunos` : qtd(t.alunos, "aluno", "alunos");
    const diferenca = t.diferenca_aulas === null || t.diferenca_aulas === undefined ? ""
        : Number(t.diferenca_aulas) === 0 ? "no mesmo ponto da origem"
            : `${qtd(Math.abs(t.diferenca_aulas), "aula", "aulas")} ${Number(t.diferenca_aulas) > 0 ? "à frente" : "atrás"} da origem`;
    return `<label class="d-block border rounded p-2 mb-2 transf-destino" style="cursor:pointer" for="destino_${esc(t.codigo)}">
        <div class="d-flex align-items-start" style="gap:.5rem">
            <input type="radio" name="destino" class="mt-1" id="destino_${esc(t.codigo)}" value="${esc(t.codigo)}" data-lotada="${t.lotada === "S" ? "S" : "N"}">
            <div class="flex-grow-1">
                <div class="d-flex flex-wrap align-items-center" style="gap:.35rem"><span class="grid-titulo mr-1">${esc(t.descricao)}</span>${selos.join(" ")}</div>
                <div class="grid-subtitulo">${[t.inicio ? `${dataBr(t.inicio)}${t.termino ? ` a ${dataBr(t.termino)}` : ""}` : "", capacidade].filter(Boolean).map(esc).join(" · ")}</div>
                <div class="row small mt-1">
                    <div class="col-12 col-md-6">${listaHorarios(t.horarios)}</div>
                    <div class="col-12 col-md-6"><span class="text-muted">Última aula</span> ${ultimaAula(t.ultima_aula)}${diferenca ? `<div class="grid-subtitulo">${esc(diferenca)}</div>` : ""}</div>
                </div>
                ${Number(t.lancadas_apos) ? `<div class="small text-warning mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>${qtd(t.lancadas_apos, "aula lançada", "aulas lançadas")} a partir da data: o aluno não aparece nessas chamadas.</div>` : ""}
            </div>
        </div></label>`;
}

async function carregarDestinos() {
    const o = origemEscolhida();
    const escolhido = $("input[name=destino]:checked").val();
    estado.destinos = [];
    if (!o) {
        $("#destinos").html('<p class="text-muted mb-0">Escolha o aluno e a turma de origem para ver as turmas.</p>');
        return;
    }
    $("#destinos").html('<p class="text-muted mb-0"><span class="spinner-border spinner-border-sm mr-1"></span> Procurando as turmas...</p>');
    const params = new URLSearchParams({ controle: o.controle, data: $("#data_transferencia").val() || hoje(), dif_aulas: $("#dif_aulas").val() || "" });
    const r = await api_requisicao("GET", `${API}/destinos?${params}`);
    if (!r.ok) {
        $("#destinos").html(`<div class="alert alert-warning mb-0">${esc(r.mensagem || "Não foi possível consultar as turmas de destino.")}</div>`);
        return;
    }
    estado.destinos = r.dados.turmas || [];
    $("#destinos").html(estado.destinos.length ? estado.destinos.map(cartaoDestino).join("")
        : `<div class="alert alert-light border mb-0">Nenhuma turma pode receber o aluno${$("#dif_aulas").val() ? " com essa diferença de aulas: deixe o campo em branco para ver todas" : ": não há outra turma do mesmo curso e pacote aceitando matrícula"}.</div>`);
    if (escolhido) $(`#destino_${escolhido}`).prop("checked", true);
    else if (estado.destinos.length === 1) $(`#destino_${estado.destinos[0].codigo}`).prop("checked", true);
}

async function carregarOrigens(contrato, turmaPreferida = "") {
    const r = await api_requisicao("GET", `${API}/origens?${new URLSearchParams({ contrato })}`);
    const $o = $("#origem").empty();
    estado.origens = [];
    if (!r.ok) {
        $o.append(new Option("Escolha o aluno primeiro", ""));
        $("#info_origem").html(`<div class="alert alert-warning mb-0">${esc(r.mensagem || "Não foi possível consultar as turmas do aluno.")}</div>`);
        carregarDestinos();
        return;
    }
    estado.contrato = r.dados.contrato;
    estado.nome = r.dados.nome;
    $("#aluno_texto").val(textoAlunoTurma(r.dados)).removeClass("is-invalid");
    estado.origens = r.dados.origens || [];
    if (estado.origens.length > 1) $o.append(new Option("Escolha", ""));
    estado.origens.forEach((x) => $o.append(new Option(`${x.nome_turma}${x.entrada ? ` (desde ${dataBr(x.entrada)})` : ""}`, x.controle)));
    const preferida = estado.origens.find((x) => String(x.turma) === String(turmaPreferida));
    if (preferida) $o.val(String(preferida.controle));
    else if (estado.origens.length === 1) $o.val(String(estado.origens[0].controle));
    desenharOrigem();
    await carregarDestinos();
}

function contarObs() {
    const n = String($("#obs").val() || "").length;
    $("#obs_contador").text(`${n.toLocaleString("pt-BR")} de 5.000`).toggleClass("text-danger", n > 5000);
}

function desenharRegistro(r) {
    const linha = (rotulo, valor) => `<div class="col-12 col-sm-6 col-lg-4 mb-2"><div class="text-muted small">${rotulo}</div><div>${valor || "—"}</div></div>`;
    $("#detalhe_transferencia").html(`<div class="row">
        ${linha("Aluno", `${esc(r.nome_aluno)} <span class="grid-subtitulo">contrato ${esc(r.contrato)}</span>`)}
        ${linha("Status do contrato", seloStatus(r.status_contrato, r.cor_status))}
        ${linha("Curso", esc(r.nome_curso))}
        ${linha("Turma de origem", `${esc(r.nome_turma_origem)}${r.entrada_origem ? ` <span class="grid-subtitulo">desde ${dataBr(r.entrada_origem)}</span>` : ""}`)}
        ${linha("Turma de destino", `${esc(r.nome_turma_destino)} ${seloDestino(r.situacao_destino)}`)}
        ${linha("Data da transferência", dataBr(r.data))}
        ${linha("Empresa", esc(r.nome_empresa))}
    </div>`);
}

export const extrasTransferencia = {
    async iniciar({ modo, marcarAlterado }) {
        estado.modo = modo;
        estado.marcarAlterado = marcarAlterado;
        $("#obs").on("input", contarObs);
        if (modo !== "create") {
            $(".transf-criar").remove();
            $(".transf-registro").removeClass("d-none");
            return;
        }
        $("#data_transferencia").val(hoje()).attr("max", hoje());
        const abrirBusca = () => buscarAlunoTurma({
            titulo: "Aluno a transferir",
            aoSelecionar: (r) => {
                marcarAlterado();
                carregarOrigens(r.contrato);
            },
        });
        $("#btn_buscar_aluno, #aluno_texto").on("click", abrirBusca);
        $("#origem").on("change", () => {
            desenharOrigem();
            carregarDestinos();
        });
        $("#data_transferencia, #dif_aulas").on("change input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(carregarDestinos, 400);
        });
        $("#destinos").on("change", "input[name=destino]", () => $("#destinos").removeClass("is-invalid border border-danger rounded p-1"));
        // Transferência a partir do contrato, da turma ou da janela de alunos: ?contrato=&turma=
        const url = new URLSearchParams(location.search);
        if (Number(url.get("contrato"))) await carregarOrigens(Number(url.get("contrato")), url.get("turma") || "");
        else setTimeout(abrirBusca, 300);
    },
    coletar() {
        if (estado.modo !== "create") return {};
        return {
            controle: String($("#origem").val() || ""),
            destino: String($("input[name=destino]:checked").val() || ""),
            data: String($("#data_transferencia").val() || ""),
        };
    },
    preencher(r) {
        if (!r.codigo) return;
        desenharRegistro(r);
        contarObs();
        $("#selos_cabecalho").html(seloDestino(r.situacao_destino));
    },
    validar(d) {
        const pendentes = [];
        if (estado.modo === "create") {
            const o = origemEscolhida();
            if (!estado.contrato) pendentes.push({ campo: "#aluno_texto", texto: "Aluno" });
            else if (!d.controle) pendentes.push({ campo: "#origem", texto: "Turma de origem" });
            if (!d.data) pendentes.push({ campo: "#data_transferencia", texto: "Data da transferência" });
            else if (d.data > hoje()) pendentes.push({ campo: "#data_transferencia", texto: "Data da transferência: não pode ser futura" });
            else if (o && o.entrada && d.data < o.entrada) pendentes.push({ campo: "#data_transferencia", texto: `Data da transferência: não pode ser anterior à entrada do aluno na turma de origem (${dataBr(o.entrada)})` });
            if (d.controle && !d.destino) pendentes.push({ campo: "#destinos", texto: estado.destinos.length ? "Turma de destino" : "Turma de destino: nenhuma turma pode receber o aluno" });
        }
        const obs = String($("#obs").val() || "").trim();
        if (!obs) pendentes.push({ campo: "#obs", texto: "Motivo da transferência (observação)" });
        else if (obs.length > 5000) pendentes.push({ campo: "#obs", texto: "Observação: até 5.000 caracteres" });
        return pendentes;
    },
    /** Depois de transferir: os avisos (aulas já lançadas, turma que ainda vai começar) e o termo para imprimir. */
    async aposSalvar(dados) {
        if (estado.modo !== "create") return;
        const avisos = (dados.avisos || []).map((a) => `<li>${esc(a)}</li>`).join("");
        const r = await Swal.fire({
            icon: avisos ? "warning" : "success",
            title: "Transferência feita",
            html: `<p class="mb-2">${esc(dados.message || "")}</p>${avisos ? `<ul class="text-left small mb-2">${avisos}</ul>` : ""}<p class="mb-0">Deseja imprimir o termo de transferência para o contratante assinar?</p>`,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-file-pdf mr-1"></i> Imprimir termo',
            cancelButtonText: "Agora não",
        });
        if (r.isConfirmed) termoTransferencia([dados.codigo]);
    },
};

// ---------------------------------------------------------------- listagem

export const DESENHOS_TRANSFERENCIA = {
    transferencia_aluno: (c, r) => `<div class="grid-titulo">${esc(r.nome_aluno || "—")}</div><div class="grid-subtitulo">Contrato ${esc(r.contrato)}${r.status_contrato ? ` · ${esc(r.status_contrato)}` : ""}</div>`,
    transferencia_turmas: (c, r) => `<div>${esc(r.nome_turma_origem || "")}</div><div class="grid-subtitulo"><i class="fas fa-arrow-right fa-fw"></i> ${esc(r.nome_turma_destino || "")}</div>`,
    transferencia_obs: (c, r) => {
        const t = String(r.obs || "").trim();
        if (!t) return vazio;
        return `<span title="${esc(t)}">${esc(t.length > 80 ? `${t.slice(0, 80)}…` : t)}</span>`;
    },
    transferencia_situacao: (c, r) => seloDestino(r[c.dado]) || vazio,
};

export async function carregarResumoTransferencia(codigo) {
    const r = await api_requisicao("GET", `${API}/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

export function desenharResumoTransferencia(d) {
    const titulo = `${esc(d.nome_aluno)} ${seloDestino(d.situacao_destino)}`;
    const subtitulo = `Contrato ${esc(d.contrato)} · transferido em ${dataBr(d.data)}`;
    const autor = d.transferido_por ? `${esc(d.transferido_por.apelido)} em ${dataBr(d.transferido_por.data_hora)}` : "Pelo SAX desktop (sem registro de quem fez)";
    const desfazer = d.pode_desfazer === "S"
        ? '<p class="mb-0 small text-muted">Pode ser desfeita: o aluno ainda não tem chamada, nota nem reposição na turma de destino.</p>'
        : `<p class="mb-0 small text-muted">Não pode mais ser desfeita: ${esc((d.impedimentos_desfazer || []).join(", "))}. Para voltar, faça uma nova transferência.</p>`;
    const corpo = `
        <section class="pd-secao"><h3>Turmas</h3>
            ${linha("Origem", `${esc(d.nome_turma_origem)}${d.entrada_origem ? `<div class="grid-subtitulo">desde ${dataBr(d.entrada_origem)}</div>` : ""}`)}
            ${linha("Destino", esc(d.nome_turma_destino))}
            ${linha("Curso", esc(d.nome_curso))}
            ${linha("Empresa", esc(d.nome_empresa))}
        </section>
        <section class="pd-secao"><h3>Horários da turma de destino</h3><div class="small">${listaHorarios(d.horarios_destino)}</div></section>
        <section class="pd-secao"><h3>Observação</h3><p class="mb-0" style="white-space:pre-line">${esc(d.obs || "—")}</p></section>
        <section class="pd-secao"><h3>Registro</h3>
            ${linha("Status do contrato", seloStatus(d.status_contrato, d.cor_status) || "—")}
            ${linha("Transferido por", autor)}
            ${desfazer}
        </section>`;
    return { titulo, subtitulo, corpo };
}

/** Rodapé da prévia: Termo, Abrir contrato e Mais ações (a transferência abre pelo duplo clique ou pelo menu). */
export function rodapePreviaTransferencia(d, menu) {
    // Sem a permissão o botão continua e o clique mostra o aviso (data-aviso-<ação> da .tela)
    const atributos = (acao) => (avisoPermissao(acao) ? `data-sem-permissao="${esc(avisoPermissao(acao))}"` : `data-acao-cadastro="${acao}" data-codigo="${esc(d.codigo)}"`);
    return `
        <button type="button" class="btn btn-primary" ${atributos("termo")}><i class="fas fa-file-pdf mr-1"></i>Termo</button>
        <button type="button" class="btn btn-light border" ${atributos("contrato")}><i class="fas fa-file-contract mr-1"></i>Abrir contrato</button>
        ${menu ? `<div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu}</div>
        </div>` : ""}`;
}

export const MAIS_ACOES_TRANSFERENCIA = (r) => [
    ["Transferência", [["abrir", "fa-external-link-alt", "Abrir a transferência"], ["termo", "fa-file-pdf", "Termo de transferência (PDF)"],
        ["desfazer", "fa-undo", "Desfazer a transferência", r && r.situacao_destino && r.situacao_destino !== "ATIVO"
            ? { indisponivel: "O aluno não está mais na turma de destino: a transferência não pode ser desfeita. Para voltar, faça uma nova transferência." } : {}]]],
    ["Consultar", [["contrato", "fa-file-contract", "Abrir o contrato"], ["turma-origem", "fa-users", "Ver a turma de origem"],
        ["turma-destino", "fa-users", "Ver a turma de destino"], ["frequencia", "fa-percentage", "Frequência e notas do contrato"],
        ["outras", "fa-exchange-alt", "Transferências deste aluno"]]],
];

/** Termo aditivo de transferência (PDF), de uma ou mais transferências (até 10 por vez). */
export function termoTransferencia(codigos) {
    window.open(`${base()}/pedagogia/transferencias/termo/${codigos.map(encodeURIComponent).join("-")}`, "_blank");
}

async function desfazer(r, recarregar) {
    const c = await Swal.fire({
        icon: "question",
        title: "Desfazer a transferência?",
        html: `${esc(r.nome_aluno)} volta para a turma <b>${esc(r.nome_turma_origem)}</b> e sai da turma <b>${esc(r.nome_turma_destino)}</b>, como se a transferência não tivesse acontecido (fica registrado no histórico).`,
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Voltar", focusCancel: true,
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("DELETE", `${API}/${encodeURIComponent(r.codigo)}`);
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível desfazer");
        return;
    }
    toastr["success"](res.mensagem || "Transferência desfeita.", "Sucesso");
    if (recarregar) recarregar();
}

export function acaoTransferencia(acao, r, { recarregar } = {}) {
    const turma = (codigo) => (location.href = `${base()}/pedagogia/cadastros/turmas/view/${encodeURIComponent(codigo)}`);
    if (acao === "abrir") location.href = `${base()}/pedagogia/cadastros/transferencias/view/${encodeURIComponent(r.codigo)}`;
    else if (acao === "termo") termoTransferencia([r.codigo]);
    else if (acao === "desfazer") desfazer(r, recarregar);
    else if (acao === "contrato") location.href = `${base()}/sales/details_view/${encodeURIComponent(r.contrato)}`;
    else if (acao === "turma-origem") turma(r.turma_origem);
    else if (acao === "turma-destino") turma(r.turma_destino);
    else if (acao === "frequencia") frequenciaContrato(r.contrato, r.nome_aluno);
    else if (acao === "outras") {
        abrirTelaFiltrada({
            chave: "pedagogia_transferencias", rota: "pedagogia/cadastros/transferencias",
            condicao: { op: "E", itens: [{ campo: "contrato", operador: "igual", valor: String(r.contrato) }] },
            filtros: { texto: "", empresa: "", curso: "", turma: "", data_de: "", data_ate: "" },
        });
    }
}

/** Confirmação de desfazer as selecionadas: o que acontece com os alunos. */
export function textoRemocaoTransferencia(selecionadas) {
    if (!selecionadas.length) return "";
    const fora = selecionadas.filter((r) => r && r.situacao_destino && r.situacao_destino !== "ATIVO").length;
    return fora
        ? `${qtd(fora, "aluno selecionado não está", "alunos selecionados não estão")} mais na turma de destino: desmarque ${fora === 1 ? "essa transferência" : "essas transferências"} para desfazer as demais.`
        : "Cada aluno volta para a turma de origem e sai da turma de destino.";
}

/** Listagem: botão "Termo" das selecionadas (até 10; sem seleção, avisa). */
export function iniciarTransferencias({ tabela }) {
    $("#btnTermoSelecionadas").on("click", (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = tabela().column(0).checkboxes.selected().toArray();
        if (!ids.length) {
            toastr["info"]("Marque na grid as transferências (até 10) para imprimir os termos.");
            return;
        }
        if (ids.length > 10) {
            Swal.fire({ icon: "info", title: "Até 10 termos por vez", text: `Você marcou ${ids.length} transferências. Desmarque algumas e imprima em partes.` });
            return;
        }
        termoTransferencia(ids);
    });
}
