<?php

namespace App\Controllers;

class Auth extends BaseController
{
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Form', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        return view('auth/login');
    }

    public function check()
    {
        $validation = $this->validate([
            'login' => [
                'rules' => 'required',
                'errors' => [
                    'required' => 'Login obrigatório.'
                ],
            ],
            'password' => [
                //'rules' => 'required|min_length[8]',
                'rules' => 'required',
                'errors' => [
                    'required' => 'Senha obrigatória.',
                    //'min_length' => 'A quantidade mínima de dígitos é 8.',
                ],
            ],
        ]);

        if (!$validation) {
            return redirect()->to('/auth')->with('validation', $this->validator);
        } else {
            $client = $this->curl;

            $response = $client->request('POST', 'auth', [
                'json' => [
                    'usuario' => trim($this->request->getPost('login')),
                    'senha' => $this->request->getPost('password'),
                    'modo' => $this->request->getPost('modo')
                ]
            ]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();
            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if ($body->auth == false) {
                session()->setFlashdata('error', $body->mensagem);
                return redirect()->to('/auth')->withInput();
            }
            //exit("<pre>".print_r($body,true)."</pre>");
            $session_user = [
                'logged_in' => true,
                'user_data' => [
                    'id' => $body->usuario->codigo,
                    'nome' => $body->usuario->nome,
                    'tipo' => $body->usuario->tipo,
                    'cpf' => $body->usuario->cpf,
                    'permissoes' => [],
                ]
            ];

            session()->set($session_user);
            session()->set('token', $body->token);
            session()->set('mobile', $this->request->getPost('mobile'));

            return redirect()->to('/modulos');
        }
    }

    public function logout()
    {
        if (session()->has('logged_in')) {
            $array_items = ['logged_in', 'user_data'];
            session()->remove($array_items);
            return redirect()->to('/auth?access=out')->with('error', 'Você foi deslogado.');
        }
        return redirect()->to('/auth');
    }
}
