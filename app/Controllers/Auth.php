<?php

namespace App\Controllers;

use CodeIgniter\HTTP\Exceptions\HTTPException;

class Auth extends BaseController
{
    protected $curl;

    /** Dados da empresa na consulta do CNPJ feita no login (ver consultarEmpresa) */
    protected $dadosEmpresa = null;

    public function __construct()
    {
        helper(['url', 'Form', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        // Com várias empresas na instalação, o login começa pelo CNPJ (guardado no navegador para o próximo login)
        return view('auth/login', [
            'multi_empresa' => multi_empresa(),
            'empresa' => multi_empresa() ? empresa_salva() : null,
        ]);
    }

    /* POST auth/empresa: primeiro passo do login com várias empresas — confere o CNPJ na API */
    public function empresa()
    {
        $cnpj = empresa_normalizar_cnpj($this->request->getPost('cnpj'));
        if (strlen($cnpj) !== 14) {
            session()->setFlashdata('error', 'Informe o CNPJ da empresa com 14 caracteres.');
            return redirect()->to(base_url('auth'))->withInput();
        }

        [$dados, $erro] = $this->consultarEmpresa($cnpj);
        if ($erro) {
            session()->setFlashdata('error', $erro);
            return redirect()->to(base_url('auth'))->withInput();
        }

        $this->salvarEmpresa($dados);
        return redirect()->to(base_url('auth'));
    }

    /**
     * Consulta o CNPJ na API padrão (API_URL): [dados, null] ou [null, mensagem para o usuário].
     * Cliente com servidor próprio (url_node) vem com 'api' e 'token' da API dele.
     */
    private function consultarEmpresa(string $cnpj): array
    {
        try {
            // Sempre a API padrão, sem o /cnpj/ nem a API própria de um cliente (instância nova do CURLRequest)
            $client = \Config\Services::curlrequest([
                'baseURI' => rtrim((string) getenv('API_URL'), '/') . '/',
                'timeout' => 15,
                'connect_timeout' => 5,
                'verify' => false,
            ], null, null, false);
            $response = $client->request('POST', 'auth/empresa', [
                'json' => ['cnpj' => $cnpj],
                'headers' => ['Accept' => 'application/json'],
                'http_errors' => false, // 404/422 trazem a mensagem para o usuário
            ]);
            $body = json_decode($response->getBody());

            if ($response->getStatusCode() !== 200 || empty($body->cnpj)) {
                return [null, $body->message ?? 'Não foi possível consultar a empresa. Tente novamente ou entre em contato com o suporte.'];
            }
            return [$body, null];
        } catch (\Exception $e) {
            log_message('error', 'Erro ao consultar a empresa na API: ' . $e->getMessage());
            return [null, 'Não foi possível conectar ao servidor. Por favor, entre em contato com o suporte técnico.'];
        }
    }

    private function salvarEmpresa(object $dados): void
    {
        salvar_empresa($dados->cnpj, (string) ($dados->nome ?? ''), (string) ($dados->api ?? ''), (string) ($dados->token ?? ''));
    }

    /* GET auth/trocar_empresa: esquece o CNPJ guardado e volta ao primeiro passo do login */
    /**
     * POST auth/trocar_senha: troca obrigatória da senha (vencida ou em branco) pedida pelo login. A API confere a
     * senha atual com as regras do login (tentativas erradas contam) e aplica "Exigir senhas fortes".
     */
    public function trocarSenha()
    {
        $troca = session()->get('troca_senha');
        if (!$troca || empty($troca['usuario'])) {
            return redirect()->to(base_url('auth'));
        }
        if ($this->request->getPost('cancelar')) {
            session()->remove('troca_senha');
            return redirect()->to(base_url('auth'));
        }
        if (multi_empresa() && empresa_salva()) {
            $this->curl = \Config\Services::curlrequest(curl_opts(), null, null, false);
        }
        $nova = (string) $this->request->getPost('senha_nova');
        $confirmacao = (string) $this->request->getPost('confirmacao');
        if ($nova !== $confirmacao) {
            session()->setFlashdata('erro_troca', 'A confirmação não confere com a senha nova.');
            return redirect()->to(base_url('auth'));
        }
        try {
            $resposta = $this->curl->request('POST', 'auth/trocar_senha', [
                'json' => [
                    'usuario' => $troca['usuario'],
                    'senha_atual' => $troca['motivo'] === 'inicial' ? '' : (string) $this->request->getPost('senha_atual'),
                    'senha_nova' => $nova,
                    'confirmacao' => $confirmacao,
                ],
                'timeout' => 10,
                'http_errors' => false,
            ]);
            $dados = json_decode((string) $resposta->getBody());
        } catch (\Throwable $e) {
            log_message('error', 'Erro ao trocar a senha no login: ' . $e->getMessage());
            session()->setFlashdata('erro_troca', 'Não foi possível falar com o servidor agora. Tente novamente.');
            return redirect()->to(base_url('auth'));
        }
        if (empty($dados->success)) {
            session()->setFlashdata('erro_troca', $dados->message ?? 'Não foi possível trocar a senha.');
            return redirect()->to(base_url('auth'));
        }
        session()->remove('troca_senha');
        session()->setFlashdata('sucesso', 'Senha criada. Entre com o seu usuário e a senha nova.');
        return redirect()->to(base_url('auth'))->with('_ci_old_input', ['post' => ['login' => $troca['usuario']], 'get' => []]);
    }

    public function trocarEmpresa()
    {
        esquecer_empresa();
        return redirect()->to(base_url('auth'));
    }

    public function check()
    {
        if (multi_empresa() && !empresa_salva()) {
            session()->setFlashdata('error', 'Informe o CNPJ da empresa.');
            return redirect()->to(base_url('auth'));
        }

        if (multi_empresa()) {
            // Consulta a empresa de novo a cada login: o servidor dela pode ter mudado (ex.: cliente com
            // servidor próprio migrado para o servidor central)
            [$dados, $erro] = $this->consultarEmpresa(empresa_salva()['cnpj']);
            if ($erro) {
                session()->setFlashdata('error', $erro);
                return redirect()->to(base_url('auth'))->withInput();
            }
            $this->salvarEmpresa($dados);
            $this->dadosEmpresa = $dados;
            $this->curl = \Config\Services::curlrequest(curl_opts(), null, null, false);
        }

        $validation = $this->validate([
            'login' => [
                'rules' => 'required',
                'errors' => [
                    'required' => 'Login obrigatório.'
                ],
            ],
            // Senha pode vir em branco: colaborador novo entra com a senha em branco e cria a dele (troca obrigatória)
            'password' => [
                'rules' => 'permit_empty',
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
                        'modo' => $this->request->getPost('modo'),
                        // A API ajusta o aviso de primeiro acesso/senha vencida: aqui a senha é criada na própria tela
                        'origem' => 'saxweb',
                    ],
                    'timeout' => 10, // Timeout de 10 segundos
                    'connect_timeout' => 5, // Timeout de conexão de 5 segundos
                    'http_errors' => false // Permite ler o body mesmo com status 401
                ]);

                $code = $response->getStatusCode();
                $reason = $response->getReasonPhrase();
                $body = $response->getBody();

                if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                    $body = json_decode($body);
                }

                if (empty($body->auth)) {
                    // Senha vencida ou em branco (primeiro acesso): a API pede a troca antes de entrar
                    if (!empty($body->troca_obrigatoria) && $this->request->getPost('modo') !== 'admin') {
                        session()->set('troca_senha', [
                            'usuario' => (string) ($body->usuario ?? trim($this->request->getPost('login'))),
                            'motivo'  => (string) ($body->motivo ?? 'vencida'),
                            'forte'   => !empty($body->regra_forte),
                        ]);
                        session()->setFlashdata('aviso_troca', $body->mensagem ?? $body->message ?? 'Crie uma senha nova para entrar.');
                        return redirect()->to(base_url('auth'));
                    }
                    session()->setFlashdata('error', $body->mensagem ?? $body->message ?? 'Login inválido!');
                    return redirect()->to(base_url('auth'))->withInput();
                }
                session()->remove('troca_senha');

                // Busca as permissões do usuário após autenticação bem-sucedida
                $res_perm = $client->request('GET', 'auth', [
                    'headers' => [
                        'x-access-token' => $body->token
                    ]
                ]);
                $permissoes = json_decode($res_perm->getBody());

                log_message('debug', 'PERMISSOES LOGIN: ' . print_r($permissoes, true));

                // Login pelo "Acesso restrito" (modo admin, validado na Xkey): acesso total, como supervisor
                $restrito = $this->request->getPost('modo') === 'admin' || !empty($body->usuario->restrito);
                $supervisor = $restrito || eh_supervisor($body->usuario->supervisor ?? 'N') ? 'S' : 'N';

                $session_user = [
                    'logged_in' => true,
                    'user_data' => [
                        'id' => $body->usuario->codigo,
                        'nome' => $body->usuario->nome,
                        'tipo' => $body->usuario->tipo,
                        'cpf' => $body->usuario->cpf,
                        'supervisor' => $supervisor,
                        'restrito' => $restrito,
                        'pag_unica' => $body->usuario->pag_unica ?? false,
                        'departamento_id' => $body->usuario->departamento_id ?? $body->usuario->centro_custo ?? null,
                        'permissoes' => $permissoes,
                    ]
                ];

                session()->set($session_user);
                session()->set('token', $body->token);
                if (multi_empresa()) {
                    // Empresa do login: vai em toda chamada à API (Empresa_helper.php) e separa arquivos e recursos
                    $salva = empresa_salva();
                    session()->set('empresa', [
                        'cnpj' => $salva['cnpj'],
                        'nome' => $salva['nome'],
                        // A API própria de um cliente (url_node) pode ser anterior e não devolver a empresa
                        'prefixo' => $body->empresa->prefixo ?? $this->dadosEmpresa->prefixo ?? '',
                        'api' => $salva['api'],
                        'token' => $salva['token'],
                    ]);
                }
                session()->set('mobile', $this->request->getPost('mobile'));

                $pag_inicial = (!empty($body->usuario->pag_inicial) && $body->usuario->pag_inicial != 0) ? $body->usuario->pag_inicial : null;
                $pag_unica = (!empty($pag_inicial)) ? ($body->usuario->pag_unica ?? false) : false;
                $url_inicial = $body->usuario->url_inicial ?? null;
                $permissao_inicial = $body->usuario->permissao_inicial ?? null;
                $descricao_inicial = $body->usuario->descricao_inicial ?? null;

                if ($pag_inicial && $url_inicial) {
                    $has_permission = true;
                    $error_message = null;

                    if ($supervisor !== 'S') {
                        // Mapeamento de dashboards para validação na API de dashboard_permissoes
                        $dashboard_perm_map = [
                            '720.01' => 'financeiro',
                            '721.01' => 'vendedores',
                            '722.01' => 'competencia',
                            '723.01' => 'competencia_anual',
                            '724.01' => 'caixa',
                            '725.01' => 'caixa_anual',
                        ];

                        $url_clean = trim($url_inicial, '/');
                        $tipo_dashboard = null;

                        if (!empty($permissao_inicial) && isset($dashboard_perm_map[$permissao_inicial])) {
                            $tipo_dashboard = $dashboard_perm_map[$permissao_inicial];
                        } else {
                            if (strpos($url_clean, 'sales/dashboard_sellers') === 0 || strpos($url_clean, 'financial/dashboard_sellers') === 0) {
                                $tipo_dashboard = 'vendedores';
                            } elseif (strpos($url_clean, 'financial/dashboard_financial') === 0 || strpos($url_clean, 'financial/dashboard') === 0) {
                                $tipo_dashboard = 'financeiro';
                            } elseif (strpos($url_clean, 'financial/dashboard_competence') === 0) {
                                $tipo_dashboard = 'competencia';
                            } elseif (strpos($url_clean, 'financial/annual_competent') === 0) {
                                $tipo_dashboard = 'competencia_anual';
                            } elseif (strpos($url_clean, 'financial/dashboard_cashier') === 0) {
                                $tipo_dashboard = 'caixa';
                            } elseif (strpos($url_clean, 'financial/annual_cashier') === 0) {
                                $tipo_dashboard = 'caixa_anual';
                            }
                        }

                        if ($tipo_dashboard) {
                            try {
                                $res_dash = $client->request('GET', 'dashboard_permissoes/' . $tipo_dashboard, [
                                    'headers' => [
                                        'x-access-token' => $body->token
                                    ],
                                    'http_errors' => false
                                ]);

                                if ($res_dash->getStatusCode() === 403) {
                                    $has_permission = false;
                                    $dash_err = json_decode($res_dash->getBody());
                                    $error_message = $dash_err->message ?? 'Você não tem permissão para acessar este dashboard.';
                                } elseif ($res_dash->getStatusCode() !== 200) {
                                    $has_permission = false;
                                    $error_message = 'Você não tem permissão para acessar este dashboard.';
                                }
                            } catch (\Exception $e) {
                                log_message('error', 'Erro ao verificar permissão do dashboard na API: ' . $e->getMessage());
                                if (!empty($permissao_inicial)) {
                                    $has_permission = in_array($permissao_inicial, $permissoes, true);
                                    if (!$has_permission) {
                                        $error_message = 'Você não tem permissão para acessar a sua tela principal configurada.';
                                    }
                                }
                            }
                        } elseif (!empty($permissao_inicial)) {
                            $has_permission = in_array($permissao_inicial, $permissoes, true);
                            if (!$has_permission) {
                                $tela = !empty($descricao_inicial) ? $descricao_inicial : $permissao_inicial;
                                $error_message = 'Você não tem permissão para acessar esta tela.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; ' . esc($tela) . '</small>';
                            }
                        }
                    }

                    if (!$has_permission) {
                        $msg = $error_message ?: 'Você não tem permissão para acessar a sua tela principal configurada.';
                        session()->setFlashdata('error_permissao', $msg);
                        session()->setFlashdata('error', $msg);
                        if ($pag_unica) {
                            session()->setFlashdata('is_pag_unica_blocked', true);
                        }
                        return redirect()->to(base_url('modulos'));
                    }

                    // Identifica o módulo pela URL para a sidebar carregar as opções corretas
                    $url_ltrim = ltrim($url_inicial, '/');
                    if (strpos($url_ltrim, 'sales') === 0) {
                        session()->set('modulo', 1);
                    } elseif (strpos($url_ltrim, 'purchase') === 0) {
                        session()->set('modulo', 2);
                    } elseif (strpos($url_ltrim, 'financial') === 0) {
                        session()->set('modulo', 3);
                    } elseif (strpos($url_ltrim, 'ppcp') === 0) {
                        session()->set('modulo', 9);
                    } elseif (strpos($url_ltrim, 'param') === 0) {
                        session()->set('modulo', 11);
                    } elseif (strpos($url_ltrim, 'project') === 0) {
                        session()->set('modulo', 7);
                    } else {
                        session()->set('modulo', 'AUTO');
                    }

                    return redirect()->to(base_url($url_ltrim));
                } elseif ($pag_inicial && !$url_inicial) {
                    session()->setFlashdata('error_permissao', 'A página inicial configurada não foi encontrada.');
                    if ($pag_unica) {
                        session()->setFlashdata('is_pag_unica_blocked', true);
                    }
                    return redirect()->to(base_url('modulos'));
                }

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
            // O CNPJ guardado no navegador continua para o próximo login
            $array_items = ['logged_in', 'user_data', 'empresa', 'token'];
            session()->remove($array_items);
            return redirect()->to(base_url('auth?access=out'))->with('error', 'Você foi deslogado.');
        }
        return redirect()->to(base_url('auth'));
    }
}