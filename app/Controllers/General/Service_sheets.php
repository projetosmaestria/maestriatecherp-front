<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\LeitorPlanilha;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Venda e Faturamento > Utilitários > Importação Planilha de Serviços (TFrmConsultaImportacaoPlanilhaServicos do
 * desktop): lista das planilhas importadas, importação (o front lê a planilha em general/service_sheets/ler e a API
 * confere e grava), geração dos pedidos, recálculo dos tributos, lote de faturamento e exclusão. Os dados e as regras
 * ficam na API /planilha_servicos. O relatório (FastReport) continua no SAX desktop.
 *
 * Permissões: 019.04 para a tela (o desktop não pedia nenhuma) e 331.02 para formar o lote.
 */
class Service_sheets extends BaseController
{
    private const PERMISSAO = '019.04';
    private const COLUNAS = ['SERVIÇO', 'UF', 'CIDADE', 'CENTRO DE CUSTO', 'PROJETO', 'CONTRATO', 'PEDIDO', 'ITEM', 'VALOR', 'NOVA FILIAL'];
    private const LIMITE = 5000;

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/service_sheets/index', [
            'pagetitle' => 'Planilha de Serviços',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'colunas' => self::COLUNAS,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/toastr/toastr.min.js',
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            ],
            'scripts_m' => ['/dist/js/general/service_sheets/index.js'],
        ]);
    }

    /** POST general/service_sheets/ler (multipart: arquivo) — as linhas da planilha (colunas A..J). */
    public function ler()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO)]);
        }
        $r = (new LeitorPlanilha())->ler($this->request->getFile('arquivo'), count(self::COLUNAS), self::LIMITE);
        return isset($r['erro']) ? $this->response->setStatusCode(422)->setJSON(['message' => $r['erro']]) : $this->response->setJSON($r);
    }

    /** GET general/service_sheets/modelo — planilha modelo com o cabeçalho e uma linha de exemplo. */
    public function modelo()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody('Sem permissão (019.04).');
        }
        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Serviços');
        $aba->fromArray([self::COLUNAS, ['APLICAÇÃO DO SERVIÇO', 'PR', 'LONDRINA', 'NOME DO CENTRO DE CUSTO', 'NOME DO PROJETO', '4100000000', '5100000001', '10', 1500.75, '2']], null, 'A1', true);
        $aba->getStyle('A1:J1')->getFont()->setBold(true);
        foreach (range('A', 'J') as $coluna) {
            $aba->getColumnDimension($coluna)->setAutoSize(true);
        }
        foreach (['F', 'G', 'H', 'J'] as $coluna) {
            $aba->getStyle("{$coluna}:{$coluna}")->getNumberFormat()->setFormatCode('@');
        }
        $aba->getStyle('I2')->getNumberFormat()->setFormatCode('#,##0.00');
        ob_start();
        (new Xlsx($planilha))->save('php://output');
        return $this->response->download('modelo_planilha_servicos.xlsx', ob_get_clean())
            ->setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
}
