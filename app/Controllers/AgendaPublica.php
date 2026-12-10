<?php

namespace App\Controllers;

use App\Libraries\LinkPublico;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Link de agendamento da Agenda, SEM login: o colaborador configura o link na Agenda (General\Agenda::link, permissão
 * 578.06) e o compartilha; quem recebe abre /agendar/<código>, escolhe o tipo de reunião e um horário livre e pede a
 * reunião. O link do e-mail /agendar/<código>/cancelar/<código do pedido> cancela o pedido.
 *
 * Segurança (o mesmo modelo do portal do cliente, App\Controllers\PortalCliente):
 *  - <código> = CNPJ + token cifrados (App\Libraries\LinkPublico, contexto "agenda": o código de uma cotação ou de um
 *    portal não abre o link e vice-versa). Este controller decifra, acha a API da empresa e chama /agenda_publico pelo
 *    servidor com a chave compartilhada x-chave-front. O navegador do visitante nunca fala com a API.
 *  - código inválido, alterado, link desativado ou de colaborador inativo: sempre a mesma página/resposta 404.
 *  - limites por IP (Throttler): 300 requisições a cada 10 min; 10 códigos inválidos em 1 hora bloqueiam o IP por
 *    1 hora (429). A API tem os limites dela (pedidos por IP e por link).
 *  - pedidos e cancelamentos só por POST com JSON, origem conferida e o token do formulário emitido ao abrir (12 h).
 *    Sem sessão nem cookie. A página não mostra a agenda, só os horários livres.
 *  - cabeçalhos: noindex, Referrer-Policy no-referrer, Cache-Control no-store, CSP só com os arquivos daqui.
 */
class AgendaPublica extends BaseController
{
    private const MAX_CORPO = 16 * 1024;
    private const LIMITE_REQUISICOES = 300;
    private const JANELA_REQUISICOES = 600;
    private const LIMITE_INVALIDOS = 10;
    private const BLOQUEIO = 3600;
    private const MENSAGEM_INVALIDO = 'Link de agendamento inválido ou desativado. Peça um novo link a quem o enviou.';

    /** GET agendar/<código> — a página (sem dados) ou a página genérica de link inválido (404). */
    public function index($codigo = '')
    {
        return $this->abrirPagina((string) $codigo, '', 'agendar');
    }

    /** GET agendar/<código>/cancelar/<código do pedido> — a página de cancelamento. */
    public function cancelamento($codigo = '', $cancelar = '')
    {
        if (!preg_match('/^[A-Za-z0-9_-]{43}$/', (string) $cancelar)) {
            $this->cabecalhos();
            return $this->invalido(true, '../../../');
        }
        return $this->abrirPagina((string) $codigo, (string) $cancelar, 'cancelar');
    }

    /** POST agendar/dados { codigo } — dados da página + token do formulário. */
    public function dados()
    {
        return $this->repassar('abrir', false, fn() => []);
    }

    /** POST agendar/horarios { codigo, tipo, inicio } — horários livres de 7 dias. */
    public function horarios()
    {
        return $this->repassar('horarios', false, fn(array $corpo) => [
            'tipo' => (int) ($corpo['tipo'] ?? 0),
            'inicio' => mb_substr((string) ($corpo['inicio'] ?? ''), 0, 10),
        ]);
    }

    /** POST agendar/solicitar { codigo, tipo, inicio, nome, email, telefone, empresa, assunto, mensagem, site } */
    public function solicitar()
    {
        return $this->repassar('solicitar', true, fn(array $corpo) => [
            'tipo' => (int) ($corpo['tipo'] ?? 0),
            'inicio' => mb_substr((string) ($corpo['inicio'] ?? ''), 0, 16),
            'nome' => mb_substr((string) ($corpo['nome'] ?? ''), 0, 150),
            'email' => mb_substr((string) ($corpo['email'] ?? ''), 0, 150),
            'telefone' => mb_substr((string) ($corpo['telefone'] ?? ''), 0, 30),
            'empresa' => mb_substr((string) ($corpo['empresa'] ?? ''), 0, 150),
            'assunto' => mb_substr((string) ($corpo['assunto'] ?? ''), 0, 100),
            'mensagem' => mb_substr((string) ($corpo['mensagem'] ?? ''), 0, 2000),
            'site' => mb_substr((string) ($corpo['site'] ?? ''), 0, 200),
            // Endereço desta página, para a API montar o link de cancelamento enviado por e-mail
            'pagina' => base_url('agendar/' . (string) ($corpo['codigo'] ?? '')),
        ]);
    }

    /** POST agendar/cancelamento { codigo, cancelar } — o pedido a cancelar. */
    public function consultarCancelamento()
    {
        return $this->repassar('cancelamento', false, fn(array $corpo) => [
            'cancelar' => mb_substr((string) ($corpo['cancelar'] ?? ''), 0, 64),
        ]);
    }

    /** POST agendar/cancelar { codigo, cancelar, motivo } */
    public function cancelar()
    {
        return $this->repassar('cancelar', true, fn(array $corpo) => [
            'cancelar' => mb_substr((string) ($corpo['cancelar'] ?? ''), 0, 64),
            'motivo' => mb_substr((string) ($corpo['motivo'] ?? ''), 0, 500),
        ]);
    }

    /* ---------------------------------------------------------------- apoio */

    /** Confere o código e abre a página (agendar ou cancelar). $raiz: caminho relativo até a pasta pública. */
    private function abrirPagina(string $codigo, string $cancelar, string $modo)
    {
        $raiz = $modo === 'cancelar' ? '../../../' : '../';
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return $this->pagina('limite', 429, $raiz, $bloqueio);
        }
        $link = LinkPublico::decifrar($codigo, null, LinkPublico::CONTEXTO_AGENDA);
        if (!$link) {
            return $this->invalido(true, $raiz);
        }
        [$status] = $this->api($link, 'conferir', []);
        if ($status === 204) {
            return $this->pagina('ok', 200, $raiz, 0, $codigo, $cancelar, $modo);
        }
        if ($status === 404) {
            return $this->invalido(true, $raiz);
        }
        return $this->pagina($status === 429 ? 'limite' : 'fora', $status === 429 ? 429 : 503, $raiz, $status === 429 ? 600 : 0);
    }

    /**
     * Confere limites, origem, JSON, código e (nas gravações) o token do formulário; chama a API e devolve a resposta
     * dela. $montar recebe o corpo e devolve os campos repassados à API (lista branca).
     */
    private function repassar(string $rota, bool $gravacao, callable $montar)
    {
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return $this->json(429, ['message' => 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'], $bloqueio);
        }
        if (!$this->mesmaOrigem()) {
            return $this->json(403, ['message' => 'Acesso negado.']);
        }
        $bruto = (string) $this->request->getBody();
        if (strlen($bruto) > self::MAX_CORPO) {
            return $this->json(413, ['message' => 'Texto grande demais.']);
        }
        if (stripos($this->request->getHeaderLine('Content-Type'), 'application/json') !== 0) {
            return $this->json(415, ['message' => 'Formato inválido.']);
        }
        $corpo = json_decode($bruto, true);
        $codigo = is_array($corpo) ? (string) ($corpo['codigo'] ?? '') : '';
        $link = LinkPublico::decifrar($codigo, null, LinkPublico::CONTEXTO_AGENDA);
        if (!$link) {
            return $this->invalido(false);
        }
        if ($gravacao && !LinkPublico::conferirTokenFormulario((string) $this->request->getHeaderLine('X-Token-Form'), $codigo, null, null, LinkPublico::CONTEXTO_AGENDA)) {
            return $this->json(403, ['message' => 'A página ficou aberta por muito tempo. Recarregue a página e tente de novo.', 'recarregar' => true]);
        }
        [$status, $dados] = $this->api($link, $rota, $montar($corpo));
        // 404 do link (mensagem genérica da API) conta como tentativa inválida; o de um pedido de cancelamento também
        if ($status === 404) {
            return $this->invalido(false);
        }
        if ($status === 0 || $status >= 500 || $dados === null) {
            return $this->json(503, ['message' => 'Não foi possível atender agora. Tente de novo em alguns minutos.']);
        }
        if (($rota === 'abrir' || $rota === 'cancelamento') && $status === 200) {
            $dados['formulario'] = LinkPublico::tokenFormulario($codigo, null, null, LinkPublico::CONTEXTO_AGENDA);
        }
        return $this->json($status, $dados, $status === 429 ? 600 : 0);
    }

    /**
     * Chama a API da empresa do link: [status, dados|null]. 0 = falha de conexão. A empresa não encontrada vale como
     * link inválido (404).
     */
    private function api(array $link, string $rota, array $campos): array
    {
        $chaveFront = (string) getenv('LINK_PUBLICO_CHAVE_FRONT');
        if (strlen($chaveFront) < 32) {
            log_message('error', 'Link de agendamento: LINK_PUBLICO_CHAVE_FRONT não configurada (mín. 32 caracteres).');
            return [0, null];
        }
        $base = rtrim((string) getenv('API_URL'), '/');
        if (multi_empresa()) {
            if ($link['cnpj'] === '') {
                return [404, null];
            }
            [$empresa] = empresa_consultar($link['cnpj'], true);
            if (!$empresa) {
                return [404, null];
            }
            $propria = (string) ($empresa->api ?? '');
            $base = preg_match('#^https?://#i', $propria) ? rtrim($propria, '/') : $base . '/cnpj/' . $link['cnpj'];
        }
        try {
            $cliente = \Config\Services::curlrequest([
                'baseURI' => $base . '/',
                'timeout' => 30,
                'connect_timeout' => 5,
                'verify' => false,
            ], null, null, false);
            $resposta = $cliente->request('POST', 'agenda_publico/' . $rota, [
                'http_errors' => false,
                'body' => json_encode(array_merge($campos, ['token' => $link['token']]), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                'headers' => [
                    'Content-Type' => 'application/json',
                    'Accept' => 'application/json',
                    'x-chave-front' => $chaveFront,
                    // API própria de cliente com várias empresas no mesmo banco: a empresa do link
                    'x-empresa' => $link['cnpj'] ?? '',
                    'x-ip-visitante' => $this->request->getIPAddress(),
                    'x-navegador-visitante' => mb_substr((string) $this->request->getUserAgent(), 0, 255),
                ],
            ]);
            $status = $resposta->getStatusCode();
            $dados = json_decode((string) $resposta->getBody(), true);
            return [$status, is_array($dados) ? $dados : ($status === 204 ? [] : null)];
        } catch (\Throwable $e) {
            log_message('error', 'Link de agendamento: falha ao chamar a API (' . $rota . '): ' . $e->getMessage());
            return [0, null];
        }
    }

    /** Link inválido: conta a tentativa do IP e responde sempre igual (página ou JSON 404). */
    private function invalido(bool $pagina, string $raiz = '../')
    {
        $ip = $this->chaveIp();
        $throttler = service('throttler');
        if (!$throttler->check('aglinv_' . $ip, self::LIMITE_INVALIDOS, self::BLOQUEIO)) {
            cache()->save('aglblq_' . $ip, 1, self::BLOQUEIO);
        }
        return $pagina
            ? $this->pagina('invalido', 404, $raiz)
            : $this->json(404, ['message' => self::MENSAGEM_INVALIDO]);
    }

    /** Segundos de espera se o IP passou do limite (ou está bloqueado); 0 se pode seguir. */
    private function limites(): int
    {
        $ip = $this->chaveIp();
        if (cache()->get('aglblq_' . $ip)) {
            return self::BLOQUEIO;
        }
        $throttler = service('throttler');
        if (!$throttler->check('aglreq_' . $ip, self::LIMITE_REQUISICOES, self::JANELA_REQUISICOES)) {
            return max(1, (int) $throttler->getTokenTime());
        }
        return 0;
    }

    private function chaveIp(): string
    {
        return md5((string) $this->request->getIPAddress());
    }

    /** Gravação só a partir desta mesma página (Origin igual ao host; sem Origin, Sec-Fetch-Site same-origin). */
    private function mesmaOrigem(): bool
    {
        if (strtoupper($this->request->getMethod()) !== 'POST') {
            return false;
        }
        $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
        $origem = $this->request->getHeaderLine('Origin');
        if ($origem !== '') {
            $partes = parse_url($origem);
            $hostOrigem = strtolower(($partes['host'] ?? '') . (isset($partes['port']) ? ':' . $partes['port'] : ''));
            return $host !== '' && $hostOrigem === $host;
        }
        return $this->request->getHeaderLine('Sec-Fetch-Site') === 'same-origin';
    }

    private function cabecalhos(): void
    {
        $this->response->setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        $this->response->setHeader('Referrer-Policy', 'no-referrer');
        $this->response->setHeader('Cache-Control', 'no-store, max-age=0');
        $this->response->setHeader('Pragma', 'no-cache');
        $this->response->setHeader('X-Content-Type-Options', 'nosniff');
        $this->response->setHeader('X-Frame-Options', 'SAMEORIGIN');
        $this->response->setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; "
            . "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'");
    }

    private function json(int $status, array $dados, int $esperar = 0): ResponseInterface
    {
        if ($esperar > 0) {
            $this->response->setHeader('Retry-After', (string) $esperar);
        }
        return $this->response->setStatusCode($status)->setJSON($dados);
    }

    /** Página: estado ok (carrega os dados por JS), invalido, limite ou fora (API indisponível). */
    private function pagina(string $estado, int $status, string $raiz, int $esperar = 0, string $codigo = '', string $cancelar = '', string $modo = 'agendar'): ResponseInterface
    {
        if ($esperar > 0) {
            $this->response->setHeader('Retry-After', (string) $esperar);
        }
        return $this->response->setStatusCode($status)->setBody(view('agenda_publica/pagina', [
            'estado' => $estado,
            'codigo' => $codigo,
            'cancelar' => $cancelar,
            'modo' => $modo,
            'raiz' => $raiz,
            // Endereço relativo das chamadas (agendar/dados...) a partir da página
            'acoes' => $modo === 'cancelar' ? '../../' : './',
        ]));
    }
}
