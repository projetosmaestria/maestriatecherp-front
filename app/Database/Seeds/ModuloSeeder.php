<?php

namespace Database\Seeders;

class ModuloSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        Modulo::create([
            'nome' => 'Venda e Faturamento',
            'controlador' => '/vendas',
            'icon' => '/login2/images/icons/icone1-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone1-50x50-azul.png',
            'ordem' => '0',
            'ativo' => '1',
            'permissao' => '["\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento"]',
        ]);

        Modulo::create([
            'nome' => 'Compra e Estoque',
            'controlador' => '/compras',
            'icon' => '/login2/images/icons/icone2-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone2-50x50-azul.png',
            'ordem' => '1',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios"]',
        ]);

        Modulo::create([
            'nome' => 'Financeiro',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone3-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone3-50x50-azul.png',
            'ordem' => '2',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'Contábil e Escrita',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone4-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone4-50x50-azul.png',
            'ordem' => '3',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'Pedagogia',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone6-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone6-50x50-azul.png',
            'ordem' => '4',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'CRM e BI',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone7-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone7-50x50-azul.png',
            'ordem' => '5',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'Gerenciamento de Projeto',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone8-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone8-50x50-azul.png',
            'ordem' => '6',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'Imobiliária',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone9-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone9-50x50-azul.png',
            'ordem' => '7',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'PPCP',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone5-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone5-50x50-azul.png',
            'ordem' => '8',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'Editora',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone10-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone10-50x50-azul.png',
            'ordem' => '9',
            'ativo' => '1',
            'permissao' => '["\/categorias","\/marcas","\/produtos","\/clientes","\/gruposCliente","\/acessores","\/fornecedores","\/transportadoras","\/funcionarios","\/categoriasServico","\/servicos","\/listaDePrecos","\/categoriasConta","\/veiculos","\/contaBancaria","\/usuarios","\/compraFiscal","\/compraManual","\/compras","\/cotacao","\/dfe","\/estoque","\/estoque\/apontamentoProducao","\/caixa","\/vendas","\/vendas\/nova","\/frenteCaixa","\/orcamentoVenda","\/ordemServico","\/vendasEmCredito","\/devolucao","\/agendamentos","\/vendas\/importacao","\/contasPagar","\/contasReceber","\/fluxoCaixa","\/graficos","\/pedidos","\/deliveryComplemento","\/telasPedido","\/controleCozinha\/selecionar","\/mesas","\/pedidos\/controleComandas","\/cte","\/cte\/nova","\/categoriaDespesa","\/mdfe","\/mdfe\/nova","\/relatorios","\/dre","\/deliveryComplemento","\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);

        Modulo::create([
            'nome' => 'Parâmetros e Configurações',
            'controlador' => '#',
            'icon' => '/login2/images/icons/icone11-50x50-branco.png',
            'icon_hover' => '/login2/images/icons/icone11-50x50-azul.png',
            'ordem' => '10',
            'ativo' => '1',
            'permissao' => '["\/configNF","\/escritorio","\/naturezaOperacao","\/tributos","\/enviarXml","\/categoriaEcommerce","\/produtoEcommerce","\/pedidosEcommerce","\/configEcommerce","\/carrosselEcommerce","\/autorPost","\/categoriaPosts","\/postBlog","\/contatoEcommerce","\/informativoEcommerce","\/clienteEcommerce","\/configEcommerce\/verSite"]',
        ]);
    }
}
