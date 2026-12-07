<?php

namespace App\Libraries;

/**
 * Exportação dos dashboards anuais do Financeiro (Competência anual e Caixa anual): a árvore dos planos com uma coluna
 * por mês e o total do ano, mais os totais de cada mês. XLSX com duas abas (Planos e Meses), CSV só com os planos e PDF
 * em paisagem.
 *
 *   $planos: [['codigo' => '01.02', 'nome' => 'Vendas', 'nivel' => 2, 'tipo' => 'Receita', 'valores' => [12 números], 'total' => n]]
 *   $meses:  [12 × ['entradas' => n, 'saidas' => n, 'resultado' => n]] (saídas positivas)
 *   $rotulos: ['entradas' => 'Receitas', 'saidas' => 'Despesas']
 */
class DashboardAnual
{
    public const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    private const MESES_LONGOS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

    public static function exportar(Exportacao $exportacao, string $formato, string $arquivo, string $titulo, array $planos, array $meses, array $rotulos, string $filtros)
    {
        $soma = fn($campo) => round(array_sum(array_column($meses, $campo)), 2);

        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Plano financeiro']];
            foreach (self::MESES as $m) {
                $colunas[] = ['titulo' => $m, 'classe' => 'num direita'];
            }
            $colunas[] = ['titulo' => 'Total', 'classe' => 'num direita'];
            $n = fn($v) => abs((float) $v) < 0.005 ? '–' : number_format((float) $v, 2, ',', '.');
            $saida = [];
            foreach ($planos as $p) {
                $nome = ($p['codigo'] === '—' ? '' : $p['codigo'] . ' ') . $p['nome'];
                $saida[] = array_merge([str_repeat("\u{00A0}\u{00A0}", max($p['nivel'] - 1, 0)) . $nome], array_map($n, $p['valores']), [$n($p['total'])]);
            }
            foreach ([[$rotulos['entradas'], 'entradas', 1], [$rotulos['saidas'], 'saidas', -1], ['Resultado', 'resultado', 1]] as [$rotulo, $campo, $sinal]) {
                $saida[] = array_merge([$rotulo], array_map(fn($m) => $n($m[$campo] * $sinal), $meses), [$n($soma($campo) * $sinal)]);
            }
            return $exportacao->pdf($arquivo, $titulo, $colunas, $saida, $filtros, 'landscape', [
                'estilos' => 'table.lista th, table.lista td { font-size: 6.5px; padding: 2px 3px; }',
                'total' => count($planos),
            ]);
        }

        $cabecalho = array_merge(['Código', 'Plano financeiro', 'Nível', 'Tipo'], self::MESES, ['Total']);
        $linhas = [$cabecalho];
        foreach ($planos as $p) {
            $linhas[] = array_merge([$p['codigo'], $p['nome'], $p['nivel'], $p['tipo']], array_map('floatval', $p['valores']), [(float) $p['total']]);
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }

        $porMes = [['Mês', $rotulos['entradas'], $rotulos['saidas'], 'Resultado']];
        foreach ($meses as $i => $m) {
            $porMes[] = [self::MESES_LONGOS[$i], (float) $m['entradas'], (float) $m['saidas'], (float) $m['resultado']];
        }
        $porMes[] = ['Total do ano', $soma('entradas'), $soma('saidas'), $soma('resultado')];

        return $exportacao->xlsxAbas($arquivo, $titulo, [
            'Planos' => ['linhas' => $linhas, 'texto' => [1], 'congelar' => 'C2'],
            'Meses' => ['linhas' => $porMes, 'texto' => [], 'congelar' => 'B2'],
        ], $filtros);
    }

    public static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }
}
