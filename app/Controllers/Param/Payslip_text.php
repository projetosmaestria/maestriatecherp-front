<?php

namespace App\Controllers\Param;

/** Parâmetros > Configuração do holerite (SAX desktop: ConfigHolerite.pas), usada em Holerites > Imprimir o holerite. */
class Payslip_text extends Company_text_base
{
    protected const PERMISSAO = '140.01';
    protected const TITULO = 'Configuração do holerite';
    protected const DOCUMENTO = 'holerite';
    protected const DESCRICAO = 'O texto do recibo de pagamento do funcionário de cada empresa.';
    protected const USO = 'Usado em Financeiro > Holerites > Mais ações > Imprimir o holerite. Sem texto, o holerite sai no modelo padrão.';
    protected const AJUDA = 'saxweb-configuracao-do-holerite';
}
