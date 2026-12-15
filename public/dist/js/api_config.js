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

/*
 * Aviso de servidor fora do ar, em todas as telas: quando uma chamada à API não chega ao servidor da empresa (túnel do
 * ngrok desligado: a página dele não tem CORS e o navegador recusa; conexão recusada; 502/503/504 do proxy) ou o front
 * responde { fora_do_ar: true } (App\Libraries\TratadorErros), mostra uma faixa no topo com o motivo, em vez de cada tela
 * mostrar "HTTP error", "não encontrado" ou erro genérico. Some sozinha quando a API volta a responder.
 */
(function () {
  if (typeof window === "undefined" || typeof window.fetch !== "function" || window.__saxAvisoForaDoAr) return;
  window.__saxAvisoForaDoAr = true;

  const MENSAGEM = "O servidor da empresa está fora do ar ou sem acesso. Tente novamente em instantes ou entre em contato com o suporte.";
  const SEM_INTERNET = "Você está sem internet. Confira a conexão e tente novamente.";
  let faixa = null;

  function mostrar() {
    const texto = navigator.onLine === false ? SEM_INTERNET : MENSAGEM;
    if (!document.body) return;
    if (!faixa) {
      faixa = document.createElement("div");
      faixa.id = "aviso-servidor-fora-do-ar";
      faixa.setAttribute("role", "alert");
      faixa.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:20000;background:#b91c1c;color:#fff;padding:10px 16px;" +
        "font-size:14px;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;box-shadow:0 2px 6px rgba(0,0,0,.25)";
      const span = document.createElement("span");
      const tentar = document.createElement("button");
      tentar.type = "button";
      tentar.textContent = "Tentar novamente";
      tentar.style.cssText = "background:#fff;color:#b91c1c;border:0;border-radius:4px;padding:4px 12px;font-weight:600;cursor:pointer";
      tentar.addEventListener("click", () => location.reload());
      const fechar = document.createElement("button");
      fechar.type = "button";
      fechar.setAttribute("aria-label", "Fechar");
      fechar.textContent = "×";
      fechar.style.cssText = "background:transparent;color:#fff;border:0;font-size:20px;line-height:1;cursor:pointer";
      fechar.addEventListener("click", esconder);
      faixa.append(span, tentar, fechar);
      document.body.appendChild(faixa);
    }
    faixa.firstChild.textContent = texto;
    faixa.style.display = "flex";
  }

  function esconder() {
    if (faixa) faixa.style.display = "none";
  }

  const urlDe = (entrada) => (typeof entrada === "string" ? entrada : (entrada && entrada.url) || String(entrada || ""));
  const ehDaApi = (url) => !!api_url && url.indexOf(api_url) === 0;
  const ehJson = (resposta) => (resposta.headers.get("content-type") || "").indexOf("json") !== -1;

  const fetchOriginal = window.fetch.bind(window);
  window.fetch = async function (entrada, opcoes) {
    const url = urlDe(entrada);
    let resposta;
    try {
      resposta = await fetchOriginal(entrada, opcoes);
    } catch (erro) {
      if (ehDaApi(url) && !(erro && erro.name === "AbortError")) mostrar();
      throw erro;
    }
    try {
      if ([502, 503, 504].includes(resposta.status)) {
        if (!ehJson(resposta)) {
          if (ehDaApi(url)) mostrar();
        } else {
          const corpo = await resposta.clone().json().catch(() => null);
          if (corpo && corpo.fora_do_ar) mostrar();
        }
      } else if (ehDaApi(url)) {
        esconder();
      }
    } catch (e) { /* o aviso nunca atrapalha a tela */ }
    return resposta;
  };

  // Telas com jQuery ($.ajax / DataTables) chamando a API
  document.addEventListener("DOMContentLoaded", function () {
    if (!window.jQuery) return;
    window.jQuery(document).ajaxError(function (_e, xhr, config) {
      const url = String((config && config.url) || "");
      const foraDoAr = (xhr && xhr.responseJSON && xhr.responseJSON.fora_do_ar) ||
        (ehDaApi(url) && xhr && (xhr.status === 0 || [502, 503, 504].includes(xhr.status)) && xhr.statusText !== "abort");
      if (foraDoAr) mostrar();
    });
  });

  window.saxAvisoForaDoAr = { mostrar, esconder, MENSAGEM };
})();
