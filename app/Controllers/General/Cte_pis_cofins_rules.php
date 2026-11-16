<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Regras de PIS/COFINS do CT-e (TFRMConsultaRegraPISCOFINSCTe / TFrmCadastroRegraPISCOFINSCTe do
 * desktop, permissão 713): as alíquotas de PIS e de COFINS do conhecimento de transporte, pela empresa, pelas condições
 * do emitente e do destinatário e pela UF de fim da prestação.
 * Os dados e as regras ficam na API /regra_pis_cofins_cte.
 */
class Cte_pis_cofins_rules extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Legislações > Federais > 713 - Regras de PIS/COFINS do CT-e
    private const PERMISSAO_CONSULTAR = '713.01';
    private const PERMISSAO_NOVA = '713.02';
    private const PERMISSAO_ALTERAR = '713.03';
    private const PERMISSAO_RELATORIOS = '713.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo', 'descricao', 'aliquota_pis', 'empresa'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Regras de PIS/COFINS do CT-e',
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
            return redirect()->to(base_url('general/cte_pis_cofins_rules'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/cte_pis_cofins_rules') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/cte_pis_cofins_rules/index.js';
        return $this->tela('general/cte_pis_cofins_rules/index');
    }

    /** Nova (?copiar= parte de outra regra). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cte_pis_cofins_rules/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/cte_pis_cofins_rules/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cte_pis_cofins_rules/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/cte_pis_cofins_rules/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cte_pis_cofins_rules/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/cte_pis_cofins_rules/form');
    }

    /**
     * Exporta as regras com a busca, o filtro avançado e a ordem da grid (o "Imprimir" do desktop, que lá não fazia nada).
     * GET general/cte_pis_cofins_rules/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && (in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true)) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'regra_pis_cofins_cte/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das regras de PIS/COFINS do CT-e agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-pis-cofins-cte-' . date('Ymd-Hi');
        $titulo = 'Regras de PIS/COFINS do CT-e';
        $aba = 'Regras de PIS-COFINS do CT-e'; // a aba da planilha não aceita "/"
        $partes = ['Ordenado por ' . $ordem . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $ufs = fn($lista) => implode(', ', $lista ?? []);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'PIS / COFINS', 'largura' => '16%'],
                ['titulo' => 'Condições', 'largura' => '25%'], ['titulo' => 'UF de fim', 'largura' => '12%'], ['titulo' => 'Empresa', 'largura' => '10%'], ['titulo' => 'Uso', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, (string) $r->descricao, $r->aliquotas->texto, $r->condicoes, $r->texto_ufs, $r->texto_empresa, $r->uso->texto,
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('regras_pis_cofins_cte', explode(',', $colunas), $dados->data, $colunasTexto, [
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'aliquotas' => fn($c) => [['PIS (%)', fn($r) => (float) $r->aliquotas->pis, false], ['COFINS (%)', fn($r) => (float) $r->aliquotas->cofins, false]],
                'condicoes' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->condicoes, false]],
                'uso' => fn($c) => [['Conhecimentos', fn($r) => (int) $r->uso->qtd, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $aba, $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Código', 'Descrição', 'PIS (%)', 'COFINS (%)', 'Emitente', 'Destinatário', 'UFs de fim', 'Empresa', 'Conhecimentos']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, (float) $r->aliquotas->pis, (float) $r->aliquotas->cofins, $r->texto_emitente, $r->texto_destinatario,
                $ufs($r->ufs_destino), $r->texto_empresa, (int) $r->uso->qtd];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $aba, $linhas, $descricao, [], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
