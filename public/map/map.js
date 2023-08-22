function initMap() {
    var directionsService = new google.maps.DirectionsService();
    var directionsRenderer = new google.maps.DirectionsRenderer();
    var center = new google.maps.LatLng(parseFloat(posicoes[0].lat), parseFloat(posicoes[0].lng));
    var mapOptions = {
      zoom:7,
      center
    }
    var map = new google.maps.Map(document.getElementById('map'), mapOptions);
    directionsRenderer.setMap(map);

    var waypoints = []
    for(let i = 1; i < posicoes.length-1; i++){
        waypoints.push({
            location: new google.maps.LatLng(parseFloat(posicoes[i].lat), parseFloat(posicoes[i].lng)),
            stopover: true
        })
    }

    var request = {
        origin: {
            location: new google.maps.LatLng(parseFloat(posicoes[0].lat), parseFloat(posicoes[0].lng))
        },
        destination: {
            location: new google.maps.LatLng(parseFloat(posicoes[posicoes.length-1].lat), parseFloat(posicoes[posicoes.length-1].lng))
        },
        waypoints,
        optimizeWaypoints: true,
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
  
  