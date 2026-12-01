import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, janela, consultar, falhou, tabela, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, dataHora, seloRemessa, seloMovimento, seloBoleto, seloTeste, avisarErro, baixarArquivoRemessa, plural } from "./comum.js";

/*
 * Ações da remessa de cobrança (rodapé da prévia e menu "Mais ações" da linha): baixar o arquivo (113.03; a primeira
 * baixa marca "arquivo baixado"), descartar (113.03; os comandos voltam para a fila) e as consultas (títulos da remessa,
 * retornos do tipo de recebimento, configuração do tipo e histórico). Sem a permissão o item aparece e o clique mostra
 * o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 */

const remessas = new Map();
export function lembrar(r) {
    if (r && r.id !== undefined) remessas.set(String(r.id), { ...(remessas.get(String(r.id)) || {}), ...r });
}
const daRemessa = (id) => remessas.get(String(id)) || { id };

const temHistorico = () => String($(".tela").data("historico")) === "1";

/** Itens do menu "Mais ações" conforme a situação da remessa. */
export function itensMenu(r) {
    lembrar(r);
    const acoes = [];
    if (r.situacao !== "DESCARTADA") {
        acoes.push(["arquivo", "fa-download", r.situacao === "GERADA" ? "Baixar o arquivo para enviar ao banco" : "Baixar o arquivo de novo"]);
        acoes.push(["descartar", "fa-undo", "Descartar (títulos voltam para a fila)"]);
    }
    const consultas = [
        ["titulos", "fa-list", "Títulos da remessa", { permissao: "consultar" }],
        ["retornos", "fa-file-import", "Retornos deste tipo de recebimento"],
        ["configurar", "fa-cog", "Configuração do tipo de recebimento"],
    ];
    if (temHistorico()) consultas.push(["historico", "fa-history", "Histórico de alterações", { permissao: "historico" }]);
    const grupos = [["Consultar", consultas]];
    if (acoes.length) grupos.push(["Ações", acoes]);
    return montarItens(grupos, { atributo: "acao-remessa", codigo: r.id });
}

/** Botões principais do rodapé da prévia, conforme a situação (sem permissão: aviso no clique). */
export function botoesRodape(r) {
    const botao = (acao, classe, icone, texto) => {
        const aviso = avisoPermissao(acao);
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-remessa="${acao}" data-codigo="${escapar(r.id)}"`;
        return `<button type="button" class="btn ${classe}" ${atributos}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
    };
    const lista = [];
    if (r.situacao !== "DESCARTADA") {
        lista.push(botao("arquivo", r.situacao === "GERADA" ? "btn-primary" : "btn-light border", "fa-download", r.situacao === "GERADA" ? "Baixar arquivo" : "Baixar de novo"));
        lista.push(botao("descartar", "btn-outline-danger", "fa-undo", "Descartar"));
    }
    return lista.join("");
}

export async function baixarArquivo(r, aoAlterar) {
    const ok = await baixarArquivoRemessa(r.id, r.nome_arquivo || "remessa.rem");
    if (!ok) return;
    if (r.situacao === "GERADA") {
        toastr["success"]("Arquivo baixado. Envie-o ao banco pelo Internet Banking e, quando o banco devolver, importe o retorno.");
        if (aoAlterar) aoAlterar(r.id);
    } else {
        toastr["success"]("Arquivo baixado.");
    }
}

async function descartar(r, aoAlterar) {
    const baixada = r.situacao === "BAIXADA";
    const c = await Swal.fire({
        icon: "warning", title: "Descartar a remessa?",
        html: `<p class="mb-2"><strong>${escapar(r.nome_arquivo || `Remessa ${r.id}`)}</strong>${r.titulos ? ` · ${plural(r.titulos, "título", "títulos")}` : ""}</p>
            <p class="small text-left mb-2"><b>Os títulos voltam para a fila</b> e vão na próxima remessa que for gerada (o número ${escapar(r.nsa)} não é reaproveitado: a próxima remessa usa o número seguinte).</p>
            ${baixada ? '<div class="alert alert-warning small text-left py-2 mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>O arquivo desta remessa já foi baixado. Só descarte se ele <b>não foi enviado</b> ao banco (ou se o banco recusou o arquivo inteiro). Se o banco já processou o arquivo, os boletos seriam enviados de novo.</div>' : ""}
            <p class="small text-muted text-left mb-0">Depois que o banco devolve o retorno desta remessa, ela não pode mais ser descartada.</p>`,
        input: "textarea", inputLabel: "Motivo (opcional)", inputAttributes: { maxlength: 500 },
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Cancelar", confirmButtonColor: "#d33", focusCancel: true,
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/cobranca_bancaria/remessa/${encodeURIComponent(r.id)}/descartar`, { motivo: String(c.value || "").trim() });
    if (!res.ok) return avisarErro(res, "Não foi possível descartar a remessa");
    toastr["success"](res.dados && res.dados.mensagem ? res.dados.mensagem : "Remessa descartada. Os títulos voltaram para a fila.");
    if (aoAlterar) aoAlterar(r.id);
}

const linkTitulo = (codigo) => `<a ${linkPermitido(`${base()}/financial/receipts/view/${encodeURIComponent(codigo)}`, "abrir-titulo")} target="_blank" rel="noopener">Título ${escapar(codigo)}</a>`;

/** Cartão de um título da remessa (prévia). */
export function cartaoItem(i) {
    const mensagem = i.boleto_situacao === "REJEITADO" && i.boleto_mensagem ? `<div class="small text-danger">${escapar(i.boleto_mensagem)}</div>` : "";
    return `
        <div class="border rounded p-2 mb-2">
            <div class="d-flex justify-content-between" style="gap:.5rem">
                <div style="min-width:0"><div class="grid-titulo">${escapar(i.cliente_nome || "")}</div>
                    <div class="grid-subtitulo">${linkTitulo(i.titulo)}${i.documento ? ` · doc. ${escapar(i.documento)}` : ""}</div></div>
                <div class="text-right text-nowrap"><strong class="grid-numero">${moeda(i.valor)}</strong><div class="grid-subtitulo">vence ${dataBr(i.vencimento)}</div></div>
            </div>
            <div class="mt-1">${seloMovimento(i.movimento)} ${seloBoleto(i.boleto_situacao, i.boleto_mensagem)}${i.nosso_numero ? ` <span class="grid-subtitulo">nosso número ${escapar(i.nosso_numero)}</span>` : ""}</div>
            ${mensagem}
        </div>`;
}

async function janelaTitulos(r) {
    const $m = janela("Títulos da remessa", escapar(`${r.nome_arquivo || `Remessa ${r.id}`}${r.tipo_nome ? ` · ${r.tipo_nome}` : ""}`), "modal-xl");
    let d;
    try { d = await consultar(`/cobranca_remessas/${encodeURIComponent(r.id)}`); } catch (e) { return falhou($m, e); }
    lembrar(d);
    $m.find(".modal-body").html(`
        <div class="d-flex flex-wrap align-items-center mb-3" style="gap:.5rem">${seloRemessa(d.situacao)}${seloTeste(d)}
            <span class="grid-subtitulo">nº ${escapar(d.nsa)} · ${plural(d.titulos, "título", "títulos")} · entradas ${moeda(d.valor)} · gerada em ${dataHora(d.gerada_em)}${d.gerada_por_nome ? ` por ${escapar(d.gerada_por_nome)}` : ""}</span></div>
        ${tabela([["Título"], ["Cliente"], ["Movimento"], ["Nosso número"], ["Vencimento"], ["Valor", 1], ["Situação do boleto agora"]], (d.itens || []).map((i) => `
            <tr><td class="text-nowrap">${linkTitulo(i.titulo)}<div class="grid-subtitulo">${escapar(i.documento || "")}</div></td>
                <td>${escapar(i.cliente_nome || "")}</td>
                <td>${seloMovimento(i.movimento)}</td>
                <td class="grid-numero text-nowrap">${escapar(i.nosso_numero || "")}</td>
                <td class="text-nowrap">${dataBr(i.vencimento)}</td>
                <td class="text-right grid-numero text-nowrap">${moeda(i.valor)}</td>
                <td>${seloBoleto(i.boleto_situacao, i.boleto_mensagem)}${i.boleto_mensagem ? `<div class="small ${i.boleto_situacao === "REJEITADO" ? "text-danger" : "text-muted"}">${escapar(i.boleto_mensagem)}</div>` : ""}</td></tr>`), "A remessa não tem títulos.")}
        <p class="ajuda small text-muted mt-3 mb-0">"Situação do boleto agora" é a de hoje: o boleto pode ter sido pago ou baixado depois da remessa. Os rejeitados voltam para a fila quando o título for corrigido e registrado de novo em Recebimentos &gt; Cobranças.</p>`);
}

function janelaHistorico(r) {
    const $m = janela("Histórico de alterações", escapar(r.nome_arquivo || `Remessa ${r.id}`), "modal-lg");
    $m.find(".modal-body").html(`
        <div id="historico_remessa" class="collapse">
            <p class="historico-status text-muted mb-0">Carregando...</p>
            <ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
        </div>`);
    iniciarHistorico({ tabela: "cobranca_remessa", registroId: r.id, secao: "#historico_remessa" });
    $m.find("#historico_remessa").collapse("show");
}

let opcoes = {};

/** Executa uma ação da remessa (também usada pelo duplo clique/Enter da grid: "titulos"). */
export function acaoRemessa(acao, id) {
    const r = daRemessa(id);
    const { aoAlterar, verRetornos } = opcoes;
    switch (acao) {
        case "arquivo": return baixarArquivo(r, aoAlterar);
        case "descartar": return descartar(r, aoAlterar);
        case "titulos": return janelaTitulos(r);
        case "retornos": return verRetornos ? verRetornos(r.tipo) : null;
        case "configurar": return window.open(`${base()}/financial/receipt_type/view/${encodeURIComponent(r.tipo)}`, "_blank", "noopener");
        case "historico": return janelaHistorico(r);
        default: return null;
    }
}

/**
 * Liga as ações ([data-acao-remessa]) da grid e da prévia.
 * aoAlterar(id): depois de baixar (1ª vez) ou descartar; verRetornos(tipo): troca para "Retornos importados" do tipo.
 */
export function ligarAcoesRemessa({ aoAlterar, verRetornos }) {
    opcoes = { aoAlterar, verRetornos };
    $(document).on("click", "[data-acao-remessa]", function (e) {
        e.preventDefault();
        acaoRemessa($(this).data("acao-remessa"), $(this).data("codigo"));
    });
}
