import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base, tabela } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, registros } from "./listagem.js";

/* Prévia do desconto na listagem (GET /desconto_duplicata/:id): valores, conta, fornecedor, títulos e pagamentos gerados. */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    registros.set(String(d.codigo), d);
    const r = d.resumo;
    return {
        titulo: `Desconto nº ${d.codigo}`,
        subtitulo: `${escapar(d.conta_nome || "")} · ${moeda(d.valor_dinheiro)}`,
        corpo: [
            `<div class="pd-indicadores mb-2">
                <div class="pd-indicador"><small>Duplicatas</small><strong>${moeda(r.duplicatas)}</strong><small>${r.quantidade} título(s)</small></div>
                <div class="pd-indicador"><small>Juros e encargos</small><strong>${moeda(r.encargos)}</strong><small>prazo médio ${r.prazo_medio.toLocaleString("pt-BR")} dias</small></div>
                <div class="pd-indicador"><small>Dinheiro</small><strong>${moeda(d.valor_dinheiro)}</strong></div>
            </div>`,
            r.cancelados ? `<div class="alert alert-secondary py-1 px-2 small">${r.cancelados} título(s) com o desconto cancelado.</div>` : "",
            d.situacao === "A" && r.sem_juros ? `<div class="alert alert-warning py-1 px-2 small">${r.sem_juros} título(s) sem valor de juros.</div>` : "",
            bloco("Desconto", [
                linha("Situação", seloSituacao(d)), linha("Data do desconto", dataBr(d.data_desconto)), linha("Efetivação", dataBr(d.data_efetivacao)),
                linha("Cadastro", dataBr(d.data_cadastro)), linha("Empresa", escapar(`${d.filial} - ${d.empresa_nome || ""}`)), linha("Histórico", escapar(d.historico)),
            ].join("")),
            bloco("Conta e fornecedor", [
                linha("Conta", escapar(`${d.conta} - ${d.conta_nome || ""}`)), linha("Banco", escapar(d.banco_nome)),
                d.fornecedor ? linha("Fornecedor", `<a href="${base()}/general/providers/view/${d.fornecedor}">${escapar(`${d.fornecedor} - ${d.fornecedor_nome || ""}`)}</a>`) : "",
            ].join("")),
            bloco("Valores", [linha("Juros", moeda(r.juros)), d.valor_iof ? linha("IOF", moeda(d.valor_iof)) : "", d.valor_contrato ? linha("Contrato", moeda(d.valor_contrato)) : "",
                d.valor_documento ? linha("Documento", moeda(d.valor_documento)) : ""].join("")),
            bloco("Títulos", tabela([["Título"], ["Vencimento"], ["Valor", true], ["Juros", true]], d.titulos.slice(0, 30).map((x) => `<tr class="${x.data_cancel ? "text-muted" : ""}">
                <td><a href="${base()}/financial/receipts/view/${x.codigo}" target="_blank" rel="noopener">${escapar(x.documento || x.codigo)}</a><div class="grid-subtitulo">${escapar(x.cliente_nome || "")}${x.data_cancel ? ` · cancelado em ${dataBr(x.data_cancel)}` : ""}</div></td>
                <td class="text-nowrap">${dataBr(x.vencimento)}</td><td class="text-right">${moeda(x.valor)}</td><td class="text-right">${moeda(x.valor_juros)}</td></tr>`), "Sem títulos.")
                + (d.titulos.length > 30 ? `<div class="grid-subtitulo">… e mais ${d.titulos.length - 30} título(s): abra o desconto.</div>` : "")),
            d.pagamentos.length ? bloco("Pagamentos gerados", d.pagamentos.map((p) => linha(p.tipo, `${p.existe ? `<a href="${base()}/financial/payments/view/${p.codigo}" target="_blank" rel="noopener">${p.codigo}</a>` : p.codigo} · ${moeda(p.valor)}`)).join("")) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/bill_discounts/view/${d.codigo}`, rotuloAbrir: "Abrir desconto",
            editar: d.pode.alterar ? linkPermitido(`${base()}/financial/bill_discounts/edit/${d.codigo}`, "alterar") : null,
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "descontos_duplicatas",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/desconto_duplicata/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
