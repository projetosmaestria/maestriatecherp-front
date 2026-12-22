<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * DARF da CBS (sem tela própria): a lista "DARFs" das telas Débitos de CBS (saldo do período, tipo CONTRIBUINTE) e
 * Créditos de CBS/IBS (notas do fornecedor, tipo ADQUIRENTE) exporta por aqui. Dados e regras na API /darf_cbs.
 *
 * A exportação segue a permissão de relatórios de cada tela: 1060.04 (Débitos) e 1052.05 (Créditos).
 */
class Cbs_darf extends BaseController
{
    protected $curl;

    private const TELAS = [
        'CONTRIBUINTE' => ['tela' => 'accounting/cbs_debits', 'consultar' => '1060.01', 'relatorios' => '1060.04', 'titulo' => 'DARFs da CBS: saldo do período'],
        'ADQUIRENTE' => ['tela' => 'accounting/ibs_cbs_credits', 'consultar' => '1052.01', 'relatorios' => '1052.05', 'titulo' => 'DARFs da CBS: notas do fornecedor'],
    ];
    private const SITUACOES = ['' => 'Todas', 'ABERTOS' => 'Em aberto', 'VENCIDO' => 'Vencidos', 'PAGO' => 'Pagos segundo a Receita', 'SUBSTITUIDO' => 'Substituídos', 'ERRO' => 'Com erro', 'SOLICITADO' => 'Aguardando a Receita'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** GET accounting/cbs_darf/exportar/{csv|xlsx|pdf}?tipo=CONTRIBUINTE|ADQUIRENTE&periodo=&situacao= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $tipo = $g('tipo') === 'ADQUIRENTE' ? 'ADQUIRENTE' : 'CONTRIBUINTE';
        $tela = self::TELAS[$tipo];
        if (!has_permission($tela['relatorios'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($tela['relatorios']));
            return redirect()->to(base_url(has_permission($tela['consultar']) ? $tela['tela'] : 'modulos'));
        }
        $filtros = ['tipo' => $tipo];
        if (preg_match('/^\d{4}-\d{2}$/', $g('periodo'))) $filtros['periodo'] = $g('periodo');
        if (array_key_exists($g('situacao'), self::SITUACOES) && $g('situacao') !== '') $filtros['situacao'] = $g('situacao');
        $resposta = $this->curl->request('GET', 'darf_cbs', ['http_errors' => false, 'timeout' => 300, 'query' => array_merge($filtros, ['limit' => 5000, 'offset' => 0])]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Não foi possível exportar.') . ' Volte e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos DARFs agora. Volte e tente novamente.');
        }

        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
        $valor = fn($v) => number_format((float) $v, 2, ',', '.');
        $descricao = implode(' · ', array_filter([
            isset($filtros['periodo']) ? 'Período ' . substr($filtros['periodo'], 5, 2) . '/' . substr($filtros['periodo'], 0, 4) : '',
            'Situação: ' . self::SITUACOES[$filtros['situacao'] ?? ''],
        ]));
        $situacao = fn($r) => (string) $r->situacao_rotulo . ($r->teste ? ' (teste)' : '');
        $titulo = fn($r) => $r->titulo ? 'Título ' . $r->titulo->codigo . ($r->titulo->existe ? ($r->titulo->pago ? ' (baixado)' : ' (em aberto)') : ' (excluído)') : 'Sem título';
        $referencia = fn($r) => $tipo === 'CONTRIBUINTE' ? 'Apuração ' . $r->periodo : $r->notas . ' nota' . ($r->notas == 1 ? '' : 's');
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'darfs-cbs-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $cores = ['GERADO' => '#375265', 'PAGO' => '#2e7d32', 'VENCIDO' => '#c62828', 'ERRO' => '#c62828', 'SUBSTITUIDO' => '#555555', 'SOLICITADO' => '#b26a00'];
            $linhas = array_map(fn($r) => [
                (string) $r->id, ['texto' => $referencia($r), 'sub' => $data($r->solicitado_em) . ($r->usuario ? ' · ' . $r->usuario : '')], $data($r->vencimento),
                $valor($r->principal), $valor($r->multa + $r->juros), $valor($r->total), $titulo($r), ['texto' => $situacao($r), 'cor' => $cores[$r->situacao] ?? '#555555'],
            ], $dados->data);
            $total = array_sum(array_map(fn($r) => in_array($r->situacao, ['GERADO', 'VENCIDO', 'PAGO'], true) ? (float) $r->total : 0, $dados->data));
            return $exportacao->pdf($arquivo, $tela['titulo'], [
                ['titulo' => 'Nº', 'largura' => '6%'], ['titulo' => $tipo === 'CONTRIBUINTE' ? 'Período' : 'Notas', 'largura' => '22%'], ['titulo' => 'Vencimento', 'largura' => '10%'],
                ['titulo' => 'Principal', 'largura' => '11%', 'classe' => 'num direita'], ['titulo' => 'Multa e juros', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Título a pagar', 'largura' => '15%'], ['titulo' => 'Situação', 'largura' => '15%'],
            ], $linhas, $descricao . ' · Total dos DARFs gerados: R$ ' . $valor($total), 'landscape');
        }

        $linhas = [['Nº', $tipo === 'CONTRIBUINTE' ? 'Período' : 'Notas', 'Pedido em', 'Pedido por', 'Pagamento', 'Vencimento', 'Principal', 'Multa', 'Juros', 'Total', 'Linha digitável', 'Título a pagar', 'Situação', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (string) $r->id, $tipo === 'CONTRIBUINTE' ? (string) $r->periodo : (string) $r->notas, $data($r->solicitado_em), (string) $r->usuario, $r->opcao === 'PAGAMENTO_PARCIAL' ? 'Parcial' : 'Total',
                $data($r->vencimento), (float) $r->principal, (float) $r->multa, (float) $r->juros, (float) $r->total, (string) $r->linha_formatada, $titulo($r), $situacao($r),
                trim(($r->substitui ? 'Substituiu o nº ' . $r->substitui . ': ' . $r->motivo_substituicao . '. ' : '') . $r->mensagem),
            ];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $tela['titulo'], $linhas, $descricao, [1, 2, 11], 'B2');
    }
}
