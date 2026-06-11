<?php

namespace App\Controllers;

use CodeIgniter\HTTP\Exceptions\HTTPException;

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
                'rules' => 'required',
                'errors' => [
                    'required' => 'Senha obrigatória.',
                ],
            ],
        ]);

        if (!$validation) {
            return redirect()->to(base_url('auth'))->with('validation', $this->validator);
        } else {
            try {
                $client = $this->curl;

                $response = $client->request('POST', 'auth', [
                    'json' => [
                        'usuario' => trim($this->request->getPost('login')),
                        'senha' => $this->request->getPost('password'),
                        'modo' => $this->request->getPost('modo')
                    ],
                    'timeout' => 10, // Timeout de 10 segundos
                    'connect_timeout' => 5, // Timeout de conexão de 5 segundos
                ]);

                $code = $response->getStatusCode();
                $reason = $response->getReason();
                $body = $response->getBody();

                if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                    $body = json_decode($body);
                }

                if ($body->auth == false) {
                    session()->setFlashdata('error', $body->mensagem);
                    return redirect()->to(base_url('auth'))->withInput();
                }

                // Busca as permissões do usuário após autenticação bem-sucedida
                $res_perm = $client->request('GET', 'auth', [
                    'headers' => [
                        'x-access-token' => $body->token
                    ]
                ]);
                $permissoes = json_decode($res_perm->getBody());

                $session_user = [
                    'logged_in' => true,
                    'user_data' => [
                        'id' => $body->usuario->codigo,
                        'nome' => $body->usuario->nome,
                        'tipo' => $body->usuario->tipo,
                        'cpf' => $body->usuario->cpf,
                        'supervisor' => $body->usuario->supervisor,
                        'permissoes' => $permissoes,
                    ]
                ];

                session()->set($session_user);
                session()->set('token', $body->token);
                session()->set('mobile', $this->request->getPost('mobile'));

                return redirect()->to(base_url('modulos'));

            } catch (HTTPException $e) {
                // Log do erro para depuração
                log_message('error', 'Erro de conexão com API: ' . $e->getMessage());

                // Tratamento específico para erros de conexão
                if (strpos($e->getMessage(), 'Failed to connect') !== false ||
                    strpos($e->getMessage(), 'Connection refused') !== false ||
                    strpos($e->getMessage(), 'timed out') !== false) {

                    session()->setFlashdata('error', 'Não foi possível conectar ao servidor. Por favor, entre em contato com o suporte técnico.');
                    return redirect()->to(base_url('auth'))->withInput();
                }

                // Para outros erros HTTP
                session()->setFlashdata('error', 'Ocorreu um erro no sistema. Por favor, tente novamente ou entre em contato com o suporte.');
                return redirect()->to(base_url('auth'))->withInput();

            } catch (\Exception $e) {
                // Captura qualquer outra exceção
                log_message('error', 'Erro inesperado no login: ' . $e->getMessage());

                session()->setFlashdata('error', 'Ocorreu um erro inesperado. Por favor, entre em contato com o suporte técnico.');
                return redirect()->to(base_url('auth'))->withInput();
            }
        }
    }

    public function logout()
    {
        if (session()->has('logged_in')) {
            $array_items = ['logged_in', 'user_data'];
            session()->remove($array_items);
            return redirect()->to(base_url('auth?access=out'))->with('error', 'Você foi deslogado.');
        }
        return redirect()->to(base_url('auth'));
    }
}