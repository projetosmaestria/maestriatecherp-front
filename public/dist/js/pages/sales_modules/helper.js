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

export { GetListSpan, Decimal, getDecimal, DecimalInterno, DecimalToFloat }