import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { showSpinner, hideSpinner } from "../../../helpers/form.js";
import { escapar } from "../utils/listagem.js";

/*
 * Anexos do produto no cadastro (partial general/products/form_anexos.php), nas mesmas tabelas do "Anexar
 * documentos..." do SAX desktop (anexos_produto e anexos_produto_itens). Cada ação grava na hora pela API
 * (controllers/compra/produto_anexos.js), também na tela de visualização: consultar e baixar com 009.01; incluir,
 * alterar a descrição e remover com 009.03. Sem a permissão os botões continuam visíveis e o clique mostra
 * "Acesso Negado" (data-aviso-anexos do #produto_anexos); a API confere de novo.
 * Mais ações > Anexar documentos abre o cadastro com #anexos: a seção já vem aberta.
 */

let produto = "";
let anexos = [];

const LIMITE = 5 * 1024 * 1024;
const container = () => document.getElementById("produto_anexos");
const semPermissao = () => {
    const aviso = container()?.getAttribute("data-aviso-anexos") || "";
    return aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
};
const headersArquivo = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const url = (resto = "") => `/produto/${encodeURIComponent(produto)}/anexos${resto}`;

/** Envio multipart direto para a API (os helpers JSON não servem para arquivo). */
async function enviar(form) {
    showSpinner();
    try {
        const resposta = await fetch(window.api_url + url(), { method: "POST", headers: headersArquivo(), body: form });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    } finally {
        hideSpinner();
    }
}

function desenhar() {
    $("#anexos_produto_qtd").text(anexos.length).toggleClass("d-none", !anexos.length);
    if (!anexos.length) {
        $("#lista_anexos_produto").html('<p class="text-muted mb-0">Nenhum anexo.</p>');
        return;
    }
    $("#lista_anexos_produto").html(`<div class="lista-editavel">${anexos.map((a) => `
        <div class="item-editavel pb-2" data-id="${a.id}">
            <div class="d-flex flex-wrap align-items-start" style="gap:.5rem">
                <div class="flex-grow-1" style="min-width:0">
                    <div class="grid-titulo text-break">${escapar(a.descricao) || '<span class="text-muted">Sem descrição</span>'}</div>
                    <div class="grid-subtitulo">
                        ${a.tipo ? `<span class="badge badge-light">${escapar(a.tipo)}</span>` : ""}
                        ${a.data_cadastro ? `Incluído em ${dataBr(a.data_cadastro)}` : ""}${a.data_alteracao && a.data_alteracao !== a.data_cadastro ? ` · alterado em ${dataBr(a.data_alteracao)}` : ""}
                        ${a.disponivel ? ` · ${tamanho(a.tamanho)}` : ' · <span class="text-warning">sem conteúdo</span>'}
                    </div>
                </div>
                <div class="text-nowrap">
                    <button type="button" class="btn btn-sm btn-outline-secondary anexo-baixar" title="Baixar"${a.disponivel ? "" : " disabled"}><i class="fas fa-download"></i><span class="d-none d-sm-inline ml-1">Baixar</span></button>
                    <button type="button" class="btn btn-sm btn-outline-secondary anexo-editar" title="Alterar descrição" aria-label="Alterar descrição"${semPermissao()}><i class="fas fa-pen"></i></button>
                    <button type="button" class="btn btn-sm btn-outline-danger anexo-remover" title="Remover anexo" aria-label="Remover anexo"${semPermissao()}><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        </div>`).join("")}</div>`);
}

async function carregar() {
    const r = await api_requisicao("GET", url());
    if (!r.ok) {
        $("#lista_anexos_produto").html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? "Sem permissão para consultar os anexos." : "Não foi possível carregar os anexos.")}</p>`);
        return;
    }
    if (r.dados.indisponivel) {
        $("#lista_anexos_produto").html(`<div class="campo-alerta mb-0">${escapar(r.dados.indisponivel)}</div>`);
        return;
    }
    anexos = r.dados.itens || [];
    if (r.dados.formatos) $("#anexos_produto_formatos").text(`${r.dados.formatos} até 5 MB. Exige a permissão Alterar (009.03).`);
    desenhar();
}

function aplicar(r, titulo) {
    if (!r.ok) return avisarErroApi(r, titulo);
    anexos = (r.dados && r.dados.itens) || anexos;
    toastr["success"](r.dados.message || "Gravado.");
    desenhar();
}

async function incluir() {
    const { isConfirmed, value } = await Swal.fire({
        title: "Incluir anexo",
        html: `<div class="text-left">
            <div class="form-group"><label class="obrigatorio" for="swal_anexo_arquivo">Arquivo</label><input type="file" id="swal_anexo_arquivo" class="form-control-file" accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx"><div class="ajuda">PDF, imagens, Word ou Excel até 5 MB.</div></div>
            <div class="form-group mb-0"><label class="obrigatorio" for="swal_anexo_descricao">Descrição</label><input type="text" id="swal_anexo_descricao" class="form-control" maxlength="50" autocomplete="off" placeholder="Ex.: Ficha técnica"><div class="ajuda">Até 50 caracteres. Ao escolher o arquivo, o nome dele é sugerido.</div></div>
        </div>`,
        showCancelButton: true, confirmButtonText: "Incluir", cancelButtonText: "Cancelar", focusConfirm: false, confirmButtonColor: "#375265",
        didOpen: () => {
            const arquivo = document.getElementById("swal_anexo_arquivo");
            const descricao = document.getElementById("swal_anexo_descricao");
            // Como o desktop: sem descrição, sugere o nome do arquivo (sem a extensão)
            arquivo.addEventListener("change", () => {
                const f = (arquivo.files || [])[0];
                if (f && !descricao.value.trim()) descricao.value = f.name.replace(/\.[^.]+$/, "").slice(0, 50);
            });
            arquivo.focus();
        },
        preConfirm: () => {
            const descricao = document.getElementById("swal_anexo_descricao").value.trim();
            const arquivo = (document.getElementById("swal_anexo_arquivo").files || [])[0];
            const pendentes = [];
            if (!arquivo) pendentes.push("Arquivo");
            if (!descricao) pendentes.push("Descrição");
            if (pendentes.length) {
                Swal.showValidationMessage(`Preencha: ${pendentes.join(", ")}.`);
                return false;
            }
            if (arquivo.size > LIMITE) {
                Swal.showValidationMessage("O arquivo deve ter até 5 MB.");
                return false;
            }
            return { descricao, arquivo };
        },
    });
    if (!isConfirmed || !value) return;
    const form = new FormData();
    form.append("descricao", value.descricao);
    form.append("arquivo", value.arquivo);
    aplicar(await enviar(form), "Não foi possível incluir o anexo");
}

async function baixar(a) {
    showSpinner();
    let r;
    try {
        const resposta = await fetch(window.api_url + url(`/${a.id}?baixar=1`), { headers: headersArquivo() });
        if (resposta.ok) r = { ok: true, blob: await resposta.blob() };
        else {
            const dados = await resposta.json().catch(() => null);
            r = { ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
        }
    } catch (e) {
        r = { ok: false, status: 0, dados: null, mensagem: "" };
    } finally {
        hideSpinner();
    }
    if (!r.ok) return avisarErroApi(r, "Não foi possível baixar o anexo");
    const endereco = URL.createObjectURL(r.blob);
    const link = document.createElement("a");
    link.href = endereco;
    link.download = a.nome_arquivo || a.descricao || "anexo";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 30000);
}

function ligar() {
    $("#btn_incluir_anexo_produto").on("click", function () {
        if (!$(this).is("[data-sem-permissao]")) incluir();
    });
    const anexoDe = (el) => anexos.find((x) => x.id === Number($(el).closest(".item-editavel").data("id")));
    $("#lista_anexos_produto").on("click", ".anexo-baixar", function () { baixar(anexoDe(this)); });
    $("#lista_anexos_produto").on("click", ".anexo-editar:not([data-sem-permissao])", async function () {
        const a = anexoDe(this);
        const { isConfirmed, value } = await Swal.fire({
            title: "Descrição do anexo", input: "text", inputValue: a.descricao, inputAttributes: { maxlength: 50 },
            showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
            inputValidator: (v) => (!String(v || "").trim() ? "Informe a descrição." : undefined),
        });
        if (!isConfirmed) return;
        aplicar(await api_requisicao("PUT", url(`/${a.id}`), { descricao: String(value).trim() }), "Não foi possível alterar o anexo");
    });
    $("#lista_anexos_produto").on("click", ".anexo-remover:not([data-sem-permissao])", async function () {
        const a = anexoDe(this);
        const r = await Swal.fire({
            icon: "question", title: "Remover o anexo?", text: a.descricao || "", showCancelButton: true,
            confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!r.isConfirmed) return;
        aplicar(await api_requisicao("DELETE", url(`/${a.id}`)), "Não foi possível remover o anexo");
    });
}

/** modo: create | edit | view; codigo: o código do produto na rota da API. */
export function iniciarAnexos(modo, codigo) {
    if (!container()) return;
    // Mais ações > Anexar documentos: abre a seção e rola até ela
    if (location.hash === "#anexos") {
        $("#secao_anexos").collapse("show");
        setTimeout(() => container().scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    }
    if (modo === "create" || !codigo) return;
    produto = codigo;
    ligar();
    carregar();
}
