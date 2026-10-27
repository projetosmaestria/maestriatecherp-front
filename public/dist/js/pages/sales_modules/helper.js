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
    valor = String(valor ?? "").trim();
    valor = valor.replace(/\./g, "");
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
    const cleanSubpath = (subpath !== undefined && subpath !== null ? String(subpath) : 'general/sales').replace(/^\/+/, '');

    // 1. Inspecao direta e prioritaria da URL atual do navegador (window.location)
    if (typeof window !== 'undefined' && window.location) {
        const origin = window.location.origin;
        const pathname = window.location.pathname || '';

        // Procura qualquer subdiretório de tenant que anteceda /sales ou /general/sales
        // Ex: /distmiranda/sales/budget -> match[1] = '/distmiranda'
        // Ex: /distmiranda/general/sales -> match[1] = '/distmiranda'
        // Ex: /sales/budget -> match[1] = ''
        // Ex: /general/sales -> match[1] = ''
        const match = pathname.match(/^(.*?)(?:\/general)?\/sales(?:\/|$)/i);
        if (match && typeof match[1] === 'string') {
            const tenantPrefix = match[1].replace(/\/+$/, '');
            const targetUrl = origin + (tenantPrefix ? tenantPrefix : '') + (cleanSubpath ? '/' + cleanSubpath : '');
            console.log('[getSalesRedirectUrl] Redirecionamento calculado a partir de pathname:', targetUrl);
            return targetUrl;
        }

        // Se nao encontrou /sales no pathname, inspeciona o primeiro segmento da URI
        const segments = pathname.replace(/^\/+|\/+$/g, '').split('/');
        const systemRoutes = ['sales', 'general', 'auth', 'admin', 'financial', 'purchase', 'products', 'dashboard', 'ppcp', 'param'];
        if (segments.length > 0 && segments[0] && !systemRoutes.includes(segments[0].toLowerCase())) {
            const targetUrl = origin + '/' + segments[0] + (cleanSubpath ? '/' + cleanSubpath : '');
            console.log('[getSalesRedirectUrl] Redirecionamento por segmento de tenant:', targetUrl);
            return targetUrl;
        }

        return origin + (cleanSubpath ? '/' + cleanSubpath : '');
    }

    // 2. Fallbacks secundarios caso window.location nao esteja disponivel
    if (cleanSubpath === 'general/sales' && typeof window !== 'undefined' && window.salesRedirectUrl) {
        return window.salesRedirectUrl;
    }
    if (cleanSubpath === 'general/sales/work_order' && typeof window !== 'undefined' && window.salesWorkOrderRedirectUrl) {
        return window.salesWorkOrderRedirectUrl;
    }

    const baseUrl = (typeof window !== 'undefined' && window.appBaseUrl) || (typeof appBaseUrl !== 'undefined' && appBaseUrl);
    if (baseUrl) {
        return baseUrl.replace(/\/+$/, '') + (cleanSubpath ? '/' + cleanSubpath : '');
    }

    return cleanSubpath ? '/' + cleanSubpath : '/';
}

if (typeof window !== 'undefined') {
    window.getSalesRedirectUrl = getSalesRedirectUrl;
}

export { GetListSpan, Decimal, getDecimal, DecimalInterno, DecimalToFloat, getSalesRedirectUrl }