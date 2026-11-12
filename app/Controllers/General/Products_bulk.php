<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Produtos > Alteração dinâmica de produtos (TForm_AlteraGrupoProd do desktop): troca classificação, situação,
 * compra automática, estrutura, descrição e o cross-docking da Precode de vários produtos de uma vez, e gera as
 * pendências manuais das integrações. A prévia, a gravação e as pendências são da API
 * (services/vendas/produto_alteracao), que confere de novo todas as permissões.
 */
class Products_bulk extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Permissões > Venda e Faturamento > Cadastros > Produtos > 363 - Alteração dinâmica
    private const PERMISSAO_ACESSAR = '363.01';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Alteração dinâmica de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR)) {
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
        $this->scripts_m[] = '/dist/js/general/products_bulk/index.js';
        return $this->tela('general/products_bulk/index');
    }

    /**
     * Exporta a prévia (produto a produto, de → para).
     * GET general/products_bulk/exportar/{csv|xlsx|pdf}?selecao=<json>&alteracoes=<json>&descricao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'general/products_bulk')) {
            return $negado;
        }
        $selecao = json_decode((string) $this->request->getGet('selecao'), true);
        $alteracoes = json_decode((string) $this->request->getGet('alteracoes'), true);
        if (!is_array($selecao) || !is_array($alteracoes)) {
            return $this->response->setStatusCode(422)->setBody('Monte a prévia antes de exportar. Volte, escolha os produtos e o que alterar e clique em "Ver prévia".');
        }

        $resposta = $this->curl->request('POST', 'produto_alteracao/previa', [
            'http_errors' => false,
            'timeout' => 180,
            'json' => ['selecao' => $selecao, 'alteracoes' => $alteracoes, 'offset' => 0, 'limit' => -1],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 422], true)) {
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível montar a prévia.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da prévia agora. Volte e tente novamente.');
        }

        $rotulos = (array) ($dados->rotulos ?? []);
        // Colunas: os campos que mudam em algum produto, na ordem dos rótulos da API
        $usados = [];
        foreach ($dados->itens as $i) {
            foreach ($i->mudancas as $m) {
                $usados[$m->campo] = true;
            }
        }
        $campos = array_values(array_filter(array_keys($rotulos), fn($c) => isset($usados[$c])));
        $resultado = fn($i) => $i->bloqueado ? 'Bloqueado: ' . implode('; ', $i->bloqueios) : ($i->ignorado ? 'Já está com os valores novos' : 'Será alterado');
        $mudanca = function ($i, $campo) {
            foreach ($i->mudancas as $m) {
                if ($m->campo === $campo) {
                    return [$m->de, $m->para];
                }
            }
            return ['', ''];
        };

        $novos = array_map(fn($c, $v) => ($rotulos[$c] ?? $c) . ': ' . $v, array_keys((array) $dados->novos), (array) $dados->novos);
        $descricao = 'Alteração: ' . implode(' · ', $novos) . ' · ' . $dados->total . ' produto(s): ' . $dados->alterar . ' a alterar, '
            . $dados->ignorados . ' já com os valores novos, ' . $dados->bloqueados . ' bloqueado(s)';
        $filtrosTela = mb_substr(trim((string) $this->request->getGet('descricao')), 0, 1000);
        if ($filtrosTela !== '') {
            $descricao .= ' · Seleção: ' . $filtrosTela;
        }
        $arquivo = 'alteracao-dinamica-produtos-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $largura = (int) floor(52 / max(1, count($campos)));
            $colunas = array_merge(
                [['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Produto', 'largura' => '26%']],
                array_map(fn($c) => ['titulo' => ($rotulos[$c] ?? $c) . ' (de → para)', 'largura' => $largura . '%'], $campos),
                [['titulo' => 'Resultado', 'largura' => '16%']]
            );
            $linhas = array_map(function ($i) use ($campos, $mudanca, $resultado) {
                $linha = [$i->codigo, ['texto' => $i->descricao, 'sub' => trim($i->referencia . ($i->grupo ? ' · ' . $i->grupo : ''), ' ·')]];
                foreach ($campos as $c) {
                    [$de, $para] = $mudanca($i, $c);
                    $linha[] = $de === '' && $para === '' ? '—' : $de . ' → ' . $para;
                }
                $linha[] = $resultado($i);
                return $linha;
            }, $dados->itens);
            return $exportacao->pdf($arquivo, 'Prévia da alteração dinâmica de produtos', $colunas, $linhas, $descricao, 'landscape');
        }

        $cabecalho = ['Código', 'Produto', 'Referência', 'Grupo'];
        foreach ($campos as $c) {
            $cabecalho[] = ($rotulos[$c] ?? $c) . ' atual';
            $cabecalho[] = ($rotulos[$c] ?? $c) . ' novo';
        }
        $cabecalho[] = 'Resultado';
        $linhas = [$cabecalho];
        foreach ($dados->itens as $i) {
            $linha = [$i->codigo, $i->descricao, $i->referencia, $i->grupo];
            foreach ($campos as $c) {
                [$de, $para] = $mudanca($i, $c);
                $linha[] = $de;
                $linha[] = $para;
            }
            $linha[] = $resultado($i);
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Alteração dinâmica', $linhas, $descricao, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
