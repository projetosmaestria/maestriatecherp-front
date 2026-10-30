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
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        // Do something here
    }
}