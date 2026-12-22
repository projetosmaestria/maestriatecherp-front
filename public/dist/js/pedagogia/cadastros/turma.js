import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import { horasMinutos } from "../../helpers/buscas/disciplina.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { janela, consultar, falhou, tabela, abrirTelaFiltrada } from "../../helpers/acoes_registro.js";
import { pautaDaTurma } from "./pauta.js";
import { notasDaTurma } from "./avaliacao.js";

/*
 * Turmas (434 do desktop, u_cadastroturma): formulário (app/Views/pedagogia/cadastros/campos/turmas.php), prévia da
 * listagem (GET /turma/:id/resumo) e as ações do menu "Mais ações". API: /turma (controllers/pedagogia/cadastros/turmas.js
 * e turma_acoes.js).
 *
 *   Ao gravar, a API gera as aulas previstas (pré-pauta) pelos horários da semana, a partir da data de início, pulando
 *   os feriados pedagógicos e os dias justificados da turma; as aulas lançadas, com chamada ou manuais ficam.
 *   O status começa pelo status inicial da empresa; escolher outro (ou trocar depois) exige a 182.01.
 *   Sala ou professor ocupado em outra turma no mesmo horário só gera aviso (POST /turma/conflitos).
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const minutos = (h) => {
    const [a, b] = String(h || "").split(":").map(Number);
    return Number.isFinite(a) && Number.isFinite(b) ? a * 60 + b : NaN;
};
const base = () => window.base_url || "";

export const ANDAMENTOS = { A_INICIAR: "A iniciar", EM_ANDAMENTO: "Em andamento", ENCERRADA: "Encerrada" };
const COR_ANDAMENTO = { A_INICIAR: "badge-info", EM_ANDAMENTO: "badge-success", ENCERRADA: "badge-secondary" };
export const seloAndamento = (a) => (a ? `<span class="badge ${COR_ANDAMENTO[a] || "badge-light border"}">${esc(ANDAMENTOS[a] || a)}</span>` : "");

// Nome do dia como gravado pelo desktop (SEGUNDA-FEIRA...) -> texto da tela
const DIAS = {
    DOMINGO: "Domingo", "SEGUNDA-FEIRA": "Segunda-feira", "TERCA-FEIRA": "Terça-feira", "QUARTA-FEIRA": "Quarta-feira",
    "QUINTA-FEIRA": "Quinta-feira", "SEXTA-FEIRA": "Sexta-feira", SABADO: "Sábado",
};
const nomeDia = (d) => DIAS[String(d || "").toUpperCase()] || esc(d);
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaSemanaData = (d) => SEMANA[new Date(`${String(d).slice(0, 10)}T12:00:00`).getDay()] || "";

// Listas da API (empresas, cursos, pacotes, sub-pacotes, status, salas, dias): uma consulta por página
let opcoesCache = null;
async function opcoesTurma() {
    if (!opcoesCache) opcoesCache = consultar("/turma/opcoes").catch((e) => { opcoesCache = null; throw e; });
    return opcoesCache;
}

/* ===================== formulário ===================== */

const estado = { horarios: [], leitura: false, opcoes: null, codigo: null, statusTocado: false, alterou: () => {} };

const empresaAtual = () => String($("#empresa").val() || "");
const pacoteAtual = () => String($("#pacote").val() || "");
const pacotesDoCurso = (curso) => (estado.opcoes.pacotes || []).filter((p) => String(p.curso) === String(curso));
const subpacotesDoPacote = (pacote) => (estado.opcoes.subpacotes || []).filter((s) => String(s.pacote) === String(pacote));
const salasDaEmpresa = (empresa) => (estado.opcoes.salas || []).filter((s) => String(s.empresa) === String(empresa));

function montarPacotes(valor) {
    const pacotes = pacotesDoCurso($("#curso").val());
    const $p = $("#pacote").empty();
    $("#grupo_pacote").toggleClass("d-none", !pacotes.length);
    if (!pacotes.length) return;
    $p.append(new Option("Escolha", ""));
    pacotes.forEach((p) => $p.append(new Option(p.texto, p.valor)));
    $p.val(valor && pacotes.some((p) => String(p.valor) === String(valor)) ? String(valor) : pacotes.length === 1 ? String(pacotes[0].valor) : "");
}

function statusInicialDaEmpresa() {
    return String((estado.opcoes.status_inicial || {})[empresaAtual()] || "");
}

function opcaoSelect(lista, valor, vazio = "Escolha") {
    return `<option value="">${vazio}</option>${lista.map((o) => `<option value="${esc(o.valor)}"${String(o.valor) === String(valor) ? " selected" : ""}>${esc(o.texto)}${o.ativo === "N" ? " (inativa)" : ""}</option>`).join("")}`;
}

function desenharHorarios() {
    const itens = estado.horarios;
    $("#qtd_horarios").text(itens.length || "");
    const semanal = itens.reduce((s, h) => s + Math.max(0, (minutos(h.fim) - minutos(h.inicio)) || 0), 0);
    $("#total_semana").text(semanal ? `${horasMinutos(semanal)} por semana` : "");
    if (!itens.length) {
        $("#lista_horarios").html(`<p class="text-muted mb-2">${estado.leitura ? "Nenhum horário." : "Nenhum horário. Use \"Adicionar horário\": a pré-pauta é gerada pelos horários da semana."}</p>`);
        return;
    }
    if (estado.leitura) {
        $("#lista_horarios").html(tabela([["Dia"], ["Horário"], ["Sala"], ["Professor"], ["Sub-pacote"]], itens.map((h) => `<tr>
            <td>${nomeDia(h.dia)}</td><td class="grid-numero text-nowrap">${esc(h.inicio)}–${esc(h.fim)}</td><td>${esc(h.nome_sala)}</td>
            <td>${esc(h.nome_professor)}</td><td>${esc(h.nome_subpacote || "—")}</td></tr>`), ""));
        return;
    }
    const salas = salasDaEmpresa(empresaAtual());
    const subs = subpacotesDoPacote(pacoteAtual());
    $("#lista_horarios").html(itens.map((h, i) => `
        <div class="border rounded p-2 mb-2 linha-horario" data-indice="${i}">
            <div class="form-row align-items-end">
                <div class="form-group col-6 col-md-2 mb-2">
                    <label class="small mb-1" for="h_dia_${i}">Dia</label>
                    <select id="h_dia_${i}" class="form-control h-campo" data-campo="dia">${opcaoSelect(estado.opcoes.dias || [], h.dia)}</select>
                </div>
                <div class="form-group col-6 col-md-auto mb-2" style="min-width:8.5rem">
                    <label class="small mb-1" for="h_inicio_${i}">Início</label>
                    <input type="time" id="h_inicio_${i}" class="form-control h-campo" data-campo="inicio" value="${esc(h.inicio)}">
                </div>
                <div class="form-group col-6 col-md-auto mb-2" style="min-width:8.5rem">
                    <label class="small mb-1" for="h_fim_${i}">Fim</label>
                    <input type="time" id="h_fim_${i}" class="form-control h-campo" data-campo="fim" value="${esc(h.fim)}">
                </div>
                <div class="form-group col-12 col-md-3 mb-2">
                    <label class="small mb-1" for="h_sala_${i}">Sala</label>
                    <select id="h_sala_${i}" class="form-control h-campo" data-campo="sala">${opcaoSelect(salas.filter((s) => s.ativo !== "N" || String(s.valor) === String(h.sala)), h.sala, salas.length ? "Escolha" : "Escolha a empresa")}</select>
                </div>
                <div class="form-group col-12 col-md mb-2">
                    <label class="small mb-1" for="h_prof_${i}">Professor</label>
                    <button type="button" id="h_prof_${i}" class="form-control text-left text-truncate h-professor">${h.professor ? esc(h.nome_professor || `Colaborador ${h.professor}`) : '<span class="text-muted">Buscar professor</span>'}</button>
                </div>
                ${subs.length ? `<div class="form-group col-12 col-md-2 mb-2">
                    <label class="small mb-1" for="h_sub_${i}">Sub-pacote</label>
                    <select id="h_sub_${i}" class="form-control h-campo" data-campo="subpacote">${opcaoSelect(subs, h.subpacote, "Todos")}</select>
                </div>` : ""}
                <div class="form-group col-auto mb-2">
                    <button type="button" class="btn btn-light border text-danger h-remover" title="Remover o horário"><i class="fas fa-times"></i></button>
                </div>
            </div>
        </div>`).join(""));
}

// Aviso de sala ou professor ocupado em outra turma (não bloqueia a gravação); sem o spinner da tela
let temporizadorConflitos = null;
function conferirConflitos() {
    clearTimeout(temporizadorConflitos);
    temporizadorConflitos = setTimeout(async () => {
        const horarios = estado.horarios.filter((h) => h.dia && h.inicio && h.fim && (h.sala || h.professor));
        if (!horarios.length) {
            $("#avisos_horarios").addClass("d-none").empty();
            return;
        }
        try {
            const resposta = await fetch(`${api_url}/turma/conflitos`, { method: "POST", headers, body: JSON.stringify({ codigo: estado.codigo, horarios }) });
            const dados = resposta.ok ? await resposta.json() : { avisos: [] };
            const avisos = dados.avisos || [];
            $("#avisos_horarios").toggleClass("d-none", !avisos.length)
                .html(avisos.length ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Atenção</b> (não impede a gravação):<ul class="mb-0">${avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : "");
        } catch (e) { /* aviso opcional */ }
    }, 500);
}

function adicionarHorario() {
    const ultimo = estado.horarios[estado.horarios.length - 1];
    // O novo horário começa como o anterior (sala, professor e hora), só falta trocar o dia
    estado.horarios.push(ultimo
        ? { ...ultimo, codigo: 0, dia: "" }
        : { codigo: 0, dia: "", inicio: "", fim: "", sala: "", professor: "", nome_professor: "", subpacote: "" });
    desenharHorarios();
    estado.alterou();
    $(`#h_dia_${estado.horarios.length - 1}`).trigger("focus");
}

function selecionarProfessor(i) {
    buscarColaborador({
        titulo: "Professor do horário",
        aoSelecionar: (r) => {
            Object.assign(estado.horarios[i], { professor: String(r.codigo), nome_professor: nomeColaborador(r) });
            desenharHorarios();
            estado.alterou();
            conferirConflitos();
        },
    });
}

function trocarEmpresa() {
    // Salas são da empresa: as de outra saem dos horários
    const salas = new Set(salasDaEmpresa(empresaAtual()).map((s) => String(s.valor)));
    estado.horarios.forEach((h) => { if (h.sala && !salas.has(String(h.sala))) h.sala = ""; });
    if (!estado.codigo && !estado.statusTocado) $("#status").val(statusInicialDaEmpresa());
    desenharHorarios();
}

export const extrasTurma = {
    async iniciar({ modo, marcarAlterado, opcoes }) {
        estado.leitura = modo === "view";
        estado.alterou = marcarAlterado;
        estado.opcoes = opcoes || {};
        opcoesCache = Promise.resolve(estado.opcoes);
        $("#grupo_id_saxweb").toggleClass("d-none", !estado.opcoes.integracao_saxweb);
        // Status: sem a 182.01 fica no status inicial da empresa (na inclusão) ou no atual (na alteração)
        if (!estado.opcoes.pode_alterar_status && !estado.leitura) {
            $("#status").prop("disabled", true);
            $("#ajuda_status").html("Para escolher ou trocar o status é preciso a permissão <b>Aba Pedagógico &gt; Status &gt; 182 - Alterar Status da Turma</b> (182.01). A turma nova fica com o status inicial da empresa.");
        }
        if (estado.leitura) return;
        $("#btn_adicionar_horario").on("click", adicionarHorario);
        $("#curso").on("change", () => { montarPacotes(""); desenharHorarios(); });
        $("#pacote").on("change", () => {
            const subs = new Set(subpacotesDoPacote(pacoteAtual()).map((s) => String(s.valor)));
            estado.horarios.forEach((h) => { if (h.subpacote && !subs.has(String(h.subpacote))) h.subpacote = ""; });
            desenharHorarios();
        });
        $("#empresa").on("change", trocarEmpresa);
        $("#status").on("change", () => (estado.statusTocado = true));
        $("#lista_horarios")
            .on("change input", ".h-campo", function () {
                const i = $(this).closest(".linha-horario").data("indice");
                estado.horarios[i][$(this).data("campo")] = String($(this).val() || "");
                $(this).removeClass("is-invalid");
                if ($(this).data("campo") === "inicio" || $(this).data("campo") === "fim") {
                    const total = estado.horarios.reduce((s, h) => s + Math.max(0, (minutos(h.fim) - minutos(h.inicio)) || 0), 0);
                    $("#total_semana").text(total ? `${horasMinutos(total)} por semana` : "");
                }
                conferirConflitos();
            })
            .on("click", ".h-professor", function () { selecionarProfessor($(this).closest(".linha-horario").data("indice")); })
            .on("click", ".h-remover", function () {
                estado.horarios.splice($(this).closest(".linha-horario").data("indice"), 1);
                desenharHorarios();
                estado.alterou();
                conferirConflitos();
            });
    },
    coletar() {
        const dados = {
            pacote: pacoteAtual(),
            horarios: estado.horarios.map((h) => ({ codigo: h.codigo || 0, dia: h.dia, inicio: h.inicio, fim: h.fim, sala: h.sala, professor: h.professor, subpacote: h.subpacote || 0 })),
        };
        if (estado.opcoes && estado.opcoes.integracao_saxweb) dados.id_saxweb = String($("#id_saxweb").val() || "").trim();
        return dados;
    },
    preencher(r) {
        estado.codigo = r.codigo || null;
        montarPacotes(r.pacote);
        // Turma nova com uma só empresa liberada: ela já vem escolhida, com o status inicial dela
        const $empresa = $("#empresa");
        if (!r.codigo && !$empresa.val() && $empresa.find("option[value!='']").length === 1) $empresa.val($empresa.find("option[value!='']").val());
        if (r.empresa && $empresa.val() !== String(r.empresa)) $empresa.append(new Option(`${r.empresa} - ${r.nome_empresa || "empresa"}`, r.empresa)).val(String(r.empresa));
        if (!r.codigo && !$("#status").val()) $("#status").val(statusInicialDaEmpresa());
        if (r.status && $("#status").val() !== String(r.status)) $("#status").append(new Option(r.nome_status || `Status ${r.status}`, r.status)).val(String(r.status));
        $("#id_saxweb").val(r.id_saxweb || "");
        $("#data_termino").val(r.data_termino ? dataBr(r.data_termino) : "");
        $("#selos_cabecalho").html(r.codigo ? `${seloAndamento(r.andamento)} ${r.nome_status ? `<span class="badge badge-light border">${esc(r.nome_status)}</span>` : ""}` : "");
        estado.horarios = (r.horarios || []).map((h) => ({
            codigo: h.codigo, dia: h.dia, inicio: h.inicio, fim: h.fim, sala: String(h.sala || ""), nome_sala: h.nome_sala,
            professor: String(h.professor || ""), nome_professor: h.nome_professor, subpacote: Number(h.subpacote) ? String(h.subpacote) : "", nome_subpacote: h.nome_subpacote,
        }));
        desenharHorarios();
        if (r.codigo) desenharResumoForm(r);
        if (!estado.leitura && estado.horarios.length) conferirConflitos();
    },
    aoDuplicar() {
        // Pelo menu: "Criar turma a partir desta" (com os alunos); aqui é só para garantir um nome novo
        estado.codigo = null;
        estado.horarios.forEach((h) => (h.codigo = 0));
    },
    validar(d) {
        const pendentes = [];
        if (!$("#grupo_pacote").hasClass("d-none") && !d.pacote) pendentes.push({ campo: "#pacote", texto: "Pacote do curso" });
        if (!d.horarios.length) pendentes.push({ campo: "#btn_adicionar_horario", texto: "Ao menos um horário na semana" });
        d.horarios.forEach((h, i) => {
            const faltam = [];
            if (!h.dia) faltam.push(["dia", "dia"]);
            if (!h.inicio) faltam.push(["inicio", "início"]);
            if (!h.fim) faltam.push(["fim", "fim"]);
            if (!h.sala) faltam.push(["sala", "sala"]);
            if (!h.professor) faltam.push(["prof", "professor"]);
            faltam.forEach(([c]) => $(`#h_${c}_${i}`).addClass("is-invalid"));
            if (faltam.length) pendentes.push({ campo: `#h_${faltam[0][0]}_${i}`, texto: `Horário ${i + 1}: ${faltam.map((f) => f[1]).join(", ")}` });
            else if (minutos(h.fim) <= minutos(h.inicio)) {
                $(`#h_fim_${i}`).addClass("is-invalid");
                pendentes.push({ campo: `#h_fim_${i}`, texto: `Horário ${i + 1}: o fim deve ser depois do início` });
            }
        });
        return pendentes;
    },
    // Depois de gravar: quantas aulas a pré-pauta gerou e os avisos (conflitos, aulas que ficaram)
    async aposSalvar(r) {
        const pp = r.pre_pauta;
        const avisos = r.avisos || [];
        if (!pp && !avisos.length) return;
        const html = `${pp ? `<p class="mb-2">Pré-pauta gerada: <b>${Number(pp.geradas) || 0}</b> aula(s) prevista(s)${Number(pp.mantidas) ? `, ${pp.mantidas} mantida(s) (lançadas, com chamada ou manuais)` : ""}${pp.termino ? `; término em <b>${dataBr(pp.termino)}</b>` : ""}.</p>` : ""}
            ${avisos.length ? `<div class="alert alert-warning text-left mb-0"><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}`;
        await Swal.fire({ icon: avisos.length ? "warning" : "success", title: "Turma gravada", html });
    },
};

function desenharResumoForm(r) {
    $("#resumo_turma").removeClass("d-none");
    $("#res_alunos").text(`${Number(r.qtd_alunos) || 0}${Number(r.capacidade) ? ` de ${r.capacidade}` : ""}`);
    $("#res_aulas").text(`${Number(r.qtd_lancadas) || 0} de ${Number(r.qtd_aulas) || 0}`);
    $("#res_proxima").text(r.proxima_aula ? dataBr(r.proxima_aula) : "—");
    $("#btn_ver_aulas").off("click").on("click", () => janelaAulas(r));
    $("#btn_ver_alunos").off("click").on("click", () => janelaAlunos(r));
}

/* ===================== prévia ===================== */

export async function carregarResumoTurma(codigo) {
    const r = await api_requisicao("GET", `/turma/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

export function desenharResumoTurma(d) {
    const titulo = `${esc(d.descricao)} ${seloAndamento(d.andamento)}`;
    const subtitulo = [d.nome_curso, d.nome_pacote, d.nome_empresa, `Cód. ${d.codigo}`].filter(Boolean).map(esc).join(" · ");
    const horarios = (d.horarios || []).length
        ? (d.horarios || []).map((h) => `<div class="d-flex mb-1" style="gap:.5rem"><span class="grid-numero text-nowrap">${nomeDia(h.dia).slice(0, 3)} ${esc(h.inicio)}–${esc(h.fim)}</span>
            <span>${esc(h.nome_sala)}<div class="grid-subtitulo">${esc(h.nome_professor)}${h.nome_subpacote ? ` · ${esc(h.nome_subpacote)}` : ""}</div></span></div>`).join("")
        : '<p class="text-muted mb-0">Sem horários.</p>';
    const proximas = (d.proximas || []).length
        ? d.proximas.map((a) => `<div class="mb-1"><span class="grid-numero">${diaSemanaData(a.data)} ${dataBr(a.data)} ${esc(a.hora)}</span>
            <div class="grid-subtitulo">${esc(a.disciplina)}${a.professor ? ` · ${esc(a.professor)}` : ""}</div></div>`).join("")
        : '<p class="text-muted mb-0">Nenhuma aula prevista a partir de hoje.</p>';
    const alunos = d.alunos || [];
    const listaAlunos = alunos.length
        ? `${alunos.slice(0, 12).map((a) => `<div>${esc(a.nome)}<span class="grid-subtitulo"> · contrato ${esc(a.contrato)}</span></div>`).join("")}${alunos.length > 12 ? `<div class="grid-subtitulo mt-1">e mais ${alunos.length - 12}…</div>` : ""}`
        : '<p class="text-muted mb-0">Nenhum aluno ativo.</p>';
    const obs = String(d.obs || "").trim() ? `<section class="pd-secao"><h3>Observações</h3><p class="mb-0" style="white-space:pre-line">${esc(d.obs)}</p></section>` : "";
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Alunos</small><strong>${Number(d.qtd_alunos) || 0}</strong><small>${Number(d.capacidade) ? `de ${d.capacidade} vagas` : "sem limite de vagas"}</small></div>
            <div class="pd-indicador"><small>Aulas lançadas</small><strong>${Number(d.qtd_lancadas) || 0}</strong><small>de ${Number(d.qtd_aulas) || 0} previstas</small></div>
        </div>
        <section class="pd-secao">
            <h3>Período</h3>
            ${linha("Início", dataBr(d.data_inicio) || "—")}
            ${linha("Término previsto", dataBr(d.data_termino) || "—")}
            ${linha("Status", d.nome_status ? esc(d.nome_status) : "—")}
            ${linha("Matrículas", d.permitir_matricula === "N" ? "Fechadas" : "Abertas")}
        </section>
        <section class="pd-secao"><h3>Horários da semana${Number(d.minutos_semana) ? ` · ${horasMinutos(d.minutos_semana)}` : ""}</h3>${horarios}</section>
        <section class="pd-secao"><h3>Próximas aulas</h3>${proximas}</section>
        <section class="pd-secao"><h3>Alunos ativos</h3>${listaAlunos}</section>
        ${obs}`;
    return { titulo, subtitulo, corpo };
}

/* ===================== ações (menu Mais ações) ===================== */

const recarregarGrid = () => {
    const $g = $("#datatable-cadastro-pedagogia");
    if ($g.length && $.fn.dataTable.isDataTable($g)) $g.DataTable().ajax.reload(null, false);
};

// Janela com formulário: troca o rodapé por Cancelar + botão da ação; aoConfirmar devolve true para fechar
function janelaFormulario(titulo, subtitulo, corpo, rotulo, aoConfirmar, tamanho = "") {
    const $m = janela(titulo, subtitulo, tamanho);
    $m.find(".modal-body").html(corpo);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary btn-confirmar">${rotulo}</button>`);
    $m.find(".btn-confirmar").on("click", async function () {
        $(this).prop("disabled", true);
        try {
            if (await aoConfirmar($m)) $m.modal("hide");
        } finally {
            $(this).prop("disabled", false);
        }
    });
    $m.on("shown.bs.modal", () => $m.find("input, select, textarea").first().trigger("focus"));
    return $m;
}

async function resultadoComAvisos(resultado, titulo) {
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    await Swal.fire({
        icon: avisos.length ? "warning" : "success", title: titulo,
        html: `<p class="mb-2">${esc(resultado.mensagem)}</p>${avisos.length ? `<div class="alert alert-warning text-left mb-0"><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}`,
    });
}

const SITUACAO_AULA = (a) => (a.lancada === "S" ? '<span class="badge badge-success">Lançada</span>'
    : a.com_chamada === "S" ? '<span class="badge badge-info">Com chamada</span>'
        : a.manual === "S" ? '<span class="badge badge-warning">Manual</span>' : '<span class="badge badge-light border">Prevista</span>');

export async function janelaAulas(r) {
    const $m = janela("Aulas da turma", esc(r.descricao));
    try {
        const d = await consultar(`/turma/${encodeURIComponent(r.codigo)}/aulas`);
        const aulas = d.aulas || [];
        const lancadas = aulas.filter((a) => a.lancada === "S").length;
        const total = aulas.reduce((s, a) => s + (Number(a.minutos) || 0), 0);
        const justificadas = (d.feriados || []).length
            ? `<div class="alert alert-light border"><b>Dias sem aula justificados nesta turma:</b> ${d.feriados.map((f) => `${f.inicio === f.fim ? dataBr(f.inicio) : `${dataBr(f.inicio)} a ${dataBr(f.fim)}`} (${esc(f.descricao)})`).join("; ")}</div>` : "";
        const hojeTexto = hoje();
        const linhas = aulas.map((a) => `<tr${a.data < hojeTexto && a.lancada !== "S" ? ' class="text-muted"' : ""}>
            <td class="text-nowrap"><span class="grid-numero">${diaSemanaData(a.data)} ${dataBr(a.data)}</span></td><td class="grid-numero">${esc(a.hora)}</td>
            <td class="grid-numero">${esc(a.tempo)}</td><td>${esc(a.nome_disciplina)}</td><td>${esc(a.nome_professor)}</td><td>${SITUACAO_AULA(a)}</td></tr>`);
        $m.find(".modal-body").html(`<p class="text-muted">${aulas.length} aula(s), ${lancadas} lançada(s), ${horasMinutos(total)} de carga.
            As previstas são geradas pelos horários da semana; lançadas, com chamada e manuais ficam quando a pré-pauta é recalculada.</p>
            ${justificadas}${tabela([["Data"], ["Hora"], ["Duração"], ["Disciplina"], ["Professor"], ["Situação"]], linhas, "A turma não tem aulas. Use \"Recalcular pré-pauta\".")}`);
    } catch (e) {
        falhou($m, e);
    }
}

async function recalcular(r) {
    const { isConfirmed } = await Swal.fire({
        icon: "question", title: "Recalcular a pré-pauta?",
        html: `As aulas previstas de <b>${esc(r.descricao)}</b> são geradas de novo pelos horários, a partir da data de início, pulando feriados pedagógicos e dias justificados. Aulas lançadas, com chamada ou manuais ficam.`,
        showCancelButton: true, confirmButtonText: "Recalcular", cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;
    const resultado = await api_requisicao("POST", `/turma/${encodeURIComponent(r.codigo)}/recalcular`, {});
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível recalcular");
    await resultadoComAvisos(resultado, "Pré-pauta recalculada");
    recarregarGrid();
}

function justificar(r) {
    janelaFormulario("Justificar aula", `${esc(r.descricao)} — dia ou período sem aula só nesta turma`, `
        <div class="form-row">
            <div class="form-group col-6"><label for="j_inicio" class="obrigatorio">De</label><input type="date" id="j_inicio" class="form-control" value="${r.proxima_aula ? esc(String(r.proxima_aula).slice(0, 10)) : hoje()}"></div>
            <div class="form-group col-6"><label for="j_fim">Até</label><input type="date" id="j_fim" class="form-control"><div class="ajuda">Vazio: só o primeiro dia.</div></div>
            <div class="form-group col-12"><label for="j_motivo" class="obrigatorio">Motivo</label><input type="text" id="j_motivo" maxlength="100" class="form-control" placeholder="Ex.: reunião pedagógica"></div>
        </div>
        <p class="text-muted small mb-0">As aulas previstas do período saem e a pré-pauta é recalculada (as aulas passam para os próximos horários). Período com aula lançada ou com chamada não pode ser justificado.</p>`,
    "Justificar", async () => {
        const corpo = { inicio: $("#j_inicio").val(), fim: $("#j_fim").val() || $("#j_inicio").val(), descricao: $("#j_motivo").val().trim() };
        const faltam = [!corpo.inicio && "a data", !corpo.descricao && "o motivo"].filter(Boolean);
        if (faltam.length) {
            Swal.fire({ icon: "warning", title: "Revise os campos", text: `Informe ${faltam.join(" e ")}.` });
            return false;
        }
        const resultado = await api_requisicao("POST", `/turma/${encodeURIComponent(r.codigo)}/justificar`, corpo);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível justificar");
            return false;
        }
        toastr["success"](resultado.mensagem, "Sucesso");
        recarregarGrid();
        return true;
    });
}

async function prePautaManual(r) {
    let turma;
    try {
        turma = await consultar(`/turma/${encodeURIComponent(r.codigo)}`);
    } catch (e) {
        return avisarErroApi(e, "Turma não disponível");
    }
    const curso = await consultar(`/curso/${encodeURIComponent(turma.curso)}`).catch(() => ({ disciplinas: [] }));
    const disciplinas = [];
    (curso.disciplinas || []).forEach((d) => { if (!disciplinas.some((x) => String(x.valor) === String(d.disciplina))) disciplinas.push({ valor: d.disciplina, texto: d.nome_disciplina }); });
    const h = (turma.horarios || [])[0] || {};
    let professor = { codigo: h.professor || "", nome: h.nome_professor || "" };
    const tempo = h.inicio && h.fim ? horasMinutos(minutos(h.fim) - minutos(h.inicio)) : "01:00";
    const $m = janelaFormulario("Adicionar pré-pauta", `${esc(turma.descricao)} — aula a mais, fora dos horários da semana`, `
        <div class="form-row">
            <div class="form-group col-12 col-sm-4"><label for="p_data" class="obrigatorio">Data</label><input type="date" id="p_data" class="form-control"></div>
            <div class="form-group col-6 col-sm-4"><label for="p_hora" class="obrigatorio">Hora</label><input type="time" id="p_hora" class="form-control" value="${esc(h.inicio || "")}"></div>
            <div class="form-group col-6 col-sm-4"><label for="p_tempo" class="obrigatorio">Duração</label><input type="time" id="p_tempo" class="form-control" value="${esc(tempo)}"></div>
            <div class="form-group col-12"><label for="p_disciplina" class="obrigatorio">Disciplina</label><select id="p_disciplina" class="form-control">${opcaoSelect(disciplinas, "")}</select></div>
            <div class="form-group col-12"><label for="p_professor" class="obrigatorio">Professor</label><button type="button" id="p_professor" class="form-control text-left text-truncate">${esc(professor.nome) || '<span class="text-muted">Buscar professor</span>'}</button></div>
        </div>
        <p class="text-muted small mb-0">A aula manual fica quando a pré-pauta é recalculada e entra na pauta de chamada como as demais.</p>`,
    "Adicionar", async () => {
        const corpo = { data: $("#p_data").val(), hora: $("#p_hora").val(), tempo: $("#p_tempo").val(), disciplina: $("#p_disciplina").val(), professor: professor.codigo };
        const faltam = [!corpo.data && "a data", !corpo.hora && "a hora", !corpo.tempo && "a duração", !corpo.disciplina && "a disciplina", !corpo.professor && "o professor"].filter(Boolean);
        if (faltam.length) {
            Swal.fire({ icon: "warning", title: "Revise os campos", text: `Informe ${faltam.join(", ")}.` });
            return false;
        }
        const resultado = await api_requisicao("POST", `/turma/${encodeURIComponent(r.codigo)}/pre_pauta`, corpo);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível incluir a aula");
            return false;
        }
        toastr["success"](resultado.mensagem, "Sucesso");
        recarregarGrid();
        return true;
    }, "modal-lg");
    $m.find("#p_professor").on("click", () => buscarColaborador({
        titulo: "Professor da aula",
        aoSelecionar: (c) => {
            professor = { codigo: String(c.codigo), nome: nomeColaborador(c) };
            $("#p_professor").text(professor.nome);
        },
    }));
}

const SITUACAO_ALUNO = { ATIVO: '<span class="badge badge-success">Ativo</span>', REMOVIDO: '<span class="badge badge-secondary">Removido</span>', TRANSFERIDO: '<span class="badge badge-info">Transferido</span>' };

export async function janelaAlunos(r) {
    const $m = janela("Alunos da turma", esc(r.descricao), "modal-xl");
    const aviso = avisoPermissao("alunos");
    const botao = (classe, html, extra = "") => (aviso
        ? `<button type="button" class="btn ${classe}" data-sem-permissao="${esc(aviso)}">${html}</button>`
        : `<button type="button" class="btn ${classe}" ${extra}>${html}</button>`);
    // Transferir (1062.02): abre Transferências > Transferir aluno com o contrato e esta turma como origem
    const avisoTransferir = avisoPermissao("transferir");
    const botaoTransferir = (a) => (avisoTransferir
        ? `<button type="button" class="btn btn-sm btn-light border" data-sem-permissao="${esc(avisoTransferir)}"><i class="fas fa-exchange-alt mr-1"></i>Transferir</button>`
        : `<a class="btn btn-sm btn-light border" href="${base()}/pedagogia/cadastros/transferencias/create?contrato=${encodeURIComponent(a.contrato)}&turma=${encodeURIComponent(r.codigo)}"><i class="fas fa-exchange-alt mr-1"></i>Transferir</a>`);
    const carregar = async () => {
        try {
            const d = await consultar(`/turma/${encodeURIComponent(r.codigo)}/alunos`);
            const linhas = (d.alunos || []).map((a) => `<tr>
                <td><div class="grid-titulo">${esc(a.nome)}</div><div class="grid-subtitulo">Contrato ${esc(a.contrato)}${a.status ? ` · ${esc(a.status)}` : ""}</div></td>
                <td>${esc(a.celular)}${a.email ? `<div class="grid-subtitulo">${esc(a.email)}</div>` : ""}</td>
                <td class="text-nowrap">${dataBr(a.data_entrada) || "—"}${a.data_saida ? `<div class="grid-subtitulo">saída ${dataBr(a.data_saida)}</div>` : ""}</td>
                <td>${SITUACAO_ALUNO[a.situacao] || ""}${a.situacao === "TRANSFERIDO" && a.nome_turma_destino ? `<div class="grid-subtitulo">para ${esc(a.nome_turma_destino)}</div>` : ""}${a.situacao === "REMOVIDO" && a.obs ? `<div class="grid-subtitulo">${esc(a.obs)}</div>` : ""}</td>
                <td class="text-right" style="min-width:14rem">${a.situacao === "ATIVO" ? `<div class="d-inline-flex flex-wrap justify-content-end" style="gap:.25rem">${botaoTransferir(a)}${botao("btn-sm btn-light border text-danger", '<i class="fas fa-user-minus mr-1"></i>Remover', `data-remover-aluno="${esc(a.contrato)}" data-nome="${esc(a.nome)}"`)}</div>` : ""}</td></tr>`);
            $m.find(".modal-body").html(`
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                    <span class="text-muted">${d.ativos} aluno(s) ativo(s)${Number(d.capacidade) ? ` de ${d.capacidade} vagas` : " (sem limite de vagas)"}</span>
                    ${botao("btn-primary", '<i class="fas fa-user-plus mr-1"></i>Incluir aluno', "data-incluir-aluno")}
                </div>
                ${tabela([["Aluno"], ["Contato"], ["Entrada"], ["Situação"], ["", true]], linhas, "A turma não tem alunos.")}`);
        } catch (e) {
            falhou($m, e);
        }
    };
    const incluir = (contrato, confirmar = false) => api_requisicao("POST", `/turma/${encodeURIComponent(r.codigo)}/alunos`, { contrato, confirmar });
    $m.on("click", "[data-incluir-aluno]", () => {
        import("../../helpers/modal_busca.js").then(({ abrirBusca }) => abrirBusca({
            titulo: "Incluir aluno — contratos do curso da turma",
            endpoint: `/turma/${encodeURIComponent(r.codigo)}/contratos`,
            placeholder: "Nome, CPF ou número do contrato",
            item: (c) => ({
                codigo: c.contrato, titulo: c.nome || `Contrato ${c.contrato}`, subtitulo: `Contrato ${c.contrato}${c.status ? ` · ${c.status}` : ""}`,
                detalhes: [{ icone: "fa-id-card", texto: c.documento }, { icone: "fa-calendar", texto: c.data_cadastro ? `desde ${dataBr(c.data_cadastro)}` : "" }],
                selo: c.situacao_na_turma === "REMOVIDO" ? { texto: "Removido desta turma", cor: "secondary" } : c.situacao_na_turma === "TRANSFERIDO" ? { texto: "Transferido", cor: "info" } : null,
            }),
            aoSelecionar: async (c) => {
                let resultado = await incluir(c.contrato);
                if (resultado.status === 409 && resultado.dados && resultado.dados.precisa_confirmar) {
                    const { isConfirmed } = await Swal.fire({ icon: "warning", title: "Turma lotada", text: resultado.mensagem, showCancelButton: true, confirmButtonText: "Incluir mesmo assim", cancelButtonText: "Cancelar" });
                    if (!isConfirmed) return;
                    resultado = await incluir(c.contrato, true);
                }
                if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível incluir o aluno");
                toastr["success"](resultado.mensagem, "Sucesso");
                recarregarGrid();
                carregar();
            },
        }));
    });
    $m.on("click", "[data-remover-aluno]", async function () {
        const contrato = $(this).data("remover-aluno");
        const { value } = await Swal.fire({
            title: "Remover aluno da turma",
            html: `<p>${esc($(this).data("nome"))} deixa de aparecer nas pautas desta turma. O contrato não muda.</p>
                <div class="text-left"><label for="sw_data" class="obrigatorio">Data da saída</label><input type="date" id="sw_data" class="form-control mb-2" value="${hoje()}">
                <label for="sw_just" class="obrigatorio">Justificativa</label><textarea id="sw_just" class="form-control" rows="3" maxlength="5000"></textarea></div>`,
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", focusConfirm: false,
            preConfirm: () => {
                const justificativa = $("#sw_just").val().trim();
                if (!justificativa) {
                    Swal.showValidationMessage("Informe a justificativa.");
                    return false;
                }
                return { justificativa, data: $("#sw_data").val() };
            },
        });
        if (!value) return;
        const resultado = await api_requisicao("DELETE", `/turma/${encodeURIComponent(r.codigo)}/alunos/${encodeURIComponent(contrato)}`, value);
        if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível remover o aluno");
        toastr["success"](resultado.mensagem, "Sucesso");
        recarregarGrid();
        carregar();
    });
    carregar();
}

async function trocarProfessorSala(r) {
    let turma;
    let opcoes;
    try {
        [turma, opcoes] = await Promise.all([consultar(`/turma/${encodeURIComponent(r.codigo)}`), opcoesTurma()]);
    } catch (e) {
        return avisarErroApi(e, "Turma não disponível");
    }
    const salas = (opcoes.salas || []).filter((s) => String(s.empresa) === String(turma.empresa) && s.ativo !== "N");
    const trocas = (turma.horarios || []).map((h) => ({ horario: h.codigo, professor: String(h.professor), nome_professor: h.nome_professor, sala: String(h.sala), original: h }));
    const $m = janelaFormulario("Trocar professor ou sala", esc(turma.descricao), `
        <p class="text-muted">A troca vale para o horário da semana e para as aulas ainda não lançadas (sem chamada) desse horário, a partir da data escolhida.</p>
        <div class="form-group" style="max-width:16rem"><label for="t_apartir">A partir de</label><input type="date" id="t_apartir" class="form-control" value="${hoje()}"><div class="ajuda">Vazio: todas as aulas não lançadas.</div></div>
        ${trocas.map((t, i) => `<div class="border rounded p-2 mb-2">
            <div class="font-weight-bold mb-1">${nomeDia(t.original.dia)} ${esc(t.original.inicio)}–${esc(t.original.fim)}</div>
            <div class="form-row">
                <div class="form-group col-12 col-md-6 mb-1"><label class="small mb-1" for="t_sala_${i}">Sala</label><select id="t_sala_${i}" class="form-control t-sala" data-i="${i}">${opcaoSelect(salas, t.sala)}</select></div>
                <div class="form-group col-12 col-md-6 mb-1"><label class="small mb-1" for="t_prof_${i}">Professor</label><button type="button" id="t_prof_${i}" class="form-control text-left text-truncate t-prof" data-i="${i}">${esc(t.nome_professor)}</button></div>
            </div></div>`).join("")}`,
    "Trocar", async () => {
        const mudou = trocas.filter((t) => t.professor !== String(t.original.professor) || t.sala !== String(t.original.sala));
        if (!mudou.length) {
            Swal.fire({ icon: "info", title: "Nada a trocar", text: "Escolha outro professor ou outra sala em algum horário." });
            return false;
        }
        const resultado = await api_requisicao("PUT", `/turma/${encodeURIComponent(r.codigo)}/professor_sala`, {
            a_partir_de: $("#t_apartir").val() || null, trocas: mudou.map((t) => ({ horario: t.horario, professor: t.professor, sala: t.sala })),
        });
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível trocar");
            return false;
        }
        await resultadoComAvisos(resultado, "Troca gravada");
        recarregarGrid();
        return true;
    }, "modal-lg");
    $m.on("change", ".t-sala", function () { trocas[$(this).data("i")].sala = String($(this).val() || trocas[$(this).data("i")].original.sala); });
    $m.on("click", ".t-prof", function () {
        const i = $(this).data("i");
        buscarColaborador({
            titulo: "Novo professor do horário",
            aoSelecionar: (c) => {
                trocas[i].professor = String(c.codigo);
                $(`#t_prof_${i}`).text(nomeColaborador(c));
            },
        });
    });
}

function copia(r) {
    janelaFormulario("Criar turma a partir desta", esc(r.descricao), `
        <div class="form-group"><label for="c_nome" class="obrigatorio">Nome da nova turma</label><input type="text" id="c_nome" maxlength="100" class="form-control" value="${esc(`${r.descricao} (nova)`.slice(0, 100))}"></div>
        <div class="form-group" style="max-width:16rem"><label for="c_inicio" class="obrigatorio">Data de início</label><input type="date" id="c_inicio" class="form-control"></div>
        <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="c_alunos" checked><label class="custom-control-label" for="c_alunos">Levar os alunos ativos</label></div>
        <p class="text-muted small mb-0">A nova turma tem o mesmo curso, pacote, capacidade e horários, começa com o status inicial da empresa e já sai com a pré-pauta. Os alunos levados continuam também nesta turma.</p>`,
    "Criar turma", async () => {
        const corpo = { descricao: $("#c_nome").val().trim(), data_inicio: $("#c_inicio").val(), levar_alunos: $("#c_alunos").is(":checked") };
        const faltam = [!corpo.descricao && "o nome", !corpo.data_inicio && "a data de início"].filter(Boolean);
        if (faltam.length) {
            Swal.fire({ icon: "warning", title: "Revise os campos", text: `Informe ${faltam.join(" e ")}.` });
            return false;
        }
        const resultado = await api_requisicao("POST", `/turma/${encodeURIComponent(r.codigo)}/copia`, corpo);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível criar a turma");
            return false;
        }
        await resultadoComAvisos(resultado, "Turma criada");
        location.href = `${base()}/pedagogia/cadastros/turmas/view/${encodeURIComponent(resultado.dados.codigo)}`;
        return true;
    });
}

export const MAIS_ACOES_TURMA = () => [
    ["Consultar", [["ver-aulas", "fa-calendar-alt", "Aulas da turma (pré-pauta)"], ["ver-alunos", "fa-user-graduate", "Alunos da turma"],
        ["pautas", "fa-clipboard-list", "Pautas de chamada da turma"], ["avaliacoes", "fa-star-half-alt", "Avaliações da turma"],
        ["transferencias", "fa-exchange-alt", "Transferências da turma"]]],
    ["Relatórios", [["pauta-turma", "fa-table", "Pauta da turma (para imprimir)"], ["notas-turma", "fa-file-pdf", "Notas da turma (PDF)"]]],
    ["Pré-pauta", [
        ["recalcular", "fa-sync-alt", "Recalcular pré-pauta"],
        ["justificar", "fa-calendar-times", "Justificar aula (dia sem aula)"],
        ["pre-pauta", "fa-calendar-plus", "Adicionar pré-pauta (aula a mais)"],
    ]],
    ["Turma", [
        ["alunos", "fa-user-plus", "Incluir ou remover alunos"],
        ["professor-sala", "fa-chalkboard-teacher", "Trocar professor ou sala"],
        ["copia", "fa-clone", "Criar turma a partir desta"],
    ]],
];

export function acaoTurma(acao, r) {
    if (acao === "ver-aulas") janelaAulas(r);
    else if (acao === "ver-alunos" || acao === "alunos") janelaAlunos(r);
    else if (acao === "recalcular") recalcular(r);
    else if (acao === "justificar") justificar(r);
    else if (acao === "pre-pauta") prePautaManual(r);
    else if (acao === "professor-sala") trocarProfessorSala(r);
    else if (acao === "copia") copia(r);
    else if (acao === "pauta-turma") pautaDaTurma({ turma: r.codigo, nomeTurma: r.descricao });
    else if (acao === "notas-turma") notasDaTurma(r.codigo);
    else if (acao === "transferencias") {
        abrirTelaFiltrada({
            chave: "pedagogia_transferencias", rota: "pedagogia/cadastros/transferencias", condicao: null,
            filtros: { texto: "", empresa: "", curso: "", turma: String(r.codigo), data_de: "", data_ate: "" },
        });
    }
    else if (acao === "avaliacoes") {
        abrirTelaFiltrada({
            chave: "pedagogia_avaliacoes", rota: "pedagogia/cadastros/avaliacoes", condicao: null,
            filtros: { texto: "", pendentes: "", empresa: "", curso: "", turma: String(r.codigo), disciplina: "", tipo: "", data_de: "", data_ate: "" },
        });
    }
    else if (acao === "pautas") {
        abrirTelaFiltrada({
            chave: "pedagogia_pautas", rota: "pedagogia/cadastros/pautas", condicao: null,
            filtros: { texto: "", situacao: "", empresa: "", curso: "", turma: String(r.codigo), disciplina: "", professor: "", data_de: "", data_ate: "" },
        });
    }
}
