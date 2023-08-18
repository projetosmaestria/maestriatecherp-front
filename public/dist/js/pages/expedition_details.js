import { api_post } from "../helpers/api/post.js"

async function FinalizaNF(id){
    let result = await api_post('/expedicao/nf/'+id, null)
    console.log(result)
}

async function GetGeoPosition(endereco){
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
            // let strct = enderecos[i].innerText.split(', ')
            
            // let street = (strct[1]+' '+strct[0])
            // let city = strct[4]
            // let state = strct[5]
            // let postalcode = strct[5]

            // let url = 'https://geocode.maps.co/search?street='+street+'&city='+city+'&state='+state+'&postalcode='+postalcode+'&country=BR'
            // const response = await fetch(url, { method: "get", headers: headers });
            
            // let pos = null
            // if (response.ok) {
            //     pos = await response.json();
            //     if(pos.length > 0){
            //         posicoes.push({name: enderecos[i].innerText, lat: pos[0].lat, lng: pos[0].lon})
            //     }
            // } else {
            //     console.log(`HTTP error: ${response.status}`)
            // }
            let addr = await GetGeoPosition(enderecos[i].innerText)
            if(addr != null){
                posicoes.push(addr)
            }
        }
    }

    let maps = window.open('/map')
    maps.posicoes = posicoes
    console.log(posicoes)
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