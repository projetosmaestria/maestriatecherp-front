<?php

namespace App\Controllers\Param;

/** Parâmetros > Mala direta de pedidos (SAX desktop: Utilitários > Etiquetas > 322 - Pedidos, TForm_EtiqPedidos). */
class Mailing_orders extends Mailing_base
{
    protected const PERMISSAO = '322.01';
    protected const TITULO = 'Mala direta de pedidos';
    protected const PAGINA = 'mailing_orders';
    protected const ROTA = 'pedidos';
    protected const FILTROS = ['pedido', 'setor'];
    protected const CABECALHO = ['Item', 'Produto', 'Descrição', 'Quantidade', 'Unidade', 'Volumes', 'Características', 'Código de barras', 'Referência',
        'Outro código', 'Quantidade separada', 'Unitário', 'Total', 'Grupo', 'Marca', 'Local', 'Complemento', 'Ordem de compra'];
    protected const COLUNAS_TEXTO = [8, 9, 10, 18];

    protected function linhaDaPlanilha(object $i): array
    {
        return [
            (int) $i->seq, $i->codigo ?? '', $i->descricao, (float) $i->quantidade, $i->unidade, (int) $i->volumes, $i->caracteristicas, $i->codigo_barras,
            $i->referencia, $i->outro_codigo, (float) $i->quantidade_separada, (float) $i->preco, (float) $i->total, $i->grupo, $i->marca, $i->local,
            $i->complemento, $i->ordem_compra,
        ];
    }
}
