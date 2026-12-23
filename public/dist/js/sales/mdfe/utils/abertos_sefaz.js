import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { base, cartao, dataBr, escapar } from "../../../helpers/acoes_registro.js";
import { ambienteHtml, aviso, chaveFormatada, janelaEnvio } from "./transmissao.js";
import { mensagemApi } from "./eventos.js";
import { haDias } from "./abertos.js";

/*
 * "MDF-e em aberto na SEFAZ" (GET /mdfe/abertos_sefaz): o que a SEFAZ tem autorizado e não encerrado para a empresa, inclusive
 * o que foi emitido em outro sistema. Cada um leva ao que resolve: encerrar, consultar na SEFAZ (quando a situação no Maestria ERP é
 * outra) ou encerrar por XML (quando não está no Maestria ERP). Só há uma janela por vez: a ação fecha esta, que volta atualizada.
 */

const TITULO = "MDF-e em aberto na SEFAZ";
const botao = (classe, acao, icone, texto, id = "") => `<button type="button" class="btn btn-sm ${classe}" data-acao-aberto="${acao}" data-codigo="${escapar(id)}"><i class="fas ${icone} mr-1"></i>${texto}</button>`;

/** O que explicar e oferecer em cada caso: { selo, texto, botoes }. */
function caso(m) {
    if (m.sem_acesso) return { selo: ["secondary", "Outra empresa"], texto: "Está em uma empresa que você não acessa. Peça o encerramento a um supervisor.", botoes: "" };
    if (!m.no_sax) return { selo: ["warning", "Não está no Maestria ERP"], texto: "Emitido em outro sistema. Para encerrar, use o arquivo XML autorizado.", botoes: botao("btn-outline-primary", "encerrar_xml", "fa-file-code", "Encerrar por XML") };
    if (m.pode_encerrar) return { selo: ["success", m.situacao_nome || "Autorizado"], texto: "", botoes: botao("btn-primary", "encerrar", "fa-flag-checkered", "Encerrar", m.id) };
    return {
        selo: ["danger", `${m.situacao_nome || "Situação diferente"} no Maestria ERP`],
        texto: 'A situação no Maestria ERP é diferente da SEFAZ. Use "Consultar na SEFAZ" para acertar e depois encerre.',
        botoes: m.pode_consultar ? botao("btn-primary", "consultar", "fa-sync-alt", "Consultar na SEFAZ", m.id) : "",
    };
}

function itemHtml(m) {
    const c = caso(m);
    const titulo = `${m.serie ? `Série ${escapar(m.serie)} ` : ""}nº ${escapar(m.numero)}`;
    const percurso = [m.uf_carregamento, m.uf_descarregamento].filter(Boolean).join(" › ");
    const detalhes = [m.data_emissao ? `Emitido em ${dataBr(m.data_emissao)}${haDias(m.dias) ? ` (${haDias(m.dias)})` : ""}` : "", m.placa ? `placa ${m.placa}` : "", percurso].filter(Boolean).join(" · ");
    return cartao(
        `<div><span class="grid-titulo">${m.id && !m.sem_acesso ? `<a href="${base()}/sales/mdfe/view/${encodeURIComponent(m.id)}" target="_blank" rel="noopener">${titulo}</a>` : titulo}</span></div><span class="badge badge-${c.selo[0]} align-self-start">${escapar(c.selo[1])}</span>`,
        `${detalhes ? `<div class="small">${escapar(detalhes)}</div>` : ""}
        <div class="small text-muted text-monospace text-break">${escapar(chaveFormatada(m.chave))}</div>
        ${m.protocolo ? `<div class="small text-muted">Protocolo ${escapar(m.protocolo)}</div>` : ""}
        ${c.texto ? `<div class="small mt-1">${escapar(c.texto)}</div>` : ""}
        ${c.botoes ? `<div class="mt-2">${c.botoes}</div>` : ""}`,
    );
}

function resultadoHtml(d) {
    const mdfes = Array.isArray(d.mdfes) ? d.mdfes : [];
    const simulado = d.simulado ? '<p class="small text-muted">Simulação: a SEFAZ não foi consultada.</p>' : "";
    if (!mdfes.length) return `${ambienteHtml(d.ambiente)}${simulado}${aviso("alert-success", "fa-check-circle", "Nenhum MDF-e em aberto", escapar(d.mensagem || ""))}`;
    return `${ambienteHtml(d.ambiente)}${simulado}<p class="mb-2"><b>${mdfes.length} MDF-e em aberto.</b> Encerre os que já terminaram a viagem.</p>${mdfes.map(itemHtml).join("")}`;
}

/**
 * `empresas`: [{ valor, texto }] do usuário; `filial`: a escolhida; `acoes`: { encerrar, consultarSefaz, encerrarXml }, que
 * recebem { aoFechar } para voltar a esta janela.
 */
export function abrirAbertosSefaz({ empresas, filial = "", acoes }) {
    const j = janelaEnvio(TITULO);
    if (!j) return;
    const escolhida = filial || (empresas.length === 1 ? empresas[0].valor : "");
    j.subtitulo("Autorizados e ainda não encerrados, inclusive os emitidos em outro sistema");
    j.$corpo.html(`
        <div class="form-group">
            <label for="as_filial" class="obrigatorio">Empresa</label>
            <select id="as_filial" class="custom-select">
                ${empresas.length === 1 ? "" : '<option value="">Selecione a empresa</option>'}
                ${empresas.map((e) => `<option value="${escapar(e.valor)}"${String(e.valor) === String(escolhida) ? " selected" : ""}>${escapar(e.texto)}</option>`).join("")}
            </select>
        </div>
        <div class="as-resultado" aria-live="polite"></div>`);
    const $filial = j.$corpo.find("#as_filial");
    const $resultado = j.$corpo.find(".as-resultado");
    let vez = 0;

    async function consultar() {
        const minha = ++vez;
        const valor = $filial.val();
        if (!valor) { $resultado.html('<p class="text-muted mb-0">Escolha a empresa para consultar a SEFAZ.</p>'); return; }
        $resultado.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Consultando na SEFAZ…</div>');
        const r = await api_requisicao("GET", `/mdfe/abertos_sefaz?filial=${encodeURIComponent(valor)}`, null, { silencioso: true });
        if (minha !== vez || !$resultado[0].isConnected) return;
        if (r.status === 401) { $resultado.empty(); avisarErroApi(r, TITULO); return; }
        if (!r.ok) {
            $resultado.html(aviso("alert-warning", "fa-exclamation-triangle", "Não foi possível consultar",
                `<div>${escapar(mensagemApi(r) || "O servidor não respondeu. Tente de novo em instantes.")}</div><button type="button" class="btn btn-sm btn-light border mt-2 as-repetir"><i class="fas fa-redo mr-1"></i>Tentar de novo</button>`));
            return;
        }
        $resultado.html(resultadoHtml(r.dados));
    }

    $filial.on("change", consultar);
    j.$corpo.on("click", ".as-repetir", consultar);
    j.$corpo.on("click", "[data-acao-aberto]", function () {
        const acao = $(this).attr("data-acao-aberto");
        const id = $(this).attr("data-codigo");
        const aoFechar = () => abrirAbertosSefaz({ empresas, filial: $filial.val(), acoes });
        j.seguir(() => {
            if (acao === "encerrar") acoes.encerrar(id, { aoFechar });
            else if (acao === "consultar") acoes.consultarSefaz(id, { aoFechar });
            else acoes.encerrarXml({ aoFechar });
        });
    });
    consultar();
}
