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
        'planilhas_tagliari' => ['tagliari', 'demo'],
        // Amplisign: o banco continua com o nome antigo (engepad); demo para os prints da wiki
        'previsao_carregamento' => ['engepad', 'amplisign', 'demo'],
        // Contrato de administração e procuração com o texto do modelo do desktop (Ingá Empreendimentos)
        'contrato_adm_modelos' => ['ingaempreendimentos'],
        // Cadastro de clientes > seção "Produção" (gestão de fotos do desktop): Zangraf; demo para os prints da wiki
        'cliente_producao_fotos' => ['zangraf_xkey', 'demo'],
    ];

    /**
     * Nome e descrição de cada recurso, para o bloco "Recursos exclusivos" da Loja de integrações
     * (o cliente só vê: "Liberado pela MaestriaTech" ou "Disponível sob consulta").
     * @var array<string, array{nome: string, descricao: string}>
     */
    public $descricoes = [
        'planilhas_tagliari' => [
            'nome' => 'Planilhas Tagliari',
            'descricao' => 'Planilhas de emplacamento com o acompanhamento das vendas, feitas sob medida, com menu próprio.',
        ],
        'previsao_carregamento' => [
            'nome' => 'Previsão de carregamento',
            'descricao' => 'Painel do PPCP com os itens dos pedidos por cliente, dealer e pedido, a situação de cada item e o checklist de carregamento.',
        ],
        'contrato_adm_modelos' => [
            'nome' => 'Contrato de administração e procuração',
            'descricao' => 'Imprime o instrumento de contrato de administração e a procuração do proprietário com o texto próprio da imobiliária.',
        ],
        'cliente_producao_fotos' => [
            'nome' => 'Produção de fotos no cadastro de clientes',
            'descricao' => 'Seção "Produção" no cadastro de clientes: gestão de fotos, distribuição automática, envio por FTP, padronização dos nomes e correção automática dos arquivos.',
        ],
    ];
}
