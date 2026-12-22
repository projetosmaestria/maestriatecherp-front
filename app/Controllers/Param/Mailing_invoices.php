<?php

namespace App\Controllers\Param;

/** Parâmetros > Mala direta de faturamentos (SAX desktop: Utilitários > Etiquetas > 112 - Faturamentos, TForm_EtiqFatur). */
class Mailing_invoices extends Mailing_base
{
    protected const PERMISSAO = '112.01';
    protected const TITULO = 'Mala direta de faturamentos';
    protected const PAGINA = 'mailing_invoices';
    protected const ROTA = 'faturamentos';
    protected const FILTROS = ['texto', 'filial', 'emissao_de', 'emissao_ate', 'vencimento_de', 'vencimento_ate', 'transacao', 'serie', 'cidade', 'estado',
        'localidade', 'vendedor', 'transportadora', 'expedicao', 'danfe_impressa', 'etiqueta_impressa', 'etiqueta_marketplace', 'etiqueta_correios', 'ordem'];
    protected const CABECALHO = ['Nota', 'Série', 'Empresa', 'Emissão', 'Vencimento', 'Pedido', 'Destinatário', 'Cidade', 'Transportadora', 'Total', 'Volumes',
        'DANFE simplificado impresso', 'Etiqueta de marketplace', 'Etiqueta de marketplace impressa', 'Etiqueta dos Correios impressa', 'Código interno'];
    protected const COLUNAS_TEXTO = [2];

    protected function linhaDaPlanilha(object $n): array
    {
        return [
            (int) $n->numero, $n->serie, $n->empresa, $this->dataBr($n->emissao), $this->dataBr($n->vencimento), $n->pedido ?? '', $n->nome, $n->cidade_uf,
            $n->transportadora, (float) $n->total, (int) $n->volumes, $this->simNao($n->danfe_impressa), $this->simNao($n->etiqueta_marketplace),
            $this->simNao($n->etiqueta_impressa), $this->simNao($n->etiqueta_correios), (int) $n->codigo,
        ];
    }
}
