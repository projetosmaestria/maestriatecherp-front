<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Créditos de ICMS, ICMS ST e IPI (SAX desktop: u_cadastroParamCreditosSped.pas, aberto
 * por Empresas): por empresa, transação de entrada, série e CFOP, se o ICMS, o ICMS ST e o IPI das notas de entrada
 * são creditados no SPED Fiscal. Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API
 * (/contabil_sped_creditos), que confere a permissão de novo.
 *
 * Permissões como no desktop (692 - Creditos ICMS/ICMSST/IPI): 692.01 Consultar (abre a tela e exporta; o desktop não
 * tem função de relatório), .02 Novo, .03 Alterar e .04 Excluir.
 */
class Sped_credits extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['transacao', 'empresa', 'serie', 'cfop', 'creditar_icms', 'creditar_icmsst', 'creditar_ipi',
        'icmsst_outras_despesas', 'ipi_outras_despesas', 'conferencia', 'codigo'];
    private const SIM_NAO = ['S' => 'Sim', 'N' => 'Não'];
    private const TELA = 'accounting/sped_credits';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Créditos de ICMS, ICMS ST e IPI',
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao('692.01')) {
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
        $this->scripts_m[] = '/dist/js/accounting/sped_credits/index.js';
        return $this->tela('accounting/sped_credits/index');
    }

    public function create() {
        if ($negado = $this->semPermissao('692.02')) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao('692.03')) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao('692.01')) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta as regras com os mesmos filtros e ordem da listagem.
     * GET accounting/sped_credits/exportar/{csv|xlsx|pdf}?texto=&filial=&creditar_icms=&creditar_icmsst=&creditar_ipi=&fora_da_transacao=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('692.01')) {
            return $negado;
        }

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $sn = fn($nome) => isset(self::SIM_NAO[$g($nome)]) ? $g($nome) : '';
        $filtros = [
            'texto' => $g('texto'),
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto' => $g('filial_texto'),
            'creditar_icms' => $sn('creditar_icms'),
            'creditar_icmsst' => $sn('creditar_icmsst'),
            'creditar_ipi' => $sn('creditar_ipi'),
            'fora_da_transacao' => $sn('fora_da_transacao'),
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'transacao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'contabil_sped_creditos/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'filial' => $filtros['filial'], 'creditar_icms' => $filtros['creditar_icms'], 'creditar_icmsst' => $filtros['creditar_icmsst'],
                'creditar_ipi' => $filtros['creditar_ipi'], 'fora_da_transacao' => $filtros['fora_da_transacao'],
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'],
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das regras de crédito agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'creditos-sped-fiscal-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';
        $conferencia = fn($r) => ($r->fora_da_transacao ?? 'N') === 'S' ? 'Conferir: série ou CFOP fora da transação' : 'Confere';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Transação', 'largura' => '24%'],
                ['titulo' => 'Série', 'largura' => '12%'],
                ['titulo' => 'CFOP', 'largura' => '22%'],
                ['titulo' => 'ICMS', 'largura' => '7%'],
                ['titulo' => 'ICMS ST', 'largura' => '7%'],
                ['titulo' => 'IPI', 'largura' => '7%'],
                ['titulo' => 'Sem crédito em outras despesas', 'largura' => '11%'],
                ['titulo' => 'Conferência', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->transacao_nome, 'sub' => (string) $r->empresa],
                ['texto' => (string) $r->serie_nome, 'sub' => $r->modelo ? 'Modelo ' . $r->modelo : ''],
                ['texto' => (string) $r->cfop, 'sub' => (string) $r->cfop_descricao],
                $simNao($r->creditar_icms), $simNao($r->creditar_icmsst), $simNao($r->creditar_ipi),
                trim(($r->icmsst_outras_despesas === 'S' ? 'ST ' : '') . ($r->ipi_outras_despesas === 'S' ? 'IPI' : '')) ?: '—',
                ($r->fora_da_transacao ?? 'N') === 'S' ? ['texto' => 'Conferir', 'cor' => '#fef3c7'] : 'Confere',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Créditos de ICMS, ICMS ST e IPI do SPED Fiscal', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_sped_creditos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'transacao' => fn($c) => [['Transação', fn($r) => (string) $r->transacao_nome, false]],
                'serie' => fn($c) => [['Série', fn($r) => (string) $r->serie_nome, false], ['Modelo', fn($r) => (string) ($r->modelo ?? ''), true]],
                'cfop' => fn($c) => [['CFOP', fn($r) => (string) $r->cfop, true], ['Descrição do CFOP', fn($r) => (string) ($r->cfop_descricao ?? ''), false]],
                'conferencia' => fn($c) => [[$c->rotulo, $conferencia, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->numero, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Créditos do SPED', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Empresa', 'Transação', 'Série', 'Modelo', 'CFOP', 'Descrição do CFOP', 'Creditar ICMS', 'Creditar ICMS ST', 'Creditar IPI',
            'ICMS ST sem crédito em outras despesas', 'IPI sem crédito em outras despesas', 'Conferência com a transação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, (string) $r->empresa, (string) $r->transacao_nome, (string) $r->serie_nome, (string) $r->modelo, (string) $r->cfop,
                (string) $r->cfop_descricao, $simNao($r->creditar_icms), $simNao($r->creditar_icmsst), $simNao($r->creditar_ipi),
                $simNao($r->icmsst_outras_despesas), $simNao($r->ipi_outras_despesas), $conferencia($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Créditos do SPED', $linhas, $descricao, [5, 6], 'B2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($f['filial_texto'] !== '' ? $f['filial_texto'] : $f['filial']);
        }
        foreach (['creditar_icms' => 'ICMS', 'creditar_icmsst' => 'ICMS ST', 'creditar_ipi' => 'IPI'] as $campo => $nome) {
            if ($f[$campo] !== '') {
                $partes[] = ($f[$campo] === 'S' ? 'Creditam o ' : 'Não creditam o ') . $nome;
            }
        }
        if ($f['fora_da_transacao'] !== '') {
            $partes[] = $f['fora_da_transacao'] === 'S' ? 'Série ou CFOP fora da transação' : 'Conferem com a transação';
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as regras de crédito';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/sped_credits/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/sped_credits/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
