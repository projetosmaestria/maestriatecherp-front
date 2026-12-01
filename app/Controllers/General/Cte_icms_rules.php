<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Tributações > Regras de ICMS do CT-e (TFRMConsultaRegraICMSCTe / TFrmCadastroRegraICMSCTe do
 * desktop, permissão 712): o CST, a alíquota, a incidência e o benefício fiscal do ICMS do conhecimento de transporte,
 * pela empresa, pelas UFs de início e de fim da prestação e pelo destinatário contribuinte.
 * Os dados e as regras ficam na API /regra_icms_cte.
 */
class Cte_icms_rules extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Legislações > Estaduais > 712 - Regras de ICMS do CT-e
    private const PERMISSAO_CONSULTAR = '712.01';
    private const PERMISSAO_NOVA = '712.02';
    private const PERMISSAO_ALTERAR = '712.03';
    private const PERMISSAO_RELATORIOS = '712.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo', 'descricao', 'aliquota', 'empresa', 'contribuinte'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Regras de ICMS do CT-e',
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
            return redirect()->to(base_url('general/cte_icms_rules'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/cte_icms_rules') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/cte_icms_rules/index.js';
        return $this->tela('general/cte_icms_rules/index');
    }

    /** Nova (?copiar= parte de outra regra). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cte_icms_rules/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/cte_icms_rules/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cte_icms_rules/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/cte_icms_rules/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/cte_icms_rules/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/cte_icms_rules/form');
    }

    /**
     * Exporta as regras com a busca, o filtro avançado e a ordem da grid (o "Imprimir" do desktop, que lá não fazia nada).
     * GET general/cte_icms_rules/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $resposta = $this->curl->request('GET', 'regra_icms_cte/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das regras de ICMS do CT-e agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-icms-cte-' . date('Ymd-Hi');
        $titulo = 'Regras de ICMS do CT-e';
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
                ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'CST / ICMS', 'largura' => '20%'],
                ['titulo' => 'Início → fim', 'largura' => '22%'], ['titulo' => 'Contribuinte', 'largura' => '9%'], ['titulo' => 'Empresa', 'largura' => '12%'], ['titulo' => 'Uso', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, (string) $r->descricao, ['texto' => $r->icms->rotulo, 'sub' => $r->icms->texto], $r->prestacao->origem . ' → ' . $r->prestacao->destino,
                $r->texto_contribuinte, $r->texto_empresa, $r->uso->texto,
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('regras_icms_cte', explode(',', $colunas), $dados->data, $colunasTexto, [
                'regra' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'icms' => fn($c) => [['CST', fn($r) => (string) $r->icms->cst, true], ['ICMS', fn($r) => (string) $r->icms->texto, false]],
                'prestacao' => fn($c) => [['UFs de início', fn($r) => $ufs($r->ufs_origem), false], ['UFs de fim', fn($r) => $ufs($r->ufs_destino), false]],
                'uso' => fn($c) => [['Conhecimentos', fn($r) => (int) $r->uso->qtd, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Código', 'Descrição', 'CST', 'ICMS', 'UFs de início', 'UFs de fim', 'Destinatário contribuinte', 'Empresa', 'Conhecimentos']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, $r->icms->cst, $r->icms->texto, $ufs($r->ufs_origem), $ufs($r->ufs_destino), $r->texto_contribuinte, $r->texto_empresa, (int) $r->uso->qtd];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, ['C'], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
