import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarContaContabil } from "../../helpers/buscas/contabil.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Contábil > Linhas do DRE contábil (decisões em ../api/docs/contabil/balanco_dre_encerramento/01_levantamento.md). Lista
 * das linhas em ordem (↑/↓ grava a ordem) e, ao lado, a linha escolhida: tipo (contas ou subtotal), nome e contas. Sem
 * linhas, oferece o modelo pronto. Mostra as contas de resultado que não estão em nenhuma linha. Gravação com 167.06 na
 * API (/contabil_dre/linhas), com auditoria; sem a permissão, os botões continuam visíveis e mostram o aviso.
 */

const API = "/contabil_dre/linhas";
const TELA = "/accounting/income_statement_lines";
const TIPOS = { CONTAS: "Contas", SUBTOTAL: "Subtotal" };
const COR = { CONTAS: "badge-light border", SUBTOTAL: "badge-primary" };
const AJUDA_TIPO = { CONTAS: "Soma o valor das contas escolhidas. Pode ficar sem contas por enquanto.", SUBTOTAL: "Soma todas as linhas de contas acima desta." };
let linhas = [];
let livres = []; // contas de resultado que não estão em nenhuma linha
let atual = null; // { id (0 = nova), tipo, nome, contas: [...] }
let original = ""; // estado salvo, para o aviso de alterações não salvas
let historicoHtml = "";

const comContas = (tipo) => tipo === "CONTAS";

/** Sem a 167.06: mostra o aviso e devolve true. */
function bloqueado() {
    const aviso = avisoPermissao("configurar");
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

const tipoTela = () => $("#linha_tipo").val();
const estado = () => JSON.stringify(atual ? {
    tipo: tipoTela(), nome: $("#linha_nome").val().trim(),
    contas: comContas(tipoTela()) ? atual.contas.map((c) => c.conta) : [],
} : null);
const alterado = () => atual !== null && estado() !== original;

function subtitulo(l) {
    if (l.tipo === "SUBTOTAL") return "soma todas as linhas de contas acima";
    const contas = l.contas || [];
    if (!contas.length) return "sem contas";
    const primeira = `${contas[0].cod_contabil}${contas.length > 1 ? ` + ${contas.length - 1}` : ""}`;
    return `${escapar(primeira)} · ${contas.length} ${contas.length === 1 ? "conta" : "contas"}`;
}

function desenharLista() {
    $("#linhas_total").text(linhas.length ? `${linhas.length} ${linhas.length === 1 ? "linha" : "linhas"}` : "");
    $("#linhas_vazio").toggleClass("d-none", linhas.length > 0);
    $("#lista_linhas").html(linhas.map((l, i) => `
        <li class="list-group-item list-group-item-action d-flex align-items-start${atual && atual.id === l.id ? " bg-light" : ""}${l.tipo === "SUBTOTAL" ? " font-weight-bold" : ""}" data-id="${l.id}" style="cursor: pointer; gap: .5rem">
            <span class="badge badge-light border mt-1">${i + 1}</span>
            <div class="flex-grow-1" style="min-width: 0">
                <div class="grid-titulo">${escapar(l.nome)}
                    <span class="badge ${COR[l.tipo]} font-weight-normal">${TIPOS[l.tipo]}</span></div>
                <div class="grid-subtitulo font-weight-normal">${subtitulo(l)}</div>
            </div>
            <div class="btn-group-vertical btn-group-sm">
                <button type="button" class="btn btn-light border btn-mover" data-direcao="-1" title="Subir" aria-label="Subir ${escapar(l.nome)}" ${i === 0 ? "disabled" : ""}><i class="fas fa-chevron-up"></i></button>
                <button type="button" class="btn btn-light border btn-mover" data-direcao="1" title="Descer" aria-label="Descer ${escapar(l.nome)}" ${i === linhas.length - 1 ? "disabled" : ""}><i class="fas fa-chevron-down"></i></button>
            </div>
        </li>`).join(""));
}

function desenharContas() {
    const contas = atual.contas;
    $("#contas_total").text(contas.length ? `· ${contas.length}` : "");
    $("#lista_contas").html(contas.length ? contas.map((c) => `
        <tr data-conta="${c.conta}">
            <td>
                <div class="${c.sintetica ? "grid-titulo" : ""}">${escapar(c.nome)}${c.sintetica ? ' <span class="badge badge-secondary font-weight-normal">sintética</span>' : ""}${c.existe === false ? ' <span class="badge badge-warning">não existe mais</span>' : ""}</div>
                <div class="grid-subtitulo">${escapar(c.cod_contabil)} · reduzido ${escapar(c.conta)}</div>
            </td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-conta" title="Tirar da linha" aria-label="Tirar ${escapar(c.nome)} da linha"><i class="fas fa-times"></i></button></td>
        </tr>`).join("") : '<tr><td colspan="2" class="text-muted">Nenhuma conta. Clique em <strong>Adicionar conta</strong>.</td></tr>');
}

/** Contas de resultado sem linha, à vista quando nenhuma linha está aberta. */
function desenharLivres() {
    $("#card_livres").toggleClass("d-none", !linhas.length || !livres.length);
    $("#livres_total").text(`· ${livres.length}`);
    $("#lista_livres").html(livres.map((c) => `<li class="py-1 border-bottom">${escapar(c.cod_contabil)} ${escapar(c.nome)}</li>`).join(""));
}

/** Mostra os campos do tipo escolhido. */
function mostrarCamposDoTipo() {
    const tipo = tipoTela();
    $("#ajuda_tipo").text(AJUDA_TIPO[tipo] || "");
    $(".campo-contas").toggleClass("d-none", !comContas(tipo));
}

function limparAlertas() {
    $("#linha_nome").removeClass("is-invalid");
    $("#alerta_nome").addClass("d-none").text("");
}

function mostrarForm(linha) {
    atual = linha ? JSON.parse(JSON.stringify(linha)) : { id: 0, tipo: "CONTAS", nome: "", contas: [] };
    $("#form-linha").removeClass("d-none");
    $("#sem_selecao, #card_livres").addClass("d-none");
    $("#titulo_form").text(atual.id ? `Linha ${linhas.findIndex((l) => l.id === atual.id) + 1}: ${atual.nome}` : "Nova linha");
    $("#btnExcluirLinha").toggleClass("d-none", !atual.id);
    limparAlertas();
    $("#linha_tipo").val(atual.tipo);
    $("#linha_nome").val(atual.nome);
    mostrarCamposDoTipo();
    desenharContas();
    // Histórico da linha (só de uma linha gravada): a seção é recriada a cada troca
    $("#secao_historico_linha").html(atual.id ? historicoHtml : "");
    if (atual.id) iniciarHistorico({ tabela: "contabil_dre_linha", registroId: atual.id });
    original = estado();
    desenharLista();
    history.replaceState(null, "", `${window.base_url}${TELA}${atual.id ? `/${atual.id}` : ""}`);
}

function fecharForm() {
    atual = null;
    original = "";
    $("#form-linha").addClass("d-none");
    $("#sem_selecao").toggleClass("d-none", !linhas.length);
    desenharLivres();
    desenharLista();
}

/** Troca de linha com alterações não salvas: pergunta antes. */
async function podeSair() {
    if (!alterado()) return true;
    const r = await Swal.fire({
        icon: "warning", title: "Alterações não salvas", text: "Descartar as alterações desta linha?",
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#b42318",
    });
    return r.isConfirmed;
}

async function carregar(selecionar = null) {
    const r = await api_requisicao("GET", API);
    if (!r.ok || !r.dados) {
        avisarErroApi(r, "Não foi possível carregar as linhas");
        return;
    }
    linhas = r.dados.data || [];
    livres = r.dados.contas_livres || [];
    const escolhida = selecionar ? linhas.find((l) => l.id === selecionar) : null;
    if (escolhida) mostrarForm(escolhida);
    else fecharForm();
}

function validar() {
    const pendentes = [];
    const nome = $("#linha_nome").val().trim();
    if (!nome) pendentes.push({ campo: "#linha_nome", alerta: "#alerta_nome", texto: "Informe o nome da linha." });
    limparAlertas();
    for (const p of pendentes) {
        if (!p.alerta) continue;
        $(p.campo).addClass("is-invalid");
        $(p.alerta).removeClass("d-none").text(p.texto);
    }
    return pendentes;
}

async function salvar() {
    if (bloqueado()) return;
    const pendentes = validar();
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Revise a linha", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` });
        $(pendentes[0].campo).trigger("focus");
        return;
    }
    const tipo = tipoTela();
    const corpo = {
        tipo,
        nome: $("#linha_nome").val().trim(),
        contas: comContas(tipo) ? atual.contas.map((c) => c.conta) : [],
    };
    const r = await api_requisicao(atual.id ? "PUT" : "POST", atual.id ? `${API}/${atual.id}` : API, corpo);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível salvar a linha");
        return;
    }
    toastr.success(atual.id ? "Linha alterada." : "Linha incluída no fim da ordem.");
    original = "";
    await carregar(r.dados.id);
}

async function excluir() {
    if (bloqueado() || !atual || !atual.id) return;
    const r = await Swal.fire({
        icon: "warning", title: `Excluir a linha "${atual.nome}"?`,
        html: "A linha sai do DRE de todas as empresas. As contas continuam no plano contábil e ficam livres para outra linha.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!r.isConfirmed) return;
    const resposta = await api_requisicao("DELETE", `${API}/${atual.id}`);
    if (!resposta.ok) {
        avisarErroApi(resposta, "Não foi possível excluir a linha");
        return;
    }
    toastr.success(resposta.mensagem || "Linha excluída.");
    original = "";
    await carregar();
}

async function usarModelo() {
    if (bloqueado()) return;
    const r = await api_requisicao("POST", `${API}/modelo`, {});
    if (!r.ok) avisarErroApi(r, "Não foi possível criar as linhas");
    else toastr.success(r.dados.message);
    await carregar();
}

async function mover(id, direcao) {
    if (bloqueado()) return;
    const i = linhas.findIndex((l) => l.id === id);
    const j = i + direcao;
    if (i < 0 || j < 0 || j >= linhas.length) return;
    const ids = linhas.map((l) => l.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const r = await api_requisicao("PUT", `${API}/ordem`, { ids });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível mudar a ordem");
        return;
    }
    const r2 = await api_requisicao("GET", API);
    if (r2.ok && r2.dados) linhas = r2.dados.data || [];
    if (atual && atual.id) {
        // Mantém o que está sendo editado; só atualiza a posição no título
        $("#titulo_form").text(`Linha ${linhas.findIndex((l) => l.id === atual.id) + 1}: ${atual.nome}`);
    }
    desenharLista();
}

function adicionarConta() {
    if (!atual) return;
    buscarContaContabil({
        titulo: "Conta da linha",
        sinteticas: true,
        aoSelecionar: (r) => {
            const conta = Number(r.codigo);
            if (atual.contas.some((c) => c.conta === conta)) {
                toastr.info("Essa conta já está na linha.");
                return;
            }
            const outra = linhas.find((l) => l.id !== atual.id && (l.contas || []).some((c) => c.conta === conta));
            if (outra) {
                Swal.fire({ icon: "warning", title: "Conta já usada", text: `A conta ${r.cod_contabil || conta} já está na linha ${linhas.indexOf(outra) + 1} (${outra.nome}): uma conta só pode estar em uma linha.` });
                return;
            }
            atual.contas.push({ conta, cod_contabil: r.cod_contabil || "", nome: r.nome || "", sintetica: r.ana_sin === "S", existe: true });
            desenharContas();
        },
    });
}

$(async function () {
    historicoHtml = $("#secao_historico_linha").html();
    $("#secao_historico_linha").empty();

    $("#btnNovaLinha").on("click", async () => {
        if (bloqueado() || !(await podeSair())) return;
        mostrarForm(null);
        $("#linha_nome").trigger("focus");
    });
    $("#btnModelo").on("click", usarModelo);
    $("#lista_linhas").on("click", ".btn-mover", function (e) {
        e.stopPropagation();
        mover(Number($(this).closest("li").data("id")), Number($(this).data("direcao")));
    });
    $("#lista_linhas").on("click", "li", async function () {
        const id = Number($(this).data("id"));
        if (atual && atual.id === id) return;
        if (!(await podeSair())) return;
        mostrarForm(linhas.find((l) => l.id === id));
        // Em telas estreitas o formulário fica abaixo da lista
        if (window.matchMedia("(max-width: 991.98px)").matches) document.getElementById("form-linha").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#linha_tipo").on("change", () => {
        mostrarCamposDoTipo();
        limparAlertas();
    });
    $("#btnAdicionarConta").on("click", adicionarConta);
    $("#lista_contas").on("click", ".btn-remover-conta", function () {
        const conta = Number($(this).closest("tr").data("conta"));
        atual.contas = atual.contas.filter((c) => c.conta !== conta);
        desenharContas();
    });
    $("#btnSalvarLinha").on("click", salvar);
    $("#btnExcluirLinha").on("click", excluir);
    $("#btnCancelarLinha").on("click", async () => {
        if (!(await podeSair())) return;
        fecharForm();
        history.replaceState(null, "", `${window.base_url}${TELA}`);
    });
    $("#linha_nome").on("input", function () {
        $(this).removeClass("is-invalid");
        $(this).siblings(".campo-alerta").addClass("d-none");
    });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });

    await carregar(Number($(".tela").data("linha-inicial")) || null);
});
