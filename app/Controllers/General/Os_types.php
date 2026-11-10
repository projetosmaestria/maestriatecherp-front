<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Tipos de OS (TForm_TiposOS / TCad_TipoOS do desktop, permissão 058): os tipos de
 * ordem de serviço, com "exigir laudo" e a lista de status que cada OS do tipo recebe. Os dados e as regras ficam na
 * API /tipo_os_cadastro.
 */
class Os_types extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > 058 - Tipos de O.S.
    private const PERMISSAO_CONSULTAR = '058.01';
    private const PERMISSAO_NOVO = '058.02';
    private const PERMISSAO_ALTERAR = '058.03';
    private const PERMISSAO_RELATORIOS = '058.05';
    private const ORDENACOES = ['codigo', 'descricao', 'qtd_os'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Tipos de OS',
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
            return redirect()->to(base_url('general/os_types'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/os_types') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/os_types/index.js';
        return $this->tela('general/os_types/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/os_types/create.js';
        return $this->tela('general/os_types/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/os_types/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/os_types/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/os_types/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/os_types/form');
    }

    /**
     * Exporta os tipos com a busca, o filtro avançado e a ordem da grid.
     * GET general/os_types/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'tipo_os_cadastro/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['colunas' => 'codigo,descricao,exigencias,qtd_status,qtd_os', 'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos tipos de OS agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tipos-os-' . date('Ymd-Hi');
        $partes = [];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os tipos de OS';
        $sn = fn($v) => $v === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '48%'],
                ['titulo' => 'Exige laudo', 'largura' => '12%'], ['titulo' => 'Exige status', 'largura' => '12%'],
                ['titulo' => 'Status', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'OS', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, (string) $r->descricao, $sn($r->exigir_laudo), $sn($r->exigir_status),
                (int) ($r->col_qtd_status ?? 0), number_format((float) ($r->col_qtd_os ?? 0), 0, ',', '.')], $dados->data);
            return $exportacao->pdf($arquivo, 'Tipos de OS', $colunasPdf, $linhas, $descricao, 'portrait');
        }
        $linhas = [['Código', 'Descrição', 'Exige laudo', 'Exige status', 'Status na lista', 'OS']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, $sn($r->exigir_laudo), $sn($r->exigir_status), (int) ($r->col_qtd_status ?? 0), (int) ($r->col_qtd_os ?? 0)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Tipos de OS', $linhas, $descricao, [], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
