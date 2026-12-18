<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Base das telas de cadastro do módulo Editora (Tipos de periódico, Periodicidades e Periódicos): listagem, criar,
 * editar, visualizar e exportar. Cada tela informa a rota, a permissão do desktop (401, 402, 403), o endpoint da API
 * (editora/<cadastro>) e o relatório em PDF; os dados ficam todos na API.
 */
abstract class Editora_cadastro extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    /** general/<rota> */
    protected string $rota = '';
    /** Código da permissão no catálogo do desktop (Aba Editora > Cadastro) */
    protected string $permissao = '';
    /** Endpoint da API, sem barra no fim (editora/periodicidade) */
    protected string $endpoint = '';
    /** Tela no catálogo de colunas (grid_preferencia) */
    protected string $telaGrid = '';
    protected string $titulo = '';
    /** Nome do arquivo exportado (sem data) */
    protected string $arquivo = '';
    /** Campos de ordenação aceitos na exportação */
    protected array $ordenacoes = ['codigo', 'nome'];
    protected string $ordemPadrao = 'nome';
    /** Filtros rápidos da barra repassados à API: parâmetro => [valor => texto no relatório] */
    protected array $filtrosRapidos = [];
    /** "Todos os tipos de periódico" (descrição sem filtro no relatório) */
    protected string $semFiltros = '';

    /** Colunas e linhas do relatório em PDF: [colunas, fn($registro) => linha] */
    abstract protected function relatorioPdf(): array;

    /** Linhas padrão da planilha/CSV (sem colunas escolhidas): [cabeçalho, ...linhas] */
    abstract protected function linhasPadrao(array $dados): array;

    /** Desenho na planilha dos tipos próprios da tela (ver Exportacao::linhasDasColunas) */
    protected function desenhosPlanilha(): array
    {
        return [];
    }

    /** Uso de selects com busca no formulário (Periódicos) */
    protected bool $formComSelect2 = false;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => $this->titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'permissao' => $this->permissao,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    protected function semPermissao(string $funcao)
    {
        $codigo = $this->permissao . '.' . $funcao;
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $consultar = $this->permissao . '.01';
        if ($codigo !== $consultar && has_permission($consultar)) {
            return redirect()->to(base_url('general/' . $this->rota));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/' . $this->rota) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/general/' . $this->rota . '/index.js';
        $this->context['pode_excluir'] = has_permission($this->permissao . '.04');
        return $this->tela('general/' . $this->rota . '/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao('02')) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao('03')) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->formulario('edit');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->formulario('view');
    }

    private function formulario(string $modo)
    {
        if ($this->formComSelect2) {
            $this->styles[] = '/plugins/select2/css/select2.min.css';
            $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
            $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
            $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        }
        $this->scripts_m[] = '/dist/js/general/' . $this->rota . '/' . $modo . '.js';
        return $this->tela('general/' . $this->rota . '/form');
    }

    /**
     * Exporta com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET general/<rota>/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('05')) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $texto = $g('texto');
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), $this->ordenacoes, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : $this->ordemPadrao;
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', $this->endpoint . '/', [
            'http_errors' => false,
            'query' => array_filter(['avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $texto, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ] + $this->rapidos(),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = $this->arquivo . '-' . date('Ymd-Hi');
        $partes = [];
        if ($texto !== '') {
            $partes[] = 'Busca: "' . $texto . '"';
        }
        foreach ($this->filtrosRapidos as $nome => $textos) {
            $valor = $g($nome);
            if ($valor !== '' && isset($textos[$valor])) {
                $partes[] = $textos[$valor];
            }
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : $this->semFiltros;

        if ($formato === 'pdf') {
            [$colunasPdf, $linha] = $this->relatorioPdf();
            return $exportacao->pdf($arquivo, 'Relação de ' . mb_strtolower($this->titulo), $colunasPdf, array_map($linha, $dados->data), $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas($this->telaGrid, explode(',', $colunas), $dados->data, $colunasTexto, $this->desenhosPlanilha());
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $this->titulo, $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }
        $linhas = $this->linhasPadrao($dados->data);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $this->titulo, $linhas, $descricaoFiltros, [], 'C2');
    }

    /** Valores aceitos dos filtros rápidos da barra (os demais são ignorados) */
    private function rapidos(): array
    {
        $valores = [];
        foreach ($this->filtrosRapidos as $nome => $textos) {
            $valor = trim((string) $this->request->getGet($nome));
            if (isset($textos[$valor])) {
                $valores[$nome] = $valor;
            }
        }
        return $valores;
    }

    protected static function data(?string $iso): string
    {
        return $iso && substr($iso, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($iso, 0, 10))) : '';
    }

    protected static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
