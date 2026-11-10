<?php

namespace Config;

use CodeIgniter\Config\BaseConfig;

/**
 * Recursos feitos para empresas específicas, pelo prefixo do banco (ver empresa_recurso() em
 * app/Helpers/Empresa_helper.php). Substitui as comparações com SCHEMA do .env.
 */
class Empresas extends BaseConfig
{
    /** @var array<string, string[]> recurso => prefixos dos bancos que têm o recurso */
    public $recursos = [
        'planilhas_tagliari' => ['tagliari'],
        // Amplisign: o banco continua com o nome antigo (engepad); demo para os prints da wiki
        'previsao_carregamento' => ['engepad', 'amplisign', 'demo'],
    ];

    /**
     * Nome e descrição de cada recurso, para o bloco "Recursos exclusivos" da Loja de integrações
     * (o cliente só vê: "Liberado pela Xkey" ou "Disponível sob consulta").
     * @var array<string, array{nome: string, descricao: string}>
     */
    public $descricoes = [
        'planilhas_tagliari' => [
            'nome' => 'Planilhas Tagliari',
            'descricao' => 'Planilhas de emplacamento e microrregiões feitas sob medida, com menu próprio.',
        ],
        'previsao_carregamento' => [
            'nome' => 'Previsão de carregamento',
            'descricao' => 'Painel do PPCP com os itens dos pedidos por cliente, dealer e pedido, a situação de cada item e o checklist de carregamento.',
        ],
    ];
}
