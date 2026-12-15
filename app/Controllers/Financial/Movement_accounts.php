<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Contas movimento: listagem (colunas escolhidas, filtro avançado, seleção múltipla e
 * exportação), cadastro (criar/editar/visualizar) e Open Finance. Dados na API (/contas_movimento, tabela ct_mvto).
 */
class Movement_accounts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    private const PERMISSAO_EXCLUIR = '122.04';
    private const PERMISSAO_RELATORIOS = '122.05';
    private const TIPOS_CONTA = ['B' => 'Bancária', 'C' => 'Caixa', 'F' => 'Financeiro', 'T' => 'Transição'];
    private const ORDENACOES = ['codigo', 'nome', 'filial', 'banco', 'agencia', 'conta', 'titular', 'tipo_conta', 'saldo_sistema', 'ativa'];


    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Contas Movimento",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    // Cadastros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 122 - Contas movimento
    // (habilitar o Open Finance usa a permissão Alterar; a API confere de novo ao gravar)
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== '122.01' && has_permission('122.01')) {
            return redirect()->to(base_url('financial/movement_accounts'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/movement_accounts') === false ? $anterior : base_url('financial/home'));
    }

    public function index() {
        if ($negado = $this->semPermissao('122.01')) {
            return $negado;
        }

        // A listagem é DataTables + checkboxes; o filtro avançado usa select2. Os botões de exportação do
        // DataTables não são usados: a exportação sai do servidor (exportar()).
        $this->context['styles'] = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $this->context['scripts'] = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context['scripts_m'] = ['/dist/js/financial/movement_accounts/index.js'];
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        // Limpeza dos cadastros repetidos no Open Finance: só o acesso restrito (a API confere de novo)
        $this->context['restrito'] = !empty(acesso_usuario()['restrito']);
        return view('financial/movement_accounts/index', $this->context);
    }

    public function create() {
        if ($negado = $this->semPermissao('122.02')) {
            return $negado;
        }

        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/movement_accounts/create.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/movement_accounts/form', $this->context);
    }

    public function edit($id) {
        if ($negado = $this->semPermissao('122.03')) {
            return $negado;
        }

        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/movement_accounts/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('financial/movement_accounts/form', $this->context);
    }

    public function view($id) {
        if ($negado = $this->semPermissao('122.01')) {
            return $negado;
        }

        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/movement_accounts/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('financial/movement_accounts/form', $this->context);
    }

    /**
     * Exporta as contas movimento com os mesmos filtros e ordem da listagem.
     * GET financial/movement_accounts/exportar/{csv|xlsx|pdf}?texto=&filial=&tipo_conta=&ativa=&avancado=&colunas=&ordem=&direcao=
     * Só as contas que o usuário vê na tela: empresas liberadas e, para quem não é supervisor, as contas liberadas
     * a ele em Colaboradores (a API aplica as duas regras).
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
        helper('Curl');
        $curl = \Config\Services::curlrequest(curl_opts());

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'texto'      => $g('texto'),
            'filial'     => ctype_digit($g('filial')) ? $g('filial') : '',
            'tipo_conta' => isset(self::TIPOS_CONTA[$g('tipo_conta')]) ? $g('tipo_conta') : '',
            'ativa'      => in_array($g('ativa'), ['S', 'N'], true) ? $g('ativa') : '',
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        // Empresa e nome do banco vêm sempre (PDF e planilha padrão)
        $pedidas = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['empresa', 'banco_nome']))));

        $resposta = $curl->request('GET', 'contas_movimento/', [
            'http_errors' => false,
            'query' => array_merge(array_filter($filtros + ['avancado' => $g('avancado')], fn($v) => $v !== ''), [
                'colunas' => $pedidas,
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de contas movimento agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($curl);
        $arquivo = 'contas-movimento-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados->data);
        if ($g('avancado') !== '') {
            $descricaoFiltros .= ' · Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Conta movimento', 'largura' => '30%'],
                ['titulo' => 'Empresa', 'largura' => '17%'],
                ['titulo' => 'Dados bancários', 'largura' => '22%'],
                ['titulo' => 'Saldo do sistema', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo,
                ['texto' => trim((string) $c->nome), 'sub' => self::tipo($c) . (trim((string) ($c->titular ?? '')) !== '' ? ' · Titular: ' . trim($c->titular) : '')],
                $c->col_empresa ?? ('Empresa ' . $c->filial),
                self::bancarios($c),
                self::moeda($c->saldo_sistema ?? 0),
                self::situacao($c),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de contas movimento', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contas_movimento', explode(',', $colunas), $dados->data, $colunasTexto, [
                'conta'      => fn($c) => [['Descrição', fn($r) => trim((string) $r->nome), false], ['Tipo de conta', fn($r) => self::tipo($r), false]],
                'tipo_conta' => fn($c) => [[$c->rotulo, fn($r) => self::tipo($r), false]],
                'bancarios'  => fn($c) => [
                    ['Banco', fn($r) => self::semBanco($r) ? '' : trim($r->banco . ' ' . ($r->col_banco_nome ?? '')), true],
                    ['Agência', fn($r) => trim((string) ($r->agencia ?? '')), true],
                    ['Conta', fn($r) => trim((string) ($r->conta ?? '')), true],
                ],
                'saldo'      => fn($c) => [[$c->rotulo, fn($r) => (float) ($r->{$c->dado} ?? 0), false]],
                'situacao'   => fn($c) => [[$c->rotulo, fn($r) => self::situacao($r), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Contas movimento', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Código', 'Descrição', 'Tipo de conta', 'Empresa', 'Banco', 'Agência', 'Conta', 'Titular',
            'Saldo do sistema', 'Situação', 'Open Finance',
        ]];
        foreach ($dados->data as $c) {
            $linhas[] = [
                $c->codigo,
                trim((string) $c->nome),
                self::tipo($c),
                $c->col_empresa ?? $c->filial,
                self::semBanco($c) ? '' : trim($c->banco . ' ' . ($c->col_banco_nome ?? '')),
                trim((string) ($c->agencia ?? '')),
                trim((string) ($c->conta ?? '')),
                trim((string) ($c->titular ?? '')),
                (float) ($c->saldo_sistema ?? 0),
                ($c->ativa ?? 'S') === 'N' ? 'Inativa' : 'Ativa',
                self::openFinance($c) ? 'Sim' : 'Não',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Contas movimento', $linhas, $descricaoFiltros, [5, 6, 7], 'C2');
    }

    private function descreverFiltros(array $f, array $registros): string
    {
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$f['ativa']] ?? 'Ativas e inativas'];
        if ($f['tipo_conta'] !== '') $partes[] = 'Tipo: ' . self::TIPOS_CONTA[$f['tipo_conta']];
        if ($f['filial'] !== '') {
            $empresa = 'Empresa ' . $f['filial'];
            foreach ($registros as $r) {
                if ((string) $r->filial === $f['filial'] && !empty($r->col_empresa)) { $empresa = 'Empresa ' . $r->col_empresa; break; }
            }
            $partes[] = $empresa;
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        return implode(' · ', $partes);
    }

    private static function tipo($c): string
    {
        return self::TIPOS_CONTA[$c->tipo_conta ?? ''] ?? (string) ($c->tipo_conta ?? '');
    }

    // Sem banco o Maestria ERP grava '000-0'
    private static function semBanco($c): bool
    {
        $banco = trim((string) ($c->banco ?? ''));
        return $banco === '' || $banco === '000-0';
    }

    private static function bancarios($c): string
    {
        $partes = [];
        if (!self::semBanco($c)) $partes[] = 'Banco ' . trim($c->banco);
        if (trim((string) ($c->agencia ?? '')) !== '') $partes[] = 'Ag. ' . trim($c->agencia);
        if (trim((string) ($c->conta ?? '')) !== '') $partes[] = 'C/C ' . trim($c->conta);
        return $partes ? implode(' · ', $partes) : '—';
    }

    private static function openFinance($c): bool
    {
        return in_array($c->open_finance ?? false, [true, 1, '1', 'S'], true);
    }

    private static function situacao($c): string
    {
        $texto = ($c->ativa ?? 'S') === 'N' ? 'Inativa' : 'Ativa';
        return self::openFinance($c) ? $texto . ' · Open Finance' : $texto;
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }
}
