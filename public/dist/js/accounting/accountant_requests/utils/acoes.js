import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, base, janela } from "../../../helpers/acoes_registro.js";

/*
 * Ações das pendências, usadas na listagem, na prévia e na página. A API diz em `pode` o que o lado do usuário (empresa ou
 * contador) pode fazer agora e confere a permissão: 1077.02 (responder, alterar, concluir, reabrir) e 1077.03 (cancelar, excluir).
 */

export const ROTA = "accounting/accountant_requests";
export const API = "/contador_pendencia";
export const COR = "#1e1d3f";
const CORES = { ABERTA: "warning", RESPONDIDA: "info", CONCLUIDA: "success", CANCELADA: "secondary" };
export const LADOS = { EMPRESA: "Empresa", CONTADOR: "Contador" };
export const selo = (r) => `<span class="badge badge-${CORES[r.situacao] || "secondary"}">${escapar(r.situacao_nome)}</span>`;
/** Com quem a pendência está; "Você" em destaque quando é o lado do usuário. */
export const aguardando = (r) => (!r.vez ? "" : r.minha_vez ? `<b>${LADOS[r.vez]}</b> <span class="badge badge-light border">você</span>` : LADOS[r.vez]);

/** "vence hoje", "vence em 3 dias", "venceu há 2 dias"; só enquanto espera a resposta. */
export function prazo(r) {
    if (r.faltam === null || r.faltam === undefined) return "";
    const n = Math.abs(r.faltam);
    const dias = `${n} ${n === 1 ? "dia" : "dias"}`;
    return r.faltam === 0 ? "vence hoje" : r.faltam > 0 ? `vence em ${dias}` : `venceu há ${dias}`;
}
export const corPrazo = (r) => (r.faltam === null || r.faltam === undefined ? "" : r.faltam < 0 ? "text-danger" : r.faltam <= 1 ? "font-weight-bold" : "");

/** Ninguém do outro lado recebeu o aviso: diz o que falta. */
export async function avisarSemDestinatario(dados, lado) {
    if (!dados || dados.avisados !== 0) return;
    await Swal.fire({
        icon: "info", title: "Ninguém foi avisado", confirmButtonColor: COR,
        text: lado === "EMPRESA" ? "Nenhum contador ativo tem acesso a esta empresa e às pendências. Confira o acesso dele em Colaboradores." : "Ninguém da empresa tem acesso às pendências no momento. Avise a empresa por outro meio.",
    });
}

/** Grava a ação; true quando deu certo. */
async function gravar(r, rota, corpo, erro, metodo = "POST") {
    const x = await api_requisicao(metodo, `${API}/${encodeURIComponent(r.codigo)}${rota}`, corpo);
    if (!x.ok) { await avisarErroApi(x, erro); return false; }
    toastr["success"](escapar(x.dados.message));
    return true;
}

export async function concluir(r) {
    const d = await Swal.fire({
        icon: "question", title: "Concluir a pendência?", text: r.situacao === "ABERTA" ? `"${r.titulo}" ainda espera uma resposta. Conclua se já está resolvida.` : `"${r.titulo}" sai das pendências em andamento.`,
        showCancelButton: true, confirmButtonText: "Concluir", cancelButtonText: "Voltar", confirmButtonColor: COR,
    });
    return d.isConfirmed && gravar(r, "/concluir", {}, "Não foi possível concluir");
}

const perguntarTexto = (opcoes, minimo, falta) => Swal.fire({
    showCancelButton: true, cancelButtonText: "Voltar", confirmButtonColor: COR, inputValidator: (v) => (String(v || "").trim().length < minimo ? falta : undefined), ...opcoes,
});

export async function reabrir(r) {
    const d = await perguntarTexto({ title: "Reabrir a pendência", input: "textarea", inputLabel: "O que ainda falta?", inputAttributes: { maxlength: 2000 }, confirmButtonText: "Reabrir" }, 1, "Escreva o que ainda falta.");
    return d.isConfirmed && gravar(r, "/reabrir", { texto: d.value.trim() }, "Não foi possível reabrir");
}

export async function cancelar(r) {
    const d = await perguntarTexto({
        icon: "warning", title: "Cancelar a pendência?", html: `${escapar(r.titulo)}<br>Ela continua na lista, como cancelada, com a conversa.`, input: "text", inputLabel: "Motivo",
        inputAttributes: { maxlength: 255, autocomplete: "off" }, confirmButtonText: "Cancelar a pendência", confirmButtonColor: "#c0392b",
    }, 5, "Informe o motivo, com pelo menos 5 caracteres.");
    return d.isConfirmed && gravar(r, "/cancelar", { motivo: d.value.trim() }, "Não foi possível cancelar");
}

/** Exclui as pendências (todas ou nenhuma). Devolve true quando excluiu. */
export async function excluir(codigos) {
    const varias = codigos.length > 1;
    const d = await Swal.fire({
        icon: "warning", title: varias ? `Excluir as ${codigos.length} pendências selecionadas?` : "Excluir a pendência?",
        text: "As mensagens e os arquivos também são apagados. Pendência que o outro lado já respondeu não é excluída: cancele.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#c0392b",
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("DELETE", API, { codigos: codigos.map(Number) });
    if (!r.ok) {
        if (r.status === 409) await Swal.fire({ icon: "warning", title: "Não foi possível excluir", html: String(r.mensagem).split("<br>").map(escapar).join("<br>"), confirmButtonColor: COR });
        else await avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](escapar(r.dados.message));
    return true;
}

/** Janela com o título e o prazo. aoConcluir() depois de gravar. */
export function alterar(r, aoConcluir) {
    const $m = janela("Alterar título e prazo", escapar(r.empresa), "");
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="alt_titulo" class="obrigatorio">Título</label><input type="text" id="alt_titulo" class="form-control" maxlength="120" autocomplete="off" value="${escapar(r.titulo)}"></div>
        <div class="form-group mb-0"><label for="alt_prazo">Prazo</label><input type="date" id="alt_prazo" class="form-control" max="2099-12-31" value="${escapar(r.prazo || "")}"><div class="ajuda">Deixe em branco se não houver prazo.</div></div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button><button type="button" class="btn btn-primary" id="btn_alterar">Salvar</button>');
    $m.on("click", "#btn_alterar", async function () {
        const titulo = $m.find("#alt_titulo").val().trim();
        if (!titulo) { $m.find("#alt_titulo").addClass("is-invalid").trigger("focus"); toastr["warning"]("Informe o título."); return; }
        const $b = $(this).prop("disabled", true);
        if (await gravar(r, "", { titulo, prazo: $m.find("#alt_prazo").val() }, "Não foi possível alterar", "PUT")) $m.one("hidden.bs.modal", () => aoConcluir()).modal("hide");
        else $b.prop("disabled", false);
    });
}

export function itensMenu(r, { naPagina = false } = {}) {
    const encerrada = r.situacao === "CONCLUIDA" ? "A pendência já foi concluída." : r.situacao === "CANCELADA" ? "A pendência foi cancelada." : "";
    const dono = r.meu_pedido ? "" : `Só ${r.lado === "CONTADOR" ? "o contador, que abriu a pendência," : "a empresa, que abriu a pendência,"} pode fazer isso.`;
    const falta = (pode, motivo) => ({ indisponivel: pode ? "" : motivo });
    return montarItens([
        ["Conversa", [...(naPagina ? [] : [["responder", "fa-reply", "Responder", { ...falta(r.pode.responder, encerrada) }]]),
            ["concluir", "fa-check", "Concluir", { permissao: "responder", ...falta(r.pode.concluir, encerrada || dono) }],
            ["reabrir", "fa-undo-alt", "Reabrir", { permissao: "responder", ...falta(r.pode.reabrir, r.situacao === "CONCLUIDA" ? dono : "Só a pendência concluída é reaberta.") }]]],
        ["Pendência", [["alterar", "fa-pen", "Alterar título e prazo", { permissao: "responder", ...falta(r.pode.alterar, encerrada || dono) }],
            ["cancelar", "fa-ban", "Cancelar", { permissao: "excluir", ...falta(r.pode.cancelar, encerrada || dono) }],
            ["excluir", "fa-trash-alt", "Excluir", falta(r.pode.excluir, dono || "Só é excluída a pendência aberta que o outro lado ainda não respondeu. As demais ficam no histórico: use Cancelar.")]]],
    ], { atributo: "acao-pendencia", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve a pendência; aoConcluir(excluidas) recarrega. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    const acoes = {
        responder: (r) => { location.href = `${base()}/${ROTA}/view/${encodeURIComponent(r.codigo)}#responder`; },
        concluir: async (r) => { if (await concluir(r)) aoConcluir(); },
        reabrir: async (r) => { if (await reabrir(r)) aoConcluir(); },
        alterar: (r) => alterar(r, () => aoConcluir()),
        cancelar: async (r) => { if (await cancelar(r)) aoConcluir(); },
        excluir: async (r) => { if (await excluir([r.codigo])) aoConcluir([r.codigo]); },
    };
    $(raiz).on("click", "[data-acao-pendencia]", function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (r) acoes[$(this).attr("data-acao-pendencia")](r);
    });
}
