import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { urlFoto } from "../utils/detalhe.js";

/*
 * Fotos do padronizado (aba Fotos do desktop): incluir, remover, tornar principal (a primeira), descrição e as marcas
 * "enviar para" MaestriaTech Marketplace, API Maestria ERP e Wapstore. Grava na hora, como as fotos do produto no Maestria ERP; a API decide
 * onde a foto fica (banco ou pasta de fotos, pelo parâmetro do sistema) e informa em `situacao`.
 */

let codigo = 0;
let fotos = [];
let leitura = false;

const headersArquivo = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"] });
async function requisitar(metodo, caminho, corpo) {
    const json = corpo !== undefined && !(corpo instanceof FormData);
    try {
        const resposta = await fetch(window.api_url + caminho, {
            method: metodo, headers: json ? { ...headersArquivo(), "Content-Type": "application/json" } : headersArquivo(),
            body: corpo === undefined ? undefined : json ? JSON.stringify(corpo) : corpo,
        });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

const MARCAS = [["plug4market", "MaestriaTech Marketplace"], ["api_sax", "API Maestria ERP"], ["wapstore", "Wapstore"]];

function desenhar() {
    $("#lista_fotos").html(fotos.length ? fotos.map((f, i) => `
        <figure class="foto-padronizado" data-codigo="${f.codigo}">
            <a href="${urlFoto(f)}" target="_blank" rel="noopener"${f.arquivo ? ` title="Arquivo na pasta de fotos: ${escapar(f.arquivo)}"` : ""}><img src="${urlFoto(f, 300)}" alt="${escapar(f.descricao || "Foto")}" onerror="this.outerHTML='<div class=&quot;text-muted small py-4 text-center&quot;>Imagem não encontrada${f.arquivo ? " na pasta de fotos" : ""}</div>'"></a>
            <figcaption class="mt-1">
                ${i === 0 ? '<span class="badge badge-primary mb-1">Principal</span>' : ""}
                <input type="text" class="form-control form-control-sm foto-descricao mb-1" maxlength="100" value="${escapar(f.descricao)}" ${leitura ? "disabled" : ""} aria-label="Descrição da foto">
                <div class="small">${MARCAS.map(([c, r]) => `<label class="mb-0 mr-2"><input type="checkbox" class="foto-marca" data-campo="${c}" ${f[c] === "S" ? "checked" : ""} ${leitura ? "disabled" : ""}> ${r}</label>`).join("")}</div>
                ${leitura ? "" : `<div class="mt-1">
                    ${i === 0 ? "" : '<button type="button" class="btn btn-link btn-sm p-0 foto-principal">Tornar principal</button>'}
                    <button type="button" class="btn btn-link btn-sm text-danger p-0 ml-2 foto-remover" title="Remover foto"><i class="fas fa-trash-alt"></i></button>
                </div>`}
            </figcaption>
        </figure>`).join("") : '<p class="text-muted mb-0">Nenhuma foto.</p>');
}

async function aplicar(r, titulo) {
    if (!r.ok) { await avisarErroApi(r, titulo); return; }
    fotos = r.dados && Array.isArray(r.dados.data) ? r.dados.data : fotos;
    desenhar();
}

export function iniciarFotos({ padronizado, lista = [], situacao = null, modo }) {
    codigo = padronizado;
    fotos = lista;
    leitura = modo === "view";
    if (situacao) {
        $("#fotos_situacao").text(situacao.texto || "").toggleClass("d-none", !situacao.texto);
        if (situacao.aviso) $("#fotos_aviso").removeClass("d-none").text(situacao.aviso);
        if (situacao.formatos) $("#fotos_formatos").text(situacao.formatos);
        if (situacao.accept) $("#foto_arquivo").attr("accept", situacao.accept);
    }
    desenhar();
    if (leitura) return;
    $("#btn_adicionar_foto").on("click", function () { if (!$(this).is("[data-sem-permissao]")) $("#foto_arquivo").trigger("click"); });
    $("#foto_arquivo").on("change", async function () {
        for (const arquivo of Array.from(this.files || [])) {
            if (arquivo.size > 5 * 1024 * 1024) { toastr["warning"](`${arquivo.name}: a foto deve ter até 5 MB.`); continue; }
            const form = new FormData();
            form.append("foto", arquivo);
            $("#btn_adicionar_foto").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando...');
            await aplicar(await requisitar("POST", `/padronizado_cadastro/${codigo}/fotos`, form), "Não foi possível incluir a foto");
        }
        $("#btn_adicionar_foto").prop("disabled", false).html('<i class="fas fa-camera mr-1"></i> Adicionar fotos');
        this.value = "";
    });
    const fotoDe = (el) => Number($(el).closest(".foto-padronizado").data("codigo"));
    $("#lista_fotos").on("click", ".foto-principal", async function () {
        const escolhida = fotoDe(this);
        await aplicar(await requisitar("PUT", `/padronizado_cadastro/${codigo}/fotos/ordem`, { ordem: [escolhida, ...fotos.map((f) => f.codigo).filter((c) => c !== escolhida)] }), "Não foi possível mudar a foto principal");
    });
    $("#lista_fotos").on("change", ".foto-descricao, .foto-marca", async function () {
        const $f = $(this).closest(".foto-padronizado");
        const corpo = { descricao: $f.find(".foto-descricao").val() };
        $f.find(".foto-marca").each(function () { corpo[$(this).data("campo")] = $(this).is(":checked") ? "S" : "N"; });
        await aplicar(await requisitar("PUT", `/padronizado_cadastro/${codigo}/fotos/${fotoDe(this)}`, corpo), "Não foi possível alterar a foto");
        toastr["success"]("Foto atualizada.");
    });
    $("#lista_fotos").on("click", ".foto-remover", async function () {
        const id = fotoDe(this);
        const ok = await Swal.fire({ icon: "question", title: "Remover a foto?", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (ok.isConfirmed) await aplicar(await requisitar("DELETE", `/padronizado_cadastro/${codigo}/fotos/${id}`), "Não foi possível remover a foto");
    });
}
