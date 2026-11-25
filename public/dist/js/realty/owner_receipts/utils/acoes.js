import { escapar, base, itensMenu as montarItens, janela, consultar, falhou, dataBr } from "../../../helpers/acoes_registro.js";
import { formularioRecibo, lerRecibo, validarRecibo, ligarValidacaoRecibo, confirmarEnvio, postarEnvio } from "../../../helpers/recibo_proprietario.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" da Consulta recibos do proprietário (linha da grid e rodapé da prévia), com o menu de contexto da
 * consulta do desktop (u_consultaRecibosProprietario.pas: "Emitir Recibo ..") e os atalhos:
 *   - Recibo (457.01): emitir o recibo em PDF (data do pagamento obrigatória, data de faturamento e referência da ordem
 *     já preenchidas, como o desktop abre o recibo com a ordem e o proprietário da linha) e enviar por e-mail;
 *   - Abrir: a ordem de repasse (456.01), o título a pagar (115.01) e o proprietário (002.01).
 * E as ações em lote da grid (selecionados): imprimir os recibos num PDF só (pede a data do pagamento uma vez) e enviar
 * um e-mail por proprietário/ordem (lista antes quem não tem e-mail válido). A emissão é gravada pelo front depois de
 * gerar o PDF, só nos títulos escolhidos de ordem faturada (a API confere).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<permissão> da .tela).
 */

const registros = new Map();
let aoMudar = null;
const abrirAba = (url) => { window.open(url, "_blank", "noopener"); };

export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.id === undefined) return;
    registros.set(String(r.id), { ...(registros.get(String(r.id)) || {}), ...r });
}

export const registro = (id) => registros.get(String(id)) || null;

const semEmail = (r) => (r.email_valido ? {} : { indisponivel: "O proprietário não tem e-mail válido no cadastro: corrija o e-mail em Cadastros > Fornecedores." });

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Recibo", [
            ["emitir", "fa-file-pdf", r.data_emissao_recibo ? "Emitir o recibo de novo (PDF)" : "Emitir recibo (PDF)", { permissao: "recibo" }],
            ["enviar", "fa-envelope", "Enviar recibo por e-mail", { permissao: "recibo", ...semEmail(r) }],
        ]],
        ["Abrir", [
            ["ordem", "fa-file-invoice-dollar", "Abrir a ordem de repasse"],
            ["titulo", "fa-file-invoice", "Ver o título a pagar"],
            ["proprietario", "fa-user-tie", "Ver o proprietário"],
        ]],
    ], { atributo: "acao-recibo", codigo: r.id });
}

const subtitulo = (r) => `${escapar(r.proprietario_nome)} · ordem ${escapar(r.ordem)}${r.mes_referencia ? ` (${escapar(r.mes_referencia)})` : ""} · título ${escapar(r.documento || r.titulo)}`;
const avisoNaoFaturada = (rs) => rs.some((r) => r.ordem_situacao !== "F")
    ? `<div class="small text-muted mt-2"><i class="fas fa-info-circle mr-1"></i>Ordem não faturada: o recibo sai, mas a emissão não é gravada (como o desktop).</div>`
    : "";

/** Recibo de um registro: o modal com a data do pagamento; "Gerar PDF" abre o recibo em outra aba e grava a emissão. */
async function emitir(r) {
    const $m = janela("Recibo do proprietário", subtitulo(r), "modal-lg");
    let d;
    let modelos = [];
    try {
        [d, modelos] = await Promise.all([
            consultar(`/recibo_proprietario/${encodeURIComponent(r.id)}/resumo`),
            consultar("/recibo_proprietario/opcoes").then((o) => (o && o.modelos_email) || []).catch(() => []),
        ]);
    } catch (erro) { return falhou($m, erro); }
    $m.find(".modal-body").html(formularioRecibo({
        dataFaturamento: d.data_refer_fatur, referencia: d.referencia_padrao, modelos, comEnvio: !!d.email_valido,
        aviso: `<b>${escapar(d.proprietario_nome)}</b> · ordem ${escapar(d.ordem)} - ${escapar(d.ordem_descricao)}${d.data_emissao_recibo ? ` · já emitido em ${dataBr(d.data_emissao_recibo)}` : ""}`,
    }) + avisoNaoFaturada([d]));
    $m.find(".modal-footer").prepend(`
        ${d.email_valido ? '<button type="button" class="btn btn-outline-secondary" id="rc_enviar"><i class="fas fa-envelope mr-1"></i>Enviar por e-mail</button>' : ""}
        <button type="button" class="btn btn-primary" id="rc_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>`);
    $("#rc_data_pagamento").trigger("focus");
    ligarValidacaoRecibo($m);
    $m.on("click", "#rc_gerar", () => {
        if (!validarRecibo()) return;
        const p = lerRecibo();
        abrirRecibo([r.id], { data_pagamento: p.data_pagamento, data_faturamento: p.data_faturamento, referencia: p.referencia, referencia_padrao: d.referencia_padrao });
        $m.modal("hide");
    });
    $m.on("click", "#rc_enviar", async () => {
        if (!validarRecibo()) return;
        const p = lerRecibo();
        if (!(await confirmarEnvio([{ codigo: d.proprietario, nome: d.proprietario_nome, email_valido: d.email_valido }]))) return;
        const dados = await postarEnvio(`${base()}/realty/owner_receipts/enviar`, {
            ids: [r.id], data_pagamento: p.data_pagamento, data_faturamento: p.data_faturamento, referencia: p.referencia, modelo: p.modelo, mensagem: p.mensagem,
        }, $("#rc_enviar"));
        if (dados) { $m.modal("hide"); if (aoMudar) aoMudar(); }
    });
}

/** Abre o PDF dos recibos (o front grava a emissão depois de gerar) e recarrega a grid em seguida. */
function abrirRecibo(ids, parametros) {
    const params = new URLSearchParams(Object.fromEntries(Object.entries({ ids: ids.join(","), ...parametros }).filter(([, v]) => v !== "" && v !== undefined)));
    abrirAba(`${base()}/realty/owner_receipts/recibo?${params}`);
    // A emissão é gravada pelo servidor ao gerar o PDF: atualiza a grid quando ele termina
    if (aoMudar) setTimeout(aoMudar, 4000);
}

/** Envio de um registro direto do menu: modal curto com a data do pagamento e o modelo de e-mail. */
async function enviarUm(r) {
    return enviarVarios([r]);
}

/** Lote: um PDF com os recibos dos selecionados, pedindo a data do pagamento uma vez. */
export function imprimirLote(lista) {
    if (!lista.length) return;
    const $m = janela(`Imprimir recibos (${lista.length.toLocaleString("pt-BR")})`, "Um recibo por proprietário e ordem selecionados, num PDF só", "modal-lg");
    const pares = new Set(lista.map((r) => `${r.ordem}|${r.proprietario}`)).size;
    $m.find(".modal-body").html(formularioRecibo({
        comFaturamento: false, comEnvio: false,
        aviso: `${pares.toLocaleString("pt-BR")} recibo(s) de ${new Set(lista.map((r) => r.ordem)).size.toLocaleString("pt-BR")} ordem(ns). A data de faturamento e a referência impressas são as de cada ordem.`,
    }) + avisoNaoFaturada(lista));
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="rc_gerar"><i class="fas fa-print mr-1"></i>Gerar PDF</button>');
    $("#rc_data_pagamento").trigger("focus");
    ligarValidacaoRecibo($m);
    $m.on("click", "#rc_gerar", () => {
        if (!validarRecibo()) return;
        abrirRecibo(lista.map((r) => r.id), { data_pagamento: lerRecibo().data_pagamento });
        $m.modal("hide");
    });
}

/** Lote (ou um registro): um e-mail por proprietário/ordem; quem não tem e-mail válido é listado antes e fica de fora. */
export async function enviarVarios(lista) {
    if (!lista.length) return;
    let modelos = [];
    try { modelos = ((await consultar("/recibo_proprietario/opcoes")) || {}).modelos_email || []; } catch (e) { /* segue sem os modelos */ }
    const titulo = lista.length === 1 ? "Enviar recibo por e-mail" : `Enviar por e-mail (${lista.length.toLocaleString("pt-BR")})`;
    const $m = janela(titulo, lista.length === 1 ? subtitulo(lista[0]) : "Um e-mail por proprietário e ordem selecionados, com o recibo em PDF", "modal-lg");
    $m.find(".modal-body").html(formularioRecibo({ comFaturamento: false, comEnvio: true, modelos, aviso: "A data de faturamento e a referência impressas são as de cada ordem." }));
    $m.find("details").attr("open", true);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="rc_enviar"><i class="fas fa-envelope mr-1"></i>Enviar</button>');
    $("#rc_data_pagamento").trigger("focus");
    ligarValidacaoRecibo($m);
    $m.on("click", "#rc_enviar", async () => {
        if (!validarRecibo()) return;
        const p = lerRecibo();
        if (!(await confirmarEnvio(lista.map((r) => ({ codigo: r.proprietario, nome: `${r.proprietario_nome} (ordem ${r.ordem})`, email_valido: r.email_valido }))))) return;
        const comEmail = lista.filter((r) => r.email_valido);
        if (!comEmail.length) return;
        const dados = await postarEnvio(`${base()}/realty/owner_receipts/enviar`, {
            ids: comEmail.map((r) => r.id), data_pagamento: p.data_pagamento, data_faturamento: p.data_faturamento, referencia: p.referencia,
            modelo: p.modelo, mensagem: p.mensagem,
        }, $("#rc_enviar"));
        if (dados) { $m.modal("hide"); if (aoMudar) aoMudar(); }
    });
}

/** Cliques do menu (linha, prévia). */
export function ligarAcoes() {
    $(document).on("click", "[data-acao-recibo]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-recibo"));
        const r = registro($(this).data("codigo"));
        if (!r) return;
        if (acao === "emitir") return emitir(r);
        if (acao === "enviar") return enviarUm(r);
        if (acao === "ordem") return irPara("ordem", `${base()}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_codigo || r.ordem)}`);
        if (acao === "titulo") return irPara("titulo", `${base()}/financial/payments/view/${encodeURIComponent(r.titulo)}`);
        if (acao === "proprietario") return irPara("proprietario", `${base()}/general/providers/view/${encodeURIComponent(r.proprietario)}`);
        return null;
    });
}

/** Atalho para outra tela: sem a permissão dela, o aviso (o item do menu já mostra, isto é a segunda conferência). */
function irPara(permissao, url) {
    const aviso = avisoPermissao(permissao);
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    location.href = url;
    return null;
}
