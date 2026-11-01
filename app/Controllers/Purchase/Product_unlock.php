<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Custos e preços > Desbloqueio de produtos (VENDAS/RecalcPrecos.pas do desktop, permissão 302.01).
 * Produto bloqueado para recálculo pela nota de entrada (transação configurada para bloquear) não entra em venda,
 * compra, transferência nem permuta até ser liberado aqui. A lista, a prévia e a gravação são da API
 * (controllers/compra/desbloqueio_produtos.js), que usa o serviço único de preços e confere de novo a permissão.
 */
class Product_unlock extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > Produtos > 302 - Recálculo de custos, preços e lucros
    private const PERMISSAO = '302.01';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Desbloqueio de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO)) {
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
        $this->scripts_m[] = '/dist/js/purchase/product_unlock/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/product_unlock/index', $this->context);
    }

    /**
     * Exporta a prévia (produto a produto: custo atual → novo e preço de cada tabela antes → depois).
     * GET purchase/product_unlock/exportar/{csv|xlsx|pdf}?selecao=<json>&modo=&ajustes=<json>&descricao=
     * A prévia tem no máximo 500 produtos (o limite da gravação na hora), então o arquivo sai sempre na hora.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'purchase/product_unlock')) {
            return $negado;
        }
        $selecao = json_decode((string) $this->request->getGet('selecao'), true);
        $ajustes = json_decode((string) $this->request->getGet('ajustes'), true);
        $modo = $this->request->getGet('modo') === 'desbloquear' ? 'desbloquear' : 'atualizar';
        if (!is_array($selecao)) {
            return $this->response->setStatusCode(422)->setBody('Escolha os produtos antes de exportar a prévia.');
        }
        $resposta = $this->curl->request('POST', 'preco/desbloqueio/previa', [
            'http_errors' => false,
            'timeout' => 180,
            'json' => ['selecao' => $selecao, 'modo' => $modo, 'ajustes' => is_array($ajustes) ? $ajustes : (object) []],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 422], true)) {
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível montar a prévia.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da prévia agora. Volte e tente novamente.');
        }

        $num = fn($v, $c = 2) => $v === null ? '' : number_format((float) $v, $c, ',', '.');
        $descricao = ($modo === 'desbloquear' ? 'Apenas desbloquear' : 'Desbloquear e atualizar custo e preços') . ' · ' . $dados->total . ' produto(s)';
        $filtros = mb_substr(trim((string) $this->request->getGet('descricao')), 0, 1000);
        if ($filtros !== '') {
            $descricao .= ' · Seleção: ' . $filtros;
        }
        $arquivo = 'desbloqueio-produtos-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Produto', 'largura' => '24%'],
                ['titulo' => 'Última compra', 'largura' => '18%'], ['titulo' => 'Custo (atual → novo)', 'largura' => '16%', 'classe' => 'num'],
                ['titulo' => 'Preços por tabela (antes → depois)', 'largura' => '36%'],
            ];
            $linhas = array_map(function ($i) use ($num) {
                $compra = $i->custo->compra;
                $tabelas = implode('; ', array_map(fn($t) => $t->descricao . ': ' . $num($t->antes->preco) . ' → ' . $num($t->depois->preco), $i->tabelas));
                return [
                    $i->codigo, ['texto' => $i->descricao, 'sub' => $i->bloqueado === 'S' ? 'Bloqueado' : 'Liberado'],
                    $compra ? ['texto' => 'NF ' . $compra->nota . ' · ' . date('d/m/Y', strtotime($compra->data)), 'sub' => $compra->fornecedor] : 'Sem compra',
                    $num($i->custo->atual, 4) . ' → ' . $num($i->custo->novo, 4),
                    $tabelas ?: '—',
                ];
            }, $dados->itens);
            return $exportacao->pdf($arquivo, 'Prévia do desbloqueio de produtos', $colunas, $linhas, $descricao, 'landscape');
        }

        $linhas = [['Código', 'Produto', 'Situação', 'Nota da última compra', 'Data da compra', 'Fornecedor', 'Transação', 'Custo atual', 'Novo custo', 'Variação (%)', 'Tabela', 'Regra', 'Preço antes', 'Preço depois', 'LBV antes', 'LBV depois', 'LBC depois', 'Ponto de equilíbrio']];
        foreach ($dados->itens as $i) {
            $c = $i->custo;
            $compra = $c->compra;
            $base = [
                $i->codigo, $i->descricao, $i->bloqueado === 'S' ? 'Bloqueado' : 'Liberado', $compra ? $compra->nota : '', $compra ? date('d/m/Y', strtotime($compra->data)) : '',
                $compra ? $compra->fornecedor : '', $compra ? $compra->transacao : '', $num($c->atual, 4), $num($c->novo, 4), $c->variacao === null ? '' : $num($c->variacao, 2),
            ];
            if (!$i->tabelas) {
                $linhas[] = array_merge($base, ['', '', '', '', '', '', '', '']);
                continue;
            }
            foreach ($i->tabelas as $t) {
                $linhas[] = array_merge($base, [
                    $t->descricao, $t->regra === 'LUCRO' ? 'Mantém o preço' : 'Mantém o LBV', $num($t->antes->preco, 4), $num($t->depois->preco, 4),
                    $num($t->antes->lbv, 2), $num($t->depois->lbv, 2), $num($t->depois->lbc, 2), $num($t->depois->pe, 2),
                ]);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Desbloqueio', $linhas, $descricao, [], 'C2');
    }
}
