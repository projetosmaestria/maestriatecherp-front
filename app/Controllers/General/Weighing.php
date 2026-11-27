<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Utilitários > Pesagem (Balança) (TfrmPesagem do desktop, com o cadastro TfrmCadPesagem e o
 * relatório TfrmRelPesagem): a lista das pesagens com os filtros do desktop e do relatório, a pesagem de entrada,
 * saída e tara (peso da balança lido pelo navegador, ou manual), a alteração da finalizada, a exclusão, o ticket e a
 * exportação. Os dados e as regras ficam na API /pesagem.
 *
 * Permissões (203 - Pesagem balança rodoviária): 203.01 para a tela; 203.02 pesagem manual (com balança configurada);
 * 203.03 alterar data/hora; 203.04 excluir; 203.05 relatório (PDF); 203.06 reimprimir o ticket.
 */
class Weighing extends BaseController
{
    protected $curl;

    private const PERMISSAO = '203.01';
    private const RELATORIO = '203.05';
    private const ORDENACOES = ['codigo', 'entrada', 'saida', 'placa', 'situacao', 'peso', 'cliente', 'produto'];
    private const FILTROS = ['texto', 'de', 'ate', 'saida_de', 'saida_ate', 'situacoes', 'operador', 'produto', 'cliente', 'contato', 'sem_periodo', 'abertas_sempre'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/weighing/index', [
            'pagetitle' => 'Pesagem (Balança)',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/general/weighing/index.js'],
        ]);
    }

    /**
     * Exporta a lista com os filtros da tela. GET general/weighing/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&descricao_filtros=
     * Planilha e CSV como o "Exportar para Excel" do desktop; o PDF é o Relatório de Pesagem (203.05).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao($formato === 'pdf' ? self::RELATORIO : self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            if ($this->request->getGet($campo) !== null) {
                $query[$campo] = $g($campo);
            }
        }
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'pesagem/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 409, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'pesagens-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($d, $h = '') => $d ? trim(date('d/m/Y', strtotime($d)) . ' ' . $h) : '';
        $kg = fn($v) => number_format((float) $v, 0, ',', '.');
        $nome = fn($cod, $nome) => $cod ? trim($cod . ' - ' . $nome) : '';
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Ticket', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Entrada', 'largura' => '10%'], ['titulo' => 'Saída', 'largura' => '10%'],
                ['titulo' => 'Placa', 'largura' => '8%'], ['titulo' => 'Produto', 'largura' => '18%'], ['titulo' => 'Origem/destino', 'largura' => '16%'],
                ['titulo' => 'Situação', 'largura' => '8%'], ['titulo' => 'Peso 1', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Peso 2', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Líquido', 'largura' => '8%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [(int) $r->id, $data($r->data_ent, $r->hora_ent), $data($r->data_sai, $r->hora_sai), (string) $r->placa,
                (string) $r->produto_nome, (string) ($r->contato_nome ?: $r->cliente_nome), (string) $r->situacao_nome, $kg($r->peso_1), $kg($r->peso_2), $kg($r->peso_liquido)],
                array_slice($dados->data, 0, 5000));
            $resumo = number_format((int) $dados->total, 0, ',', '.') . ' pesagens · líquido das finalizadas ' . $kg($dados->peso_liquido_finalizadas) . ' kg';
            return $exportacao->pdf($arquivo, 'Relatório de Pesagem', $colunas, $linhas, $descricao . ' · ' . $resumo, 'landscape');
        }
        $linhas = [['Ticket', 'Situação', 'Data entrada', 'Hora entrada', 'Data saída', 'Hora saída', 'Placa', 'Veículo', 'Cavalo', 'Motorista', 'Operador', 'Cliente',
            'Origem/destino', 'Transportadora', 'Fornecedor', 'Produto', 'Nota', 'Número NF', 'Peso entrada (kg)', 'Tipo peso entrada', 'Peso saída (kg)', 'Tipo peso saída',
            'Tara/desconto (kg)', 'Peso líquido (kg)', 'Peso da nota (kg)', 'Diferença (kg)', 'Valor do ticket', 'Revisão', 'Traço', 'Temperatura', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (string) $r->situacao_nome, $data($r->data_ent), (string) $r->hora_ent, $data($r->data_sai), (string) $r->hora_sai, (string) $r->placa,
                (string) $r->veiculo_nome, (string) $r->placa_cavalo, (string) $r->motorista_nome, $nome($r->operador, $r->operador_nome), $nome($r->cliente, $r->cliente_nome),
                (string) $r->contato_nome, $nome($r->transportadora, $r->transportadora_nome), $nome($r->fornecedor, $r->fornecedor_nome), $nome($r->produto, $r->produto_nome),
                (string) $r->nota, $r->numero_nf ? (int) $r->numero_nf : '', (float) $r->peso_1, ucfirst(strtolower((string) $r->tipo_peso_1)), (float) $r->peso_2,
                ucfirst(strtolower((string) $r->tipo_peso_2)), (float) $r->tara_desconto, (float) $r->peso_liquido, (float) $r->peso_nota, (float) $r->diferenca,
                (float) $r->valor_ticket, (string) $r->revisao, (string) $r->traco, (float) $r->temperatura, (string) $r->observacao];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pesagens', $linhas, $descricao, [17], 'C2');
    }
}
