<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cartões corporativos > Compras: compras no cartão de crédito da empresa (à vista ou parceladas), cada
 * parcela um título do contas a pagar na fatura certa pelo dia de fechamento, com os comprovantes (prestação de contas).
 * Os dados vêm da API /cartao_corporativo/compras. Sem a função 1035.10 o usuário vê e lança só as compras dele.
 */
class Corporate_card_purchases extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Pagamentos > 1035 - Cartões corporativos
    private const PERMISSAO_CONSULTAR = '1035.01';
    private const PERMISSAO_EXCLUIR = '1035.04';
    private const PERMISSAO_RELATORIOS = '1035.05';
    private const PERMISSAO_COMPRAS = '1035.06';

    private const ORDENACOES = ['codigo', 'data', 'descricao', 'cartao', 'portador', 'valor', 'parcelas', 'primeira_fatura', 'comprovante', 'situacao', 'origem'];
    private const SITUACOES = ['aberta' => 'Em fatura aberta', 'fechada' => 'Em fatura fechada', 'paga' => 'Paga'];
    private const ORIGENS = ['M' => 'Lançada na tela', 'N' => 'Nota de entrada / título', 'A' => 'Arquivo da fatura'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Compras no cartão corporativo',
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
            return redirect()->to(base_url('financial/corporate_card_purchases'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/corporate_card_purchases') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/corporate_card_purchases/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/corporate_card_purchases/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_COMPRAS)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/corporate_card_purchases/create.js';
        // Lançar compra a partir de um cartão (Mais ações da tela de Cartões): o cartão já vem escolhido
        $this->context['cartao'] = (int) $this->request->getGet('cartao');
        return $this->tela('financial/corporate_card_purchases/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_COMPRAS)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/corporate_card_purchases/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/corporate_card_purchases/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/corporate_card_purchases/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/corporate_card_purchases/form');
    }

    /**
     * Abre o comprovante da compra no navegador (o arquivo fica no banco; a API confere a permissão, a empresa e o
     * portador). GET financial/corporate_card_purchases/comprovante/{compra}/{anexo}
     */
    public function comprovante($compra, $anexo)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'cartao_corporativo/compras/' . (int) $compra . '/comprovantes/' . (int) $anexo, ['http_errors' => false]);
        if ($resposta->getStatusCode() !== 200) {
            $dados = json_decode((string) $resposta->getBody());
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 404)
                ->setBody(strip_tags($dados->message ?? 'Comprovante não encontrado.'));
        }
        $tipo = $resposta->getHeaderLine('Content-Type') ?: 'application/octet-stream';
        $nome = $resposta->getHeaderLine('Content-Disposition') ?: 'inline; filename="comprovante"';
        return $this->response->setHeader('Content-Type', $tipo)->setHeader('Content-Disposition', $nome)
            ->setHeader('Cache-Control', 'private, no-store')->setBody((string) $resposta->getBody());
    }

    /**
     * Exporta as compras com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET financial/corporate_card_purchases/exportar/{csv|xlsx|pdf}?texto=&cartao=&cartao_texto=&data_inicial=&data_final=&situacao=
     *     &comprovante=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'data';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'cartao' => ctype_digit($g('cartao')) ? $g('cartao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'comprovante' => in_array($g('comprovante'), ['S', 'N'], true) ? $g('comprovante') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        $consulta = $formato === 'pdf' ? 'data,descricao,cartao,portador,valor,parcelas,primeira_fatura,comprovante,situacao' : $colunas;
        $resposta = $this->curl->request('GET', 'cartao_corporativo/compras', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $consulta]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das compras agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'compras-cartao-corporativo-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('cartao_texto'), $g('avancado_texto'), !empty($dados->restrito_ao_portador));
        $competencia = fn($c) => $c ? substr($c, 5, 2) . '/' . substr($c, 0, 4) : '';
        $situacao = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? '';
        $parcelas = fn($r) => (int) ($r->parcelas ?? 1) > 1 ? ((int) $r->parcelas) . 'x' : 'À vista';
        $comprovante = fn($r) => (int) ($r->comprovantes ?? 0) > 0 ? 'Sim (' . (int) $r->comprovantes . ')' : 'Não';

        if ($formato === 'pdf') {
            $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '9%'],
                ['titulo' => 'Compra / loja', 'largura' => '33%'],
                ['titulo' => 'Cartão / portador', 'largura' => '20%'],
                ['titulo' => 'Parcelas', 'largura' => '8%'],
                ['titulo' => 'Fatura', 'largura' => '8%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Valor', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                self::data($r->data ?? null),
                ['texto' => (string) ($r->descricao ?? ''), 'sub' => trim(($r->loja ?? '') . ' · ' . $comprovante($r) . ' comprovante', ' ·')],
                ['texto' => (string) ($r->cartao_nome ?? ''), 'sub' => (string) ($r->portador_nome ?? 'Sem portador')],
                $parcelas($r), $competencia($r->primeira_fatura ?? ''), $situacao($r), $moeda($r->valor ?? 0),
            ], $dados->data);
            $linhas[] = ['', ['texto' => 'Total', 'sub' => count($dados->data) . ' compra(s)'], '', '', '', '', $moeda($dados->soma ?? 0)];
            return $exportacao->pdf($arquivo, 'Compras no cartão corporativo', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cartoes_corporativos_compras', explode(',', $colunas), $dados->data, $colunasTexto, [
                'compra' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->descricao ?? ''), false], ['Loja', fn($r) => (string) ($r->loja ?? ''), false]],
                'parcelas' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->parcelas ?? 1), false]],
                'competencia' => fn($c) => [[$c->rotulo, fn($r) => $competencia($r->primeira_fatura ?? ''), true]],
                'comprovante' => fn($c) => [[$c->rotulo, $comprovante, false]],
                'situacao_compra' => fn($c) => [[$c->rotulo, $situacao, false]],
                'origem' => fn($c) => [[$c->rotulo, fn($r) => self::ORIGENS[$r->origem ?? ''] ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Compras no cartão corporativo', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Data', 'Compra', 'Loja', 'Cartão', 'Portador', 'Valor', 'Parcelas', 'Fatura', 'Comprovante', 'Situação', 'Origem']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, self::data($r->data ?? null), (string) ($r->descricao ?? ''), (string) ($r->loja ?? ''), (string) ($r->cartao_nome ?? ''),
                (string) ($r->portador_nome ?? ''), (float) ($r->valor ?? 0), (int) ($r->parcelas ?? 1), $competencia($r->primeira_fatura ?? ''), $comprovante($r),
                $situacao($r), self::ORIGENS[$r->origem ?? ''] ?? ''];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Compras no cartão corporativo', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $f, string $cartaoTexto, string $avancadoTexto, bool $restrito): string
    {
        $partes = [];
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Compras de ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['cartao'])) $partes[] = 'Cartão: ' . ($cartaoTexto !== '' ? $cartaoTexto : $f['cartao']);
        if (isset($f['situacao'])) $partes[] = self::SITUACOES[$f['situacao']];
        if (isset($f['comprovante'])) $partes[] = $f['comprovante'] === 'S' ? 'Com comprovante' : 'Sem comprovante';
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        if ($restrito) $partes[] = 'Só as compras do usuário (portador)';
        return $partes ? implode(' · ', $partes) : 'Todas as compras';
    }

    // Datas "0000-00-00" ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
