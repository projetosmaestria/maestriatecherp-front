<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Integração MaestriaTech Marketplace: Categorias, SubCategorias e Canais Vendas (SAX desktop:
 * _Shared/integracoes/Plug4Market). As três telas usam a mesma view e o mesmo script, guiados pelo cadastro da URL;
 * os dados, as regras e o formulário vêm da API /xkey_marketplace/{cadastro}.
 *
 * Permissões: Canais Vendas exige 489.01 (e a API confere 489.02 a .04 nas ações), como no desktop. Categorias e
 * SubCategorias não têm permissão no desktop: vale o login.
 */
class Xkey_marketplace extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    /** Cadastros: título, permissão de acesso (ou null) e o arquivo da exportação. */
    private const CADASTROS = [
        'categorias' => ['titulo' => 'Categorias MaestriaTech Marketplace', 'permissao' => null, 'arquivo' => 'categorias-xkey-marketplace', 'singular' => 'categoria', 'plural' => 'categorias'],
        'subcategorias' => ['titulo' => 'SubCategorias MaestriaTech Marketplace', 'permissao' => null, 'arquivo' => 'subcategorias-xkey-marketplace', 'singular' => 'subcategoria', 'plural' => 'subcategorias'],
        'canais' => ['titulo' => 'Canais Vendas MaestriaTech Marketplace', 'permissao' => '489.01', 'arquivo' => 'canais-vendas-xkey-marketplace', 'singular' => 'canal de venda', 'plural' => 'canais de venda'],
    ];
    private const AJUDA = 'saxweb-cadastros-xkey-marketplace';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Cadastro da URL (404 quando não existe). */
    private function cadastro(string $chave): array
    {
        if (!isset(self::CADASTROS[$chave])) {
            throw PageNotFoundException::forPageNotFound();
        }
        return ['chave' => $chave] + self::CADASTROS[$chave];
    }

    private function semPermissao(array $cad)
    {
        if (!$cad['permissao'] || has_permission($cad['permissao'])) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($cad['permissao']));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/xkey_marketplace') === false ? $anterior : base_url('modulos'));
    }

    public function index($chave = 'categorias')
    {
        $cad = $this->cadastro((string) $chave);
        if ($negado = $this->semPermissao($cad)) {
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
        $this->scripts_m[] = '/dist/js/general/xkey_marketplace/index.js';
        return view('general/xkey_marketplace/index', [
            'pagetitle' => $cad['titulo'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'cadastro' => $cad,
            'ajuda' => self::AJUDA,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ]);
    }

    /**
     * Exporta a lista com os filtros da tela, nas colunas do formulário do cadastro.
     * GET general/xkey_marketplace/{cadastro}/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&ordem=&direcao=
     */
    public function exportar($chave = '', $formato = 'xlsx')
    {
        $cad = $this->cadastro((string) $chave);
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao($cad)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (['texto', 'avancado'] as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        if ($g('ordem') !== '') {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']]);
        }
        $base = 'xkey_marketplace/' . $cad['chave'];
        $tela = json_decode((string) $this->curl->request('GET', $base . '/filtros', ['http_errors' => false])->getBody());
        $resposta = $this->curl->request('GET', $base, ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data) || !isset($tela->tela->formulario)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $campos = $tela->tela->formulario;
        $valor = function ($r, $campo) {
            $v = $r->{$campo->chave} ?? '';
            switch ($campo->tipo) {
                case 'sn': return $v === 'S' ? 'Sim' : 'Não';
                case 'data': return $v ? date('d/m/Y', strtotime($v)) : '';
                case 'opcao': return $campo->opcoes->{$v} ?? $v;
                case 'referencia':
                    $nome = $campo->chave === 'categoria' ? ($r->categoria_nome ?? '') : ($r->tabela_preco_nome ?? '');
                    return $v ? trim($v . ' - ' . $nome) : '';
                default: return (string) $v;
            }
        };
        $cabecalho = array_merge(['Código'], array_map(fn($c) => $c->rotulo, $campos));
        $temUso = isset($dados->data[0]) && isset($dados->data[0]->uso);
        if ($temUso) $cabecalho[] = 'Uso';
        $linhas = [];
        foreach ($dados->data as $r) {
            $linha = array_merge([(int) $r->codigo], array_map(fn($c) => $valor($r, $c), $campos));
            if ($temUso) $linha[] = (string) $r->uso->texto;
            $linhas[] = $linha;
        }
        $descricao = trim(($g('texto') !== '' ? 'Busca: "' . $g('texto') . '"' : '') . ($g('avancado_texto') !== '' ? ' · ' . $g('avancado_texto') : ''), ' ·') ?: 'Todos os registros';
        $exportacao = new Exportacao($this->curl);
        $arquivo = $cad['arquivo'] . '-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $largura = (int) floor(100 / count($cabecalho));
            $colunas = array_map(fn($t) => ['titulo' => $t, 'largura' => $largura . '%'], $cabecalho);
            return $exportacao->pdf($arquivo, $cad['titulo'], $colunas, array_slice($linhas, 0, 5000), $descricao, count($cabecalho) > 6 ? 'landscape' : 'portrait');
        }
        array_unshift($linhas, $cabecalho);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $cad['titulo'], $linhas, $descricao, [], 'B2');
    }
}
