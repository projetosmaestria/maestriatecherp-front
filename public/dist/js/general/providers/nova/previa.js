/*
 * Prévia do novo visual das telas (general/providers/nova...), só para testes.
 * O JS da tela atual continua o mesmo; este arquivo só:
 *  - mantém a navegação dentro da prévia: links e redirecionamentos para general/providers, /create, /edit/:id e
 *    /view/:id passam a ir para general/providers/nova/... (o link "Voltar para a tela atual" fica de fora);
 *  - liga o seletor segmentado [data-segmentos-para="id"] ao <select> que o JS da listagem lê e grava.
 */
(function () {
    "use strict";

    var ROTA = /^(.*\/general\/providers)(\/(?:create|edit\/[^\/]+|view\/[^\/]+))?\/?$/;
    var saindo = false;

    function paraPrevia(endereco) {
        try {
            var url = new URL(endereco, location.href);
            if (url.origin !== location.origin) return null;
            var partes = url.pathname.match(ROTA);
            if (!partes) return null;
            url.pathname = partes[1] + "/nova" + (partes[2] || "");
            return url.href;
        } catch (e) {
            return null;
        }
    }

    // Links (grid, prévia lateral, barra de ações do formulário): troca o destino antes do clique seguir
    document.addEventListener("click", function (e) {
        var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
        if (!link) return;
        if (link.hasAttribute("data-sem-previa")) {
            saindo = true;
            return;
        }
        var destino = paraPrevia(link.getAttribute("href"));
        if (destino) link.setAttribute("href", destino);
    }, true);

    // Redirecionamentos feitos pelo JS (duplo clique/Enter na grid, voltar depois de salvar)
    if (window.navigation && typeof window.navigation.addEventListener === "function") {
        window.navigation.addEventListener("navigate", function (e) {
            if (saindo || !e.cancelable || e.hashChange || e.downloadRequest) return;
            var destino = paraPrevia(e.destination.url);
            if (!destino || destino === e.destination.url) return;
            e.preventDefault();
            location.assign(destino);
        });
    }

    // Seletor segmentado espelhando um <select>
    function ligarSegmentos(grupo) {
        var select = document.getElementById(grupo.getAttribute("data-segmentos-para"));
        if (!select) return;
        var botoes = Array.prototype.slice.call(grupo.querySelectorAll("[data-valor]"));
        var sincronizar = function () {
            botoes.forEach(function (b) {
                b.setAttribute("aria-pressed", b.getAttribute("data-valor") === select.value ? "true" : "false");
            });
        };
        botoes.forEach(function (b) {
            b.addEventListener("click", function () {
                if (select.value === b.getAttribute("data-valor")) return;
                select.value = b.getAttribute("data-valor");
                select.dispatchEvent(new Event("change", { bubbles: true }));
                sincronizar();
            });
        });
        // O JS da listagem grava o select sem disparar evento (filtros restaurados e "Limpar"): acompanha pela grid
        if (window.jQuery) window.jQuery(document).on("draw.dt", sincronizar);
        var limpar = document.getElementById("btnLimparFiltros");
        if (limpar) limpar.addEventListener("click", function () { setTimeout(sincronizar); });
        select.addEventListener("change", sincronizar);
        sincronizar();
        setTimeout(sincronizar, 300);
    }

    function iniciar() {
        Array.prototype.forEach.call(document.querySelectorAll("[data-segmentos-para]"), ligarSegmentos);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
    else iniciar();
})();
