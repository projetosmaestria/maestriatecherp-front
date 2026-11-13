<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Regras de IPI e II (TForm_RegrasIPIeII / TCad_RegraIPIeII do desktop, permissão
 * 357): o CST, a alíquota (ou valor por unidade) do IPI, o livro fiscal, o enquadramento legal e a alíquota do II de
 * cada combinação de operação, emitente, destinatário, cidades, transações e produtos.
 * Os dados e as regras ficam na API /regra_ipi; o cálculo dos impostos usa as mesmas regras.
 */
class Ipi_rules extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Legislações > Federais > 357 - Regras de tributação do IPI e II
    private const PERMISSAO_CONSULTAR = '357.01';
    private const PERMISSAO_NOVA = '357.02';
    private const PERMISSAO_ALTERAR = '357.03';
    private const PERMISSAO_RELATORIOS = '357.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['prioridade', 'codigo', 'descricao', 'cst', 'ipi', 'empresa'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Regras de IPI e II',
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
            return redirect()->to(base_url('general/ipi_rules'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/ipi_rules') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/ipi_rules/index.js';
        return $this->tela('general/ipi_rules/index');
    }

    /** Nova (?copiar= parte de outra regra, como o "Copiar..." do desktop). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/ipi_rules/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/ipi_rules/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/ipi_rules/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/ipi_rules/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/ipi_rules/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/ipi_rules/form');
    }

    /**
     * Exporta as regras com a busca, o filtro avançado e a ordem da grid (o "Relatório" do desktop, 357.05, que não tinha relatório).
     * GET general/ipi_rules/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'prioridade';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'regra_ipi/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das regras de IPI e II agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-ipi-ii-' . date('Ymd-Hi');
        $partes = ['Em ordem de prioridade' . ($ordem === 'prioridade' ? '' : ' (ordenado por ' . $ordem . ')')];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Prior.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '20%'], ['titulo' => 'Operação', 'largura' => '14%'], ['titulo' => 'CST / IPI', 'largura' => '16%'],
                ['titulo' => 'Produtos', 'largura' => '12%'], ['titulo' => 'Transações', 'largura' => '9%'], ['titulo' => 'Destino', 'largura' => '10%'],
                ['titulo' => 'Empresa', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->prioridade, $r->codigo, (string) $r->descricao, $r->operacao, ['texto' => $r->cst->codigo . ' - ' . $r->cst->texto, 'sub' => $r->texto_ipi],
                $r->produtos->texto, $r->transacoes->texto, $r->destino->texto, $r->texto_empresa,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Regras de IPI e II', $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('regras_ipi', explode(',', $colunas), $dados->data, $colunasTexto, [
                'prioridade' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->prioridade, false]],
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'operacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->operacao, false]],
                'ipi' => fn($c) => [['CST', fn($r) => (string) $r->cst->codigo, true], ['Descrição do CST', fn($r) => (string) $r->cst->texto, false], ['IPI', fn($r) => (string) $r->texto_ipi, false]],
                'aplicacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado}->texto ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Regras de IPI e II', $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Prioridade', 'Código', 'Descrição', 'Operação', 'CST', 'Descrição do CST', 'IPI', 'Produtos', 'Transações', 'Destino', 'Empresa', 'Emitente', 'Destinatário']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->prioridade, $r->codigo, (string) $r->descricao, $r->operacao, $r->cst->codigo, $r->cst->texto, $r->texto_ipi, $r->produtos->texto,
                $r->transacoes->texto, $r->destino->texto, $r->texto_empresa, $r->texto_emitente, $r->texto_destinatario];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Regras de IPI e II', $linhas, $descricao, ['E'], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
