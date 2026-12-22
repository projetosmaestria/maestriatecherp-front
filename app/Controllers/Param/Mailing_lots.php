<?php

namespace App\Controllers\Param;

/** Parâmetros > Mala direta de séries/lotes (SAX desktop: Utilitários > Etiquetas > 349 - Série/Lotes, TForm_EtiqSeriesLotes). */
class Mailing_lots extends Mailing_base
{
    protected const PERMISSAO = '349.01';
    protected const TITULO = 'Mala direta de séries/lotes';
    protected const PAGINA = 'mailing_lots';
    protected const ROTA = 'series_lotes';
    protected const FILTROS = ['origem', 'documento', 'texto', 'grupo', 'subgrupo', 'marca', 'situacao', 'indexado', 'setor', 'copias', 'copias_fixo', 'ordem'];
    protected const CABECALHO = ['Produto', 'Descrição', 'Lote', 'Série', 'Validade', 'Fabricação', 'Código de barras', 'Referência', 'Unidade',
        'Preço vigente', 'Local', 'Fornecedor', 'Quantidade', 'Cópias', 'Documento'];
    protected const COLUNAS_TEXTO = [3, 4, 7, 8];

    protected function linhaDaPlanilha(object $l): array
    {
        return [
            (int) $l->codigo, $l->descricao, $l->lote, $l->serie, $this->dataBr($l->validade), $this->dataBr($l->fabricacao), $l->codigo_barras,
            $l->referencia, $l->unidade, (float) $l->preco_vigente, $l->local, $l->fornecedor, (float) $l->quantidade, (int) $l->copias,
            $this->documento($l->documento),
        ];
    }
}
