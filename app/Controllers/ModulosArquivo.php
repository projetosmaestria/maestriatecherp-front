<?php

namespace App\Controllers;

use App\Libraries\ModulosInstalados;

/**
 * GET modulos/arquivo/<nome>/<caminho> — arquivos estáticos (JS, CSS, imagens) da pasta web/public de um módulo
 * contratado à parte instalado ao lado do front (ver App\Libraries\ModulosInstalados). Só com login (filtro auth) e
 * com a licença da empresa; só tipos estáticos conhecidos e só dentro da pasta public do módulo.
 * Os JS do módulo importam os helpers do Maestria ERP pelo caminho relativo a esta URL (../../../../dist/js/helpers/...).
 */
class ModulosArquivo extends BaseController
{
    private const TIPOS = [
        'js' => 'text/javascript', 'mjs' => 'text/javascript', 'css' => 'text/css', 'json' => 'application/json',
        'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif',
        'webp' => 'image/webp', 'woff2' => 'font/woff2', 'mp3' => 'audio/mpeg', 'ogg' => 'audio/ogg', 'wav' => 'audio/wav',
    ];

    public function index(string $nome, ...$partes)
    {
        $modulo = ModulosInstalados::porNome($nome);
        $caminho = implode('/', $partes);
        $extensao = strtolower(pathinfo($caminho, PATHINFO_EXTENSION));
        if ($modulo === null || !modulo_licenciado($modulo['nome']) || !isset(self::TIPOS[$extensao])) {
            return $this->response->setStatusCode(404)->setBody('');
        }

        $base = realpath($modulo['pasta'] . '/public');
        $arquivo = $base ? realpath($base . '/' . $caminho) : false;
        if ($arquivo === false || strpos($arquivo, $base . DIRECTORY_SEPARATOR) !== 0 || !is_file($arquivo)) {
            return $this->response->setStatusCode(404)->setBody('');
        }

        return $this->response
            ->setHeader('Content-Type', self::TIPOS[$extensao] . (in_array($extensao, ['js', 'mjs', 'css', 'json', 'svg'], true) ? '; charset=UTF-8' : ''))
            ->setHeader('Cache-Control', 'private, max-age=86400')
            ->setHeader('X-Content-Type-Options', 'nosniff')
            ->setBody((string) file_get_contents($arquivo));
    }
}
