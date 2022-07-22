<?php

namespace App\Controllers;

use CodeIgniter\Controller;

class Auth extends Controller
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
            $response = $client->request('GET', 'loginDropship', [
                'form_params' => ['usuario'=>trim($this->request->getPost('login')), 'senha'=>$this->request->getPost('password')]
            ]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();
            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }
            
            // echo "<pre>".print_r($code,true)."</pre>";
            // echo "<pre>".print_r($reason,true)."</pre>";
            // echo "<pre>".print_r($body,true)."</pre>";
            // exit;

            if($body->erro == true) {
                session()->setFlashdata('error', $body->mensagem);
                return redirect()->to('/auth')->withInput();
            }
            
            $session_user = [
                'logged_in' => true,
                'user_data' => [
                    'id' => $body->usuario_id,
                    'nome' => trim($this->request->getPost('login')),
                    'marcas' => $body->marcas,
                    'fornecedores' => $body->fornecedores
                ]
            ];
            session()->set($session_user);
            return redirect()->to('/dashboard');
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
