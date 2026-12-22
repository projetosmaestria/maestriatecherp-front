import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { janela, consultar, falhou, escapar as esc, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Janelas da atividade extra classe (463): chamada (463.06) e escolha das matrículas para o certificado (463.07).
 *
 *   A chamada é por data: abre na primeira aula ainda sem chamada; a chamada feita pode ser corrigida (fica no
 *   histórico da atividade). Entram as matrículas ativas e as que já estavam na chamada daquela data.
 * API: GET/PUT /extra_classe/:id/chamada, GET /extra_classe/:id/resumo.
 */

const LIMITE_CERTIFICADOS = 10;

/** Certificados (PDF) de uma ou mais matrículas, até 10 por vez. */
export function abrirCertificados(codigos) {
    if (codigos.length > LIMITE_CERTIFICADOS) {
        Swal.fire({ icon: "info", title: `Até ${LIMITE_CERTIFICADOS} certificados por vez`, text: `Você marcou ${codigos.length} matrículas. Desmarque algumas e imprima em partes.` });
        return false;
    }
    window.open(`${base()}/pedagogia/extra_classe/certificados/${codigos.map(encodeURIComponent).join("-")}`, "_blank");
    return true;
}

export const abrirPauta = (codigo) => window.open(`${base()}/pedagogia/extra_classe/pauta/${encodeURIComponent(codigo)}`, "_blank");

export async function janelaCertificados(r) {
    const $m = janela("Certificados", esc(r.descricao), "modal-lg");
    let d;
    try { d = await consultar(`/extra_classe/${encodeURIComponent(r.codigo)}/resumo`); } catch (e) { return falhou($m, e); }
    const lista = d.matriculas || [];
    if (!lista.length) return $m.find(".modal-body").html('<p class="text-muted mb-0">A atividade não tem matrículas ativas.</p>');
    // Já vêm marcados os primeiros 10 que não faltaram a todas as aulas com chamada
    const marcadas = new Set(lista.filter((a) => a.presencas || !a.faltas).slice(0, LIMITE_CERTIFICADOS).map((a) => a.matricula));
    $m.find(".modal-body").html(`
        <p class="text-muted">Marque até ${LIMITE_CERTIFICADOS} alunos. A carga horária do certificado é a soma de todas as aulas da atividade, sem descontar as faltas.</p>
        <div class="list-group">${lista.map((a) => {
            const total = a.presencas + a.faltas;
            return `<label class="list-group-item d-flex align-items-center mb-0 font-weight-normal" style="gap:.6rem">
                <input type="checkbox" class="cert-aluno" value="${esc(a.matricula)}"${marcadas.has(a.matricula) ? " checked" : ""}>
                <span class="flex-grow-1">${esc(a.nome || `Matrícula ${a.matricula}`)}</span>
                <small class="text-muted text-nowrap">${total ? `${a.presencas} de ${total} presenças` : "Sem chamada"}</small></label>`;
        }).join("")}</div>`);
    const $emitir = $('<button type="button" class="btn btn-primary"></button>').appendTo($m.find(".modal-footer"));
    const marcados = () => $m.find(".cert-aluno:checked").map((i, el) => el.value).get();
    const atualizar = () => {
        const n = marcados().length;
        $emitir.prop("disabled", !n).html(`<i class="fas fa-award mr-1"></i> Emitir certificados (${n})`);
    };
    $m.on("change", ".cert-aluno", atualizar);
    $emitir.on("click", () => abrirCertificados(marcados()));
    atualizar();
    return $m;
}

export async function janelaChamada(r, recarregar) {
    const $m = janela("Chamada", esc(r.descricao), "modal-lg");
    const $gravar = $('<button type="button" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Gravar chamada</button>').appendTo($m.find(".modal-footer"));
    const url = `/extra_classe/${encodeURIComponent(r.codigo)}/chamada`;
    const marcas = new Map(); // matrícula -> "S" | "N" | ""
    let dados = null;
    let alterada = false;

    const contar = () => {
        const v = [...marcas.values()];
        const n = (x) => v.filter((y) => y === x).length;
        $m.find("#ch_total").text(`${n("S")} presente(s) · ${n("N")} falta(s)${n("") ? ` · ${n("")} sem marcar` : ""}`);
        $gravar.prop("disabled", !v.length || !alterada);
    };

    const pintar = () => $m.find(".ch-marca").each(function () {
        const ligado = marcas.get(String($(this).data("matricula"))) === $(this).data("valor");
        const cor = $(this).data("valor") === "S" ? "success" : "danger";
        $(this).toggleClass(`btn-${cor}`, ligado).toggleClass("btn-outline-secondary", !ligado).attr("aria-pressed", ligado);
    });

    const desenhar = () => {
        marcas.clear();
        alterada = false;
        const { datas, alunos } = dados;
        if (!datas.length) {
            $gravar.addClass("d-none");
            $m.find(".modal-body").html('<p class="text-muted mb-0">A atividade ainda não tem aulas. Inclua as aulas no cadastro para fazer a chamada.</p>');
            return;
        }
        alunos.forEach((a) => marcas.set(String(a.matricula), a.presente));
        const atual = datas.find((x) => x.data === dados.data) || {};
        $m.find(".modal-body").html(`
            <div class="d-flex flex-wrap align-items-end mb-3" style="gap:.75rem">
                <div style="min-width:14rem"><label for="ch_data" class="mb-1">Data da aula</label>
                    <select id="ch_data" class="form-control">${datas.map((x) => `<option value="${x.data}"${x.data === dados.data ? " selected" : ""}>${dataBr(x.data)}${x.com_chamada === "S" ? " (chamada feita)" : ""}</option>`).join("")}</select></div>
                ${alunos.length ? '<button type="button" class="btn btn-outline-secondary" id="ch_todos"><i class="fas fa-check-double mr-1"></i> Todos presentes</button>' : ""}
                <div class="text-muted small ml-auto" id="ch_total" aria-live="polite"></div>
            </div>
            <p class="grid-subtitulo mb-2">${(atual.horarios || []).map(esc).join(" · ")}</p>
            ${atual.com_chamada === "S" ? '<div class="alert alert-info py-2">Esta aula já tem chamada. Ao gravar, ela é corrigida e a mudança fica no histórico da atividade.</div>' : ""}
            ${alunos.length ? `<div class="list-group">${alunos.map((a) => `
                <div class="list-group-item d-flex align-items-center py-2" style="gap:.6rem">
                    <span class="flex-grow-1" style="min-width:0;overflow-wrap:anywhere">${esc(a.nome || `Matrícula ${a.matricula}`)}${a.ativo === "N" ? ' <span class="badge badge-secondary">Matrícula inativa</span>' : ""}</span>
                    <div class="btn-group flex-shrink-0" role="group" aria-label="Presença de ${esc(a.nome)}">
                        <button type="button" class="btn btn-sm ch-marca" data-matricula="${a.matricula}" data-valor="S">Presente</button>
                        <button type="button" class="btn btn-sm ch-marca" data-matricula="${a.matricula}" data-valor="N">Faltou</button>
                    </div></div>`).join("")}</div>` : '<p class="text-muted mb-0">A atividade não tem matrículas ativas.</p>'}`);
        pintar();
        contar();
    };

    const carregar = async (dia = "") => {
        try {
            dados = await consultar(`${url}${dia ? `?data=${dia}` : ""}`);
            desenhar();
        } catch (e) { $gravar.prop("disabled", true); falhou($m, e); }
    };

    const descartar = async () => !alterada || (await Swal.fire({
        icon: "question", title: "Descartar as marcações?", text: "A chamada desta data ainda não foi gravada.",
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Voltar", focusCancel: true,
    })).isConfirmed;

    $m.on("click", ".ch-marca", function () {
        marcas.set(String($(this).data("matricula")), $(this).data("valor"));
        alterada = true;
        pintar();
        contar();
    });
    $m.on("click", "#ch_todos", () => {
        marcas.forEach((v, k) => marcas.set(k, "S"));
        alterada = true;
        pintar();
        contar();
    });
    $m.on("change", "#ch_data", async function () {
        if (await descartar()) carregar(this.value);
        else $(this).val(dados.data);
    });
    // Fechar com marcações não gravadas pede confirmação
    let fechar = false;
    $m.on("hide.bs.modal", (e) => {
        if (fechar || !alterada) return;
        e.preventDefault();
        descartar().then((ok) => { if (ok) { fechar = true; $m.modal("hide"); } });
    });
    $gravar.on("click", async () => {
        $gravar.prop("disabled", true);
        const res = await api_requisicao("PUT", url, { data: dados.data, presencas: [...marcas].map(([matricula, presente]) => ({ matricula: Number(matricula), presente })) });
        if (!res.ok) {
            $gravar.prop("disabled", false);
            avisarErroApi(res, "Não foi possível gravar a chamada");
            return;
        }
        alterada = false;
        toastr["success"](res.mensagem || "Chamada gravada.", "Sucesso");
        $m.modal("hide");
        if (recarregar) recarregar();
    });
    await carregar();
}
