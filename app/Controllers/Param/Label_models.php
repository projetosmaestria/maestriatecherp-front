<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros > Configurações de etiquetas: modelos de etiqueta (listagem, editor visual, prévia e calibração).
 * Os dados e o PDF vêm da API (/etiquetas, api/docs/etiquetas/02_fase1_api.md); o navegador chama a API direto.
 * Permissões do desktop: 085 - Configurações de etiquetas (.01 Consultar, .02 Novo, .03 Alterar, .04 Excluir, .05 Relatórios).
 */
class Label_models extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '085.01';
    private const PERMISSAO_NOVO = '085.02';
    private const PERMISSAO_ALTERAR = '085.03';
    private const PERMISSAO_EXCLUIR = '085.04';
    private const PERMISSAO_RELATORIOS = '085.05';

    private const ORDENACOES = ['nome', 'origem', 'unidade', 'gabarito', 'data_alteracao', 'id'];
    private const ORIGENS = ['PEDIDO' => 'Pedido', 'FATURAMENTO' => 'Faturamento', 'CAIXA' => 'Caixa da separação', 'ENDERECO' => 'Endereço do estoque', 'CLIENTE' => 'Cliente (mala direta)', 'PRODUTO' => 'Produto (mala direta)',
        'GRADE' => 'Grade (mala direta)', 'SERIE_LOTE' => 'Série/lote (mala direta)', 'VEICULO' => 'Veículo (mala direta)',
        'ORDEM_SERVICO' => 'Ordem de serviço', 'RECEBIMENTO' => 'Recebimento', 'ENTRADA' => 'Entrada da operação', 'APONTAMENTO' => 'Apontamento da operação',
        'ORDEM_PRODUCAO' => 'Ordem / lote de produção'];
    private const UNIDADES = ['DOCUMENTO' => 'Uma por documento', 'VOLUME' => 'Uma por volume', 'ITEM' => 'Uma por item', 'QUANTIDADE' => 'Uma por unidade'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Configurações de etiquetas',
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
            return redirect()->to(base_url('param/label_models'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'param/label_models') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_novo' => has_permission(self::PERMISSAO_NOVO),
            'pode_alterar' => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR),
        ];
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift(
            $this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/param/label_models/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('param/label_models/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->editor('create');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->editor('edit');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->editor('view');
    }

    private function editor(string $modo)
    {
        // Editor visual (SVG em mm): arrastar e redimensionar com o interact.js
        $this->scripts[] = 'https://cdn.jsdelivr.net/npm/interactjs@1.10.27/dist/interact.min.js';
        $this->scripts_m[] = '/dist/js/param/label_models/' . $modo . '.js';
        $this->context['permissoes'] = $this->permissoesTela();
        $this->context['pagetitle'] = ['create' => 'Novo modelo de etiqueta', 'edit' => 'Editar modelo de etiqueta', 'view' => 'Modelo de etiqueta'][$modo];
        return $this->tela('param/label_models/form');
    }

    /**
     * Exporta os modelos com os mesmos filtros e ordem da listagem.
     * GET param/label_models/exportar/{csv|xlsx|pdf}?texto=&origem=&unidade=&ativo=&sistema=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $get = fn($k) => trim((string) $this->request->getGet($k));
        $filtros = [
            'texto' => $get('texto'),
            'origem' => array_key_exists($get('origem'), self::ORIGENS) ? $get('origem') : '',
            'unidade' => array_key_exists($get('unidade'), self::UNIDADES) ? $get('unidade') : '',
            'ativo' => in_array($get('ativo'), ['S', 'N', ''], true) ? $get('ativo') : 'S',
            'sistema' => in_array($get('sistema'), ['S', 'N'], true) ? $get('sistema') : '',
            'avancado' => $get('avancado'),
            'avancado_texto' => $get('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $get('colunas')) ? $get('colunas') : '';
        $ordem = $get('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $get('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'etiquetas/modelos', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'origem' => $filtros['origem'], 'unidade' => $filtros['unidade'],
                'sistema' => $filtros['sistema'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'ativo' => $filtros['ativo'],
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos modelos de etiqueta agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['texto'] !== '') $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($filtros['origem'] !== '') $partes[] = 'Etiquetas de: ' . self::ORIGENS[$filtros['origem']];
        if ($filtros['unidade'] !== '') $partes[] = 'Quantidade: ' . self::UNIDADES[$filtros['unidade']];
        $partes[] = 'Situação: ' . ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos'][$filtros['ativo']];
        if ($filtros['sistema'] !== '') $partes[] = $filtros['sistema'] === 'S' ? 'Só os modelos prontos do sistema' : 'Só os modelos da empresa';
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);

        $medidas = fn($m) => isset($m->midia->etiqueta) ? str_replace('.', ',', (string) $m->midia->etiqueta->largura) . ' × ' . str_replace('.', ',', (string) $m->midia->etiqueta->altura) . ' mm' : '';
        $empresa = fn($m) => $m->filial ? ($m->filial . ' - ' . ($m->filial_nome ?? '')) : 'Todas';
        $selos = fn($m) => trim(($m->sistema === 'S' ? 'Sistema ' : '') . ($m->padrao === 'S' ? 'Padrão' : ''));
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-de-etiqueta-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Modelo', 'largura' => '32%'],
                ['titulo' => 'Etiquetas de', 'largura' => '12%'],
                ['titulo' => 'Quantidade', 'largura' => '13%'],
                ['titulo' => 'Mídia', 'largura' => '19%'],
                ['titulo' => 'Empresa', 'largura' => '10%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($m) => [
                $m->id,
                $m->nome . ($selos($m) !== '' ? ' (' . $selos($m) . ')' : ''),
                self::ORIGENS[$m->origem] ?? $m->origem,
                self::UNIDADES[$m->unidade] ?? $m->unidade,
                ($m->gabarito_nome ?? '') . ' - ' . $medidas($m),
                $empresa($m),
                $m->ativo === 'N' ? 'Inativo' : 'Ativo',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de modelos de etiqueta', $cols, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('modelos_etiqueta', explode(',', $colunas), $dados->data, $colunasTexto, [
                'modelo' => fn($c) => [[$c->rotulo, fn($m) => (string) $m->nome, false], ['Descrição', fn($m) => (string) $m->descricao, false], ['Selos', $selos, false]],
                'origem' => fn($c) => [[$c->rotulo, fn($m) => self::ORIGENS[$m->origem] ?? $m->origem, false]],
                'unidade' => fn($c) => [[$c->rotulo, fn($m) => self::UNIDADES[$m->unidade] ?? $m->unidade, false]],
                'midia' => fn($c) => [[$c->rotulo, fn($m) => (string) ($m->gabarito_nome ?? ''), false], ['Etiqueta (mm)', $medidas, false]],
                'empresa' => fn($c) => [[$c->rotulo, $empresa, false]],
                'codigo' => fn($c) => [['Código', fn($m) => (int) $m->id, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($m) => (int) ($m->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Modelos de etiqueta', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Modelo', 'Descrição', 'Etiquetas de', 'Quantidade', 'Mídia', 'Etiqueta (mm)', 'Empresa', 'Padrão', 'Sistema', 'Situação']];
        foreach ($dados->data as $m) {
            $linhas[] = [
                $m->id, $m->nome, $m->descricao, self::ORIGENS[$m->origem] ?? $m->origem, self::UNIDADES[$m->unidade] ?? $m->unidade,
                $m->gabarito_nome ?? '', $medidas($m), $empresa($m), $m->padrao === 'S' ? 'Sim' : 'Não', $m->sistema === 'S' ? 'Sim' : 'Não',
                $m->ativo === 'N' ? 'Inativo' : 'Ativo',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Modelos de etiqueta', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
