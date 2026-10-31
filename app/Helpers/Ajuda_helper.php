<?php

/**
 * Ajuda das telas: cada tela nova ou refeita tem um post na wiki (https://www.xkeysti.com.br/wiki/)
 * e um botão "Ajuda" no cabeçalho que abre esse post em outra aba.
 */

const WIKI_URL = 'https://www.xkeysti.com.br/wiki/';

/**
 * Botão "Ajuda" do cabeçalho da tela (primeiro item de .tela-acoes).
 * $slug: endereço do post na wiki, ex.: 'saxweb-cadastro-de-unidades-de-medida'.
 * $ancora: seção do post (id do título), quando um post explica várias telas (ex.: cadastros da produção).
 */
function botao_ajuda(string $slug, string $assunto = 'esta tela', string $ancora = ''): string
{
    $url = WIKI_URL . trim($slug, '/') . '/' . ($ancora !== '' ? '#' . rawurlencode($ancora) : '');
    return '<a href="' . htmlspecialchars($url, ENT_QUOTES) . '" target="_blank" rel="noopener" class="btn btn-outline-info btn-ajuda" '
        . 'title="' . htmlspecialchars('Como funciona ' . $assunto . ' (abre em outra aba)', ENT_QUOTES) . '">'
        . '<i class="fas fa-question-circle mr-1"></i> Ajuda</a>';
}
