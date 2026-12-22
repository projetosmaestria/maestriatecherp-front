import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, escapar as esc, dataBr, base } from "../../helpers/acoes_registro.js";
import { frequenciaContrato } from "../presencas/frequencia.js";

/*
 * Pedagogia > Turmas > Avaliações (1061; desktop u_consultaavaliacao, u_cadastroavaliacao): o formulário com as notas
 * dos alunos (app/Views/pedagogia/cadastros/campos/avaliacoes.php), a prévia da listagem, o menu Mais ações, o desenho
 * das colunas e o relatório "Notas da turma". Decisões de 21/12/2026:
 *
 *   Turma primeiro; a disciplina só entre as do curso da turma. Turma, disciplina e tipo não mudam depois de lançada.
 *   Peso de 0,1 a 10 e a soma dos pesos da disciplina na turma até 10 (a tela mostra quanto ainda cabe).
 *   Nota de 0 a 10 com uma casa; em branco = sem nota (o aluno fica pendente e não entra na média). Enter passa para o
 *   próximo aluno. Na alteração aparecem também os alunos que entraram depois (em branco) e os que saíram da turma
 *   com nota (com o selo).
 * API: /avaliacao (GET /alunos, /:id/resumo, /turma/:turma/notas), que confere tudo de novo (422 com a lista).
 */

const numero = (v, casas = 1) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));
const peso = (v) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 }));
const vazio = '<span class="grid-subtitulo">—</span>';

const SITUACAO_NA_TURMA = {
    TRANSFERIDO: ["Transferido", "badge-warning"],
    REMOVIDO: ["Removido da turma", "badge-secondary"],
    FORA: ["Fora da turma", "badge-secondary"],
};
const seloNaTurma = (s) => (SITUACAO_NA_TURMA[s] ? ` <span class="badge ${SITUACAO_NA_TURMA[s][1]} align-middle">${SITUACAO_NA_TURMA[s][0]}</span>` : "");
const corNota = (v, minimo = 6) => (v === null || v === undefined || v === "" ? "" : Number(v) < minimo ? "text-danger" : "text-success");

/** Texto digitado -> número (aceita vírgula); null em branco; NaN inválido. */
function lerNota(texto) {
    const t = String(texto ?? "").trim().replace(",", ".");
    if (t === "") return null;
    const n = /^\d{1,2}(\.\d)?$/.test(t) ? Number(t) : NaN;
    return n <= 10 ? n : NaN;
}

// ---------------------------------------------------------------- formulário

const estado = { modo: "create", turmas: [], disciplinasCurso: {}, disciplinas: [], alunos: [], disponivel: 10, somaOutros: 0, avaliacoes: [], atual: null };

function opcoesDisciplina(turma) {
    const t = estado.turmas.find((x) => String(x.valor) === String(turma));
    const $d = $("#disciplina").empty();
    if (!t) {
        $d.append(new Option("Escolha a turma primeiro", ""));
        return;
    }
    const doCurso = (estado.disciplinasCurso[String(t.curso)] || []).map(String);
    $d.append(new Option("Escolha", ""));
    estado.disciplinas.filter((d) => doCurso.includes(String(d.valor))).forEach((d) => $d.append(new Option(d.texto, d.valor)));
    if ($d.find("option[value!='']").length === 1) $d.val($d.find("option[value!='']").val());
}

function desenharPesos() {
    const p = lerNota($("#peso").val());
    const pesoAtual = Number.isFinite(p) && p !== null ? p : Number(String($("#peso").val()).replace(",", ".")) || 0;
    const outros = estado.avaliacoes.filter((a) => !estado.atual || String(a.codigo) !== String(estado.atual));
    const soma = Math.round((estado.somaOutros + pesoAtual) * 100) / 100;
    const lista = outros.map((a) => `${esc(a.nome_tipo)} ${peso(a.peso)}`).join(" · ");
    $("#soma_pesos").html(estado.turmaEscolhida
        ? `<span class="font-weight-bold ${soma > 10 ? "text-danger" : soma === 10 ? "text-success" : ""}">${peso(soma)} de 10</span>${lista ? `<div class="grid-subtitulo">Outras: ${lista}</div>` : ""}`
        : "—");
    $("#ajuda_peso").text(estado.turmaEscolhida ? `Até ${peso(Math.max(estado.disponivel, 0))} nesta disciplina.` : "De 0,1 a 10.");
}

function resumoNotas() {
    const notas = estado.alunos.map((a) => lerNota($(`#nota_${a.contrato}`).val())).filter((n) => n !== null && Number.isFinite(n));
    const sem = estado.alunos.length - notas.length;
    const media = notas.length ? notas.reduce((s, n) => s + n, 0) / notas.length : null;
    $("#resumo_notas").html(estado.alunos.length
        ? `${notas.length} de ${estado.alunos.length} com nota${sem ? ` · <span class="text-warning">${sem} sem nota</span>` : ""}${media !== null ? ` · média ${numero(media)}` : ""}`
        : "");
}

function desenharAlunos(leitura) {
    const $c = $("#notas_alunos");
    if (!estado.alunos.length) {
        $c.html('<p class="text-muted mb-0">A turma não tem alunos ativos.</p>');
        resumoNotas();
        return;
    }
    $c.html(`<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr>
        <th>Aluno</th><th class="d-none d-sm-table-cell">Status do contrato</th><th style="width:7.5rem" class="text-right">Nota</th></tr></thead><tbody>
        ${estado.alunos.map((a, i) => `<tr>
            <td><div class="grid-titulo">${esc(a.nome)}${seloNaTurma(a.situacao_na_turma)}</div><div class="grid-subtitulo">Contrato ${esc(a.contrato)}</div></td>
            <td class="d-none d-sm-table-cell">${a.status_contrato ? `<span class="badge badge-light border">${esc(a.status_contrato)}</span>` : vazio}</td>
            <td class="text-right"><input type="text" inputmode="decimal" maxlength="4" autocomplete="off" class="form-control form-control-sm text-right nota-aluno"
                id="nota_${esc(a.contrato)}" data-indice="${i}" aria-label="Nota de ${esc(a.nome)}" placeholder="—"
                value="${a.nota === null || a.nota === undefined ? "" : esc(String(a.nota).replace(".", ","))}" ${leitura ? "disabled" : ""}></td></tr>`).join("")}
        </tbody></table></div>`);
    resumoNotas();
}

async function carregarAlunos({ turma, disciplina, avaliacao = "" }) {
    estado.turmaEscolhida = Boolean(turma && disciplina);
    if (!estado.turmaEscolhida) {
        estado.alunos = [];
        estado.avaliacoes = [];
        estado.somaOutros = 0;
        estado.disponivel = 10;
        $("#notas_alunos").html('<p class="text-muted mb-0">Escolha a turma e a disciplina para ver os alunos.</p>');
        resumoNotas();
        desenharPesos();
        return;
    }
    $("#notas_alunos").html('<p class="text-muted mb-0"><span class="spinner-border spinner-border-sm mr-1"></span> Carregando os alunos...</p>');
    const params = new URLSearchParams({ turma, disciplina, avaliacao });
    const r = await api_requisicao("GET", `/avaliacao/alunos?${params}`);
    if (!r.ok) {
        $("#notas_alunos").html(`<div class="alert alert-warning mb-0">${esc(r.mensagem || "Não foi possível carregar os alunos da turma.")}</div>`);
        return;
    }
    const d = r.dados;
    // Notas digitadas antes de trocar a disciplina continuam (mesmo contrato)
    const digitadas = {};
    $(".nota-aluno").each(function () { digitadas[this.id.replace("nota_", "")] = $(this).val(); });
    estado.alunos = (d.alunos || []).map((a) => ({ ...a, nota: digitadas[a.contrato] !== undefined && estado.modo === "create" ? digitadas[a.contrato] : a.nota }));
    estado.avaliacoes = d.avaliacoes || [];
    estado.somaOutros = Number(d.soma_outros) || 0;
    estado.disponivel = Number(d.disponivel ?? 10);
    desenharAlunos(estado.modo === "view");
    desenharPesos();
}

export const extrasAvaliacao = {
    async iniciar({ modo, marcarAlterado, opcoes }) {
        estado.modo = modo;
        estado.turmas = opcoes.turmas || [];
        estado.disciplinas = opcoes.disciplinas || [];
        estado.disciplinasCurso = opcoes.disciplinas_curso || {};
        const $t = $("#turma");
        estado.turmas.filter((t) => modo !== "create" || t.encerrada !== "S")
            .forEach((t) => $t.append(new Option(`${t.texto}${t.encerrada === "S" ? " (encerrada)" : ""}`, t.valor)));
        if (modo !== "create") {
            $("#turma, #disciplina, #tipo").prop("disabled", true);
            $("#ajuda_turma").text("A turma, a disciplina e o tipo não mudam depois de lançada; para outro tipo, lance outra avaliação.");
        }
        if (modo === "view") $("#ajuda_notas").text("Em branco: o aluno ainda não tem nota nesta avaliação (não entra na média).");

        $t.on("change", () => {
            opcoesDisciplina($t.val());
            carregarAlunos({ turma: $t.val(), disciplina: $("#disciplina").val() });
        });
        $("#disciplina").on("change", () => carregarAlunos({ turma: $t.val(), disciplina: $("#disciplina").val() }));
        $("#peso").on("input", desenharPesos);
        // Nota: só números e vírgula; Enter passa para o próximo aluno (no último, volta ao primeiro sem nota)
        $("#notas_alunos").on("input", ".nota-aluno", function () {
            const limpo = $(this).val().replace(".", ",").replace(/[^\d,]/g, "");
            if (limpo !== $(this).val()) $(this).val(limpo);
            $(this).removeClass("is-invalid");
            marcarAlterado();
            resumoNotas();
        });
        $("#notas_alunos").on("keydown", ".nota-aluno", function (e) {
            if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const $todos = $(".nota-aluno");
            const i = $todos.index(this) + (e.key === "ArrowUp" ? -1 : 1);
            if (i >= 0 && i < $todos.length) $todos.eq(i).trigger("focus").trigger("select");
            else if (e.key === "Enter") $("#btn_salvar").trigger("focus");
        });
        // Avaliação nova a partir de uma turma (Mais ações de Turmas ou da prévia): ?turma=&disciplina=
        const url = new URLSearchParams(location.search);
        if (modo === "create" && url.get("turma") && $t.find(`option[value='${Number(url.get("turma"))}']`).length) {
            $t.val(String(Number(url.get("turma")))).trigger("change");
            if (url.get("disciplina")) $("#disciplina").val(String(Number(url.get("disciplina")))).trigger("change");
        }
    },
    coletar() {
        const dados = {};
        if (estado.modo === "create") {
            dados.turma = String($("#turma").val() || "");
            dados.disciplina = String($("#disciplina").val() || "");
            dados.tipo = String($("#tipo").val() || "");
        }
        dados.notas = estado.alunos.map((a) => ({ contrato: a.contrato, nota: String($(`#nota_${a.contrato}`).val() ?? "").trim() }));
        return dados;
    },
    preencher(r) {
        if (!r.codigo) return;
        estado.atual = r.codigo;
        // Turma encerrada ou fora da lista: aparece só para esta avaliação
        if (!$("#turma").find(`option[value='${Number(r.turma)}']`).length) $("#turma").append(new Option(r.nome_turma, r.turma));
        $("#turma").val(String(r.turma));
        $("#disciplina").empty().append(new Option(r.nome_disciplina, r.disciplina)).val(String(r.disciplina));
        if (!$("#tipo").find(`option[value='${Number(r.tipo)}']`).length) $("#tipo").append(new Option(r.nome_tipo, r.tipo));
        $("#tipo").val(String(r.tipo));
        $("#peso").val(String(r.peso ?? "").replace(".", ","));
        estado.alunos = r.alunos || [];
        desenharAlunos(estado.modo === "view");
        $("#selos_cabecalho").html(Number(r.pendentes) ? `<span class="badge badge-warning">${r.pendentes} sem nota</span>` : '<span class="badge badge-success">Notas completas</span>');
        // Notas gravadas desta avaliação, os alunos que entraram depois (em branco) e quanto peso ainda cabe
        carregarAlunos({ turma: r.turma, disciplina: r.disciplina, avaliacao: r.codigo });
    },
    validar(d) {
        const pendentes = [];
        if (estado.modo === "create") {
            if (!d.turma) pendentes.push({ campo: "#turma", texto: "Turma" });
            if (!d.disciplina) pendentes.push({ campo: "#disciplina", texto: "Disciplina" });
            if (!d.tipo) pendentes.push({ campo: "#tipo", texto: "Tipo de avaliação" });
        }
        const p = Number(String($("#peso").val()).replace(",", "."));
        if (!String($("#peso").val()).trim()) pendentes.push({ campo: "#peso", texto: "Peso" });
        else if (!Number.isFinite(p) || p <= 0 || p > 10) pendentes.push({ campo: "#peso", texto: "Peso: maior que 0 e no máximo 10" });
        else if (estado.turmaEscolhida && p > estado.disponivel + 1e-9) pendentes.push({ campo: "#peso", texto: `Peso: a soma dos pesos da disciplina passaria de 10 (cabe até ${peso(Math.max(estado.disponivel, 0))})` });
        if (!$("#data").val()) pendentes.push({ campo: "#data", texto: "Data" });
        (d.notas || []).forEach((n) => {
            const v = lerNota(n.nota);
            if (v !== null && (!Number.isFinite(v) || v > 10)) {
                const a = estado.alunos.find((x) => String(x.contrato) === String(n.contrato));
                pendentes.push({ campo: `#nota_${n.contrato}`, texto: `Nota de ${a ? a.nome : `contrato ${n.contrato}`}: de 0 a 10, com uma casa (ex.: 8,5)` });
            }
        });
        if (estado.modo === "create" && estado.turmaEscolhida && !estado.alunos.length) pendentes.push({ campo: "#turma", texto: "A turma não tem alunos ativos" });
        return pendentes;
    },
};

// ---------------------------------------------------------------- listagem

export const DESENHOS_AVALIACAO = {
    avaliacao_titulo: (c, r) => `<div class="grid-titulo">${esc(r.nome_tipo || "—")}</div><div class="grid-subtitulo">${esc(r.nome_disciplina || "")}</div>`,
    avaliacao_turma: (c, r) => `<div>${esc(r.nome_turma || "")}</div><div class="grid-subtitulo">${esc(r.sigla_curso || r.nome_curso || "")}</div>`,
    avaliacao_peso: (c, r) => `<span class="grid-numero">${peso(r[c.dado])}</span>`,
    avaliacao_notas: (c, r) => `<span class="grid-numero">${Number(r.qtd_notas) || 0} de ${Number(r.qtd_alunos) || 0}</span>${Number(r.pendentes) ? `<div><span class="badge badge-warning">${r.pendentes} sem nota</span></div>` : ""}`,
    avaliacao_media: (c, r) => (r.media_turma === null || r.media_turma === undefined ? vazio
        : `<span class="grid-numero font-weight-bold ${corNota(r.media_turma)}">${numero(r.media_turma)}</span><div class="grid-subtitulo">${numero(r.menor_nota)} a ${numero(r.maior_nota)}</div>`),
    avaliacao_soma: (c, r) => `<span class="grid-numero ${Number(r[c.dado]) === 10 ? "text-success" : ""}">${peso(r[c.dado])} de 10</span>`,
};

export async function carregarResumoAvaliacao(codigo) {
    const r = await api_requisicao("GET", `/avaliacao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

export function desenharResumoAvaliacao(d) {
    const titulo = `${esc(d.nome_tipo)} ${Number(d.pendentes) ? `<span class="badge badge-warning ml-1">${d.pendentes} sem nota</span>` : '<span class="badge badge-success ml-1">Notas completas</span>'}`;
    const subtitulo = `${esc(d.nome_disciplina)} · ${esc(d.nome_turma)} · ${dataBr(d.data)}`;
    const pesos = (d.avaliacoes_disciplina || []).map((a) => linha(`${esc(a.nome_tipo)}${a.atual ? " <small class=\"text-muted\">(esta)</small>" : ""}`, peso(a.peso))).join("");
    const alunos = (d.alunos || []).map((a) => `<div class="d-flex align-items-start mb-1" style="gap:.5rem">
        <div class="mr-auto"><div>${esc(a.nome)}${seloNaTurma(a.situacao_na_turma)}</div>
            <a href="#" class="small" data-freq-contrato="${esc(a.contrato)}" data-freq-nome="${esc(a.nome)}">Frequência e notas</a></div>
        ${a.nota === null || a.nota === undefined ? '<span class="badge badge-warning">Sem nota</span>' : `<span class="grid-numero font-weight-bold ${corNota(a.nota)}">${numero(a.nota)}</span>`}</div>`).join("");
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Média da turma</small><strong class="${corNota(d.media_turma)}">${numero(d.media_turma)}</strong><small>${numero(d.menor_nota)} a ${numero(d.maior_nota)}</small></div>
            <div class="pd-indicador"><small>Notas</small><strong>${Number(d.qtd_notas) || 0} de ${Number(d.qtd_alunos) || 0}</strong><small>peso ${peso(d.peso)}</small></div>
        </div>
        <section class="pd-secao"><h3>Notas dos alunos</h3>${alunos || '<p class="text-muted mb-0">Nenhum aluno.</p>'}</section>
        <section class="pd-secao"><h3>Pesos da disciplina na turma</h3>${pesos}${linha("<b>Total</b>", `<b class="${Number(d.soma_pesos) === 10 ? "text-success" : ""}">${peso(d.soma_pesos)} de 10</b>`)}</section>
        ${String(d.obs || "").trim() ? `<section class="pd-secao"><h3>Observação</h3><p class="mb-0">${esc(d.obs)}</p></section>` : ""}
        <section class="pd-secao"><h3>Turma</h3>${linha("Curso", esc(d.nome_curso))}${linha("Empresa", esc(d.nome_empresa))}${linha("Lançada em", dataBr(d.data_cadastro))}</section>`;
    return { titulo, subtitulo, corpo };
}

export const MAIS_ACOES_AVALIACAO = () => [
    ["Consultar", [["turma", "fa-users", "Ver a turma"], ["pautas", "fa-clipboard-list", "Pautas de chamada da disciplina"],
        ["outras", "fa-star-half-alt", "Avaliações da disciplina na turma"]]],
    ["Relatórios", [["notas-turma", "fa-file-pdf", "Notas da turma (PDF)"]]],
    ["Lançar", [["nova", "fa-plus", "Outra avaliação nesta disciplina"]]],
];

/** "Notas da turma" (PDF): alunos × avaliações com a média, a frequência e a situação, por disciplina. */
export function notasDaTurma(turma, disciplina = "") {
    const params = disciplina ? `?${new URLSearchParams({ disciplina })}` : "";
    window.open(`${base()}/pedagogia/avaliacoes/relatorio/notas/${encodeURIComponent(turma)}${params}`, "_blank");
}

export function acaoAvaliacao(acao, r) {
    if (acao === "turma") location.href = `${base()}/pedagogia/cadastros/turmas/view/${encodeURIComponent(r.turma)}`;
    else if (acao === "notas-turma") notasDaTurma(r.turma, r.disciplina);
    else if (acao === "nova") location.href = `${base()}/pedagogia/cadastros/avaliacoes/create?turma=${encodeURIComponent(r.turma)}&disciplina=${encodeURIComponent(r.disciplina)}`;
    else if (acao === "pautas") {
        abrirTelaFiltrada({
            chave: "pedagogia_pautas", rota: "pedagogia/cadastros/pautas", condicao: null,
            filtros: { texto: "", situacao: "", empresa: "", curso: "", turma: String(r.turma), disciplina: String(r.disciplina), professor: "", data_de: "", data_ate: "" },
        });
    } else if (acao === "outras") {
        abrirTelaFiltrada({
            chave: "pedagogia_avaliacoes", rota: "pedagogia/cadastros/avaliacoes", condicao: null,
            filtros: { texto: "", pendentes: "", empresa: "", curso: "", turma: String(r.turma), disciplina: String(r.disciplina), tipo: "", data_de: "", data_ate: "" },
        });
    }
}

/** Confirmação da remoção: quantas notas saem junto (das avaliações selecionadas que estão na página). */
export function textoRemocaoAvaliacao(selecionadas) {
    const notas = selecionadas.reduce((s, r) => s + (Number(r && r.qtd_notas) || 0), 0);
    if (!selecionadas.length) return "";
    return notas ? `${notas === 1 ? "1 nota lançada sai" : `${notas} notas lançadas saem`} junto e a média dos alunos na disciplina muda.` : "Nenhuma nota lançada.";
}

/** Listagem: "Frequência e notas" do aluno na prévia (1059.01, que a API confere). */
export function iniciarAvaliacoes() {
    $(document).on("click", "[data-freq-contrato]", function (e) {
        e.preventDefault();
        frequenciaContrato($(this).data("freq-contrato"), $(this).data("freq-nome"));
    });
}
