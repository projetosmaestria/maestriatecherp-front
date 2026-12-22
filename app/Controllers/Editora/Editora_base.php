<?php

namespace App\Controllers\Editora;

use App\Controllers\BaseController;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Base das telas do módulo Editora: confere a permissão, abre a página e consulta a API para as exportações. Os dados
 * da tela são carregados e gravados pelo JS na API, que confere a permissão de novo. Cada tela declara as constantes.
 */
abstract class Editora_base extends BaseController
{
    /** Permissão para abrir a tela ("017.01|019.01": basta uma). */
    protected const PERMISSAO = '';
    protected const TITULO = '';
    /** Pasta da view e do JS: editora/<PAGINA>. */
    protected const PAGINA = '';

    /** Acima disso o PDF fica grande demais para gerar e ler: a planilha não tem esse limite. */
    protected const MAXIMO_PDF = 2000;

    protected const TEXTO_FALHA = 'Não foi possível gerar o arquivo agora. Volte e tente novamente.';

    protected $styles = [
        '/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
    ];
    protected $scripts = [
        '/plugins/datatables/jquery.dataTables.min.js', '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
        '/plugins/datatables-responsive/js/dataTables.responsive.min.js', '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
        '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js', '/plugins/toastr/toastr.min.js',
    ];
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl', 'Parcial']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(static::PERMISSAO)) {
            return $negado;
        }
        return view('editora/' . static::PAGINA . '/index', $this->contexto() + [
            'pagetitle'  => static::TITULO,
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => $this->styles,
            'scripts'    => $this->scripts,
            'scripts_m'  => ['/dist/js/editora/' . static::PAGINA . '/index.js'],
        ]);
    }

    /** Dados próprios da view (ex.: permissões das ações). */
    protected function contexto(): array
    {
        return [];
    }

    /** Formato pedido na URL, em minúsculas (404 se a tela não o oferece), já com os limites da exportação ajustados. */
    protected function prepararExportacao($formato, array $aceitos = ['csv', 'xlsx', 'pdf']): string
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, $aceitos, true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        ini_set('memory_limit', '512M');
        set_time_limit(300);
        return $formato;
    }

    /** GET na API: [dados, null] ou [null, resposta com o motivo da recusa]. */
    protected function consultarApi(string $rota, array $consulta): array
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'timeout' => 180, 'query' => $consulta]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status === 200 && is_object($dados)) {
            return [$dados, null];
        }
        // Recusas da API (permissão, filtro inválido, banco sem os campos) já vêm escritas para o usuário
        $conhecida = in_array($status, [403, 404, 409, 422], true) && !empty($dados->message);
        return [null, $this->recusar($conhecida ? $status : 502, $conhecida ? $this->semHtml($dados->message) : self::TEXTO_FALHA)];
    }

    protected function recusar(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain')->setBody($mensagem);
    }

    /** Recusa quando o relatório não cabe num PDF; null quando cabe. */
    protected function recusarPdfGrande(int $total)
    {
        return $total <= static::MAXIMO_PDF ? null : $this->recusar(422, 'O relatório em PDF sai com até ' . self::inteiro(static::MAXIMO_PDF) . ' registros e o filtro atual tem '
            . self::inteiro($total) . '. Volte e reduza o período ou exporte em Excel.');
    }

    private function semHtml(string $texto): string
    {
        return html_entity_decode(strip_tags(str_replace('<br>', "\n", $texto)), ENT_QUOTES);
    }

    /** Filtros da URL que a API aceita (os mesmos da tela); os valores são conferidos lá. */
    protected function filtrosDaUrl(array $aceitos): array
    {
        $consulta = [];
        foreach ($aceitos as $filtro) {
            $valor = $this->request->getGet($filtro);
            if (is_string($valor) && trim($valor) !== '') {
                $consulta[$filtro] = trim($valor);
            }
        }
        return $consulta;
    }

    /** Filtros em texto, para o cabeçalho dos arquivos. */
    protected function textoDosFiltros(): string
    {
        return mb_strimwidth(trim((string) $this->request->getGet('filtros_texto')), 0, 500, '…');
    }

    protected static function data(?string $valor): string
    {
        return $valor && $valor > '1900' ? date('d/m/Y', strtotime(substr($valor, 0, 10))) : '';
    }

    protected static function valor($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    protected static function inteiro($valor): string
    {
        return number_format((float) $valor, 0, ',', '.');
    }

    protected static function quantidade($valor): string
    {
        return rtrim(rtrim(number_format((float) $valor, 3, ',', '.'), '0'), ',');
    }

    /** "3 contratos" / "1 contrato". */
    protected static function contar($quantidade, string $um, string $varios): string
    {
        return self::inteiro($quantidade) . ' ' . ((int) $quantidade === 1 ? $um : $varios);
    }
}
