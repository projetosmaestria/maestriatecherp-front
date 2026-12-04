<?php

/*
 * Tamanho das letras do Maestria ERP (app/Common.php inclui este arquivo).
 *
 * Cada usuário escolhe o seu no menu do usuário > Tamanho das letras (public/dist/js/helpers/tamanho_fonte.js,
 * gravado na API em PUT /preferencias_usuario); quem não escolheu segue o padrão de Parâmetros > Parâmetros do
 * sistema > Aparência do Maestria ERP. O valor que vale vem da API em GET /auth/acesso (acesso_usuario(), uma consulta
 * por página), e o template já sai com ele no <html> (font-size em %), antes de desenhar a página. Os CSS do
 * projeto usam rem, então tudo acompanha. Se a API não responder, vale o último guardado na sessão e, sem ele, a
 * cópia do navegador (localStorage, script de includes/tamanho_fonte_head.php).
 */

/**
 * Base do tamanho das letras do projeto (14/11/2026: tudo 10% menor, inclusive o menu). Os níveis do usuário valem
 * sobre ela: Normal = 90% do tamanho do navegador, Pequeno = 81%, Grande ≈ 101%, Muito grande ≈ 113%.
 */
if (!function_exists('tamanho_fonte_base')) {
    function tamanho_fonte_base(): int
    {
        return 90;
    }
}

/** Percentual do font-size do <html> para o nível (base × nível). */
if (!function_exists('tamanho_fonte_percentual')) {
    function tamanho_fonte_percentual(string $nivel = ''): float
    {
        $niveis = tamanho_fonte_niveis();
        return round(tamanho_fonte_base() * ($niveis[$nivel] ?? 100) / 100, 2);
    }
}

/** Níveis (relativos à base) escolhidos pelo usuário. */
if (!function_exists('tamanho_fonte_niveis')) {
    function tamanho_fonte_niveis(): array
    {
        return ['pequeno' => 90, 'normal' => 100, 'grande' => 112, 'muito_grande' => 125];
    }
}

/** Nível do usuário logado ('' quando ainda não se sabe: sem login, API fora do ar e nada na sessão). */
if (!function_exists('tamanho_fonte')) {
    function tamanho_fonte(): string
    {
        if (!session()->get('logged_in')) {
            return '';
        }
        $acesso = function_exists('acesso_usuario') ? acesso_usuario() : [];
        $nivel = (string) ($acesso['tamanho_fonte'] ?? session()->get('tamanho_fonte') ?? '');
        return array_key_exists($nivel, tamanho_fonte_niveis()) ? $nivel : '';
    }
}

/** Atributos do <html>: data-fonte e o font-size em % já com a base (ex.: ' data-fonte="grande" style="font-size:100.8%"'). */
if (!function_exists('atributos_tamanho_fonte')) {
    function atributos_tamanho_fonte(): string
    {
        $nivel = tamanho_fonte();
        $estilo = ' style="font-size:' . tamanho_fonte_percentual($nivel) . '%"';
        return ($nivel === '' ? '' : ' data-fonte="' . $nivel . '"') . $estilo;
    }
}

/** Chave da cópia no navegador (localStorage), separada por empresa e usuário. */
if (!function_exists('chave_tamanho_fonte')) {
    function chave_tamanho_fonte(): string
    {
        $usuario = session()->get('user_data')['id'] ?? '';
        $empresa = function_exists('empresa_cnpj') ? (string) empresa_cnpj() : '';
        return 'saxweb_fonte_' . preg_replace('/\D/', '', $empresa) . '_' . $usuario;
    }
}
