<?php

namespace App\Controllers;

use App\Libraries\ArquivosGerados;
use App\Libraries\CurlExportacao;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\RedirectResponse;

/**
 * Sino de notificações da barra superior (public/dist/js/helpers/notificacoes.js).
 * As notificações ficam na API (GET/PUT /notificacao, sempre do usuário do token); aqui ficam o download
 * dos arquivos gerados em segundo plano e a limpeza dos vencidos.
 */
class Notificacoes extends BaseController
{
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function api(string $metodo, string $caminho, array $opcoes = [])
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    /** GET notificacoes — últimas notificações e quantidade não lida (o sino consulta a cada minuto). */
    public function listar()
    {
        // Arquivos vencidos (2 dias) saem aqui, no máximo uma vez por hora, sem depender de cron
        ArquivosGerados::limparVencidos(true);
        [$status, $dados] = $this->api('GET', 'notificacao', ['query' => ['limit' => 30]]);
        return $this->response->setStatusCode($status === 200 ? 200 : 502)->setJSON($dados ?? ['message' => 'Não foi possível consultar as notificações.']);
    }

    /** POST notificacoes/lida/{id} */
    public function lida($id)
    {
        [$status, $dados] = $this->api('PUT', 'notificacao/' . (int) $id . '/lida');
        return $this->response->setStatusCode($status)->setJSON($dados ?? []);
    }

    /** POST notificacoes/lidas */
    public function lidas()
    {
        [$status, $dados] = $this->api('PUT', 'notificacao/lidas');
        return $this->response->setStatusCode($status)->setJSON($dados ?? []);
    }

    // Exportações de listagem acima deste total vão para o segundo plano (as telas consultam antes de exportar)
    public const LIMITE_IMEDIATO = 1000;
    private const ROTA_EXPORTACAO = '#^[a-z_]+(/[a-z_]+)*/exportar(/[a-z]+)?/(csv|xlsx|pdf)$#';

    /**
     * Controller, método e argumentos da rota GET de exportação (a mesma que o navegador usaria): a rota explícita de
     * Config/Routes.php ou, sem ela, a rota automática (autoRoute), como em general/providers/exportar/xlsx ->
     * App\Controllers\General\Providers::exportar('xlsx'). Desde o CodeIgniter 4.5 os verbos das rotas são em maiúsculas.
     */
    private function rotaExportacao(string $rota): ?array
    {
        if (!preg_match(self::ROTA_EXPORTACAO, $rota)) {
            return null;
        }
        // Verbo em maiúsculas desde o CodeIgniter 4.5 ('get' nas versões anteriores)
        $rotas = service('routes')->getRoutes('GET') ?: service('routes')->getRoutes('get');
        foreach ($rotas as $de => $para) {
            if (!is_string($para) || !preg_match('#^' . $de . '$#', $rota, $m)) {
                continue;
            }
            $destino = preg_replace_callback('#\$(\d+)#', fn($x) => $m[(int) $x[1]] ?? '', ltrim($para, '\\'));
            [$classe, $resto] = explode('::', $destino, 2) + [1 => 'index'];
            $partes = explode('/', $resto);
            return ['\\' . $classe, array_shift($partes), $partes];
        }
        // Rota automática: pastas e controller antes de "exportar" (com a inicial maiúscula, como o roteador)
        [$caminho, $argumentos] = explode('/exportar/', $rota, 2);
        $classe = '\\App\\Controllers\\' . implode('\\', array_map('ucfirst', explode('/', $caminho)));
        // method_exists + público (is_callable com o nome da classe é falso para método de instância desde o PHP 8)
        if (!class_exists($classe) || !is_subclass_of($classe, BaseController::class) || !method_exists($classe, 'exportar')
            || !(new \ReflectionMethod($classe, 'exportar'))->isPublic()) {
            return null;
        }
        return [$classe, 'exportar', explode('/', $argumentos)];
    }

    /**
     * POST notificacoes/exportar — agenda a exportação de uma listagem grande (padrão de todas as telas: menu
     * Exportar com mais de LIMITE_IMEDIATO registros). Corpo: { rota: 'general/providers/exportar/xlsx', query: {...},
     * titulo: 'Fornecedores', total }. O navegador chama em seguida processarExportacao() sem esperar.
     */
    public function exportar()
    {
        $corpo = $this->request->getJSON(true) ?? [];
        $rota = trim((string) ($corpo['rota'] ?? ''), '/');
        // Instalação em subpasta ou endereço base diferente do da página: a rota pode chegar com um prefixo
        // (ex.: "subpasta/general/clients/exportar/xlsx"); descarta os segmentos do começo até achar a exportação.
        $recebida = $rota;
        while (!$this->rotaExportacao($rota) && strpos($rota, '/') !== false) {
            $rota = substr($rota, strpos($rota, '/') + 1);
        }
        if (!$this->rotaExportacao($rota)) {
            log_message('error', 'Exportação em segundo plano não reconhecida: rota recebida "{rota}"', ['rota' => mb_substr($recebida, 0, 300)]);
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Exportação não reconhecida.']);
        }
        $formato = strtoupper(substr($rota, strrpos($rota, '/') + 1));
        $titulo = mb_substr(trim((string) ($corpo['titulo'] ?? 'Listagem')), 0, 80) ?: 'Listagem';
        $total = (int) ($corpo['total'] ?? 0);
        $query = array_map(fn($v) => is_scalar($v) ? mb_substr((string) $v, 0, 20000) : '', (array) ($corpo['query'] ?? []));
        [$status, $dados] = $this->api('POST', 'notificacao', ['json' => [
            'tipo'       => 'RELATORIO',
            'titulo'     => 'Gerando: ' . $titulo . ' (' . $formato . ')',
            'mensagem'   => 'Exportando' . ($total ? ' ' . number_format($total, 0, ',', '.') . ' registros' : '') . '. Você será avisado aqui quando terminar.',
            'situacao'   => 'P',
            'link'       => preg_replace('#/exportar(/.*)?$#', '', $rota),
            'parametros' => ['tela' => 'exportacao', 'rota' => $rota, 'query' => $query, 'titulo' => $titulo],
        ]]);
        if ($status !== 201 || empty($dados->id)) {
            return $this->response->setStatusCode(502)->setJSON(['message' => 'Não foi possível iniciar a exportação em segundo plano agora.']);
        }
        return $this->response->setJSON(['id' => (int) $dados->id]);
    }

    /**
     * POST notificacoes/exportar/processar/{id} — roda o exportar() da própria tela com os filtros guardados, grava o
     * arquivo (apagado em 2 dias) e conclui a notificação. Continua mesmo que o usuário saia da página.
     */
    public function processarExportacao($id)
    {
        $id = (int) $id;
        session_write_close();
        ignore_user_abort(true);
        set_time_limit(0);
        ini_set('memory_limit', '2048M');

        [$status, $n] = $this->api('GET', 'notificacao/' . $id);
        if ($status !== 200 || ($n->situacao ?? '') !== 'P' || ($n->parametros->tela ?? '') !== 'exportacao') {
            return $this->response->setStatusCode(404)->setJSON(['message' => 'Exportação não encontrada ou já processada.']);
        }
        $trava = fopen(ArquivosGerados::pasta() . $id . '.trava', 'c');
        if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) {
            return $this->response->setStatusCode(409)->setJSON(['message' => 'A exportação já está sendo gerada.']);
        }

        $rota = (string) $n->parametros->rota;
        $titulo = (string) ($n->parametros->titulo ?? 'Listagem');
        $extensao = substr($rota, strrpos($rota, '/') + 1);
        $nome = ArquivosGerados::novoNome($extensao);
        $caminho = ArquivosGerados::pasta() . $nome;
        $inicio = microtime(true);
        $erro = null;
        try {
            $alvo = $this->rotaExportacao($rota);
            if (!$alvo) {
                throw new \RuntimeException('Exportação não reconhecida.');
            }
            [$classe, $metodo, $argumentos] = $alvo;
            // Os mesmos filtros da tela, como se a exportação fosse aberta pelo navegador
            $this->request->setGlobal('get', (array) ($n->parametros->query ?? []));
            Exportacao::$destinoPadrao = $caminho;
            // A tela pega o cliente compartilhado (Services::curlrequest): aqui ele espera a API sem o limite de 120 s
            // do download na hora (o $this->curl desta classe continua o de antes)
            \Config\Services::injectMock('curlrequest', CurlExportacao::criar(curl_opts()));
            $controller = new $classe();
            $controller->initController($this->request, service('response'), service('logger'));
            $retorno = $controller->{$metodo}(...$argumentos);
            Exportacao::$destinoPadrao = null;
            if (!(is_string($retorno) && is_file($retorno))) {
                $erro = $retorno instanceof RedirectResponse
                    ? 'Você não tem permissão para exportar esta listagem (relatórios da tela).'
                    : ((is_object($retorno) && method_exists($retorno, 'getBody') ? trim(strip_tags((string) $retorno->getBody())) : '') ?: 'A exportação não gerou o arquivo.');
            }
        } catch (\Throwable $e) {
            Exportacao::$destinoPadrao = null;
            log_message('error', 'Exportação em segundo plano ({id}): {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
            $erro = stripos($e->getMessage(), 'timed out') !== false
                ? 'O servidor demorou demais para enviar os dados. Tente novamente com mais filtros.'
                : 'Erro inesperado ao gerar o arquivo. Tente novamente com mais filtros.';
        } finally {
            \Config\Services::resetSingle('curlrequest');
        }

        if ($erro === null) {
            $this->api('PUT', 'notificacao/' . $id, ['json' => [
                'situacao'     => 'C',
                'titulo'       => 'Exportação pronta: ' . $titulo,
                'mensagem'     => 'Arquivo ' . strtoupper($extensao) . ' gerado em ' . max(1, (int) round(microtime(true) - $inicio)) . ' s. Disponível para baixar por 2 dias.',
                'arquivo'      => $nome,
                'nome_arquivo' => mb_strtolower(preg_replace('/\s+/', '-', $titulo)) . '-' . date('Ymd-Hi') . '.' . $extensao,
            ]]);
        } else {
            @unlink($caminho);
            $this->api('PUT', 'notificacao/' . $id, ['json' => ['situacao' => 'E', 'titulo' => 'Exportação não gerada: ' . $titulo, 'mensagem' => mb_substr($erro, 0, 500)]]);
        }
        flock($trava, LOCK_UN);
        fclose($trava);
        @unlink(ArquivosGerados::pasta() . $id . '.trava');
        return $this->response->setJSON(['ok' => $erro === null]);
    }

    /**
     * GET notificacoes/baixar/{id} — entrega o arquivo da notificação. Só funciona logado (filtro auth), na
     * empresa da sessão e para o dono da notificação: a API responde 404 para notificação de outro usuário.
     */
    public function baixar($id)
    {
        [$status, $n] = $this->api('GET', 'notificacao/' . (int) $id);
        if ($status !== 200 || empty($n->arquivo)) {
            throw PageNotFoundException::forPageNotFound('Arquivo não encontrado.');
        }
        $caminho = ArquivosGerados::caminho((string) $n->arquivo);
        if (!empty($n->expirado) || !$caminho) {
            return $this->response->setStatusCode(410)->setBody(view('errors/html/arquivo_expirado'));
        }
        $this->api('PUT', 'notificacao/' . (int) $id . '/lida');

        $nome = preg_replace('/[^\p{L}\p{N} ._-]/u', '', (string) ($n->nome_arquivo ?? '')) ?: $n->arquivo;
        $extensao = pathinfo($caminho, PATHINFO_EXTENSION);
        if (pathinfo($nome, PATHINFO_EXTENSION) !== $extensao) {
            $nome .= '.' . $extensao;
        }
        $tipos = ['pdf' => 'application/pdf', 'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'csv' => 'text/csv; charset=UTF-8', 'zip' => 'application/zip'];
        return $this->response->download($caminho, null)->setFileName($nome)->setContentType($tipos[$extensao])
            ->setHeader('Cache-Control', 'private, no-store');
    }
}
