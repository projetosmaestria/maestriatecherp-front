<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Cadastros > Classificações fiscais (NCM): listagem, cadastro (criar/editar/visualizar) e exportação.
 * Dados na API (/class_fiscal, tabela class_fiscal do banco público).
 */
class Tax_class extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > Legislações > Federais > 087
    private const PERMISSAO_CONSULTAR = '087.01';
    private const PERMISSAO_NOVO = '087.02';
    private const PERMISSAO_ALTERAR = '087.03';
    private const PERMISSAO_EXCLUIR = '087.04';
    private const PERMISSAO_RELATORIOS = '087.05';

    private const ORDENACOES = ['codigo', 'ncm', 'ex', 'descricao', 'data_inicio', 'produtos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Classificações fiscais",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/tax_class'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/tax_class') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/general/tax_class/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/tax_class/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/tax_class/create.js';
        return $this->tela('general/tax_class/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/tax_class/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/tax_class/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/tax_class/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/tax_class/form');
    }

    /**
     * Exporta as classificações com os mesmos filtros e ordem da listagem.
     * GET general/tax_class/exportar/{csv|xlsx|pdf}?texto=&uso=&ordem=&direcao=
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
            'texto' => $g('texto'),
            'uso'   => in_array($g('uso'), ['S', 'N'], true) ? $g('uso') : '',
        ];
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'ncm';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'class_fiscal/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de classificações fiscais agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'classificacoes-fiscais-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            // O catálogo completo tem milhares de NCMs: o PDF é para recortes (busca ou "em uso")
            if (count($dados->data) > 3000) {
                return $this->response->setStatusCode(422)
                    ->setBody('O relatório em PDF aceita até 3.000 classificações. Refine a busca ou exporte em XLSX/CSV.');
            }
            $colunas = [
                ['titulo' => 'NCM', 'largura' => '13%'],
                ['titulo' => 'EX', 'largura' => '5%'],
                ['titulo' => 'Descrição', 'largura' => '62%'],
                ['titulo' => 'Produtos', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Vigência', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->ncm,
                $c->ex,
                ['texto' => self::ultimoTrecho($c->descricao), 'sub' => self::capitulo($c->descricao)],
                (int) ($c->produtos ?? 0),
                self::vigencia($c),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de classificações fiscais', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [[
            'Código', 'NCM', 'EX', 'Descrição', 'Descrição completa', 'Produtos', 'Início da vigência', 'Fim da vigência',
            'Número do ato', 'Ano do ato', 'Código EFD-Contribuições', 'Gera contribuição previdenciária (EFD)',
        ]];
        foreach ($dados->data as $c) {
            $linhas[] = [
                $c->codigo,
                $c->ncm,
                $c->ex,
                self::ultimoTrecho($c->descricao),
                strip_tags($c->descricao),
                (int) ($c->produtos ?? 0),
                self::data($c->data_inicio ?? null),
                self::data($c->data_fim ?? null),
                $c->numero_ato ?? '',
                $c->ano_ato ?? '',
                $c->codigo_efd ?? '',
                ($c->gerar_efd ?? '') === 'S' ? 'Sim' : 'Não',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Classificações fiscais', $linhas, $descricaoFiltros, [2, 3, 9, 10], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [['S' => 'Usadas por produtos', 'N' => 'Sem produtos'][$f['uso']] ?? 'Todas'];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        return implode(' · ', $partes);
    }

    // A descrição oficial vem do capítulo ao item: níveis separados por ".; " e subitens finais por "; " com traços
    private static function ultimoTrecho($descricao): string
    {
        $partes = explode('.; ', strip_tags((string) $descricao));
        $itens = array_values(array_filter(array_map(fn($t) => rtrim(ltrim(trim($t), '- '), ':'), preg_split('/;\s*/', (string) end($partes))), fn($t) => $t !== ''));
        return $itens ? (string) end($itens) : (string) $descricao;
    }

    private static function capitulo($descricao): string
    {
        $partes = explode('.; ', strip_tags((string) $descricao));
        return count($partes) > 1 ? mb_strimwidth($partes[0], 0, 140, '…') : '';
    }

    private static function vigencia($c): string
    {
        $inicio = self::data($c->data_inicio ?? null);
        $fim = self::data($c->data_fim ?? null);
        if ($inicio && $fim) return "$inicio a $fim";
        if ($inicio) return "desde $inicio";
        if ($fim) return "até $fim";
        return '';
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
