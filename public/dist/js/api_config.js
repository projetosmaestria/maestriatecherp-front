const api_url = "http://localhost:3010";
//const api_url = 'https://tubos.ngrok.dev';

const key_maps = "AIzaSyD_BJ_pQVjqKYfYTv2DOoI88dnwyau6qWs";

let headers = {
  Accept: "application/json",
  "Content-Type": "application/json",
  //'token-api-sax': "SfBWlLa5TsrnQehJYdVMRqBzm.gjXzywfHBSyqE0Wtobcr4FmqC", // Mith
  //'token-api-sax': "XdhkpgjzmHDVtnousJqlzvLvw.havfA7ByVdbc1f3ZDAGPt2l9v", // Line
  //'token-api-sax': "qNPRzWNseg5QqI8s5L7dRi35u.NxH3oitAbTkN1is7GmsYW3gOv", // Chavencomga
  //"token-api-sax": "4EGyjc0N4x6kGcJBGujKwDOaZ.wy4u76m35dIRjfTZuI31xnOxq", // Aguia
  //'token-api-sax' : "17e721a855359a664c490ebac.69afb23afc3ffcf250bc463d3", // Tagliari
  //'token-api-sax': "W1acPEhnQt7XBmCqweRA2E24a.RFFeMvqFZZOC67tzhfKPkH6HX", // RJ Tubos
  //'token-api-sax': "MeTNqjBkQi4umebwGWxWDJOyY.HkFF8pDCsCtqy0TbqgCrhdW8l", // Amplisign Homologação
  "token-api-sax": "RHc7DYHQMu58q9nEvAHmybw1n.sljK5o86aV1d5bW5EFVHUiBRd", // zangraf (token cadastrado em parametro_api_sax neste banco)
  //"token-api-sax": "sbSWyGqkWpRa1gXyheRWEsrvr.jH3rKYmeduycckSTsAImftpA0", // dp
  get "x-access-token"() {
    var token = (typeof session_token !== "undefined" && session_token) ? session_token : null;
    if (!token && typeof window !== "undefined" && window.session_token) {
      token = window.session_token;
    }
    if (!token) {
      try {
        token = localStorage.getItem("x-access-token");
      } catch (e) {}
    }
    return token || "";
  },
  set "x-access-token"(val) {
    try {
      if (val) {
        localStorage.setItem("x-access-token", val);
      } else {
        localStorage.removeItem("x-access-token");
      }
    } catch (e) {}
  },
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "Origin, X-Request-Width, Content-Type, Accept",
};

// Sincroniza o localStorage caso session_token esteja definido
try {
  var initialToken = (typeof session_token !== "undefined" && session_token) ? session_token : (typeof window !== "undefined" ? window.session_token : null);
  if (initialToken) {
    localStorage.setItem("x-access-token", initialToken);
  }
} catch (e) {}

if (typeof window !== "undefined") {
  window.api_url = api_url;
  window.headers = headers;
}
