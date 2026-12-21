<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Feriados (SAX desktop: PEDAGOGICO/forms_consulta/u_consultaferiado.pas, aberto pelo
 * menu Financeiro com Tag 1). Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API
 * (/feriado), que confere as permissões e as empresas liberadas de novo.
 */
class Holidays extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 1026 - Feriados
    private const PERMISSAO_CONSULTAR = '1026.01';
    private const PERMISSAO_NOVO = '1026.02';
    private const PERMISSAO_ALTERAR = '1026.03';
    private const PERMISSAO_EXCLUIR = '1026.04';
    private const PERMISSAO_RELATORIOS = '1026.05';

    private const ORDENACOES = ['codigo', 'descricao', 'periodo', 'data_inicial', 'data_final', 'empresa', 'dias', 'administrativo', 'pedagogico', 'ativo', 'data_cadastro', 'data_alteracao'];
    private const SITUACOES = ['ativos' => 'Ativos', 'inativos' => 'Inativos', 'todos' => 'Todas as situações'];
    private const TIPOS = ['administrativos' => 'Administrativos', 'pedagogicos' => 'Do Pedagógico'];
    private const TELA = 'financial/holidays';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Feriados",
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
        $this->scripts_m[] = '/dist/js/financial/holidays/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/holidays/index');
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
     * Exporta os feriados com os mesmos filtros e ordem da listagem.
     * GET financial/holidays/exportar/{csv|xlsx|pdf}?texto=&filial=&data_inicial=&data_final=&situacao=&tipo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $data = fn($campo) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $this->request->getGet($campo)) ? (string) $this->request->getGet($campo) : '';
        $situacao = (string) $this->request->getGet('situacao');
        $tipo = (string) $this->request->getGet('tipo');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => ctype_digit((string) $this->request->getGet('filial')) ? (string) $this->request->getGet('filial') : '',
            'empresa_texto' => trim((string) $this->request->getGet('empresa_texto')),
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'situacao' => array_key_exists($situacao, self::SITUACOES) ? $situacao : 'ativos',
            'tipo'     => array_key_exists($tipo, self::TIPOS) ? $tipo : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'periodo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $consulta = array_filter([
            'texto' => $filtros['texto'], 'filial' => $filtros['filial'], 'data_inicial' => $filtros['data_inicial'],
            'data_final' => $filtros['data_final'], 'tipo' => $filtros['tipo'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'feriado/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => $consulta + [
                'situacao' => $filtros['situacao'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        // Banco da empresa sem o banco/tabela do Pedagógico (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de feriados.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de feriados agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'feriados-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $dataBr = fn($iso) => !empty($iso) && substr($iso, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($iso, 0, 10))) : '';
        $periodo = fn($f) => $f->data_inicial === $f->data_final ? $dataBr($f->data_inicial) : $dataBr($f->data_inicial) . ' a ' . $dataBr($f->data_final);
        $empresa = fn($f) => trim($f->filial . ' - ' . $f->empresa . ($f->cidade ? ' / ' . $f->cidade : ''));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Feriado', 'largura' => '35%'],
                ['titulo' => 'Período', 'largura' => '20%'],
                ['titulo' => 'Dias', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Administrativo', 'largura' => '14%'],
                ['titulo' => 'Situação', 'largura' => '17%'],
            ];
            $linhas = array_map(fn($f) => [
                $f->codigo,
                ['texto' => $f->descricao, 'sub' => $empresa($f) . (($f->do_pedagogico ?? 'N') === 'S' ? ' · Pedagógico' . ($f->turma ? ' (turma ' . $f->turma . ')' : '') : '')],
                $periodo($f),
                $f->dias,
                $f->administrativo === 'S' ? 'Sim' : 'Não',
                $f->ativo === 'N' ? ['texto' => 'Inativo', 'cor' => '#b02a37'] : ['texto' => 'Ativo', 'cor' => '#1e7e34'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de feriados', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('feriados', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'  => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($f) => (int) $f->codigo, false]],
                'feriado' => fn($c) => [['Feriado', fn($f) => (string) $f->descricao, false], ['Empresa', fn($f) => $empresa($f), false]],
                'periodo' => fn($c) => [['Período inicial', fn($f) => $dataBr($f->data_inicial), false], ['Período final', fn($f) => $dataBr($f->data_final), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Feriados', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Feriado', 'Empresa', 'Período inicial', 'Período final', 'Dias', 'Administrativo', 'Pedagógico', 'Turma', 'Situação', 'Cadastro', 'Alteração']];
        foreach ($dados->data as $f) {
            $linhas[] = [
                $f->codigo, $f->descricao, $empresa($f), $dataBr($f->data_inicial), $dataBr($f->data_final), $f->dias,
                $f->administrativo === 'S' ? 'Sim' : 'Não', $f->pedagogico === 'S' ? 'Sim' : 'Não', $f->turma,
                $f->ativo === 'N' ? 'Inativo' : 'Ativo', $dataBr($f->data_cadastro), $dataBr($f->data_alteracao),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Feriados', $linhas, $descricaoFiltros, [2, 3, 9], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [self::SITUACOES[$filtros['situacao']]];
        if ($filtros['tipo'] !== '') {
            $partes[] = self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['empresa_texto'] !== '' ? $filtros['empresa_texto'] : $filtros['filial']);
        }
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $br = fn($iso) => $iso !== '' ? date('d/m/Y', strtotime($iso)) : '…';
            $partes[] = 'Período: ' . $br($filtros['data_inicial']) . ' a ' . $br($filtros['data_final']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/holidays/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/holidays/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
