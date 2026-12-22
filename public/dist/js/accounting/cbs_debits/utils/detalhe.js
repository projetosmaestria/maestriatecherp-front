import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { htmlRecolhidoCliente, htmlRecolhimentos } from "../../cbs_payments/utils/recolhimentos.js";
import { registros, seloSituacao, selosValores, numeroDocumento, chaveFormatada, periodoBr, nomeDestinatario } from "./listagem.js";

/* Prévia do documento (GET /debito_cbs/:id): avisos, a conferência, o que a Receita informou e o histórico das mudanças. */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const seTem = (rotulo, v) => (v ? linha(rotulo, moeda(v)) : "");
const origem = (o) => (o.origem ? `<br><small class="text-muted">${escapar(o.origem_rotulo)}</small>` : "");

function htmlConferencia(d) {
    if (d.origem_linha === "RECEITA") return linha("Documento no Maestria ERP", "Não encontrado");
    return [
        linha("CBS destacada no XML", d.origem_xml === "SEM_XML" ? "—" : moeda(d.destacado)),
        d.sax !== null && d.sax !== undefined ? linha("CBS nos itens do Maestria ERP", moeda(d.sax)) : "",
        linha("Apurado pela Receita", d.informado ? moeda(d.apurado) : "—"),
        d.informado && d.origem_xml !== "SEM_XML" ? linha("<strong>Diferença</strong>", `<strong>${moeda(d.diferenca)}</strong>`) : "",
        d.justificado ? `<p class="small text-muted mb-0 mt-1"><i class="fas fa-comment-dots mr-1"></i>Justificada${d.justificado_por ? ` por ${escapar(d.justificado_por)}` : ""}${d.justificado_em ? ` em ${dataBr(d.justificado_em)}` : ""}: ${escapar(d.justificativa)}</p>` : "",
        d.justificativa_anterior ? `<p class="small text-muted mb-0 mt-1">Havia uma justificativa para "${escapar(d.justificativa_anterior.situacao)}", mas a situação mudou: ${escapar(d.justificativa_anterior.texto)}</p>` : "",
    ].join("");
}

function htmlReceita(d) {
    if (!d.oficial.length) return '<p class="small text-muted mb-0">Nada informado para este documento até agora.</p>';
    return `${d.oficial.map((o) => `<div class="mb-2">${[
        linha("Período de apuração", `${periodoBr(o.periodo)}${origem(o)}`), linha("Apurado", moeda(o.apurado)), seTem("Extinto (pago ou compensado)", o.extinto), seTem("Suspenso", o.suspenso),
        seTem("Inexigível", o.inexigivel), seTem("Pagamento antecipado", o.pgto_antecipado), seTem("Excedente não processado", o.excedente),
        linha("<strong>Saldo devedor</strong>", `<strong>${moeda(o.saldo)}</strong>`), linha("Atualizado em", dataBr(o.atualizacao) || "—"),
    ].join("")}</div>`).join("")}<p class="small text-muted mb-0">Valores segundo a Receita. Confira com o contador antes de pagar.</p>`;
}

const htmlHistorico = (d) => (d.historico.length > 1 ? d.historico.map((h) => linha(
    `${dataBr(h.atualizacao || h.gravado_em)}${origem(h)}`,
    `${moeda(h.saldo)} <small class="text-muted">saldo</small>${h.extinto ? `<br>${moeda(h.extinto)} <small class="text-muted">extinto</small>` : ""}${h.suspenso ? `<br>${moeda(h.suspenso)} <small class="text-muted">suspenso</small>` : ""}`,
)).join("") : "");

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    return {
        titulo: escapar(nomeDestinatario(d)),
        subtitulo: `${seloSituacao(d)}${selosValores(d)} <span class="ml-1">${escapar(d.destinatario_doc)}</span>`,
        corpo: [
            d.avisos.map((a) => `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle mr-1"></i>${escapar(a)}</div>`).join(""),
            bloco("Conferência", htmlConferencia(d)),
            bloco("Recolhido pelo cliente", htmlRecolhidoCliente(registros.get(String(d.id)), d.chave) || htmlRecolhimentos(d.recolhimentos, d.chave)),
            bloco("Informado pela Receita", htmlReceita(d)),
            bloco("Mudanças informadas pela Receita", htmlHistorico(d)),
            bloco("Documento", [
                linha("Número", escapar(`${d.modelo_rotulo} ${numeroDocumento(d)}`)), linha("Emissão", dataBr(d.emissao) || "—"), d.origem_linha === "RECEITA" ? "" : linha("Valor", moeda(d.valor)),
                d.empresa_nome ? linha("Empresa", escapar(d.empresa_nome)) : "", d.finalidade_rotulo ? linha("Finalidade", escapar(d.finalidade_rotulo)) : "",
                d.cancelado ? linha("Situação no Maestria ERP", "Cancelado") : "", linha("Origem do XML", escapar(d.origem_xml_rotulo)),
                d.chave ? linha("Chave", `<span class="text-monospace small">${escapar(chaveFormatada(d.chave))}</span>`) : "",
            ].join("")),
        ].join(""),
        rodape: `${d.nota ? `<a href="${base()}/financial/billings/view/${d.nota}" class="btn btn-primary"><i class="fas fa-file-invoice mr-1"></i>Abrir a nota</a>` : ""}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(d)}</div>
            </div>`,
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "debitos_cbs",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/debito_cbs/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
