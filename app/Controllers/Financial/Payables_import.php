<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date as DataExcel;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Financeiro > Utilitários > Importar contas a pagar (uImportarContasPagar.pas do desktop). O front lê a planilha
 * (XLSX, XLS ou CSV, no layout do desktop) e manda as linhas para a API conferir (POST /contas_pagar/importacao/conferir)
 * e gravar (POST /contas_pagar/importacao, tudo ou nada). Permissão 115.18.
 */
class Payables_import extends BaseController
{
    private const PERMISSAO = '115.18';
    private const COLUNAS = ['FILIAL', 'DOCUMENTO', 'FORNECEDOR', 'NOME', 'VALOR', 'VENCIMENTO', 'HISTORICO', 'CENTRO_CUSTO', 'TIPO_PAGAMENTO',
        'DATA_LANCAMENTO', 'SERIE', 'COMPETENCIA', 'PLANO_FINANCEIRO', 'CNPJ/CPF', 'PROJETO', 'ATIVIDADE'];
    // Colunas de data (índice a partir de 0): VENCIMENTO e DATA_LANCAMENTO
    private const DATAS = [5, 9];
    private const LIMITE = 2000;

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'payables_import') === false ? $anterior : base_url('financial/payments'));
        }
        return view('financial/payables_import/index', [
            'pagetitle' => 'Importar contas a pagar',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'colunas' => self::COLUNAS,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/financial/payables_import/index.js'],
        ]);
    }

    /** GET financial/payables_import/modelo — planilha modelo com o cabeçalho e uma linha de exemplo. */
    public function modelo()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody('Sem permissão (115.18).');
        }
        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Contas a pagar');
        $aba->fromArray([self::COLUNAS, [1, 'NF 1234-1', 101, 'Fornecedor exemplo', 1500.75, date('d/m/Y', strtotime('+30 days')), 'Compra de material', 0, 1,
            date('d/m/Y'), 0, date('m/Y', strtotime('+30 days')), 0, '', '', '']], null, 'A1', true);
        $aba->getStyle('A1:P1')->getFont()->setBold(true);
        foreach (range('A', 'P') as $coluna) {
            $aba->getColumnDimension($coluna)->setAutoSize(true);
        }
        $aba->getStyle('E2')->getNumberFormat()->setFormatCode('#,##0.00');
        // Documento e CNPJ/CPF como texto (não perdem zeros)
        $aba->getStyle('B:B')->getNumberFormat()->setFormatCode('@');
        $aba->getStyle('N:N')->getNumberFormat()->setFormatCode('@');
        ob_start();
        (new Xlsx($planilha))->save('php://output');
        $conteudo = ob_get_clean();
        return $this->response->download('modelo_importacao_contas_a_pagar.xlsx', $conteudo)
            ->setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    /**
     * POST financial/payables_import/ler (multipart: arquivo) — lê XLSX, XLS ou CSV (separado por ; ou ,) e devolve
     * { cabecalho, linhas, numeros } (número de cada linha na planilha) com as datas do Excel convertidas para AAAA-MM-DD.
     */
    public function ler()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO)]);
        }
        $arquivo = $this->request->getFile('arquivo');
        if (!$arquivo || !$arquivo->isValid()) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha o arquivo da planilha (XLSX, XLS ou CSV).']);
        }
        $extensao = strtolower($arquivo->getClientExtension());
        if (!in_array($extensao, ['xlsx', 'xls', 'csv', 'txt'], true) || $arquivo->getSize() > 10 * 1024 * 1024) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Use uma planilha XLSX, XLS ou CSV de até 10 MB.']);
        }
        try {
            if (in_array($extensao, ['csv', 'txt'], true)) {
                $leitor = IOFactory::createReader('Csv');
                $conteudo = (string) file_get_contents($arquivo->getTempName());
                $primeira = strtok($conteudo, "\n") ?: '';
                $leitor->setDelimiter(substr_count($primeira, ';') >= substr_count($primeira, ',') ? ';' : ',');
                $leitor->setInputEncoding(mb_check_encoding($conteudo, 'UTF-8') ? 'UTF-8' : 'ISO-8859-1');
            } else {
                $leitor = IOFactory::createReaderForFile($arquivo->getTempName());
            }
            $aba = $leitor->load($arquivo->getTempName())->getActiveSheet();
        } catch (\Throwable $e) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Não foi possível ler a planilha. Confira se o arquivo é XLSX, XLS ou CSV e se não está protegido.']);
        }

        $cabecalho = [];
        for ($c = 1; $c <= count(self::COLUNAS); $c++) {
            $cabecalho[] = trim((string) $aba->getCell([$c, 1])->getValue());
        }
        $linhas = [];
        $numeros = [];
        $ultima = min($aba->getHighestRow(), self::LIMITE + 2);
        for ($r = 2; $r <= $ultima; $r++) {
            $linha = [];
            $vazia = true;
            for ($c = 1; $c <= count(self::COLUNAS); $c++) {
                $celula = $aba->getCell([$c, $r]);
                $valor = $celula->getCalculatedValue();
                if (in_array($c - 1, self::DATAS, true) && is_numeric($valor) && DataExcel::isDateTime($celula)) {
                    $valor = DataExcel::excelToDateTimeObject($valor)->format('Y-m-d');
                } elseif (is_string($valor)) {
                    $valor = trim($valor);
                } elseif (is_float($valor) && floor($valor) == $valor && in_array($c - 1, [0, 2, 7, 8, 10, 12, 14, 15], true)) {
                    $valor = (int) $valor;
                }
                if ($valor !== null && $valor !== '') {
                    $vazia = false;
                }
                $linha[] = $valor;
            }
            if (!$vazia) {
                $linhas[] = $linha;
                $numeros[] = $r;
            }
        }
        return $this->response->setJSON([
            'arquivo' => $arquivo->getClientName(),
            'cabecalho' => $cabecalho,
            'linhas' => $linhas,
            'numeros' => $numeros,
            'excedeu' => $aba->getHighestRow() > self::LIMITE + 1,
        ]);
    }
}
