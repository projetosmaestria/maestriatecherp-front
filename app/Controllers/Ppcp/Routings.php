<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * PPCP > Cadastros > Roteiros de produção (u_consultaroteiroperacoes / u_cadastroroteirooperacoes do desktop).
 * Os dados vêm da API /operacoes (cabeçalho em operacoes, etapas em itemoperacao); a tela segue o padrão de
 * Cadastros > Fornecedores. Permissões do Maestria ERP (o desktop não confere permissão nos roteiros):
 * Cadastros > Colaboradores > Permissões de Acesso > Aba PPCP > Cadastro > 1007 - Roteiros de produção.
 */
class Routings extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '1007.01';
    private const PERMISSAO_NOVO = '1007.02';
    private const PERMISSAO_ALTERAR = '1007.03';
    private const PERMISSAO_EXCLUIR = '1007.04';
    private const PERMISSAO_RELATORIOS = '1007.05';
    private const ORDENACOES = ['produto', 'roteiro', 'setor', 'etapas', 'tempo_total', 'setup_total', 'codigo', 'tipo', 'grupo', 'produtos_usam'];
    private const TIPOS = ['P' => 'Roteiros de produto', 'G' => 'Roteiros de grupo de produtos'];
    private const USOS = ['abertas' => 'Com OP em aberto', 'nunca' => 'Nunca usados em OP'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Roteiros de produção',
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
            return redirect()->to(base_url('ppcp/routings'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'ppcp/routings') === false ? $anterior : base_url('ppcp/home'));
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
        $this->scripts_m[] = '/dist/js/ppcp/routings/index.js';
        $this->context['usos'] = self::USOS;
        $this->context['permissoes'] = ['pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR)];
        return $this->tela('ppcp/routings/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/ppcp/routings/create.js';
        // "Duplicar para outro produto": o novo roteiro começa com as etapas do roteiro de origem
        $copiar = (int) $this->request->getGet('copiar');
        $this->context['copiar'] = $copiar > 0 ? $copiar : '';
        return $this->formulario();
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/ppcp/routings/edit.js';
        $this->context['id'] = (int) $id;
        return $this->formulario();
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/ppcp/routings/view.js';
        $this->context['id'] = (int) $id;
        return $this->formulario();
    }

    private function formulario()
    {
        return $this->tela('ppcp/routings/form');
    }

    /**
     * Exporta os roteiros com os mesmos filtros e ordem da listagem.
     * GET ppcp/routings/exportar/{csv|xlsx|pdf}?texto=&tipo=&grupo_id=&grupo=&setor_id=&setor=&celula_id=&celula=&uso=&avancado=&colunas=&ordem=&direcao=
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

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'texto' => $g('texto'), 'setor_id' => (string) (int) $g('setor_id'), 'setor' => $g('setor'),
            'tipo' => array_key_exists($g('tipo'), self::TIPOS) ? $g('tipo') : '',
            'grupo_id' => (string) (int) $g('grupo_id'), 'grupo' => $g('grupo'),
            'celula_id' => (string) (int) $g('celula_id'), 'celula' => $g('celula'),
            'uso' => array_key_exists($g('uso'), self::USOS) ? $g('uso') : '',
            'avancado' => $g('avancado'), 'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'produto';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'operacoes/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'setor_id' => $filtros['setor_id'] !== '0' ? $filtros['setor_id'] : '',
                'tipo' => $filtros['tipo'], 'grupo_id' => $filtros['grupo_id'] !== '0' ? $filtros['grupo_id'] : '',
                'celula_id' => $filtros['celula_id'] !== '0' ? $filtros['celula_id'] : '', 'uso' => $filtros['uso'],
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos roteiros agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['tipo'] !== '') $partes[] = self::TIPOS[$filtros['tipo']];
        if ($filtros['grupo_id'] !== '0') $partes[] = 'Grupo: ' . ($filtros['grupo'] ?: $filtros['grupo_id']);
        if ($filtros['setor_id'] !== '0') $partes[] = 'Setor: ' . ($filtros['setor'] ?: $filtros['setor_id']);
        if ($filtros['celula_id'] !== '0') $partes[] = 'Célula: ' . ($filtros['celula'] ?: $filtros['celula_id']);
        if ($filtros['uso'] !== '') $partes[] = self::USOS[$filtros['uso']];
        if ($filtros['texto'] !== '') $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($filtros['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os roteiros';

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'roteiros-producao-' . date('Ymd-Hi');
        $celulas = fn($r) => implode(', ', (array) ($r->celulas ?? []));
        // Roteiro para: o produto ou o grupo de produtos (roteiro de grupo vale para os produtos do grupo sem roteiro próprio)
        $ehGrupo = fn($r) => ($r->tipo ?? 'P') === 'G';
        $tipo = fn($r) => $ehGrupo($r) ? 'Grupo de produtos' : 'Produto';
        $aplica = fn($r) => $ehGrupo($r) ? 'Grupo ' . ($r->grupo_nome ?: $r->grupo_id) : ($r->produto ?: 'Produto ' . $r->produto_id);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Aplica-se a', 'largura' => '36%'],
                ['titulo' => 'Roteiro', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Setor', 'largura' => '13%'],
                ['titulo' => 'Etapas', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Tempo previsto', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Células de trabalho', 'largura' => '27%'],
            ];
            $linhas = array_map(fn($r) => [
                $ehGrupo($r)
                    ? ['texto' => $aplica($r), 'sub' => 'Grupo de produtos · ' . (int) ($r->produtos_usam ?? 0) . ' produto(s) sem roteiro próprio usa(m)']
                    : ['texto' => $aplica($r), 'sub' => trim('Cód. ' . $r->produto_id . ($r->referencia ? ' · Ref. ' . $r->referencia : ''))],
                $r->roteiro . ($r->roteiro_padrao ? ($ehGrupo($r) ? ' (padrão do grupo)' : ' (padrão)') : ''),
                $r->setor ?: '—',
                $r->etapas,
                ['texto' => $r->tempo_total, 'sub' => $r->setup_total !== '00:00:00' ? 'setup ' . $r->setup_total : ''],
                $celulas($r) ?: '—',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Roteiros de produção', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('roteiros_producao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'produto' => fn($c) => [['Cód. produto/grupo', fn($r) => (string) ($ehGrupo($r) ? $r->grupo_id : $r->produto_id), false], ['Aplica-se a', fn($r) => $ehGrupo($r) ? (string) $r->grupo_nome : (string) $r->produto, false]],
                'tipo_roteiro' => fn($c) => [[$c->rotulo, $tipo, false]],
                'produtos_usam' => fn($c) => [[$c->rotulo, fn($r) => $ehGrupo($r) ? (int) ($r->produtos_usam ?? 0) : '', false]],
                'roteiro' => fn($c) => [['Roteiro', fn($r) => (int) $r->roteiro, false], ['Padrão (do produto ou do grupo)', fn($r) => $r->roteiro_padrao ? 'Sim' : 'Não', false]],
                'setor' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->setor ?? ''), false]],
                'tempo' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado} ?? ''), true]],
                'celulas' => fn($c) => [[$c->rotulo, $celulas, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Roteiros de produção', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Roteiro para', 'Cód. produto', 'Produto', 'Referência', 'Grupo', 'Roteiro', 'Padrão', 'Produtos que usam', 'Setor', 'Etapas', 'Tempo previsto', 'Setup total', 'Células de trabalho']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $tipo($r), $ehGrupo($r) ? '' : $r->produto_id, $ehGrupo($r) ? '' : $r->produto, $r->referencia, $r->grupo_nome ?? '', $r->roteiro, $r->roteiro_padrao ? 'Sim' : 'Não',
                $ehGrupo($r) ? (int) ($r->produtos_usam ?? 0) : '', $r->setor, $r->etapas, $r->tempo_total, $r->setup_total, $celulas($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Roteiros de produção', $linhas, $descricaoFiltros, [5, 12, 13], 'E2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
