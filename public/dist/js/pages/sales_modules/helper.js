function GetListSpan(childNodes){
    let lista = []
    for(let i = 0; i < childNodes.length; i++){
        if(childNodes[i].tagName == 'SPAN'){
            lista.push(childNodes[i])
        }
    }

    return lista
}

function Decimal(valor, decimal = 2){
    valor += ''
    let tmp = ''

    // filtra apenas números
    let remove_zero = true;
    for(let i = 0; i < valor.length; i++){
        if((remove_zero && valor.charAt(i) != 0) || !remove_zero) {
            remove_zero = false;
            if(valor.charCodeAt(i) >= 48 && valor.charCodeAt(i) <= 58){
                tmp += valor.charAt(i)
            }
        }
    }
    
    // mantém o mínimo de caracteres, conforme  o decimal
    if(tmp == ''){
        tmp = '0';
    }
    
    if(tmp.length < decimal+1){
        let limit = decimal-tmp.length
        for(let i = 0; i <= limit; i++){
            tmp = '0'+tmp
        }
    }

    // adiciona virgula na antipenultima casa
    let casas_ponto = tmp.length-3-decimal
    if(decimal > 0){
        tmp = tmp.substring(0, tmp.length-decimal)+','+tmp.substring(tmp.length-decimal);
    }

    // // adiciona ponto a cada 3 casas
    // for(let i = casas_ponto; i > 0; i -= 3){
    //     tmp = tmp.substring(0, i)+'.'+tmp.substring(i);
    // }

    return tmp
}

function getDecimal(valor){
    return parseFloat(valor).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',',')
}

function DecimalInterno(valor, decimal = 2){
    return valor.toLocaleString('pt-br', {minimumFractionDigits: decimal, maximumFractionDigits: decimal})
}

function DecimalToFloat(valor) {
    valor = valor.replace(".", "");
    valor = valor.replace(",", ".");
    return parseFloat(valor);
}

/**
 * Retorna a URL correta de redirecionamento para o módulo de vendas,
 * preservando eventuais subdiretórios de tenant (ex: /distmiranda/general/sales
 * ou https://aguiapallets.xkeysti.com.br/general/sales).
 *
 * @param {string} subpath Caminho relativo de destino (padrão: 'general/sales')
 * @returns {string} URL completa ou caminho relativo com o prefixo correto
 */
function getSalesRedirectUrl(subpath = 'general/sales') {
    const cleanSubpath = subpath.replace(/^\/+/, '');

    // 1. Se existir URL de redirecionamento configurada diretamente pelo PHP/CodeIgniter
    if (cleanSubpath === 'general/sales' && typeof window !== 'undefined' && window.salesRedirectUrl) {
        return window.salesRedirectUrl;
    }
    if (cleanSubpath === 'general/sales/work_order' && typeof window !== 'undefined' && window.salesWorkOrderRedirectUrl) {
        return window.salesWorkOrderRedirectUrl;
    }

    // 2. Se appBaseUrl estiver definida (via base_url() do CodeIgniter)
    const baseUrl = (typeof window !== 'undefined' && window.appBaseUrl) || (typeof appBaseUrl !== 'undefined' && appBaseUrl);
    if (baseUrl) {
        return baseUrl.replace(/\/+$/, '') + '/' + cleanSubpath;
    }

    // 3. Fallback dinâmico inspecionando window.location
    if (typeof window !== 'undefined' && window.location) {
        const pathname = window.location.pathname || '';
        const match = pathname.match(/^(.*?)\/sales(?:\/|$)/i);
        if (match && match[1]) {
            const tenantPrefix = match[1].replace(/\/+$/, '');
            return window.location.origin + tenantPrefix + '/' + cleanSubpath;
        }
        return window.location.origin + '/' + cleanSubpath;
    }

    return '/' + cleanSubpath;
}

if (typeof window !== 'undefined') {
    window.getSalesRedirectUrl = getSalesRedirectUrl;
}

export { GetListSpan, Decimal, getDecimal, DecimalInterno, DecimalToFloat, getSalesRedirectUrl }