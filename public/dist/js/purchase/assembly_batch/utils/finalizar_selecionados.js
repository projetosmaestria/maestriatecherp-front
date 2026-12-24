import { escapar } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * "Finalizar selecionados" da listagem de Lotes de montagem (063.07), no lugar do "Todos os lotes abertos em exibição" do
 * desktop. Cada lote é finalizado sozinho (POST /lote_montagem/:id/efetivar, uma transação por lote) e movimenta o
 * estoque como na finalização normal. O lote que pede lote/série, é de "Criar Montagem", foi gerado por rotina, não tem
 * produtos ou não tem estoque continua aberto, com o motivo; um problema não impede os outros.
 */

export const MAX_FINALIZAR = 50;
const COR = "#375265";
const lotes = (n) => `${n} ${n === 1 ? "lote" : "lotes"}`;

function motivo(res) {
    const d = res.dados || {};
    if (Array.isArray(d.lotes_necessarios) && d.lotes_necessarios.length) {
        const nomes = [...new Set(d.lotes_necessarios.map((x) => `${x.produto} - ${x.descricao}`))];
        return `Pede o lote/série de ${nomes.join(", ")}. Finalize este lote sozinho para informar.`;
    }
    const lista = d.problemas || d.bloqueados;
    if (Array.isArray(lista) && lista.length) return `${res.mensagem} ${lista.filter((x) => typeof x === "string").join("; ")}`.trim();
    if (res.mensagem) return res.mensagem;
    return res.status ? `Erro no servidor (HTTP ${res.status}).` : "Sem resposta do servidor: confira a situação deste lote antes de tentar de novo.";
}

export async function finalizarSelecionados(codigos, aoConcluir) {
    const lista = [...new Set(codigos.map(String).filter(Boolean))].sort((a, b) => a - b);
    if (!lista.length) return;
    if (lista.length > MAX_FINALIZAR) {
        Swal.fire({ icon: "info", title: "Muitos lotes", text: `Finalize até ${MAX_FINALIZAR} lotes por vez (${lista.length} selecionados).`, confirmButtonColor: COR });
        return;
    }
    const c = await Swal.fire({
        icon: "question",
        title: `Finalizar ${lotes(lista.length)}?`,
        html: `<p class="mb-2">Em cada lote, os produtos montados <b>entram no estoque</b> e os componentes <b>saem dele</b>. Quando parte já foi produzida, só o que falta é movimentado.</p>
            <p class="mb-2">O lote que pede lote/série, é de "Criar Montagem", é automático, não tem produtos ou não tem estoque suficiente continua aberto, e o motivo aparece no fim.</p>
            <p class="small text-muted mb-0">Depois de finalizado, o lote só pode ser reaberto (a reabertura não estorna o estoque).</p>`,
        showCancelButton: true, confirmButtonText: "Finalizar", cancelButtonText: "Voltar", confirmButtonColor: COR,
    });
    if (!c.isConfirmed) return;

    let parar = false;
    Swal.fire({
        title: "Finalizando os lotes", html: '<div id="andamento_finalizar" aria-live="polite"></div>',
        showConfirmButton: false, showCancelButton: true, cancelButtonText: "Parar", allowOutsideClick: false, allowEscapeKey: false,
    }).then((r) => { if (r.dismiss === Swal.DismissReason.cancel) parar = true; });

    const feitos = [];
    const abertos = [];
    let semPermissao = null;
    for (const codigo of lista) {
        if (parar) break;
        $("#andamento_finalizar").text(`Lote ${codigo} (${feitos.length + abertos.length + 1} de ${lista.length})`);
        const res = await api_requisicao("POST", `/lote_montagem/${codigo}/efetivar`, { em_lote: true }, { silencioso: true });
        if (res.status === 401 || res.status === 403) { semPermissao = res; break; }
        if (res.ok) feitos.push({ codigo, avisos: (res.dados && res.dados.avisos) || [] });
        else abertos.push({ codigo, motivo: motivo(res) });
    }
    const naoIniciados = lista.length - feitos.length - abertos.length;
    if (semPermissao) await avisarErroApi(semPermissao, "Não foi possível finalizar os lotes");
    if (!semPermissao || feitos.length || abertos.length) await mostrarResultado(feitos, abertos, naoIniciados);
    if (aoConcluir) aoConcluir();
}

function mostrarResultado(feitos, abertos, naoIniciados) {
    const avisos = feitos.filter((f) => f.avisos.length);
    const item = (codigo, texto) => `<li class="mb-1"><b>Lote ${escapar(codigo)}</b>: ${escapar(texto)}</li>`;
    return Swal.fire({
        icon: abertos.length || naoIniciados ? "warning" : "success",
        title: feitos.length ? `${lotes(feitos.length)} ${feitos.length === 1 ? "finalizado" : "finalizados"}` : "Nenhum lote foi finalizado",
        html: `<div class="text-left" style="max-height: 50vh; overflow-y: auto">
            ${feitos.length ? `<p class="mb-2">Finalizados: ${feitos.map((f) => escapar(f.codigo)).join(", ")}.</p>` : ""}
            ${avisos.length ? `<p class="mb-1"><b>Avisos</b></p><ul class="small pl-3">${avisos.map((f) => item(f.codigo, f.avisos.join(" "))).join("")}</ul>` : ""}
            ${abertos.length ? `<p class="mb-1"><b>${abertos.length === 1 ? "Não foi finalizado" : "Não foram finalizados"}</b></p><ul class="small pl-3 mb-2">${abertos.map((a) => item(a.codigo, a.motivo)).join("")}</ul>` : ""}
            ${naoIniciados ? `<p class="mb-0">${lotes(naoIniciados)} ${naoIniciados === 1 ? "não chegou a ser processado" : "não chegaram a ser processados"}.</p>` : ""}
        </div>`,
        confirmButtonText: "Fechar", confirmButtonColor: COR,
    });
}
