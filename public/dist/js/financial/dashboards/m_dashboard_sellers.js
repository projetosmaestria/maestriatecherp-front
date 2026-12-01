// Arquivo base para mobile (mesmo comportamento por enquanto)
import { api_get } from "../../helpers/api/get.js";

// Obtém o estado das opções de impostos e frete selecionados no filtro
export function getOpcoesFaturamento() {
    const chkImpostos = $("#chkConsiderarImpostos");
    const chkFrete = $("#chkConsiderarFrete");

    const considerarImpostos = chkImpostos.length === 0 || chkImpostos.is(":checked");
    const considerarFrete = chkFrete.length === 0 || chkFrete.is(":checked");

    return {
        considerarImpostos,
        considerarFrete,
        paramImpostos: considerarImpostos ? 'S' : 'N',
        paramFrete: considerarFrete ? 'S' : 'N'
    };
}

// Calcula o valor de faturamento conforme as regras de impostos e frete:
// - considerar impostos e frete marcados: total_nf
// - considerar impostos marcado e frete não marcado: total_nf - valor_frete
// - considerar impostos e frete desmarcados: total_produtos
// - considerar impostos desmarcado e considerar frete marcado: total_produtos - valor_frete
export function calcularValorFaturamento(item, considerarImpostos, considerarFrete) {
    if (!item) return 0;
    if (typeof considerarImpostos === 'undefined' || typeof considerarFrete === 'undefined') {
        const opcoes = getOpcoesFaturamento();
        if (typeof considerarImpostos === 'undefined') considerarImpostos = opcoes.considerarImpostos;
        if (typeof considerarFrete === 'undefined') considerarFrete = opcoes.considerarFrete;
    }

    const totalNf = parseFloat(item.total_nf_bruto !== undefined ? item.total_nf_bruto : (item.total_nf || item.TOTAL_NF || 0)) || 0;
    const valorFrete = parseFloat(item.valor_frete || item.VALOR_FRETE || 0) || 0;
    const totalProdutos = parseFloat(item.total_produtos || item.TOTAL_PRODUTOS || 0) || 0;

    if (considerarImpostos && considerarFrete) {
        return totalNf;
    } else if (considerarImpostos && !considerarFrete) {
        return totalNf - valorFrete;
    } else if (!considerarImpostos && !considerarFrete) {
        return totalProdutos;
    } else { // !considerarImpostos && considerarFrete
        return totalProdutos - valorFrete;
    }
}

document.addEventListener("DOMContentLoaded", function () {
    console.log("Mobile Dashboard Vendedores initialized");

    $("#chkConsiderarImpostos, #chkConsiderarFrete").on("change", function () {
        const opcoes = getOpcoesFaturamento();
        console.log("Opções de faturamento alteradas:", opcoes);
    });
});
