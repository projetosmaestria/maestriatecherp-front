<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Produtos > Características (TForm_Caracteristicas / TCad_Caracteristica do desktop,
 * permissão 079): as medidas e informações (altura, largura, composição...) que os produtos, os padronizados e os itens
 * de orçamento recebem. Os dados e as regras ficam na API /caracteristica_cadastro.
 */
class Characteristics extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > Produtos > 079 - Características
    private const PERMISSAO_CONSULTAR = '079.01';
    private const PERMISSAO_NOVA = '079.02';
    private const PERMISSAO_ALTERAR = '079.03';
    private const PERMISSAO_RELATORIOS = '079.05';
    private const ORDENACOES = ['codigo', 'descricao', 'unidade', 'tipo'];
    private const TIPOS = ['NUMERO' => 'Numérico', 'TEXTO' => 'Texto'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Características de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/characteristics'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/characteristics') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/general/characteristics/index.js';
        return $this->tela('general/characteristics/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/characteristics/create.js';
        return $this->tela('general/characteristics/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/characteristics/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/characteristics/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/characteristics/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/characteristics/form');
    }

    /**
     * Exporta as características com a busca, o filtro avançado e a ordem da grid.
     * GET general/characteristics/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');
        // O PDF e a planilha padrão sempre trazem o uso em produtos
        $pedidas = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['qtd_produtos']))));

        $resposta = $this->curl->request('GET', 'caracteristica_cadastro/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['colunas' => $pedidas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das características agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'caracteristicas-' . date('Ymd-Hi');
        $partes = [];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = $partes ? implode(' · ', $partes) : 'Todas as características';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Descrição / reduzida', 'largura' => '42%'],
                ['titulo' => 'Unidade', 'largura' => '10%'], ['titulo' => 'Tipo', 'largura' => '12%'],
                ['titulo' => 'Peso / volume', 'largura' => '16%'], ['titulo' => 'Produtos', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, ['texto' => (string) $r->descricao, 'sub' => (string) $r->descricao_reduzida], (string) $r->unidade, self::TIPOS[$r->tipo] ?? $r->tipo,
                self::calculo($r), number_format((float) ($r->col_qtd_produtos ?? 0), 0, ',', '.'),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Características de produtos', $colunasPdf, $linhas, $descricao, 'portrait');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('caracteristicas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'caracteristica' => fn($c) => [['Descrição', fn($r) => (string) $r->descricao, false], ['Descrição reduzida', fn($r) => (string) $r->descricao_reduzida, false]],
                'tipo' => fn($c) => [[$c->rotulo, fn($r) => self::TIPOS[$r->tipo] ?? $r->tipo, false]],
                'calculo' => fn($c) => [[$c->rotulo, fn($r) => self::calculo($r), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Características', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Descrição', 'Descrição reduzida', 'Unidade', 'Tipo', 'Peso / volume', 'Produtos']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, (string) $r->descricao_reduzida, (string) $r->unidade, self::TIPOS[$r->tipo] ?? $r->tipo, self::calculo($r), (int) ($r->col_qtd_produtos ?? 0)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Características', $linhas, $descricao, ['D'], 'C2');
    }

    private static function calculo($r): string
    {
        $c = $r->calculo ?? null;
        $partes = array_filter([!empty($c->peso) ? 'Peso' : '', !empty($c->volume) ? 'Volume' : '']);
        return $partes ? implode(' e ', $partes) : '';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
