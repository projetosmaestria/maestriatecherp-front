<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Indicador de benefício: o indicador de benefício fiscal (IND_BENEFICIO, NT 2026.001) de
 * cada código de ajuste da apuração (E111, E220, 1921) ou do documento (C197, D197), lido pelo Gerar SPED Fiscal. A
 * tabela (principal.sped_ajuste_beneficio) vale para todas as empresas: o código já traz a UF. Monta as páginas e a
 * exportação; a listagem e a gravação são feitas pelo JS na API (/contabil_sped_beneficio), que confere a permissão.
 *
 * O desktop não tem tela nem permissão própria: vale a 692 (Creditos ICMS/ICMSST/IPI), o cadastro de regras do mesmo
 * arquivo — 692.01 Consultar (abre a tela e exporta), .02 Novo, .03 Alterar e .04 Excluir.
 */
class Sped_benefits extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['cod_aj', 'indicador', 'tipo', 'uf', 'descricao', 'data_alteracao', 'usuario'];
    private const TIPOS = ['A' => 'Ajustes da apuração (E111, E220, 1921)', 'D' => 'Ajustes do documento (C197, D197)'];
    private const INDICADORES = ['0', '1', '2', '3', '9'];
    private const TELA = 'accounting/sped_benefits';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Indicador de benefício',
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
        $this->scripts_m[] = '/dist/js/accounting/sped_benefits/index.js';
        return $this->tela('accounting/sped_benefits/index');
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
     * Exporta os códigos com os mesmos filtros e ordem da listagem.
     * GET accounting/sped_benefits/exportar/{csv|xlsx|pdf}?texto=&uf=&tipo=&indicador=&avancado=&colunas=&ordem=&direcao=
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
        $filtros = [
            'texto' => $g('texto'),
            'uf' => preg_match('/^[A-Z]{2}$/', $g('uf')) ? $g('uf') : '',
            'tipo' => isset(self::TIPOS[$g('tipo')]) ? $g('tipo') : '',
            'indicador' => in_array($g('indicador'), self::INDICADORES, true) ? $g('indicador') : '',
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'cod_aj';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'contabil_sped_beneficio/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'uf' => $filtros['uf'], 'tipo' => $filtros['tipo'], 'indicador' => $filtros['indicador'],
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'],
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // 422: filtro avançado inválido; 409: o banco ainda não tem a tabela (a API explica a versão a atualizar)
        if (in_array($resposta->getStatusCode(), [409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do indicador de benefício agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'indicador-beneficio-sped-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $data = fn($v) => $v ? date('d/m/Y H:i', strtotime((string) $v)) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código do ajuste', 'largura' => '14%'],
                ['titulo' => 'Indicador', 'largura' => '30%'],
                ['titulo' => 'Tipo', 'largura' => '22%'],
                ['titulo' => 'Descrição', 'largura' => '20%'],
                ['titulo' => 'Alteração', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->cod_aj, 'sub' => 'UF ' . $r->uf],
                (string) $r->indicador_nome,
                (string) $r->tipo_nome,
                (string) $r->descricao,
                ['texto' => $data($r->data_alteracao), 'sub' => (string) $r->usuario],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Indicador de benefício do SPED Fiscal', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_sped_beneficio', explode(',', $colunas), $dados->data, $colunasTexto, [
                'ajuste' => fn($c) => [['Código do ajuste', fn($r) => (string) $r->cod_aj, true]],
                'indicador' => fn($c) => [['Indicador', fn($r) => (string) $r->indicador, true], ['Significado do indicador', fn($r) => (string) $r->indicador_nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Indicador de benefício', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código do ajuste', 'UF', 'Tipo', 'Indicador', 'Significado do indicador', 'Descrição', 'Alteração', 'Alterado por']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->cod_aj, (string) $r->uf, (string) $r->tipo_nome, (string) $r->indicador, (string) $r->indicador_nome,
                (string) $r->descricao, $data($r->data_alteracao), (string) $r->usuario];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Indicador de benefício', $linhas, $descricao, [1, 4], 'B2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['uf'] !== '') {
            $partes[] = 'UF ' . $f['uf'];
        }
        if ($f['tipo'] !== '') {
            $partes[] = self::TIPOS[$f['tipo']];
        }
        if ($f['indicador'] !== '') {
            $partes[] = 'Indicador ' . $f['indicador'];
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os códigos de ajuste';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/sped_benefits/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/sped_benefits/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
