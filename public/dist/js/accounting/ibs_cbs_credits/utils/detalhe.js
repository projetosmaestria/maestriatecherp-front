import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { htmlRecolhimentos } from "../../cbs_payments/utils/recolhimentos.js";
import { registros, seloSituacao, numeroDocumento, chaveFormatada, periodoBr } from "./listagem.js";

/* Prévia do documento (GET /credito_ibscbs/:id): avisos, conta do crédito, o que o fisco informou e itens do XML. */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const seTem = (rotulo, v) => (v ? linha(rotulo, moeda(v)) : "");

function htmlConta(d) {
    if (d.origem_xml === "SEM_XML") return "";
    return [
        linha(`${d.tributo} destacada no XML`.replace("IBS destacada", "IBS destacado"), moeda(d.destacado)),
        d.presumido ? linha("Crédito presumido", `+ ${moeda(d.presumido)}`) : "",
        d.sem_direito ? linha("Sem direito a crédito", `− ${moeda(d.sem_direito)}`) : "", d.estorno ? linha("Devoluções e notas de crédito", `− ${moeda(d.estorno)}`) : "",
        linha("<strong>Crédito esperado</strong>", `<strong>${moeda(d.esperado)}</strong>`),
        d.sem_direito_manual ? `<p class="small text-muted mb-0 mt-1">Marcado sem direito${d.sem_direito_por ? ` por ${escapar(d.sem_direito_por)}` : ""}${d.sem_direito_em ? ` em ${dataBr(d.sem_direito_em)}` : ""}: ${escapar(d.sem_direito_motivo)}</p>` : "",
    ].join("");
}

function htmlOficial(d) {
    if (!d.oficial.length) return '<p class="small text-muted mb-0">Nada informado para esta nota até agora.</p>';
    if (d.tributo === "IBS") {
        // Extrato: cada linha é um lançamento; a posição é a soma
        return [
            linha("Apropriado", moeda(d.apropriado)), linha("A apropriar", moeda(d.a_apropriar)), linha("Saldo disponível", moeda(d.saldo)), seTem("Utilizado", d.utilizado),
            '<h4 class="h6 mt-2 mb-1">Lançamentos</h4>',
            ...d.oficial.map((o) => linha(`${dataBr(o.atualizacao)}<br><small class="text-muted">${escapar(o.historico)}</small>`,
                [["a apropriar", o.a_apropriar], ["disponível", o.saldo], ["utilizado", o.utilizado]].filter(([, v]) => v).map(([r, v]) => `${moeda(v)} <small class="text-muted">${r}</small>`).join("<br>"))),
        ].join("");
    }
    return d.oficial.map((o) => `<div class="mb-2">${[
        linha("Período de apuração", `${periodoBr(o.periodo)}${o.origem && o.origem !== "Normal" ? `<br><small class="text-muted">${escapar(o.origem)}</small>` : ""}`), linha("Apurado", moeda(o.apurado)), linha("Apropriado", moeda(o.apropriado)), linha("A apropriar", moeda(o.a_apropriar)),
        linha("Saldo disponível", moeda(o.saldo)), seTem("Utilizado", o.utilizado), seTem("Pedido de ressarcimento", o.ressarcimento), seTem("Inapropriável", o.inapropriavel), seTem("Suspenso", o.suspenso), seTem("Prescrito", o.prescrito), seTem("Excedente não processado", o.excedente),
        linha("Atualizado em", dataBr(o.atualizacao) || "—"),
    ].join("")}</div>`).join("");
}

const htmlItens = (d) => d.itens.map((i) => linha(
    `<span class="pd-produto">${escapar(`${i.item}. ${i.descricao}`)}</span><br><small class="text-muted">CST ${escapar(i.cst || "—")} · classificação ${escapar(i.classificacao || "—")} · base ${moeda(i.base)} · ${i.aliquota.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%</small>${i.motivo ? `<br><small class="text-danger">${escapar(i.motivo)}</small>` : ""}`,
    moeda(i.tributo),
)).join("");

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    return {
        titulo: escapar(d.emitente || "Fornecedor sem cadastro"),
        subtitulo: `${seloSituacao(d)} <span class="ml-1">${escapar(d.emitente_doc)}</span>`,
        corpo: [
            d.avisos.map((a) => `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle mr-1"></i>${escapar(a)}</div>`).join(""),
            bloco("Cálculo do crédito", htmlConta(d)),
            bloco(d.tributo === "IBS" ? "Informado pelo Comitê Gestor" : "Informado pela Receita", htmlOficial(d)),
            bloco("Recolhimentos", htmlRecolhimentos(d.recolhimentos, d.chave)),
            bloco("Devoluções e notas de crédito", d.estornos.map((e) => linha(`${escapar(e.finalidade || "Nota")} ${escapar(numeroDocumento(e))}<br><small class="text-muted">${dataBr(e.emissao)}</small>`, moeda(e.valor))).join("")),
            bloco("Documento", [
                linha("Número", escapar(`${d.modelo_rotulo} ${numeroDocumento(d)}`)), linha("Emissão", dataBr(d.emissao)), d.entrada ? linha("Entrada", dataBr(d.entrada)) : "", linha("Valor", moeda(d.valor)),
                d.empresa_nome ? linha("Empresa", escapar(d.empresa_nome)) : "", d.regime_rotulo ? linha("Regime do fornecedor", escapar(d.regime_rotulo)) : "", d.finalidade_rotulo ? linha("Finalidade", escapar(d.finalidade_rotulo)) : "",
                linha("Origem do XML", escapar(d.origem_xml_rotulo)), d.chave ? linha("Chave", `<span class="text-monospace small">${escapar(chaveFormatada(d.chave))}</span>`) : "",
            ].join("")),
            bloco("Itens do XML", htmlItens(d)),
        ].join(""),
        rodape: `${d.nota ? `<a href="${base()}/financial/billings/view/${d.nota}" class="btn btn-primary"><i class="fas fa-file-invoice mr-1"></i>Abrir a nota</a>` : ""}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(d)}</div>
            </div>`,
    };
}

export function criarPrevia({ tributo }) {
    return criarPainelDetalhe({
        chave: "creditos_ibscbs",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/credito_ibscbs/${id}?tributo=${tributo()}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
