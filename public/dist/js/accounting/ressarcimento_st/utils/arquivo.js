import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { baixarDaApi } from "../../../helpers/api/baixar.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { janela, escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { API, enviar, mesBr } from "./acoes.js";

/*
 * Arquivo ADRC-ST do Paraná (card da apuração): conferir e gerar (1066.02), baixar (1066.01) e informar o que o portal da
 * Receita respondeu (1066.03). O protocolo do arquivo libera o fechamento do mês.
 */

const CORES = { GERADO: "secondary", ENVIADO: "info", VALIDADO: "success", REJEITADO: "danger", SUBSTITUIDO: "light" };
const RESPOSTAS = [
    ["ENVIADO", "Enviado, aguardando a validação"],
    ["VALIDADO", "Aceito, com protocolo"],
    ["REJEITADO", "Rejeitado"],
    ["GERADO", "Ainda não enviado"],
];
const urlDe = (registro) => `${API}/${encodeURIComponent(registro.codigo)}/arquivos`;

const lista = (itens) => `<ul class="small mb-0 pl-3">${itens.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`;
function botao(texto, icone, atributos, { classe = "btn-light border", permissao } = {}) {
    const aviso = permissao ? avisoPermissao(permissao) : "";
    return `<button type="button" class="btn btn-sm ${classe} text-nowrap" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : atributos}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
}

function arquivoHtml(a, registro) {
    const detalhes = [
        `Gerado em ${dataBr(a.gerado_em)}${a.gerado_por ? ` por ${escapar(a.gerado_por)}` : ""}`,
        a.recibo ? `Recibo ${escapar(a.recibo)}` : "",
        a.protocolo ? `Protocolo <b>${escapar(a.protocolo)}</b>` : "",
        a.valor_fecop ? `Fecop ${moeda(a.valor_fecop)}` : "",
    ].filter(Boolean).join(" · ");
    const outroValor = a.situacao === "VALIDADO" && Math.abs(a.valor - registro.valor_total) > 0.004;
    return `<div class="border rounded p-2 mb-2">
        <div class="d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
            <div><div class="grid-titulo">${escapar(a.finalidade_nome)}: ${moeda(a.valor)} <span class="badge badge-${CORES[a.situacao] || "secondary"}">${escapar(a.situacao_nome)}</span></div>
                <div class="grid-subtitulo">${detalhes}</div></div>
            <div class="d-flex flex-wrap" style="gap:.5rem">
                ${botao("Baixar", "fa-download", `data-arquivo-baixar="${a.codigo}"`)}
                ${a.aceita_retorno ? botao(a.protocolo ? "Alterar protocolo" : "Informar protocolo", "fa-reply", `data-arquivo-resposta="${a.codigo}"`, { permissao: "fechar", classe: a.desatualizado || a.protocolo ? "btn-light border" : "btn-primary" }) : ""}
            </div>
        </div>
        ${a.desatualizado ? '<div class="small text-danger mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>O mês foi apurado de novo ou a guia de uma compra mudou depois deste arquivo. Gere outro antes de enviar.</div>' : ""}
        ${outroValor ? '<div class="small text-danger mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>O valor apurado mudou depois deste arquivo. Gere e envie um substituto antes de fechar o mês.</div>' : ""}
    </div>`;
}

/** Janela com os erros e os avisos do arquivo; sem erro, gera. */
function conferirEGerar(registro, { sugerida, aoMudar }) {
    const $m = janela("Gerar arquivo ADRC-ST", `Mês ${mesBr(registro.periodo)} · ${escapar(registro.empresa)}`, "modal-lg");
    const cancelar = '<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>';
    let finalidade = sugerida;
    const conferir = async () => {
        $m.find(".modal-footer").html(cancelar);
        const r = await api_requisicao("GET", `${urlDe(registro)}/conferir?finalidade=${finalidade}`, null, { silencioso: true });
        if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível conferir o arquivo. Tente de novo.")}</div>`); return; }
        const { erros, avisos, valor, valor_fecop: fecop, linhas } = r.dados;
        $m.find(".modal-body").html(`
            <div class="form-group"><label for="arquivo_finalidade">Finalidade</label>
                <select id="arquivo_finalidade" class="form-control"${sugerida === "SUBSTITUTO" ? " disabled" : ""}>
                    <option value="ORIGINAL">Original</option><option value="SUBSTITUTO">Substituto</option></select>
                <div class="ajuda">${sugerida === "SUBSTITUTO" ? "A Receita já recebeu um arquivo deste mês: o próximo é substituto." : "Use substituto só se o original deste mês já foi enviado por outro sistema."}</div></div>
            <p class="mb-2">Valor a recuperar: <b>${moeda(valor)}</b>${fecop ? ` · Fecop: <b>${moeda(fecop)}</b>` : ""} · ${Number(linhas).toLocaleString("pt-BR")} linhas</p>
            ${erros.length ? `<div class="alert alert-danger py-2 mb-2"><b>${erros.length === 1 ? "Corrija 1 problema" : `Corrija ${erros.length} problemas`} para gerar o arquivo:</b>${lista(erros.map((e) => e.mensagem))}</div>` : '<div class="alert alert-success py-2 mb-2"><i class="fas fa-check mr-1"></i>O arquivo passou nas regras do manual da Receita conferidas pelo Maestria ERP.</div>'}
            ${avisos.length ? `<div class="alert alert-warning py-2 mb-0"><b>Confira antes de enviar:</b>${lista(avisos)}</div>` : ""}`);
        $m.find("#arquivo_finalidade").val(finalidade);
        $m.find(".modal-footer").html(`${cancelar}<button type="button" class="btn btn-primary" id="arquivo_gerar"${erros.length ? " disabled" : ""}>Gerar arquivo</button>`);
    };
    $m.on("change", "#arquivo_finalidade", function () { finalidade = $(this).val(); conferir(); });
    $m.on("click", "#arquivo_gerar", async function () {
        $(this).prop("disabled", true);
        const r = await enviar("POST", urlDe(registro), { finalidade }, "Não foi possível gerar o arquivo");
        if (!r) { $(this).prop("disabled", false); return; }
        $m.modal("hide");
        toastr["success"](escapar(r.message));
        aoMudar();
        baixarDaApi(`${urlDe(registro)}/${r.codigo}`, `ADRCST_${registro.periodo}.zip`);
    });
    conferir();
}

function informarResposta(registro, a, aoMudar) {
    const $m = janela("Resposta do portal da Receita", `Arquivo ${escapar(a.finalidade_nome.toLowerCase())} de ${moeda(a.valor)}`, "");
    $m.find(".modal-body").html(`
        ${a.desatualizado ? '<div class="alert alert-warning py-2">Este arquivo está desatualizado. Se ele já foi enviado, informe a resposta e gere um substituto.</div>' : ""}
        <div class="form-group"><label for="resposta_situacao" class="obrigatorio">Situação do arquivo</label>
            <select id="resposta_situacao" class="form-control">${RESPOSTAS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
        <div class="form-group resposta-recibo"><label for="resposta_recibo">Recibo de entrega</label><input id="resposta_recibo" class="form-control" maxlength="60" autocomplete="off" value="${escapar(a.recibo)}"></div>
        <div class="form-group resposta-protocolo mb-0"><label for="resposta_protocolo" class="obrigatorio">Protocolo do ADRC-ST</label><input id="resposta_protocolo" class="form-control" maxlength="60" autocomplete="off" value="${escapar(a.protocolo)}">
            <div class="ajuda">Vai no SPED Fiscal, na descrição do ajuste do crédito.</div></div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="resposta_gravar">Salvar</button>');
    const $situacao = $m.find("#resposta_situacao").val(a.situacao === "GERADO" ? "VALIDADO" : a.situacao);
    const ajustar = () => {
        $m.find(".resposta-recibo").toggleClass("d-none", $situacao.val() === "GERADO").find("label").toggleClass("obrigatorio", $situacao.val() === "ENVIADO");
        $m.find(".resposta-protocolo").toggleClass("d-none", $situacao.val() !== "VALIDADO");
    };
    $situacao.on("change", ajustar);
    ajustar();
    $m.on("input", "input.is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("click", "#resposta_gravar", async function () {
        const corpo = { situacao: $situacao.val(), recibo: $m.find("#resposta_recibo").val().trim(), protocolo: $m.find("#resposta_protocolo").val().trim() };
        const falta = (corpo.situacao === "ENVIADO" && !corpo.recibo && "#resposta_recibo") || (corpo.situacao === "VALIDADO" && !corpo.protocolo && "#resposta_protocolo");
        if (falta) { $m.find(falta).addClass("is-invalid").trigger("focus"); return; }
        $(this).prop("disabled", true);
        const r = await enviar("PUT", `${urlDe(registro)}/${a.codigo}`, corpo, "Não foi possível gravar a resposta");
        $(this).prop("disabled", false);
        if (!r) return;
        $m.modal("hide");
        toastr["success"](escapar(r.message));
        aoMudar();
    });
}

/** Desenha o card (só do PR). aoMudar recarrega a página depois de gerar ou informar. */
export async function carregarArquivos(registro, { aoMudar }) {
    const $card = $("#card_arquivo").toggleClass("d-none", registro.uf !== "PR");
    if (registro.uf !== "PR") return;
    const r = await api_requisicao("GET", urlDe(registro), null, { silencioso: true });
    if (!r.ok) { $("#lista_arquivos").html(`<p class="text-danger mb-0">Não foi possível carregar os arquivos. ${escapar(r.mensagem || "")}</p>`); return; }
    const { data, aberta, finalidade_sugerida: sugerida } = r.dados;
    const primeiro = !data.length;
    $("#arquivo_acoes").html(aberta ? botao(primeiro ? "Gerar arquivo" : "Gerar outro", "fa-file-alt", 'id="btnGerarArquivo"', { permissao: "apurar", classe: primeiro ? "btn-primary" : "btn-outline-secondary" }) : "");
    $("#lista_arquivos").html(data.map((a) => arquivoHtml(a, registro)).join("") || `<p class="text-muted mb-0">${aberta ? "Nenhum arquivo gerado para este mês." : "O mês foi fechado sem o arquivo: o SPED Fiscal não lança o crédito."}</p>`);
    const achar = (codigo) => data.find((a) => String(a.codigo) === String(codigo));
    $card.off(".arquivo")
        .on("click.arquivo", "#btnGerarArquivo", () => conferirEGerar(registro, { sugerida, aoMudar }))
        .on("click.arquivo", "[data-arquivo-baixar]", function () { baixarDaApi(`${urlDe(registro)}/${$(this).attr("data-arquivo-baixar")}`, `ADRCST_${registro.periodo}.zip`); })
        .on("click.arquivo", "[data-arquivo-resposta]", function () { informarResposta(registro, achar($(this).attr("data-arquivo-resposta")), aoMudar); });
}
