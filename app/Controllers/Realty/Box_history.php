<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Shopping > Histórico de boxes (SAX desktop: SHOPPING/u_consultahistoricoboxes.pas e RelHistoricoBoxes.pas): só
 * consulta, exportação e relatório. A listagem é feita pelo JS na API (/box_historico), que segue as empresas liberadas.
 */
class Box_history extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Shopping > Cadastros > 705 - Histórico Box
    private const PERMISSAO_CONSULTAR = '705.01';
    private const PERMISSAO_RELATORIOS = '705.02';

    private const ORDENACOES = ['data', 'box', 'tipo', 'usuario', 'filial'];
    public const TIPOS = ['B' => 'Boleto', 'C' => 'Cadastro', 'E' => 'Extra', 'F' => 'Faturamento', 'L' => 'Locação', 'O' => 'Outro'];
    private const TELA = 'realty/box_history';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Histórico de boxes",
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
        $this->scripts_m[] = '/dist/js/realty/box_history/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('realty/box_history/index', $this->context);
    }

    /**
     * Exporta o histórico com os mesmos filtros e ordem da listagem (ou só as linhas selecionadas, em ids).
     * GET realty/box_history/exportar/{csv|xlsx|pdf}?texto=&tipo=&inicio=&fim=&filial=&ids=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'box_historico/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'tipo' => $filtros['tipo'],
                'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'], 'ids' => $filtros['ids'],
            ], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'], 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo do histórico de boxes agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'historico-boxes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $tipo = fn($r) => self::TIPOS[$r->tipo] ?? 'Outro';
        $usuario = fn($r) => $r->usuario_nome !== '' ? $r->usuario_nome : ($r->usuario ? 'Usuário ' . $r->usuario : '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Box', 'largura' => '11%'],
                ['titulo' => 'Tipo', 'largura' => '9%'],
                ['titulo' => 'Histórico'],
                ['titulo' => 'Locatário atual', 'largura' => '24%'],
                ['titulo' => 'Usuário', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => self::data($r->data), 'sub' => $r->hora], $r->box_nome, $tipo($r), $r->historico, self::locatarios($r), $usuario($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Histórico de boxes', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('historico_boxes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora'     => fn($c) => [[$c->rotulo, fn($r) => self::data($r->data), false], ['Hora', fn($r) => (string) $r->hora, false]],
                'box'           => fn($c) => [[$c->rotulo, fn($r) => (string) $r->box_nome, true]],
                'tipo_registro' => fn($c) => [[$c->rotulo, $tipo, false]],
                'mensagem'      => fn($c) => [[$c->rotulo, fn($r) => (string) $r->historico, true]],
                'locatarios'    => fn($c) => [[$c->rotulo, fn($r) => self::locatarios($r), false]],
                'usuario'       => fn($c) => [[$c->rotulo, $usuario, false]],
                'empresa'       => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial ?: '', false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Histórico de boxes', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Data', 'Hora', 'Cód. box', 'Box', 'Tipo', 'Histórico', 'Locatário atual', 'Usuário', 'Empresa do box']];
        foreach ($dados->data as $r) {
            $linhas[] = [self::data($r->data), $r->hora, (int) $r->box ?: '', $r->box_nome, $tipo($r), $r->historico, self::locatarios($r), $usuario($r), $r->empresa_nome];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Histórico de boxes', $linhas, $descricaoFiltros, [4, 6], 'B2');
    }

    /** "Loja Exemplo (Condomínio) / Loja Exemplo (Publicidade)" */
    private static function locatarios($r): string
    {
        return implode(' / ', array_map(fn($l) => $l->locatario_nome . ($l->empresa_nome !== '' ? ' (' . $l->empresa_nome . ')' : ''), $r->locatarios ?? []));
    }

    private function lerFiltros(): array
    {
        $tipo = (string) $this->request->getGet('tipo');
        $ids = (string) $this->request->getGet('ids');
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'tipo'     => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'inicio'   => $data($this->request->getGet('inicio')),
            'fim'      => $data($this->request->getGet('fim')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'ids'      => preg_match('/^\d+(,\d+)*$/', $ids) ? $ids : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['ids'] !== '') {
            $partes[] = 'Linhas selecionadas (' . count(explode(',', $filtros['ids'])) . ')';
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Período:' . ($filtros['inicio'] !== '' ? ' de ' . self::data($filtros['inicio']) : '') . ($filtros['fim'] !== '' ? ' até ' . self::data($filtros['fim']) : '');
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa do box: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todo o histórico';
    }

    private static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }
}
