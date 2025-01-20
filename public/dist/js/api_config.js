const api_url = 'http://localhost:3000';

const key_maps = 'AIzaSyD_BJ_pQVjqKYfYTv2DOoI88dnwyau6qWs'

let headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    //'token-api-sax': "SfBWlLa5TsrnQehJYdVMRqBzm.gjXzywfHBSyqE0Wtobcr4FmqC", // Mith
    //'token-api-sax': "RHc7DYHQMu58q9nEvAHmybw1n.sljK5o86aV1d5bW5EFVHUiBRd", // Line
    //'token-api-sax': "gt0W04sF5JqnroR4phCIcNImR.iUClM0xXbh3yZV3dMNcOqoaGn", // Line
    'token-api-sax': "gt0W04sF5JqnroR4phCIcNImR.iUClM0xXbh3yZV3dMNcOqoaGn", // Chavencomga
    'x-access-token': localStorage.getItem("x-access-token"),
    'Access-Control-Allow-Origin': '*',
    "Access-Control-Allow-Headers": "Origin, X-Request-Width, Content-Type, Accept"
};