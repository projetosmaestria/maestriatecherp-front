<?php

namespace App\Controllers;

use App\Libraries\PainelEscritorio;
use CodeIgniter\HTTP\Exceptions\HTTPException;

class Auth extends BaseController
{
    protected $curl;

    /** Dados da empresa na consulta do CNPJ feita no login (ver consultarEmpresa) */
    protected $dadosEmpresa = null;
    // Entrada pela troca de empresa do cabeçalho (mudarEmpresa), e não pelo login: vai no registro de acesso
    private bool $trocandoEmpresa = false;

    public function __construct()
    {
        helper(['url', 'Form', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sessão do "Acesso restrito" sem CNPJ: ['etapa' => 'login'] ou, conferido na MaestriaTech, a escolha da empresa */
    private const RESTRITO_SESSAO = 'acesso_restrito';
    /** Chave da senha cifrada guardada só no navegador: a sessão sozinha não abre a senha */
    private const RESTRITO_COOKIE = 'saxweb_restrito';
    /** Tempo para escolher a empresa depois de conferir o login (a senha cifrada é apagada depois) */
    private const RESTRITO_SEGUNDOS = 600;

    public function index()
    {
        // Login dentro da tela coberta por inatividade (helpers/inatividade.js)
        if ($this->request->getGet('retomar')) {
            sessao_guardar_tela((string) $this->request->getGet('quem'), (string) $this->request->getGet('modulo'));
        }

        // Com várias empresas na instalação, o login começa pelo CNPJ (guardado no navegador para o próximo login)
        // ou pelo "Acesso restrito" sem CNPJ (login da MaestriaTech e depois a escolha da empresa)
        return view('auth/login', [
            'multi_empresa' => multi_empresa(),
            'empresa' => multi_empresa() ? empresa_salva() : null,
            'restrito' => multi_empresa() ? $this->restritoAtual() : null,
            'xkey' => multi_empresa() ? $this->xkeyAtual() : null,
            'modo_login' => login_modo(),
        ]);
    }

    /* ---------- Login pela conta MaestriaTech (primeiro passo do login com várias empresas) ---------- */

    /** Sessão da escolha da empresa no login pela conta MaestriaTech: ['etapa' => 'empresa', chave, empresas, usuario, expira] */
    private const XKEY_SESSAO = 'login_xkey';
    private const XKEY_SEGUNDOS = 600;
    /** Chave da senha cifrada durante a escolha da empresa (a troca pelo cabeçalho refaz o login: Empresa_troca_helper.php) */
    private const XKEY_COOKIE = 'saxweb_xkey';

    private function xkeyAtual(): ?array
    {
        $estado = session()->get(self::XKEY_SESSAO);
        if (!is_array($estado) || empty($estado['etapa'])) {
            return null;
        }
        if (($estado['expira'] ?? 0) < time() || empty($estado['empresas'])) {
            session()->remove(self::XKEY_SESSAO);
            session()->setFlashdata('error', 'O tempo para escolher a empresa acabou. Entre de novo com o seu e-mail e senha.');
            return null;
        }
        return $estado;
    }

    /* GET auth/usuario_senha: "Acesso por usuário e senha" (CNPJ, usuário e senha); vale só durante este login */
    public function usuarioSenha()
    {
        session()->remove(self::XKEY_SESSAO);
        $this->limparRestrito();
        login_definir_modo('usuario');
        return redirect()->to(base_url('auth'));
    }

    /* GET auth/conta_xkey: volta ao login pela conta MaestriaTech (e-mail e senha da MaestriaTech) */
    public function contaXkey()
    {
        session()->remove(self::XKEY_SESSAO);
        $this->limparRestrito();
        login_definir_modo('xkey');
        return redirect()->to(base_url('auth'));
    }

    /*
     * POST auth/xkey { login, password }: confere o e-mail e a senha da MaestriaTech na API central, que acha o colaborador
     * vinculado (cad_vend.XKEY_USUARIO_ID). Uma empresa: entra; várias: mostra a escolha; sem vínculo: avisa e oferece
     * o acesso por usuário e senha.
     */
    public function xkeyEntrar()
    {
        if (!multi_empresa()) {
            return redirect()->to(base_url('auth'));
        }
        session()->remove(self::XKEY_SESSAO);
        $email = trim((string) $this->request->getPost('login'));
        $senha = (string) $this->request->getPost('password');
        if ($email === '' || $senha === '') {
            session()->setFlashdata('error', 'Informe o e-mail e a senha.');
            return redirect()->to(base_url('auth'))->withInput();
        }

        [$body, $erro] = empresa_login_xkey('auth/xkey', ['email' => $email, 'senha' => $senha]);
        if ($erro) {
            session()->setFlashdata('error', $erro);
            return redirect()->to(base_url('auth'))->withInput();
        }
        if (!empty($body->sem_vinculo)) {
            session()->setFlashdata('error', $body->mensagem ?? $body->message ?? 'Seu usuário da MaestriaTech não está vinculado a um colaborador.');
            session()->setFlashdata('sem_vinculo', true);
            return redirect()->to(base_url('auth'))->withInput();
        }
        if (!empty($body->escolher)) {
            $lista = [];
            foreach (($body->empresas ?? []) as $item) {
                $cnpj = empresa_normalizar_cnpj((string) ($item->cnpj ?? ''));
                if (strlen($cnpj) === 14) {
                    $lista[] = ['cnpj' => $cnpj, 'nome' => trim((string) ($item->nome ?? '')) ?: empresa_formatar_cnpj($cnpj), 'colaborador' => (string) ($item->colaborador ?? ''), 'contador' => !empty($item->contador)];
                }
            }
            session()->set(self::XKEY_SESSAO, [
                'etapa' => 'empresa',
                'chave' => (string) ($body->chave ?? ''),
                'empresas' => $lista,
                'usuario' => (string) ($body->usuario->nome ?? '') ?: $email,
                'email' => $email,
                'senha' => senha_cifrar($senha, self::XKEY_COOKIE, self::XKEY_SEGUNDOS),
                'expira' => time() + self::XKEY_SEGUNDOS,
                'mobile' => $this->request->getPost('mobile'),
            ]);
            return redirect()->to(base_url('auth'));
        }
        return $this->entrarPelaXkey($body, $this->request->getPost('mobile'));
    }

    /*
     * POST auth/xkey/empresa { cnpj } ou { painel: 1 }: entra na empresa escolhida (login pela conta MaestriaTech com várias empresas).
     * Com painel, entra na primeira empresa em que a conta é contadora e abre o Painel do escritório.
     */
    public function xkeyEmpresa()
    {
        $estado = $this->xkeyAtual();
        if (!$estado) {
            return redirect()->to(base_url('auth'));
        }
        $painel = $this->request->getPost('painel') === '1';
        $doContador = array_values(array_filter($estado['empresas'], static fn (array $e): bool => !empty($e['contador'])));
        $cnpj = $painel ? (string) ($doContador[0]['cnpj'] ?? '') : empresa_normalizar_cnpj((string) $this->request->getPost('cnpj'));
        if (!in_array($cnpj, array_column($estado['empresas'], 'cnpj'), true)) {
            session()->setFlashdata('error', 'Escolha uma das empresas da lista.');
            return redirect()->to(base_url('auth'));
        }
        [$body, $erro] = empresa_login_xkey('auth/xkey/empresa', ['chave' => $estado['chave'], 'cnpj' => $cnpj]);
        if ($erro || empty($body->auth)) {
            session()->remove(self::XKEY_SESSAO);
            session()->setFlashdata('error', $erro ?: ($body->mensagem ?? $body->message ?? 'Não foi possível entrar nesta empresa.'));
            return redirect()->to(base_url('auth'));
        }
        $senha = senha_decifrar((string) ($estado['senha'] ?? ''), self::XKEY_COOKIE);
        $resposta = $this->entrarPelaXkey($body, $estado['mobile'] ?? null);
        if (session()->get('logged_in')) {
            senha_esquecer(self::XKEY_COOKIE);
            troca_empresa_guardar('xkey', (string) ($estado['email'] ?? ''), (string) $senha, $estado['empresas']);
            if ($painel && PainelEscritorio::disponivel()) {
                session()->set('modulo', 4);
                return redirect()->to(base_url('accounting/office_panel'));
            }
        }
        return $resposta;
    }

    /** Com o login aceito pela API central: guarda a empresa do login e monta a sessão como o login de sempre */
    private function entrarPelaXkey(object $body, $mobile)
    {
        $cnpj = empresa_normalizar_cnpj((string) ($body->empresa->cnpj ?? ''));
        [$dados, $erro] = strlen($cnpj) === 14 ? $this->consultarEmpresa($cnpj) : [null, 'A API não informou a empresa do login.'];
        if ($erro) {
            session()->setFlashdata('error', $erro);
            return redirect()->to(base_url('auth'));
        }
        $this->salvarEmpresa($dados);
        $this->dadosEmpresa = $dados;
        $this->curl = \Config\Services::curlrequest(curl_opts(), null, null, false);
        $resposta = $this->autenticar((string) ($body->xkey->email ?? ''), '', 'xkey', $mobile, $body);
        if (session()->get('logged_in')) {
            session()->remove(self::XKEY_SESSAO);
        } else {
            esquecer_empresa();
        }
        return $resposta;
    }

    /* GET auth/restrito: "Acesso restrito" na tela do CNPJ — vai para o login da MaestriaTech (e-mail e senha), sem CNPJ */
    public function restrito()
    {
        $this->limparRestrito();
        session()->remove(self::XKEY_SESSAO);
        if (multi_empresa()) {
            session()->set(self::RESTRITO_SESSAO, ['etapa' => 'login']);
        }
        return redirect()->to(base_url('auth'));
    }

    /* GET auth/restrito/sair: volta do Acesso restrito para a tela do CNPJ */
    public function restritoSair()
    {
        $this->limparRestrito();
        // Saiu do Acesso restrito: o Monitor da CBS pede o login de novo
        session()->remove([self::MONITOR_CBS_SESSAO, self::MONITOR_CBS_USUARIO]);
        return redirect()->to(base_url('auth'));
    }

    /* POST auth/restrito: confere o e-mail e a senha na MaestriaTech e mostra a escolha da empresa */
    public function restritoEntrar()
    {
        if (!multi_empresa()) {
            return redirect()->to(base_url('auth'));
        }
        // A tela troca para o login restrito sem esperar o GET auth/restrito (login.js): a etapa é garantida aqui,
        // para um erro voltar ao login restrito mesmo que aquele GET não tenha terminado
        session()->set(self::RESTRITO_SESSAO, ['etapa' => 'login']);
        $email = trim((string) $this->request->getPost('login'));
        $senha = (string) $this->request->getPost('password');
        if ($email === '' || $senha === '') {
            session()->setFlashdata('error', 'Informe o e-mail e a senha.');
            return redirect()->to(base_url('auth'))->withInput();
        }

        [$lista, $erro] = empresa_listar_restrito($email, $senha);
        if ($erro) {
            session()->setFlashdata('error', $erro);
            return redirect()->to(base_url('auth'))->withInput();
        }
        if (!$lista) {
            session()->setFlashdata('error', 'Nenhuma empresa está habilitada no Maestria ERP para acesso.');
            return redirect()->to(base_url('auth'))->withInput();
        }

        // A empresa com servidor próprio (url_node) confere o login de novo: a senha fica cifrada até a escolha
        $senhaCifrada = $this->cifrarSenha($senha);
        if ($senhaCifrada === null) {
            session()->setFlashdata('error', 'Não foi possível iniciar o acesso. Tente novamente ou entre em contato com o suporte.');
            return redirect()->to(base_url('auth'))->withInput();
        }
        session()->set(self::RESTRITO_SESSAO, [
            'etapa' => 'empresa',
            'usuario' => $email,
            'senha' => $senhaCifrada,
            'empresas' => $lista,
            'expira' => time() + self::RESTRITO_SEGUNDOS,
            'mobile' => $this->request->getPost('mobile'),
        ]);
        return redirect()->to(base_url('auth'));
    }

    /* POST auth/restrito/empresa { cnpj }: entra na empresa escolhida, como o login do Acesso restrito com CNPJ */
    public function restritoEmpresa()
    {
        $estado = $this->restritoAtual();
        if (!$estado || $estado['etapa'] !== 'empresa') {
            return redirect()->to(base_url('auth'));
        }
        $cnpj = empresa_normalizar_cnpj((string) $this->request->getPost('cnpj'));
        if (!in_array($cnpj, array_column($estado['empresas'], 'cnpj'), true)) {
            session()->setFlashdata('error', 'Escolha uma das empresas da lista.');
            return redirect()->to(base_url('auth'));
        }
        $senha = $this->decifrarSenha((string) $estado['senha']);
        if ($senha === null) {
            $this->limparRestrito();
            session()->set(self::RESTRITO_SESSAO, ['etapa' => 'login']);
            session()->setFlashdata('error', 'Por segurança, entre de novo com o seu e-mail e senha.');
            return redirect()->to(base_url('auth'))->with('_ci_old_input', ['post' => ['login' => $estado['usuario']], 'get' => []]);
        }

        [$dados, $erro] = $this->consultarEmpresa($cnpj);
        if ($erro) {
            session()->setFlashdata('error', $erro);
            return redirect()->to(base_url('auth'));
        }
        $this->salvarEmpresa($dados);
        $this->dadosEmpresa = $dados;
        $this->curl = \Config\Services::curlrequest(curl_opts(), null, null, false);

        $resposta = $this->autenticar((string) $estado['usuario'], $senha, 'admin', $estado['mobile'] ?? null);
        if (session()->get('logged_in')) {
            $this->limparRestrito();
            troca_empresa_guardar('restrito', (string) $estado['usuario'], $senha, $estado['empresas']);
        } else {
            // Não entrou (ex.: servidor da empresa fora do ar): continua na escolha, sem guardar a empresa
            esquecer_empresa();
        }
        return $resposta;
    }

    /*
     * Atualizar banco de dados de todas as empresas (painel na escolha da empresa do Acesso restrito, no lugar da lista): os scripts do
     * desktop (versao_script_sax) no banco de cada empresa, um de cada vez, pela API central (/atualizar_banco). Iniciar
     * usa o e-mail e a senha do Acesso restrito guardados na escolha da empresa; a API devolve uma chave (12 horas),
     * guardada na sessão, com que o painel acompanha e para a atualização mesmo depois do tempo da escolha.
     */
    private const ATUALIZAR_BANCO_SESSAO = 'atualizar_banco_chave';

    /* POST auth/restrito/atualizar_banco/iniciar { cnpjs }: atualiza as empresas marcadas, com o login do Acesso restrito */
    public function atualizarBancoIniciar()
    {
        $estado = $this->restritoAtual();
        if (!$estado || $estado['etapa'] !== 'empresa') {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'O tempo da escolha da empresa acabou. Entre de novo pelo Acesso restrito para iniciar a atualização.']);
        }
        $senha = $this->decifrarSenha((string) $estado['senha']);
        if ($senha === null) {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'Por segurança, entre de novo pelo Acesso restrito com o seu e-mail e senha.']);
        }
        // Empresas marcadas na tela: só as da lista do Acesso restrito
        $corpoTela = $this->request->getJSON(true) ?? [];
        $permitidas = array_column($estado['empresas'], 'cnpj');
        $marcadas = is_array($corpoTela['cnpjs'] ?? null) ? $corpoTela['cnpjs'] : [];
        $cnpjs = [];
        foreach ($marcadas as $c) {
            $c = empresa_normalizar_cnpj((string) $c);
            if (in_array($c, $permitidas, true) && !in_array($c, $cnpjs, true)) {
                $cnpjs[] = $c;
            }
        }
        if (!$cnpjs) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Marque ao menos uma empresa da lista para atualizar.']);
        }
        [$status, $corpo] = $this->apiAtualizarBanco('POST', 'atualizar_banco/iniciar', ['email' => $estado['usuario'], 'senha' => $senha, 'cnpjs' => $cnpjs]);
        if ($status === 202 && !empty($corpo['chave'])) {
            session()->set(self::ATUALIZAR_BANCO_SESSAO, $corpo['chave']);
            unset($corpo['chave']);
        }
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* POST auth/restrito/atualizar_banco/verificar: confere em segundo plano o que falta no banco de cada empresa */
    public function atualizarBancoVerificar()
    {
        $estado = $this->restritoAtual();
        if (!$estado || $estado['etapa'] !== 'empresa') {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'O tempo da escolha da empresa acabou. Entre de novo pelo Acesso restrito para verificar os bancos.']);
        }
        $senha = $this->decifrarSenha((string) $estado['senha']);
        if ($senha === null) {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'Por segurança, entre de novo pelo Acesso restrito com o seu e-mail e senha.']);
        }
        [$status, $corpo] = $this->apiAtualizarBanco('POST', 'atualizar_banco/verificar', ['email' => $estado['usuario'], 'senha' => $senha]);
        if ($status === 202 && !empty($corpo['chave'])) {
            session()->set(self::ATUALIZAR_BANCO_SESSAO, $corpo['chave']);
            unset($corpo['chave']);
        }
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* GET auth/restrito/atualizar_banco/situacao */
    public function atualizarBancoSituacao()
    {
        if (!session()->get(self::ATUALIZAR_BANCO_SESSAO)) {
            return $this->response->setJSON(['situacao' => 'nenhuma']);
        }
        [$status, $corpo] = $this->apiAtualizarBanco('GET', 'atualizar_banco');
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* POST auth/restrito/atualizar_banco/parar */
    public function atualizarBancoParar()
    {
        if (!session()->get(self::ATUALIZAR_BANCO_SESSAO)) {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'Entre de novo pelo Acesso restrito para parar a atualização.']);
        }
        // forcar: encerra na hora a atualização travada (botão "Forçar parada")
        $corpoTela = json_decode((string) $this->request->getBody(), true);
        $forcar = is_array($corpoTela) && !empty($corpoTela['forcar']);
        [$status, $corpo] = $this->apiAtualizarBanco('POST', 'atualizar_banco/parar', $forcar ? ['forcar' => true] : null);
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /** Chamada à API central (API_URL) com a chave da atualização; devolve [status, corpo]. */
    private function apiAtualizarBanco(string $metodo, string $rota, ?array $corpo = null, string $sessao = self::ATUALIZAR_BANCO_SESSAO): array
    {
        try {
            $client = \Config\Services::curlrequest([
                'baseURI' => rtrim((string) getenv('API_URL'), '/') . '/',
                'timeout' => 60,
                'connect_timeout' => 5,
                'verify' => false,
            ], null, null, false);
            $opcoes = [
                'headers' => ['Accept' => 'application/json', 'x-chave-atualizacao' => (string) session()->get($sessao)],
                'http_errors' => false,
            ];
            if ($corpo !== null) {
                $opcoes['json'] = $corpo;
            }
            $resposta = $client->request($metodo, $rota, $opcoes);
            $dados = json_decode((string) $resposta->getBody(), true);
            if ($resposta->getStatusCode() === 401 && is_array($dados) && ($dados['codigo'] ?? '') === 'chave_invalida') {
                session()->remove($sessao);
            }
            return [$resposta->getStatusCode(), is_array($dados) ? $dados : ['message' => 'Resposta inesperada da API.']];
        } catch (\Exception $e) {
            log_message('error', 'Atualizar banco: falha ao chamar a API: ' . $e->getMessage());
            return [503, ['message' => 'Não foi possível conectar à API. Tente novamente em instantes.']];
        }
    }

    /*
     * Backup de banco de dados (painel na escolha da empresa do Acesso restrito, abaixo do "Atualizar banco de dados"): os
     * bancos de uma empresa (mysqldump + .zip pela API central, /atualizar_banco/backup). A API gera o .zip numa pasta do
     * servidor dela; quando fica pronto, o navegador baixa direto da API e o arquivo é apagado de lá ao terminar. Iniciar
     * usa o e-mail e a senha do Acesso restrito guardados na escolha da empresa; o endereço do download (só de quem pediu)
     * e a chave da API (12 horas) ficam na sessão para acompanhar, baixar de novo e cancelar. Um backup por banco: a API
     * recusa (409) o banco com o backup de outro usuário e diz quem é; a situação traz os backups dos outros (`outros`).
     */
    private const BACKUP_BANCO_SESSAO = 'backup_banco_chave';
    private const BACKUP_BANCO_DOWNLOAD = 'backup_banco_download';

    /** E-mail e senha do Acesso restrito na escolha da empresa, ou a resposta de erro (401) */
    private function backupBancoAcesso()
    {
        $estado = $this->restritoAtual();
        if (!$estado || $estado['etapa'] !== 'empresa') {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'O tempo da escolha da empresa acabou. Entre de novo pelo Acesso restrito para fazer o backup.']);
        }
        $senha = $this->decifrarSenha((string) $estado['senha']);
        if ($senha === null) {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'Por segurança, entre de novo pelo Acesso restrito com o seu e-mail e senha.']);
        }
        return [$estado, $senha];
    }

    /* POST auth/restrito/backup_banco/iniciar { cnpj, xlog }: backup da empresa escolhida, com o login do Acesso restrito */
    public function backupBancoIniciar()
    {
        $acesso = $this->backupBancoAcesso();
        if (!is_array($acesso)) {
            return $acesso;
        }
        [$estado, $senha] = $acesso;
        // Só uma empresa da lista do Acesso restrito
        $corpoTela = $this->request->getJSON(true) ?? [];
        $cnpj = empresa_normalizar_cnpj((string) ($corpoTela['cnpj'] ?? ''));
        if ($cnpj === '' || !in_array($cnpj, array_column($estado['empresas'], 'cnpj'), true)) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha uma empresa da lista para fazer o backup.']);
        }
        [$status, $corpo] = $this->apiAtualizarBanco('POST', 'atualizar_banco/backup/iniciar', ['email' => $estado['usuario'], 'senha' => $senha, 'cnpj' => $cnpj, 'xlog' => ($corpoTela['xlog'] ?? false) === true], self::BACKUP_BANCO_SESSAO);
        if ($status === 202 && !empty($corpo['chave'])) {
            session()->set(self::BACKUP_BANCO_SESSAO, $corpo['chave']);
            // O navegador baixa direto da API (o endereço que ele enxerga): o .zip não passa pelo front
            $api = getenv('API_URL_PUBLICA') ?: api_url_rede_local(rtrim((string) getenv('API_URL'), '/'));
            $corpo['download'] = rtrim((string) $api, '/') . '/atualizar_banco/backup/download/' . rawurlencode((string) ($corpo['codigo'] ?? ''));
            session()->set(self::BACKUP_BANCO_DOWNLOAD, ['id' => (string) ($corpo['id'] ?? ''), 'url' => $corpo['download']]);
        }
        unset($corpo['chave'], $corpo['codigo']);
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* GET auth/restrito/backup_banco/situacao: o backup de quem pede (com o endereço do download) e os dos outros usuários */
    public function backupBancoSituacao()
    {
        if (!session()->get(self::BACKUP_BANCO_SESSAO)) {
            // Primeira consulta: a chave vem da conferência do acesso (a tela já mostra os backups dos outros)
            $acesso = $this->backupBancoAcesso();
            if (!is_array($acesso)) {
                return $acesso;
            }
            [$estado, $senha] = $acesso;
            [$status, $corpo] = $this->apiAtualizarBanco('POST', 'atualizar_banco/backup/acesso', ['email' => $estado['usuario'], 'senha' => $senha], self::BACKUP_BANCO_SESSAO);
            if ($status !== 200 || empty($corpo['chave'])) {
                return $this->response->setStatusCode($status)->setJSON($corpo);
            }
            session()->set(self::BACKUP_BANCO_SESSAO, $corpo['chave']);
            unset($corpo['chave']);
        } else {
            [$status, $corpo] = $this->apiAtualizarBanco('GET', 'atualizar_banco/backup', null, self::BACKUP_BANCO_SESSAO);
        }
        $download = session()->get(self::BACKUP_BANCO_DOWNLOAD);
        if (is_array($download) && ($corpo['id'] ?? null) === $download['id'] && in_array($corpo['situacao'] ?? '', ['gerando', 'pronto', 'baixando'], true)) {
            $corpo['download'] = $download['url'];
        }
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* POST auth/restrito/backup_banco/cancelar */
    public function backupBancoCancelar()
    {
        if (!session()->get(self::BACKUP_BANCO_SESSAO)) {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'Entre de novo pelo Acesso restrito para cancelar o backup.']);
        }
        [$status, $corpo] = $this->apiAtualizarBanco('POST', 'atualizar_banco/backup/cancelar', [], self::BACKUP_BANCO_SESSAO);
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /*
     * Monitor interno da CBS (botão na escolha da empresa do Acesso restrito, página própria auth/restrito/monitor_cbs): a
     * saúde da integração com a Apuração Assistida da CBS em todas as empresas atendidas pela API central (/monitor_cbs),
     * só com dados técnicos (sem valores). Entrar usa o e-mail e a senha do Acesso restrito guardados na escolha da
     * empresa; a API devolve uma chave (12 horas), guardada na sessão, com que a página carrega e exporta mesmo depois do
     * tempo da escolha. "Entrar na empresa" é o POST auth/restrito/empresa de sempre (vale enquanto a escolha não vence).
     * Decisões e contrato: api/docs/fiscal/monitor_cbs.md.
     */
    private const MONITOR_CBS_SESSAO = 'monitor_cbs_chave';
    private const MONITOR_CBS_USUARIO = 'monitor_cbs_usuario';

    /* GET auth/restrito/monitor_cbs: a página do monitor (os dados vêm depois, por monitor_cbs/carregar) */
    public function monitorCbs()
    {
        if (!multi_empresa()) {
            return redirect()->to(base_url('auth'));
        }
        $estado = $this->restritoAtual();
        $escolhaAtiva = $estado && $estado['etapa'] === 'empresa';
        if (!$escolhaAtiva && !session()->get(self::MONITOR_CBS_SESSAO)) {
            // Sem a chave do monitor e sem o login do Acesso restrito: volta ao login restrito com o aviso
            session()->set(self::RESTRITO_SESSAO, ['etapa' => 'login']);
            session()->setFlashdata('error', 'Entre pelo Acesso restrito para abrir o Monitor da CBS.');
            return redirect()->to(base_url('auth'));
        }
        return view('auth/monitor_cbs', [
            'usuario' => $escolhaAtiva ? (string) $estado['usuario'] : (string) session()->get(self::MONITOR_CBS_USUARIO),
            'tem_chave' => (bool) session()->get(self::MONITOR_CBS_SESSAO),
            'escolha_ativa' => $escolhaAtiva,
            'empresas_escolha' => $escolhaAtiva ? array_column($estado['empresas'], 'cnpj') : [],
        ]);
    }

    /* POST auth/restrito/monitor_cbs/entrar: confere o Acesso restrito na API e guarda a chave do monitor (12 horas) */
    public function monitorCbsEntrar()
    {
        [$status, $corpo] = $this->monitorCbsChave(true);
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* GET auth/restrito/monitor_cbs/carregar[?atualizar=1]: a situação de todas as empresas (cache de 10 min na API) */
    public function monitorCbsCarregar()
    {
        $query = $this->request->getGet('atualizar') ? ['atualizar' => 1] : [];
        [$status, $corpo] = $this->monitorCbsChamar('monitor_cbs', $query);
        $estado = $this->restritoAtual();
        $corpo['escolha_ativa'] = $estado && $estado['etapa'] === 'empresa';
        return $this->response->setStatusCode($status)->setJSON($corpo);
    }

    /* GET auth/restrito/monitor_cbs/exportar/(xlsx|csv)?texto=&situacao=&contratada=: o arquivo da API, repassado ao navegador */
    public function monitorCbsExportar(string $formato = '')
    {
        if (!in_array($formato, ['xlsx', 'csv'], true)) {
            return $this->response->setStatusCode(404)->setJSON(['message' => 'Formato de exportação inválido.']);
        }
        $query = [];
        foreach (['texto', 'situacao', 'contratada'] as $campo) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '') {
                $query[$campo] = $valor;
            }
        }
        [$status, $corpo, $resposta] = $this->monitorCbsChamar('monitor_cbs/exportar/' . $formato, $query, true);
        if ($status !== 200 || $resposta === null) {
            return $this->response->setStatusCode($status)->setJSON($corpo);
        }
        $nome = 'monitor_cbs_' . date('Y-m-d_His') . '.' . $formato;
        if (preg_match('/filename="?([^";]+)"?/i', $resposta->getHeaderLine('Content-Disposition'), $m)) {
            $nome = basename($m[1]);
        }
        $tipo = $resposta->getHeaderLine('Content-Type') ?: ($formato === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        return $this->response
            ->setHeader('Content-Type', $tipo)
            ->setHeader('Content-Disposition', 'attachment; filename="' . $nome . '"')
            ->setHeader('Cache-Control', 'no-store')
            ->setBody((string) $resposta->getBody());
    }

    /**
     * Chave do monitor na sessão ou, sem ela (ou com $nova), conferida agora com o e-mail e a senha do Acesso restrito
     * (POST /monitor_cbs/entrar); devolve [status, corpo] — 200 com a chave guardada, ou o erro para a tela.
     */
    private function monitorCbsChave(bool $nova = false): array
    {
        if (!$nova && session()->get(self::MONITOR_CBS_SESSAO)) {
            return [200, ['ok' => true]];
        }
        $estado = $this->restritoAtual();
        if (!$estado || $estado['etapa'] !== 'empresa') {
            return [401, ['codigo' => 'entrar', 'message' => 'O acesso ao monitor venceu. Entre de novo pelo Acesso restrito para abrir o Monitor da CBS.']];
        }
        $senha = $this->decifrarSenha((string) $estado['senha']);
        if ($senha === null) {
            return [401, ['codigo' => 'entrar', 'message' => 'Por segurança, entre de novo pelo Acesso restrito com o seu e-mail e senha.']];
        }
        [$status, $corpo] = $this->apiMonitorCbs('POST', 'monitor_cbs/entrar', [], ['email' => $estado['usuario'], 'senha' => $senha]);
        if ($status === 200 && !empty($corpo['chave'])) {
            session()->set(self::MONITOR_CBS_SESSAO, $corpo['chave']);
            session()->set(self::MONITOR_CBS_USUARIO, (string) $estado['usuario']);
            return [200, ['ok' => true]];
        }
        unset($corpo['chave']);
        return [$status === 200 ? 502 : $status, $corpo];
    }

    /** GET na API com a chave do monitor; a chave vencida é refeita uma vez (enquanto a escolha da empresa vale) */
    private function monitorCbsChamar(string $rota, array $query, bool $arquivo = false): array
    {
        for ($tentativa = 0; $tentativa < 2; $tentativa++) {
            [$status, $corpo] = $this->monitorCbsChave();
            if ($status !== 200) {
                return [$status, $corpo, null];
            }
            [$status, $corpo, $resposta] = $this->apiMonitorCbs('GET', $rota, $query, null, $arquivo);
            if ($status !== 401) {
                return [$status, $corpo, $resposta];
            }
            session()->remove(self::MONITOR_CBS_SESSAO);
        }
        $corpo['codigo'] = 'entrar';
        return [401, $corpo, null];
    }

    /** Chamada à API central (API_URL) com a chave do monitor; devolve [status, corpo JSON, resposta (só com $arquivo e 200)]. */
    private function apiMonitorCbs(string $metodo, string $rota, array $query = [], ?array $corpo = null, bool $arquivo = false): array
    {
        try {
            $client = \Config\Services::curlrequest([
                'baseURI' => rtrim((string) getenv('API_URL'), '/') . '/',
                // A leitura na hora passa por todas as empresas (4 por vez, até 10 s cada)
                'timeout' => 300,
                'connect_timeout' => 5,
                'verify' => false,
            ], null, null, false);
            $opcoes = [
                'headers' => ['Accept' => $arquivo ? '*/*' : 'application/json', 'x-chave-monitor' => (string) session()->get(self::MONITOR_CBS_SESSAO)],
                'http_errors' => false,
            ];
            if ($query) {
                $opcoes['query'] = $query;
            }
            if ($corpo !== null) {
                $opcoes['json'] = $corpo;
            }
            $resposta = $client->request($metodo, $rota, $opcoes);
            $status = $resposta->getStatusCode();
            if ($arquivo && $status === 200) {
                return [200, [], $resposta];
            }
            $dados = json_decode((string) $resposta->getBody(), true);
            return [$status, is_array($dados) ? $dados : ['message' => 'Resposta inesperada da API.'], null];
        } catch (\Exception $e) {
            log_message('error', 'Monitor da CBS: falha ao chamar a API: ' . $e->getMessage());
            return [503, ['message' => 'Não foi possível conectar à API. Tente novamente em instantes.'], null];
        }
    }

    /** Estado do Acesso restrito; a escolha da empresa vencida volta ao login da MaestriaTech */
    private function restritoAtual(): ?array
    {
        $estado = session()->get(self::RESTRITO_SESSAO);
        if (!is_array($estado) || empty($estado['etapa'])) {
            return null;
        }
        if ($estado['etapa'] === 'empresa' && (($estado['expira'] ?? 0) < time() || empty($estado['empresas']))) {
            $this->limparRestrito();
            $estado = ['etapa' => 'login'];
            session()->set(self::RESTRITO_SESSAO, $estado);
            $estado['aviso'] = 'O tempo para escolher a empresa acabou. Entre de novo com o seu e-mail e senha.';
        }
        return $estado;
    }

    private function limparRestrito(): void
    {
        session()->remove(self::RESTRITO_SESSAO);
        senha_esquecer(self::RESTRITO_COOKIE);
    }

    /** AES-256-GCM: o texto cifrado fica na sessão e a chave num cookie do navegador, só pelo tempo da escolha */
    private function cifrarSenha(string $senha): ?string
    {
        return senha_cifrar($senha, self::RESTRITO_COOKIE, self::RESTRITO_SEGUNDOS);
    }

    private function decifrarSenha(string $guardada): ?string
    {
        return senha_decifrar($guardada, self::RESTRITO_COOKIE);
    }

    /* POST auth/empresa: primeiro passo do login com várias empresas — confere o CNPJ na API */
    public function empresa()
    {
        // Saiu do Acesso restrito pela tela (login.js troca o cartão sem esperar o GET auth/restrito/sair)
        $this->limparRestrito();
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

    /** Consulta o CNPJ na API padrão (empresa_consultar em Empresa_helper.php) */
    private function consultarEmpresa(string $cnpj): array
    {
        return empresa_consultar($cnpj);
    }

    private function salvarEmpresa(object $dados): void
    {
        // A empresa de uma sessão anterior teria prioridade em api_url_empresa()/api_token() (empresa_atual)
        // e mandaria o login para a API antiga (ex.: padrão, sem o url_node que a consulta acabou de trazer)
        session()->remove('empresa');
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
        }

        $login = trim((string) $this->request->getPost('login'));
        $senha = (string) $this->request->getPost('password');
        $modo = (string) $this->request->getPost('modo');
        $resposta = $this->autenticar($login, $senha, $modo, $this->request->getPost('mobile'));
        // Acesso restrito com o CNPJ informado: a lista de empresas é consultada quando o seletor do cabeçalho abrir
        if ($modo === 'admin' && multi_empresa() && !empty(session()->get('user_data')['restrito'])) {
            troca_empresa_guardar('restrito', $login, $senha, null);
        }
        return $resposta;
    }

    /* ---------- Troca de empresa pelo cabeçalho, sem voltar ao login (Empresa_troca_helper.php) ---------- */

    /** O que é da empresa na sessão: sai antes de entrar em outra e volta se a entrada não der certo */
    private const SESSAO_DA_EMPRESA = ['logged_in', 'user_data', 'token', 'empresa', 'modulo', 'mobile', 'tamanho_fonte',
        'empresa_livraria', 'empresa_shopping', 'modulos_licenciados', TROCA_SESSAO];

    /* GET auth/empresas: as empresas do seletor do cabeçalho */
    public function empresas()
    {
        if (!troca_empresa_pode()) {
            return $this->recusarTroca(403, 'A troca de empresa não está disponível neste acesso. Saia e entre de novo.');
        }
        $troca = session()->get(TROCA_SESSAO);
        if ($troca['empresas'] === null) {
            $senha = senha_decifrar((string) $troca['senha'], TROCA_COOKIE);
            [$lista, $erro] = $senha === null ? [null, 'Saia e entre de novo para trocar de empresa.'] : empresa_listar_restrito($troca['usuario'], $senha);
            if ($erro) {
                return $this->recusarTroca(503, $erro);
            }
            $troca['empresas'] = troca_empresa_lista($lista);
            session()->set(TROCA_SESSAO, $troca);
        }
        return $this->response->setJSON(['ok' => true, 'empresas' => $troca['empresas']]);
    }

    /*
     * POST auth/mudar_empresa { cnpj, destino? }: entra na empresa escolhida refazendo o login, com as conferências de sempre
     * (na API dela, quando tem servidor próprio). Se não der certo, continua na empresa em que estava. O destino (Painel do
     * escritório) é uma das telas de PainelEscritorio::DESTINOS; sem ele, a tela inicial do usuário.
     */
    public function mudarEmpresa()
    {
        if (!troca_empresa_pode()) {
            return $this->recusarTroca(403, 'A troca de empresa não está disponível neste acesso. Saia e entre de novo.');
        }
        $troca = session()->get(TROCA_SESSAO);
        $pedido = $this->request->getJSON(true) ?: [];
        $cnpj = empresa_normalizar_cnpj((string) ($pedido['cnpj'] ?? ''));
        $tela = is_string($pedido['destino'] ?? null) ? (PainelEscritorio::DESTINOS[$pedido['destino']] ?? null) : null;
        if (!in_array($cnpj, array_column((array) $troca['empresas'], 'cnpj'), true)) {
            return $this->recusarTroca(422, 'Escolha uma das empresas da lista.');
        }
        $senha = senha_decifrar((string) $troca['senha'], TROCA_COOKIE);
        if ($senha === null) {
            return $this->recusarTroca(403, 'Por segurança, saia e entre de novo para trocar de empresa.');
        }

        // A conta MaestriaTech confere antes de mexer na sessão: a lista pode ter mudado depois do login
        $entrada = null;
        if ($troca['tipo'] === 'xkey') {
            [$entrada, $troca['empresas'], $erro] = $this->entradaPelaXkey($troca, $senha, $cnpj);
            if ($erro) {
                return $this->recusarTroca(409, $erro);
            }
        }
        [$dados, $erro] = $this->consultarEmpresa($cnpj);
        if ($erro) {
            return $this->recusarTroca(409, $erro);
        }

        $antes = array_intersect_key(session()->get() ?? [], array_flip(self::SESSAO_DA_EMPRESA));
        $empresaAntes = empresa_salva();
        $chaveAntes = (string) $_COOKIE[TROCA_COOKIE];
        $mobile = session()->get('mobile');
        session()->remove(array_merge(self::SESSAO_DA_EMPRESA, ['retomada', 'retomada_destino']));
        $this->salvarEmpresa($dados);
        $this->dadosEmpresa = $dados;
        $this->curl = \Config\Services::curlrequest(curl_opts(), null, null, false);
        $this->trocandoEmpresa = true;
        $resposta = $troca['tipo'] === 'xkey'
            ? $this->autenticar((string) ($entrada->xkey->email ?? $troca['usuario']), '', 'xkey', $mobile, $entrada)
            : $this->autenticar($troca['usuario'], $senha, 'admin', $mobile);

        if (session()->get('logged_in')) {
            troca_empresa_guardar($troca['tipo'], $troca['usuario'], $senha, $troca['empresas']);
            if ($tela) {
                session()->set('modulo', 4);
                return $this->response->setJSON(['ok' => true, 'destino' => base_url($tela)]);
            }
            return $this->response->setJSON(['ok' => true, 'destino' => $resposta->getHeaderLine('Location') ?: base_url('modulos')]);
        }

        $erro = trim(strip_tags((string) session()->getFlashdata('error')));
        session()->remove(array_merge(self::SESSAO_DA_EMPRESA, ['error', 'aviso_troca', 'troca_senha', '_ci_old_input']));
        session()->set($antes);
        if ($empresaAntes) {
            salvar_empresa($empresaAntes['cnpj'], $empresaAntes['nome'], $empresaAntes['api'], $empresaAntes['token']);
        }
        $_COOKIE[TROCA_COOKIE] = $chaveAntes;
        setcookie(TROCA_COOKIE, $chaveAntes, empresa_opcoes_cookie(0));
        return $this->recusarTroca(409, $erro ?: 'Não foi possível entrar nesta empresa.');
    }

    /**
     * Login da conta MaestriaTech na empresa escolhida: [corpo do login, empresas do usuário agora, erro]. A API confere de novo
     * o usuário, as unidades e o colaborador vinculado.
     */
    private function entradaPelaXkey(array $troca, string $senha, string $cnpj): array
    {
        $semAcesso = 'Você não tem mais acesso a esta empresa. Saia e entre de novo para atualizar a lista.';
        [$corpo, $erro] = empresa_login_xkey('auth/xkey', ['email' => $troca['usuario'], 'senha' => $senha]);
        if ($erro) {
            return [null, $troca['empresas'], $erro];
        }
        if (!empty($corpo->auth)) {
            // Restou só uma empresa: a API já entra nela
            $unica = empresa_normalizar_cnpj((string) ($corpo->empresa->cnpj ?? ''));
            return $unica === $cnpj ? [$corpo, [], null] : [null, $troca['empresas'], $semAcesso];
        }
        $empresas = [];
        foreach (($corpo->empresas ?? []) as $item) {
            $deste = empresa_normalizar_cnpj((string) ($item->cnpj ?? ''));
            $empresas[] = ['cnpj' => $deste, 'nome' => trim((string) ($item->nome ?? '')) ?: empresa_formatar_cnpj($deste), 'contador' => !empty($item->contador)];
        }
        if (empty($corpo->escolher) || !in_array($cnpj, array_column($empresas, 'cnpj'), true)) {
            return [null, $troca['empresas'], $semAcesso];
        }
        [$entrada, $erro] = empresa_login_xkey('auth/xkey/empresa', ['chave' => (string) ($corpo->chave ?? ''), 'cnpj' => $cnpj]);
        if ($erro || empty($entrada->auth)) {
            return [null, $troca['empresas'], $erro ?: ($entrada->mensagem ?? $entrada->message ?? 'Não foi possível entrar nesta empresa.')];
        }
        return [$entrada, $empresas, null];
    }

    /**
     * Registra a entrada no log do sistema da empresa (login ou troca de empresa). Nunca atrapalha o login: a API própria
     * de um cliente pode ser anterior a esta rota, e a falha vai só para o log do front.
     */
    private function registrarAcesso(string $token): void
    {
        try {
            $resposta = $this->curl->request('POST', 'auth/registro_acesso', [
                'json' => ['troca' => $this->trocandoEmpresa],
                'headers' => ['x-access-token' => $token, 'x-forwarded-for' => ip_visitante($this->request)],
                'timeout' => 4,
                'connect_timeout' => 2,
                'http_errors' => false,
            ]);
            if ($resposta->getStatusCode() >= 400) {
                log_message('notice', 'Login: a API não registrou o acesso (HTTP ' . $resposta->getStatusCode() . ')');
            }
        } catch (\Throwable $e) {
            log_message('notice', 'Login: a API não registrou o acesso: ' . $e->getMessage());
        }
    }

    private function recusarTroca(int $status, string $mensagem)
    {
        // Senha da MaestriaTech trocada depois do login: a guardada não vale mais
        if (stripos($mensagem, 'senha inválid') !== false) {
            $mensagem = 'A sua senha da MaestriaTech mudou depois que você entrou. Saia e entre de novo para trocar de empresa.';
        }
        return $this->response->setStatusCode($status)->setJSON(['ok' => false, 'mensagem' => $mensagem]);
    }

    /**
     * Login na API da empresa já guardada (empresa_salva): usuário e senha ou, no "Acesso restrito" (modo admin),
     * e-mail e senha da MaestriaTech. Grava a sessão e decide a tela de entrada. Usado pelo formulário (check) e pela
     * escolha da empresa no Acesso restrito sem CNPJ (restritoEmpresa).
     */
    private function autenticar(string $login, string $senha, string $modo, $mobile, ?object $respostaPronta = null)
    {
        try {
            $client = $this->curl;

            // Login pela conta MaestriaTech: a API central já conferiu e devolveu o token; o resto é igual ao login de sempre
            if ($respostaPronta !== null) {
                $body = $respostaPronta;
            } else {
            $response = $client->request('POST', 'auth', [
                'json' => [
                    'usuario' => $login,
                    'senha' => $senha,
                    'modo' => $modo,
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

            // Resposta que não é da API (ex.: túnel do ngrok desligado devolve 404 em HTML, proxy com 502/503):
            // o servidor da empresa está fora do ar, não é login inválido
            if (!is_object($body)) {
                log_message('error', "Login: a API da empresa respondeu {$code} {$reason} sem JSON (" . (empresa_salva()['cnpj'] ?? '') . ')');
                session()->setFlashdata('error', 'O servidor da empresa está fora do ar ou sem acesso. Tente novamente em instantes ou entre em contato com o suporte.');
                return redirect()->to(base_url('auth'))->withInput();
            }
            }

            if (empty($body->auth)) {
                // Senha vencida ou em branco (primeiro acesso): a API pede a troca antes de entrar
                if (!empty($body->troca_obrigatoria) && $modo !== 'admin') {
                    session()->set('troca_senha', [
                        'usuario' => (string) ($body->usuario ?? $login),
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

            // Login pelo "Acesso restrito" (modo admin, validado na MaestriaTech): acesso total, como supervisor
            $restrito = $modo === 'admin' || !empty($body->usuario->restrito);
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

            // Login novo: a troca de empresa pelo cabeçalho recomeça (quem pode trocar a guarda de novo, depois daqui)
            troca_empresa_esquecer();
            session()->set($session_user);
            session()->set('token', $body->token);
            // A tela de módulos entra com animação quando vem do login (navegador sem a transição entre páginas)
            session()->setFlashdata('entrada_login', true);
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
                    // API própria com várias empresas (devolveu a empresa no login): as URLs levam /cnpj/<cnpj>
                    'api_cnpj' => $salva['api'] !== '' && !empty($body->empresa->cnpj),
                    // Conferência periódica do servidor da empresa (empresa_conferir_sessao no AuthFilter)
                    'conferida_em' => time(),
                    // Momento do login nesta empresa: as abas abertas em outra sabem que ficaram para trás (empresa_troca.js)
                    'entrou_em' => (int) (microtime(true) * 1000),
                ]);
            }
            session()->set('mobile', $mobile);
            sessao_registrar_atividade();
            $this->registrarAcesso((string) $body->token);

            $destino = $this->resolverDestinoPosLogin($body, is_array($permissoes) ? $permissoes : [], $supervisor);
            if (session()->has('retomada')) {
                session()->set('retomada_destino', $destino);
                return redirect()->to(base_url('auth/retomada'));
            }
            return redirect()->to($destino);

        } catch (HTTPException $e) {
            // Log do erro para depuração
            log_message('error', 'Erro de conexão com API: ' . $e->getMessage());

            // Falha de conexão (recusada, tempo esgotado, DNS, SSL) ou túnel/proxy no lugar da API: servidor fora do ar.
            // O erro 22 é a API respondendo com erro (ex.: consulta das permissões depois do login).
            session()->setFlashdata('error', \App\Libraries\ServidorForaDoAr::eh($e)
                ? \App\Libraries\ServidorForaDoAr::MENSAGEM
                : 'Não foi possível concluir o login: o servidor recusou a consulta. Tente novamente e, se repetir, entre em contato com o suporte.');
            return redirect()->to(base_url('auth'))->withInput();

        } catch (\Exception $e) {
            // Captura qualquer outra exceção
            log_message('error', 'Erro inesperado no login: ' . $e->getMessage());

            session()->setFlashdata('error', 'Ocorreu um erro inesperado. Por favor, entre em contato com o suporte técnico.');
            return redirect()->to(base_url('auth'))->withInput();
        }
    }

    /**
     * Decide a tela inicial após login ou troca de colaborador (página inicial configurada ou módulos).
     */
    private function resolverDestinoPosLogin(object $body, array $permissoes, string $supervisor): string
    {
        $client = $this->curl;
        $pag_inicial = (!empty($body->usuario->pag_inicial) && $body->usuario->pag_inicial != 0) ? $body->usuario->pag_inicial : null;
        $pag_unica = (!empty($pag_inicial)) ? ($body->usuario->pag_unica ?? false) : false;
        $url_inicial = $body->usuario->url_inicial ?? null;
        $permissao_inicial = $body->usuario->permissao_inicial ?? null;
        $descricao_inicial = $body->usuario->descricao_inicial ?? null;

        if ($pag_inicial && $url_inicial) {
            $has_permission = true;
            $error_message = null;

            if ($supervisor !== 'S') {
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
                        $error_message = 'Você não tem permissão para acessar esta tela.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; ' . esc($tela) . '</small>';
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
                return base_url('modulos');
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

            return base_url($url_ltrim);
        } elseif ($pag_inicial && !$url_inicial) {
            session()->setFlashdata('error_permissao', 'A página inicial configurada não foi encontrada.');
            if ($pag_unica) {
                session()->setFlashdata('is_pag_unica_blocked', true);
            }
            return base_url('modulos');
        }

        return base_url('modulos');
    }

    /**
     * POST auth/acessar_como { colaborador_id }: desloga o usuário atual e entra com a sessão do colaborador
     * escolhido (permissões, filiais e telas dele). Permitido somente para Supervisor=S e Acesso restrito.
     */
    public function acessarComo()
    {
        $acesso = acesso_usuario();
        $jaAssumido = !empty(session()->get('user_data')['acessado_por']);
        if (($acesso['supervisor'] !== 'S' && empty($acesso['restrito'])) || $jaAssumido) {
            return $this->response->setStatusCode(403)->setJSON([
                'ok' => false,
                'message' => 'Somente um supervisor ou acesso restrito pode acessar como outro colaborador.',
            ]);
        }

        $json = $this->request->getJSON(true);
        $colaboradorId = (int) (($json['colaborador_id'] ?? null) ?: $this->request->getPost('colaborador_id'));
        if ($colaboradorId <= 0) {
            return $this->response->setStatusCode(422)->setJSON([
                'ok' => false,
                'message' => 'Informe um colaborador válido.',
            ]);
        }

        try {
            $client = $this->curl;
            $response = $client->request('POST', 'auth/acessar_como', [
                'json' => ['colaborador_id' => $colaboradorId],
                'timeout' => 10,
                'connect_timeout' => 5,
                'http_errors' => false,
            ]);
            $status = $response->getStatusCode();
            $body = json_decode((string) $response->getBody());

            if ($status !== 200 || empty($body->auth) || empty($body->token) || empty($body->usuario)) {
                return $this->response->setStatusCode($status >= 400 ? $status : 400)->setJSON([
                    'ok' => false,
                    'message' => $body->message ?? $body->mensagem ?? 'Não foi possível acessar como este colaborador.',
                ]);
            }

            $resPerm = $client->request('GET', 'auth', [
                'headers' => ['x-access-token' => $body->token],
                'timeout' => 10,
                'http_errors' => false,
            ]);
            $permissoes = json_decode((string) $resPerm->getBody());
            $permissoes = is_array($permissoes) ? $permissoes : [];

            $supervisorAlvo = eh_supervisor($body->usuario->supervisor ?? 'N') ? 'S' : 'N';
            $acessadoPor = isset($body->acessado_por) ? (array) $body->acessado_por : null;

            // Desloga a sessão anterior e monta a sessão limpa do colaborador alvo (mantendo a empresa atual)
            session()->remove(['logged_in', 'user_data', 'token', 'modulo', 'tamanho_fonte', 'empresa_livraria', 'empresa_shopping', 'modulos_licenciados']);
            session()->set([
                'logged_in' => true,
                'user_data' => [
                    'id'              => $body->usuario->codigo,
                    'nome'            => $body->usuario->nome,
                    'tipo'            => $body->usuario->tipo,
                    'cpf'             => $body->usuario->cpf,
                    'supervisor'      => $supervisorAlvo,
                    'restrito'        => false,
                    'pag_unica'       => $body->usuario->pag_unica ?? false,
                    'departamento_id' => $body->usuario->departamento_id ?? $body->usuario->centro_custo ?? null,
                    'permissoes'      => $permissoes,
                    'acessado_por'    => $acessadoPor,
                ],
                'token' => $body->token,
            ]);
            session()->setFlashdata('entrada_login', true);

            $destino = $this->resolverDestinoPosLogin($body, $permissoes, $supervisorAlvo);

            return $this->response->setJSON([
                'ok'       => true,
                'token'    => $body->token,
                'redirect' => $destino,
            ]);
        } catch (\Throwable $e) {
            log_message('error', 'Erro ao acessar como colaborador: ' . $e->getMessage());
            return $this->response->setStatusCode(503)->setJSON([
                'ok' => false,
                'message' => 'Não foi possível falar com o servidor agora. Tente novamente.',
            ]);
        }
    }

    /* GET auth/retomada: depois do login pedido por inatividade, volta para a tela (Inatividade_helper.php) */
    public function retomada()
    {
        if (!session()->has('logged_in')) {
            return redirect()->to(base_url('auth'));
        }
        $retomada = session()->get('retomada');
        $destino = (string) (session()->get('retomada_destino') ?: base_url('modulos'));
        session()->remove(['retomada', 'retomada_destino']);

        // Sem identidade guardada, a sessão já tinha acabado no servidor: abre o endereço pedido, com as permissões de quem entrou
        $mesmo = is_array($retomada) && in_array($retomada['identidade'], ['', sessao_identidade()], true);
        if ($mesmo) {
            if ($retomada['modulo'] !== null) {
                session()->set('modulo', $retomada['modulo']);
            }
            if ($retomada['url'] !== '') {
                $destino = base_url() . $retomada['url'];
            }
        } else {
            session()->keepFlashdata(['error', 'error_permissao', 'is_pag_unica_blocked', 'entrada_login']);
        }

        return view('auth/retomada', ['dados' => [
            'quem' => sessao_identidade(),
            'token' => (string) session()->get('token'),
            'destino' => $destino,
        ]]);
    }

    /* POST auth/atividade: o usuário está mexendo em alguma aba (no máximo um aviso por minuto) */
    public function atividade()
    {
        $inativa = sessao_inativa(INATIVIDADE_TOLERANCIA);
        if (session()->has('logged_in') && !$inativa) {
            sessao_registrar_atividade();
        }
        return $this->response->setJSON(['inativa' => $inativa]);
    }

    /* POST auth/inatividade: a tela ficou sem uso; encerra, a não ser que o servidor tenha visto uso mais recente */
    public function inatividade()
    {
        if (session()->has('logged_in') && !sessao_inativa()) {
            return $this->response->setJSON(['ativa' => true]);
        }
        sessao_encerrar_por_inatividade();
        return $this->response->setJSON(['ativa' => false]);
    }

    public function logout()
    {
        session()->remove(['retomada', 'retomada_destino', 'atividade_em', PainelEscritorio::SESSAO]);
        troca_empresa_esquecer();
        if (session()->has('logged_in')) {
            // O CNPJ guardado no navegador continua para o próximo login, que volta a começar pela conta MaestriaTech
            $array_items = ['logged_in', 'user_data', 'empresa', 'token', 'modulo', 'tamanho_fonte'];
            session()->remove($array_items);
            login_definir_modo('xkey');
            return redirect()->to(base_url('auth?access=out'))->with('error', 'Você foi deslogado.');
        }
        return redirect()->to(base_url('auth'));
    }
}