<?php
/*
 * Tamanho das letras (Fonte_helper.php): incluído no <head> dos templates logo no início, antes dos CSS.
 * O <html> já sai do servidor com o nível (atributos_tamanho_fonte()); aqui só se guarda a cópia no navegador
 * e, quando o servidor não soube o nível (API fora do ar e nada na sessão), aplica-se a cópia — sem piscar.
 */
?>
<script>
    (function () {
        var h = document.documentElement, chave = <?= json_encode(chave_tamanho_fonte()) ?>;
        var niveis = <?= json_encode(tamanho_fonte_niveis()) ?>;
        var base = <?= json_encode(tamanho_fonte_base()) ?>;
        window.SAX_FONTE = { chave: chave, niveis: niveis, base: base };
        try {
            var nivel = h.getAttribute('data-fonte');
            if (nivel) {
                localStorage.setItem(chave, nivel);
            } else {
                nivel = localStorage.getItem(chave);
                if (niveis[nivel]) {
                    h.setAttribute('data-fonte', nivel);
                    h.style.fontSize = Math.round(base * niveis[nivel]) / 100 + '%';
                }
            }
        } catch (e) {}
    })();
</script>
