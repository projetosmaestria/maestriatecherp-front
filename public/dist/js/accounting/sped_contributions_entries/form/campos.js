/*
 * Campos do lançamento do PIS/COFINS por tipo. Cada campo: chave (nome na API), rótulo, tipo e, se precisar:
 *   lista      chave da lista em GET /contabil_sped_contribuicoes/tabelas (ou função que devolve [{ valor, texto }])
 *   quando     (v) => o campo aparece; v = valores atuais do formulário
 *   exigido    true ou (v) => o campo é obrigatório
 *   ajuda      dica curta; padrao = valor de um lançamento novo; coluna = classes da grade
 * Tipos: texto, moeda, taxa, mes, data, inteiro, lista, sn, participante, conta. A API confere tudo de novo.
 */

const CREDITO = /^(5[0-6]|6[0-6])$/;
const SEM_TRIBUTACAO = new Set(["04", "06", "07", "08", "09"]);
const ehCredito = (v) => CREDITO.test(v.cst || "");
const tributado = (v) => ehCredito(v) || ["01", "02", "05"].includes(v.cst);
const PEQUENA = "col-6 col-md-4 col-xl-3";
const MEDIA = "col-12 col-md-6 col-xl-4";
const LARGA = "col-12 col-md-8 col-xl-6";

const CST_RECEITA = [["01", "Tributável, alíquota básica"], ["02", "Tributável, alíquota diferenciada"], ["04", "Monofásica, revenda a alíquota zero"], ["05", "Substituição tributária"], ["06", "Alíquota zero"], ["07", "Isenta"], ["08", "Sem incidência"], ["09", "Suspensão"], ["49", "Outras saídas"], ["99", "Outras operações"]];
const DESTINOS = ["receita tributada", "receita não tributada", "exportação", "receitas tributada e não tributada", "receita tributada e exportação", "receita não tributada e exportação", "todas as receitas"];
const CST_CREDITO = [...DESTINOS.map((d, i) => [`5${i}`, `Crédito, ${d}`]), ...DESTINOS.map((d, i) => [`6${i}`, `Crédito presumido, ${d}`])];
const listaCst = (itens) => itens.map(([valor, texto]) => ({ valor, texto: `${valor} - ${texto}` }));

const impostos = (quando) => [
    { chave: "aliquota_pis", rotulo: "Alíquota do PIS (%)", tipo: "taxa", coluna: PEQUENA, exigido: true, quando },
    { chave: "aliquota_cofins", rotulo: "Alíquota da COFINS (%)", tipo: "taxa", coluna: PEQUENA, exigido: true, quando },
];
const VALORES = [
    { chave: "valor_pis", rotulo: "PIS", tipo: "moeda", coluna: PEQUENA, exigido: true },
    { chave: "valor_cofins", rotulo: "COFINS", tipo: "moeda", coluna: PEQUENA, exigido: true },
];
const CUMULATIVO = { chave: "cumulativo", rotulo: "Do regime cumulativo", tipo: "sn", coluna: MEDIA };
const DATA = { chave: "data_operacao", rotulo: "Data", tipo: "data", coluna: PEQUENA, quando: (v) => !v.competencia_fim, ajuda: "Vazia, vai o último dia do mês." };
const FIM = { chave: "competencia_fim", rotulo: "Repete até", tipo: "mes", coluna: PEQUENA, ajuda: "Vazio, vale só para o mês." };
const CONTA = { chave: "conta", rotulo: "Conta contábil", tipo: "conta", coluna: LARGA, ajuda: "Vazia, vai a conta geral do cadastro de contas." };
const DOCUMENTO = { chave: "documento", rotulo: "Documento", tipo: "texto", maximo: 60, coluna: MEDIA };
const NATUREZAS_OUTRAS = (t) => t.naturezas_credito.filter((n) => !["09", "10", "11"].includes(n.valor));

const BEM = [
    { chave: "bem", rotulo: "Tipo do bem", tipo: "lista", lista: "bens", coluna: MEDIA, exigido: true },
    { chave: "utilizacao", rotulo: "Onde o bem é usado", tipo: "lista", lista: "utilizacoes", coluna: MEDIA, exigido: true },
    { chave: "cst", rotulo: "CST", tipo: "lista", lista: () => listaCst(CST_CREDITO), padrao: "50", coluna: LARGA, exigido: true },
    { chave: "importado", rotulo: "Bem importado", tipo: "sn", coluna: MEDIA },
];
const valorDoBem = (rotulo) => [
    { chave: "valor", rotulo, tipo: "moeda", coluna: PEQUENA, exigido: true },
    { chave: "valor_excluido", rotulo: "Parte sem crédito", tipo: "moeda", coluna: PEQUENA, ajuda: "Ex.: terreno ou bem usado na administração." },
    ...impostos(),
];
const ajuste = (lista, exigido, ajuda) => [
    { chave: "sinal", rotulo: "Acréscimo ou redução", tipo: "lista", lista: "sinais", coluna: MEDIA, exigido: true },
    { chave: "codigo_ajuste", rotulo: "Motivo", tipo: "lista", lista: "ajustes", coluna: MEDIA, exigido: true },
    { chave: "codigo_apuracao", rotulo: lista === "codigos_credito" ? "Tipo do crédito" : "Tipo da contribuição", tipo: "lista", lista, coluna: LARGA, exigido, ajuda },
];
const VALORES_AJUSTE = [
    ...VALORES,
    { chave: "aliquota_pis", rotulo: "Alíquota do PIS (%)", tipo: "taxa", coluna: PEQUENA, quando: (v) => v.sinal === "ACRESCIMO", ajuda: "Usada se o mês não tiver outro valor deste tipo. Vazia, vai a básica." },
    { chave: "aliquota_cofins", rotulo: "Alíquota da COFINS (%)", tipo: "taxa", coluna: PEQUENA, quando: (v) => v.sinal === "ACRESCIMO" },
];

export const TIPOS = {
    OUTRA_OPERACAO: {
        ajuda: "Receita ou despesa sem nota no sistema. Ex.: aluguel pago a empresa, receita financeira, venda de serviço sem nota.",
        operacao: [
            { chave: "cst", rotulo: "CST", tipo: "lista", lista: () => listaCst([...CST_RECEITA, ...CST_CREDITO]), coluna: LARGA, exigido: true, ajuda: "De 01 a 49 é receita. De 50 a 66 é despesa com crédito." },
            { chave: "natureza_credito", rotulo: "Natureza do crédito", tipo: "lista", lista: NATUREZAS_OUTRAS, coluna: MEDIA, exigido: true, quando: ehCredito },
            { chave: "natureza_receita", rotulo: "Natureza da receita", tipo: "texto", maximo: 3, coluna: PEQUENA, exigido: true, quando: (v) => SEM_TRIBUTACAO.has(v.cst), ajuda: "3 algarismos, das tabelas da Receita." },
            { chave: "participante", rotulo: "Cliente ou fornecedor", tipo: "participante", coluna: LARGA, exigido: ehCredito },
            { chave: "receita_bruta", rotulo: "Entra na receita bruta do rateio", tipo: "sn", coluna: MEDIA, quando: (v) => v.cst && !ehCredito(v), ajuda: "Receita financeira normalmente não entra. Confirme com o contador." },
            { ...CUMULATIVO, quando: (v) => v.cst && !ehCredito(v) },
            { chave: "importado", rotulo: "Operação de importação", tipo: "sn", coluna: MEDIA, quando: ehCredito },
        ],
        valores: [
            { chave: "valor", rotulo: "Valor", tipo: "moeda", coluna: PEQUENA, exigido: true },
            { chave: "valor_excluido", rotulo: "Parte fora da base", tipo: "moeda", coluna: PEQUENA, quando: tributado },
            ...impostos(tributado),
        ],
        periodo: [FIM, DATA], extras: [DOCUMENTO, CONTA], calcula: tributado,
    },
    DEPRECIACAO: {
        ajuda: "Crédito sobre a depreciação do mês de máquinas e equipamentos ou de edificações.",
        operacao: [{ chave: "natureza_credito", rotulo: "Crédito", tipo: "lista", lista: () => [{ valor: "09", texto: "Depreciação de máquinas e equipamentos" }, { valor: "11", texto: "Edificações e benfeitorias" }], padrao: "09", coluna: LARGA, exigido: true }, ...BEM],
        valores: valorDoBem("Depreciação do mês"), periodo: [FIM, DATA], extras: [CONTA], calcula: () => true,
    },
    AQUISICAO_IMOBILIZADO: {
        ajuda: "Crédito sobre o valor da compra de máquinas e equipamentos novos, em parcelas mensais ou de uma vez.",
        operacao: BEM,
        valores: [
            { chave: "mes_aquisicao", rotulo: "Mês da aquisição", tipo: "mes", coluna: PEQUENA, exigido: true },
            { chave: "parcelas", rotulo: "Parcelas", tipo: "inteiro", coluna: PEQUENA, exigido: true, ajuda: "Informe 1 para o crédito de uma vez." },
            ...valorDoBem("Parcela do mês"),
        ],
        periodo: [], extras: [CONTA], calcula: () => true, aviso: "O lançamento se repete sozinho até a última parcela.",
    },
    RETENCAO: {
        ajuda: "PIS e COFINS que o cliente reteve no pagamento. Desconta do valor a pagar.",
        operacao: [
            { chave: "natureza_retencao", rotulo: "Quem reteve", tipo: "lista", lista: "retencoes", coluna: MEDIA, exigido: true },
            { chave: "cnpj", rotulo: "CNPJ de quem reteve", tipo: "texto", maximo: 18, coluna: MEDIA, exigido: true },
            { chave: "codigo_receita", rotulo: "Código da receita", tipo: "texto", maximo: 4, coluna: PEQUENA, ajuda: "4 algarismos do DARF. Ex.: 5952." }, CUMULATIVO,
        ],
        valores: [{ chave: "valor", rotulo: "Base da retenção", tipo: "moeda", coluna: PEQUENA, exigido: true }, ...VALORES], periodo: [{ ...DATA, rotulo: "Data da retenção" }], extras: [DOCUMENTO],
    },
    DEDUCAO: {
        ajuda: "Outras deduções da contribuição a pagar.",
        operacao: [
            { chave: "origem_deducao", rotulo: "Origem", tipo: "lista", lista: "deducoes", coluna: LARGA, exigido: true },
            { chave: "cnpj", rotulo: "CNPJ relacionado", tipo: "texto", maximo: 18, coluna: MEDIA, exigido: (v) => v.origem_deducao !== "MEDICAMENTOS" }, CUMULATIVO,
        ],
        valores: [{ chave: "valor", rotulo: "Base da dedução", tipo: "moeda", coluna: PEQUENA }, ...VALORES], periodo: [], extras: [DOCUMENTO],
    },
    AJUSTE_CREDITO: {
        ajuda: "Aumenta ou reduz os créditos do mês. Ex.: estorno de crédito de mercadoria perdida.",
        operacao: ajuste("codigos_credito", true, "Para reduzir, o mês precisa ter crédito deste tipo."), valores: VALORES_AJUSTE, periodo: [DATA], extras: [DOCUMENTO, CONTA],
    },
    AJUSTE_CONTRIBUICAO: {
        ajuda: "Aumenta ou reduz a contribuição do mês.",
        operacao: [...ajuste("contribuicoes", false, "Vazio, vai na contribuição de alíquota básica."), CUMULATIVO], valores: VALORES_AJUSTE, periodo: [DATA], extras: [DOCUMENTO, CONTA],
    },
    USO_CREDITO: {
        ajuda: "Crédito de meses anteriores usado em pedido de ressarcimento ou declaração de compensação. Sai do saldo.",
        operacao: [
            { chave: "forma_uso", rotulo: "Forma de uso", tipo: "lista", lista: "formas_uso", coluna: MEDIA, exigido: true },
            { chave: "codigo_apuracao", rotulo: "Tipo do crédito", tipo: "lista", coluna: LARGA, exigido: true,
                lista: (t, v) => { const aceitos = { RESSARCIMENTO: t.ressarciveis, COMPENSACAO: t.compensaveis }[v.forma_uso]; return aceitos ? t.codigos_credito.filter((c) => aceitos.includes(c.valor)) : t.codigos_credito; } },
            { chave: "competencia_credito", rotulo: "Mês do crédito", tipo: "mes", coluna: PEQUENA, exigido: true },
        ],
        valores: VALORES, periodo: [], extras: [DOCUMENTO],
    },
};

/** Todos os campos do tipo, na ordem da tela (sem os comuns: empresa, mês e descrição). */
export const camposDoTipo = (tipo) => { const t = TIPOS[tipo]; return t ? [...t.periodo, ...t.operacao, ...t.valores, ...t.extras] : []; };
