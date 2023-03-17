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
            'login'=>[
                'rules'=>'required',
                'errors'=>[
                    'required'=>'Login obrigatório.'
                ],
            ],
            'password'=>[
                'rules'=>'required|min_length[8]',
                'errors'=>[
                    'required'=>'Senha obrigatória.',
                    'min_length'=>'A quantidade mínima de dígitos é 8.',
                ],
            ],
        ]);
        
        if(!$validation) {
            return redirect()->to('/auth')->with('validation',$this->validator);
        } else {
            $client = $this->curl;
            //$response = $client->request('GET', 'loginDropship', [
            $response = $client->request('POST', 'auth', [
                'json' => ['usuario'=>trim($this->request->getPost('login')), 'senha'=>$this->request->getPost('password')]
            ]);
            
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();
            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if($body->auth == false) {
                session()->setFlashdata('error', $body->mensagem);
                return redirect()->to('/auth')->withInput();
            }
            //exit(var_dump($body));
            session()->set('token', $body->token);
            return redirect()->to('/modulos');
            /*
            $session_user = [
                'logged_in' => true,
                'user_data' => [
                    //'id' => $body->usuario_id,
                    'id' => 1,
                    //'nome' => trim($this->request->getPost('login')),
                    'nome' => 'Teste',
                    //'marcas' => $body->marcas,
                    'marcas' => [],
                    //'fornecedores' => $body->fornecedores
                    'fornecedores' => []
                ]
            ];
            session()->set($session_user);
            return redirect()->to('/modulos');
            */
        }
    }

    public function logout()
    {
        if(session()->has('logged_in')) {
            $array_items = ['logged_in', 'user_data'];
            session()->remove($array_items);
            return redirect()->to('/auth?access=out')->with('error', 'Você foi deslogado.');
        }
        return redirect()->to('/auth');
    }  
}
