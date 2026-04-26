<?php

namespace App\Filters;

use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;

class AutoPathFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null) {}

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        $body = $response->getBody();
        $contentType = $response->getHeaderLine('Content-Type');

        // Processa HTML e JSON
        if (strpos($contentType, 'text/html') === false && strpos($contentType, 'application/json') === false) {
            return;
        }

        $baseUrl = config('App')->baseURL;
        $subfolder = parse_url($baseUrl, PHP_URL_PATH);
        
        if ($subfolder && $subfolder !== '/') {
            $subfolder = rtrim($subfolder, '/') . '/';
            
            // Lista de pastas e rotas conhecidas do projeto
            $folders = ['css', 'imgs', 'icones', 'logos', 'dist', 'plugins', 'login2', 'map', 'owlcarousel', 'fullcalendar', 'modulos', 'auth', 'assets', 'uploads', 'general', 'admin', 'api', 'financial', 'purchase', 'products', 'costs_center', 'users'];
            
            // 1. Injeta BASE_URL no head para uso em scripts JS externos
            $jsBase = "<script>var BASE_URL = '" . rtrim($baseUrl, '/') . "'; var SUBFOLDER = '" . rtrim($subfolder, '/') . "';</script>";
            $body = str_ireplace('</head>', $jsBase . '</head>', $body);

            // 2. Substitui caminhos que começam com / e uma das pastas ou rotas (ex: "/general/...")
            // Captura se for seguido por barra, aspas ou ? (query string)
            $pattern = '/(["\'])\/(' . implode('|', $folders) . ')([\/"\'\?])/i';
            $body = preg_replace($pattern, '$1' . $subfolder . '$2$3', $body);
            
            // 4. Limpeza de caminhos relativos legados (../../ ou ../)
            $body = preg_replace('/(["\'])\.\.\/\.\.\/(' . implode('|', $folders) . ')\//i', '$1' . $subfolder . '$2/', $body);
            $body = preg_replace('/(["\'])\.\.\/(' . implode('|', $folders) . ')\//i', '$1' . $subfolder . '$2/', $body);

            // 5. Limpeza de "public/" caso tenha sobrado
            $body = str_replace($subfolder . 'public/', $subfolder, $body);
            
            $response->setBody($body);
        }
    }
}
