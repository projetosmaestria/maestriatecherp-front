//const api_url = 'http://187.62.13.143:3000';
const api_url = 'http://localhost:3000';
//const api_url = 'http://192.168.100.241:3000';
//const api_url = 'http://7de6071c6aba.sn.mynetname.net:3000';

const key_maps = 'AIzaSyD_BJ_pQVjqKYfYTv2DOoI88dnwyau6qWs'

let headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    //'token-api-sax': "4HYoeuqMI2HVuSseV6qxOf46l.ZLcnaifZaJNbjYMuPrGeN6u2R",
    'token-api-sax': "qNPRzWNseg5QqI8s5L7dRi35u.NxH3oitAbTkN1is7GmsYW3gOv",
    'x-access-token': localStorage.getItem("x-access-token"),
    'Access-Control-Allow-Origin': '*',
    "Access-Control-Allow-Headers": "Origin, X-Request-Width, Content-Type, Accept"
};
