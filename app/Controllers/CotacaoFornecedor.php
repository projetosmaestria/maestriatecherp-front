<?php

namespace App\Controllers;

use App\Libraries\LinkPublico;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Página do fornecedor na cotação de compra (Compras > Cotações), SEM login: o comprador gera o link
 * (Purchase\Quotations::link) e envia por WhatsApp/e-mail; o fornecedor abre /cotacao/<código> e preenche os preços.
 *
 * Segurança:
 *  - <código> = CNPJ + token cifrados (App\Libraries\LinkPublico, chave LINK_PUBLICO_CHAVE do .env). Este controller
 *    decifra, acha a API da empresa (empresa_consultar(): também cliente com servidor próprio; banco único com
 *    MULTI_EMPRESA = N) e chama a API pelo servidor, em /cotacao_publica, com a chave compartilhada x-chave-front
 *    (LINK_PUBLICO_CHAVE_FRONT). O navegador do fornecedor nunca fala com a API.
 *  - código inválido, alterado, revogado, vencido, de cotação fechada ou de outra empresa: sempre a mesma página/resposta
 *    404 ("Link inválido ou expirado").
 *  - limites por IP (Throttler): 120 requisições a cada 10 min; 10 códigos inválidos em 1 hora bloqueiam o IP por 1 hora
 *    (429). A API tem os limites dela (por IP e por link).
 *  - gravações só por POST com JSON, origem conferida (Origin / Sec-Fetch-Site) e o token do formulário emitido ao
 *    abrir (ligado ao código, 12 h); corpo até 200 KB (7 MB no envio de foto/ficha técnica de item sem cadastro,
 *    o mesmo limite da API nessa rota). Sem sessão nem cookie.
 *  - cabeçalhos: noindex, Referrer-Policy no-referrer, Cache-Control no-store, CSP só com os arquivos daqui; a página
 *    não traz dados no HTML (título genérico): tudo vem por JS depois de aberta (a prévia do WhatsApp não vê nada).
 */
class CotacaoFornecedor extends BaseController
{
    private const MAX_CORPO = 200 * 1024;
    // Foto/ficha técnica do fornecedor (item sem cadastro): até 5 MB em base64 mais o resto do corpo, como a API
    private const MAX_CORPO_ANEXO = 7 * 1024 * 1024;
    private const LIMITE_REQUISICOES = 120;
    private const JANELA_REQUISICOES = 600;
    private const LIMITE_INVALIDOS = 10;
    private const BLOQUEIO = 3600;
    private const MENSAGEM_INVALIDO = 'Link inválido ou expirado. Peça um novo link ao comprador.';

    /** GET cotacao/<código> — a página (sem dados) ou a página genérica de link inválido (404). */
    public function index($codigo = '')
    {
        $this->cabecalhos();
        if ($bloqueio = $this->limites()) {
            return $this->pagina('limite', 429, $bloqueio);
        }
        $link = LinkPublico::decifrar((string) $codigo);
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

    /** POST cotacao/dados { codigo } — dados da página + token do formulário. */
    public function dados()
    {
        return $this->repassar('abrir', false, fn() => []);
    }

    /** POST cotacao/rascunho { codigo, resposta } */
    public function rascunho()
    {
        return $this->repassar('rascunho', true, fn(array $corpo) => ['resposta' => is_array($corpo['resposta'] ?? null) ? $corpo['resposta'] : []]);
    }

    /** POST cotacao/enviar { codigo, resposta } */
    public function enviar()
    {
        return $this->repassar('enviar', true, fn(array $corpo) => ['resposta' => is_array($corpo['resposta'] ?? null) ? $corpo['resposta'] : []]);
    }

    /** POST cotacao/recusar { codigo, motivo, contato_nome } */
    public function recusar()
    {
        return $this->repassar('recusar', true, fn(array $corpo) => [
            'motivo' => mb_substr((string) ($corpo['motivo'] ?? ''), 0, 600),
            'contato_nome' => mb_substr((string) ($corpo['contato_nome'] ?? ''), 0, 100),
        ]);
    }

    /**
     * POST cotacao/anexo { codigo, anexo } — arquivo de uma solicitação de serviço que o comprador marcou para o
     * fornecedor ({ nome, tipo, conteudo em base64 }); a chave do anexo é opaca e só vale para este link.
     */
    public function anexo()
    {
        return $this->repassar('anexo', false, fn(array $corpo) => ['anexo' => mb_substr((string) ($corpo['anexo'] ?? ''), 0, 40)]);
    }

    /**
     * POST cotacao/anexo_enviar { codigo, item, anexo: { nome, conteudo } } — foto ou ficha técnica (JPG, PNG, WEBP, GIF
     * ou PDF até 5 MB) do fornecedor para um item sem cadastro (chave opaca do item); a API confere tipo e conteúdo.
     */
    public function anexoEnviar()
    {
        return $this->repassar('anexo_enviar', true, function (array $corpo) {
            $anexo = is_array($corpo['anexo'] ?? null) ? $corpo['anexo'] : [];
            return [
                'item' => mb_substr((string) ($corpo['item'] ?? ''), 0, 60),
                'anexo' => ['nome' => mb_substr((string) ($anexo['nome'] ?? ''), 0, 150), 'conteudo' => (string) ($anexo['conteudo'] ?? '')],
            ];
        }, self::MAX_CORPO_ANEXO);
    }

    /** POST cotacao/anexo_excluir { codigo, anexo } — apaga um arquivo que o próprio fornecedor enviou. */
    public function anexoExcluir()
    {
        return $this->repassar('anexo_excluir', true, fn(array $corpo) => ['anexo' => mb_substr((string) ($corpo['anexo'] ?? ''), 0, 40)]);
    }

    /* ---------------------------------------------------------------- apoio */

    /**
     * Confere limites, origem, JSON, código e (nas gravações) o token do formulário; chama a API e devolve a resposta
     * dela (status e JSON). $montar recebe o corpo e devolve os campos repassados à API (lista branca).
     */
    private function repassar(string $rota, bool $gravacao, callable $montar, int $maxCorpo = self::MAX_CORPO)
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
            return $this->json(413, ['message' => $maxCorpo > self::MAX_CORPO ? 'Arquivo grande demais (até 5 MB).' : 'Resposta grande demais.']);
        }
        if (stripos($this->request->getHeaderLine('Content-Type'), 'application/json') !== 0) {
            return $this->json(415, ['message' => 'Formato inválido.']);
        }
        $corpo = json_decode($bruto, true);
        $codigo = is_array($corpo) ? (string) ($corpo['codigo'] ?? '') : '';
        $link = LinkPublico::decifrar($codigo);
        if (!$link) {
            return $this->invalido(false);
        }
        if ($gravacao && !LinkPublico::conferirTokenFormulario((string) $this->request->getHeaderLine('X-Token-Form'), $codigo)) {
            return $this->json(403, ['message' => 'A página ficou aberta por muito tempo. Recarregue a página (o que você já salvou continua lá).', 'recarregar' => true]);
        }
        [$status, $dados] = $this->api($link, $rota, $montar($corpo));
        if ($status === 404) {
            return $this->invalido(false);
        }
        if ($status === 0 || $status >= 500 || $dados === null) {
            return $this->json(503, ['message' => 'Não foi possível atender agora. Tente de novo em alguns minutos.']);
        }
        if ($rota === 'abrir' && $status === 200) {
            $dados['formulario'] = LinkPublico::tokenFormulario($codigo);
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
            log_message('error', 'Cotação pública: LINK_PUBLICO_CHAVE_FRONT não configurada (mín. 32 caracteres).');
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
            $resposta = $cliente->request('POST', 'cotacao_publica/' . $rota, [
                'http_errors' => false,
                'json' => array_merge($campos, ['token' => $link['token']]),
                'headers' => [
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
            log_message('error', 'Cotação pública: falha ao chamar a API (' . $rota . '): ' . $e->getMessage());
            return [0, null];
        }
    }

    /** Link inválido: conta a tentativa do IP e responde sempre igual (página ou JSON 404). */
    private function invalido(bool $pagina)
    {
        $ip = $this->chaveIp();
        $throttler = service('throttler');
        if (!$throttler->check('cotinv_' . $ip, self::LIMITE_INVALIDOS, self::BLOQUEIO)) {
            cache()->save('cotblq_' . $ip, 1, self::BLOQUEIO);
        }
        return $pagina
            ? $this->pagina('invalido', 404)
            : $this->json(404, ['message' => self::MENSAGEM_INVALIDO]);
    }

    /** Segundos de espera se o IP passou do limite (ou está bloqueado); 0 se pode seguir. */
    private function limites(): int
    {
        $ip = $this->chaveIp();
        if (cache()->get('cotblq_' . $ip)) {
            return self::BLOQUEIO;
        }
        $throttler = service('throttler');
        if (!$throttler->check('cotreq_' . $ip, self::LIMITE_REQUISICOES, self::JANELA_REQUISICOES)) {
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
            // parse_url mantém os colchetes do IPv6 ("[::1]"), como o HTTP_HOST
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
        return $this->response->setStatusCode($status)->setBody(view('cotacao_fornecedor/pagina', [
            'estado' => $estado,
            'codigo' => $codigo,
        ]));
    }
}
