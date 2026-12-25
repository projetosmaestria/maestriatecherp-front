import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { baixarDaApi } from "../../helpers/api/baixar.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Arquivo do recibo de entrega, igual no SPED Fiscal e no SPED PIS/COFINS: campo da janela "Marcar como transmitido" e linha da
 * prévia, com anexar, baixar, trocar e remover. `api` = rota da tela na API; anexar e remover pedem a 383.03.
 */

const ACEITOS = ".pdf,.rec,.txt,.jpg,.jpeg,.png";
const LIMITE_MB = 5;
const caminho = (api, id) => `${api}/${encodeURIComponent(id)}/recibo`;

export const campoRecibo = () => `
    <div class="form-group text-left mb-0 mt-3">
        <label for="sped_recibo_arquivo">Arquivo do recibo</label>
        <input type="file" id="sped_recibo_arquivo" class="form-control-file" accept="${ACEITOS}">
        <div class="ajuda">Opcional: PDF, .rec, texto ou imagem, até ${LIMITE_MB} MB. Também pode ser anexado depois.</div>
    </div>`;
export const arquivoEscolhido = () => document.getElementById("sped_recibo_arquivo").files[0] || null;
/** Motivo para recusar o arquivo; vazio quando serve. */
export function problemaArquivo(arquivo) {
    if (!arquivo) return "";
    if (!ACEITOS.split(",").some((e) => arquivo.name.toLowerCase().endsWith(e))) return "Escolha o recibo em PDF, .rec, texto ou imagem (JPG ou PNG).";
    if (!arquivo.size) return "O arquivo do recibo está vazio.";
    return arquivo.size > LIMITE_MB * 1024 * 1024 ? `O arquivo do recibo passa de ${LIMITE_MB} MB.` : "";
}

const lerBase64 = (arquivo) => new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(leitor.result);
    leitor.onerror = () => falha(leitor.error);
    leitor.readAsDataURL(arquivo);
});

/** Envia o arquivo. Devolve true quando gravou; o erro já aparece na tela. */
export async function enviarRecibo(api, id, arquivo) {
    let conteudo;
    try { conteudo = await lerBase64(arquivo); } catch (e) { toastr["error"]("Não foi possível ler o arquivo escolhido."); return false; }
    const r = await api_requisicao("PUT", caminho(api, id), { nome: arquivo.name, conteudo });
    if (!r.ok) { avisarErroApi(r, "O recibo não foi anexado"); return false; }
    toastr["success"](escapar(r.dados.message));
    return true;
}

/** Linha da prévia (d.recibo_arquivo vem de GET /:id). Vazia em arquivo não transmitido. */
export function linhaRecibo(d, transmitido) {
    if (!transmitido) return "";
    const a = d.recibo_arquivo;
    const aviso = avisoPermissao("transmitida");
    const botao = (acao, texto, livre = false) => `<button type="button" class="btn btn-link btn-sm p-0 mr-3" ${aviso && !livre ? `data-sem-permissao="${escapar(aviso)}"` : `data-recibo="${acao}" data-codigo="${escapar(d.id)}"`}>${texto}</button>`;
    return `<div class="pd-linha"><span>Arquivo do recibo</span><span>${a ? `<span class="text-break small">${escapar(a.nome)}</span><br><span class="small text-muted">Anexado em ${escapar(dataBr(a.data))}</span><br>${botao("baixar", "Baixar", true)}${botao("anexar", "Trocar")}${botao("remover", "Remover")}` : botao("anexar", "Anexar")}</span></div>`;
}

function escolher() {
    return new Promise((ok) => {
        const campo = Object.assign(document.createElement("input"), { type: "file", accept: ACEITOS });
        campo.addEventListener("change", () => ok(campo.files[0] || null));
        campo.addEventListener("cancel", () => ok(null));
        campo.click();
    });
}

/** Liga os botões da prévia. aoGravar(id) recarrega a prévia. */
export function ligarRecibo(container, api, aoGravar) {
    $(container).on("click", "[data-recibo]", async function () {
        const id = $(this).attr("data-codigo");
        const acao = $(this).attr("data-recibo");
        if (acao === "baixar") { baixarDaApi(caminho(api, id), "recibo"); return; }
        if (acao === "anexar") {
            const arquivo = await escolher();
            if (!arquivo) return;
            const problema = problemaArquivo(arquivo);
            if (problema) { toastr["warning"](problema); return; }
            if (await enviarRecibo(api, id, arquivo)) aoGravar(id);
            return;
        }
        const c = await Swal.fire({ icon: "warning", title: "Remover o arquivo do recibo?", text: "O número do recibo continua gravado.", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", caminho(api, id));
        if (!r.ok) { avisarErroApi(r, "O recibo não foi removido"); return; }
        toastr["success"](escapar(r.dados.message));
        aoGravar(id);
    });
}
