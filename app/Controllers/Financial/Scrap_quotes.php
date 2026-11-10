<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Cotação de sucata (SAX desktop: _Shared/forms_consulta/uFrmConsultaCotacaoSucata.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/cotacao_sucata),
 * que confere as permissões de novo.
 */
class Scrap_quotes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 717 - Cotação de Sucata
    // (o item não tem a função Relatórios: a exportação segue a Consulta)
    private const PERMISSAO_CONSULTAR = '717.01';
    private const PERMISSAO_NOVO = '717.02';
    private const PERMISSAO_ALTERAR = '717.03';
    private const PERMISSAO_EXCLUIR = '717.04';

    private const ORDENACOES = ['codigo', 'data', 'valor'];
    private const TELA = 'financial/scrap_quotes';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Cotação de sucata",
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
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/financial/scrap_quotes/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/scrap_quotes/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta as cotações com os mesmos filtros e ordem da listagem.
     * GET financial/scrap_quotes/exportar/{csv|xlsx|pdf}?texto=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $data = fn($campo) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $this->request->getGet($campo)) ? (string) $this->request->getGet($campo) : '';
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'cotacao_sucata/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
                'data_inicial' => $filtros['data_inicial'], 'data_final' => $filtros['data_final'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de cotações de sucata.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das cotações de sucata agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cotacoes-sucata-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $dataBr = fn($iso) => !empty($iso) ? date('d/m/Y', strtotime(substr($iso, 0, 10))) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '28%'],
                ['titulo' => 'Valor', 'largura' => '30%', 'classe' => 'num'],
                ['titulo' => 'Vigente', 'largura' => '30%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo, $dataBr($c->data), number_format((float) $c->valor, 2, ',', '.'), ($c->vigente ?? 'N') === 'S' ? 'Vigente hoje' : '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Cotações de sucata', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cotacoes_sucata', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [['Código', fn($a) => (int) $a->codigo, false]],
                'cotacao_data' => fn($c) => [['Data', fn($a) => $dataBr($a->data), false], ['Vigente hoje', fn($a) => ($a->vigente ?? 'N') === 'S' ? 'Sim' : 'Não', false]],
                'percentual' => fn($c) => [[$c->rotulo . ' (%)', fn($a) => isset($a->{$c->dado}) && $a->{$c->dado} !== null ? (float) $a->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Cotações de sucata', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Data', 'Valor', 'Vigente hoje']];
        foreach ($dados->data as $c) {
            $linhas[] = [(int) $c->codigo, $dataBr($c->data), (float) $c->valor, ($c->vigente ?? 'N') === 'S' ? 'Sim' : 'Não'];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cotações de sucata', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $br = fn($iso) => $iso !== '' ? date('d/m/Y', strtotime($iso)) : '…';
            $partes[] = 'Período: ' . $br($filtros['data_inicial']) . ' a ' . $br($filtros['data_final']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as cotações';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/scrap_quotes/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/scrap_quotes/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
