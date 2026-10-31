<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Controller responsável pelo Painel de Operações estilo Kanban e Lista no módulo PPCP.
 */
class OperationsPanel extends BaseController
{
    protected $scripts_m = [];

    /**
     * Carrega a página do Painel de Operações.
     */
    public function index()
    {
        if ($negado = sem_permissao('400.01', 'ppcp/home')) {
            return $negado;
        }
        helper(['url', 'Form']);

        $data = [
            'pagetitle' => 'Painel de Operações',
            'controller' => '\App\Controllers\Ppcp\OperationsPanel',
            'method' => 'index',
            'styles' => [
                base_url('plugins/select2/css/select2.min.css'),
                base_url('plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css')
            ],
            'scripts' => [
                base_url('plugins/moment/moment.min.js'),
                base_url('plugins/select2/js/select2.full.min.js')
            ],
            'scripts_m' => [
                base_url('dist/js/ppcp/operations_panel.js?v=' . (file_exists(FCPATH . 'dist/js/ppcp/operations_panel.js') ? filemtime(FCPATH . 'dist/js/ppcp/operations_panel.js') : time()))
            ]
        ];

        // Carrega a view correspondente
        return view('ppcp/operations_panel', $data);
    }

    /**
     * Gera e exibe em stream inline o PDF da etiqueta no formato oficial AMPLISIGN (100mm x 70mm).
     */
    public function etiquetaRetalho()
    {
        if ($negado = sem_permissao('400.01', 'ppcp/home')) {
            return $negado;
        }
        $rawRetalhos = $this->request->getPost('retalhos') ?? $this->request->getGet('retalhos');
        $retalhosList = [];

        if (!empty($rawRetalhos)) {
            if (is_string($rawRetalhos)) {
                $decoded = json_decode($rawRetalhos, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    $retalhosList = $decoded;
                }
            } elseif (is_array($rawRetalhos)) {
                $retalhosList = $rawRetalhos;
            }
        }

        $etiquetas = [];
        foreach ($retalhosList as $item) {
            $codigo = trim((string)($item['codigo'] ?? ''));
            $descricao = trim((string)($item['descricao'] ?? 'RETALHO DE PRODUÇÃO'));

            // Código - Nome do Cliente
            $codCli = trim((string)($item['cliente_codigo'] ?? ''));
            $nomeCli = trim((string)($item['cliente_nome'] ?? ''));
            $clienteCompleto = '';
            if ($codCli !== '' && $nomeCli !== '') {
                $clienteCompleto = $codCli . ' - ' . $nomeCli;
            } elseif ($nomeCli !== '') {
                $clienteCompleto = $nomeCli;
            } elseif ($codCli !== '') {
                $clienteCompleto = $codCli;
            } elseif (!empty($item['cliente'])) {
                $clienteCompleto = trim((string)$item['cliente']);
            }
            if (mb_strlen($clienteCompleto) > 36) {
                $clienteCompleto = mb_substr($clienteCompleto, 0, 33) . '...';
            }

            $obra = trim((string)($item['obra'] ?? ''));
            if (mb_strlen($obra) > 52) {
                $obra = mb_substr($obra, 0, 49) . '...';
            }

            $cidade = trim((string)($item['cliente_cidade'] ?? ($item['cidade'] ?? '')));
            if (mb_strlen($cidade) > 32) {
                $cidade = mb_substr($cidade, 0, 29) . '...';
            }

            // Código e descrição do produto dividida de forma segura em 2 linhas
            $descProdCompleta = '';
            if ($codigo !== '' && $descricao !== '') {
                $descProdCompleta = $codigo . ' - ' . $descricao;
            } else {
                $descProdCompleta = $descricao !== '' ? $descricao : $codigo;
            }

            $descParts = explode("\n", wordwrap($descProdCompleta, 38, "\n"));
            $descLinha1 = $descParts[0] ?? '';
            if (mb_strlen($descLinha1) > 46) {
                $descLinha1 = mb_substr($descLinha1, 0, 43) . '...';
            }
            $descLinha2 = '';
            if (count($descParts) > 1) {
                $descLinha2 = trim(implode(' ', array_slice($descParts, 1)));
                if (mb_strlen($descLinha2) > 58) {
                    $descLinha2 = mb_substr($descLinha2, 0, 55) . '...';
                }
            }

            $nomeFantasia = trim((string)($item['nome_fantasia'] ?? ($item['empresa_nome_fantasia'] ?? ($item['empresa'] ?? ''))));
            if ($nomeFantasia === '') {
                $nomeFantasia = 'AMPLISIGN';
            }

            $etiquetas[] = [
                'nome_fantasia' => $nomeFantasia,
                'empresa_nome_fantasia' => $nomeFantasia,
                'cliente' => $clienteCompleto,
                'op' => trim((string)($item['producao'] ?? ($item['op'] ?? ''))),
                'obra' => $obra,
                'cidade' => $cidade,
                'uf' => trim((string)($item['cliente_uf'] ?? ($item['uf'] ?? ''))),
                'codigo_produto' => $codigo,
                'descricao_produto' => $descProdCompleta,
                'desc_linha1' => $descLinha1,
                'desc_linha2' => $descLinha2,
                'quantidade' => (float)($item['quantidade'] ?? 1),
                'unidade' => (string)($item['unidade'] ?? 'UN')
            ];
        }

        $html = view('ppcp/etiqueta_retalho', ['etiquetas' => $etiquetas]);

        $options = new Options();
        $options->set('isHtml5ParserEnabled', true);
        $options->set('isRemoteEnabled', true);
        $options->set('defaultFont', 'Helvetica');

        $dompdf = new Dompdf($options);
        // Dimensões 100mm x 70mm em pontos (283.46pt x 198.42pt)
        $dompdf->setPaper([0, 0, 283.46, 198.42], 'portrait');
        $dompdf->loadHtml($html);
        $dompdf->render();

        return $this->response
            ->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="etiqueta_retalho.pdf"')
            ->setBody($dompdf->output());
    }
}
