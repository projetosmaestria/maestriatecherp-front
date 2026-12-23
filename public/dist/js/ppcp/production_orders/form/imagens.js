import { iniciarFotosCadastro, enviarArquivo } from "../../../helpers/fotos_cadastro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { estado, marcarAlterado, escapar } from "./estado.js";

/*
 * Imagens da ordem (JPG, PNG ou PDF). Na edição, cada ação grava na hora pela galeria comum (helpers/fotos_cadastro.js).
 * Na ordem nova (ou cópia) ainda não há código: os arquivos ficam na tela e são enviados logo depois de salvar.
 */

const LIMITE = 5 * 1024 * 1024;
const MAXIMO = 10;
const TIPOS = ["image/jpeg", "image/png", "application/pdf"];
const pendentes = [];

const resumo = (n) => $("#resumo_imagens").text(n ? `(${n})` : "");

export function galeriaImagens(id, { leitura }) {
    iniciarFotosCadastro({
        caminho: `/ordens_producao/${encodeURIComponent(id)}/imagens`,
        ids: { lista: "#lista_imagens", qtd: "#qtd_imagens", situacao: "#imagens_situacao", aviso: "#imagens_aviso", botao: "#btn_incluir_imagem", arquivo: "#imagem_arquivo" },
        avisoPermissao: () => avisoPermissao("imagens"),
        texto: "Imagem da ordem de produção", nome: "imagem", leitura, aceitaPdf: true,
        aoMudar: (itens) => resumo(itens.length),
    });
}

function desenharPendentes() {
    resumo(pendentes.length);
    $("#lista_imagens").html(pendentes.length ? pendentes.map((p, i) => `
        <figure class="foto-produto">
            ${p.url ? `<img src="${p.url}" alt="${escapar(p.descricao || "Imagem da ordem de produção")}">` : '<div class="d-flex flex-column align-items-center justify-content-center" style="height:120px"><i class="fas fa-file-pdf fa-3x text-danger"></i><span class="small mt-2">PDF</span></div>'}
            <figcaption>
                <input type="text" class="form-control form-control-sm imagem-descricao" data-indice="${i}" maxlength="50" value="${escapar(p.descricao)}" aria-label="Descrição da imagem" placeholder="Descrição">
                <button type="button" class="btn btn-link btn-sm text-danger p-0 mt-1 imagem-tirar" data-indice="${i}" title="Tirar da lista"><i class="fas fa-trash-alt"></i></button>
            </figcaption>
        </figure>`).join("") : '<p class="text-muted mb-0">Nenhuma imagem.</p>');
}

/** Ordem nova ou cópia: guarda os arquivos escolhidos até salvar. */
export function iniciarImagensPendentes() {
    desenharPendentes();
    $("#btn_incluir_imagem").on("click", () => $("#imagem_arquivo").trigger("click"));
    $("#imagem_arquivo").prop("multiple", true).on("change", function () {
        const recusados = [];
        Array.from(this.files || []).forEach((arquivo) => {
            if (!TIPOS.includes(arquivo.type)) recusados.push(`${arquivo.name}: use JPG, PNG ou PDF`);
            else if (arquivo.size > LIMITE) recusados.push(`${arquivo.name}: passa de 5 MB`);
            else if (pendentes.length >= MAXIMO) recusados.push(`${arquivo.name}: a ordem aceita até ${MAXIMO} imagens`);
            else pendentes.push({ arquivo, descricao: arquivo.name.replace(/\.[^.]+$/, "").slice(0, 50), url: arquivo.type === "application/pdf" ? "" : URL.createObjectURL(arquivo) });
        });
        this.value = "";
        if (pendentes.length) marcarAlterado();
        desenharPendentes();
        if (recusados.length) Swal.fire({ icon: "warning", title: "Arquivos não incluídos", html: `<ul class="text-left mb-0">${recusados.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
    });
    $("#lista_imagens").on("input", ".imagem-descricao", function () { pendentes[Number($(this).data("indice"))].descricao = $(this).val(); });
    $("#lista_imagens").on("click", ".imagem-tirar", function () {
        const [p] = pendentes.splice(Number($(this).data("indice")), 1);
        if (p.url) URL.revokeObjectURL(p.url);
        desenharPendentes();
    });
}

/** Envia os arquivos guardados para a ordem recém-criada. Devolve os que não entraram: [{ nome, motivo }]. */
export async function enviarPendentes(codigo) {
    if (estado.modo === "edit") return [];
    const falhas = [];
    for (const p of pendentes) {
        const form = new FormData();
        form.append("descricao", p.descricao.trim());
        form.append("foto", p.arquivo);
        const r = await enviarArquivo(`/ordens_producao/${encodeURIComponent(codigo)}/imagens`, form);
        if (!r.ok) falhas.push({ nome: p.arquivo.name, motivo: String(r.mensagem || "falha no envio").replace(/<[^>]+>/g, " ").trim() });
    }
    return falhas;
}
