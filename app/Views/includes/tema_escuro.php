<?php
/*
 * Tema escuro do Maestria ERP (botão sol/lua ao lado do sino). Incluído no <head> de templates/admin_template.php,
 * templates/login_template.php e modulos/novo.php.
 *
 * Só visual e sem mexer nas telas: no escuro, a página inteira passa por um filtro que inverte o claro e o escuro
 * mantendo os tons (invert + hue-rotate). Imagens, vídeos, gráficos e o que já é escuro de propósito (menu lateral,
 * faixas da marca) são desinvertidos para ficarem com as cores originais. A impressão sai sempre no claro.
 *
 * A escolha fica no navegador (localStorage "saxweb_tema" = "escuro" | "claro"), independente do login: vale ao
 * recarregar, depois de sair, na tela de login e ao fechar e abrir o navegador. O botão é qualquer elemento com
 * data-acao="alternar-tema" (o ícone dentro dele vira sol no claro e lua no escuro).
 */
?>
<style>
    @media screen {
        html[data-tema="escuro"] { filter: invert(.9) hue-rotate(180deg); background: #fff; }
        /* Desinverte mídias e blocos já escuros (sem desinverter duas vezes o que está dentro deles) */
        html[data-tema="escuro"] :is(img, video, iframe, canvas, picture, object, embed, [style*="background-image"], .main-sidebar, .login-lado, .banner):not(:is(.main-sidebar, .login-lado, .banner) *) {
            filter: invert(1) hue-rotate(180deg);
        }
    }
    [data-acao="alternar-tema"] .fa-sun { color: #d9910f; }
</style>
<script>
    (function () {
        var CHAVE = 'saxweb_tema', html = document.documentElement;
        function escuro() { return html.getAttribute('data-tema') === 'escuro'; }
        function atualizarBotoes() {
            var e = escuro(), dica = e ? 'Tema escuro ativo: clique para usar o tema claro' : 'Tema claro ativo: clique para usar o tema escuro';
            document.querySelectorAll('[data-acao="alternar-tema"]').forEach(function (b) {
                b.setAttribute('title', dica);
                b.setAttribute('aria-label', dica);
                b.setAttribute('aria-pressed', e ? 'true' : 'false');
                var i = b.querySelector('i');
                if (i) i.className = e ? 'fas fa-moon' : 'fas fa-sun';
            });
        }
        function aplicar(tema) {
            if (tema === 'escuro') html.setAttribute('data-tema', 'escuro'); else html.removeAttribute('data-tema');
            atualizarBotoes();
        }
        try { if (localStorage.getItem(CHAVE) === 'escuro') aplicar('escuro'); } catch (e) {}
        document.addEventListener('DOMContentLoaded', atualizarBotoes);
        document.addEventListener('click', function (ev) {
            if (!ev.target.closest || !ev.target.closest('[data-acao="alternar-tema"]')) return;
            ev.preventDefault();
            var novo = escuro() ? 'claro' : 'escuro';
            aplicar(novo);
            try { localStorage.setItem(CHAVE, novo); } catch (e) {}
        });
        // Outra aba trocou o tema: acompanha
        window.addEventListener('storage', function (ev) { if (ev.key === CHAVE) aplicar(ev.newValue === 'escuro' ? 'escuro' : 'claro'); });
    })();
</script>
