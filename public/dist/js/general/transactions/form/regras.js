/*
 * Regras por tipo do cadastro de transações, espelhadas da API (api/utils/transacao_regras.js, que decide ao gravar)
 * só para a tela: quais campos ficam travados e com que valor, como o desktop (CADTRANSACOES.pas, TipoTransacao e os
 * OnChange dos combos). Trabalha com os valores da tela por campo em minúsculas ({ tipo: "V", produtos: "S", ... }).
 *
 *   const { valores, travados } = aplicarRegras(valores, contexto, { anterior, mudou })
 *     contexto: { regime: "N"|"S"|"SE", faturar_automatico: "S"|"N", editora, nota_debito, nota_credito }
 *     anterior: valores carregados (o que fica quando o desktop só trava o campo, sem trocar o valor)
 *     mudou: campo que o usuário acabou de mudar (preenchimentos do desktop ao trocar o tipo, o recálculo...)
 */

const ITENS_CUSTO = ["custo_subtrair_cofins", "custo_subtrair_pis", "custo_subtrair_icms", "custo_somar_icms_recolhido", "custo_somar_icms_st",
    "custo_somar_ipi", "custo_somar_outras_despesas", "custo_somar_frete", "custo_somar_seguro", "custo_somar_difal"];
const ITENS_POR_RECALCULO = {
    E: ITENS_CUSTO,
    A: ["custo_somar_outras_despesas", "custo_somar_frete", "custo_somar_seguro"],
    I: ["custo_somar_ipi", "custo_subtrair_icms", "custo_somar_icms_recolhido", "custo_somar_icms_st", "custo_somar_outras_despesas", "custo_somar_frete", "custo_somar_seguro"],
};
const N12 = "N".repeat(12);

export function aplicarRegras(entrada, contexto = {}, { anterior = {}, mudou = null } = {}) {
    const v = { ...entrada };
    const travados = new Set();
    const trava = (campo, valor) => {
        travados.add(campo);
        if (valor !== undefined) v[campo] = valor;
    };
    const tipo = v.tipo;
    const em = (...tipos) => tipos.includes(tipo);

    // Preenchimentos do desktop ao trocar o tipo (o usuário pode mudar depois, se o campo continuar livre)
    if (mudou === "tipo") {
        v.gera_credito = em("D", "P") ? "CREDITO" : "NAO_GERAR";
        if (em("D")) v.referenciar = "S";
        if (em("O", "L")) v.referenciar = "N";
    }
    if (mudou === "referenciar" && v.referenciar === "S") v.considerar_origem = "S";
    // Ao passar para o recálculo manual com bloqueio ou personalizado, o bloqueio começa em "Sempre"; no personalizado
    // os itens voltam aos gravados (se a transação já era personalizada) ou todos marcados, como o desktop
    if (mudou === "custo" && ["M", "P"].includes(v.custo)) {
        v.bloq_prod = anterior.custo === v.custo ? anterior.bloq_prod : "S";
        if (v.custo === "P") ITENS_CUSTO.forEach((c) => { v[c] = anterior.custo === "P" ? anterior[c] : "S"; });
    }

    // 1) Tipo
    if (em("C", "H", "P")) trava("ent_sai", "E");
    if (em("V")) trava("ent_sai", "S");
    if (!em("O", "L")) trava("cli_for", v.ent_sai === "E" ? (em("P", "D") ? "C" : "F") : (em("D") ? "F" : "C"));
    if (em("C", "H", "T", "V")) trava("referenciar", "N");
    if (em("H")) trava("produtos", "N");
    if (em("D")) trava("produtos", "S");
    if (em("L", "H", "D", "P")) trava("servicos", "N");
    if (em("D", "P")) trava("gera_financeiro", "N");
    if (contexto.editora && v.reenvio_produto_edicoes === "S") trava("gera_financeiro", "N");
    if (em("L", "H", "P")) trava("integracao", "S");
    if (!em("L", "O", "T")) trava("transf_impostos", "N");
    if (!em("V")) trava("referenciar_devolucao", "N");
    if (em("L", "V")) {
        if (contexto.faturar_automatico === "S") trava("faturar_automatico", "S");
    } else trava("faturar_automatico", "N");
    if (!em("P")) ["trans_permuta", "entrada_permuta_obrigatorio", "total_entrada_desconto_permuta"].forEach((c) => trava(c, c === "trans_permuta" ? "" : "N"));
    if (!em("C")) {
        trava("nota_produtor_rural", anterior.nota_produtor_rural ?? v.nota_produtor_rural);
        trava("importar_xml_nfe", "N");
    }
    if (!em("V")) trava("gerar_cte", anterior.gerar_cte ?? v.gerar_cte);
    if (!em("L")) trava("cst_icms_st_nota_complemento", anterior.cst_icms_st_nota_complemento ?? v.cst_icms_st_nota_complemento);

    // 2) Faturamento de entrada na empresa destino: só na saída de transferência ou venda
    if (!(v.ent_sai === "S" && em("T", "V"))) trava("gerar_entrada", "N");
    if (v.gerar_entrada !== "S") ["filial_destino", "trans_destino", "fornec_origem"].forEach((c) => trava(c, ""));
    if (v.ent_sai === "E") trava("gerar_lote_montagem", "N");

    // 3) Referenciar faturamento
    if (v.referenciar === "S") {
        trava("tribut", "S");
        trava("comissao", "N");
    } else {
        ["considerar_origem", "referenciar_nfce", "alterar_valor_produto_devolucao"].forEach((c) => trava(c, "N"));
        const comissaoLivre = v.cli_for !== "F" && (em("V", "P", "O") || (em("D") && v.ent_sai === "E"));
        if (!comissaoLivre) trava("comissao", "N");
        if (em("L")) trava("tribut", "S");
    }
    if (v.tribut !== "S") {
        trava("exig_iss", "NI");
        trava("creditar_tributo", "N");
    }
    if (v.comissao !== "S") trava("exigir_indic", "N");

    // 4) Produtos e serviços
    if (v.produtos === "S") {
        if (v.ent_sai !== "S") {
            trava("tab_precos", "");
            trava("estoque", "S");
        }
    } else {
        trava("tab_precos", "");
        trava("tipos_prod", N12);
        trava("mov_estoque", N12);
        ["mov_saldo", "comis_repasse_prod", "custo_repasse_prod", "mov_estoque_repasse_prod", "inserir_produtos_inativos"].forEach((c) => trava(c, "N"));
        trava("estoque", "S");
        trava("decimal_prod_unit", "1");
        trava("decimal_prod_qtde", "-1");
    }
    const tipos = String(v.tipos_prod || N12);
    v.mov_estoque = String(v.mov_estoque || N12).split("").map((m, i) => (tipos[i] === "S" ? m : "N")).join("");
    if (mudou === "mov_estoque" || mudou === "tipos_prod") {
        if (!/S/.test(v.mov_estoque)) v.verif_separ_prod = "N";
    }
    if (v.servicos !== "S") ["comis_repasse_serv", "custo_repasse_serv"].forEach((c) => trava(c, "N"));

    // 5) Financeiro e integração
    if (v.gera_financeiro !== "S") trava("total_nf", "A");
    if (v.gera_credito !== "CREDITO") trava("carac_credito", anterior.carac_credito ?? v.carac_credito);
    if (v.integracao === "S") trava("excluir_pedido", "N");
    if (v.integracao === "S" || v.excluir_pedido === "S") trava("situacao_pedido", "N");
    if (!(Number(v.projeto_id) > 0)) trava("atividade_id", "");

    // 6) Faturar automático: só a série 1
    if (v.faturar_automatico === "S") ["serie2", "serie3", "serie4", "serie5"].forEach((c) => trava(c, "0"));

    // 7) Custos: livres só no tipo Compra
    if (!em("C")) {
        trava("custo", "N");
        trava("alt_ult_custo", "N");
    }
    if (["N", "M", "L"].includes(v.custo)) trava("atual_custo", "M");
    if (v.custo === "M") {
        if (!["M", "S"].includes(v.bloq_prod)) v.bloq_prod = "S";
    } else if (v.custo !== "P") trava("bloq_prod", "N");
    if (v.custo !== "P") {
        const marcados = ITENS_POR_RECALCULO[v.custo] || [];
        ITENS_CUSTO.forEach((c) => trava(c, marcados.includes(c) ? "S" : "N"));
    }
    if (contexto.regime !== "N") trava("custo_subtrair_icms", "N");
    if (contexto.regime !== "S") trava("custo_somar_difal", "N");

    // 8) Estoque
    if (v.movimentar_produto_origem !== "S") trava("moviment_estoque_produto_origem", "N");

    // 9) Nota de débito de pagamento antecipado (Reforma Tributária, finalidade 6): sem estoque, financeiro, crédito
    // nem comissão; a API confere que é saída para cliente, de venda ou outras saídas, e que aceita produtos. Os demais
    // tipos de nota de débito e os de crédito não travam nada: ficam como o usuário configurar
    if (v.tipo_nota_debito === "PAGAMENTO_ANTECIPADO") {
        trava("gera_financeiro", "N");
        trava("total_nf", "A");
        trava("gera_credito", "NAO_GERAR");
        trava("carac_credito", anterior.carac_credito ?? v.carac_credito);
        trava("comissao", "N");
        trava("exigir_indic", "N");
        trava("mov_estoque", N12);
        trava("mov_saldo", "N");
        trava("faturar_automatico", "N");
        trava("referenciar", "N");
    }

    return { valores: v, travados };
}

/** "Nunca" no bloqueio do produto só no recálculo personalizado. */
export const bloqueioNuncaPermitido = (valores) => valores.custo === "P";
