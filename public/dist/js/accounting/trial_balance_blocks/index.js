import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarContaContabil } from "../../helpers/buscas/contabil.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Contábil > Blocos do resumo do balancete (u_cadastroContasResumo.pas do desktop; decisões em
 * ../api/docs/contabil/resumo_balancete/01_levantamento.md). Lista dos blocos em ordem (↑/↓ grava a ordem) e, ao lado,
 * o bloco escolhido: nome, operação no resultado, linha de diferença e contas (analíticas ou sintéticas, pela busca
 * compartilhada de conta contábil). Gravação com 167.03 na API (/contabil_resumo_balancete/blocos), com auditoria e o
 * histórico de alterações do bloco. Sem a permissão, os botões continuam visíveis e mostram o aviso.
 */

const API = "/contabil_resumo_balancete/blocos";
let blocos = [];
let atual = null; // { id (0 = novo), nome, operacao, diferenca, contas: [...] }
let original = ""; // estado salvo, para o aviso de alterações não salvas
let historicoHtml = "";

const simbolo = { "+": "+", "-": "−", N: "·" };
const corOperacao = { "+": "badge-success", "-": "badge-danger", N: "badge-secondary" };
const textoOperacao = { "+": "soma", "-": "subtrai", N: "não entra" };

/** Sem a 167.03: mostra o aviso e devolve true. */
function bloqueado() {
    const aviso = avisoPermissao("configurar");
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

const estado = () => JSON.stringify(atual ? {
    nome: $("#bloco_nome").val().trim(), operacao: $("#bloco_operacao").val(), diferenca: $("#bloco_diferenca").val().trim(),
    contas: atual.contas.map((c) => c.conta),
} : null);
const alterado = () => atual !== null && estado() !== original;

function desenharLista() {
    $("#blocos_total").text(blocos.length ? `${blocos.length} ${blocos.length === 1 ? "bloco" : "blocos"}` : "");
    $("#blocos_vazio").toggleClass("d-none", blocos.length > 0);
    $("#lista_blocos").html(blocos.map((b, i) => `
        <li class="list-group-item list-group-item-action d-flex align-items-start${atual && atual.id === b.id ? " active-bloco bg-light" : ""}" data-id="${b.id}" style="cursor: pointer; gap: .5rem">
            <span class="badge badge-light border mt-1">${i + 1}</span>
            <div class="flex-grow-1" style="min-width: 0">
                <div class="grid-titulo text-truncate">${escapar(b.nome)}
                    <span class="badge ${corOperacao[b.operacao]} font-weight-normal" title="${escapar(b.operacao_texto)}">${simbolo[b.operacao]} ${textoOperacao[b.operacao]}</span></div>
                <div class="grid-subtitulo">${b.contas.length} ${b.contas.length === 1 ? "conta" : "contas"}${b.diferenca ? ` · depois: <i class="fas fa-equals"></i> ${escapar(b.diferenca)}` : ""}</div>
            </div>
            <div class="btn-group-vertical btn-group-sm">
                <button type="button" class="btn btn-light border btn-mover" data-direcao="-1" title="Subir" aria-label="Subir ${escapar(b.nome)}" ${i === 0 ? "disabled" : ""}><i class="fas fa-chevron-up"></i></button>
                <button type="button" class="btn btn-light border btn-mover" data-direcao="1" title="Descer" aria-label="Descer ${escapar(b.nome)}" ${i === blocos.length - 1 ? "disabled" : ""}><i class="fas fa-chevron-down"></i></button>
            </div>
        </li>`).join(""));
}

function desenharContas() {
    const contas = atual.contas;
    $("#contas_total").text(contas.length ? `· ${contas.length}` : "");
    $("#lista_contas").html(contas.length ? contas.map((c) => `
        <tr data-conta="${c.conta}">
            <td>
                <div class="${c.sintetica ? "grid-titulo" : ""}">${escapar(c.nome)}${c.sintetica ? ' <span class="badge badge-secondary font-weight-normal">sintética</span>' : ""}${c.ativa === false ? ' <span class="badge badge-light border">inativa</span>' : ""}${c.existe === false ? ' <span class="badge badge-warning">não existe mais</span>' : ""}</div>
                <div class="grid-subtitulo">${escapar(c.cod_contabil)} · reduzido ${escapar(c.conta)}</div>
            </td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-conta" title="Tirar do bloco" aria-label="Tirar ${escapar(c.nome)} do bloco"><i class="fas fa-times"></i></button></td>
        </tr>`).join("") : '<tr><td colspan="2" class="text-muted">Nenhuma conta. Clique em <strong>Adicionar conta</strong>.</td></tr>');
}

function mostrarForm(bloco) {
    atual = bloco ? JSON.parse(JSON.stringify(bloco)) : { id: 0, nome: "", operacao: "+", diferenca: "", contas: [] };
    $("#form-bloco").removeClass("d-none");
    $("#sem_selecao").addClass("d-none");
    $("#titulo_form").text(atual.id ? `Bloco ${blocos.findIndex((b) => b.id === atual.id) + 1}: ${atual.nome}` : "Novo bloco");
    $("#btnExcluirBloco").toggleClass("d-none", !atual.id);
    $("#bloco_nome").val(atual.nome).removeClass("is-invalid");
    $("#alerta_nome").addClass("d-none").text("");
    $("#bloco_operacao").val(atual.operacao);
    $("#bloco_diferenca").val(atual.diferenca);
    desenharContas();
    // Histórico do bloco (só de um bloco gravado): a seção é recriada a cada troca
    $("#secao_historico_bloco").html(atual.id ? historicoHtml : "");
    if (atual.id) iniciarHistorico({ tabela: "resumo_contabil", registroId: atual.id });
    original = estado();
    desenharLista();
    history.replaceState(null, "", `${window.base_url}/accounting/trial_balance_blocks${atual.id ? `/${atual.id}` : ""}`);
}

function fecharForm() {
    atual = null;
    original = "";
    $("#form-bloco").addClass("d-none");
    $("#sem_selecao").toggleClass("d-none", !blocos.length);
    desenharLista();
}

/** Troca de bloco com alterações não salvas: pergunta antes. */
async function podeSair() {
    if (!alterado()) return true;
    const r = await Swal.fire({
        icon: "warning", title: "Alterações não salvas", text: "Descartar as alterações deste bloco?",
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#b42318",
    });
    return r.isConfirmed;
}

async function carregar(selecionar = null) {
    const r = await api_requisicao("GET", API);
    if (!r.ok || !r.dados) {
        avisarErroApi(r, "Não foi possível carregar os blocos");
        return;
    }
    blocos = r.dados.data || [];
    const escolhido = selecionar ? blocos.find((b) => b.id === selecionar) : null;
    if (escolhido) mostrarForm(escolhido);
    else fecharForm();
}

function validar() {
    const pendentes = [];
    const nome = $("#bloco_nome").val().trim();
    if (!nome) pendentes.push({ campo: "#bloco_nome", texto: "Informe o nome do bloco." });
    else if (blocos.some((b) => b.id !== atual.id && b.nome.toLowerCase() === nome.toLowerCase())) pendentes.push({ campo: "#bloco_nome", texto: `Já existe um bloco com o nome "${nome}".` });
    if (!atual.contas.length) pendentes.push({ campo: "#btnAdicionarConta", texto: "Adicione ao menos uma conta ao bloco." });
    $("#bloco_nome").toggleClass("is-invalid", pendentes.some((p) => p.campo === "#bloco_nome"));
    const doNome = pendentes.find((p) => p.campo === "#bloco_nome");
    $("#alerta_nome").toggleClass("d-none", !doNome).text(doNome ? doNome.texto : "");
    return pendentes;
}

async function salvar() {
    if (bloqueado()) return;
    const pendentes = validar();
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Revise o bloco", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` });
        $(pendentes[0].campo).trigger("focus");
        return;
    }
    const corpo = {
        nome: $("#bloco_nome").val().trim(),
        operacao: $("#bloco_operacao").val(),
        diferenca: $("#bloco_diferenca").val().trim(),
        contas: atual.contas.map((c) => c.conta),
    };
    const r = await api_requisicao(atual.id ? "PUT" : "POST", atual.id ? `${API}/${atual.id}` : API, corpo);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível salvar o bloco");
        return;
    }
    toastr.success(atual.id ? "Bloco alterado." : "Bloco incluído no fim da ordem.");
    original = "";
    await carregar(r.dados.id);
}

async function excluir() {
    if (bloqueado() || !atual || !atual.id) return;
    const r = await Swal.fire({
        icon: "warning", title: `Excluir o bloco "${atual.nome}"?`,
        html: "O bloco e a lista de contas dele saem do resumo do balancete. As contas continuam no plano contábil.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!r.isConfirmed) return;
    const resposta = await api_requisicao("DELETE", `${API}/${atual.id}`);
    if (!resposta.ok) {
        avisarErroApi(resposta, "Não foi possível excluir o bloco");
        return;
    }
    toastr.success(resposta.mensagem || "Bloco excluído.");
    original = "";
    await carregar();
}

async function mover(id, direcao) {
    if (bloqueado()) return;
    const i = blocos.findIndex((b) => b.id === id);
    const j = i + direcao;
    if (i < 0 || j < 0 || j >= blocos.length) return;
    const ids = blocos.map((b) => b.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const r = await api_requisicao("PUT", `${API}/ordem`, { ids });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível mudar a ordem");
        return;
    }
    const emEdicao = atual ? { ...atual, alterado: alterado(), estadoTela: estado() } : null;
    const r2 = await api_requisicao("GET", API);
    if (r2.ok && r2.dados) blocos = r2.dados.data || [];
    if (emEdicao && emEdicao.id) {
        // Mantém o que está sendo editado; só atualiza a posição no título
        $("#titulo_form").text(`Bloco ${blocos.findIndex((b) => b.id === emEdicao.id) + 1}: ${emEdicao.nome}`);
    }
    desenharLista();
}

function adicionarConta() {
    if (!atual) return;
    buscarContaContabil({
        titulo: "Conta do bloco",
        sinteticas: true,
        aoSelecionar: (r) => {
            const conta = Number(r.codigo);
            if (atual.contas.some((c) => c.conta === conta)) {
                toastr.info("Essa conta já está no bloco.");
                return;
            }
            atual.contas.push({ conta, cod_contabil: r.cod_contabil || "", nome: r.nome || "", sintetica: r.ana_sin === "S", ativa: true, existe: true });
            atual.contas.sort((a, b) => (a.cod_contabil.toUpperCase() < b.cod_contabil.toUpperCase() ? -1 : a.cod_contabil.toUpperCase() > b.cod_contabil.toUpperCase() ? 1 : a.conta - b.conta));
            desenharContas();
        },
    });
}

$(async function () {
    historicoHtml = $("#secao_historico_bloco").html();
    $("#secao_historico_bloco").empty();

    $("#btnNovoBloco").on("click", async () => {
        if (bloqueado() || !(await podeSair())) return;
        mostrarForm(null);
        $("#bloco_nome").trigger("focus");
    });
    $("#lista_blocos").on("click", ".btn-mover", function (e) {
        e.stopPropagation();
        mover(Number($(this).closest("li").data("id")), Number($(this).data("direcao")));
    });
    $("#lista_blocos").on("click", "li", async function () {
        const id = Number($(this).data("id"));
        if (atual && atual.id === id) return;
        if (!(await podeSair())) return;
        mostrarForm(blocos.find((b) => b.id === id));
        // Em telas estreitas o formulário fica abaixo da lista
        if (window.matchMedia("(max-width: 991.98px)").matches) document.getElementById("form-bloco").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#btnAdicionarConta").on("click", adicionarConta);
    $("#lista_contas").on("click", ".btn-remover-conta", function () {
        const conta = Number($(this).closest("tr").data("conta"));
        atual.contas = atual.contas.filter((c) => c.conta !== conta);
        desenharContas();
    });
    $("#btnSalvarBloco").on("click", salvar);
    $("#btnExcluirBloco").on("click", excluir);
    $("#btnCancelarBloco").on("click", async () => {
        if (!(await podeSair())) return;
        fecharForm();
        history.replaceState(null, "", `${window.base_url}/accounting/trial_balance_blocks`);
    });
    $("#bloco_nome").on("input", () => $("#bloco_nome").removeClass("is-invalid") && $("#alerta_nome").addClass("d-none"));
    window.addEventListener("beforeunload", (e) => {
        if (!alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });

    await carregar(Number($(".tela").data("bloco-inicial")) || null);
});
