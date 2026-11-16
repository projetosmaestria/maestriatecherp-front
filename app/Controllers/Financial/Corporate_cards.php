<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cartões corporativos > Cartões: cadastro do cartão de crédito da empresa (a pagar) e dos portadores
 * (titular e adicionais). Os dados vêm da API /cartao_corporativo.
 */
class Corporate_cards extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Pagamentos > 1035 - Cartões corporativos
    private const PERMISSAO_CONSULTAR = '1035.01';
    private const PERMISSAO_NOVO = '1035.02';
    private const PERMISSAO_ALTERAR = '1035.03';
    private const PERMISSAO_EXCLUIR = '1035.04';
    private const PERMISSAO_RELATORIOS = '1035.05';

    private const ORDENACOES = ['codigo', 'descricao', 'empresa', 'emissor', 'limite', 'usado', 'disponivel', 'fatura_aberta', 'portadores', 'ativo', 'bandeira'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cartões corporativos',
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
            return redirect()->to(base_url('financial/corporate_cards'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/corporate_cards') === false ? $anterior : base_url('modulos'));
    }

    private function select2(): void
    {
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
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
        $this->select2();
        $this->scripts_m[] = '/dist/js/financial/corporate_cards/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/corporate_cards/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->select2();
        $this->scripts_m[] = '/dist/js/financial/corporate_cards/create.js';
        return $this->tela('financial/corporate_cards/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->select2();
        $this->scripts_m[] = '/dist/js/financial/corporate_cards/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/corporate_cards/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->select2();
        $this->scripts_m[] = '/dist/js/financial/corporate_cards/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/corporate_cards/form');
    }

    /**
     * Exporta os cartões com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET financial/corporate_cards/exportar/{csv|xlsx|pdf}?texto=&filial=&filial_texto=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * Planilha e CSV seguem as colunas escolhidas na grid; o PDF tem o layout próprio do relatório.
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
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'filial' => ctype_digit($g('filial')) ? $g('filial') : '',
            'ativo' => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        $consulta = $formato === 'pdf' ? 'codigo,descricao,empresa,emissor,limite,usado,disponivel,ciclo,fatura_aberta,portadores,situacao' : $colunas;
        $resposta = $this->curl->request('GET', 'cartao_corporativo/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos cartões corporativos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cartoes-corporativos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('filial_texto'), $g('avancado_texto'));
        $cartao = fn($r) => trim(($r->descricao ?? '') . (!empty($r->final) ? ' (final ' . $r->final . ')' : ''));
        $ciclo = fn($r) => 'Fecha dia ' . (int) ($r->dia_fechamento ?? 0) . ', vence dia ' . (int) ($r->dia_vencimento ?? 0);
        $real = fn($v) => number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cartão', 'largura' => '25%'],
                ['titulo' => 'Emissor / empresa', 'largura' => '20%'],
                ['titulo' => 'Ciclo', 'largura' => '13%'],
                ['titulo' => 'Limite', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Usado', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Disponível', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => $cartao($r), 'sub' => trim(($r->bandeira ?? '') . ' · ' . (int) ($r->portadores ?? 0) . ' portador(es)', ' ·')],
                ['texto' => (string) ($r->emissor_nome ?? ''), 'sub' => (string) ($r->empresa_nome ?? '')],
                $ciclo($r), $real($r->limite ?? 0), $real($r->usado ?? 0), $real($r->disponivel ?? 0),
                ['texto' => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo', 'cor' => ($r->ativo ?? 'S') === 'N' ? '#6c757d' : '#28a745'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Cartões corporativos', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cartoes_corporativos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cartao' => fn($c) => [['Cód.', fn($r) => (int) $r->id, false], [$c->rotulo, $cartao, false], ['Bandeira', fn($r) => (string) ($r->bandeira ?? ''), false]],
                'disponivel' => fn($c) => [[$c->rotulo, fn($r) => (float) ($r->disponivel ?? 0), false]],
                'ciclo' => fn($c) => [['Dia de fechamento', fn($r) => (int) ($r->dia_fechamento ?? 0), false], ['Dia de vencimento', fn($r) => (int) ($r->dia_vencimento ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Cartões corporativos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Cartão', 'Bandeira', 'Empresa', 'Emissor', 'Limite', 'Usado', 'Disponível', 'Dia de fechamento', 'Dia de vencimento', 'Fatura aberta', 'Portadores', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, $cartao($r), (string) ($r->bandeira ?? ''), (string) ($r->empresa_nome ?? ''), (string) ($r->emissor_nome ?? ''),
                (float) ($r->limite ?? 0), (float) ($r->usado ?? 0), (float) ($r->disponivel ?? 0), (int) ($r->dia_fechamento ?? 0), (int) ($r->dia_vencimento ?? 0),
                (float) ($r->fatura_aberta ?? 0), (int) ($r->portadores ?? 0), ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo'];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cartões corporativos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $f, string $filialTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['filial'])) $partes[] = 'Empresa: ' . ($filialTexto !== '' ? $filialTexto : $f['filial']);
        if (isset($f['ativo'])) $partes[] = $f['ativo'] === 'S' ? 'Ativos' : 'Inativos';
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os cartões';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
