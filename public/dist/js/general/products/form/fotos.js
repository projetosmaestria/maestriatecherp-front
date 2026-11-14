import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../utils/listagem.js";

/*
 * Fotos do produto, gravadas como o SAX desktop grava (parâmetro "Como gravar as fotos dos produtos": imagem no banco
 * ou arquivo na pasta de fotos; a API decide e informa em `situacao`). A primeira é a principal (vendas e integrações).
 * Incluir, remover e mudar a principal grava na hora, sem depender do botão Salvar.
 */

let codigo = 0;
let fotos = [];
let leitura = false;
// Cadastro dono das fotos na API: "produto" (padrão) ou "grade" (cadastro de grades, mesmas rotas)
let recurso = "produto";

const urlFoto = (f) => `${window.api_url}/${recurso}/foto/arquivo/${f.codigo}?v=${f.seq}`;

// Envio de arquivo: os headers da API sem o Content-Type JSON
function headersArquivo() {
    return { "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"] };
}

async function requisitar(metodo, caminho, corpo) {
    const json = corpo !== undefined && !(corpo instanceof FormData);
    try {
        const resposta = await fetch(window.api_url + caminho, {
            method: metodo,
            headers: json ? { ...headersArquivo(), "Content-Type": "application/json" } : headersArquivo(),
            body: corpo === undefined ? undefined : json ? JSON.stringify(corpo) : corpo,
        });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

function desenhar() {
    $("#lista_fotos").html(fotos.length
        ? fotos.map((f, i) => `
            <figure class="foto-produto" data-codigo="${f.codigo}">
                <a href="${urlFoto(f)}" target="_blank" rel="noopener"${f.arquivo ? ` title="Arquivo na pasta de fotos: ${escapar(f.arquivo)}"` : ""}><img src="${urlFoto(f)}" alt="${escapar(f.descricao || "Foto do produto")}" onerror="this.outerHTML='<div class=&quot;text-muted small py-4&quot;>Imagem não encontrada${f.arquivo ? " na pasta de fotos" : ""}</div>'"></a>
                <figcaption>
                    ${i === 0 ? '<span class="badge badge-primary">Principal</span>' : ""}
                    ${leitura ? "" : `
                        ${i === 0 ? "" : '<button type="button" class="btn btn-link btn-sm p-0 foto-principal">Tornar principal</button>'}
                        <button type="button" class="btn btn-link btn-sm text-danger p-0 ml-2 foto-remover" title="Remover foto"><i class="fas fa-trash-alt"></i></button>`}
                </figcaption>
            </figure>`).join("")
        : '<p class="text-muted mb-0">Nenhuma foto.</p>');
}

async function aplicar(resultado, titulo) {
    if (!resultado.ok) {
        await avisarErroApi(resultado, titulo);
        return;
    }
    fotos = Array.isArray(resultado.dados) ? resultado.dados : fotos;
    desenhar();
}

async function enviar(arquivos) {
    for (const arquivo of arquivos) {
        if (arquivo.size > 5 * 1024 * 1024) {
            toastr["warning"](`${arquivo.name}: a foto deve ter até 5 MB.`);
            continue;
        }
        const form = new FormData();
        form.append("foto", arquivo);
        $("#btn_adicionar_foto").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando...');
        await aplicar(await requisitar("POST", `/${recurso}/${codigo}/fotos`, form), "Não foi possível incluir a foto");
    }
    $("#btn_adicionar_foto").prop("disabled", false).html('<i class="fas fa-camera mr-1"></i> Adicionar fotos');
}

export function iniciarFotos({ produto, lista = [], modo, situacao = null, base = "produto" }) {
    codigo = produto;
    recurso = base;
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

    $("#btn_adicionar_foto").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        $("#foto_arquivo").trigger("click");
    });
    $("#foto_arquivo").on("change", async function () {
        await enviar(Array.from(this.files || []));
        this.value = "";
    });
    $("#lista_fotos").on("click", ".foto-principal", async function () {
        const escolhida = Number($(this).closest(".foto-produto").data("codigo"));
        const ordem = [escolhida, ...fotos.map((f) => f.codigo).filter((c) => c !== escolhida)];
        await aplicar(await requisitar("PUT", `/${recurso}/${codigo}/fotos/ordem`, { ordem }), "Não foi possível mudar a foto principal");
    });
    $("#lista_fotos").on("click", ".foto-remover", async function () {
        const foto = Number($(this).closest(".foto-produto").data("codigo"));
        const confirmacao = await Swal.fire({ icon: "question", title: "Remover a foto?", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
        if (!(confirmacao.isConfirmed || confirmacao.value)) return;
        await aplicar(await requisitar("DELETE", `/${recurso}/${codigo}/fotos/${foto}`), "Não foi possível remover a foto");
    });
}
