<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Regras de contribuição previdenciária sobre a receita bruta
 * (TForm_RegrasContribPrev / TCad_RegraContribPrev do desktop, permissão 378): a alíquota da contribuição, no período
 * de vigência, para cada combinação de operação, emitente, destinatário, produtos, serviços e atividades (CNAE).
 * Os dados e as regras ficam na API /regra_contribprev.
 */
class Social_security_rules extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Legislações > Federais > 378 - Regras Contribuição Previdenciária s/Receita Bruta
    private const PERMISSAO_CONSULTAR = '378.01';
    private const PERMISSAO_NOVA = '378.02';
    private const PERMISSAO_ALTERAR = '378.03';
    private const PERMISSAO_RELATORIOS = '378.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['prioridade', 'codigo', 'descricao', 'aliquota', 'inicio', 'produtos', 'servicos'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Regras de contribuição previdenciária',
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
            return redirect()->to(base_url('general/social_security_rules'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/social_security_rules') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/social_security_rules/index.js';
        return $this->tela('general/social_security_rules/index');
    }

    /** Nova (?copiar= parte de outra regra, como o "Copiar" do desktop). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/social_security_rules/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/social_security_rules/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/social_security_rules/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/social_security_rules/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/social_security_rules/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/social_security_rules/form');
    }

    /**
     * Exporta as regras com a busca, o filtro avançado e a ordem da grid (o "Relatórios" do desktop, 378.05, que lá
     * não fazia nada). GET general/social_security_rules/exportar/{csv|xlsx|pdf}?texto=&vigente=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $filtros = array_filter(['texto' => $g('texto'), 'vigente' => in_array($g('vigente'), ['S', 'N'], true) ? $g('vigente') : '', 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'regra_contribprev/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das regras de contribuição previdenciária agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-contribuicao-previdenciaria-' . date('Ymd-Hi');
        $titulo = 'Regras de contribuição previdenciária';
        $partes = ['Em ordem de prioridade' . ($ordem === 'prioridade' ? '' : ' (ordenado por ' . $ordem . ')')];
        if (isset($filtros['vigente'])) $partes[] = $filtros['vigente'] === 'S' ? 'Só as vigentes hoje' : 'Só as fora da vigência';
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Prior.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'Alíquota', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Vigência', 'largura' => '14%'],
                ['titulo' => 'Condições', 'largura' => '19%'], ['titulo' => 'Produtos', 'largura' => '10%'], ['titulo' => 'Serviços', 'largura' => '9%'], ['titulo' => 'CNAE', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->prioridade, $r->codigo, (string) $r->descricao, $r->aliquota->texto, $r->vigencia->texto, $r->condicoes,
                $r->produtos->texto, $r->servicos->texto, $r->atividades->texto,
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('regras_contribprev', explode(',', $colunas), $dados->data, $colunasTexto, [
                'prioridade' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->prioridade, false]],
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'aliquota' => fn($c) => [['Alíquota (%)', fn($r) => (float) $r->aliquota->valor, false]],
                'vigencia' => fn($c) => [['Início', fn($r) => (string) $r->vigencia->inicio, false], ['Término', fn($r) => (string) $r->vigencia->termino, false]],
                'condicoes' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->condicoes, false]],
                'aplicacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado}->texto ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Prioridade', 'Código', 'Descrição', 'Alíquota (%)', 'Início', 'Término', 'Condições', 'Emitente', 'Destinatário', 'Produtos', 'Serviços', 'CNAE']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->prioridade, $r->codigo, (string) $r->descricao, (float) $r->aliquota->valor, $r->vigencia->inicio, $r->vigencia->termino, $r->condicoes,
                $r->texto_emitente, $r->texto_destinatario, $r->produtos->texto, $r->servicos->texto, $r->atividades->texto];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
