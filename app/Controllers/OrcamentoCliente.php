<?php

namespace App\Controllers;

use App\Libraries\LinkPublico;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Orçamento online, SEM login: o vendedor gera o link no "Mais ações" de Vendas (Orçamentos ou Pedidos,
 * General\Quotes::link) e envia por WhatsApp, e-mail ou copiando; o cliente abre /orcamento/<código> e vê o orçamento
 * (itens, valores, condições, validade e o contato do vendedor), com o botão para baixar o PDF.
 *
 * Segurança (o mesmo modelo da cotação pública e do portal do projeto):
 *  - <código> = CNPJ + token cifrados (App\Libraries\LinkPublico, contexto "orcamento": o código de uma cotação ou do
 *    portal não abre o orçamento e vice-versa). Este controller decifra, acha a API da empresa e chama
 *    /orcamento_publico pelo servidor com a chave compartilhada x-chave-front. O navegador do cliente nunca fala com a API.
 *  - código inválido, alterado, encerrado, vencido, de orçamento que virou pedido, cancelado ou reprovado: sempre a mesma
 *    página/resposta 404.
 *  - limites por IP (Throttler): 120 requisições a cada 10 min; 10 códigos inválidos em 1 hora bloqueiam o IP por 1 hora
 *    (429). A API tem os limites dela (por IP e por link).
 *  - só leitura: POST com JSON e origem conferida; sem sessão nem cookie.
 *  - cabeçalhos: noindex, Referrer-Policy no-referrer, Cache-Control no-store, CSP só com os arquivos daqui; a página não
 *    traz dados no HTML (título genérico): tudo vem por JS depois de aberta (a prévia do link no WhatsApp não vê nada).
 */
class OrcamentoCliente extends BaseController
{
    private const MAX_CORPO = 8 * 1024;
    private const LIMITE_REQUISICOES = 120;
    private const JANELA_REQUISICOES = 600;
    private const LIMITE_INVALIDOS = 10;
    private const BLOQUEIO = 3600;
    private const MENSAGEM_INVALIDO = 'Link inválido ou expirado. Peça um novo link a quem enviou o orçamento.';

    /** GET orcamento/<código> — a página (sem dados) ou a página genérica de link inválido (404). */
    public function index($codigo = '')
    {
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return $this->pagina('limite', 429, $bloqueio);
        }
        $link = LinkPublico::decifrar((string) $codigo, null, LinkPublico::CONTEXTO_ORCAMENTO);
        if (!$link) {
            return $this->invalido(true);
        }
        [$status] = $this->api($link, 'conferir');
        if ($status === 204) {
            return $this->pagina('ok', 200, 0, (string) $codigo);
        }
        if ($status === 404) {
            return $this->invalido(true);
        }
        return $this->pagina($status === 429 ? 'limite' : 'fora', $status === 429 ? 429 : 503, $status === 429 ? 600 : 0);
    }

    /** POST orcamento/dados { codigo } — dados da página. */
    public function dados()
    {
        [$link, $erro] = $this->conferirPedido();
        if ($erro) {
            return $erro;
        }
        [$status, $dados] = $this->api($link, 'abrir');
        return $this->resposta($status, $dados);
    }

    /** POST orcamento/pdf { codigo } — o PDF do modelo de documento padrão (binário). */
    public function pdf()
    {
        [$link, $erro] = $this->conferirPedido();
        if ($erro) {
            return $erro;
        }
        [$status, $dados] = $this->api($link, 'documento', 60);
        if ($status !== 200 || empty($dados['html'])) {
            return $this->resposta($status, $dados);
        }
        ini_set('memory_limit', '512M');
        try {
            $pdf = \App\Libraries\DocumentoPdf::gerar((string) $dados['html'], (string) ($dados['orientacao'] ?? 'retrato'));
        } catch (\Throwable $e) {
            log_message('error', 'Orçamento online: PDF não gerado: ' . $e->getMessage());
            return $this->json(503, ['message' => 'Não foi possível gerar o PDF agora. Tente de novo em alguns minutos.']);
        }
        $nome = preg_replace('/[^A-Za-z0-9_-]/', '_', (string) ($dados['nome_arquivo'] ?? 'orcamento')) . '.pdf';
        return $this->response->setStatusCode(200)
            ->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $nome . '"')
            ->setBody($pdf);
    }

    /* ---------------------------------------------------------------- apoio */

    /** Confere limites, origem, JSON e o código: [link, null] ou [null, resposta de erro]. */
    private function conferirPedido(): array
    {
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return [null, $this->json(429, ['message' => 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'], $bloqueio)];
        }
        if (!$this->mesmaOrigem()) {
            return [null, $this->json(403, ['message' => 'Acesso negado.'])];
        }
        $bruto = (string) $this->request->getBody();
        if (strlen($bruto) > self::MAX_CORPO || stripos($this->request->getHeaderLine('Content-Type'), 'application/json') !== 0) {
            return [null, $this->json(415, ['message' => 'Formato inválido.'])];
        }
        $corpo = json_decode($bruto, true);
        $link = LinkPublico::decifrar(is_array($corpo) ? (string) ($corpo['codigo'] ?? '') : '', null, LinkPublico::CONTEXTO_ORCAMENTO);
        if (!$link) {
            return [null, $this->invalido(false)];
        }
        return [$link, null];
    }

    private function resposta(int $status, ?array $dados): ResponseInterface
    {
        if ($status === 404 && empty($dados['sem_modelo'])) {
            return $this->invalido(false);
        }
        if ($status === 0 || $status >= 500 || $dados === null) {
            return $this->json(503, ['message' => 'Não foi possível atender agora. Tente de novo em alguns minutos.']);
        }
        return $this->json($status, $dados, $status === 429 ? 600 : 0);
    }

    /**
     * Chama a API da empresa do link: [status, dados|null]. 0 = falha de conexão. A empresa não encontrada vale como
     * link inválido (404).
     */
    private function api(array $link, string $rota, int $tempo = 30): array
    {
        $chaveFront = (string) getenv('LINK_PUBLICO_CHAVE_FRONT');
        if (strlen($chaveFront) < 32) {
            log_message('error', 'Orçamento online: LINK_PUBLICO_CHAVE_FRONT não configurada (mín. 32 caracteres).');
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
                'timeout' => $tempo,
                'connect_timeout' => 5,
                'verify' => false,
            ], null, null, false);
            $resposta = $cliente->request('POST', 'orcamento_publico/' . $rota, [
                'http_errors' => false,
                'json' => ['token' => $link['token']],
                'headers' => [
                    'Accept' => 'application/json',
                    'x-chave-front' => $chaveFront,
                    'x-empresa' => $link['cnpj'] ?? '',
                    'x-ip-visitante' => $this->request->getIPAddress(),
                    'x-navegador-visitante' => mb_substr((string) $this->request->getUserAgent(), 0, 255),
                ],
            ]);
            $status = $resposta->getStatusCode();
            $dados = json_decode((string) $resposta->getBody(), true);
            return [$status, is_array($dados) ? $dados : ($status === 204 ? [] : null)];
        } catch (\Throwable $e) {
            log_message('error', 'Orçamento online: falha ao chamar a API (' . $rota . '): ' . $e->getMessage());
            return [0, null];
        }
    }

    /** Link inválido: conta a tentativa do IP e responde sempre igual (página ou JSON 404). */
    private function invalido(bool $pagina)
    {
        $ip = $this->chaveIp();
        $throttler = service('throttler');
        if (!$throttler->check('orcinv_' . $ip, self::LIMITE_INVALIDOS, self::BLOQUEIO)) {
            cache()->save('orcblq_' . $ip, 1, self::BLOQUEIO);
        }
        return $pagina
            ? $this->pagina('invalido', 404)
            : $this->json(404, ['message' => self::MENSAGEM_INVALIDO]);
    }

    /** Segundos de espera se o IP passou do limite (ou está bloqueado); 0 se pode seguir. */
    private function limites(): int
    {
        $ip = $this->chaveIp();
        if (cache()->get('orcblq_' . $ip)) {
            return self::BLOQUEIO;
        }
        $throttler = service('throttler');
        if (!$throttler->check('orcreq_' . $ip, self::LIMITE_REQUISICOES, self::JANELA_REQUISICOES)) {
            return max(1, (int) $throttler->getTokenTime());
        }
        return 0;
    }

    private function chaveIp(): string
    {
        return md5((string) $this->request->getIPAddress());
    }

    /** Só a partir desta mesma página (Origin igual ao host; sem Origin, Sec-Fetch-Site same-origin). */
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
    private function pagina(string $estado, int $status, int $esperar = 0, string $codigo = ''): ResponseInterface
    {
        if ($esperar > 0) {
            $this->response->setHeader('Retry-After', (string) $esperar);
        }
        return $this->response->setStatusCode($status)->setBody(view('orcamento_cliente/pagina', [
            'estado' => $estado,
            'codigo' => $codigo,
        ]));
    }
}
