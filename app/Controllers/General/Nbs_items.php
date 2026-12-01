<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Itens da NBS (Nomenclatura Brasileira de Serviços) (TForm_ItemListaServicoNBS /
 * Tcad_ItemListaServicoNBS do desktop, permissão 380, a mesma dos itens da lista de serviços): o código NBS e a
 * descrição, usados nas notas de serviço e nas regras de IBS e CBS. Os dados e as regras ficam na API /item_servico_nbs.
 */
class Nbs_items extends BaseController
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
    private const LIMITE_PDF = 1000;
    private const ORDENACOES = ['codigo_nbs', 'descricao', 'id', 'nivel'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Itens da NBS',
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
            return redirect()->to(base_url('general/nbs_items'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/nbs_items') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/nbs_items/index.js';
        return $this->tela('general/nbs_items/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/nbs_items/create.js';
        return $this->tela('general/nbs_items/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/nbs_items/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/nbs_items/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/nbs_items/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/nbs_items/form');
    }

    /**
     * Exporta os itens com a busca, o filtro avançado e a ordem da grid (o "Relatórios" do desktop, 380.05).
     * GET general/nbs_items/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && (in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true)) ? $g('ordem') : 'codigo_nbs';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'item_servico_nbs/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos itens da NBS agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'itens-nbs-' . date('Ymd-Hi');
        $titulo = 'Itens da NBS';
        $partes = ['Ordenado por ' . ($ordem === 'codigo_nbs' ? 'código NBS' : $ordem) . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [['titulo' => 'Código NBS', 'largura' => '14%'], ['titulo' => 'Descrição', 'largura' => '66%'], ['titulo' => 'Nível', 'largura' => '14%'], ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [$r->codigo_servico_nbs, (string) $r->descricao, $r->nivel->nome, $r->id], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('itens_servico_nbs', explode(',', $colunas), $dados->data, $colunasTexto, [
                'nbs' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->codigo_servico_nbs, true]],
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'nivel' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->nivel->nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Código NBS', 'Descrição', 'Nível', 'Código']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo_servico_nbs, (string) $r->descricao, $r->nivel->nome, $r->id];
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
