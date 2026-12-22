<?php

namespace App\Filters;

use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use CodeIgniter\Filters\FilterInterface;

class LoggedFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        if(session()->has('logged_in')) {
            // Login dentro da tela coberta por inatividade, mas outra aba já entrou: devolve para a tela
            if ($request->getGet('retomar')) {
                return redirect()->to(base_url('auth/retomada'));
            }
            return redirect()->back();
        }
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        // Do something here
    }
}