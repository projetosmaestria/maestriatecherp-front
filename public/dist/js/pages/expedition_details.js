import { api_post } from "../helpers/api/post.js"

async function FinalizaNF(id){
    let result = await api_post('/expedicao/nf/'+id, null)
    console.log(result)
}

async function geocode(endereco){
    let headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        "Access-Control-Allow-Headers": "Origin, X-Request-Width, Content-Type, Accept"
    };

    let strct = endereco.split(', ')
    
    let street = (strct[1]+' '+strct[0])
    let city = strct[4]
    let state = strct[5]
    let postalcode = strct[5]//6

    // let ende = [street, city, state, postalcode, 'BR'].join(', ')
    // return ende.replace(', , ',', ')

    let url = 'https://geocode.maps.co/search?street='+street+'&city='+city+'&state='+state+'&postalcode='+postalcode+'&country=BR'
    const response = await fetch(url, { method: "get", headers: headers });
    
    let pos = null
    if (response.ok) {
        pos = await response.json();
        if(pos.length > 0){
            return {name: endereco, lat: pos[0].lat, lng: pos[0].lon}
        }
    } else {
        console.log(`HTTP error: ${response.status}`)
        return null
    }
}

async function GoogleMaps(endereco){
    const url = 'https://maps.googleapis.com/maps/api/geocode/json?address='+endereco+'&key='+key_maps
    const response = await fetch(url, { method: "get" });
    
    if (response.ok) {
        const pos = await response.json();
        if(pos.results.length > 0){
            return {name: endereco, lat: pos.results[0].geometry.location.lat, lng: pos.results[0].geometry.location.lng}
        }
    } else {
        console.log(`HTTP error: ${response.status}`)
        return null
    }
}

async function GetGeoPosition(endereco){
    //return await geocode(endereco)
    return await GoogleMaps(endereco)
}

async function Geoposicoes(){
    let origem = $('#endereco_origem').val()
    let enderecos = $('.notasEndereco')
    let entregue = $('.notasEntregue')
    
    let posicoes = []
    let addr = await GetGeoPosition(origem)
    if(addr != null){
        posicoes.push(addr)
    }
    

    for(let i = 0; i < enderecos.length; i++){
        let entr = entregue[i].innerText == 'Entregue'?true:false
        if(!entr){
            let addr = await GetGeoPosition(enderecos[i].innerText)
            if(addr != null){
                posicoes.push(addr)
            }
        }
    }

    // ordenar endereços
    for(let i = 0; i < posicoes.length-1; i++){
        let mId = null
        for(let x = i+1; x < posicoes.length; x++){
            let dist = (posicoes[x].lat + posicoes[x].lng) / 2
            
            if(mId == null || mId.dist < dist){
                mId = {id:x, dist}
            }
        }
        
        if(mId.id != i+1){
            let tmp = posicoes[i+1]
            posicoes[i+1] = posicoes[mId.id]
            posicoes[mId.id] = tmp
        }
    }

    console.log(posicoes)

    let maps = window.open('/map')
    maps.posicoes = posicoes
}

document.addEventListener('DOMContentLoaded', ()=>{
    $('.btnFinalizarNF').on('click', e=>{
        let id = e.currentTarget.id.split('_')[1]
        FinalizaNF(id)
    })

    $('#btnViewGoogleMaps').on('click', e=>{
        Geoposicoes()
    })
})