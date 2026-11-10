<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Localidades (TForm_Localidades / TCad_Localidade do desktop, permissão 369): os
 * municípios com o código IBGE usado nos endereços, nas notas e nas regras de ISS, mais a conferência com a lista
 * oficial do IBGE. Os dados e as regras ficam na API /localidade.
 */
class Localities extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > 369 - Localidades
    private const PERMISSAO_CONSULTAR = '369.01';
    private const PERMISSAO_NOVA = '369.02';
    private const PERMISSAO_ALTERAR = '369.03';
    private const PERMISSAO_RELATORIOS = '369.05';
    private const ORDENACOES = ['nome', 'uf', 'ibge', 'localidade', 'distancia_km', 'id'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Localidades',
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
            return redirect()->to(base_url('general/localities'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/localities') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/localities/index.js';
        return $this->tela('general/localities/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/localities/create.js';
        $this->context['uf'] = strtoupper(preg_replace('/[^a-z]/i', '', (string) $this->request->getGet('uf')));
        return $this->tela('general/localities/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/localities/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/localities/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/localities/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/localities/form');
    }

    /**
     * Exporta as localidades com o estado, a busca, o filtro avançado e a ordem da grid.
     * GET general/localities/exportar/{csv|xlsx|pdf}?uf=&texto=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['uf' => preg_replace('/[^A-Z]/', '', strtoupper($g('uf'))), 'texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'localidade/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das localidades agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'localidades-' . date('Ymd-Hi');
        $partes = [isset($filtros['uf']) ? 'Estado: ' . $filtros['uf'] : 'Todos os estados'];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $km = fn($r) => $r->distancia_km === null ? '' : number_format((float) $r->distancia_km, 2, ',', '.');
        $tipo = fn($r) => $r->localidade === 'CAPITAL' ? 'Capital' : 'Interior';

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            $colunasPdf = [
                ['titulo' => 'Nome', 'largura' => '46%'], ['titulo' => 'Estado', 'largura' => '10%'], ['titulo' => 'Código IBGE', 'largura' => '16%'],
                ['titulo' => 'Capital / interior', 'largura' => '14%'], ['titulo' => 'Distância (km)', 'largura' => '14%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [(string) $r->nome, (string) $r->uf, (string) $r->ibge, $tipo($r), $km($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Localidades', $colunasPdf, $linhas, $descricao, 'portrait');
        }
        $linhas = [['Nome', 'Estado', 'Código IBGE', 'Capital / interior', 'Distância (km)']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->nome, (string) $r->uf, (string) $r->ibge, $tipo($r), $r->distancia_km === null ? '' : (float) $r->distancia_km];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Localidades', $linhas, $descricao, ['C'], 'B2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
