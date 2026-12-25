<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\ArquivosGerados;
use App\Libraries\CurlExportacao;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Faturamento > Exportação em lote (TForm_ExportarNFe do desktop, permissão 368): filtra os
 * faturamentos, CT-e ou MDF-e da empresa e exporta os marcados num .zip (os XML guardados no banco, com os eventos de
 * cancelamento, ou o DANFE em PDF da NF-e), envia cada um por e-mail ao destinatário ou gera a planilha.
 * O .zip e o e-mail ficam na API /exportacao_lote; aqui só a página e a planilha (o Excel do desktop).
 * O pacote do mês (todos os XML, API /pacote_xml) é gerado em segundo plano e avisado no sino; a tela inicial do
 * Contábil usa as mesmas rotas.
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

    /**
     * Agenda o pacote mensal de XML: cria a notificação "gerando" e devolve o código para o processamento.
     * POST general/batch_export/pacote  { filial, mes: AAAA-MM, recebidas, empresa (nome, só para o texto) }
     */
    public function pacoteAgendar()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO)]);
        }
        $corpo = $this->request->getJSON(true) ?? [];
        $filial = (int) ($corpo['filial'] ?? 0);
        $mes = (string) ($corpo['mes'] ?? '');
        if ($filial <= 0 || !preg_match('/^20\d{2}-(0[1-9]|1[0-2])$/', $mes) || $mes > date('Y-m')) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha a empresa e um mês que já começou.']);
        }
        $nome = mb_strimwidth(trim((string) ($corpo['empresa'] ?? '')), 0, 60, '…') ?: 'empresa ' . $filial;
        $titulo = 'Pacote de XML de ' . substr($mes, 5) . '/' . substr($mes, 0, 4) . ': ' . $nome;
        $resposta = $this->curl->request('POST', 'notificacao', ['http_errors' => false, 'json' => [
            'tipo'       => 'PACOTE_XML',
            'titulo'     => 'Gerando: ' . $titulo,
            'mensagem'   => 'Juntando os XML do mês. Você será avisado aqui quando terminar.',
            'situacao'   => 'P',
            'link'       => 'accounting/home',
            'parametros' => ['tela' => 'pacote_xml', 'filial' => $filial, 'mes' => $mes, 'recebidas' => !empty($corpo['recebidas']), 'titulo' => $titulo],
        ]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 201 || empty($dados->id)) {
            return $this->response->setStatusCode(502)->setJSON(['message' => 'Não foi possível iniciar a geração agora. Tente novamente.']);
        }
        return $this->response->setJSON(['id' => (int) $dados->id]);
    }

    /**
     * Gera o pacote agendado e grava o .zip (writable/uploads/<empresa>/relatorios/, apagado em 2 dias). Continua mesmo
     * que o usuário saia da página; o resultado vai para a notificação.
     * POST general/batch_export/pacote/processar/{id}
     */
    public function pacoteProcessar($id)
    {
        $id = (int) $id;
        session_write_close();
        ignore_user_abort(true);
        set_time_limit(0);
        ini_set('memory_limit', '2048M');

        $consulta = $this->curl->request('GET', 'notificacao/' . $id, ['http_errors' => false]);
        $n = json_decode((string) $consulta->getBody());
        if ($consulta->getStatusCode() !== 200 || ($n->situacao ?? '') !== 'P' || ($n->parametros->tela ?? '') !== 'pacote_xml') {
            return $this->response->setStatusCode(404)->setJSON(['message' => 'Pacote não encontrado ou já processado.']);
        }
        // Uma geração por notificação, mesmo se a requisição for repetida
        $trava = fopen(ArquivosGerados::pasta() . $id . '.trava', 'c');
        if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) {
            return $this->response->setStatusCode(409)->setJSON(['message' => 'O pacote já está sendo gerado.']);
        }

        $p = $n->parametros;
        $nome = ArquivosGerados::novoNome('zip');
        $caminho = ArquivosGerados::pasta() . $nome;
        try {
            $resposta = CurlExportacao::criar(curl_opts())->request('POST', 'pacote_xml/gerar', ['http_errors' => false, 'json' => [
                'filial' => (int) $p->filial, 'mes' => (string) $p->mes, 'recebidas' => !empty($p->recebidas) ? 'S' : 'N',
            ]]);
            $corpo = (string) $resposta->getBody();
            if ($resposta->getStatusCode() !== 200 || strncmp($corpo, "PK", 2) !== 0) {
                $erro = json_decode($corpo);
                throw new \RuntimeException(strip_tags(str_replace('<br>', ' ', $erro->message ?? 'Não foi possível gerar o pacote agora. Tente novamente.')));
            }
            if (file_put_contents($caminho, $corpo) !== strlen($corpo)) {
                throw new \RuntimeException('Não foi possível gravar o arquivo no servidor. Tente novamente.');
            }
            $resumo = json_decode(rawurldecode($resposta->getHeaderLine('X-Pacote-Resumo')));
            $this->curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao'     => 'C',
                'titulo'       => 'Pronto: ' . $p->titulo,
                'mensagem'     => trim(($resumo->texto ?? '') . (!empty($resumo->parcial) ? ' Só entraram as notas que você pode ver.' : '') . ' Disponível para baixar por 2 dias.'),
                'arquivo'      => $nome,
                'nome_arquivo' => $resumo->nome ?? ('xml-' . $p->mes . '-' . (int) $p->filial . '.zip'),
            ]]);
            $resultado = ['ok' => true];
        } catch (\Throwable $e) {
            @unlink($caminho);
            log_message('error', 'Pacote de XML em segundo plano ({id}): {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
            $this->curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao' => 'E',
                'titulo'   => 'Não gerado: ' . $p->titulo,
                'mensagem' => get_class($e) === \RuntimeException::class ? $e->getMessage() : 'Erro inesperado ao gerar o pacote. Tente novamente em alguns minutos.',
            ]]);
            $resultado = ['ok' => false];
        }
        flock($trava, LOCK_UN);
        fclose($trava);
        @unlink(ArquivosGerados::pasta() . $id . '.trava');
        return $this->response->setJSON($resultado);
    }
}
