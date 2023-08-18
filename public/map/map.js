/*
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


  
// const points = [
//     ["My home", -23.041018281030997, -51.82294777042192],
//     ["Parents house", -23.197967720015097, -51.91810152362027],
//     ["Wife parents house", -22.91672751579635, -51.80059115025082]
// ]

//window.initMap = initMap;
const posicoes = window.posicoes
console.log('info',window.posicoes)
*/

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



function initMap() {
    var directionsService = new google.maps.DirectionsService();
    var directionsRenderer = new google.maps.DirectionsRenderer();
    var center = new google.maps.LatLng(parseFloat(posicoes[0].lat), parseFloat(posicoes[0].lng));
    var mapOptions = {
      zoom:7,
      center//: new google.maps.LatLng(-23.42087848923333, -51.93303062548828)
    }
    var map = new google.maps.Map(document.getElementById('map'), mapOptions);
    directionsRenderer.setMap(map);

    var waypoints = []
    for(let i = 1; i < posicoes.length-1; i++){
        waypoints.push({
            location: new google.maps.LatLng(parseFloat(posicoes[i].lat), parseFloat(posicoes[i].lng)),
            //address: posicoes[i],
            stopover: true
        })
    }

    var request = {
        origin: {
            location: new google.maps.LatLng(parseFloat(posicoes[0].lat), parseFloat(posicoes[0].lng))
            //address: posicoes[0],
        },
        destination: {
            location: new google.maps.LatLng(parseFloat(posicoes[posicoes.length-1].lat), parseFloat(posicoes[posicoes.length-1].lng))
            //address: posicoes[posicoes.length-1],
        },
        waypoints,
        provideRouteAlternatives: false,
        travelMode: 'DRIVING',
        drivingOptions: {
            departureTime: new Date(/* now, or future date */),
            trafficModel: 'pessimistic'
        },
        unitSystem: google.maps.UnitSystem.IMPERIAL
    }
    
    directionsService.route(request, function(result, status) {
        if (status == 'OK') {
            directionsRenderer.setDirections(result);
        }
    });
  }
  
  