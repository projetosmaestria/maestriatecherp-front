<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Redes e bandeiras de cartão (SAX desktop: FINANCEIRO/forms_cadastro/
 * uFrmCadastroBandeiraCartao.pas). Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS
 * na API (/cartao_bandeira), que confere as permissões de novo.
 */
class Card_brands extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 1025 - Redes e bandeiras de cartão
    private const PERMISSAO_CONSULTAR = '1025.01';
    private const PERMISSAO_NOVO = '1025.02';
    private const PERMISSAO_ALTERAR = '1025.03';
    private const PERMISSAO_EXCLUIR = '1025.04';
    private const PERMISSAO_RELATORIOS = '1025.05';

    private const ORDENACOES = ['codigo', 'nome', 'rede', 'tipo', 'cartoes'];
    private const TIPOS = ['01' => 'Débito', '02' => 'Crédito', '03' => 'Voucher', '06' => 'PIX/QR Code'];
    private const TELA = 'financial/card_brands';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Redes e bandeiras de cartão",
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
        $this->scripts_m[] = '/dist/js/financial/card_brands/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/card_brands/index');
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
     * Exporta as bandeiras com os mesmos filtros e ordem da listagem.
     * GET financial/card_brands/exportar/{csv|xlsx|pdf}?texto=&rede=&rede_texto=&tipo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $tipo = (string) $this->request->getGet('tipo');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'rede'     => preg_match('/^\d+$/', (string) $this->request->getGet('rede')) ? (string) $this->request->getGet('rede') : '',
            'rede_texto' => trim((string) $this->request->getGet('rede_texto')),
            'tipo'     => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'cartao_bandeira/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'rede' => $filtros['rede'], 'tipo' => $filtros['tipo'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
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
        // Banco da empresa sem as tabelas de redes e bandeiras (script de atualização não aplicado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa ainda não tem o cadastro de redes e bandeiras de cartão.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de bandeiras de cartão agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'bandeiras-cartao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $rede = fn($b) => (string) $b->rede !== '' ? (string) $b->rede : '(sem rede)';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Bandeira', 'largura' => '40%'],
                ['titulo' => 'Tipo', 'largura' => '16%'],
                ['titulo' => 'Rede', 'largura' => '24%'],
                ['titulo' => 'Cartões', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($b) => [$b->codigo, $b->nome, $b->tipo_descricao, $rede($b), (int) $b->cartoes], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de bandeiras de cartão', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('bandeiras_cartao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'      => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($b) => (int) $b->codigo, false]],
                'bandeira'    => fn($c) => [['Bandeira', fn($b) => (string) $b->nome, false]],
                'rede'        => fn($c) => [['Rede', $rede, false]],
                'tipo_cartao' => fn($c) => [['Tipo', fn($b) => (string) $b->tipo_descricao, false]],
                'contagem'    => fn($c) => [[$c->rotulo === 'Cartões' ? 'Cartões vinculados' : $c->rotulo, fn($b) => (int) ($b->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Bandeiras de cartão', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Bandeira', 'Tipo', 'Rede', 'Cartões vinculados']];
        foreach ($dados->data as $b) {
            $linhas[] = [$b->codigo, $b->nome, $b->tipo_descricao, $rede($b), (int) $b->cartoes];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Bandeiras de cartão', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['rede'] !== '') {
            $partes[] = 'Rede: ' . ($filtros['rede'] === '0' ? '(sem rede)' : ($filtros['rede_texto'] !== '' ? $filtros['rede_texto'] : $filtros['rede']));
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as bandeiras';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/card_brands/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/card_brands/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
