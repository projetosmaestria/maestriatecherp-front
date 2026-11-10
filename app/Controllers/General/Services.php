<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Serviços > Cadastro (TForm_Servicos / TCad_Servicos do desktop). Permissões do desktop
 * (013 - Serviços - Cadastro): 01 Consultar, 02 Novo, 03 Alterar, 04 Excluir, 05 Relatórios (a exportação, que
 * substitui o Relatório de serviços), 06 Clientes que compraram e 07 Fornecedores. Os dados e as regras ficam na API
 * /servico_cadastro.
 */
class Services extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > Serviços > 013 - Cadastro
    private const PERMISSAO_CONSULTAR = '013.01';
    private const PERMISSAO_NOVO = '013.02';
    private const PERMISSAO_ALTERAR = '013.03';
    private const PERMISSAO_RELATORIOS = '013.05';
    private const ORDENACOES = ['codigo', 'descricao', 'grupo', 'valor', 'ativo', 'outro_codigo'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Serviços',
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
            return redirect()->to(base_url('general/services'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/services') === false ? $anterior : base_url('modulos'));
    }

    private function comSelect2()
    {
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
    }

    public function index()
    {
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
        $this->comSelect2();
        $this->scripts_m[] = '/dist/js/general/services/index.js';
        return $this->tela('general/services/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    private function formulario(string $modo, $id = null)
    {
        $this->comSelect2();
        $this->scripts_m[] = "/dist/js/general/services/{$modo}.js";
        $this->context['id'] = $id;
        return $this->tela('general/services/form');
    }

    /**
     * Exporta os serviços com a busca, a situação, o grupo, o filtro avançado e a ordem da grid. O PDF pode sair
     * agrupado por grupo, como o Relatório de serviços do desktop.
     * GET general/services/exportar/{csv|xlsx|pdf}?texto=&ativo=&grupo=&avancado=&avancado_texto=&ordem=&direcao=&agrupar=1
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
        $agrupar = $formato === 'pdf' && $g('agrupar') === '1';
        $filtros = array_filter(['texto' => $g('texto'), 'ativo' => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '', 'grupo' => $g('grupo'), 'avancado' => $g('avancado')], fn($v) => $v !== '');
        $ordemApi = $agrupar ? [['campo' => 'grupo', 'ordem' => 'asc'], ['campo' => $ordem, 'ordem' => $direcao]] : [['campo' => $ordem, 'ordem' => $direcao]];

        $resposta = $this->curl->request('GET', 'servico_cadastro/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge($filtros, ['colunas' => 'codigo,descricao', 'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([$ordemApi[0]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos serviços agora. Volte e tente novamente.');
        }
        $lista = $dados->data;
        if ($agrupar) {
            // Agrupado: grupo e, dentro dele, a ordem escolhida na grid
            usort($lista, fn($a, $b) => strcmp((string) $a->grupo_nome, (string) $b->grupo_nome) ?: ($ordem === 'codigo' ? $a->codigo <=> $b->codigo : strcmp((string) $a->descricao, (string) $b->descricao)));
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'servicos-' . date('Ymd-Hi');
        $partes = [['S' => 'Só os ativos', 'N' => 'Só os inativos'][$filtros['ativo'] ?? ''] ?? 'Ativos e inativos'];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['grupo'])) $partes[] = 'Grupo: ' . ($g('grupo_texto') ?: $filtros['grupo']);
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $situacao = fn($r) => $r->ativo === 'N' ? 'Inativo' : 'Ativo';
        $tipo = fn($r) => (string) ($r->tipo_servico_nome ?? '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Serviço', 'largura' => '37%'], ['titulo' => 'Grupo', 'largura' => '18%'],
                ['titulo' => 'Preço', 'largura' => '11%', 'classe' => 'num'], ['titulo' => 'Garantia (meses)', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '8%'], ['titulo' => 'Cadastro', 'largura' => '9%'],
            ];
            $linhas = [];
            $grupoAtual = null;
            foreach ($lista as $r) {
                if ($agrupar && $grupoAtual !== $r->grupo_nome) {
                    $grupoAtual = $r->grupo_nome;
                    $qtd = count(array_filter($lista, fn($x) => $x->grupo_nome === $grupoAtual));
                    $linhas[] = ['', ['texto' => 'Grupo ' . $r->grupo . ' - ' . ($grupoAtual ?: 'sem grupo'), 'sub' => $qtd . ' serviço(s)'], '', '', '', '', ''];
                }
                $linhas[] = [$r->codigo, ['texto' => (string) $r->descricao, 'sub' => trim($r->outro_codigo . ($tipo($r) ? ' · ' . $tipo($r) : ''), ' ·')], (string) $r->grupo_nome,
                    $moeda($r->valor), $r->garantia ? (string) $r->garantia : '', $situacao($r), $data($r->cadastro ?? null)];
            }
            return $exportacao->pdf($arquivo, 'Serviços', $colunasPdf, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Código', 'Serviço', 'Outro código', 'Grupo', 'Tipo de serviço', 'Preço de venda', 'Custo médio', 'Garantia (meses)', 'Situação', 'Cadastro']];
        foreach ($lista as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, (string) $r->outro_codigo, (string) $r->grupo_nome, $tipo($r), (float) $r->valor, (float) $r->custo_medio, (int) $r->garantia, $situacao($r), $data($r->cadastro ?? null)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Serviços', $linhas, $descricao, [], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
