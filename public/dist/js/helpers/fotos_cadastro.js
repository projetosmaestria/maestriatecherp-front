import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { showSpinner, hideSpinner } from "./form.js";
import { escapar } from "./acoes_registro.js";

/*
 * Seção "Fotos" de um cadastro (galeria, ampliar, incluir com descrição, alterar a descrição e remover), igual em
 * todas as telas que têm fotos gravadas como no SAX desktop: Clientes (/cliente/:id/fotos), Marcas
 * (/marca/:id/fotos) e Grupos de produtos (/grupo/:id/fotos). A API é services/geral/fotos_cadastro.js; cada ação grava na hora, sem depender do Salvar.
 * Sem permissão os botões continuam visíveis e o clique mostra "Acesso Negado" (data-sem-permissao, com o texto
 * devolvido por avisoPermissao()).
 *
 * iniciarFotosCadastro({
 *   caminho: "/marca/12/fotos",                 // rota da API
 *   ids: { lista, qtd, situacao, aviso, botao, arquivo },   // seletores dos elementos da seção
 *   avisoPermissao: () => "",                   // aviso de "Acesso Negado" para gravar ("" quando pode)
 *   texto: "Foto da marca",                     // texto alternativo padrão
 *   nome: "imagem",                             // como a tela chama cada item (padrão "foto")
 *   leitura: false,                             // true: só a galeria, sem alterar a descrição nem remover
 *   aceitaPdf: false,                           // true: também PDF (item com tipo "PDF" abre em outra aba)
 *   aoMudar: (itens) => {},                     // depois de carregar e de cada gravação
 * })
 * Usada também nas imagens da ordem de produção (/ordens_producao/:id/imagens, services/ppcp/imagens_producao.js).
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

export function iniciarFotosCadastro({ caminho, ids, avisoPermissao = () => "", texto = "Foto", nome = "foto", leitura = false, aceitaPdf = false, aoMudar = () => {} }) {
    const Nome = nome.charAt(0).toUpperCase() + nome.slice(1);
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
            $(ids.lista).html(`<p class="text-muted mb-0">Nenhuma ${nome}.</p>`);
            return;
        }
        $(ids.lista).html(fotos.map((f) => `
            <figure class="foto-produto" data-codigo="${f.codigo}">
                <a href="#" class="foto-ampliar" title="${f.tipo === "PDF" ? "Abrir o PDF" : "Ampliar"}">${f.tipo === "PDF"
                    ? '<div class="d-flex flex-column align-items-center justify-content-center" style="height:120px"><i class="fas fa-file-pdf fa-3x text-danger"></i><span class="small mt-2">PDF</span></div>'
                    : '<div class="foto-miniatura text-muted small py-4" style="min-height:120px">Carregando...</div>'}</a>
                <figcaption>
                    <div class="text-truncate" title="${escapar(f.descricao)}">${escapar(f.descricao) || '<span class="text-muted">Sem descrição</span>'}</div>
                    ${leitura ? "" : `<button type="button" class="btn btn-link btn-sm p-0 foto-editar" title="Alterar descrição"${semPermissao()}><i class="fas fa-pen"></i></button>
                    <button type="button" class="btn btn-link btn-sm text-danger p-0 ml-2 foto-remover" title="Remover ${nome}"${semPermissao()}><i class="fas fa-trash-alt"></i></button>`}
                </figcaption>
            </figure>`).join(""));
        fotos.filter((f) => f.tipo !== "PDF").forEach(async (f) => {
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
            $(ids.lista).html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? `Sem permissão para consultar as ${nome === "foto" ? "fotos" : "imagens"}.` : `Não foi possível carregar as ${nome === "foto" ? "fotos" : "imagens"}.`)}</p>`);
            return;
        }
        fotos = r.dados.itens || [];
        const s = r.dados.situacao || {};
        $(ids.situacao).text(s.texto || "").toggleClass("d-none", !s.texto);
        $(ids.aviso).text(s.aviso || "").toggleClass("d-none", !s.aviso);
        desenhar();
        aoMudar(fotos);
    }

    function aplicar(r, titulo) {
        if (!r.ok) return avisarErroApi(r, titulo);
        fotos = (r.dados && r.dados.itens) || fotos;
        toastr["success"](r.dados.message || "Gravado.");
        desenhar();
        aoMudar(fotos);
    }

    async function incluir(arquivo) {
        if (arquivo.size > 5 * 1024 * 1024) return Swal.fire({ icon: "warning", title: aceitaPdf ? "Arquivo grande demais" : "Foto grande demais", text: `${aceitaPdf ? "O arquivo" : "A foto"} deve ter até 5 MB.` });
        const { value: descricao, isConfirmed } = await Swal.fire({
            title: aceitaPdf ? "Incluir imagem ou PDF" : "Incluir foto",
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
        aplicar(await enviarArquivo(caminho, form), `Não foi possível incluir a ${nome}`);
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
        // PDF: a aba abre no clique (depois da espera o navegador bloquearia) e recebe o arquivo quando ele chega
        const aba = f.tipo === "PDF" ? window.open("", "_blank") : null;
        const url = await urlFoto(f, 0);
        if (f.tipo === "PDF") {
            if (url && aba) aba.location.href = url;
            else {
                if (aba) aba.close();
                Swal.fire({ icon: "warning", title: "PDF", text: url ? "O navegador bloqueou a nova aba. Libere os pop-ups deste site e tente de novo." : "Não foi possível abrir o PDF." });
            }
            return;
        }
        if (!url) return Swal.fire({ icon: "warning", title: Nome, text: "Imagem não encontrada." });
        Swal.fire({ title: escapar(f.descricao || `${Nome} ${f.seq}`), imageUrl: url, imageAlt: f.descricao || texto, footer: `<a href="${url}" download="${escapar((f.descricao || `${Nome} ${f.seq}`).replace(/[\\/:*?"<>|]/g, " ").trim())}.jpg"><i class="fas fa-download mr-1"></i>Baixar</a>`, width: "min(900px, 96vw)", confirmButtonText: "Fechar", confirmButtonColor: "#06afa8" });
    });
    $(ids.lista).on("click", ".foto-editar", async function () {
        const f = daLinha(this);
        const { value, isConfirmed } = await Swal.fire({ title: `Descrição da ${nome}`, input: "text", inputValue: f.descricao, inputAttributes: { maxlength: 50 }, showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar" });
        if (!isConfirmed) return;
        aplicar(await api_requisicao("PUT", `${caminho}/${f.codigo}`, { descricao: String(value || "").trim() }), `Não foi possível alterar a ${nome}`);
    });
    $(ids.lista).on("click", ".foto-remover", async function () {
        const f = daLinha(this);
        const r = await Swal.fire({ icon: "question", title: f.tipo === "PDF" ? "Remover o PDF?" : `Remover a ${nome}?`, text: f.descricao || "", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!(r.isConfirmed || r.value)) return;
        aplicar(await api_requisicao("DELETE", `${caminho}/${f.codigo}`), `Não foi possível remover a ${nome}`);
    });

    carregar();
    return { recarregar: carregar };
}
