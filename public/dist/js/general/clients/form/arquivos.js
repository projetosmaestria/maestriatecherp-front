import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { showSpinner, hideSpinner } from "../../../helpers/form.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { escapar } from "../utils/listagem.js";

/*
 * Fotos, anexos e produtos que o cliente possui no cadastro de clientes (partial general/clients/form_arquivos.php).
 * Como no SAX desktop, ficam nas mesmas tabelas (fotos_clie, anexos_cliente, prod_clie). Cada ação grava na hora pela
 * API (controllers/geral/cliente_arquivos.js), também na tela de visualização; as permissões são conferidas na API
 * e, sem elas, os botões continuam visíveis e o clique mostra "Acesso Negado" (data-aviso-* do #cliente_arquivos).
 */

let cliente = "";
let fotos = [];
let anexos = [];
let produtos = [];
let regrasProduto = null;
let opcoesMaquina = { maquinas: [], marcas: [] };
const urls = new Map();

const container = () => document.getElementById("cliente_arquivos");
const aviso = (acao) => container()?.getAttribute(`data-aviso-${acao}`) || "";
const semPermissao = (acao) => {
    const a = aviso(acao);
    return a ? ` data-sem-permissao="${escapar(a)}"` : "";
};
const headersArquivo = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const confirmar = async (titulo, texto) => {
    const r = await Swal.fire({ icon: "question", title: titulo, text: texto || "", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
    return r.isConfirmed || r.value;
};
const contar = (id, qtd) => $(id).text(qtd).toggleClass("d-none", !qtd);

/** Envio multipart direto para a API (os helpers JSON não servem para arquivo). */
async function enviarArquivo(caminho, form) {
    showSpinner();
    try {
        const resposta = await fetch(window.api_url + caminho, { method: "POST", headers: headersArquivo(), body: form });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    } finally {
        hideSpinner();
    }
}

/** Conteúdo protegido (foto ou anexo) com o token, como Blob; erro no formato de api_requisicao. */
async function baixarBlob(caminho) {
    try {
        const resposta = await fetch(window.api_url + caminho, { headers: headersArquivo() });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            return { ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
        }
        return { ok: true, blob: await resposta.blob() };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

// ===================================================== Fotos =====================================================

async function urlFoto(f, largura) {
    const chave = `${f.codigo}-${f.seq}-${largura || 0}`;
    if (!urls.has(chave)) {
        const r = await baixarBlob(`/cliente/${cliente}/fotos/${f.codigo}${largura ? `?largura=${largura}` : ""}`);
        urls.set(chave, r.ok ? URL.createObjectURL(r.blob) : "");
    }
    return urls.get(chave);
}

function desenharFotos() {
    contar("#fotos_cliente_qtd", fotos.length);
    if (!fotos.length) {
        $("#lista_fotos_cliente").html('<p class="text-muted mb-0">Nenhuma foto.</p>');
        return;
    }
    $("#lista_fotos_cliente").html(fotos.map((f) => `
        <figure class="foto-produto" data-codigo="${f.codigo}">
            <a href="#" class="foto-ampliar" title="Ampliar"><div class="foto-miniatura text-muted small py-4" style="min-height:120px">Carregando...</div></a>
            <figcaption>
                <div class="text-truncate" title="${escapar(f.descricao)}">${escapar(f.descricao) || '<span class="text-muted">Sem descrição</span>'}</div>
                <button type="button" class="btn btn-link btn-sm p-0 foto-editar" title="Alterar descrição"${semPermissao("fotos")}><i class="fas fa-pen"></i></button>
                <button type="button" class="btn btn-link btn-sm text-danger p-0 ml-2 foto-remover" title="Remover foto"${semPermissao("fotos")}><i class="fas fa-trash-alt"></i></button>
            </figcaption>
        </figure>`).join(""));
    fotos.forEach(async (f) => {
        const url = await urlFoto(f, 300);
        const alvo = $(`#lista_fotos_cliente .foto-produto[data-codigo="${f.codigo}"] .foto-miniatura`);
        alvo.replaceWith(url
            ? `<img src="${url}" alt="${escapar(f.descricao || "Foto do cliente")}">`
            : `<div class="text-muted small py-4" style="min-height:120px">Imagem não encontrada${f.arquivo ? ` na pasta de fotos (${escapar(f.arquivo)})` : ""}</div>`);
    });
}

async function carregarFotos() {
    const r = await api_requisicao("GET", `/cliente/${cliente}/fotos`);
    if (!r.ok) {
        $("#lista_fotos_cliente").html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? "Sem permissão para consultar as fotos." : "Não foi possível carregar as fotos.")}</p>`);
        return;
    }
    fotos = r.dados.itens || [];
    const s = r.dados.situacao || {};
    $("#fotos_cliente_situacao").text(s.texto || "").toggleClass("d-none", !s.texto);
    $("#fotos_cliente_aviso").text(s.aviso || "").toggleClass("d-none", !s.aviso);
    desenharFotos();
}

function aplicarFotos(r, titulo) {
    if (!r.ok) return avisarErroApi(r, titulo);
    fotos = (r.dados && r.dados.itens) || fotos;
    toastr["success"](r.dados.message || "Gravado.");
    desenharFotos();
}

async function incluirFoto(arquivo) {
    if (arquivo.size > 5 * 1024 * 1024) return Swal.fire({ icon: "warning", title: "Foto grande demais", text: "A foto deve ter até 5 MB." });
    const { value: descricao, isConfirmed } = await Swal.fire({
        title: "Incluir foto",
        input: "text",
        inputLabel: "Descrição",
        inputValue: arquivo.name.replace(/\.[^.]+$/, "").slice(0, 50),
        inputAttributes: { maxlength: 50 },
        showCancelButton: true, confirmButtonText: "Incluir", cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;
    const form = new FormData();
    form.append("descricao", String(descricao || "").trim());
    form.append("foto", arquivo);
    aplicarFotos(await enviarArquivo(`/cliente/${cliente}/fotos`, form), "Não foi possível incluir a foto");
}

function ligarFotos() {
    $("#btn_incluir_foto_cliente").on("click", () => $("#foto_cliente_arquivo").trigger("click"));
    $("#foto_cliente_arquivo").on("change input", async function (e) {
        // Grava na hora: não conta como alteração pendente do formulário (aviso ao sair)
        e.stopPropagation();
        if (e.type !== "change") return;
        const arquivo = (this.files || [])[0];
        this.value = "";
        if (arquivo) await incluirFoto(arquivo);
    });
    $("#lista_fotos_cliente").on("click", ".foto-ampliar", async function (e) {
        e.preventDefault();
        const f = fotos.find((x) => x.codigo === Number($(this).closest(".foto-produto").data("codigo")));
        if (!f) return;
        const url = await urlFoto(f, 0);
        if (!url) return Swal.fire({ icon: "warning", title: "Foto", text: "Imagem não encontrada." });
        Swal.fire({ title: escapar(f.descricao || `Foto ${f.seq}`), imageUrl: url, imageAlt: f.descricao || "Foto do cliente", width: "min(900px, 96vw)", confirmButtonText: "Fechar", confirmButtonColor: "#758da6" });
    });
    $("#lista_fotos_cliente").on("click", ".foto-editar", async function () {
        const f = fotos.find((x) => x.codigo === Number($(this).closest(".foto-produto").data("codigo")));
        const { value, isConfirmed } = await Swal.fire({ title: "Descrição da foto", input: "text", inputValue: f.descricao, inputAttributes: { maxlength: 50 }, showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar" });
        if (!isConfirmed) return;
        aplicarFotos(await api_requisicao("PUT", `/cliente/${cliente}/fotos/${f.codigo}`, { descricao: String(value || "").trim() }), "Não foi possível alterar a foto");
    });
    $("#lista_fotos_cliente").on("click", ".foto-remover", async function () {
        const f = fotos.find((x) => x.codigo === Number($(this).closest(".foto-produto").data("codigo")));
        if (!(await confirmar("Remover a foto?", f.descricao))) return;
        aplicarFotos(await api_requisicao("DELETE", `/cliente/${cliente}/fotos/${f.codigo}`), "Não foi possível remover a foto");
    });
}

// ===================================================== Anexos ====================================================

function desenharAnexos() {
    contar("#anexos_cliente_qtd", anexos.length);
    if (!anexos.length) {
        $("#lista_anexos_cliente").html('<p class="text-muted mb-0">Nenhum anexo.</p>');
        return;
    }
    $("#lista_anexos_cliente").html(`<div class="lista-editavel">${anexos.map((a) => `
        <div class="item-editavel pb-2" data-id="${a.id}">
            <div class="d-flex flex-wrap align-items-start" style="gap:.5rem">
                <div class="flex-grow-1" style="min-width:0">
                    <div class="grid-titulo text-break">${escapar(a.descricao) || '<span class="text-muted">Sem descrição</span>'}</div>
                    <div class="grid-subtitulo">
                        ${a.tipo ? `<span class="badge badge-light">${escapar(a.tipo)}</span>` : ""}
                        ${a.data_cadastro ? `Incluído em ${dataBr(a.data_cadastro)}` : ""}${a.data_alteracao && a.data_alteracao !== a.data_cadastro ? ` · alterado em ${dataBr(a.data_alteracao)}` : ""}
                        ${a.disponivel ? ` · ${tamanho(a.tamanho)}` : ""}
                    </div>
                    ${a.armazenamento === "CAMINHO" ? `<div class="campo-alerta small mt-1"><i class="fas fa-desktop mr-1"></i> Arquivo guardado no computador onde o SAX desktop o incluiu: <span class="text-break">${escapar(a.caminho)}</span>. Abra-o pelo SAX desktop nesse computador.</div>` : ""}
                </div>
                <div class="text-nowrap">
                    <button type="button" class="btn btn-sm btn-outline-secondary anexo-baixar" title="Baixar"${a.disponivel ? "" : " disabled"}><i class="fas fa-download"></i><span class="d-none d-sm-inline ml-1">Baixar</span></button>
                    <button type="button" class="btn btn-sm btn-outline-secondary anexo-editar" title="Alterar descrição"${semPermissao("anexos")}><i class="fas fa-pen"></i></button>
                    <button type="button" class="btn btn-sm btn-outline-danger anexo-remover" title="Remover anexo"${semPermissao("anexos")}><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        </div>`).join("")}</div>`);
}

async function carregarAnexos() {
    const r = await api_requisicao("GET", `/cliente/${cliente}/anexos`);
    if (!r.ok) {
        $("#lista_anexos_cliente").html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? "Sem permissão para consultar os anexos." : "Não foi possível carregar os anexos.")}</p>`);
        return;
    }
    anexos = r.dados.itens || [];
    if (r.dados.formatos) $("#anexos_cliente_formatos").text(`${r.dados.formatos} até 5 MB. Exige a permissão Alterar/Atualizar Anexos (001.34).`);
    desenharAnexos();
}

function aplicarAnexos(r, titulo) {
    if (!r.ok) return avisarErroApi(r, titulo);
    anexos = (r.dados && r.dados.itens) || anexos;
    toastr["success"](r.dados.message || "Gravado.");
    desenharAnexos();
}

async function incluirAnexo() {
    const { isConfirmed, value } = await Swal.fire({
        title: "Incluir anexo",
        html: `<div class="text-left">
            <div class="form-group"><label class="obrigatorio" for="swal_anexo_descricao">Descrição</label><input type="text" id="swal_anexo_descricao" class="form-control" maxlength="50" autocomplete="off"></div>
            <div class="form-group mb-0"><label class="obrigatorio" for="swal_anexo_arquivo">Arquivo</label><input type="file" id="swal_anexo_arquivo" class="form-control-file" accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx"><div class="ajuda">PDF, imagens, Word ou Excel até 5 MB.</div></div>
        </div>`,
        showCancelButton: true, confirmButtonText: "Incluir", cancelButtonText: "Cancelar", focusConfirm: false,
        didOpen: () => document.getElementById("swal_anexo_descricao").focus(),
        preConfirm: () => {
            const descricao = document.getElementById("swal_anexo_descricao").value.trim();
            const arquivo = (document.getElementById("swal_anexo_arquivo").files || [])[0];
            const pendentes = [];
            if (!descricao) pendentes.push("Descrição");
            if (!arquivo) pendentes.push("Arquivo");
            if (pendentes.length) {
                Swal.showValidationMessage(`Preencha: ${pendentes.join(", ")}.`);
                return false;
            }
            if (arquivo.size > 5 * 1024 * 1024) {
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
    aplicarAnexos(await enviarArquivo(`/cliente/${cliente}/anexos`, form), "Não foi possível incluir o anexo");
}

async function baixarAnexo(a) {
    showSpinner();
    const r = await baixarBlob(`/cliente/${cliente}/anexos/${a.id}?baixar=1`);
    hideSpinner();
    if (!r.ok) return avisarErroApi(r, "Não foi possível baixar o anexo");
    const url = URL.createObjectURL(r.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = a.nome_arquivo || a.descricao || "anexo";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function ligarAnexos() {
    $("#btn_incluir_anexo_cliente").on("click", incluirAnexo);
    const anexoDe = (el) => anexos.find((x) => x.id === Number($(el).closest(".item-editavel").data("id")));
    $("#lista_anexos_cliente").on("click", ".anexo-baixar", function () { baixarAnexo(anexoDe(this)); });
    $("#lista_anexos_cliente").on("click", ".anexo-editar", async function () {
        const a = anexoDe(this);
        const { value, isConfirmed } = await Swal.fire({
            title: "Descrição do anexo", input: "text", inputValue: a.descricao, inputAttributes: { maxlength: 50 },
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar",
            inputValidator: (v) => (String(v || "").trim() ? null : "Preencha a descrição."),
        });
        if (!isConfirmed) return;
        aplicarAnexos(await api_requisicao("PUT", `/cliente/${cliente}/anexos/${a.id}`, { descricao: String(value).trim() }), "Não foi possível alterar o anexo");
    });
    $("#lista_anexos_cliente").on("click", ".anexo-remover", async function () {
        const a = anexoDe(this);
        if (!(await confirmar("Remover o anexo?", a.descricao))) return;
        aplicarAnexos(await api_requisicao("DELETE", `/cliente/${cliente}/anexos/${a.id}`), "Não foi possível remover o anexo");
    });
}

// ======================================== Produtos que o cliente possui ==========================================

const CAMPOS = [
    ["descricao", "Descrição", 100], ["patrimonio", "Patrimônio", 50], ["serie", "Série", 50], ["modelo", "Modelo", 100], ["voltagem", "Voltagem", 20],
    ["cor", "Cor", 50], ["acessorio", "Acessório", 100], ["observacao_cliente", "Observação do cliente", 200], ["observacao_oficina", "Observação da oficina", 200], ["defeito", "Defeito", 500],
];
const rotulo = (campo) => (CAMPOS.find((c) => c[0] === campo) || [campo, campo])[1];

function desenharProdutos() {
    contar("#produtos_possui_qtd", produtos.length);
    if (!produtos.length) {
        $("#lista_produtos_possui").html('<p class="text-muted mb-0">Nenhum produto cadastrado.</p>');
        return;
    }
    $("#lista_produtos_possui").html(`<div class="lista-editavel">${produtos.map((p) => {
        const vinculo = p.produto ? `Produto similar: ${p.produto} - ${p.produto_descricao}` : p.maquina ? `Máquina: ${p.maquina} - ${p.maquina_descricao}${p.marca ? ` · Marca: ${p.marca_descricao}` : ""}` : "";
        const detalhes = [["Patrimônio", p.patrimonio], ["Série", p.serie], ["Modelo", p.modelo], ["Voltagem", p.voltagem], ["Cor", p.cor]].filter(([, v]) => v);
        return `
        <div class="item-editavel pb-2" data-codigo="${p.codigo}">
            <div class="d-flex flex-wrap align-items-start" style="gap:.5rem">
                <div class="flex-grow-1" style="min-width:0">
                    <div class="grid-titulo text-break"><span class="grid-numero text-muted mr-1">${p.codigo}</span>${escapar(p.descricao)}</div>
                    ${vinculo ? `<div class="grid-subtitulo text-break">${escapar(vinculo)}</div>` : ""}
                    ${detalhes.length ? `<div class="small text-muted text-break">${detalhes.map(([r, v]) => `${r}: <b>${escapar(v)}</b>`).join(" · ")}</div>` : ""}
                    ${p.defeito ? `<div class="small text-break"><span class="text-muted">Defeito:</span> ${escapar(p.defeito)}</div>` : ""}
                </div>
                <div class="text-nowrap">
                    <button type="button" class="btn btn-sm btn-outline-secondary produto-editar" title="Alterar"${semPermissao("produtos")}><i class="fas fa-pen"></i><span class="d-none d-sm-inline ml-1">Alterar</span></button>
                    <button type="button" class="btn btn-sm btn-outline-danger produto-remover" title="Excluir"${semPermissao("produtos")}><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        </div>`;
    }).join("")}</div>`);
}

async function carregarProdutos() {
    if (aviso("produtos")) {
        $("#lista_produtos_possui").html(`<p class="text-muted mb-0"><i class="fas fa-lock mr-1"></i> Você não tem permissão para ver os produtos que o cliente possui. <a href="#"${semPermissao("produtos")}>Ver como liberar</a></p>`);
        return;
    }
    const r = await api_requisicao("GET", `/cliente/${cliente}/produtos_possui`);
    if (!r.ok) {
        $("#lista_produtos_possui").html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? "Sem permissão para ver os produtos que o cliente possui." : "Não foi possível carregar os produtos.")}</p>`);
        return;
    }
    produtos = r.dados.itens || [];
    regrasProduto = r.dados.regras || { modo: "PRODUTO", obrigatorios: ["descricao"] };
    opcoesMaquina = { maquinas: r.dados.maquinas || [], marcas: r.dados.marcas || [] };
    desenharProdutos();
}

function modalProduto(item) {
    const obrigatorio = (c) => (regrasProduto.obrigatorios || []).includes(c);
    const campoTexto = ([c, r, max], classe) => `<div class="${classe}"><div class="form-group">
        <label for="pp_${c}"${obrigatorio(c) ? ' class="obrigatorio"' : ""}>${r}</label>
        ${max > 100 ? `<textarea class="form-control" id="pp_${c}" maxlength="${max}" rows="2"></textarea>` : `<input type="text" class="form-control" id="pp_${c}" maxlength="${max}" autocomplete="off">`}
        </div></div>`;
    const opcoes = (lista) => `<option value="0"></option>${lista.map((o) => `<option value="${o.codigo}">${escapar(o.descricao)}</option>`).join("")}`;
    const vinculo = regrasProduto.modo === "MAQUINA"
        ? `<div class="col-12 col-md-6"><div class="form-group"><label for="pp_maquina">Máquina/produto similar</label><select class="form-control" id="pp_maquina">${opcoes(opcoesMaquina.maquinas)}</select></div></div>
           <div class="col-12 col-md-6"><div class="form-group"><label for="pp_marca">Marca</label><select class="form-control" id="pp_marca">${opcoes(opcoesMaquina.marcas)}</select></div></div>`
        : `<div class="col-12"><div class="form-group"><label for="pp_produto_texto">Produto similar</label>
            <input type="hidden" id="pp_produto" value="0">
            <div class="input-group"><input type="text" class="form-control" id="pp_produto_texto" readonly placeholder="Opcional: produto do cadastro equivalente">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="pp_buscar_produto" title="Buscar"><i class="fas fa-search"></i></button>
            <button type="button" class="btn btn-outline-secondary" id="pp_limpar_produto" title="Remover seleção"><i class="fas fa-times"></i></button></div></div>
            <div class="ajuda">Com a descrição vazia, ela vem do produto escolhido.</div></div></div>`;
    const html = `<div class="modal fade" id="modal_produto_possui" tabindex="-1" role="dialog" aria-labelledby="titulo_produto_possui">
        <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document"><div class="modal-content">
            <div class="modal-header"><h5 class="modal-title" id="titulo_produto_possui">${item ? `Produto do cliente cód. ${item.codigo}` : "Incluir produto que o cliente possui"}</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button></div>
            <div class="modal-body"><div class="row">
                ${vinculo}
                ${campoTexto(CAMPOS[0], "col-12")}
                ${campoTexto(CAMPOS[1], "col-12 col-md-6")}${campoTexto(CAMPOS[2], "col-12 col-md-6")}
                ${campoTexto(CAMPOS[3], "col-12 col-md-6")}${campoTexto(CAMPOS[4], "col-6 col-md-3")}${campoTexto(CAMPOS[5], "col-6 col-md-3")}
                ${campoTexto(CAMPOS[6], "col-12")}
                ${campoTexto(CAMPOS[7], "col-12 col-md-6")}${campoTexto(CAMPOS[8], "col-12 col-md-6")}
                ${campoTexto(CAMPOS[9], "col-12")}
            </div></div>
            <div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="pp_gravar"><i class="fas fa-save mr-1"></i> Gravar</button></div>
        </div></div></div>`;
    $("#modal_produto_possui").remove();
    $("body").append(html);
    const $m = $("#modal_produto_possui");
    if (item) {
        CAMPOS.forEach(([c]) => $(`#pp_${c}`).val(item[c] || ""));
        $("#pp_produto").val(item.produto || 0);
        if (item.produto) $("#pp_produto_texto").val(textoProduto({ codigo: item.produto, descricao: item.produto_descricao }));
        $("#pp_maquina").val(item.maquina || 0);
        $("#pp_marca").val(item.marca || 0);
    }
    $m.on("click", "#pp_buscar_produto", () => buscarProduto({
        titulo: "Produto similar",
        params: {},
        aoSelecionar: (p) => {
            $("#pp_produto").val(p.codigo);
            $("#pp_produto_texto").val(textoProduto(p));
            if (!$("#pp_descricao").val().trim()) $("#pp_descricao").val(String(p.descricao || "").trim().slice(0, 100));
        },
        aoLimpar: () => { $("#pp_produto").val(0); $("#pp_produto_texto").val(""); },
        temValor: () => Number($("#pp_produto").val()) > 0,
    }));
    $m.on("click", "#pp_limpar_produto", () => { $("#pp_produto").val(0); $("#pp_produto_texto").val(""); });
    $m.on("change", "#pp_maquina", function () {
        if (!$("#pp_descricao").val().trim() && Number(this.value)) $("#pp_descricao").val($(this).find("option:selected").text().slice(0, 100));
    });
    $m.on("click", "#pp_gravar", async () => {
        const corpo = Object.fromEntries(CAMPOS.map(([c]) => [c, String($(`#pp_${c}`).val() || "").trim()]));
        corpo.produto = Number($("#pp_produto").val()) || 0;
        corpo.maquina = Number($("#pp_maquina").val()) || 0;
        corpo.marca = Number($("#pp_marca").val()) || 0;
        // A descrição pode vir do vínculo (como no desktop); o restante dos obrigatórios é conferido aqui
        const pendentes = (regrasProduto.obrigatorios || []).filter((c) => !corpo[c] && !(c === "descricao" && (corpo.produto || corpo.maquina)));
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Campos obrigatórios", text: `Preencha: ${pendentes.map(rotulo).join(", ")}.` });
            $(`#pp_${pendentes[0]}`).trigger("focus");
            return;
        }
        const r = item
            ? await api_requisicao("PUT", `/cliente/${cliente}/produtos_possui/${item.codigo}`, corpo)
            : await api_requisicao("POST", `/cliente/${cliente}/produtos_possui`, corpo);
        if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o produto do cliente");
        produtos = r.dados.itens || produtos;
        toastr["success"](r.dados.message || "Gravado.");
        desenharProdutos();
        $m.modal("hide");
    });
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.on("shown.bs.modal", () => $("#pp_descricao").trigger("focus"));
    $m.modal("show");
}

function ligarProdutos() {
    $("#btn_incluir_produto_possui").on("click", () => {
        if (!regrasProduto) return Swal.fire({ icon: "warning", title: "Produtos do cliente", text: "Aguarde a lista carregar." });
        modalProduto(null);
    });
    const itemDe = (el) => produtos.find((x) => Number(x.codigo) === Number($(el).closest(".item-editavel").data("codigo")));
    $("#lista_produtos_possui").on("click", ".produto-editar", function () { modalProduto(itemDe(this)); });
    $("#lista_produtos_possui").on("click", ".produto-remover", async function () {
        const p = itemDe(this);
        if (!(await confirmar("Excluir o produto do cliente?", `${p.codigo} - ${p.descricao}`))) return;
        const r = await api_requisicao("DELETE", `/cliente/${cliente}/produtos_possui/${p.codigo}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o produto do cliente");
        produtos = r.dados.itens || [];
        toastr["success"](r.dados.message || "Excluído.");
        desenharProdutos();
    });
}

/**
 * modo: create | edit | view. leitura: tela de visualização (como no desktop, incluir e remover continuam valendo,
 * conforme as permissões). idCliente: o código do cliente na rota da API.
 */
export function iniciarArquivos(modo, leitura, idCliente) {
    if (modo === "create" || !idCliente || !container()) return;
    cliente = idCliente;
    ligarFotos();
    ligarAnexos();
    ligarProdutos();
    carregarFotos();
    carregarAnexos();
    carregarProdutos();
}
