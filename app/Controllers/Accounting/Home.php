<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;

/**
 * Tela inicial do Contábil e Escrita (área do contador): situação do mês de uma empresa, prazos, documentos emitidos e
 * atalhos, inclusive para as regras de imposto, que ficam no menu de Venda e Faturamento. Só leitura.
 *
 * Dados: GET /contabil_area_contador e, para a CBS, GET /painel_cbs. Sem permissão própria, como as outras telas iniciais:
 * cada bloco e cada atalho segue a permissão da tela de destino e, sem ela, continua visível com o cadeado.
 */
class Home extends BaseController
{
    /** Seção => [rota, título, descrição, ícone, permissão]. */
    private const ATALHOS = [
        'Regras de imposto' => [
            ['general/icms_rules', 'ICMS', 'Alíquotas, reduções e ST por estado', 'fa-file-invoice-dollar', '034.01'],
            ['general/cfop_rules', 'CFOP', 'CFOP de cada operação', 'fa-list-ol', '036.01'],
            ['general/ipi_rules', 'IPI e II', 'Alíquotas e CST do IPI', 'fa-industry', '357.01'],
            ['general/cofins_rules', 'PIS, COFINS e CSLL', 'Alíquotas, CST e retenções', 'fa-percent', '355.01'],
            ['general/ibs_cbs_rules', 'IBS e CBS', 'Tributos da reforma tributária', 'fa-balance-scale', '716.01'],
            ['general/fcp_rules', 'FCP', 'Fundo de Combate à Pobreza', 'fa-hand-holding-usd', '391.01'],
            ['general/iss_rules', 'ISS', 'Serviços e retenção', 'fa-percent', '1020.01'],
            ['general/social_security_rules', 'Previdência', 'Contribuição previdenciária', 'fa-landmark', '378.01'],
            ['general/cte_icms_rules', 'ICMS do CT-e', 'Frete próprio', 'fa-truck', '712.01'],
            ['general/cte_pis_cofins_rules', 'PIS/COFINS do CT-e', 'Frete próprio', 'fa-truck-loading', '713.01'],
            ['general/tax_class', 'Classificações fiscais', 'NCM dos produtos', 'fa-tags', '087.01'],
            ['general/transactions', 'Transações', 'Operações de entrada e saída', 'fa-exchange-alt', '035.01'],
        ],
        'Documentos e livros' => [
            ['general/batch_export', 'XML em lote', 'Baixar o XML e o PDF das notas', 'fa-file-archive', '368.01'],
            ['accounting/fiscal_book/entradas', 'Registros de entrada', 'Livro de entradas', 'fa-sign-in-alt', '069.01'],
            ['accounting/fiscal_book/saidas', 'Registros de saída', 'Livro de saídas', 'fa-sign-out-alt', '097.01'],
            ['accounting/tax_mirror', 'Espelho fiscal', 'Notas como vão para o SPED', 'fa-clone', '382.01'],
            ['accounting/inventories', 'Inventários', 'Estoque do bloco H', 'fa-clipboard-list', '096.01'],
        ],
        'Apurações e SPED' => [
            ['accounting/icms_assessment', 'Apuração do ICMS', 'Débitos e créditos do mês', 'fa-file-alt', '313.01'],
            ['accounting/pis_cofins_assessment', 'Apuração do PIS e da COFINS', 'Débitos e créditos do mês', 'fa-file-alt', '1051.01'],
            ['accounting/tax_guides', 'Guias e impostos', 'Enviar as guias e ver o que foi pago', 'fa-file-invoice', '1076.01'],
            ['accounting/accountant_requests', 'Pendências com o contador', 'Pedidos com prazo, conversa e arquivos', 'fa-comments', '1077.01'],
            ['accounting/accountant_documents', 'Documentos com o contador', 'Contratos, certidões e validades', 'fa-folder-open', '1077.01'],
            ['accounting/month_check', 'Conferência do mês', 'O que falta acertar antes dos SPEDs', 'fa-tasks', '368.01|382.01|383.01'],
            ['accounting/sped_fiscal', 'SPED Fiscal', 'Gerar, conferir e baixar', 'fa-file-export', '383.01'],
            ['accounting/sped_contributions', 'SPED PIS/COFINS', 'Gerar, conferir e baixar', 'fa-file-export', '383.01'],
            ['accounting/cbs_panel', 'Painel da CBS', 'Situação na Receita', 'fa-traffic-light', '1064.01'],
        ],
        'Contabilidade' => [
            ['accounting/competences', 'Competências', 'Meses abertos e encerrados', 'fa-calendar-alt', '163.01'],
            ['accounting/entries', 'Lançamentos contábeis', 'Consulta por conta e histórico', 'fa-search-dollar', '164.01'],
            ['accounting/trial_balance', 'Balancete', 'Mensal e anual', 'fa-balance-scale', '167.01'],
            ['accounting/ledger', 'Razão', 'Movimento de cada conta', 'fa-file-alt', '166.01'],
        ],
    ];

    public function index()
    {
        helper(['url']);
        return view('accounting/home/index', [
            'pagetitle' => 'Tela inicial',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'atalhos' => self::ATALHOS,
            'styles' => ['/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css')],
            'scripts_m' => ['/dist/js/accounting/home/index.js?' . @filemtime(FCPATH . 'dist/js/accounting/home/index.js')],
        ]);
    }
}
