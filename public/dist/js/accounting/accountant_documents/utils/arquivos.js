import { escapar } from "../../../helpers/acoes_registro.js";
import { abrirAnexo, abreNoNavegador, icone, tamanho } from "../../utils/anexos.js";
import { API } from "./acoes.js";

/* Lista dos arquivos do documento, com Abrir (PDF e imagem) e Baixar; usada na prévia e no formulário. */

const botao = (a, rotulo, extra = "") => `<button type="button" class="btn btn-sm btn-outline-secondary" data-arquivo="${a.codigo}" data-nome="${escapar(a.nome)}"${extra}>${rotulo}</button>`;
export const listaArquivos = (d) => d.lista_arquivos.map((a) => `<div class="conversa-anexo border-0 mt-0"><i class="fas ${icone(a.nome)} text-muted"></i>
    <span class="conversa-arquivo">${escapar(a.nome)} <small class="text-muted text-nowrap">${tamanho(a.tamanho)}</small></span>
    <span class="text-nowrap">${abreNoNavegador(a.nome) ? `${botao(a, "Abrir")} ` : ""}${botao(a, "Baixar", " data-baixar")}</span></div>`).join("");

/** documento() devolve o código do documento mostrado. */
export function ligarArquivos(raiz, documento) {
    $(raiz).on("click", "[data-arquivo]", function () {
        abrirAnexo(`${API}/${encodeURIComponent(documento())}/arquivo/${$(this).attr("data-arquivo")}`, $(this).attr("data-nome"), this.hasAttribute("data-baixar"));
    });
}
