<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Gerenciador de faturamentos > documentos gerados pelo Maestria ERP (etapa 2 da migração de VENDAS/ConsNF.pas):
 *   faturamento/{codigo}  033.02  PDF do faturamento de nota sem documento fiscal eletrônico (marca IMPRESSO = 'S')
 *   declaracao/{codigo}   033.18  Declaração de isenção de CSLL e PIS/Pasep (texto configurado na empresa)
 *   remessa/{codigo}      033.02  Formulário de remessa (controle de devoluções em garantia)
 *   envio/{codigo}        033.02  Declaração de conteúdo para envio
 *   email/{codigo}        033.20  POST: gera o PDF do faturamento e a API envia pelo e-mail da empresa da nota
 *   exportar/fiscais/{xlsx|csv}  033.05  Informações fiscais dos produtos (itens das notas dos filtros da listagem)
 *
 * Os dados vêm da API (routes/financeiro/faturamento_documentos.js), que confere de novo a permissão, a visibilidade
 * da nota (empresas liberadas, 033.17) e as regras do desktop (ex.: NF-e/NFC-e/NFS-e continuam no SAX desktop).
 */
class Billing_documents extends BaseController
{
    protected $curl;

    private const PERMISSAO_IMPRIMIR = '033.02';
    private const PERMISSAO_RELATORIOS = '033.05';
    private const PERMISSAO_DECLARACAO = '033.18';
    private const PERMISSAO_EMAIL = '033.20';

    private const SITUACOES_NFE = [
        'N' => 'Não transmitida', 'T' => 'Transmitida', 'R' => 'Rejeitada', 'P' => 'Pendente',
        'A' => 'Autorizada', 'D' => 'Denegada', 'C' => 'Cancelada',
    ];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Página aberta em outra aba: sem a permissão, o texto do aviso (o clique na tela já mostra o Swal). */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        return $this->response->setStatusCode(403)
            ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], aviso_permissao($codigo))));
    }

    private static function codigo($codigo): int
    {
        if (!ctype_digit((string) $codigo) || (int) $codigo <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        return (int) $codigo;
    }

    /** Dados do documento na API: [objeto, null] ou [null, resposta de erro em texto]. */
    private function documentoApi(int $codigo, string $tipo): array
    {
        $resposta = $this->curl->request('GET', 'faturamentos/' . $codigo . '/documento/' . $tipo, ['http_errors' => false, 'timeout' => 60]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status === 200 && $dados) {
            return [$dados, null];
        }
        $mensagem = in_array($status, [403, 404, 422], true) && !empty($dados->message)
            ? strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message))
            : 'Não foi possível gerar o documento agora. Tente novamente.';
        return [null, $this->response->setStatusCode(in_array($status, [403, 404, 422], true) ? $status : 502)->setBody($mensagem)];
    }

    private function logo($filial): ?string
    {
        if (!(int) $filial) {
            return null;
        }
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial . '/logo', ['http_errors' => false]);
        if ($resposta->getStatusCode() !== 200) {
            return null;
        }
        $l = json_decode((string) $resposta->getBody());
        return Exportacao::logoDataUri($l->mime ?? '', $l->base64 ?? '');
    }

    /** HTML → bytes do PDF (A4, numeração de páginas). */
    private static function gerarPdf(string $html, string $orientacao = 'portrait'): string
    {
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $opcoes->set('isPhpEnabled', false);
        $opcoes->set('isJavascriptEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', $orientacao);
        $pdf->render();
        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 110, $canvas->get_height() - 22, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);
        return $pdf->output();
    }

    private function entregarPdf(string $conteudo, string $nome)
    {
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $nome . '"')
            ->setBody($conteudo);
    }

    private function contexto($dados): array
    {
        return [
            'd' => $dados,
            'usuario' => session()->get('user_data')['nome'] ?? '',
            'emissao' => date('d/m/Y H:i'),
        ];
    }

    /** PDF do faturamento (bytes) ou a resposta de erro. */
    private function pdfFaturamento(int $codigo): array
    {
        [$dados, $erro] = $this->documentoApi($codigo, 'faturamento');
        if ($erro) {
            return [null, $erro, null];
        }
        $html = view('financial/billing_documents/faturamento', $this->contexto($dados) + ['logo' => $this->logo($dados->emitente->filial ?? 0)]);
        return [self::gerarPdf($html), null, $dados];
    }

    /** GET financial/billing_documents/faturamento/{codigo} */
    public function faturamento($codigo)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $codigo = self::codigo($codigo);
        [$pdf, $erro, $dados] = $this->pdfFaturamento($codigo);
        if ($erro) {
            return $erro;
        }
        // Como o desktop: depois de gerar, marca a nota como impressa (com o log de impressão/reimpressão)
        $this->curl->request('POST', 'faturamentos/' . $codigo . '/impresso', ['http_errors' => false, 'json' => new \stdClass()]);
        return $this->entregarPdf($pdf, 'faturamento-' . ($dados->nota->numero ?? $codigo) . '.pdf');
    }

    /** GET financial/billing_documents/declaracao/{codigo} */
    public function declaracao($codigo)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_DECLARACAO)) {
            return $negado;
        }
        $codigo = self::codigo($codigo);
        [$dados, $erro] = $this->documentoApi($codigo, 'declaracao');
        if ($erro) {
            return $erro;
        }
        $html = view('financial/billing_documents/declaracao', $this->contexto($dados));
        return $this->entregarPdf(self::gerarPdf($html), 'declaracao-' . ($dados->nota->numero ?? $codigo) . '.pdf');
    }

    /** GET financial/billing_documents/remessa/{codigo} */
    public function remessa($codigo)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $codigo = self::codigo($codigo);
        [$dados, $erro] = $this->documentoApi($codigo, 'remessa');
        if ($erro) {
            return $erro;
        }
        $html = view('financial/billing_documents/remessa', $this->contexto($dados));
        return $this->entregarPdf(self::gerarPdf($html, 'landscape'), 'remessa-' . ($dados->nota->numero ?? $codigo) . '.pdf');
    }

    /** GET financial/billing_documents/envio/{codigo} */
    public function envio($codigo)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $codigo = self::codigo($codigo);
        [$dados, $erro] = $this->documentoApi($codigo, 'envio');
        if ($erro) {
            return $erro;
        }
        $html = view('financial/billing_documents/envio', $this->contexto($dados) + ['logo' => $this->logo($dados->remetente->filial ?? 0)]);
        return $this->entregarPdf(self::gerarPdf($html), 'declaracao-conteudo-' . ($dados->nota->numero ?? $codigo) . '.pdf');
    }

    /**
     * POST financial/billing_documents/email/{codigo} — corpo JSON { para, mensagem }. Gera o PDF do faturamento e a API
     * envia (POST /faturamentos/:id/email_faturamento). Responde JSON com o status e a mensagem da API.
     */
    public function email($codigo)
    {
        if (!has_permission(self::PERMISSAO_EMAIL)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO_EMAIL)]);
        }
        $codigo = self::codigo($codigo);
        $corpo = $this->request->getJSON(true) ?? [];
        [$pdf, $erro, $dados] = $this->pdfFaturamento($codigo);
        if ($erro) {
            return $this->response->setStatusCode($erro->getStatusCode())->setJSON(['message' => (string) $erro->getBody()]);
        }
        $resposta = $this->curl->request('POST', 'faturamentos/' . $codigo . '/email_faturamento', [
            'http_errors' => false,
            'timeout' => 120,
            'json' => [
                'para' => mb_substr(trim((string) ($corpo['para'] ?? '')), 0, 2000),
                'mensagem' => mb_substr(trim((string) ($corpo['mensagem'] ?? '')), 0, 2000),
                'pdf' => base64_encode($pdf),
                'arquivo' => 'faturamento-' . preg_replace('/\D/', '', (string) ($dados->nota->numero ?? $codigo)) . '.pdf',
            ],
        ]);
        $retorno = json_decode((string) $resposta->getBody(), true);
        return $this->response->setStatusCode($resposta->getStatusCode() ?: 502)
            ->setJSON(is_array($retorno) ? $retorno : ['message' => 'Não foi possível enviar o e-mail agora. Tente novamente.']);
    }

    /* ------------------------------------------------------------------ informações fiscais dos produtos */

    /** Filtros da listagem do Gerenciador (os mesmos de Billings::exportar). */
    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'        => mb_substr($g('texto'), 0, 100),
            'ent_sai'      => in_array($g('ent_sai'), ['E', 'S'], true) ? $g('ent_sai') : '',
            'filial'       => ctype_digit($g('filial')) ? $g('filial') : '',
            'serie'        => ctype_digit($g('serie')) ? $g('serie') : '',
            'situacao_nfe' => array_key_exists($g('situacao_nfe'), self::SITUACOES_NFE) ? $g('situacao_nfe') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'avancado'     => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [['E' => 'Entradas', 'S' => 'Saídas'][$f['ent_sai']] ?? 'Entradas e saídas'];
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['serie'] !== '') $partes[] = 'Série ' . $f['serie'];
        if ($f['situacao_nfe'] !== '') $partes[] = 'NF-e ' . mb_strtolower(self::SITUACOES_NFE[$f['situacao_nfe']]);
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = 'Período ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    /** GET financial/billing_documents/exportar/fiscais/{xlsx|csv}?<filtros da listagem> */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $filtros = $this->filtros();
        $resposta = $this->curl->request('GET', 'faturamentos/informacoes_fiscais', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter(array_diff_key($filtros, ['avancado_texto' => 1]), fn($v) => $v !== ''), ['limit' => -1, 'offset' => 0]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar as informações fiscais dos produtos agora. Volte e tente novamente.');
        }

        $linhas = [[
            'Empresa', 'Série', 'Número NF', 'Data saída/entrada', 'Tipo', 'Cliente/Fornecedor', 'CNPJ/CPF', 'Situação NF-e', 'Total NF',
            'Item', 'Produto/Serviço', 'Código', 'Descrição', 'NCM', 'CFOP', 'CST/CSOSN', 'CST IPI', 'CST PIS', 'CST COFINS',
            'Quantidade', 'Total do item', 'Desconto',
            'Base ICMS', '% ICMS', 'Valor ICMS', 'Base ICMS ST', '% ICMS ST', 'Valor ICMS ST', 'Base IPI', '% IPI', 'Valor IPI',
            'Base PIS', '% PIS', 'Valor PIS', 'Base COFINS', '% COFINS', 'Valor COFINS', 'Base FCP', '% FCP', 'Valor FCP',
            'Base FCP ST', '% FCP ST', 'Valor FCP ST', 'Valor DIFAL', 'Base ISS', '% ISS', 'Valor ISS',
        ]];
        $f = fn($v) => (float) ($v ?? 0);
        foreach ($dados->data as $l) {
            $linhas[] = [
                (int) ($l->filial ?? 0), $l->serie ?? '', $l->numero ?? '', self::data($l->data ?? ''),
                ($l->ent_sai ?? '') === 'E' ? 'Entrada' : 'Saída', $l->nome ?? '', $l->documento ?? '',
                self::SITUACOES_NFE[$l->situacao_nfe ?? ''] ?? ($l->situacao_nfe ?? ''), $f($l->total_nf),
                (int) ($l->item ?? 0), ($l->tipo_item ?? '') === 'S' ? 'Serviço' : 'Produto', (int) ($l->codigo ?? 0), $l->descricao ?? '',
                $l->ncm ?? '', $l->cfop ?? '', $l->cst ?? '', $l->cst_ipi ?? '', $l->cst_pis ?? '', $l->cst_cofins ?? '',
                $f($l->quantidade), $f($l->total), $f($l->desconto),
                $f($l->base_icms), $f($l->aliq_icms), $f($l->valor_icms), $f($l->base_st), $f($l->aliq_st), $f($l->valor_st),
                $f($l->base_ipi), $f($l->aliq_ipi), $f($l->valor_ipi), $f($l->base_pis), $f($l->aliq_pis), $f($l->valor_pis),
                $f($l->base_cofins), $f($l->aliq_cofins), $f($l->valor_cofins), $f($l->base_fcp), $f($l->aliq_fcp), $f($l->valor_fcp),
                $f($l->base_fcpst), $f($l->aliq_fcpst), $f($l->valor_fcpst), $f($l->valor_difal), $f($l->base_iss), $f($l->aliq_iss), $f($l->valor_iss),
            ];
        }
        $descricao = $this->descreverFiltros($filtros);
        if (!empty($dados->limitado)) {
            $descricao .= ' · Limitado aos primeiros ' . number_format((int) $dados->limite, 0, ',', '.') . ' itens: refine os filtros para exportar o restante';
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'informacoes-fiscais-produtos-' . date('Ymd-Hi');
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            // Série, número, documento, NCM, CFOP e CSTs como texto (zeros à esquerda)
            : $exportacao->xlsx($arquivo, 'Informações fiscais', $linhas, $descricao, [2, 3, 7, 14, 15, 16, 17, 18, 19], 'D2');
    }

    private static function data($valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }
}
