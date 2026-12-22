<?php

namespace App\Controllers\Param;

use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Base das listagens de eventos (impressão de relatórios e alterações de custos e preços): a página e a exportação em
 * XLSX, CSV e PDF, com os filtros, as colunas e a ordem da grid (public/dist/js/param/events/listagem.js).
 */
abstract class Events_base extends Supervisor_base
{
    /** Permissão da exportação e do relatório em PDF. */
    protected const PERMISSAO_RELATORIO = '';
    /** Rota da listagem na API e tela das colunas da grid (/grid_preferencia/<ROTA>). */
    protected const ROTA = '';
    protected const COLUNAS = '';
    /** Filtros aceitos pela API (os mesmos da tela); valores conferidos lá. */
    protected const FILTROS = ['texto', 'data_inicio', 'data_fim', 'avancado'];
    /** Nome do arquivo e título do relatório. */
    protected const ARQUIVO = '';
    protected const RELATORIO = '';

    /** Acima disso o PDF fica grande demais para gerar e ler: a planilha não tem esse limite. */
    private const MAXIMO_PDF = 2000;

    protected $styles = [
        '/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
    ];
    protected $scripts = [
        '/plugins/datatables/jquery.dataTables.min.js', '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
        '/plugins/datatables-responsive/js/dataTables.responsive.min.js', '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
        '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js', '/plugins/toastr/toastr.min.js',
    ];

    /** Tipos de coluna próprios da tela => fn($coluna) [[cabeçalho, fn($registro), texto?], ...] (Exportacao::linhasDasColunas). */
    abstract protected function desenhos(): array;

    /** Relatório em PDF dos registros. */
    abstract protected function pdf(Exportacao $exportacao, string $arquivo, array $registros, string $filtros);

    protected function contexto(): array
    {
        return ['aviso_exportar' => bloqueio_permissao(static::PERMISSAO_RELATORIO)];
    }

    /** GET param/<PAGINA>/exportar/{csv|xlsx|pdf}?<filtros da API>&colunas=&ordem=&direcao=&filtros_texto= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        foreach ([static::PERMISSAO, static::PERMISSAO_RELATORIO] as $permissao) {
            if ($negado = sem_permissao($permissao)) {
                return $negado;
            }
        }
        ini_set('memory_limit', '512M');
        set_time_limit(300);

        helper(['url', 'Curl']);
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', static::ROTA . '/', ['http_errors' => false, 'timeout' => 180, 'query' => $this->consulta()]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status === 422) {
            return $this->recusar(422, strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->recusar(502, 'Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }
        if ($formato === 'pdf' && $dados->total > self::MAXIMO_PDF) {
            return $this->recusar(422, 'O relatório em PDF sai com até ' . number_format(self::MAXIMO_PDF, 0, ',', '.') . ' registros e o filtro atual tem '
                . number_format($dados->total, 0, ',', '.') . '. Volte e reduza o período ou exporte em Excel.');
        }

        $exportacao = new Exportacao($curl);
        $arquivo = static::ARQUIVO . '-' . date('Ymd-Hi');
        $filtros = mb_strimwidth(trim((string) $this->request->getGet('filtros_texto')), 0, 500, '…');
        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados->data, $filtros);
        }
        $linhas = $exportacao->linhasDasColunas(static::ROTA, explode(',', $this->colunas()), $dados->data, $colunasTexto, $this->desenhos());
        if (!$linhas) {
            return $this->recusar(502, 'Não foi possível carregar as colunas da exportação agora. Volte e tente novamente.');
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, static::TITULO, $linhas, $filtros, $colunasTexto);
    }

    private function recusar(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain')->setBody($mensagem);
    }

    /** Colunas pedidas pela tela (só letras minúsculas e "_") ou as padrão. */
    private function colunas(): string
    {
        $colunas = (string) $this->request->getGet('colunas');
        return preg_match('/^[a-z_]+(,[a-z_]+)*$/', $colunas) ? $colunas : static::COLUNAS;
    }

    private function consulta(): array
    {
        $consulta = [];
        foreach (static::FILTROS as $filtro) {
            $valor = trim((string) $this->request->getGet($filtro));
            if ($valor !== '') {
                $consulta[$filtro] = $valor;
            }
        }
        $ordem = (string) $this->request->getGet('ordem');
        if (preg_match('/^[a-z_]+$/', $ordem)) {
            $consulta['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        return $consulta + ['colunas' => $this->colunas(), 'offset' => 0, 'limit' => -1];
    }

    protected static function dataHora(?string $valor): string
    {
        return $valor ? date('d/m/Y H:i:s', strtotime($valor)) : '';
    }

    protected static function data(?string $valor): string
    {
        return $valor && $valor > '1900' ? date('d/m/Y', strtotime(substr($valor, 0, 10))) : '';
    }
}
