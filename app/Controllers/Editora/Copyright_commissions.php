<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;
use App\Libraries\TabelaPdf;

/**
 * Editora > Direitos autorais > Comissão (SAX desktop: u_consultaComissaoDireitosAutorais.pas): comissões dos autores,
 * por lote, e os pagamentos gerados. API /editora/comissao_direitos.
 */
class Copyright_commissions extends Listagem_base
{
    protected const PERMISSAO = '476.01';
    protected const PERMISSAO_RELATORIO = '476.05';
    protected const TITULO = 'Comissão de direitos autorais';
    protected const PAGINA = 'copyright_commissions';
    protected const ROTA = 'editora/comissao_direitos';
    protected const GRADE = 'editora_comissoes';
    protected const COLUNAS = 'codigo,autor,situacao,lote,produto,vencimento,vendas,comissao,pagar';
    protected const FILTROS = ['texto', 'data_inicio', 'data_fim', 'lote', 'empresa', 'autor', 'situacao', 'avancado'];
    protected const ARQUIVO = 'comissoes-de-direitos-autorais';

    private const SITUACOES = ['ABERTA' => 'Não finalizada', 'A_PAGAR' => 'A pagar', 'PAGA' => 'Paga'];

    protected function contexto(): array
    {
        $avisos = [
            bloqueio_permissao('476.02', 'data-aviso-novo'), bloqueio_permissao('476.04', 'data-aviso-excluir'), bloqueio_permissao('476.06', 'data-aviso-finalizar'),
            bloqueio_permissao('115.01', 'data-aviso-pagamento'),
        ];
        return parent::contexto() + ['avisos' => implode(' ', array_filter($avisos))];
    }

    protected function desenhos(): array
    {
        return [
            'comissao' => fn($c) => [['Cód. autor', fn($r) => $r->autor, false], [$c->rotulo, fn($r) => $r->autor_nome, true]],
            'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? '', true]],
        ];
    }

    /** Com &detalhes=S, cada comissão sai com os itens apurados que a formaram, como no relatório do desktop. */
    protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $detalhar = $this->request->getGet('detalhes') === 'S';
        if ($detalhar) {
            [$dados, $recusa] = $this->consultarApi(static::ROTA . '/relatorio', $this->filtrosDaUrl(static::FILTROS) + ['detalhes' => 'S']);
            if ($recusa) {
                return $recusa;
            }
        }
        return $exportacao->pdf($arquivo, static::TITULO, [], [], $filtros, 'landscape', [
            'corpo'   => ($detalhar ? $this->comItens($dados->data) : $this->tabela($dados->data)) . $this->totais($dados->totais),
            'estilos' => TabelaPdf::ESTILOS,
            'total'   => (int) $dados->total,
        ]);
    }

    private const COLUNAS_PDF = [['Cód.', 5], ['Lote', 5], ['Autor', 20], ['Produto', 22], ['Situação', 9], ['Vencimento', 8], ['Vendas', 8, true], ['Despesas', 7, true], ['Comissão', 8, true], ['Retenções', 7, true], ['A pagar', 7, true]];

    private function linhaDaComissao(object $r): array
    {
        return [
            $r->codigo, $r->lote, $r->autor_nome, $r->produto_nome, self::SITUACOES[$r->situacao] ?? '', self::data($r->vencimento),
            self::valor($r->vendas), self::valor($r->despesas), self::valor($r->comissao), self::valor($r->tributos), self::valor($r->pagar),
        ];
    }

    private function tabela(array $comissoes): string
    {
        return TabelaPdf::html(self::COLUNAS_PDF, array_map(fn($r) => $this->linhaDaComissao($r), $comissoes));
    }

    private function comItens(array $comissoes): string
    {
        $colunas = [['Nota', 9], ['Emissão', 9], ['Cliente', 32], ['Parcela', 8, true], ['Vencimento', 10], ['Recebida em', 10], ['Base', 9, true], ['%', 5, true], ['Direitos', 8, true]];
        $html = '';
        foreach ($comissoes as $r) {
            $itens = array_map(fn($i) => [
                $i->numero_nf, self::data($i->emissao), $i->cliente_nome, $i->parcela, self::data($i->vencimento), self::data($i->pagamento), self::valor($i->base), self::quantidade($i->percentual), self::valor($i->valor),
            ], $r->itens);
            $html .= '<h2>' . esc("$r->autor_nome · $r->produto_nome") . '</h2>' . TabelaPdf::html(self::COLUNAS_PDF, [$this->linhaDaComissao($r)]);
            if ($itens) {
                $html .= '<h3>Itens apurados</h3>' . TabelaPdf::html($colunas, $itens);
            }
        }
        return $html;
    }

    private function totais(object $t): string
    {
        return '<p class="nota"><strong>Total geral:</strong> vendas ' . self::valor($t->vendas) . ', comissão ' . self::valor($t->comissao) . ', a pagar ' . self::valor($t->pagar)
            . ', já pago ' . self::valor($t->pago) . '.</p>';
    }
}
