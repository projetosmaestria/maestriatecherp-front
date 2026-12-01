<?php

namespace App\Libraries;

use CodeIgniter\HTTP\Files\UploadedFile;
use PhpOffice\PhpSpreadsheet\IOFactory;

/**
 * Leitura de planilha enviada pela tela (XLSX, XLS ou CSV) para as importações que mandam as linhas à API
 * (Importação de Produtos, Planilha de Serviços). Devolve as células na ordem das colunas, a partir da linha 2 (a 1 é o
 * cabeçalho), com o número de cada linha na planilha, como as telas do desktop que liam com LoadFromXLS.
 *
 *   $r = (new LeitorPlanilha())->ler($this->request->getFile('arquivo'), 15, 5000);
 *   // ['arquivo' => 'x.xlsx', 'cabecalho' => [...], 'linhas' => [[...], ...], 'numeros' => [2, 3, ...], 'excedeu' => false]
 *   // ou ['erro' => 'mensagem'] quando o arquivo não serve
 */
class LeitorPlanilha
{
    private const EXTENSOES = ['xlsx', 'xls', 'csv', 'txt'];
    private const TAMANHO_MAXIMO = 10 * 1024 * 1024;

    public function ler(?UploadedFile $arquivo, int $colunas, int $limite): array
    {
        if (!$arquivo || !$arquivo->isValid()) {
            return ['erro' => 'Escolha o arquivo da planilha (XLSX, XLS ou CSV).'];
        }
        $extensao = strtolower($arquivo->getClientExtension());
        if (!in_array($extensao, self::EXTENSOES, true) || $arquivo->getSize() > self::TAMANHO_MAXIMO) {
            return ['erro' => 'Use uma planilha XLSX, XLS ou CSV de até 10 MB.'];
        }
        try {
            $aba = $this->abrir($arquivo, $extensao)->getActiveSheet();
        } catch (\Throwable $e) {
            return ['erro' => 'Não foi possível ler a planilha. Confira se o arquivo é XLSX, XLS ou CSV e se não está protegido.'];
        }

        $cabecalho = [];
        for ($c = 1; $c <= $colunas; $c++) {
            $cabecalho[] = trim((string) $aba->getCell([$c, 1])->getValue());
        }
        $linhas = [];
        $numeros = [];
        $ultima = min($aba->getHighestRow(), $limite + 1);
        for ($r = 2; $r <= $ultima; $r++) {
            $linha = [];
            $vazia = true;
            for ($c = 1; $c <= $colunas; $c++) {
                $valor = $aba->getCell([$c, $r])->getCalculatedValue();
                if (is_string($valor)) {
                    $valor = trim($valor);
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
        return [
            'arquivo' => $arquivo->getClientName(),
            'cabecalho' => $cabecalho,
            'linhas' => $linhas,
            'numeros' => $numeros,
            'excedeu' => $aba->getHighestRow() > $limite + 1,
        ];
    }

    private function abrir(UploadedFile $arquivo, string $extensao)
    {
        if (in_array($extensao, ['csv', 'txt'], true)) {
            $leitor = IOFactory::createReader('Csv');
            $conteudo = (string) file_get_contents($arquivo->getTempName());
            $primeira = strtok($conteudo, "\n") ?: '';
            $leitor->setDelimiter(substr_count($primeira, ';') >= substr_count($primeira, ',') ? ';' : ',');
            $leitor->setInputEncoding(mb_check_encoding($conteudo, 'UTF-8') ? 'UTF-8' : 'ISO-8859-1');
            return $leitor->load($arquivo->getTempName());
        }
        return IOFactory::createReaderForFile($arquivo->getTempName())->load($arquivo->getTempName());
    }
}
