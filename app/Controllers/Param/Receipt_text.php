<?php

namespace App\Controllers\Param;

/** Parâmetros > Configuração do recibo (SAX desktop: ConfigRecibo.pas), usada em Financeiro > Emissão de recibo. */
class Receipt_text extends Company_text_base
{
    protected const PERMISSAO = '326.01';
    protected const TITULO = 'Configuração do recibo';
    protected const DOCUMENTO = 'recibo';
    protected const DESCRICAO = 'O texto do recibo avulso de cada empresa, com os dados de quem paga e de quem recebe.';
    protected const USO = 'Usado em Financeiro > Emissão de recibo quando a opção "Usar o recibo configurado" está marcada. Sem texto, o recibo sai no modelo padrão.';
    protected const AJUDA = 'saxweb-configuracao-do-recibo';
    protected const FORMULARIO_RAZAO = true;
}
