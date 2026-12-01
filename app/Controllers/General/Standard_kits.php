<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Padronizados (TForm_Padronizados / TCad_Padronizado do desktop, permissão 015):
 * kits de produtos lançados de uma vez na venda e anunciados no e-commerce. Os dados e as regras ficam na API
 * /padronizado_cadastro. Esta classe atende os de produtos (PROD_SERV = 'P'); Service_kits estende e troca só o tipo,
 * a rota e os textos para os de serviços (o desktop usa o mesmo cadastro para os dois).
 */
class Standard_kits extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > 015 - Padronizados
    private const PERMISSAO_CONSULTAR = '015.01';
    private const PERMISSAO_NOVO = '015.02';
    private const PERMISSAO_ALTERAR = '015.03';
    private const PERMISSAO_RELATORIOS = '015.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo', 'descricao', 'identificacao', 'cadastro', 'valor_total', 'ativo', 'qtd_itens'];

    // Tipo do padronizado e o que muda na tela por causa dele (Service_kits troca)
    protected const TIPO = 'P';
    protected const ROTA = 'general/standard_kits';
    protected const TITULO = 'Padronizados';
    protected const TELA_GRID = 'padronizados';
    protected const AJUDA = 'saxweb-padronizados';
    protected const ITEM = 'produto';
    protected const ARQUIVO = 'padronizados';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => static::TITULO,
            'kit' => ['tipo' => static::TIPO, 'rota' => static::ROTA, 'titulo' => static::TITULO, 'tela_grid' => static::TELA_GRID, 'ajuda' => static::AJUDA, 'item' => static::ITEM],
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
            return redirect()->to(base_url(static::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, static::ROTA) === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/standard_kits/index.js';
        return $this->tela('general/standard_kits/index');
    }

    /** Novo (?copiar= copia os itens e os dados de outro padronizado, como o "Copiar" do desktop). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/standard_kits/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/standard_kits/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/standard_kits/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/standard_kits/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/standard_kits/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/standard_kits/form');
    }

    /**
     * Exporta os padronizados com os filtros, o filtro avançado e a ordem da grid.
     * GET general/standard_kits/exportar/{csv|xlsx|pdf}?texto=&mostrar_inativos=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
            'mostrar_inativos' => $g('mostrar_inativos') === '1' ? '1' : '',
            'avancado' => $g('avancado'),
            'tipo' => static::TIPO === 'S' ? 'S' : '',
        ], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'padronizado_cadastro/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos padronizados agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = static::ARQUIVO . '-' . date('Ymd-Hi');
        $partes = [isset($filtros['mostrar_inativos']) ? 'Ativos e inativos' : 'Só os ativos'];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Descrição / identificação', 'largura' => '55%'],
                ['titulo' => 'Cadastro', 'largura' => '10%'], ['titulo' => 'Itens', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '9%'], ['titulo' => 'Valor total', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, ['texto' => (string) $r->descricao, 'sub' => (string) ($r->identificacao ?? '')], self::data($r->cadastro ?? null),
                (int) $r->qtd_itens, $r->ativo === 'N' ? 'Inativo' : 'Ativo', number_format((float) $r->valor_total, 2, ',', '.'),
            ], $dados->data);
            return $exportacao->pdf($arquivo, static::TITULO, $colunasPdf, $linhas, $descricao, 'portrait');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas(static::TELA_GRID, explode(',', $colunas), $dados->data, $colunasTexto, [
                'padronizado' => fn($c) => [['Descrição', fn($r) => (string) $r->descricao, false], ['Identificação', fn($r) => (string) ($r->identificacao ?? ''), false]],
                'ativo' => fn($c) => [[$c->rotulo, fn($r) => $r->ativo === 'N' ? 'Inativo' : 'Ativo', false]],
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) ? (float) $r->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, static::TITULO, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Descrição', 'Identificação', 'Cadastro', 'Itens', 'Situação', 'Valor total']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, (string) ($r->identificacao ?? ''), self::data($r->cadastro ?? null), (int) $r->qtd_itens, $r->ativo === 'N' ? 'Inativo' : 'Ativo', (float) $r->valor_total];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, static::TITULO, $linhas, $descricao, ['C'], 'C2');
    }

    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
