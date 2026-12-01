<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Integração Precode (o grupo Integração Precode do desktop): Transportadoras, Meios de
 * Pagamento/Recebimento, Produtos, Exportar Produtos e Importar Produtos/Grades. Os dados e as regras ficam na API
 * /precode; a sincronização (pedidos, estoque, preços e notas) continua no SAX desktop.
 *
 * Permissões: 433.01 (Sincronizar Dados Precode) para transportadoras, meios de pagamento e produtos; 009.01 para
 * exportar; 009.02 para importar (a grade também pede a 300.02, conferida pelo cadastro de grades).
 */
class Precode extends BaseController
{
    protected $curl;

    private const TELAS = [
        'transportadoras' => ['433.01', 'Transportadoras Precode'],
        'meios_pagamento' => ['433.01', 'Meios de Pagamento Precode'],
        'produtos' => ['433.01', 'Produtos Precode'],
        'exportar_produtos' => ['009.01', 'Exportar Produtos'],
        'importar' => ['009.02', 'Importar Produtos/Grades Precode'],
    ];
    private const FILTROS_EXPORTACAO = ['grupo', 'subgrupo', 'marca', 'categoria', 'grade', 'ativos', 'destacados', 'de', 'ate'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function tela(string $nome)
    {
        [$permissao, $titulo] = self::TELAS[$nome];
        if ($negado = sem_permissao($permissao)) {
            return $negado;
        }
        $scripts = ['/plugins/toastr/toastr.min.js'];
        if ($nome === 'produtos') {
            array_push($scripts, '/plugins/datatables/jquery.dataTables.min.js', '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js', '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js');
        }
        return view('general/precode/' . $nome, [
            'pagetitle' => $titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => $scripts,
            'scripts_m' => ['/dist/js/general/precode/' . $nome . '.js'],
        ]);
    }

    public function transportadoras() { return $this->tela('transportadoras'); }
    public function meios_pagamento() { return $this->tela('meios_pagamento'); }
    public function produtos() { return $this->tela('produtos'); }
    public function exportar_produtos() { return $this->tela('exportar_produtos'); }
    public function importar() { return $this->tela('importar'); }

    /** Planilha de produtos para a Precode. GET general/precode/exportar/{csv|xlsx}?<filtros>&descricao_filtros= */
    public function exportar($formato = 'csv')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao('009.01')) {
            return $negado;
        }
        $query = [];
        foreach (self::FILTROS_EXPORTACAO as $campo) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '') {
                $query[$campo] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'precode/exportacao', ['http_errors' => false, 'query' => $query, 'timeout' => 600]);
        $dados = json_decode((string) $resposta->getBody(), true);
        if ($resposta->getStatusCode() !== 200 || !isset($dados['linhas'])) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados['message'] ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem . ' Volte, ajuste os filtros e exporte de novo.');
        }
        $linhas = array_merge([$dados['colunas']], $dados['linhas']);
        $exportacao = new Exportacao($this->curl);
        if ($formato === 'csv') {
            return $exportacao->csv('produtos', $linhas);
        }
        $descricao = trim((string) $this->request->getGet('descricao_filtros'));
        $texto = [1, 2, 3, 4];
        return $exportacao->xlsx('produtos-precode-' . date('Ymd-Hi'), 'Produtos', $linhas, $descricao !== '' ? mb_strimwidth($descricao, 0, 600, '…') : 'Todos os produtos', $texto, 'B2');
    }
}
