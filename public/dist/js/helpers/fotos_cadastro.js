import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { showSpinner, hideSpinner } from "./form.js";
import { escapar } from "./acoes_registro.js";

/*
 * Seção "Fotos" de um cadastro (galeria, ampliar, incluir com descrição, alterar a descrição e remover), igual em
 * todas as telas que têm fotos gravadas como no SAX desktop: Clientes (/cliente/:id/fotos) e Marcas de produto
 * (/marca/:id/fotos). A API é services/geral/fotos_cadastro.js; cada ação grava na hora, sem depender do Salvar.
 * Sem permissão os botões continuam visíveis e o clique mostra "Acesso Negado" (data-sem-permissao, com o texto
 * devolvido por avisoPermissao()).
 *
 * iniciarFotosCadastro({
 *   caminho: "/marca/12/fotos",                 // rota da API
 *   ids: { lista, qtd, situacao, aviso, botao, arquivo },   // seletores dos elementos da seção
 *   avisoPermissao: () => "",                   // aviso de "Acesso Negado" para gravar ("" quando pode)
 *   texto: "Foto da marca",                     // texto alternativo padrão
 * })
 */

const headersArquivo = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });

/** Envio multipart direto para a API (os helpers JSON não servem para arquivo); erro no formato de api_requisicao. */
export async function enviarArquivo(caminho, form) {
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
export async function baixarBlob(caminho) {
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

export function iniciarFotosCadastro({ caminho, ids, avisoPermissao = () => "", texto = "Foto" }) {
    let fotos = [];
    const urls = new Map();
    const semPermissao = () => {
        const a = avisoPermissao();
        return a ? ` data-sem-permissao="${escapar(a)}"` : "";
    };

    async function urlFoto(f, largura) {
        const chave = `${f.codigo}-${f.seq}-${largura || 0}`;
        if (!urls.has(chave)) {
            const r = await baixarBlob(`${caminho}/${f.codigo}${largura ? `?largura=${largura}` : ""}`);
            urls.set(chave, r.ok ? URL.createObjectURL(r.blob) : "");
        }
        return urls.get(chave);
    }

    function desenhar() {
        $(ids.qtd).text(fotos.length).toggleClass("d-none", !fotos.length);
        if (!fotos.length) {
            $(ids.lista).html('<p class="text-muted mb-0">Nenhuma foto.</p>');
            return;
        }
        $(ids.lista).html(fotos.map((f) => `
            <figure class="foto-produto" data-codigo="${f.codigo}">
                <a href="#" class="foto-ampliar" title="Ampliar"><div class="foto-miniatura text-muted small py-4" style="min-height:120px">Carregando...</div></a>
                <figcaption>
                    <div class="text-truncate" title="${escapar(f.descricao)}">${escapar(f.descricao) || '<span class="text-muted">Sem descrição</span>'}</div>
                    <button type="button" class="btn btn-link btn-sm p-0 foto-editar" title="Alterar descrição"${semPermissao()}><i class="fas fa-pen"></i></button>
                    <button type="button" class="btn btn-link btn-sm text-danger p-0 ml-2 foto-remover" title="Remover foto"${semPermissao()}><i class="fas fa-trash-alt"></i></button>
                </figcaption>
            </figure>`).join(""));
        fotos.forEach(async (f) => {
            const url = await urlFoto(f, 300);
            const alvo = $(`${ids.lista} .foto-produto[data-codigo="${f.codigo}"] .foto-miniatura`);
            alvo.replaceWith(url
                ? `<img src="${url}" alt="${escapar(f.descricao || texto)}">`
                : `<div class="text-muted small py-4" style="min-height:120px">Imagem não encontrada${f.arquivo ? ` na pasta de fotos (${escapar(f.arquivo)})` : ""}</div>`);
        });
    }

    async function carregar() {
        const r = await api_requisicao("GET", caminho);
        if (!r.ok) {
            $(ids.lista).html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? "Sem permissão para consultar as fotos." : "Não foi possível carregar as fotos.")}</p>`);
            return;
        }
        fotos = r.dados.itens || [];
        const s = r.dados.situacao || {};
        $(ids.situacao).text(s.texto || "").toggleClass("d-none", !s.texto);
        $(ids.aviso).text(s.aviso || "").toggleClass("d-none", !s.aviso);
        desenhar();
    }

    function aplicar(r, titulo) {
        if (!r.ok) return avisarErroApi(r, titulo);
        fotos = (r.dados && r.dados.itens) || fotos;
        toastr["success"](r.dados.message || "Gravado.");
        desenhar();
    }

    async function incluir(arquivo) {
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
        aplicar(await enviarArquivo(caminho, form), "Não foi possível incluir a foto");
    }

    const daLinha = (el) => fotos.find((x) => x.codigo === Number($(el).closest(".foto-produto").data("codigo")));

    $(ids.botao).on("click", () => $(ids.arquivo).trigger("click"));
    $(ids.arquivo).on("change input", async function (e) {
        // Grava na hora: não conta como alteração pendente do formulário (aviso ao sair)
        e.stopPropagation();
        if (e.type !== "change") return;
        const arquivo = (this.files || [])[0];
        this.value = "";
        if (arquivo) await incluir(arquivo);
    });
    $(ids.lista).on("click", ".foto-ampliar", async function (e) {
        e.preventDefault();
        const f = daLinha(this);
        if (!f) return;
        const url = await urlFoto(f, 0);
        if (!url) return Swal.fire({ icon: "warning", title: "Foto", text: "Imagem não encontrada." });
        Swal.fire({ title: escapar(f.descricao || `Foto ${f.seq}`), imageUrl: url, imageAlt: f.descricao || texto, width: "min(900px, 96vw)", confirmButtonText: "Fechar", confirmButtonColor: "#06afa8" });
    });
    $(ids.lista).on("click", ".foto-editar", async function () {
        const f = daLinha(this);
        const { value, isConfirmed } = await Swal.fire({ title: "Descrição da foto", input: "text", inputValue: f.descricao, inputAttributes: { maxlength: 50 }, showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar" });
        if (!isConfirmed) return;
        aplicar(await api_requisicao("PUT", `${caminho}/${f.codigo}`, { descricao: String(value || "").trim() }), "Não foi possível alterar a foto");
    });
    $(ids.lista).on("click", ".foto-remover", async function () {
        const f = daLinha(this);
        const r = await Swal.fire({ icon: "question", title: "Remover a foto?", text: f.descricao || "", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!(r.isConfirmed || r.value)) return;
        aplicar(await api_requisicao("DELETE", `${caminho}/${f.codigo}`), "Não foi possível remover a foto");
    });

    carregar();
    return { recarregar: carregar };
}
