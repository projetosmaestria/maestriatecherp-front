import { consultarApi } from "../../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { base, escapar, janela, tabela } from "../../../helpers/acoes_registro.js";
import { LIMITES_JUSTIFICATIVA, erroJustificativa } from "./contingencia.js";

/*
 * Operações em lote da Consulta CT-e (471 - Transmissão de NF em Lote, uFrmTransmissaoLoteCTe do desktop), com os CT-e
 * marcados na lista: transmitir, consultar na SEFAZ, recuperar o XML e a relação de divergências em PDF.
 * A API confere tudo antes (GET /consulta_cte/lote/conferir) e a tela executa um CT-e por vez, pela mesma rota da ação
 * individual, mostrando o resultado de cada um. Dá para parar entre um e outro. O lote para sozinho sem permissão ou
 * depois de três CT-e seguidos sem resposta (para não deixar o restante pendente).
 * A transmissão pode ser em contingência, com uma justificativa para todos; se a SEFAZ de contingência não está ativa, o lote para.
 */

const LIMITE = 100;
const FALHAS_SEGUIDAS = 3;

const SITUACAO_SEFAZ = { autorizada: ["success", "Autorizado"], cancelada: ["secondary", "Cancelado"], denegada: ["danger", "Denegado"], nao_consta: ["warning", "Não consta"] };

/** No lote não há confirmação por CT-e: os títulos do original são cancelados depois, pela prévia do substituto. */
const AVISO_SUBSTITUICAO = "Substituição: confira na prévia os títulos do CT-e original";

const OPERACOES = {
    transmitir: {
        titulo: "Transmitir CT-e em lote", botao: "Transmitir", icone: "fa-paper-plane", aviso: "lote-transmitir",
        rota: (id) => `/consulta_cte/${id}/transmitir`, corpo: ($m) => ({
            lote: true, email: $m.find("#lote_email").is(":checked"),
            ...($m.find("#lote_contingencia").is(":checked") ? { contingencia: { justificativa: $m.find("#lote_justificativa").val() } } : {}),
        }),
        sucesso: (d) => ({ cor: "success", texto: "Autorizado", detalhe: [d.contingencia ? `Contingência ${d.contingencia}` : "", d.protocolo ? `Protocolo ${d.protocolo}` : "", d.email ? d.email.erro || `E-mail enviado para ${d.email.enviado_para.join(", ")}` : "", d.substituicao ? AVISO_SUBSTITUICAO : ""].filter(Boolean).join(" · ") }),
    },
    consultar: {
        titulo: "Consultar CT-e na SEFAZ em lote", botao: "Consultar", icone: "fa-sync-alt", aviso: "lote",
        rota: (id) => `/consulta_cte/${id}/consultar_sefaz`, corpo: () => ({}),
        sucesso: (d) => {
            const [cor, texto] = SITUACAO_SEFAZ[d.situacao_sefaz] || ["secondary", "Sem confirmação"];
            const mantidos = (d.titulos_mantidos || []).map((t) => t.codigo);
            return { cor, texto, detalhe: [
                d.motivo || "", d.atualizado ? "Atualizado no Maestria ERP" : "", d.atualizado && d.substituicao && d.situacao === "A" ? AVISO_SUBSTITUICAO : "",
                (d.titulos_excluidos || []).length ? `Títulos excluídos: ${d.titulos_excluidos.join(", ")}` : "",
                mantidos.length ? `Resolva no financeiro os títulos ${mantidos.join(", ")}` : "",
            ].filter(Boolean).join(" · ") };
        },
    },
    recuperar_xml: {
        titulo: "Recuperar XML em lote", botao: "Recuperar", icone: "fa-file-download", aviso: "lote",
        rota: (id) => `/consulta_cte/${id}/recuperar_xml`, corpo: () => ({}),
        sucesso: (d) => ({ cor: d.gravado ? "success" : "secondary", texto: d.gravado ? "Recuperado" : "Já guardado", detalhe: d.gravado ? d.mensagem : "" }),
    },
};

const nomeCte = (x) => (x.numero ? `${x.serie ? `${x.serie}-` : ""}${x.numero}` : `cód. ${x.id}`);
/** Número com o tomador embaixo (uma coluna só, para caber no celular). */
const celulaCte = (x) => `<td><div class="grid-numero text-nowrap">${escapar(nomeCte(x))}</div><div class="grid-subtitulo">${escapar(x.tomador || "")}</div></td>`;
const lista = (itens) => (itens.length > 1 ? `<ul class="mb-0 pl-3">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : escapar(itens[0] || ""));

/** Falha de um CT-e: o texto da API; sem resposta, ele pode ter sido enviado, então o caminho é consultar. */
function falha(r, operacao) {
    const d = r.dados || {};
    const semResposta = r.status === 0 || r.status === 504 || !r.dados;
    if (d.situacao === "P" || (semResposta && operacao === "transmitir")) {
        return { cor: "warning", texto: "Pendente", detalhe: d.message || "Sem resposta do servidor. Consulte na SEFAZ antes de transmitir de novo.", pendente: true, semResposta: semResposta || r.status >= 500 };
    }
    if (d.situacao === "R") return { cor: "danger", texto: "Rejeitado", detalhe: d.message, falhou: true };
    if (d.situacao === "D") return { cor: "danger", texto: "Denegado", detalhe: d.message, falhou: true };
    return { cor: "danger", texto: "Não feito", detalhe: d.message || "Sem resposta do servidor.", falhou: true, semResposta: semResposta || [502, 503].includes(r.status) };
}

export function criarLote({ marcados, aoTerminar }) {
    let rodando = false;
    let parar = false;
    window.addEventListener("beforeunload", (e) => { if (rodando) { e.preventDefault(); e.returnValue = ""; } });

    function negado(aviso) {
        const texto = avisoPermissao(aviso);
        if (texto) Swal.fire({ icon: "error", title: "Acesso Negado", html: texto });
        return Boolean(texto);
    }

    async function abrir(operacao) {
        if (negado(operacao === "divergencias" ? "lote-divergencias" : OPERACOES[operacao].aviso)) return;
        const ids = marcados();
        if (!ids.length) { toastr["info"]("Marque na lista os CT-e da operação."); return; }
        if (ids.length > LIMITE) { toastr["warning"](`São no máximo ${LIMITE} CT-e por vez (${ids.length} marcados).`); return; }
        if (operacao === "divergencias") { window.open(`${base()}/general/cte_consultation/divergencias?ids=${ids.join(",")}`, "_blank", "noopener"); return; }

        const op = OPERACOES[operacao];
        const $m = janela(op.titulo, `${ids.length} CT-e ${ids.length === 1 ? "marcado" : "marcados"}`, "modal-lg");
        $m.addClass("lote-cte");
        // Durante a execução a janela não fecha: o botão "Parar" termina o CT-e atual e encerra
        $m.on("hide.bs.modal", (e) => { if (rodando) { e.preventDefault(); toastr["info"]('Use "Parar" para encerrar o lote.'); } });
        const r = await consultarApi("/consulta_cte/lote/conferir", { ids: ids.join(","), operacao });
        if (!r.ok) { $m.modal("hide"); avisarErroApi(r, op.titulo); return; }
        mostrarConferencia($m, operacao, r.dados);
    }

    function mostrarConferencia($m, operacao, d) {
        const op = OPERACOES[operacao];
        const prontos = d.itens.filter((x) => x.pronto);
        const pendentes = d.itens.filter((x) => !x.pronto);
        const homologacao = prontos.length - d.producao;
        const ambiente = operacao !== "transmitir" || !prontos.length ? "" : `<p class="mb-2">${[
            d.producao ? `<b>${d.producao}</b> em <b>produção</b>` : "", homologacao ? `<b>${homologacao}</b> em <b>homologação</b> (sem valor fiscal)` : "",
        ].filter(Boolean).join(" e ")}.</p>`;
        const email = operacao === "transmitir" && d.producao ? `<div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="lote_email" checked><label class="custom-control-label" for="lote_email">Enviar o CT-e por e-mail ao tomador depois de autorizar</label>
            <div class="small text-muted">Só nas empresas com o envio automático ligado em Parâmetros da empresa.</div></div>` : "";
        const contingencia = operacao === "transmitir" && prontos.length ? `<div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="lote_contingencia"><label class="custom-control-label" for="lote_contingencia">Transmitir em contingência</label>
            <div class="small text-muted">Só com a SEFAZ do estado parada e a contingência ativada por ela.</div></div>
            <div class="form-group d-none" id="lote_justificativa_grupo"><label for="lote_justificativa" class="obrigatorio">Justificativa da contingência</label>
            <textarea class="form-control" id="lote_justificativa" rows="2" maxlength="${LIMITES_JUSTIFICATIVA.max}" placeholder="A mesma para todos (${LIMITES_JUSTIFICATIVA.min} a ${LIMITES_JUSTIFICATIVA.max} caracteres)"></textarea>
            <div class="invalid-feedback"></div></div>` : "";
        $m.find(".modal-body").html(`
            <p class="mb-2">${prontos.length ? `<b>${prontos.length}</b> ${prontos.length === 1 ? "CT-e pronto" : "CT-e prontos"}${pendentes.length ? ` e <b>${pendentes.length}</b> que ${pendentes.length === 1 ? "fica" : "ficam"} de fora` : ""}.` : "Nenhum dos CT-e marcados pode entrar nesta operação."}</p>
            ${ambiente}${email}${contingencia}
            ${pendentes.length ? `<h6 class="mt-3">Ficam de fora</h6>${tabela([["CT-e"], ["Motivo"]], pendentes.map((x) => `<tr>${celulaCte(x)}<td class="small">${lista(x.pendencias)}</td></tr>`), "")}` : ""}`);
        if (!prontos.length) return;
        const $just = $m.find("#lote_justificativa");
        $m.find("#lote_contingencia").on("change", function () { $m.find("#lote_justificativa_grupo").toggleClass("d-none", !this.checked); if (this.checked) $just.trigger("focus"); });
        $just.on("input", () => $just.removeClass("is-invalid"));
        $(`<button type="button" class="btn btn-primary btn-executar-lote"><i class="fas ${op.icone} mr-1"></i>${op.botao} ${prontos.length} CT-e</button>`)
            .appendTo($m.find(".modal-footer")).on("click", () => {
                const erro = $m.find("#lote_contingencia").is(":checked") ? erroJustificativa($just.val()) : undefined;
                if (erro) { $just.addClass("is-invalid").trigger("focus").next(".invalid-feedback").text(erro); return; }
                executar($m, operacao, prontos);
            });
    }

    async function executar($m, operacao, itens) {
        const op = OPERACOES[operacao];
        const corpo = op.corpo($m);
        const resultados = [];
        let seguidas = 0;
        let motivoParada = "";
        rodando = true;
        parar = false;
        $m.find(".btn-executar-lote").remove();
        $m.find('[data-dismiss="modal"]').prop("disabled", true);
        const $parar = $('<button type="button" class="btn btn-outline-danger"><i class="fas fa-stop mr-1"></i>Parar</button>').appendTo($m.find(".modal-footer"));
        $parar.on("click", () => { parar = true; $parar.prop("disabled", true).text("Parando…"); });
        $m.find(".modal-body").html(`<div class="progress mb-2"><div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${itens.length}"></div></div>
            <p class="small mb-2" id="lote_resumo" aria-live="polite"></p><div id="lote_lista"></div>`);

        const desenhar = (atual) => {
            const com = (f) => resultados.filter(f).length;
            const falhas = com((x) => x.r.falhou);
            const pendentes = com((x) => x.r.pendente);
            const feitos = resultados.length - falhas - pendentes;
            $m.find(".progress-bar").css("width", `${(resultados.length / itens.length) * 100}%`).attr("aria-valuenow", resultados.length);
            $m.find("#lote_resumo").text([
                `${resultados.length} de ${itens.length}`, `${feitos} ${operacao === "transmitir" ? "autorizado" : "concluído"}${feitos === 1 ? "" : "s"}`,
                falhas ? `${falhas} com falha` : "", pendentes ? `${pendentes} pendente${pendentes === 1 ? "" : "s"}` : "", atual ? `agora: ${nomeCte(atual)}` : "",
            ].filter(Boolean).join(" · "));
            $m.find("#lote_lista").html(tabela([["CT-e"], ["Resultado"]], resultados.map(({ item, r, dacte }) => `<tr>${celulaCte(item)}
                <td><span class="badge badge-${r.cor}">${escapar(r.texto)}</span>${dacte ? ` <a ${linkPermitido(`${base()}/general/cte_consultation/dacte/${item.id}`, "dacte")} target="_blank" rel="noopener" class="small ml-1">DACTE</a>` : ""}
                ${r.detalhe ? `<div class="small text-muted">${escapar(r.detalhe)}</div>` : ""}</td></tr>`), ""));
        };

        try {
            for (const item of itens) {
                if (parar) { motivoParada = "Você parou o lote."; break; }
                desenhar(item);
                const r = await api_requisicao("POST", op.rota(item.id), corpo, { silencioso: true });
                if (r.status === 401) { motivoParada = "Sua sessão expirou: entre de novo para continuar."; break; }
                if (r.status === 403) { motivoParada = "A permissão para esta operação foi retirada."; break; }
                if ((r.dados || {}).codigo === "svc_indisponivel") { motivoParada = r.dados.message; break; }
                const resultado = r.ok ? op.sucesso(r.dados || {}) : falha(r, operacao);
                resultados.push({ item, r: resultado, dacte: r.ok && operacao === "transmitir" });
                seguidas = resultado.semResposta ? seguidas + 1 : 0;
                if (seguidas >= FALHAS_SEGUIDAS && resultados.length < itens.length) {
                    motivoParada = `O lote parou depois de ${FALHAS_SEGUIDAS} CT-e seguidos sem resposta. Aguarde alguns minutos.`;
                    break;
                }
            }
        } finally {
            rodando = false;
            desenhar(null);
            $parar.remove();
            $m.find('[data-dismiss="modal"]').prop("disabled", false);
        }
        const faltaram = itens.slice(resultados.length);
        if (faltaram.length) {
            $m.find("#lote_resumo").after(`<div class="alert alert-warning py-2">${escapar(motivoParada)} ${faltaram.length === 1 ? "Não foi processado" : "Não foram processados"}: ${escapar(faltaram.map(nomeCte).join(", "))}.</div>`);
        }
        aoTerminar(resultados.map((x) => x.item.id));
    }

    return { abrir };
}
