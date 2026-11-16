<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Contratos de locação vencidos (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaLocacoesVencidas.pas,
 * revisado nos commits 1a43bc9fd e e2bde59cc do develop, e o relatório relatorioContratosLocacaoVencidos.fr3): contratos
 * ativos com o fim da vigência até uma data. Só consulta: a listagem usa a mesma API dos contratos de locação
 * (GET /locacao?situacao=A&vencida_ate=...), que confere as empresas liberadas; abrir e alterar o contrato seguem as
 * permissões do contrato (449).
 */
class Expired_leases extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 453 - Contrato de locação vencidos
    private const PERMISSAO_CONSULTAR = '453.01';
    private const PERMISSAO_RELATORIOS = '453.05';

    private const ORDENACOES = ['codigo', 'locatario', 'imoveis', 'vigencia_final', 'vigencia_inicial', 'valor_total', 'dia_vencimento',
        'data_aprovacao', 'situacao', 'filial', 'proxima_parcela'];
    private const TELA = 'realty/expired_leases';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Contratos de locação vencidos",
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
        $this->scripts_m[] = '/dist/js/realty/expired_leases/index.js';
        return $this->tela('realty/expired_leases/index');
    }

    /**
     * Exporta os contratos vencidos com os mesmos filtros e ordem da listagem. O PDF segue o relatório do desktop
     * (relatorioContratosLocacaoVencidos.fr3): contrato, locatário, documento, vigência, há quantos dias venceu,
     * imóveis, valor e último reajuste, com a data usada no filtro.
     * GET realty/expired_leases/exportar/{csv|xlsx|pdf}?vencida_ate=&texto=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $filtros = $this->lerFiltros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vigencia_final';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        // O PDF sempre traz há quantos dias venceu e o último reajuste, mesmo fora das colunas da grid
        $colunasApi = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['dias_vencida', 'ultimo_reajuste']))));

        $resposta = $this->curl->request('GET', 'locacao/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunasApi, 'filial' => $filtros['filial'],
            ], fn($v) => $v !== '') + [
                'situacao' => 'A',
                'vencida_ate' => $filtros['vencida_ate'],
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
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de contratos de locação vencidos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'contratos-de-locacao-vencidos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $vigencia = fn($r) => trim($data($r->vigencia_inicial ?? '') . ' a ' . $data($r->vigencia_final ?? ''), ' a');
        $locatario = fn($r) => trim((string) ($r->locatario_nome ?? '')) ?: ('Cliente ' . ($r->locatario ?? ''));
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $dias = fn($r) => (int) ($r->col_dias_vencida ?? 0);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Contrato', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'Locatário', 'largura' => '25%'],
                ['titulo' => 'Imóveis', 'largura' => '16%'],
                ['titulo' => 'Vigência', 'largura' => '15%'],
                ['titulo' => 'Vencido há', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Último reajuste', 'largura' => '10%'],
                ['titulo' => 'Empresa', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, ['texto' => $locatario($r), 'sub' => (string) ($r->locatario_documento ?? '')], (string) ($r->imoveis_texto ?? ''),
                $vigencia($r), $dias($r) . ' dia' . ($dias($r) === 1 ? '' : 's'), $moeda($r->valor_total ?? 0),
                $data($r->col_ultimo_reajuste ?? '') ?: '—', (string) ($r->filial ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Contratos de locação vencidos', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('locacoes_vencidas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'contrato'  => fn($c) => [['Contrato', fn($r) => (int) $r->codigo, false]],
                'locatario' => fn($c) => [['Cód. locatário', fn($r) => (int) ($r->locatario ?? 0), false], [$c->rotulo, $locatario, true],
                    ['Documento', fn($r) => (string) ($r->locatario_documento ?? ''), true]],
                'imoveis'   => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->imoveis_texto ?? ''), true]],
                'empresa'   => fn($c) => [['Cód. empresa', fn($r) => (int) ($r->filial ?? 0), false], [$c->rotulo, fn($r) => (string) ($r->empresa_nome ?? ''), false]],
                'vigencia'  => fn($c) => [['Início da vigência', fn($r) => $data($r->vigencia_inicial ?? ''), false], ['Fim da vigência', fn($r) => $data($r->vigencia_final ?? ''), false]],
                'aprovacao' => fn($c) => [[$c->rotulo, fn($r) => $data($r->data_aprovacao ?? '') ?: 'Pendente', false]],
                'situacao_locacao' => fn($c) => [[$c->rotulo, fn($r) => ['A' => 'Ativo', 'I' => 'Inativo', 'C' => 'Cancelado'][$r->situacao ?? ''] ?? '', false]],
                'proxima_parcela' => fn($c) => [['Próxima parcela (vencimento)', fn($r) => $data($r->proxima_parcela_vencimento ?? ''), false],
                    ['Próxima parcela (valor)', fn($r) => isset($r->proxima_parcela_valor) ? (float) $r->proxima_parcela_valor : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Contratos de locação vencidos', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Contrato', 'Cód. empresa', 'Empresa', 'Cód. locatário', 'Locatário', 'Documento', 'Imóveis', 'Início da vigência',
            'Fim da vigência', 'Vencido há (dias)', 'Valor total', 'Último reajuste']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $r->filial ?? '', $r->empresa_nome ?? '', $r->locatario ?? '', $locatario($r), $r->locatario_documento ?? '',
                $r->imoveis_texto ?? '', $data($r->vigencia_inicial ?? ''), $data($r->vigencia_final ?? ''), $dias($r), (float) ($r->valor_total ?? 0),
                $data($r->col_ultimo_reajuste ?? '')];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Contratos de locação vencidos', $linhas, $descricaoFiltros, [5, 6, 7], 'B2');
    }

    /** Filtros da listagem vindos na URL (exportação); sem data válida, vale hoje. */
    private function lerFiltros(): array
    {
        $ate = (string) $this->request->getGet('vencida_ate');
        return [
            'vencida_ate' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $ate) ? $ate : date('Y-m-d'),
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = ['Contratos ativos vencidos até ' . date('d/m/Y', strtotime($filtros['vencida_ate']))];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
