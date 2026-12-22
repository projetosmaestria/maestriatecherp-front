<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;
use App\Libraries\TabelaPdf;

/**
 * Editora > Direitos autorais > Apuração (SAX desktop: u_consultaApuracaoDireitosAutorais.pas): apurações das notas
 * emitidas por autor e o relatório dos itens apurados. API /editora/apuracao_direitos.
 */
class Copyright_calculations extends Listagem_base
{
    protected const PERMISSAO = '475.01';
    protected const PERMISSAO_RELATORIO = '475.05';
    protected const TITULO = 'Apuração de direitos autorais';
    protected const PAGINA = 'copyright_calculations';
    protected const ROTA = 'editora/apuracao_direitos';
    protected const GRADE = 'editora_apuracoes';
    protected const COLUNAS = 'codigo,descricao,inicio,fim,itens,base,valor,pendentes,data_cadastro';
    protected const FILTROS = ['texto', 'data_inicio', 'data_fim', 'empresa', 'situacao', 'avancado'];
    protected const ARQUIVO = 'apuracoes-de-direitos-autorais';

    private const FILTROS_RELATORIO = ['apuracao', 'cliente', 'autor', 'produto', 'apuracao_inicio', 'apuracao_fim', 'emissao_inicio', 'emissao_fim', 'agrupar'];

    protected function contexto(): array
    {
        $avisos = [
            bloqueio_permissao('475.02', 'data-aviso-novo'), bloqueio_permissao('475.03', 'data-aviso-refazer'), bloqueio_permissao('475.04', 'data-aviso-excluir'),
            bloqueio_permissao('475.05', 'data-aviso-relatorio'),
        ];
        return parent::contexto() + ['avisos' => implode(' ', array_filter($avisos))];
    }

    protected function desenhos(): array
    {
        return ['apuracao' => fn($c) => [[$c->rotulo, fn($r) => $r->descricao, true]]];
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $colunas = [
            ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '37%'], ['titulo' => 'Emissões', 'largura' => '19%', 'classe' => 'num'],
            ['titulo' => 'Itens', 'largura' => '7%', 'classe' => 'num direita'], ['titulo' => 'Sem comissão', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Base', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Direitos', 'largura' => '11%', 'classe' => 'num direita'],
        ];
        $linhas = array_map(fn($r) => [
            $r->codigo, ['texto' => $r->descricao, 'sub' => $r->empresa_nome . ($r->produto_nome ? " · $r->produto_nome" : '')], self::data($r->inicio) . ' a ' . self::data($r->fim),
            self::inteiro($r->itens), self::inteiro($r->pendentes), self::valor($r->base), self::valor($r->valor),
        ], $dados->data);
        return $exportacao->pdf($arquivo, static::TITULO, $colunas, $linhas, $filtros);
    }

    /** GET editora/copyright_calculations/relatorio/{csv|xlsx|pdf}: itens apurados, com o grupo e os totais. */
    public function relatorio($formato = 'pdf')
    {
        $formato = $this->prepararExportacao($formato);
        if ($negado = sem_permissao(static::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        [$dados, $recusa] = $this->consultarApi(static::ROTA . '/relatorio', $this->filtrosDaUrl(self::FILTROS_RELATORIO));
        if ($recusa) {
            return $recusa;
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'itens-apurados-' . date('Ymd-Hi');
        $titulo = 'Direitos autorais apurados';
        if ($formato === 'pdf') {
            return $this->recusarPdfGrande((int) $dados->total) ?? $exportacao->pdf($arquivo, $titulo, [], [], $this->textoDosFiltros(), 'landscape', [
                'corpo' => $this->corpoDosItens($dados), 'estilos' => TabelaPdf::ESTILOS, 'total' => (int) $dados->total,
            ]);
        }
        $linhas = $this->linhasDosItens($dados);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $this->textoDosFiltros(), [1, 5, 7, 9, 10]);
    }

    private function linhasDosItens(object $dados): array
    {
        $linhas = [['Grupo', 'Apuração', 'Nota', 'Emissão', 'Cliente', 'Cód. produto', 'Produto', 'Cód. autor', 'Autor', 'Documento', 'Parcela', 'Vencimento', 'Recebida', 'Base', 'Percentual', 'Direitos']];
        foreach ($dados->data as $i) {
            $linhas[] = [
                $i->grupo, $i->apuracao, $i->numero_nf, self::data($i->emissao), $i->cliente_nome, $i->produto, $i->produto_nome, $i->autor, $i->autor_nome, $i->documento, $i->parcela,
                self::data($i->vencimento), $i->recebido === 'S' ? 'Sim' : 'Não', (float) $i->base, (float) $i->percentual, (float) $i->valor,
            ];
        }
        return $linhas;
    }

    private function corpoDosItens(object $dados): string
    {
        $colunas = [['Nota', 6], ['Emissão', 7], ['Cliente', 18], ['Produto', 21], ['Autor', 17], ['Parcela', 5, true], ['Vencimento', 7], ['Recebida', 6], ['Base', 5, true], ['%', 3, true], ['Direitos', 5, true]];
        $grupos = [];
        foreach ($dados->data as $i) {
            $grupos[$i->grupo][] = $i;
        }
        $html = '';
        foreach ($grupos as $nome => $itens) {
            $linhas = array_map(fn($i) => [
                $i->numero_nf, self::data($i->emissao), $i->cliente_nome, $i->produto_nome, $i->autor_nome, $i->parcela, self::data($i->vencimento), $i->recebido === 'S' ? 'Sim' : 'Não',
                self::valor($i->base), self::quantidade($i->percentual), self::valor($i->valor),
            ], $itens);
            $html .= ($nome !== '' ? '<h2>' . esc((string) $nome) . '</h2>' : '')
                . TabelaPdf::html($colunas, $linhas, ['', '', '', '', 'Total', '', '', '', self::valor(array_sum(array_column($itens, 'base'))), '', self::valor(array_sum(array_column($itens, 'valor')))]);
        }
        $t = $dados->totais;
        return $html . '<p class="nota"><strong>Total geral:</strong> base ' . self::valor($t->base) . ', direitos ' . self::valor($t->valor)
            . ' (' . self::valor($t->recebido) . ' de parcelas recebidas e ' . self::valor($t->aberto) . ' de parcelas em aberto).</p>';
    }
}
