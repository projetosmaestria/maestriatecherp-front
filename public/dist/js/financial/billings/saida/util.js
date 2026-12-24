import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Estado e utilitários comuns da nota de saída manual (exit_note.js + saida/*.js). O estado é um só objeto,
 * compartilhado pelos módulos; quem muda algo que altera o cálculo chama mudou(), que marca a tela como alterada
 * (aviso ao sair) e agenda a prévia da API.
 */

export const estado = {
    opcoes: null,           // GET /faturamentos/saida/opcoes (empresas, transações com as séries, moedas)
    filial: 0,
    transacao: null,        // transação escolhida (objeto das opções)
    serie: null,            // série escolhida (objeto das opções)
    destinatario: null,     // { tipo: 'C'|'F', codigo, texto, uf, tabela, forma }
    responsavel: null,      // { codigo, texto } (cliente que também paga; 031.14)
    plano: null, centro: null, projeto: null, atividade: null, transportadora: null,
    vendedores: null,       // null = os do padrão (a prévia devolve); [{ codigo, texto }] quando o usuário mexeu
    vendedoresPadrao: [],
    produtos: [],           // [{ uid, produto, descricao, unidade, quantidade, valor_unitario, desconto, ... }]
    servicos: [],
    notaDevolvida: null,    // { codigo, texto, cli_for, codigo_cli_for }
    referenciadas: [],      // [{ codigo, texto }]
    parcelas: null,         // null = as da forma (prévia); [{ parcela, valor, vencimento, tipo, rateio }] quando digitadas
    historicos: {},         // { todas: texto, 1: texto, ... } (também nas parcelas da forma)
    previa: null,
    alterado: false,
    gravando: false,
};

let proximoUid = 1;
export const novoUid = () => proximoUid++;

const nomes = new Map();
/** Guarda o nome de um código (vendedor, tipo de recebimento...) para mostrar depois. */
export const guardarNome = (tipo, codigo, nome) => nomes.set(`${tipo}:${codigo}`, nome);
export const nomeDe = (tipo, codigo) => nomes.get(`${tipo}:${codigo}`) || "";

/** "1.234,56" / "30,5" / "30.5" → número; vazio → 0; texto inválido → NaN. */
export function lerNum(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "").replace(/%$/, "");
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
}
export const arred = (v, casas = 2) => Math.round((Number(v) || 0) * 10 ** casas) / 10 ** casas;
export const fmt = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const fmtQtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const reais = (v) => `R$ ${fmt(v)}`;
export { escapar };

let agendar = () => {};
/** A tela principal registra quem agenda a prévia. */
export function aoMudar(fn) { agendar = fn; }
/** Algo mudou: marca a tela como alterada e (por padrão) agenda a prévia da API. */
export function mudou({ previa = true } = {}) {
    estado.alterado = true;
    if (previa) agendar();
}

/** Sem a permissão da ação (data-aviso-<acao> na .tela): mostra o "Acesso Negado" e devolve true. */
export function semPermissao(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/**
 * Janela de edição pequena (ações do item, parcelas...): corpo em HTML, botões Cancelar/Confirmar. aoConfirmar($m)
 * devolve false para manter a janela aberta (ex.: valor inválido). Extra: { rotulo, tamanho, remover: { rotulo, acao } }.
 */
export function editar({ titulo, subtitulo = "", corpo, aoConfirmar, rotulo = "Aplicar", tamanho = "", remover = null, aoAbrir = null }) {
    $("#ns_janela").remove();
    $("body").append(`
        <div class="modal fade" id="ns_janela" tabindex="-1" role="dialog" aria-labelledby="ns_janela_titulo" aria-hidden="true">
            <div class="modal-dialog ${tamanho} modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="ns_janela_titulo">${titulo}</h5>${subtitulo ? `<div class="grid-subtitulo">${subtitulo}</div>` : ""}</div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">${corpo}</div>
                    <div class="modal-footer">
                        ${remover ? `<button type="button" class="btn btn-outline-danger mr-auto" id="ns_janela_remover">${remover.rotulo}</button>` : ""}
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">${aoConfirmar ? "Cancelar" : "Fechar"}</button>
                        ${aoConfirmar ? `<button type="button" class="btn btn-primary" id="ns_janela_ok">${rotulo}</button>` : ""}
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#ns_janela");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.on("shown.bs.modal", () => {
        $m.find("input:not([readonly]),select,textarea").filter(":visible").first().trigger("focus");
        if (aoAbrir) aoAbrir($m);
    });
    $m.on("click", "#ns_janela_ok", async () => {
        if ((await aoConfirmar($m)) === false) return;
        $m.modal("hide");
    });
    $m.on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); $m.find("#ns_janela_ok").trigger("click"); } });
    if (remover) $m.on("click", "#ns_janela_remover", () => { remover.acao($m); $m.modal("hide"); });
    $m.modal("show");
    return $m;
}

/** Janela de `editar` aberta por cima de outra (faturar pedido): fica acima dela e, ao fechar, devolve a rolagem. */
export function porCimaDeOutra($m) {
    if (!$(".modal.show").not($m).length) return;
    $m.css("z-index", 1060);
    $(".modal-backdrop").last().css("z-index", 1055);
    $m.on("hidden.bs.modal", () => { if ($(".modal.show").length) $("body").addClass("modal-open"); });
}

/** Lista de pendências (validação local ou 422 da API) num Swal; foca o campo da primeira, se houver. */
export async function listarPendencias(titulo, itens, mensagem = "") {
    const lista = itens.map((x) => (typeof x === "string" ? { texto: x } : x));
    await Swal.fire({
        icon: "warning", title: titulo,
        html: `${mensagem ? `<p class="text-left mb-2">${escapar(mensagem)}</p>` : ""}<ul class="text-left mb-0">${lista.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>`,
    });
    const primeiro = lista.find((x) => x.campo);
    if (primeiro) $(primeiro.campo).trigger("focus");
}
