function initMap() {
    const posicoes = window.posicoes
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
