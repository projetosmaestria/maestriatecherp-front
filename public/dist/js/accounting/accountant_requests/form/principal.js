import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { API, ROTA, COR, LADOS, itensMenu, ligarAcoes, selo, aguardando, prazo, corPrazo, avisarSemDestinatario } from "../utils/acoes.js";
import { prepararCampo, conferir, ler, abrirAnexo, abreNoNavegador, icone, tamanho } from "../../utils/anexos.js";

/*
 * Pendência com o contador: abertura e página com a conversa. As mensagens enviadas não são alteradas. A API confere tudo de
 * novo, inclusive o tipo dos arquivos pelo conteúdo.
 */

const LISTAGEM = () => `${base()}/${ROTA}`;
let alterado = false;
let opcoes = {};

const val = (campo) => String($(`#${campo}`).val() || "").trim();
const escolhidos = () => Array.from($("#arquivos")[0].files);

async function revisar(falta) {
    falta.forEach(([c]) => $(`#${c}`).addClass("is-invalid"));
    await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${falta.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: COR });
    $(`#${falta[0][0]}`).trigger("focus");
}

/** Grava com os anexos lidos; devolve os dados da resposta, ou null (os campos continuam preenchidos). */
async function gravar($b, rota, corpo, erro) {
    const rotulo = $b.html();
    $b.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando…');
    let r = null;
    try {
        r = await api_requisicao("POST", rota, { ...corpo, arquivos: await ler(escolhidos()) });
        if (!r.ok) await avisarErroApi(r, erro);
    } catch (e) { toastr["error"](escapar(e.message)); }
    if (r && r.ok) { alterado = false; return r.dados; }
    $b.prop("disabled", false).html(rotulo);
    return null;
}

function ligarCampos() {
    prepararCampo($("#arquivos"), $("#ajuda_arquivos"), opcoes);
    $("#form-pendencia").on("input change", "input:not([type=hidden]), select, textarea", function () { alterado = true; $(this).removeClass("is-invalid"); });
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

/* ------------------------------------------------------------------ abertura */

async function abrirPendencia() {
    $(".is-invalid").removeClass("is-invalid");
    const falta = [["filial", "Empresa: escolha"], ["titulo", "Título: informe"], ["texto", "Descrição: escreva o que você precisa"]].filter(([c]) => !val(c));
    if ($("#prazo")[0].validity.badInput) falta.push(["prazo", "Prazo: a data não é válida"]);
    conferir(escolhidos(), opcoes).forEach((t) => falta.push(["arquivos", t]));
    if (falta.length) { revisar(falta); return; }
    const dados = await gravar($("#btn_salvar"), API, { filial: Number(val("filial")), titulo: val("titulo"), prazo: val("prazo"), texto: val("texto") }, "Não foi possível abrir a pendência");
    if (!dados) return;
    toastr["success"](escapar(dados.message));
    await avisarSemDestinatario(dados, opcoes.lado);
    setTimeout(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent(dados.codigo)}`), 500);
}

function iniciarAbertura() {
    const empresas = opcoes.empresas || [];
    if (empresas.length > 1) $("#filial").append('<option value="">Escolha</option>');
    empresas.forEach((o) => $("#filial").append($("<option>").val(o.valor).text(o.texto)));
    $("#ajuda_envio").text(opcoes.lado === "CONTADOR" ? "A empresa é avisada no sino do Maestria ERP." : "O contador é avisado no sino do Maestria ERP.");
    ligarCampos();
    $("#btn_salvar").prop("disabled", false).on("click", abrirPendencia);
    $(empresas.length > 1 ? "#filial" : "#titulo").trigger("focus");
}

/* ------------------------------------------------------------------ página */

const item = (rotulo, valor) => (valor ? `<div class="col-6 col-md-3 mb-3"><div class="text-muted small">${rotulo}</div><div style="word-break:break-word">${valor}</div></div>` : "");
const anexo = (a) => `<div class="conversa-anexo"><i class="fas ${icone(a.nome)} text-muted"></i><span class="conversa-arquivo">${escapar(a.nome)} <small class="text-muted text-nowrap">${tamanho(a.tamanho)}</small></span>
    <span class="text-nowrap">${abreNoNavegador(a.nome) ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-anexo="${a.codigo}" data-nome="${escapar(a.nome)}">Abrir</button> ` : ""}<button type="button" class="btn btn-sm btn-outline-secondary" data-anexo="${a.codigo}" data-nome="${escapar(a.nome)}" data-baixar>Baixar</button></span></div>`;
const mensagem = (m) => `<div class="conversa-mensagem${m.lado === opcoes.lado ? " conversa-minha" : ""}">
    <div class="conversa-autor"><b>${escapar(m.autor || m.lado_nome)}</b> · ${m.lado_nome} · ${dataBr(m.em)}</div>
    ${m.texto ? `<div class="conversa-texto">${escapar(m.texto)}</div>` : ""}${m.arquivos.map(anexo).join("")}</div>`;

function desenhar(p) {
    $("#titulo_pendencia").text(p.titulo);
    $("#dados_pendencia").html(`<div class="row">${item("Empresa", escapar(p.empresa))}${item("Situação", selo(p))}${item("Aguardando", aguardando(p))}
        ${item("Prazo", p.prazo ? `${dataBr(p.prazo)}${prazo(p) ? ` <span class="small ${corPrazo(p)}">(${prazo(p)})</span>` : ""}` : "Sem prazo")}
        ${item("Pedida por", `${escapar(p.aberta_por)} (${LADOS[p.lado].toLowerCase()})`)}${item("Em", dataBr(p.aberta_em))}${item("Motivo do cancelamento", escapar(p.motivo))}</div>`);
    $("#conversa").html(p.conversa.map(mensagem).join(""));
    $("#resposta").toggleClass("d-none", !p.pode.responder);
    $("#resposta_encerrada").toggleClass("d-none", p.pode.responder).text(p.situacao === "CONCLUIDA"
        ? `A pendência foi concluída.${p.pode.reabrir ? " Se ainda falta algo, use Mais ações > Reabrir." : ""}` : "A pendência foi cancelada e não recebe novas mensagens.");
    const aviso = avisoPermissao("responder");
    $("#acoes_pendencia").html(`<button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">Mais ações</button>
        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(p, { naPagina: true })}</div>`);
    $("#acoes_pendencia").after(p.pode.concluir ? `<button type="button" class="btn btn-primary" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-pendencia="concluir" data-codigo="${p.codigo}"`}><i class="fas fa-check mr-1"></i> Concluir</button>` : "");
}

async function iniciarPagina(id) {
    const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível abrir a pendência");
        location.href = LISTAGEM();
        return;
    }
    const pendencia = r.dados;
    desenhar(pendencia);
    iniciarHistorico({ tabela: "contador_pendencia", registroId: id });
    ligarCampos();
    ligarAcoes("#form-pendencia", { registro: () => pendencia, aoConcluir: (excluidas) => { alterado = false; if (excluidas) location.href = LISTAGEM(); else recarregar(); } });
    $("#conversa").on("click", "[data-anexo]", function () { abrirAnexo(`${API}/${encodeURIComponent(id)}/arquivo/${$(this).attr("data-anexo")}`, $(this).attr("data-nome"), this.hasAttribute("data-baixar")); });
    $("#btn_enviar").prop("disabled", false).on("click", async function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        $(".is-invalid").removeClass("is-invalid");
        const falta = conferir(escolhidos(), opcoes).map((t) => ["arquivos", t]);
        if (!val("texto") && !escolhidos().length) falta.push(["texto", "Escreva a mensagem ou anexe um arquivo"]);
        if (falta.length) { revisar(falta); return; }
        const dados = await gravar($(this), `${API}/${encodeURIComponent(id)}/mensagem`, { texto: val("texto") }, "Não foi possível enviar a mensagem");
        if (!dados) return;
        await avisarSemDestinatario(dados, opcoes.lado);
        recarregar();
    });
    if (location.hash === "#responder" && pendencia.pode.responder) {
        $("#resposta")[0].scrollIntoView({ block: "center" });
        $("#texto").trigger("focus");
    }
}

/** Recarrega a página (conversa, ações e histórico) sem voltar à caixa de resposta. */
function recarregar() {
    history.replaceState(null, "", location.pathname + location.search);
    location.reload();
}

export function iniciarFormulario(modo) {
    $(async function () {
        const r = await api_requisicao("GET", `${API}/opcoes`);
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível abrir a pendência");
            location.href = LISTAGEM();
            return;
        }
        opcoes = r.dados;
        if (modo === "view") await iniciarPagina($("#id").val());
        else iniciarAbertura();
    });
}
