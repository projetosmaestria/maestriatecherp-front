import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import { janela, consultar, falhou, listaPaginada } from "../../helpers/acoes_registro.js";

/*
 * Agendar ou alterar a reposição de uma falta (Pedagogia; desktop u_cadastropautareposicao): o mesmo formulário na
 * chamada da aula (../pautas/chamada.js) e na tela Reposições (../cadastros/reposicao.js).
 *   - Onde repor: em outra turma (mesmo curso; a turma que não pode receber aparece desabilitada com o motivo: status
 *     fora dos parâmetros do Pedagógico ou a aula perdida já dada) ou em um dia especial (horário, professor e sala
 *     obrigatórios). Em outra turma, professor, sala e horário vêm do horário da turma no dia quando não escolhidos.
 *   - Aviso de agenda (não bloqueia): professor ou sala ocupados no dia e horário (GET /reposicao/conflitos).
 *   - Alterar com a presença já registrada: só a observação muda.
 * API: GET /pauta/:id/turmas_reposicao e POST /pauta/:id/chamada/:controle/reposicao (agendar); GET /reposicao/:id/opcoes
 * e PUT /reposicao/:id (alterar). A API confere tudo de novo (422 com a lista dos problemas).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const base = () => window.base_url || "";
const DIAS = { DOMINGO: "domingo", "SEGUNDA-FEIRA": "segunda", "TERCA-FEIRA": "terça", "QUARTA-FEIRA": "quarta", "QUINTA-FEIRA": "quinta", "SEXTA-FEIRA": "sexta", SABADO: "sábado" };
const dias = (t) => String(t || "").split(",").map((d) => DIAS[d.trim().toUpperCase()] || d.trim().toLowerCase()).filter(Boolean).join(", ");

export const rotaGuia = (reposicao) => `${base()}/pedagogia/pautas/guia/${encodeURIComponent(reposicao)}`;

/** Histórico de observação do aluno (desktop "Visualizar histórico de observação"): { aluno, nome }. */
export function historicoObservacao(a) {
    listaPaginada({
        titulo: "Histórico de observação do aluno", subtitulo: esc(a.nome), url: `/cliente/${encodeURIComponent(a.aluno)}/historicos`, vazio: "Nenhuma observação registrada.",
        desenhar: (h) => `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.5rem"><strong>${dataBr(h.data)} ${esc(h.hora || "")}</strong><span class="grid-subtitulo">${[h.tipo ? esc(h.tipo) : "", h.usuario ? `por ${esc(h.usuario)}` : "", h.automatico === "S" ? "automático" : ""].filter(Boolean).join(" · ")}</span></div><div class="mt-1" style="white-space:pre-line">${esc(h.mensagem || "")}</div></div>`,
    });
}

/** Avisos de agenda devolvidos pela API depois de gravar. */
function mostrarAvisos(avisos) {
    if (Array.isArray(avisos) && avisos.length) toastr.warning(avisos.map(esc).join("<br>"), "Confira a agenda");
}

/**
 * Abre o formulário. Agendar: { pauta, controle, aluno, aula: { data, nome_disciplina } }. Alterar: { reposicao }.
 * aoGravar(resposta) é chamado depois de gravar (a lista recarrega).
 */
export async function abrirFormReposicao({ pauta, controle, aluno = "", aula = null, reposicao = null, aoGravar = null } = {}) {
    const alterar = !!reposicao;
    const $m = janela(alterar ? "Alterar reposição" : "Agendar reposição", alterar ? "" : esc(`${aluno} · aula de ${dataBr(aula && aula.data)} (${(aula && aula.nome_disciplina) || ""})`), "");
    let onde;
    try {
        onde = await consultar(alterar ? `/reposicao/${encodeURIComponent(reposicao)}/opcoes` : `/pauta/${encodeURIComponent(pauta)}/turmas_reposicao`);
    } catch (e) {
        falhou($m, e);
        return;
    }
    const atual = onde.reposicao || null;
    if (alterar) $m.find(".modal-header .grid-subtitulo").text(`${onde.aluno.nome} · aula de ${dataBr(onde.aula.data)} (${onde.aula.nome_disciplina}, ${onde.aula.nome_turma})`);
    const comPresenca = !!(atual && atual.presenca);
    const turmas = onde.turmas || [];
    const salas = onde.salas || [];
    let professor = atual ? Number(atual.professor) || null : null;
    $m.find(".modal-body").html(`
        ${comPresenca ? `<div class="alert alert-info py-2 small">A presença nesta reposição já foi registrada (${atual.presenca === "S" ? "compareceu" : "faltou"}): só a observação pode mudar. Para mudar o resto, retire a presença antes.</div>` : ""}
        <div class="form-group">
            <label class="obrigatorio" id="rep_rotulo_tipo">Onde repor</label>
            <select id="rep_tipo" class="form-control" data-segmentos aria-labelledby="rep_rotulo_tipo">
                <option value="OUTRA_TURMA">Em outra turma</option>
                <option value="DIA_ESPECIAL">Em um dia especial</option>
            </select>
        </div>
        <div class="form-group" id="rep_grupo_turma">
            <label for="rep_turma" class="obrigatorio">Turma</label>
            <select id="rep_turma" class="form-control"><option value="">Escolha</option>${turmas.map((t) => `<option value="${esc(t.valor)}" data-proxima="${esc(t.proxima_aula || "")}"${t.bloqueio ? " disabled" : ""}>${esc(t.texto)}${t.dias ? ` · ${esc(dias(t.dias))}` : ""}${t.bloqueio ? ` — ${esc(t.bloqueio)}` : t.proxima_aula ? ` · próxima aula da disciplina ${dataBr(t.proxima_aula)}` : ""}</option>`).join("")}</select>
            <small class="ajuda">Turmas do mesmo curso que ainda não tiveram esta aula. Professor, sala e horário vêm do horário da turma no dia, se você não escolher.</small>
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-sm-4"><label for="rep_data" class="obrigatorio">Data</label><input type="date" id="rep_data" class="form-control" min="${esc(String((onde.aula && onde.aula.data) || (aula && aula.data) || "").slice(0, 10))}"></div>
            <div class="form-group col-6 col-sm-4"><label for="rep_inicio" class="rep-hora-obrig">Início</label><input type="time" id="rep_inicio" class="form-control"></div>
            <div class="form-group col-6 col-sm-4"><label for="rep_fim" class="rep-hora-obrig">Fim</label><input type="time" id="rep_fim" class="form-control"></div>
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-sm-6"><label for="rep_professor" class="rep-hora-obrig">Professor</label>
                <div class="input-group"><input type="text" id="rep_professor" class="form-control" readonly placeholder="Do horário da turma">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="rep_btn_professor" title="Escolher o professor"><i class="fas fa-search"></i></button></div></div></div>
            <div class="form-group col-12 col-sm-6"><label for="rep_sala" class="rep-hora-obrig">Sala</label>
                <select id="rep_sala" class="form-control"><option value="">Do horário da turma</option>${salas.map((s) => `<option value="${esc(s.valor)}">${esc(s.texto)}</option>`).join("")}</select></div>
        </div>
        <div class="campo-alerta d-none mb-3" id="rep_conflitos" role="status"></div>
        <div class="form-group mb-0"><label for="rep_justificativa">Observação</label><textarea id="rep_justificativa" class="form-control" rows="2" maxlength="5000"></textarea></div>`);
    if (atual) {
        $m.find("#rep_tipo").val(atual.tipo);
        if (atual.turma) $m.find("#rep_turma").val(String(atual.turma));
        $m.find("#rep_data").val(atual.data);
        $m.find("#rep_inicio").val(atual.inicio);
        $m.find("#rep_fim").val(atual.fim);
        $m.find("#rep_professor").val(atual.nome_professor || "");
        $m.find("#rep_sala").val(String(atual.sala || ""));
        $m.find("#rep_justificativa").val(atual.justificativa || "");
        // A turma atual pode ter passado a ser bloqueada (ex.: já deu a aula): continua escolhida
        $m.find(`#rep_turma option[value="${atual.turma}"]`).prop("disabled", false);
    }
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    if (comPresenca) {
        $m.find("#rep_tipo, #rep_turma, #rep_data, #rep_inicio, #rep_fim, #rep_sala, #rep_btn_professor").prop("disabled", true);
        $m.find(".tn-segmentos button").prop("disabled", true);
    }

    const ajustarTipo = () => {
        const especial = $m.find("#rep_tipo").val() === "DIA_ESPECIAL";
        $m.find("#rep_grupo_turma").toggleClass("d-none", especial);
        $m.find(".rep-hora-obrig").toggleClass("obrigatorio", especial);
        $m.find("#rep_professor").attr("placeholder", especial ? "Escolha" : "Do horário da turma");
        $m.find("#rep_sala option:first").text(especial ? "Escolha" : "Do horário da turma");
    };
    $m.find("#rep_tipo").on("change", () => { ajustarTipo(); conferirAgenda(); });
    ajustarTipo();
    $m.find("#rep_turma").on("change", function () {
        const proxima = $(this).find("option:selected").data("proxima");
        if (proxima) $m.find("#rep_data").val(proxima);
        // Outra turma: professor, sala e horário voltam a vir do horário dela
        professor = null;
        $m.find("#rep_professor, #rep_inicio, #rep_fim").val("");
        $m.find("#rep_sala").val("");
        conferirAgenda();
    });
    $m.find("#rep_btn_professor").on("click", () => buscarColaborador({
        titulo: "Professor da reposição",
        aoSelecionar: (c) => { professor = Number(c.codigo); $m.find("#rep_professor").val(nomeColaborador(c)); conferirAgenda(); },
    }));

    // Aviso de agenda enquanto preenche (com professor/sala e horário já escolhidos)
    let temporizador = null;
    function conferirAgenda() {
        clearTimeout(temporizador);
        temporizador = setTimeout(async () => {
            const q = {
                data: $m.find("#rep_data").val(), hora_inicio: $m.find("#rep_inicio").val(), hora_fim: $m.find("#rep_fim").val(),
                professor: professor || "", sala: $m.find("#rep_sala").val() || "", turma: $m.find("#rep_tipo").val() === "OUTRA_TURMA" ? $m.find("#rep_turma").val() || "" : "",
                ignorar: reposicao || "",
            };
            const $c = $m.find("#rep_conflitos");
            if (comPresenca || !q.data || !q.hora_inicio || !q.hora_fim || (!q.professor && !q.sala)) { $c.addClass("d-none"); return; }
            try {
                const r = await consultar(`/reposicao/conflitos?${new URLSearchParams(q)}`);
                const avisos = (r && r.avisos) || [];
                $c.toggleClass("d-none", !avisos.length).html(avisos.length ? `<i class="fas fa-exclamation-triangle mr-1"></i><strong>Confira a agenda:</strong><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : "");
            } catch (e) {
                $c.addClass("d-none");
            }
        }, 300);
    }
    $m.find("#rep_data, #rep_inicio, #rep_fim, #rep_sala").on("change", conferirAgenda);
    conferirAgenda();

    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="rep_salvar"><i class="fas fa-save mr-1"></i> ${alterar ? "Salvar" : "Agendar"}</button>`);
    $m.find("#rep_salvar").on("click", async () => {
        const tipo = $m.find("#rep_tipo").val();
        const corpo = {
            tipo, turma: tipo === "OUTRA_TURMA" ? $m.find("#rep_turma").val() : null, data: $m.find("#rep_data").val(),
            hora_inicio: $m.find("#rep_inicio").val(), hora_fim: $m.find("#rep_fim").val(), professor, sala: $m.find("#rep_sala").val() || null,
            justificativa: $m.find("#rep_justificativa").val().trim(),
        };
        const faltam = [];
        if (tipo === "OUTRA_TURMA" && !corpo.turma) faltam.push(["#rep_turma", "Turma"]);
        if (!corpo.data) faltam.push(["#rep_data", "Data"]);
        if (tipo === "DIA_ESPECIAL") {
            if (!corpo.hora_inicio || !corpo.hora_fim) faltam.push(["#rep_inicio", "Início e fim"]);
            if (!professor) faltam.push(["#rep_btn_professor", "Professor"]);
            if (!corpo.sala) faltam.push(["#rep_sala", "Sala"]);
        }
        if (faltam.length) {
            await Swal.fire({ icon: "warning", title: "Falta preencher", html: `<ul class="text-left mb-0">${faltam.map(([, f]) => `<li>${f}</li>`).join("")}</ul>` });
            $m.find(faltam[0][0]).trigger("focus");
            return;
        }
        const $b = $m.find("#rep_salvar").prop("disabled", true);
        const r = await api_requisicao(alterar ? "PUT" : "POST", alterar ? `/reposicao/${encodeURIComponent(reposicao)}` : `/pauta/${encodeURIComponent(pauta)}/chamada/${encodeURIComponent(controle)}/reposicao`, corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            avisarErroApi(r, alterar ? "Não foi possível alterar a reposição" : "Não foi possível agendar a reposição");
            return;
        }
        $m.modal("hide");
        mostrarAvisos(r.dados && r.dados.avisos);
        if (alterar) {
            toastr.success(r.mensagem || "Reposição alterada.");
        } else {
            const { isConfirmed } = await Swal.fire({ icon: "success", title: "Reposição agendada", text: "Quer imprimir a guia de reposição para o aluno?", showCancelButton: true, confirmButtonText: "Imprimir guia", cancelButtonText: "Agora não" });
            if (isConfirmed && r.dados && r.dados.reposicao) window.open(rotaGuia(r.dados.reposicao), "_blank");
        }
        if (aoGravar) await aoGravar(r);
    });
}
