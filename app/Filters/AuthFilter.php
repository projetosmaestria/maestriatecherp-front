<?php

namespace App\Filters;

use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use CodeIgniter\Filters\FilterInterface;

class AuthFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        //exit("<pre>".print_r(session()->get('user_data'),true)."</pre>");
        if(!session()->has('logged_in')) {
            return redirect()->to(base_url('auth'));
        }

        // Com várias empresas, a sessão precisa saber a empresa (sessões de antes da mudança fazem login de novo)
        if (multi_empresa() && empty(session()->get('empresa')['cnpj'])) {
            session()->remove(['logged_in', 'user_data', 'token']);
            return redirect()->to(base_url('auth'))->with('error', 'Faça login novamente.');
        }

        // Servidor da empresa mudou (url_node na MaestriaTech): entra de novo só com usuário e senha, já na API certa.
        // Só ao abrir uma página (não no meio de chamadas AJAX/fetch, que esperam JSON)
        if (multi_empresa() && $this->abrindoPagina($request) && empresa_conferir_sessao()) {
            session()->remove(['logged_in', 'user_data', 'token', 'empresa', 'modulo']);
            return redirect()->to(base_url('auth'))->with('error', 'O servidor da sua empresa foi atualizado. Entre novamente com o seu usuário e senha.');
        }
    }

    private function abrindoPagina(RequestInterface $request): bool
    {
        return strtoupper($request->getMethod()) === 'GET'
            && !(method_exists($request, 'isAJAX') && $request->isAJAX())
            && stripos($request->getHeaderLine('Accept'), 'text/html') !== false;
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        // Do something here
    }
}