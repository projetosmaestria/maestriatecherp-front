<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Regras de CFOP (TForm_RegrasCFOP / TCad_RegraCFOP do desktop, permissão 036):
 * o CFOP que cada combinação de operação (entrada/saída, domínio, ST), emitente, destinatário, produtos e serviços
 * recebe. As transações listam as regras (CFOP01 a CFOP08) e o cálculo escolhe a que se aplica.
 * Os dados e as regras ficam na API /regra_cfop.
 */
class Cfop_rules extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Legislações > Federais > 036 - Regras de aplicação de CFOPs
    private const PERMISSAO_CONSULTAR = '036.01';
    private const PERMISSAO_NOVA = '036.02';
    private const PERMISSAO_ALTERAR = '036.03';
    private const PERMISSAO_RELATORIOS = '036.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['prioridade', 'codigo', 'cfop', 'descricao', 'produtos', 'servicos', 'transacoes', 'ativo'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Regras de CFOP',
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
            return redirect()->to(base_url('general/cfop_rules'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/cfop_rules') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/general/cfop_rules/index.js';
        return $this->tela('general/cfop_rules/index');
    }

    /** Nova (?copiar= parte de outra regra). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cfop_rules/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/cfop_rules/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cfop_rules/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/cfop_rules/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cfop_rules/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/cfop_rules/form');
    }

    /**
     * Exporta as regras com a busca, o filtro avançado e a ordem da grid (o "Relatórios" do desktop, 036.05).
     * GET general/cfop_rules/exportar/{csv|xlsx|pdf}?texto=&ent_sai=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && (in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true)) ? $g('ordem') : 'prioridade';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'ent_sai' => in_array($g('ent_sai'), ['E', 'S'], true) ? $g('ent_sai') : '', 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'regra_cfop/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das regras de CFOP agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-cfop-' . date('Ymd-Hi');
        $partes = ['Em ordem de prioridade' . ($ordem === 'prioridade' ? '' : ' (ordenado por ' . $ordem . ')')];
        if (isset($filtros['ent_sai'])) $partes[] = $filtros['ent_sai'] === 'E' ? 'Só entradas' : 'Só saídas';
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $cfop = fn($r) => $r->cfop->rotulo . ' ' . $r->cfop->sufixo;
        $gerados = fn($r) => implode(', ', $r->cfop->gerados ?? []);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Prior.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'CFOP', 'largura' => '12%'], ['titulo' => 'Descrição', 'largura' => '26%'], ['titulo' => 'Condições', 'largura' => '16%'],
                ['titulo' => 'Produtos', 'largura' => '12%'], ['titulo' => 'Serviços', 'largura' => '10%'], ['titulo' => 'Transações', 'largura' => '8%'],
                ['titulo' => 'Situação', 'largura' => '6%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->prioridade, $r->codigo, ['texto' => $cfop($r), 'sub' => $gerados($r)], (string) $r->descricao, $r->condicoes,
                $r->produtos->texto, $r->servicos->texto, $r->transacoes->texto, $r->situacao->texto,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Regras de CFOP', $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('regras_cfop', explode(',', $colunas), $dados->data, $colunasTexto, [
                'prioridade' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->prioridade, false]],
                'cfop' => fn($c) => [['Entrada/saída', fn($r) => (string) $r->cfop->rotulo, false], ['CFOP', fn($r) => (string) $r->cfop->sufixo, true], ['CFOPs gerados', $gerados, false]],
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'condicoes' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->condicoes, false]],
                'aplicacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado}->texto ?? ''), false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao->texto, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Regras de CFOP', $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Prioridade', 'Código', 'Entrada/saída', 'CFOP', 'CFOPs gerados', 'Descrição', 'Condições', 'Emitente', 'Destinatário', 'Produtos', 'Serviços', 'Transações', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->prioridade, $r->codigo, $r->cfop->rotulo, $r->cfop->sufixo, $gerados($r), (string) $r->descricao, $r->condicoes, $r->texto_emitente,
                $r->texto_destinatario, $r->produtos->texto, $r->servicos->texto, $r->transacoes->texto, $r->situacao->texto];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Regras de CFOP', $linhas, $descricao, ['D'], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
