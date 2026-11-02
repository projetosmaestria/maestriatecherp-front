<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Formas de pagamento: listagem, cadastro (criar/editar/visualizar) com as taxas por tipo
 * de recebimento e exportação. Dados na API (/forma_pagamento, tabela cad_fpgt).
 */
class Payment_form extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > 004 - Formas de pagamento
    private const PERMISSAO_CONSULTAR = '004.01';
    private const PERMISSAO_NOVO = '004.02';
    private const PERMISSAO_ALTERAR = '004.03';
    private const PERMISSAO_EXCLUIR = '004.04';
    private const PERMISSAO_RELATORIOS = '004.05';

    private const ORDENACOES = ['codigo', 'descricao', 'num_parcelas', 'prazo_medio', 'acrescimo', 'desconto', 'ativo'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Formas de pagamento",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/payment_form'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/payment_form') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts_m[] = '/dist/js/financial/payment_form/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/payment_form/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/payment_form/create.js';
        return $this->tela('financial/payment_form/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/payment_form/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/payment_form/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/payment_form/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/payment_form/form');
    }

    /**
     * Exporta as formas de pagamento com os mesmos filtros e ordem da listagem.
     * GET financial/payment_form/exportar/{csv|xlsx|pdf}?texto=&ativo=&parcelamento=&site=&ordem=&direcao=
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

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'texto'        => $g('texto'),
            'ativo'        => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '',
            'parcelamento' => in_array($g('parcelamento'), ['V', 'P'], true) ? $g('parcelamento') : '',
            'site'         => in_array($g('site'), ['S', 'N'], true) ? $g('site') : '',
        ];
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'forma_pagamento/', [
            'http_errors' => false,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de formas de pagamento agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'formas-de-pagamento-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Forma de pagamento', 'largura' => '41%'],
                ['titulo' => 'Prazo médio', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Acréscimo', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Desconto', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Site', 'largura' => '8%'],
                ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($f) => [
                $f->codigo,
                ['texto' => $f->descricao, 'sub' => mb_strtolower(self::parcelamento($f)) === mb_strtolower(trim($f->descricao)) ? '' : self::parcelamento($f)],
                self::dias($f->prazo_medio ?? 0),
                self::percentual($f->acrescimo ?? 0),
                self::percentual($f->desconto ?? 0),
                ($f->site ?? '') === 'S' ? 'Sim' : 'Não',
                ($f->ativo ?? '') === 'N' ? 'Inativa' : 'Ativa',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de formas de pagamento', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [[
            'Código', 'Descrição', 'Parcelas', 'Dias até a 1ª parcela', 'Intervalo entre parcelas (dias)', 'Prazo médio (dias)',
            '% de acréscimo', '% de desconto', '% máximo de desconto adicional', 'Disponível no site', 'Código externo',
            'Situação', 'Data de cadastro',
        ]];
        foreach ($dados->data as $f) {
            $linhas[] = [
                $f->codigo,
                $f->descricao,
                (int) ($f->num_parcelas ?? 0),
                (int) ($f->dias_entrada ?? 0),
                (int) ($f->intervalo ?? 0),
                (float) ($f->prazo_medio ?? 0),
                (float) ($f->acrescimo ?? 0),
                (float) ($f->desconto ?? 0),
                (float) ($f->desc_maximo ?? 0),
                ($f->site ?? '') === 'S' ? 'Sim' : 'Não',
                $f->codigo_externo ?? '',
                ($f->ativo ?? '') === 'N' ? 'Inativa' : 'Ativa',
                self::data($f->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Formas de pagamento', $linhas, $descricaoFiltros, [11], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$f['ativo']] ?? 'Ativas e inativas'];
        if ($f['parcelamento'] !== '') $partes[] = $f['parcelamento'] === 'V' ? 'À vista' : 'Parceladas';
        if ($f['site'] !== '') $partes[] = $f['site'] === 'S' ? 'Disponíveis no site' : 'Fora do site';
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        return implode(' · ', $partes);
    }

    /** "3 parcelas · 1ª em 30 dias · a cada 30 dias" (o mesmo texto da listagem). */
    private static function parcelamento($f): string
    {
        $n = (int) ($f->num_parcelas ?? 0);
        $entrada = (int) ($f->dias_entrada ?? 0);
        $intervalo = (int) ($f->intervalo ?? 0);
        if ($n <= 0 || ($n === 1 && $entrada === 0)) {
            return 'À vista';
        }
        $partes = [$n === 1 ? '1 parcela' : $n . ' parcelas', $entrada === 0 ? '1ª à vista' : '1ª em ' . $entrada . ' dias'];
        if ($n > 1) $partes[] = 'a cada ' . $intervalo . ' dias';
        return implode(' · ', $partes);
    }

    private static function dias($valor): string
    {
        $v = (float) $valor;
        return number_format($v, fmod($v, 1) ? 1 : 0, ',', '.') . ' dias';
    }

    private static function percentual($valor): string
    {
        $v = (float) $valor;
        return $v ? number_format($v, 2, ',', '.') . '%' : '—';
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
