// URL da API (já com /cnpj/<cnpj> quando a instalação atende várias empresas) e token-api-sax vêm do .env
// do front, injetados pelo template em window.SAX_API (ver api_url_empresa() em app/Helpers/Empresa_helper.php)
const sax_api = (typeof window !== "undefined" && window.SAX_API) || {};

const api_url = (function (bruta) {
  const base = bruta || "http://localhost:3010";
  if (typeof window === "undefined" || !window.location || !window.location.hostname) {
    return base;
  }
  try {
    const atual = window.location.hostname;
    if (atual === "localhost" || atual === "127.0.0.1") {
      return base;
    }
    const u = new URL(base);
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") {
      u.hostname = atual;
      return u.toString().replace(/\/$/, "");
    }
  } catch (e) { /* URL inválida ou relativa: mantém a original */ }
  return base;
})(sax_api.url);

const key_maps = "AIzaSyD_BJ_pQVjqKYfYTv2DOoI88dnwyau6qWs";

let headers = {
  Accept: "application/json",
  "Content-Type": "application/json",
  "token-api-sax": sax_api.token || "",
  ...(sax_api.empresa ? { "x-empresa": sax_api.empresa } : {}),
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
