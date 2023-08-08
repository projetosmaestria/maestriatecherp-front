function initMap() {
    const myLatLng = {lat: parseFloat(posicoes[0].lat), lng: parseFloat(posicoes[0].lng)};
    const map = new google.maps.Map(document.getElementById("map"), {
        zoom: 10,
        center: myLatLng,
    });
    
    setMarkers(map)
}

function setMarkers(map) {
    for(let i = 0; i < posicoes.length; i++){
        console.log('pos',posicoes[i])
        new google.maps.Marker({
            //position: {lat: points[i][1], lng: points[i][2]},
            position: {lat: parseFloat(posicoes[i].lat), lng: parseFloat(posicoes[i].lng)},
            map,
            title: posicoes[i].name,
        });
    }
}


const points = [
    ["My home", -23.041018281030997, -51.82294777042192],
    ["Parents house", -23.197967720015097, -51.91810152362027],
    ["Wife parents house", -22.91672751579635, -51.80059115025082]
]

//window.initMap = initMap;
const posicoes = window.posicoes
console.log('info',window.posicoes)
// https://geocode.maps.co/
/*

street=<housenumber> <streetname>
city=<city>
county=<county>
state=<state>
country=<country>
postalcode=<postalcode>

https://geocode.maps.co/search?street=555+5th+Ave&city=New+York&state=NY&postalcode=10017&country=US
*/