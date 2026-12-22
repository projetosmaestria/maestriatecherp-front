/*
 * Sessão encerrada por inatividade (app/Helpers/Inatividade_helper.php; dados em window.SAX_INATIVIDADE).
 *
 * - A última interação é dividida entre as abas (localStorage): mexer em qualquer uma mantém todas.
 * - Passado o tempo, a primeira interação não chega à tela: ela é coberta e a sessão é encerrada (POST auth/inatividade).
 * - O login abre dentro da cobertura (iframe com auth?retomar=1). Quando termina, a cobertura sai e a tela está como
 *   ficou, com o que não foi salvo. As outras abas cobertas voltam junto. Se outra pessoa entrar, vai para o início.
 * - Consultas automáticas (sino, painéis) não contam como uso: só mouse, teclado, toque e rolagem do usuário.
 */
(function () {
    "use strict";
    var cfg = window.SAX_INATIVIDADE;
    if (!cfg || window.SaxInatividade) return;

    // Tela aberta dentro da cobertura de outra (login que terminou numa página comum): quem trata é a de fora
    try {
        if (window.parent !== window && window.parent.SaxInatividade && window.parent.SaxInatividade.coberta()) {
            window.parent.SaxInatividade.retomar({ quem: cfg.quem, token: window.session_token || "", destino: location.href });
            return;
        }
    } catch (e) { /* página de outra origem */ }

    var LIMITE = cfg.minutos * 60000;
    var AVISAR_A_CADA = 60000; // atividade informada ao servidor
    var GRAVAR_A_CADA = 2000;  // atividade gravada para as outras abas
    var CHAVE_ATIVIDADE = "saxweb_atividade:" + cfg.base;
    var CHAVE_AVISO = "saxweb_atividade_aviso:" + cfg.base;
    var CHAVE_ENTROU = "saxweb_entrou:" + cfg.base;
    var ultima = Date.now();
    var gravada = 0;
    var avisada = 0;
    var dialogo = null;
    var coberta = false;
    var ponteiro = "";
    var focoAntes = null;

    function ler(chave) {
        try { return Number(localStorage.getItem(chave)) || 0; } catch (e) { return 0; }
    }
    function gravar(chave, valor) {
        try { localStorage.setItem(chave, valor); } catch (e) { /* armazenamento indisponível: vale só esta aba */ }
    }
    // Relógio do computador atrasado depois de gravar: horário no futuro não vale
    function ultimaAtividade() {
        var outras = ler(CHAVE_ATIVIDADE);
        return Math.max(ultima, outras <= Date.now() ? outras : 0);
    }
    function vencida() { return Date.now() - ultimaAtividade() >= LIMITE; }

    function enviar(caminho) {
        return fetch(cfg.base + "/auth/" + caminho, {
            method: "POST",
            credentials: "same-origin",
            headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" },
        }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }

    function registrar() {
        var agora = Date.now();
        ultima = agora;
        if (agora - gravada >= GRAVAR_A_CADA) {
            gravada = agora;
            gravar(CHAVE_ATIVIDADE, agora);
        }
        var aviso = Math.max(avisada, Math.min(ler(CHAVE_AVISO), agora));
        if (agora - aviso >= AVISAR_A_CADA) {
            avisada = agora;
            gravar(CHAVE_AVISO, agora);
            enviar("atividade").then(function (r) { if (r && r.inativa) cobrir(); });
        }
    }

    function montar() {
        var estilo = document.createElement("style");
        estilo.textContent =
            "#saxInatividade{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#f4f6f9;filter:none!important}" +
            "#saxInatividade[open]{display:flex;flex-direction:column}" +
            "#saxInatividade::backdrop{background:#f4f6f9}" +
            "#saxInatividade .inat-faixa{flex:none;display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;justify-content:center;padding:12px 16px;background:#1e1d3f;color:#fff;font:500 15px/1.4 Poppins,'Source Sans Pro',Arial,sans-serif;text-align:center}" +
            "#saxInatividade .inat-faixa button{background:none;border:0;padding:2px;color:#fff;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer}" +
            "#saxInatividade iframe{flex:1;width:100%;min-height:0;border:0;filter:none!important}";
        document.head.appendChild(estilo);

        dialogo = document.createElement("dialog");
        dialogo.id = "saxInatividade";
        dialogo.setAttribute("aria-labelledby", "saxInatividadeAviso");
        var faixa = document.createElement("div");
        faixa.className = "inat-faixa";
        var texto = document.createElement("span");
        texto.id = "saxInatividadeAviso";
        texto.setAttribute("role", "alert");
        texto.textContent = cfg.aviso;
        var recarregar = document.createElement("button");
        recarregar.type = "button";
        recarregar.textContent = "O login não abriu? Recarregar a página";
        recarregar.title = "O que não foi salvo nesta tela se perde";
        recarregar.addEventListener("click", function () { location.reload(); });
        faixa.append(texto, recarregar);
        dialogo.append(faixa);
        // Esc não fecha
        dialogo.addEventListener("cancel", function (e) { e.preventDefault(); });
        dialogo.addEventListener("close", function () { if (coberta) dialogo.showModal(); });
        // Clique e tecla na cobertura não chegam à página (que fecharia menus e listas abertas)
        ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "touchstart", "touchend", "keydown", "keyup", "focusin", "focusout"].forEach(function (tipo) {
            dialogo.addEventListener(tipo, function (e) { e.stopPropagation(); });
        });
        document.body.appendChild(dialogo);
    }

    function abrirLogin() {
        if (!coberta || dialogo.querySelector("iframe")) return;
        var quadro = document.createElement("iframe");
        quadro.title = "Entrar no Maestria ERP";
        quadro.src = cfg.base + "/auth?retomar=1&quem=" + encodeURIComponent(cfg.quem) + "&modulo=" + encodeURIComponent(cfg.modulo);
        quadro.addEventListener("load", function () { try { quadro.contentWindow.focus(); } catch (e) { /* ok */ } });
        dialogo.append(quadro);
    }

    function cobrir() {
        if (coberta) return;
        coberta = true;
        focoAntes = document.activeElement;
        if (!dialogo) montar();
        dialogo.showModal(); // camada do topo: fica acima de modais e avisos e deixa o resto da página sem interação
        enviar("inatividade").then(function (r) {
            // O servidor viu uso mais recente (ex.: armazenamento do navegador bloqueado, com outra aba em uso)
            if (r && r.ativa) return descobrir();
            abrirLogin();
        });
    }

    function descobrir() {
        coberta = false;
        ultima = Date.now();
        gravada = 0;
        if (dialogo) {
            var quadro = dialogo.querySelector("iframe");
            if (quadro) quadro.remove();
            if (dialogo.open) dialogo.close();
        }
        if (focoAntes && focoAntes.focus) focoAntes.focus({ preventScroll: true });
        focoAntes = null;
        registrar();
    }

    /** Alguém entrou: a mesma pessoa, na mesma empresa, continua na tela; outra vai para o início */
    function retomar(dados, deOutraAba) {
        if (!coberta) return;
        if (dados.token) {
            window.session_token = dados.token;
            gravar("x-access-token", dados.token);
        }
        if (!deOutraAba) {
            gravar(CHAVE_ATIVIDADE, Date.now());
            gravar(CHAVE_ENTROU, JSON.stringify({ quem: dados.quem, em: Date.now() }));
        }
        if (dados.quem !== cfg.quem) {
            location.href = dados.destino || cfg.base + "/modulos";
            return;
        }
        descobrir();
    }

    window.SaxInatividade = { retomar: retomar, coberta: function () { return coberta; } };

    function aoInteragir(e) {
        if (coberta) {
            if (dialogo && dialogo.contains(e.target)) return;
            if (e.cancelable) e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }
        // O navegador repete o "mover o mouse" quando a tela muda embaixo dele (painel que se atualiza sozinho)
        if (e.type === "pointermove") {
            var posicao = e.screenX + "," + e.screenY;
            var antes = ponteiro;
            ponteiro = posicao;
            if (antes === "" || posicao === antes) return;
        }
        if (vencida()) {
            if (e.cancelable) e.preventDefault();
            e.stopImmediatePropagation();
            cobrir();
            return;
        }
        registrar();
    }
    ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "touchmove"].forEach(function (tipo) {
        window.addEventListener(tipo, aoInteragir, { capture: true, passive: tipo === "wheel" || tipo.indexOf("touch") === 0 });
    });
    // O resto do clique ou da tecla que cobriu a tela também não chega a ela
    ["mousedown", "mouseup", "pointerup", "click", "dblclick", "contextmenu", "touchend", "keypress", "keyup", "beforeinput", "submit"].forEach(function (tipo) {
        window.addEventListener(tipo, function (e) { if (coberta) aoInteragir(e); }, true);
    });

    // Voltar para a aba, ou para a página pelo botão Voltar, também é mexer
    function conferir() { if (!coberta && document.visibilityState === "visible" && vencida()) cobrir(); }
    document.addEventListener("visibilitychange", conferir);
    window.addEventListener("focus", conferir);
    window.addEventListener("pageshow", function (e) { if (e.persisted) conferir(); });

    window.addEventListener("storage", function (e) {
        if (e.key !== CHAVE_ENTROU || !e.newValue || !coberta) return;
        try {
            retomar({ quem: JSON.parse(e.newValue).quem, token: localStorage.getItem("x-access-token") || "" }, true);
        } catch (erro) { /* valor inválido */ }
    });

    // O servidor acabou de abrir esta página, que já contou como uso
    gravada = avisada = ultima;
    gravar(CHAVE_ATIVIDADE, ultima);
    gravar(CHAVE_AVISO, ultima);
})();
