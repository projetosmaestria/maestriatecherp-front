<?php

namespace App\Controllers\Param;

/** Parâmetros > Mala direta de grades (SAX desktop: Utilitários > Etiquetas > 018 - Grades, TForm_EtiqGrades). */
class Mailing_grids extends Mailing_base
{
    protected const PERMISSAO = '018.01';
    protected const TITULO = 'Mala direta de grades';
    protected const PAGINA = 'mailing_grids';
    protected const ROTA = 'grades';
    protected const FILTROS = ['origem', 'documento', 'texto', 'grupo', 'subgrupo', 'marca', 'situacao', 'indexado', 'copias', 'copias_fixo', 'ordem'];
    protected const CABECALHO = ['Código', 'Descrição', 'Referência', 'Grupo', 'Marca', 'Local', 'Preço', 'Promoção', 'Validade da promoção',
        'Preço vigente', 'Consulta 1', 'Consulta 2', 'Quantidade', 'Cópias', 'Documento'];
    protected const COLUNAS_TEXTO = [3];

    protected function linhaDaPlanilha(object $g): array
    {
        return [
            (int) $g->codigo, $g->descricao, $g->referencia, $g->grupo, $g->marca, $g->local, (float) $g->preco, (float) $g->promocao,
            $this->dataBr($g->validade_promocao), (float) $g->preco_vigente, (float) $g->preco_consulta1, (float) $g->preco_consulta2,
            (float) $g->quantidade, (int) $g->copias, $this->documento($g->documento),
        ];
    }
}
