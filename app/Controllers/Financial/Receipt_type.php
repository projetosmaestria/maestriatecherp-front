<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Receipt_type extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 101 - Tipos de pagamento/recebimento
    private const PERMISSAO_CONSULTAR = '101.01';
    private const PERMISSAO_NOVO = '101.02';
    private const PERMISSAO_ALTERAR = '101.03';
    private const PERMISSAO_EXCLUIR = '101.04';
    private const PERMISSAO_RELATORIOS = '101.05';

    private const ORDENACOES = ['codigo', 'nome', 'nome_filial', 'nome_conta', 'juros', 'multa', 'ativo'];
    private const ESPECIES = ['dinheiro' => 'Dinheiro', 'cheque' => 'Cheque', 'cartao' => 'Cartão', 'cobranca' => 'Cobrança'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Tipos de pagamento/recebimento",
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
            return redirect()->to(base_url('financial/receipt_type'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'financial/receipt_type') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/receipt_type/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        $this->context['filiais'] = $this->filiais();
        return $this->tela('financial/receipt_type/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/receipt_type/create.js';
        return $this->tela('financial/receipt_type/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/receipt_type/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/receipt_type/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/receipt_type/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/receipt_type/form');
    }

    /**
     * Exporta os tipos de pagamento/recebimento com os mesmos filtros e ordem da listagem.
     * GET financial/receipt_type/exportar/{csv|xlsx|pdf}?texto=&ativo=&filial_id=&especie=&ordem=&direcao=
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
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        $especie = array_key_exists($g('especie'), self::ESPECIES) ? $g('especie') : '';
        $filial = ctype_digit($g('filial_id')) ? $g('filial_id') : '';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'tipo_recebimento/', [
            'http_errors' => false,
            'query' => array_filter(['avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $g('texto'), 'ativo' => $ativo, 'especie' => $especie, 'filial_id' => $filial,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de tipos de pagamento/recebimento agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tipos-pagamento-recebimento-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($filial !== '') {
            $nomeFilial = $this->filiais()[$filial] ?? '';
            $partes[] = 'Filial: ' . $filial . ($nomeFilial !== '' ? ' - ' . $nomeFilial : '');
        }
        if ($especie !== '') {
            $partes[] = 'Espécie: ' . self::ESPECIES[$especie];
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);

        $especies = function ($r) {
            $lista = [];
            foreach (self::ESPECIES as $campo => $nome) {
                if (($r->$campo ?? 'N') === 'S') {
                    $lista[] = $nome;
                }
            }
            return implode(', ', $lista);
        };
        $percentual = fn($v) => number_format((float) $v, 4, ',', '.') . '%';
        $filialTexto = fn($r) => $r->filial . (!empty($r->nome_filial) ? ' - ' . $r->nome_filial : '');
        $contaTexto = fn($r) => $r->conta ? $r->conta . (!empty($r->nome_conta) ? ' - ' . $r->nome_conta : '') : '';
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Tipo', 'largura' => '25%'],
                ['titulo' => 'Filial', 'largura' => '15%'],
                ['titulo' => 'Conta movimento', 'largura' => '22%'],
                ['titulo' => 'Espécie', 'largura' => '11%'],
                ['titulo' => 'Juros/dia', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Multa', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '5%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, $r->nome, $filialTexto($r), $contaTexto($r), $especies($r), $percentual($r->juros), $percentual($r->multa), $situacao($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de tipos de pagamento/recebimento', $colunas, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tipos_recebimento', explode(',', $colunas), $dados->data, $colunasTexto, [
                'tipo'        => fn($c) => [['Tipo', fn($r) => $r->nome, false], ['Filial', $filialTexto, false]],
                'especie'     => fn($c) => [['Espécie', $especies, false]],
                'juros_multa' => fn($c) => [['% juros ao dia', fn($r) => (float) $r->juros, false], ['% multa', fn($r) => (float) $r->multa, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tipos de pagto e receb', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Tipo', 'Filial', 'Conta movimento', 'Espécie', '% juros ao dia', '% multa', 'Dias para multa', 'Forma na NF-e', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, $r->nome, $filialTexto($r), $contaTexto($r), $especies($r),
                (float) $r->juros, (float) $r->multa, (int) ($r->dias_multa ?? 0), trim((string) ($r->tipo_recebimento_xml ?? '')), $situacao($r),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tipos de pagto e receb', $linhas, $descricaoFiltros, [9], 'C2');
    }

    // Filiais para o filtro da listagem: [código => nome reduzido]
    private function filiais(): array
    {
        $resposta = $this->curl->request('GET', 'empresa/', [
            'http_errors' => false,
            'query' => ['limit' => -1, 'ordem' => json_encode([['campo' => 'codigo', 'ordem' => 'asc']])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $filiais = [];
        foreach (($dados->data ?? []) as $e) {
            $filiais[(string) $e->codigo] = $e->nome_reduz ?? $e->nome_fantasia ?? $e->razao_social ?? '';
        }
        return $filiais;
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
