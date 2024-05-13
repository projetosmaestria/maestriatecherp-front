function GetListSpan(childNodes){
    let lista = []
    for(let i = 0; i < childNodes.length; i++){
        if(childNodes[i].tagName == 'SPAN'){
            lista.push(childNodes[i])
        }
    }

    return lista
}

export { GetListSpan }