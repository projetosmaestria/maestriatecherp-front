<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Itens da lista de serviços (LC 116/03) (TForm_ItemListaServico /
 * Tcad_ItemListaServico do desktop, permissão 380): o item da LC 116, a descrição, o código do serviço no município e
 * os códigos de tributação do município. Os dados e as regras ficam na API /item_lista_servico.
 */
class Service_list_items extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Legislações > Municipais > 380 - Cadastro
    private const PERMISSAO_CONSULTAR = '380.01';
    private const PERMISSAO_NOVA = '380.02';
    private const PERMISSAO_ALTERAR = '380.03';
    private const PERMISSAO_RELATORIOS = '380.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo_servico', 'descricao', 'codigo', 'codigo_municipio'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Itens da lista de serviços',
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
            return redirect()->to(base_url('general/service_list_items'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/service_list_items') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/service_list_items/index.js';
        return $this->tela('general/service_list_items/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/service_list_items/create.js';
        return $this->tela('general/service_list_items/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/service_list_items/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/service_list_items/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/service_list_items/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/service_list_items/form');
    }

    /**
     * Exporta os itens com a busca, o filtro avançado e a ordem da grid (380.05; o desktop não tinha exportação).
     * GET general/service_list_items/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && (in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true)) ? $g('ordem') : 'codigo_servico';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'item_lista_servico/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos itens da lista de serviços agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'itens-lista-servicos-' . date('Ymd-Hi');
        $titulo = 'Itens da lista de serviços';
        $partes = ['Ordenado por ' . ($ordem === 'codigo_servico' ? 'item' : $ordem) . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Item', 'largura' => '7%'], ['titulo' => 'Descrição', 'largura' => '63%'], ['titulo' => 'Código no município', 'largura' => '12%'],
                ['titulo' => 'Tributação do município', 'largura' => '18%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo_servico, (string) $r->descricao, $r->codigo_servico_municipio, $r->tributacoes->texto], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('itens_lista_servico', explode(',', $colunas), $dados->data, $colunasTexto, [
                'item' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->codigo_servico, true]],
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'tributacoes' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->tributacoes->texto, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Item', 'Descrição', 'Código no município', 'Códigos de tributação do município', 'Código']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo_servico, (string) $r->descricao, $r->codigo_servico_municipio, $r->tributacoes->texto, $r->codigo];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, ['A'], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
