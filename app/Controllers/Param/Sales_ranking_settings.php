<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Parâmetros de ranque de vendas (SAX desktop: Configurações > Supervisor,
 * u_cadastroParametrosRanqueVendas.pas): só o assunto do ranque de Parâmetros do sistema (API /parametros_sistema).
 */
class Sales_ranking_settings extends Supervisor_base
{
    protected const PERMISSAO = '076.01';
    protected const TITULO = 'Parâmetros de ranque de vendas';
    protected const PAGINA = 'sales_ranking_settings';

    protected $styles = ['/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js', '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js'];
}
