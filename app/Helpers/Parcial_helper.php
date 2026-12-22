<?php

if (!function_exists('parcial')) {
    /**
     * Pedaço de tela com dados só dele. O view() comum guarda os dados para as chamadas seguintes (Config\View::$saveData):
     * um campo opcional passado numa parte apareceria nas outras partes da mesma página.
     */
    function parcial(string $view, array $dados = []): string
    {
        return view($view, $dados, ['saveData' => false]);
    }
}
