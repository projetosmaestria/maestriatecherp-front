<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;

/**
 * Compras > Parametrização da avaliação de fornecedores (1031): categorias de compra (pesos dos critérios, grupos de
 * produto e de serviço, documentos obrigatórios), faixas de nota de cada indicador, penalidades, classes e
 * documentos da homologação. Página única; cada card grava no seu endpoint da API (/avaliacao_fornecedor_parametros),
 * que valida (422), barra a exclusão do que está em uso (409) e confere a permissão 1031.02 de novo.
 */
class Supplier_rating_settings extends BaseController
{
    // Aba Venda e Faturamento > Compra > 1031 - Parametrização da avaliação de fornecedores
    private const PERMISSAO_CONSULTAR = '1031.01';
    private const PERMISSAO_ALTERAR = '1031.02';

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'purchase/home')) {
            return $negado;
        }

        return view('purchase/supplier_rating/settings', [
            'pagetitle' => 'Parametrização da avaliação de fornecedores',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'pode_alterar' => has_permission(self::PERMISSAO_ALTERAR),
            'styles' => [
                '/plugins/toastr/toastr.min.css',
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
                '/dist/css/avaliacao_fornecedores.css',
            ],
            'scripts' => [
                '/plugins/toastr/toastr.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
            ],
            'scripts_m' => ['/dist/js/purchase/supplier_rating_settings/principal.js'],
        ]);
    }
}
