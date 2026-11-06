import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { menuAcoes } from "./acoes.js";
import { seloOrigem, registros, textoMoeda } from "./listagem.js";

/*
 * Prévia do lançamento de crédito do fornecedor na listagem (GET /credito_fornecedor/:id): valor, fornecedor com o
 * saldo (gravado e pela soma dos lançamentos), histórico e de onde veio (baixa de pagamento ou nota), sem sair da grid.
 */

// Mesma marcação das outras prévias (.pd-secao com <h3> e .pd-linha rótulo/valor, em telas.css)
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export function origemHtml(d, { completo = false } = {}) {
    if (d.baixas && d.baixas.length) {
        return `${seloOrigem("baixa")}${completo ? ` <span class="ml-1">${d.tipo === "D" ? "Usado" : "Gerado"} na baixa de:</span>` : ""}<ul class="mb-0 mt-1 pl-3">${d.baixas.map((x) =>
            `<li><a href="${base()}/financial/payments/view/${escapar(x.titulo)}">${escapar(x.documento || `Conta a pagar ${x.titulo}`)}</a>${x.data_pagamento ? ` · pago em ${dataBr(x.data_pagamento)}` : ""}${completo ? ` · baixa ${escapar(x.cod_baixa)}` : ""}${x.existe ? "" : " (conta a pagar excluída)"}</li>`).join("")}</ul>`;
    }
    if (d.origem === "nota") return `${seloOrigem("nota")} <span class="ml-1">Gerado por uma nota fiscal (veja o número no histórico).</span>`;
    return `${seloOrigem("manual")} <span class="ml-1">${completo ? "Lançado à mão (nesta tela ou no SAX desktop) ou por uma rotina sem vínculo com a baixa." : "Manual ou sem vínculo"}</span>`;
}

function desenhar(d) {
    const f = d.fornecedor_dados || {};
    // O menu "Mais ações" do rodapé usa o registro mesmo quando o lançamento não está na página atual da grid
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), { codigo: d.codigo, fornecedor: d.fornecedor, fornecedor_nome: f.nome, origem: d.origem });
    const diferenca = Math.abs(Number(f.diferenca) || 0) >= 0.005;
    const tipo = d.tipo === "D" ? "Débito" : "Crédito";
    const corpo = [
        bloco("Lançamento", [
            linha("Valor", `<b class="${d.tipo === "D" ? "text-danger" : "text-success"}">${d.tipo === "D" ? "− " : "+ "}${moeda(d.valor)}</b>`),
            linha("Data", dataBr(d.data)),
            d.moeda ? linha("Moeda", escapar(textoMoeda(d.moeda))) : "",
            linha("Histórico", escapar(d.historico) || "—"),
        ].join("")),
        bloco("Fornecedor", [
            linha("Fornecedor", `<a href="${base()}/general/providers/view/${escapar(f.codigo)}">${escapar(f.codigo)} - ${escapar(f.nome || "")}</a>`),
            f.fantasia && f.fantasia !== f.nome ? linha("Nome fantasia", escapar(f.fantasia)) : "",
            linha("CNPJ/CPF", escapar(documento(f.documento))),
            linha("Cidade", escapar(f.cidade || "")),
            linha("Saldo de crédito", `<b class="${f.saldo < 0 ? "text-danger" : ""}">${moeda(f.saldo)}</b>`),
            diferenca ? `<div class="alert alert-warning py-1 px-2 small mt-2 mb-0">O saldo gravado difere da soma dos lançamentos (${moeda(f.saldo_lancamentos)}) em ${moeda(f.diferenca)}. Use "Recalcular saldo do fornecedor" em Mais ações.</div>` : "",
        ].join("")),
        bloco("Origem", origemHtml(d)),
        d.pode_excluir ? "" : `<div class="text-muted small mt-2"><i class="fas fa-lock mr-1"></i>Não pode ser excluído aqui: ${escapar(d.motivo_bloqueio)}.</div>`,
    ].join("");
    return {
        titulo: `${tipo} de ${moeda(d.valor)}`,
        subtitulo: `Lançamento ${escapar(d.codigo)} · ${dataBr(d.data)}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/financial/provider_credits/view/${d.codigo}`,
            rotuloAbrir: "Abrir lançamento",
            editar: linkPermitido(`${base()}/financial/provider_credits/edit/${d.codigo}`, "alterar"),
            menu: menuAcoes({ codigo: d.codigo, fornecedor: d.fornecedor, fornecedor_nome: f.nome, origem: d.origem }),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "creditos_fornecedores",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/credito_fornecedor/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
