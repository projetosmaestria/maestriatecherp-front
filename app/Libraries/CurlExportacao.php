<?php

namespace App\Libraries;

use CodeIgniter\HTTP\CURLRequest;
use CodeIgniter\HTTP\Response;
use CodeIgniter\HTTP\ResponseInterface;
use CodeIgniter\HTTP\URI;
use Config\App;

/**
 * Cliente HTTP da API usado só na exportação em segundo plano (Notificacoes::processarExportacao): o exportar() das
 * telas busca a listagem inteira numa chamada (limit -1) com espera de 120 s, pensada para o download na hora.
 * Em segundo plano não há navegador esperando, e listagens grandes demoram mais (ex.: 37 mil clientes num servidor
 * próprio de cliente levam 134 s): aqui toda chamada espera pelo menos TIMEOUT segundos.
 */
class CurlExportacao extends CURLRequest
{
    public const TIMEOUT = 900;

    public static function criar(array $opcoes): self
    {
        $config = config(App::class);
        return new self($config, new URI($opcoes['baseURI'] ?? null), new Response($config), $opcoes);
    }

    public function request($method, string $url, array $options = []): ResponseInterface
    {
        $options['timeout'] = max((float) ($options['timeout'] ?? 0), self::TIMEOUT);
        return parent::request($method, $url, $options);
    }
}
