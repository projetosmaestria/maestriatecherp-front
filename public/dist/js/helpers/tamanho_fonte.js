/*
 * Menu do usuário > Tamanho das letras (templates/admin_template.php e a tela inicial modulos/novo.php).
 *
 * Abre a escolha entre Pequeno (90%), Normal (100%), Grande (112%), Muito grande (125%) ou o padrão do sistema
 * (Parâmetros > Parâmetros do sistema > Aparência do Maestria ERP). A escolha muda a página na hora (prévia: font-size do
 * <html>; os CSS usam rem) e "Salvar" grava na API (PUT /preferencias_usuario), para valer em qualquer computador.
 * "Cancelar" volta ao tamanho de antes. O template já sai com o tamanho certo (app/Helpers/Fonte_helper.php).
 *
 * Script comum (não é módulo ES): usa api_url/headers de dist/js/api_config.js e o Swal da página.
 */
(function () {
    "use strict";

    var NIVEIS = (window.SAX_FONTE && window.SAX_FONTE.niveis) || { pequeno: 90, normal: 100, grande: 112, muito_grande: 125 };
    // Base do projeto (Fonte_helper.php tamanho_fonte_base): os níveis valem sobre ela
    var BASE = (window.SAX_FONTE && window.SAX_FONTE.base) || 90;
    var ROTULOS = { pequeno: "Pequeno", normal: "Normal", grande: "Grande", muito_grande: "Muito grande" };
    var COR = "#1e1d3f";

    function nivelAtual() {
        var n = document.documentElement.getAttribute("data-fonte");
        return NIVEIS[n] ? n : "normal";
    }

    function aplicar(nivel) {
        if (!NIVEIS[nivel]) nivel = "normal";
        var h = document.documentElement;
        h.setAttribute("data-fonte", nivel);
        h.style.fontSize = Math.round(BASE * NIVEIS[nivel]) / 100 + "%";
        // Grids (DataTables responsivo), gráficos e menus recalculam a largura
        try { window.dispatchEvent(new Event("resize")); } catch (e) {}
    }

    function guardarNoNavegador(nivel) {
        try { if (window.SAX_FONTE && window.SAX_FONTE.chave) localStorage.setItem(window.SAX_FONTE.chave, nivel); } catch (e) {}
    }

    function requisicao(metodo, corpo) {
        var base = window.api_url || "";
        return fetch(base + "/preferencias_usuario", {
            method: metodo,
            headers: window.headers || { "Content-Type": "application/json" },
            body: corpo ? JSON.stringify(corpo) : undefined,
        }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (dados) { return { ok: r.ok, status: r.status, dados: dados || {} }; });
        });
    }

    function estilo() {
        if (document.getElementById("tf-estilo")) return;
        var css = document.createElement("style");
        css.id = "tf-estilo";
        css.textContent = [
            ".tf-opcoes { display: grid; gap: 8px; margin: 4px 0 0; text-align: left; }",
            ".tf-opcao { display: flex; align-items: center; gap: 12px; margin: 0; padding: 10px 12px; border: 1px solid #e3e8ee; border-radius: 10px; cursor: pointer; font-weight: 400; }",
            ".tf-opcao:hover { border-color: #cfd8e2; background: #f8fafc; }",
            ".tf-opcao:has(input:checked) { border-color: " + COR + "; background: #e3f5f4; }",
            ".tf-opcao input { margin: 0; accent-color: " + COR + "; flex: 0 0 auto; }",
            ".tf-opcao:has(input:focus-visible) { outline: 2px solid #06918b; outline-offset: 2px; }",
            ".tf-texto { flex: 1 1 auto; min-width: 0; line-height: 1.3; }",
            ".tf-texto strong { display: block; font-weight: 600; color: #1e1d3f; }",
            ".tf-texto small { display: block; color: #5b6b7c; }",
            ".tf-amostra { flex: 0 0 auto; color: #1e1d3f; font-weight: 600; line-height: 1; }",
            ".tf-ajuda { margin: 10px 0 0; font-size: .8125em; color: #5b6b7c; text-align: left; }",
        ].join("\n");
        document.head.appendChild(css);
    }

    function opcao(valor, titulo, detalhe, amostraPx, marcado) {
        return '<label class="tf-opcao">' +
            '<input type="radio" name="tf_nivel" value="' + valor + '"' + (marcado ? " checked" : "") + ">" +
            '<span class="tf-texto"><strong>' + titulo + "</strong><small>" + detalhe + "</small></span>" +
            (amostraPx ? '<span class="tf-amostra" aria-hidden="true" style="font-size:' + amostraPx + 'px">Aa</span>' : "") +
            "</label>";
    }

    function abrir() {
        if (typeof Swal === "undefined") return;
        estilo();
        var antes = nivelAtual();
        Swal.fire({ title: "Tamanho das letras", html: "Carregando…", showConfirmButton: false, didOpen: function () { Swal.showLoading(); } });

        requisicao("GET").then(function (r) {
            var info = (r.ok && r.dados.tamanho_fonte) || { escolhido: null, padrao: "normal", tamanho: antes };
            var padrao = NIVEIS[info.padrao] ? info.padrao : "normal";
            var marcado = info.escolhido && NIVEIS[info.escolhido] ? info.escolhido : "";
            var html = '<div class="tf-opcoes" role="radiogroup" aria-label="Tamanho das letras">' +
                opcao("", "Usar o padrão do sistema", ROTULOS[padrao] + " (" + NIVEIS[padrao] + "%)", 0, marcado === "") +
                Object.keys(NIVEIS).map(function (n) {
                    return opcao(n, ROTULOS[n], NIVEIS[n] + "%" + (n === "normal" ? " (tamanho original)" : ""), Math.round(14 * BASE / 100 * NIVEIS[n] / 100), marcado === n);
                }).join("") +
                "</div>" +
                '<p class="tf-ajuda">A página muda na hora para você conferir. Ao salvar, o tamanho vale para o seu usuário em qualquer computador.</p>';

            return Swal.fire({
                title: "Tamanho das letras",
                html: html,
                showCancelButton: true,
                confirmButtonText: "Salvar",
                cancelButtonText: "Cancelar",
                confirmButtonColor: COR,
                reverseButtons: true,
                focusConfirm: false,
                didOpen: function (popup) {
                    var marcadoEl = popup.querySelector('input[name="tf_nivel"]:checked');
                    if (marcadoEl) marcadoEl.focus();
                    popup.querySelectorAll('input[name="tf_nivel"]').forEach(function (el) {
                        el.addEventListener("change", function () { aplicar(el.value || padrao); });
                    });
                },
                preConfirm: function () {
                    var el = Swal.getPopup().querySelector('input[name="tf_nivel"]:checked');
                    var valor = el ? el.value : "";
                    return requisicao("PUT", { tamanho_fonte: valor || null }).then(function (g) {
                        if (!g.ok) {
                            Swal.showValidationMessage((g.dados && g.dados.message) || "Não foi possível gravar o tamanho das letras agora. Tente novamente.");
                            return false;
                        }
                        return (g.dados.tamanho_fonte && g.dados.tamanho_fonte.tamanho) || valor || padrao;
                    }).catch(function () {
                        Swal.showValidationMessage("Não foi possível falar com o servidor agora. Tente novamente.");
                        return false;
                    });
                },
            }).then(function (res) {
                if (res.isConfirmed && res.value) {
                    aplicar(res.value);
                    guardarNoNavegador(res.value);
                    if (window.toastr) window.toastr.success("Tamanho das letras gravado.");
                } else {
                    aplicar(antes);
                }
            });
        }).catch(function () {
            aplicar(antes);
            Swal.fire({ icon: "error", title: "Tamanho das letras", text: "Não foi possível carregar a sua preferência agora. Tente novamente.", confirmButtonColor: COR, confirmButtonText: "Entendi" });
        });
    }

    document.addEventListener("click", function (e) {
        var alvo = e.target.closest && e.target.closest('[data-acao="tamanho-fonte"]');
        if (!alvo) return;
        e.preventDefault();
        var detalhes = alvo.closest("details");
        if (detalhes) detalhes.open = false;
        abrir();
    });

    window.abrirTamanhoFonte = abrir;
})();
