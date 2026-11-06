import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloOrigem, seloCaracteristica, registros } from "./listagem.js";
import { documento } from "../../../helpers/buscas/cliente.js";

/*
 * Prévia do lançamento de crédito na listagem (GET /credito_cliente/:id): valor, cliente com o saldo (gravado e pela
 * soma dos lançamentos), histórico e de onde veio (nota ou baixa), sem sair da grid.
 */

// Mesma marcação das outras prévias (.pd-secao com <h3> e .pd-linha rótulo/valor, em telas.css)
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function origemHtml(d) {
    if (d.nota) {
        const n = d.nota;
        return `${seloOrigem("nota")} <span class="ml-1">Nota ${escapar(n.numero || n.codigo)}${n.serie ? ` série ${escapar(n.serie)}` : ""}${n.emissao ? ` de ${dataBr(n.emissao)}` : ""}${n.existe ? "" : " (nota excluída)"}</span>`;
    }
    if (d.baixas && d.baixas.length) {
        return `${seloOrigem("baixa")}<ul class="mb-0 mt-1 pl-3">${d.baixas.map((x) =>
            `<li><a href="${base()}/financial/receipts/view/${escapar(x.titulo)}">${escapar(x.documento || `Conta a receber ${x.titulo}`)}</a>${x.data_pagamento ? ` · pago em ${dataBr(x.data_pagamento)}` : ""}</li>`).join("")}</ul>`;
    }
    return `${seloOrigem("manual")} <span class="ml-1">Lançado nesta tela</span>`;
}

function desenhar(d) {
    const c = d.cliente_dados || {};
    const origem = d.nota ? "nota" : d.baixas && d.baixas.length ? "baixa" : "manual";
    // O menu "Mais ações" do rodapé usa o registro mesmo quando o lançamento não está na página atual da grid
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), { codigo: d.codigo, cliente: d.cliente, cliente_nome: c.nome, origem });
    const diferenca = Math.abs(Number(c.diferenca) || 0) >= 0.005;
    const tipo = d.tipo === "D" ? "Débito" : "Crédito";
    const corpo = [
        bloco("Lançamento", [
            linha("Valor", `<b class="${d.tipo === "D" ? "text-danger" : "text-success"}">${d.tipo === "D" ? "− " : "+ "}${moeda(d.valor)}</b>`),
            linha("Data", dataBr(d.data)),
            linha("Característica", seloCaracteristica(d.caracteristica)),
            linha("Histórico", escapar(d.historico) || "—"),
        ].join("")),
        bloco("Cliente", [
            linha("Cliente", `<a href="${base()}/general/clients/view/${escapar(c.codigo)}">${escapar(c.codigo)} - ${escapar(c.nome || "")}</a>`),
            linha("CPF/CNPJ", escapar(documento(c.documento))),
            linha("Cidade", escapar(c.cidade || "")),
            linha("Saldo de crédito", `<b class="${c.saldo < 0 ? "text-danger" : ""}">${moeda(c.saldo)}</b>`),
            linha("Crédito liberado", moeda(c.liberado)),
            diferenca ? `<div class="alert alert-warning py-1 px-2 small mt-2 mb-0">O saldo gravado difere da soma dos lançamentos (${moeda(c.saldo_lancamentos)}) em ${moeda(c.diferenca)}. Use "Recalcular saldo do cliente" em Mais ações.</div>` : "",
        ].join("")),
        bloco("Origem", origemHtml(d)),
        d.pode_excluir ? "" : `<div class="text-muted small mt-2"><i class="fas fa-lock mr-1"></i>Não pode ser excluído aqui: ${escapar(d.motivo_bloqueio)}.</div>`,
    ].join("");
    return {
        titulo: `${tipo} de ${moeda(d.valor)}`,
        subtitulo: `Lançamento ${escapar(d.codigo)} · ${dataBr(d.data)}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/financial/client_credits/view/${d.codigo}`,
            rotuloAbrir: "Abrir lançamento",
            editar: linkPermitido(`${base()}/financial/client_credits/edit/${d.codigo}`, "alterar"),
            menu: menuAcoes({ codigo: d.codigo, cliente: d.cliente, cliente_nome: c.nome, origem }),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "creditos_clientes",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/credito_cliente/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
