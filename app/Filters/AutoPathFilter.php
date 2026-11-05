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

        // Lista de pastas estaticas e rotas conhecidas do projeto
        $folders = [
            'css', 'imgs', 'icones', 'logos', 'dist', 'plugins', 'login2', 'map', 'owlcarousel', 
            'fullcalendar', 'planilhas', 'assets', 'uploads', 'modulos', 'auth', 'general', 
            'admin', 'api', 'financial', 'purchase', 'purchases', 'products', 'costs_center', 
            'users', 'param', 'sales', 'ppcp', 'project', 'crm', 'configs', 'clientes', 'dashboard', 'upload', 'notificacoes', 'realty'
        ];

        // Detecta a subpasta dinamicamente a partir da execução do servidor
        $scriptName = $_SERVER['SCRIPT_NAME'] ?? '';
        $detectedSubfolder = str_replace('\\', '/', dirname($scriptName));
        
        // Remove /public se houver no final (comum no CodeIgniter)
        if (preg_match('/(.*)\/public$/i', $detectedSubfolder, $matches)) {
            $detectedSubfolder = $matches[1];
        }
        
        if ($detectedSubfolder === '/' || $detectedSubfolder === '\\' || $detectedSubfolder === '.') {
            $detectedSubfolder = ''; // Está na raiz do domínio
        }
        
        $subfolder = $detectedSubfolder; // Ex: /rjtubos ou vazio

        // Se nao detectou por SCRIPT_NAME, verifica se ha subpasta configurada no App->baseURL
        if ($subfolder === '') {
            $appConfig = config('App');
            if (!empty($appConfig->baseURL)) {
                $configuredPath = trim(parse_url($appConfig->baseURL, PHP_URL_PATH) ?? '', '/');
                if (!empty($configuredPath)) {
                    $subfolder = '/' . $configuredPath;
                }
            }
        }

        // Se ainda estiver vazio, detecta dinamicamente via REQUEST_URI (util para proxy reverso multi-tenant)
        if ($subfolder === '' && !empty($_SERVER['REQUEST_URI'])) {
            $uriPath = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '';
            $uriSegments = array_values(array_filter(explode('/', trim($uriPath, '/'))));
            if (!empty($uriSegments)) {
                $firstSegment = strtolower($uriSegments[0]);
                $knownRoots = array_merge($folders, ['index.php', 'home', 'login', 'logout', 'favicon.ico', 'robots.txt']);
                // Se o primeiro segmento nao for uma rota ou arquivo conhecido, trata-se da subpasta do tenant
                if (!in_array($firstSegment, $knownRoots) && strpos($firstSegment, '.') === false) {
                    $subfolder = '/' . $uriSegments[0];
                }
            }
        }
        
        // Define o protocolo: usa o esquema real da requisição (respeita HTTPS local via TLS ou proxy),
        // e só cai para HTTP quando for localhost/127.0.0.1 servido sem TLS.
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        $hostOnly = strtolower(explode(':', $host)[0]);
        $isLocal = ($hostOnly === 'localhost' || $hostOnly === '127.0.0.1' || strpos($host, 'localhost') !== false || strpos($host, '127.0.0.1') !== false);
        $isHttps = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on');
        
        if ($isLocal) {
            $protocol = $isHttps ? 'https' : 'http';
        } else {
            $isProxyHttps = (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
            $protocol = ($isHttps || $isProxyHttps || !$isLocal) ? 'https' : 'http';
        }
        
        $correctBaseUrl = $protocol . "://" . $host . $subfolder;

        // Injeta e corrige as variáveis JS de base
        $jsBase = "<script>var BASE_URL = '" . $correctBaseUrl . "'; var SUBFOLDER = '" . $subfolder . "';</script>";
        $body = str_ireplace('</head>', $jsBase . '</head>', $body);
        
        // Sobrescreve var base_url se ele foi gerado pelo template para garantir a versão HTTPS
        $body = preg_replace('/var base_url = \'(.*?)\';/i', "var base_url = '" . $correctBaseUrl . "';", $body);

        // Define a base com barra para a substituição de URLs no HTML
        $subfolderComBarra = $subfolder !== '' ? $subfolder . '/' : '/';
        
        // Substitui URLs absolutas ou relativas pelas URLs corretas com a subpasta
        // Isso remove o HTTP/HTTPS gerado pelo CodeIgniter e transforma num caminho relativo do tipo "/rjtubos/plugins/..."
        // O navegador automaticamente assume o protocolo seguro ao carregar os recursos.
        $hostEscaped = preg_quote($host, '/');
        $pattern = '/(["\'])(?:https?:\/\/' . $hostEscaped . '(?::\d+)?)?\/(' . implode('|', $folders) . ')([\/"\'\?])/i';
        $body = preg_replace($pattern, '$1' . $subfolderComBarra . '$2$3', $body);
        
        // Limpeza de caminhos relativos legados (../../ ou ../)
        $body = preg_replace('/(["\'])\.\.\/\.\.\/(' . implode('|', $folders) . ')\//i', '$1' . $subfolderComBarra . '$2/', $body);
        $body = preg_replace('/(["\'])\.\.\/(' . implode('|', $folders) . ')\//i', '$1' . $subfolderComBarra . '$2/', $body);

        // Limpeza de "public/" caso tenha sobrado
        if ($subfolder !== '') {
            $body = str_replace($subfolderComBarra . 'public/', $subfolderComBarra, $body);
        } else {
            $body = str_replace('/public/', '/', $body);
        }
        
        $response->setBody($body);
    }
}
