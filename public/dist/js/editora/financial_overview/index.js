import { iniciarRelatorio, tabelaDe, quadros } from "../relatorio.js";
import { preencherSelect } from "../listagem.js";
import { contar, inicioDoMes, hoje, opcoesDe } from "../comum.js";
import { comSelect2 } from "../../helpers/mala_direta/comum.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Editora > Relatórios > Panorama financeiro (SAX desktop: u_relatorioPanoramaContratos.pas). As colunas são as mesmas do
 * PDF (app/Controllers/Editora/Financial_overview.php).
 */

const RESUMO = [["Grupo", "nome"], ["Contratos", "contratos", "inteiro"], ["Contratado", "contratado", "valor"], ["Notas", "notas", "inteiro"], ["Faturado", "faturado", "valor"], ["Títulos", "titulos", "inteiro"], ["Recebido", "recebido", "valor"]];
const LISTAS = {
    lista_contratos: ["Contratos", [["Contrato", "codigo", "inteiro"], ["Cadastro", "data_cadastro", "data"], ["Situação", "situacao_nome"], ["Cliente", "cliente_nome"], ["Cidade", "cidade"], ["Desconto", "desconto", "valor"], ["Frete", "frete", "valor"], ["Valor", "valor", "valor"]]],
    lista_faturas: ["Notas emitidas", [["Contrato", "contrato", "inteiro"], ["Nota", "nota"], ["Emissão", "emissao", "data"], ["Cliente", "cliente_nome"], ["Valor", "valor", "valor"]]],
    lista_recebimentos: ["Recebimentos", [["Contrato", "contrato", "inteiro"], ["Nota", "nota"], ["Documento", "documento"], ["Parcela", "parcela", "inteiro"], ["Cliente", "cliente_nome"], ["Vencimento", "vencimento", "data"], ["Pagamento", "pagamento", "data"], ["Valor", "valor", "valor"], ["Recebido", "pago", "valor"]]],
    itens: ["Produtos e serviços", [["Cód.", "codigo", "inteiro"], ["Descrição", "nome"], ["Quantidade", "quantidade", "quantidade"], ["Valor", "valor", "valor"]]],
    por_recebimento: ["Por tipo de recebimento", [["Tipo de recebimento", "nome"], ["Títulos", "titulos", "inteiro"], ["Valor", "valor", "valor"], ["Desconto", "desconto", "valor"], ["Acréscimo", "acrescimo", "valor"], ["Recebido", "pago", "valor"]]],
};
const SITUACOES_PADRAO = "EA,AI,AP,FI,FP,BM";
const dataCurta = (v) => v.split("-").reverse().join("/");

function preparar(opcoes) {
    preencherSelect("#filtro_empresa", opcoes.empresas.map((x) => ({ valor: x.codigo, texto: x.nome })));
    $("#filtro_situacoes").append(opcoesDe(opcoes.situacoes, "valor", "texto"));
    $("#filtro_grupos").append(opcoesDe(opcoes.grupos, "valor", "texto"));
    const nomeDaEmpresa = Object.fromEntries(opcoes.empresas.map((e) => [e.codigo, e.nome]));
    $("#filtro_transacoes").append(opcoes.transacoes.map((t) => new Option(`${t.nome} (${nomeDaEmpresa[t.empresa] || `empresa ${t.empresa}`})`, t.codigo)));
    comSelect2("#filtro_situacoes", "Escolha as situações");
    comSelect2("#filtro_grupos", "Escolha os grupos");
    comSelect2("#filtro_transacoes", "Todas");
}

const detalhado = () => $("#filtro_sintetico").val() !== "S";
const campos = (opcoes) => {
    const grupos = opcoes.grupos.map((g) => g.valor).join(",");
    return [
        { nome: "cadastro_inicio", padrao: inicioDoMes, descrever: (t, v) => `cadastro de ${dataCurta(v)}` },
        { nome: "cadastro_fim", padrao: hoje, descrever: (t, v) => `até ${dataCurta(v)}` },
        { nome: "sintetico", padrao: "N", descrever: (t, v) => (v === "S" ? "sintético" : ""), aplicar: () => $("#grupo_itens").toggleClass("d-none", !detalhado()) },
        { nome: "empresa", descrever: (t) => t },
        { nome: "situacoes", padrao: SITUACOES_PADRAO, mais: true, descrever: (t, v) => (v === SITUACOES_PADRAO ? "" : t) },
        { nome: "grupos", padrao: grupos, mais: true, descrever: (t, v) => (v === grupos ? "" : t) },
        { nome: "transacoes", mais: true, descrever: (t) => t },
        { nome: "itens", padrao: "N", mais: true, ativo: detalhado },
    ];
};

function validar(f) {
    if (!f.cadastro_inicio || !f.cadastro_fim) return "Informe o período de cadastro dos contratos.";
    if (f.cadastro_inicio > f.cadastro_fim) return "A data inicial deve ser até a data final.";
    if (!f.situacoes) return "Escolha ao menos uma situação do contrato em Mais filtros.";
    return f.grupos ? "" : "Escolha ao menos um grupo em Mais filtros.";
}

const lista = (chave, registros) => (registros && registros.length ? `<div class="font-weight-bold mt-3">${LISTAS[chave][0]}</div>${tabelaDe(LISTAS[chave][1], registros)}` : "");

function desenhar(d) {
    const t = d.totais;
    const totais = quadros([["Contratado", moeda(t.contratado)], ["Faturado", moeda(t.faturado)], ["A receber", moeda(t.a_receber)], ["Recebido", moeda(t.recebido)]]);
    const grupos = d.grupos.map((g) => {
        const listas = Object.keys(LISTAS).map((chave) => lista(chave, g[chave])).join("");
        return listas ? `<details class="mt-3" open><summary class="h6">${escapar(g.nome)}</summary>${listas}</details>` : "";
    });
    const a = d.notas_avulsas;
    const avulsas = a && a.notas ? `<details class="mt-3"><summary class="h6">Notas sem pedido: ${contar(a.notas, "nota", "notas")}, ${moeda(a.valor)}</summary>${lista("itens", a.itens)}${lista("por_recebimento", a.recebimentos)}</details>` : "";
    return totais + tabelaDe(RESUMO, d.grupos) + grupos.join("") + avulsas;
}

iniciarRelatorio({
    rota: "/editora/panorama_contratos", pagina: "financial_overview", titulo: "Panorama financeiro", preparar, campos, validar, desenhar,
    resumo: (d) => contar(d.totais.contratos, "contrato no período", "contratos no período"),
    total: (d) => (detalhado() ? d.totais.contratos + d.totais.notas + d.totais.titulos : 1),
});
