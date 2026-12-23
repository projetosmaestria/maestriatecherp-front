import { escapar } from "../../../helpers/modal_busca.js";
import { janela } from "../../../helpers/acoes_registro.js";

/*
 * Textos da nota de entrada (api/docs/nota_entrada/07_complementos.md): complemento e observações do produto
 * (produto.complemento e produto.observacoes) e histórico das parcelas, uma a uma ou em todas.
 */

const texto = (v) => String(v ?? "").trim();
const limpo = (v) => texto(v) || undefined;

function comAplicar($m, aplicar) {
    $m.find(".modal-footer [data-dismiss]").text("Cancelar");
    $('<button type="button" class="btn btn-primary">Aplicar</button>').on("click", () => { aplicar(); $m.modal("hide"); }).appendTo($m.find(".modal-footer"));
    $m.on("shown.bs.modal", () => $m.find("textarea").first().trigger("focus"));
}

/* ------------------------------------------------------------------ produto */

/** Complemento e observações do item, abaixo da descrição. */
export const linhaTextos = (p) => (p.complemento ? `<div class="grid-subtitulo">${escapar(p.complemento)}</div>` : "")
    + (p.observacoes ? `<div class="grid-subtitulo" style="white-space:pre-line"><i class="far fa-comment mr-1" aria-hidden="true"></i><span class="sr-only">Observações: </span>${escapar(p.observacoes)}</div>` : "");

export function abrirTextosItem(p, aoMudar) {
    const $m = janela("Complemento e observações", escapar(`${p.codigo} - ${p.descricao}`), "");
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="tx_complemento">Complemento</label><textarea id="tx_complemento" class="form-control" rows="2" maxlength="255">${escapar(p.complemento || "")}</textarea>
            <div class="ajuda">Completa a descrição do produto na nota. Até 255 caracteres.</div></div>
        <div class="form-group mb-0"><label for="tx_observacoes">Observações</label><textarea id="tx_observacoes" class="form-control" rows="4" maxlength="2000">${escapar(p.observacoes || "")}</textarea>
            <div class="ajuda">Anotação do item, guardada junto com a nota.</div></div>`);
    comAplicar($m, () => {
        p.complemento = limpo($m.find("#tx_complemento").val());
        p.observacoes = limpo($m.find("#tx_observacoes").val());
        aoMudar();
    });
}

/* ------------------------------------------------------------------ parcelas */

let ehCliente = () => false;
let historicos = null; // { parceiro, pix, textos: { [número da parcela]: texto } }
const parceiro = () => String($("#fornecedor_id").val() || "");
const chavePix = () => (ehCliente() ? "" : texto($("#chave_pix").val()));

/** Troca de fornecedor descarta o digitado; a chave Pix trocada é trocada também dentro dele (não pode sobrar a antiga). */
function digitados() {
    if (!historicos) return {};
    if (historicos.parceiro !== parceiro()) { historicos = null; return {}; }
    const pix = chavePix();
    if (historicos.pix && historicos.pix !== pix) {
        Object.keys(historicos.textos).forEach((n) => { historicos.textos[n] = texto(historicos.textos[n].split(historicos.pix).join(pix)); });
    }
    historicos.pix = pix;
    return historicos.textos;
}

/** Histórico da parcela ao salvar: o digitado ou, sem ele, a chave Pix do fornecedor. */
export const historicoDaParcela = (numero) => { const t = digitados()[numero]; return t === undefined ? chavePix() || undefined : t; };

export function desenharHistoricos() {
    const numeros = $(".parcelas_seq").map((_, el) => el.value).get().filter((n) => digitados()[n] !== undefined);
    $("#resumo_historico").html(numeros.length ? `<i class="far fa-comment mr-1" aria-hidden="true"></i>Histórico digitado: ${numeros.length === 1 ? "parcela" : "parcelas"} ${numeros.join(", ")}` : "");
}

function abrirHistoricos() {
    const numeros = $(".parcelas_seq").map((_, el) => el.value).get();
    if (!numeros.length) { toastr.warning("Escolha a forma de pagamento para gerar as parcelas antes de informar o histórico."); return; }
    const valores = $(".parcelas_valor").map((_, el) => el.value).get();
    const datas = $(".parcelas_vencimento").map((_, el) => el.value.split("-").reverse().join("/")).get();
    const $m = janela("Histórico das parcelas", ehCliente() ? "Em branco, vale a observação da nota" : "Começa com a chave Pix do fornecedor", "");
    $m.find(".modal-body").html(`
        ${numeros.length > 1 ? `<div class="form-group border-bottom pb-3"><label for="hi_todas">Usar em todas as parcelas</label><textarea id="hi_todas" class="form-control" rows="2" maxlength="500"></textarea>
            <button type="button" class="btn btn-sm btn-outline-primary mt-2" id="hi_copiar">Copiar para as ${numeros.length} parcelas</button></div>` : ""}
        ${numeros.map((n, i) => `<div class="form-group"><label for="hi_${i}">Parcela ${escapar(n)} · R$ ${escapar(valores[i])} · ${escapar(datas[i])}</label>
            <textarea id="hi_${i}" class="form-control hi-texto" rows="2" maxlength="500">${escapar(historicoDaParcela(n) || "")}</textarea></div>`).join("")}`);
    $m.find("#hi_copiar").on("click", () => $m.find(".hi-texto").val($m.find("#hi_todas").val()));
    comAplicar($m, () => {
        const pix = chavePix();
        const textos = {};
        // Igual ao inicial: a parcela continua seguindo a chave Pix
        $m.find(".hi-texto").each((i, el) => { if (texto(el.value) !== pix) textos[numeros[i]] = texto(el.value); });
        historicos = { parceiro: parceiro(), pix, textos };
        desenharHistoricos();
    });
}

/** cliente() → a nota é de cliente. */
export function iniciarTextos({ cliente }) {
    ehCliente = cliente;
    historicos = null;
    $("#btn-historico-parcelas").off("click").on("click", abrirHistoricos);
    const parcelas = document.getElementById("tb_parcelas");
    if (parcelas) new MutationObserver(desenharHistoricos).observe(parcelas, { childList: true });
}
