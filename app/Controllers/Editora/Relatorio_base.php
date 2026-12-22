<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;
use App\Libraries\TabelaPdf;

/**
 * Base dos relatórios gerenciais da Editora: a tela mostra o resultado (public/dist/js/editora/relatorio.js) e aqui
 * saem os arquivos, com os mesmos filtros. Quem abre a tela pode exportar: é a mesma permissão.
 */
abstract class Relatorio_base extends Editora_base
{
    /** Rota do relatório na API e os filtros que ela aceita. */
    protected const ROTA = '';
    protected const FILTROS = [];
    protected const ARQUIVO = '';
    protected const FORMATOS = ['csv', 'xlsx', 'pdf'];

    /** Linhas da planilha, com o cabeçalho na primeira. */
    abstract protected function linhas(object $dados): array;

    /** Colunas (a partir de 1) gravadas como texto na planilha. */
    protected function colunasTexto(object $dados): array
    {
        return [];
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        throw new \LogicException('Relatório sem versão em PDF.');
    }

    protected function xlsx(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        return $exportacao->xlsx($arquivo, static::TITULO, $this->linhas($dados), $filtros, $this->colunasTexto($dados));
    }

    /** GET editora/<PAGINA>/exportar/{csv|xlsx|pdf}?<filtros da API>&filtros_texto= */
    public function exportar($formato = 'xlsx')
    {
        $formato = $this->prepararExportacao($formato, static::FORMATOS);
        if ($negado = sem_permissao(static::PERMISSAO)) {
            return $negado;
        }
        [$dados, $recusa] = $this->consultarApi(static::ROTA, $this->filtrosDaUrl(static::FILTROS) + $this->parametros($formato));
        if ($recusa) {
            return $recusa;
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = static::ARQUIVO . '-' . date('Ymd-Hi');
        $filtros = $this->textoDosFiltros();
        switch ($formato) {
            case 'csv':
                return $exportacao->csv($arquivo, $this->linhas($dados));
            case 'xlsx':
                return $this->xlsx($exportacao, $arquivo, $dados, $filtros);
            default:
                return $this->recusarPdfGrande($this->totalDeRegistros($dados)) ?? $this->pdf($exportacao, $arquivo, $dados, $filtros);
        }
    }

    /** Linhas que sairiam no PDF. */
    protected function totalDeRegistros(object $dados): int
    {
        return (int) ($dados->total ?? 0);
    }

    /** Parâmetros fixos da consulta (ex.: sem paginação). */
    protected function parametros(string $formato): array
    {
        return [];
    }

    /*
     * Listas descritas em colunas [título, campo, tipo, largura no PDF], com os tipos texto, inteiro, data, valor,
     * quantidade, envio e sim_nao.
     */

    private const A_DIREITA = ['valor', 'inteiro', 'quantidade'];

    /** Tabela do PDF; $total: textos da linha de total, ou true para somar as colunas de valor. */
    protected function tabela(array $colunas, array $registros, $total = []): string
    {
        if ($total === true) {
            $total = array_map(fn($c) => $c[2] === 'valor' ? self::valor(array_sum(array_column($registros, $c[1]))) : '', $colunas);
        }
        return TabelaPdf::html(array_map(fn($c) => [$c[0], $c[3], in_array($c[2], self::A_DIREITA, true)], $colunas), $this->celulas($colunas, $registros), $total);
    }

    /** Aba da planilha: cabeçalho e linhas, com as colunas de texto marcadas. */
    protected function aba(array $colunas, array $registros): array
    {
        return ['linhas' => array_merge([array_column($colunas, 0)], $this->celulas($colunas, $registros, true)), 'texto' => $this->posicoesDeTexto($colunas)];
    }

    /** Posições (a partir de 1) das colunas de texto. */
    protected function posicoesDeTexto(array $colunas): array
    {
        return array_values(array_filter(range(1, count($colunas)), fn($i) => $colunas[$i - 1][2] === 'texto'));
    }

    protected function celulas(array $colunas, array $registros, bool $planilha = false): array
    {
        return array_map(fn($r) => array_map(fn($c) => $this->celula($r, $c, $planilha), $colunas), $registros);
    }

    /** Valor de uma coluna: número puro na planilha, texto formatado no PDF. */
    protected function celula(object $registro, array $coluna, bool $planilha = false)
    {
        $valor = $registro->{$coluna[1]} ?? '';
        switch ($coluna[2]) {
            case 'data':
                return self::data($valor);
            case 'valor':
                return $planilha ? (float) $valor : self::valor($valor);
            case 'quantidade':
                return $planilha ? (float) $valor : self::quantidade($valor);
            case 'envio':
                return $valor === 'ENVIADA' ? 'Enviada' : 'A enviar';
            case 'sim_nao':
                return $valor === 'S' ? 'Sim' : 'Não';
            default:
                return $valor;
        }
    }
}
