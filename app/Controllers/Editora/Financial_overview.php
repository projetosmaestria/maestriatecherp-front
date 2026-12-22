<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;
use App\Libraries\TabelaPdf;

/**
 * Editora > Relatórios > Panorama financeiro (SAX desktop: u_relatorioPanoramaContratos.pas): contratado, faturado e
 * recebido dos contratos do período, por Editora, Pedagógico e Outros. API /editora/panorama_contratos.
 */
class Financial_overview extends Relatorio_base
{
    protected const PERMISSAO = '017.08';
    protected const TITULO = 'Panorama financeiro';
    protected const PAGINA = 'financial_overview';
    protected const ROTA = 'editora/panorama_contratos';
    protected const FILTROS = ['cadastro_inicio', 'cadastro_fim', 'empresa', 'situacoes', 'grupos', 'transacoes', 'sintetico', 'itens'];
    protected const ARQUIVO = 'panorama-financeiro';

    /** Colunas de cada lista: [título, campo, tipo (texto|data|valor|inteiro|quantidade), largura no PDF]. */
    private const LISTAS = [
        'lista_contratos'    => ['Contratos', [['Contrato', 'codigo', 'inteiro', 8], ['Cadastro', 'data_cadastro', 'data', 9], ['Situação', 'situacao_nome', 'texto', 13], ['Cliente', 'cliente_nome', 'texto', 28], ['Cidade', 'cidade', 'texto', 14],
            ['Desconto', 'desconto', 'valor', 9], ['Frete', 'frete', 'valor', 8], ['Valor', 'valor', 'valor', 11]]],
        'lista_faturas'      => ['Notas emitidas', [['Contrato', 'contrato', 'inteiro', 12], ['Nota', 'nota', 'texto', 18], ['Emissão', 'emissao', 'data', 14], ['Cliente', 'cliente_nome', 'texto', 41], ['Valor', 'valor', 'valor', 15]]],
        'lista_recebimentos' => ['Recebimentos', [['Contrato', 'contrato', 'inteiro', 9], ['Nota', 'nota', 'texto', 12], ['Documento', 'documento', 'texto', 14], ['Parcela', 'parcela', 'inteiro', 7], ['Cliente', 'cliente_nome', 'texto', 24],
            ['Vencimento', 'vencimento', 'data', 9], ['Pagamento', 'pagamento', 'data', 9], ['Valor', 'valor', 'valor', 8], ['Recebido', 'pago', 'valor', 8]]],
        'itens'              => ['Produtos e serviços', [['Cód.', 'codigo', 'inteiro', 10], ['Descrição', 'nome', 'texto', 50], ['Quantidade', 'quantidade', 'quantidade', 18], ['Valor', 'valor', 'valor', 22]]],
        'por_recebimento'    => ['Por tipo de recebimento', [['Tipo de recebimento', 'nome', 'texto', 34], ['Títulos', 'titulos', 'inteiro', 10], ['Valor', 'valor', 'valor', 14], ['Desconto', 'desconto', 'valor', 14], ['Acréscimo', 'acrescimo', 'valor', 14], ['Recebido', 'pago', 'valor', 14]]],
    ];
    private const RESUMO = [['Grupo', 'nome', 'texto', 22], ['Contratos', 'contratos', 'inteiro', 10], ['Contratado', 'contratado', 'valor', 15], ['Notas', 'notas', 'inteiro', 9], ['Faturado', 'faturado', 'valor', 15],
        ['Títulos', 'titulos', 'inteiro', 9], ['Recebido', 'recebido', 'valor', 20]];

    /** CSV: o resumo por grupo. As listas saem na planilha, uma por aba. */
    protected function linhas(object $dados): array
    {
        return $this->aba(self::RESUMO, $dados->grupos)['linhas'];
    }

    protected function xlsx(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $abas = ['Resumo' => $this->aba(self::RESUMO, $dados->grupos)];
        foreach (self::LISTAS as $chave => [$nome, $colunas]) {
            $registros = [];
            foreach ($dados->grupos as $g) {
                foreach ($g->$chave ?? [] as $r) {
                    $r->nome_grupo = $g->nome;
                    $registros[] = $r;
                }
            }
            if ($registros) {
                $abas[$nome] = $this->aba(array_merge([['Grupo', 'nome_grupo', 'texto', 0]], $colunas), $registros);
            }
        }
        if ($dados->notas_avulsas) {
            $abas['Notas sem pedido - itens'] = $this->aba(self::LISTAS['itens'][1], $dados->notas_avulsas->itens);
            $abas['Notas sem pedido - receb.'] = $this->aba(self::LISTAS['por_recebimento'][1], $dados->notas_avulsas->recebimentos);
        }
        return $exportacao->xlsxAbas($arquivo, static::TITULO, $abas, $filtros);
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $corpo = $dados->cortado ? '<p class="nota">Cada lista sai com os primeiros ' . self::inteiro($dados->limite) . ' registros. Reduza o período para ver os demais.</p>' : '';
        $totais = array_map(fn($c) => $c[1] === 'nome' ? 'Total' : $this->celula($dados->totais, $c), self::RESUMO);
        $corpo .= '<h2>Resumo</h2>' . $this->tabela(self::RESUMO, $dados->grupos, $totais);
        foreach ($dados->grupos as $g) {
            $corpo .= $this->listasDe($g, $g->nome);
        }
        if ($dados->notas_avulsas) {
            $a = $dados->notas_avulsas;
            $corpo .= '<h2>Notas sem pedido: ' . self::contar($a->notas, 'nota', 'notas') . ', ' . self::valor($a->valor) . '</h2>'
                . $this->lista('itens', $a->itens) . $this->lista('por_recebimento', $a->recebimentos);
        }
        return $exportacao->pdf($arquivo, static::TITULO . ($dados->sintetico ? ' (sintético)' : ''), [], [], $filtros, 'landscape', ['corpo' => $corpo, 'estilos' => TabelaPdf::ESTILOS, 'total' => (int) $dados->totais->contratos]);
    }

    protected function totalDeRegistros(object $dados): int
    {
        return $dados->sintetico ? 0 : (int) ($dados->totais->contratos + $dados->totais->notas + $dados->totais->titulos);
    }

    private function listasDe(object $grupo, string $nome): string
    {
        $html = '';
        foreach (array_keys(self::LISTAS) as $chave) {
            $html .= $this->lista($chave, $grupo->$chave ?? []);
        }
        return $html === '' ? '' : '<h2>' . esc($nome) . '</h2>' . $html;
    }

    private function lista(string $chave, array $registros): string
    {
        [$nome, $colunas] = self::LISTAS[$chave];
        if (!$registros) {
            return '';
        }
        return '<h3>' . $nome . '</h3>' . $this->tabela($colunas, $registros, true);
    }
}
