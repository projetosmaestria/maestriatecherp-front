import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { mesBr } from "../../utils/mes.js";
import { prepararCampo, conferir, ler } from "../../utils/anexos.js";
import { API, ROTA, COR, itensMenu, ligarAcoes, ligarCategoria, selo, vencimento, corValidade, avisarSemDestinatario } from "../utils/acoes.js";
import { listaArquivos, ligarArquivos } from "../utils/arquivos.js";

/*
 * Documento com o contador: envio, alteração e página. Na alteração, os arquivos escolhidos substituem os atuais. A API confere
 * tudo de novo, inclusive o tipo dos arquivos pelo conteúdo.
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

async function salvar(id) {
    $(".is-invalid").removeClass("is-invalid");
    const falta = [["filial", "Empresa: escolha"], ["categoria", "Categoria: escolha"], ["titulo", "Título: informe"]].filter(([c]) => !val(c));
    if ($("#mes")[0].validity.badInput) falta.push(["mes", "Mês: não é válido"]);
    else if (val("categoria") === opcoes.restrita && !val("mes")) falta.push(["mes", "Mês: informe o mês da folha"]);
    if ($("#validade")[0].validity.badInput) falta.push(["validade", "Validade: a data não é válida"]);
    if (!id && !escolhidos().length) falta.push(["arquivos", "Arquivos: escolha pelo menos um"]);
    conferir(escolhidos(), opcoes).forEach((t) => falta.push(["arquivos", t]));
    if (falta.length) { revisar(falta); return; }
    const $b = $("#btn_salvar");
    const rotulo = $b.html();
    $b.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando…');
    try {
        const corpo = { categoria: val("categoria"), titulo: val("titulo"), mes: val("mes"), validade: val("validade"), observacao: val("observacao"), arquivos: await ler(escolhidos()) };
        const r = id ? await api_requisicao("PUT", `${API}/${encodeURIComponent(id)}`, corpo) : await api_requisicao("POST", API, { ...corpo, filial: Number(val("filial")) });
        if (r.ok) {
            alterado = false;
            toastr["success"](escapar(r.dados.message));
            await avisarSemDestinatario(r.dados, opcoes.lado);
            setTimeout(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent(r.dados.codigo)}`), 500);
            return;
        }
        await avisarErroApi(r, id ? "Não foi possível alterar o documento" : "Não foi possível enviar o documento");
    } catch (e) { toastr["error"](escapar(e.message)); }
    $b.prop("disabled", false).html(rotulo);
}

const ajustarCategoria = () => {
    const folha = val("categoria") === opcoes.restrita;
    $("#rotulo_mes").toggleClass("obrigatorio", folha);
    $("#ajuda_folha").toggleClass("d-none", !folha);
};

/** Documento pelo código; sem ele (404, 403), avisa e volta à listagem. */
async function carregar(id) {
    const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
    if (r.ok) return r.dados;
    await avisarErroApi(r, "Não foi possível abrir o documento");
    location.href = LISTAGEM();
    return null;
}

async function iniciarCampos(id) {
    const empresas = opcoes.empresas || [];
    if (empresas.length > 1) $("#filial").append('<option value="">Escolha</option>');
    empresas.forEach((o) => $("#filial").append($("<option>").val(o.valor).text(o.texto)));
    opcoes.categorias.forEach((o) => $("#categoria").append($("<option>").val(o.valor).text(o.texto)));
    if (id) {
        const d = await carregar(id);
        if (!d) return;
        if (!d.pode.alterar) {
            await Swal.fire({ icon: "info", title: "Só quem enviou pode alterar", text: `O documento foi enviado ${d.lado === "CONTADOR" ? "pelo contador" : "pela empresa"}.`, confirmButtonColor: COR });
            location.href = `${LISTAGEM()}/view/${encodeURIComponent(id)}`;
            return;
        }
        if (!$(`#filial option[value="${d.filial}"]`).length) $("#filial").append($("<option>").val(d.filial).text(d.empresa));
        ["filial", "categoria", "titulo", "mes", "validade", "observacao"].forEach((c) => $(`#${c}`).val(d[c] || ""));
        $("#lista_arquivos").html(`<div class="text-muted small">Arquivos atuais</div>${listaArquivos(d)}`);
        ligarArquivos("#form-documento", () => id);
        iniciarHistorico({ tabela: "contador_documento", registroId: id });
    } else $("#ajuda_envio").text(opcoes.lado === "CONTADOR" ? "A empresa é avisada no sino do Maestria ERP." : "O contador é avisado no sino do Maestria ERP.");
    ligarCategoria($("#categoria"), opcoes);
    $("#categoria").on("change", ajustarCategoria);
    ajustarCategoria();
    prepararCampo($("#arquivos"), $("#ajuda_arquivos"), opcoes, id ? "Opcional. Os novos substituem todos os atuais. " : "");
    $("#form-documento").on("input change", "input:not([type=hidden]), select, textarea", function () { alterado = true; $(this).removeClass("is-invalid"); });
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
    $("#btn_salvar").prop("disabled", false).on("click", () => salvar(id));
    $(id ? "#titulo" : empresas.length > 1 ? "#filial" : "#categoria").trigger("focus");
}

const item = (rotulo, valor, largura = "col-6 col-md-3") => (valor ? `<div class="${largura} mb-3"><div class="text-muted small">${rotulo}</div><div style="word-break:break-word">${valor}</div></div>` : "");

async function iniciarPagina(id) {
    const d = await carregar(id);
    if (!d) return;
    $("#titulo_documento").text(d.titulo);
    $("#dados_documento").html(`<div class="row">${item("Empresa", escapar(d.empresa))}${item("Categoria", escapar(d.categoria_nome))}${item("Mês", d.mes ? mesBr(d.mes) : "")}
        ${item("Validade", d.validade ? `${dataBr(d.validade)} ${selo(d)}${vencimento(d) ? ` <span class="small ${corValidade(d)}">${vencimento(d)}</span>` : ""}` : "Sem validade")}
        ${item("Enviado por", `${escapar(d.enviado_por)} (${d.lado_nome.toLowerCase()})`)}${item("Em", dataBr(d.enviado_em))}${item("Observação", escapar(d.observacao), "col-12")}</div>`);
    $("#lista_arquivos").html(listaArquivos(d));
    ligarArquivos("#form-documento", () => id);
    const aviso = avisoPermissao("alterar");
    $("#acoes_documento").html(`<button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">Mais ações</button>
        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(d)}</div>`);
    if (d.pode.alterar) $("#acoes_documento").after(`<a class="btn btn-primary" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${LISTAGEM()}/edit/${encodeURIComponent(id)}"`}><i class="fas fa-pen mr-1"></i> Editar</a>`);
    ligarAcoes("#form-documento", { registro: () => d, aoConcluir: () => { location.href = LISTAGEM(); } });
    iniciarHistorico({ tabela: "contador_documento", registroId: id });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const r = await api_requisicao("GET", `${API}/opcoes`);
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível abrir o documento");
            location.href = LISTAGEM();
            return;
        }
        opcoes = r.dados;
        if (modo === "view") await iniciarPagina($("#id").val());
        else await iniciarCampos(modo === "edit" ? $("#id").val() : "");
    });
}
