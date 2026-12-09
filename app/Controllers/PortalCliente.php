<?php

namespace App\Controllers;

use App\Libraries\LinkPublico;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Portal do cliente do projeto (Gestão de projetos, etapa 7a), SEM login: a equipe gera o link de uma pessoa do cliente
 * no Painel do projeto (Project\ProjectPanel::portal) e envia por WhatsApp/e-mail; a pessoa abre /portal/<código> e
 * acompanha o projeto (andamento, marcos, tarefas e comentários marcados "Visível ao cliente"), comenta com arquivos e
 * aprova ou pede ajuste nas tarefas que pedem a aprovação dela.
 *
 * Segurança (o mesmo modelo da cotação pública, App\Controllers\CotacaoFornecedor):
 *  - <código> = CNPJ + token cifrados (App\Libraries\LinkPublico, contexto "portal": o código de uma cotação não abre o
 *    portal e vice-versa). Este controller decifra, acha a API da empresa e chama /projeto_portal_publico pelo servidor
 *    com a chave compartilhada x-chave-front. O navegador do cliente nunca fala com a API.
 *  - código inválido, alterado, revogado, vencido ou de projeto encerrado: sempre a mesma página/resposta 404.
 *  - limites por IP (Throttler): 400 requisições a cada 10 min (o envio de arquivo vai em partes de 1 MB); 10 códigos
 *    inválidos em 1 hora bloqueiam o IP por 1 hora (429). A API tem os limites dela (por IP e por link).
 *  - gravações só por POST com JSON, origem conferida e o token do formulário emitido ao abrir (12 h). Sem sessão nem
 *    cookie. Arquivos do cliente em partes de até 1 MB (o PHP deste front não recebe 20 MB de uma vez).
 *  - cabeçalhos: noindex, Referrer-Policy no-referrer, Cache-Control no-store, CSP só com os arquivos daqui (imagens
 *    também blob:, para as miniaturas baixadas por POST); a página não traz dados no HTML.
 */
class PortalCliente extends BaseController
{
    private const MAX_CORPO = 64 * 1024;
    // Parte de arquivo: 1 MB em base64 (≈ 1,4 MB) mais o resto do corpo, como a API
    private const MAX_CORPO_PARTE = 1536 * 1024;
    private const LIMITE_REQUISICOES = 400;
    private const JANELA_REQUISICOES = 600;
    private const LIMITE_INVALIDOS = 10;
    private const BLOQUEIO = 3600;
    private const MENSAGEM_INVALIDO = 'Link inválido ou expirado. Peça um novo link à empresa responsável pelo projeto.';

    /** GET portal/<código> — a página (sem dados) ou a página genérica de link inválido (404). */
    public function index($codigo = '')
    {
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return $this->pagina('limite', 429, $bloqueio);
        }
        $link = LinkPublico::decifrar((string) $codigo, null, LinkPublico::CONTEXTO_PORTAL);
        if (!$link) {
            return $this->invalido(true);
        }
        [$status] = $this->api($link, 'conferir', []);
        if ($status === 204) {
            return $this->pagina('ok', 200, 0, (string) $codigo);
        }
        if ($status === 404) {
            return $this->invalido(true);
        }
        return $this->pagina($status === 429 ? 'limite' : 'fora', $status === 429 ? 429 : 503, $status === 429 ? 600 : 0);
    }

    /** POST portal/dados { codigo } — dados da página + token do formulário. */
    public function dados()
    {
        return $this->repassar('abrir', false, fn() => []);
    }

    /** POST portal/arquivo { codigo, anexo, miniatura } — arquivo de um comentário visível (binário). */
    public function arquivo()
    {
        return $this->repassar('arquivo', false, fn(array $corpo) => [
            'anexo' => mb_substr((string) ($corpo['anexo'] ?? ''), 0, 40),
            'miniatura' => !empty($corpo['miniatura']),
        ], self::MAX_CORPO, true);
    }

    /** POST portal/arquivo_parte { codigo, envio, nome, tamanho, posicao, conteudo } — parte de um arquivo do cliente. */
    public function arquivoParte()
    {
        return $this->repassar('arquivo_parte', true, fn(array $corpo) => [
            'envio' => mb_substr((string) ($corpo['envio'] ?? ''), 0, 40),
            'nome' => mb_substr((string) ($corpo['nome'] ?? ''), 0, 255),
            'tamanho' => (int) ($corpo['tamanho'] ?? 0),
            'posicao' => (int) ($corpo['posicao'] ?? 0),
            'conteudo' => (string) ($corpo['conteudo'] ?? ''),
        ], self::MAX_CORPO_PARTE);
    }

    /** POST portal/comentar { codigo, tarefa, texto, arquivos } */
    public function comentar()
    {
        return $this->repassar('comentar', true, fn(array $corpo) => [
            'tarefa' => mb_substr((string) ($corpo['tarefa'] ?? ''), 0, 40),
            'texto' => mb_substr((string) ($corpo['texto'] ?? ''), 0, 6000),
            'arquivos' => array_slice(array_map(fn($v) => mb_substr((string) $v, 0, 40), is_array($corpo['arquivos'] ?? null) ? $corpo['arquivos'] : []), 0, 10),
        ]);
    }

    /** POST portal/aprovar { codigo, tarefa, texto } */
    public function aprovar()
    {
        return $this->repassar('aprovar', true, fn(array $corpo) => [
            'tarefa' => mb_substr((string) ($corpo['tarefa'] ?? ''), 0, 40),
            'texto' => mb_substr((string) ($corpo['texto'] ?? ''), 0, 1200),
        ]);
    }

    /** POST portal/ajuste { codigo, tarefa, motivo } */
    public function ajuste()
    {
        return $this->repassar('ajuste', true, fn(array $corpo) => [
            'tarefa' => mb_substr((string) ($corpo['tarefa'] ?? ''), 0, 40),
            'motivo' => mb_substr((string) ($corpo['motivo'] ?? ''), 0, 1200),
        ]);
    }

    /* ---------------------------------------------------------------- apoio */

    /**
     * Confere limites, origem, JSON, código e (nas gravações) o token do formulário; chama a API e devolve a resposta
     * dela. $montar recebe o corpo e devolve os campos repassados à API (lista branca). $binario: repassa o arquivo.
     */
    private function repassar(string $rota, bool $gravacao, callable $montar, int $maxCorpo = self::MAX_CORPO, bool $binario = false)
    {
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return $this->json(429, ['message' => 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'], $bloqueio);
        }
        if (!$this->mesmaOrigem()) {
            return $this->json(403, ['message' => 'Acesso negado.']);
        }
        $bruto = (string) $this->request->getBody();
        if (strlen($bruto) > $maxCorpo) {
            return $this->json(413, ['message' => $maxCorpo > self::MAX_CORPO ? 'Parte do arquivo grande demais.' : 'Texto grande demais.']);
        }
        if (stripos($this->request->getHeaderLine('Content-Type'), 'application/json') !== 0) {
            return $this->json(415, ['message' => 'Formato inválido.']);
        }
        $corpo = json_decode($bruto, true);
        $codigo = is_array($corpo) ? (string) ($corpo['codigo'] ?? '') : '';
        $link = LinkPublico::decifrar($codigo, null, LinkPublico::CONTEXTO_PORTAL);
        if (!$link) {
            return $this->invalido(false);
        }
        if ($gravacao && !LinkPublico::conferirTokenFormulario((string) $this->request->getHeaderLine('X-Token-Form'), $codigo, null, null, LinkPublico::CONTEXTO_PORTAL)) {
            return $this->json(403, ['message' => 'A página ficou aberta por muito tempo. Recarregue a página e tente de novo.', 'recarregar' => true]);
        }
        [$status, $dados, $resposta] = $this->api($link, $rota, $montar($corpo), $binario);
        // 404 do link (mensagem genérica da API) conta como tentativa inválida; 404 de uma tarefa ou arquivo que saiu do
        // portal passa com a mensagem própria
        if ($status === 404 && (!is_array($dados) || ($dados['message'] ?? '') === self::MENSAGEM_INVALIDO)) {
            return $this->invalido(false);
        }
        if ($binario && $status === 200 && $resposta) {
            $nome = $resposta->getHeaderLine('Content-Disposition');
            return $this->response->setStatusCode(200)
                ->setHeader('Content-Type', $resposta->getHeaderLine('Content-Type') ?: 'application/octet-stream')
                ->setHeader('Content-Disposition', $nome !== '' ? $nome : 'attachment')
                ->setBody((string) $resposta->getBody());
        }
        if ($status === 0 || $status >= 500 || $dados === null) {
            return $this->json(503, ['message' => 'Não foi possível atender agora. Tente de novo em alguns minutos.']);
        }
        if ($rota === 'abrir' && $status === 200) {
            $dados['formulario'] = LinkPublico::tokenFormulario($codigo, null, null, LinkPublico::CONTEXTO_PORTAL);
        }
        return $this->json($status, $dados, $status === 429 ? 600 : 0);
    }

    /**
     * Chama a API da empresa do link: [status, dados|null, resposta|null]. 0 = falha de conexão. A empresa não encontrada
     * vale como link inválido (404).
     */
    private function api(array $link, string $rota, array $campos, bool $binario = false): array
    {
        $chaveFront = (string) getenv('LINK_PUBLICO_CHAVE_FRONT');
        if (strlen($chaveFront) < 32) {
            log_message('error', 'Portal do cliente: LINK_PUBLICO_CHAVE_FRONT não configurada (mín. 32 caracteres).');
            return [0, null, null];
        }
        $base = rtrim((string) getenv('API_URL'), '/');
        if (multi_empresa()) {
            if ($link['cnpj'] === '') {
                return [404, null, null];
            }
            [$empresa] = empresa_consultar($link['cnpj'], true);
            if (!$empresa) {
                return [404, null, null];
            }
            $propria = (string) ($empresa->api ?? '');
            $base = preg_match('#^https?://#i', $propria) ? rtrim($propria, '/') : $base . '/cnpj/' . $link['cnpj'];
        }
        try {
            $cliente = \Config\Services::curlrequest([
                'baseURI' => $base . '/',
                'timeout' => $binario ? 120 : 30,
                'connect_timeout' => 5,
                'verify' => false,
            ], null, null, false);
            $resposta = $cliente->request('POST', 'projeto_portal_publico/' . $rota, [
                'http_errors' => false,
                // Sem escapar "/" (o base64 das partes de arquivo tem muitas): com o escape o corpo passaria do limite da API
                'body' => json_encode(array_merge($campos, ['token' => $link['token']]), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                'headers' => [
                    'Content-Type' => 'application/json',
                    'Accept' => $binario ? '*/*' : 'application/json',
                    'x-chave-front' => $chaveFront,
                    // API própria de cliente com várias empresas no mesmo banco: a empresa do link
                    'x-empresa' => $link['cnpj'] ?? '',
                    'x-ip-visitante' => $this->request->getIPAddress(),
                    'x-navegador-visitante' => mb_substr((string) $this->request->getUserAgent(), 0, 255),
                ],
            ]);
            $status = $resposta->getStatusCode();
            if ($binario && $status === 200) {
                return [200, [], $resposta];
            }
            $dados = json_decode((string) $resposta->getBody(), true);
            return [$status, is_array($dados) ? $dados : ($status === 204 ? [] : null), $resposta];
        } catch (\Throwable $e) {
            log_message('error', 'Portal do cliente: falha ao chamar a API (' . $rota . '): ' . $e->getMessage());
            return [0, null, null];
        }
    }

    /** Link inválido: conta a tentativa do IP e responde sempre igual (página ou JSON 404). */
    private function invalido(bool $pagina)
    {
        $ip = $this->chaveIp();
        $throttler = service('throttler');
        if (!$throttler->check('ptlinv_' . $ip, self::LIMITE_INVALIDOS, self::BLOQUEIO)) {
            cache()->save('ptlblq_' . $ip, 1, self::BLOQUEIO);
        }
        return $pagina
            ? $this->pagina('invalido', 404)
            : $this->json(404, ['message' => self::MENSAGEM_INVALIDO]);
    }

    /** Segundos de espera se o IP passou do limite (ou está bloqueado); 0 se pode seguir. */
    private function limites(): int
    {
        $ip = $this->chaveIp();
        if (cache()->get('ptlblq_' . $ip)) {
            return self::BLOQUEIO;
        }
        $throttler = service('throttler');
        if (!$throttler->check('ptlreq_' . $ip, self::LIMITE_REQUISICOES, self::JANELA_REQUISICOES)) {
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
            . "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'");
    }

    private function json(int $status, array $dados, int $esperar = 0): ResponseInterface
    {
        if ($esperar > 0) {
            $this->response->setHeader('Retry-After', (string) $esperar);
        }
        return $this->response->setStatusCode($status)->setJSON($dados);
    }

    /** Página: estado ok (carrega os dados por JS), invalido, limite ou fora (API indisponível). */
    private function pagina(string $estado, int $status, int $esperar = 0, string $codigo = ''): ResponseInterface
    {
        if ($esperar > 0) {
            $this->response->setHeader('Retry-After', (string) $esperar);
        }
        return $this->response->setStatusCode($status)->setBody(view('portal_cliente/pagina', [
            'estado' => $estado,
            'codigo' => $codigo,
        ]));
    }
}
