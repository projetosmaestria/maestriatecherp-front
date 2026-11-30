<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Faturamento > Exportação em lote (TForm_ExportarNFe do desktop, permissão 368): filtra os
 * faturamentos, CT-e ou MDF-e da empresa e exporta os marcados num .zip (os XML guardados no banco, com os eventos de
 * cancelamento, ou o DANFE em PDF da NF-e), envia cada um por e-mail ao destinatário ou gera a planilha.
 * O .zip e o e-mail ficam na API /exportacao_lote; aqui só a página e a planilha (o Excel do desktop).
 */
class Batch_export extends BaseController
{
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > 368 - Exportação em Lote
    private const PERMISSAO = '368.01';
    private const DOCUMENTOS = ['notas', 'cte', 'mdfe'];
    private const LIMITE_PLANILHA = 1000;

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
        return view('general/batch_export/index', [
            'pagetitle' => 'Exportação em lote',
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
            'scripts_m' => ['/dist/js/general/batch_export/index.js'],
        ]);
    }

    private static function data($v): string
    {
        return $v ? date('d/m/Y H:i', strtotime((string) $v)) : '';
    }

    /**
     * Planilha dos documentos marcados (o formato EXCEL do desktop), em XLSX ou CSV.
     * POST general/batch_export/planilha/{xlsx|csv}  documento, ids (separados por vírgula), descricao
     */
    public function planilha($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['xlsx', 'csv'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $documento = in_array($this->request->getPost('documento'), self::DOCUMENTOS, true) ? $this->request->getPost('documento') : 'notas';
        $ids = array_slice(array_filter(array_map('trim', explode(',', (string) $this->request->getPost('ids')))), 0, self::LIMITE_PLANILHA);
        $resposta = $this->curl->request('POST', 'exportacao_lote/planilha', ['http_errors' => false, 'json' => ['documento' => $documento, 'ids' => $ids], 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a planilha agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem);
        }
        $descricao = mb_strimwidth(trim((string) $this->request->getPost('descricao')), 0, 600, '…');
        $arquivo = 'exportacao-' . $documento . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        if ($documento === 'notas') {
            // Colunas do Excel do desktop (qryExcel)
            $linhas = [['Filial', 'CNPJ emissor', 'Empresa', 'Status', 'Modelo', 'Número', 'Série', 'Chave de acesso', 'Transação', 'Protocolo', 'Data emissão',
                'CPF/CNPJ destinatário', 'Destinatário', 'Município', 'Natureza da operação', 'Retorno do órgão autorizador', 'Valor do documento', 'Base ICMS',
                'Valor ICMS', 'INSS', 'IRRF', 'CSLL', 'COFINS', 'PIS', 'ISS normal', 'ISS retido', 'Competência', 'Forma de pagamento']];
            foreach ($dados->linhas as $l) {
                $linhas[] = [(int) $l->filial, $l->cnpj_emissor, $l->empresa, $l->situacao, $l->modelo, (int) $l->numero, $l->serie, $l->chave, (int) $l->transacao,
                    $l->protocolo, self::data($l->emissao), $l->documento_destino, $l->destinatario, $l->cidade, $l->natureza, $l->retorno, (float) $l->total,
                    (float) $l->base_icms, (float) $l->icms, (float) $l->inss, (float) $l->irrf, (float) $l->csll, (float) $l->cofins, (float) $l->pis, (float) $l->iss,
                    (float) $l->iss_retido, $l->competencia, $l->forma_pagamento];
            }
            // Chave, protocolo e CPF/CNPJ como texto (colunas contadas a partir de 1; o Excel arredondaria os números grandes)
            $texto = [8, 10, 12];
        } else {
            $linhas = [['Filial', 'Documento', 'Série', 'Número', 'Chave de acesso', 'Destinatário/tomador', 'Cancelado']];
            foreach ($dados->linhas as $l) {
                $linhas[] = [(int) $l->filial, $l->modelo, $l->serie, (int) $l->numero, $l->chave, $l->destinatario, $l->cancelada ? 'Sim' : 'Não'];
            }
            $texto = [5];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Documentos', $linhas, $descricao, $texto);
    }
}
