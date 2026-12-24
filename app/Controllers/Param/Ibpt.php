<?php

namespace App\Controllers\Param;

use App\Libraries\Exportacao;

/**
 * Parâmetros > Tabela IBPT (SAX desktop: Configuração > Importação de Dados, uImportacaoPlanilhaIBPT.pas): percentuais
 * aproximados dos tributos por NCM, NBS e serviço, a vigência da tabela e a importação do arquivo. API /ibpt. Usa a
 * página e a exportação de Events_base.
 */
class Ibpt extends Events_base
{
    // 1072 - Tabela IBPT: 01 Consultar, 02 Importar, 03 Relatórios (criada pelo Maestria ERP)
    protected const PERMISSAO = '1072.01';
    protected const PERMISSAO_RELATORIO = '1072.03';
    protected const TITULO = 'Tabela IBPT';
    protected const PAGINA = 'ibpt';
    protected const ROTA = 'ibpt';
    protected const COLUNAS = 'codigo,descricao,tipo,nacional,importado,estadual,municipal';
    protected const FILTROS = ['texto', 'tipo', 'avancado'];
    protected const ARQUIVO = 'tabela-ibpt';
    protected const RELATORIO = 'Tabela IBPT: percentuais aproximados dos tributos';

    private const TIPOS = [0 => 'NCM', 1 => 'NBS', 2 => 'Serviço (LC 116)'];

    protected function contexto(): array
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        return parent::contexto() + ['aviso_importar' => bloqueio_permissao('1072.02')];
    }

    protected function desenhos(): array
    {
        return [
            'codigo'    => fn($c) => [[$c->rotulo, fn($r) => self::codigo($r), true]],
            'tipo_item' => fn($c) => [[$c->rotulo, fn($r) => self::TIPOS[(int) $r->tipo] ?? '', false]],
            'aliquota'  => fn($c) => [[$c->rotulo . ' (%)', fn($r) => round((float) ($r->{$c->dado} ?? 0), 2), false]],
        ];
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, array $registros, string $filtros)
    {
        $colunas = [
            ['titulo' => 'Código', 'largura' => '13%'],
            ['titulo' => 'Descrição', 'largura' => '43%'],
            ['titulo' => 'Tipo', 'largura' => '12%'],
            ['titulo' => 'Nacional (%)', 'largura' => '8%', 'classe' => 'num'],
            ['titulo' => 'Importado (%)', 'largura' => '8%', 'classe' => 'num'],
            ['titulo' => 'Estadual (%)', 'largura' => '8%', 'classe' => 'num'],
            ['titulo' => 'Municipal (%)', 'largura' => '8%', 'classe' => 'num'],
        ];
        $numero = fn($v) => number_format((float) $v, 2, ',', '.');
        $linhas = array_map(fn($r) => [
            ['texto' => self::codigo($r), 'sub' => (int) $r->ex ? 'EX ' . $r->ex : ''], $r->descricao, self::TIPOS[(int) $r->tipo] ?? '',
            $numero($r->nacional), $numero($r->importado), $numero($r->estadual), $numero($r->municipal),
        ], $registros);
        return $exportacao->pdf($arquivo, self::RELATORIO, $colunas, $linhas, $filtros);
    }

    /** 01012100 → 0101.21.00 (NCM), 101011000 → 1.0101.10.00 (NBS), 0107 → 01.07 (serviço). */
    private static function codigo($r): string
    {
        $padroes = [0 => ['/^(\d{4})(\d{2})(\d{2})$/', '$1.$2.$3'], 1 => ['/^(\d)(\d{4})(\d{2})(\d{2})$/', '$1.$2.$3.$4'], 2 => ['/^(\d{2})(\d{2})$/', '$1.$2']];
        [$de, $para] = $padroes[(int) $r->tipo] ?? ['/^$/', ''];
        return preg_replace($de, $para, (string) $r->codigo);
    }
}
