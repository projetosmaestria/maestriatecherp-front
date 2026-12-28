<?php

/*
 * Permissões do Maestria ERP (fonte única; app/Common.php inclui este arquivo).
 *
 * Regra das telas: a falta de permissão nunca oculta menu, card, atalho ou botão. O item continua
 * visível e o clique mostra o aviso "Acesso Negado" com o caminho e o código que o supervisor
 * precisa liberar (bloqueio_permissao() + tratamento em templates/admin_template.php). O acesso
 * direto pela URL é barrado no controller com sem_permissao() / aviso_permissao().
 */

/** Supervisor no cadastro do Maestria ERP: 'S' (aceita espaço e minúscula). */
if (!function_exists('eh_supervisor')) {
    function eh_supervisor($valor): bool
    {
        return strtoupper(trim((string) $valor)) === 'S';
    }
}

/**
 * Permissões vigentes do usuário, consultadas na API (GET /auth/acesso) uma vez por requisição.
 * A API é quem decide: o que foi liberado ou retirado vale na próxima página, sem novo login.
 * Supervisor e usuário de acesso restrito (login "Acesso restrito") têm acesso total.
 * Se a API não responder, valem os dados que a própria API devolveu no login (sessão).
 * Traz também o tamanho das letras do usuário (Fonte_helper.php) e se a empresa do login é livraria
 * (parâmetro "Tipo de sistema" = Livraria: o cadastro de marcas se chama "Editoras / Marcas", ver nome_tela_marcas()).
 * E os módulos contratados à parte que a empresa tem liberados (Modulos_helper.php, modulo_licenciado()).
 * @return array{supervisor: string, restrito: bool, permissoes: string[], tamanho_fonte: ?string, livraria: bool, shopping: bool, modulos: string[]}
 */
if (!function_exists('acesso_usuario')) {
    function acesso_usuario(): array
    {
        static $acesso = null;
        if ($acesso !== null) {
            return $acesso;
        }

        $usuario = session()->get('user_data') ?? [];
        $restritoLogin = !empty($usuario['restrito']);
        // Reserva: dados do login (vindos da API) caso a consulta abaixo falhe
        $acesso = [
            'supervisor' => $restritoLogin || eh_supervisor($usuario['supervisor'] ?? 'N') ? 'S' : 'N',
            'restrito'   => $restritoLogin,
            'permissoes' => array_map('strval', (array) ($usuario['permissoes'] ?? [])),
            // Tamanho das letras (Fonte_helper.php): o último que a API devolveu
            'tamanho_fonte' => session()->get('tamanho_fonte'),
            // Empresa do login é livraria (marcas viram "Editoras / Marcas"): o último que a API devolveu
            'livraria' => (bool) session()->get('empresa_livraria'),
            // Módulo Shopping liberado à empresa: o último que a API devolveu
            'shopping' => (bool) session()->get('empresa_shopping'),
            // Módulos contratados à parte liberados à empresa: os últimos que a API devolveu
            'modulos' => array_map('strval', (array) (session()->get('modulos_licenciados') ?? [])),
        ];
        if (!session()->get('token')) {
            return $acesso;
        }

        try {
            helper('Curl');
            $opcoes = curl_opts();
            $opcoes['timeout'] = 10;
            $opcoes['http_errors'] = false;
            $resposta = \Config\Services::curlrequest($opcoes, null, null, false)->get('auth/acesso');
            $dados = json_decode((string) $resposta->getBody(), true);

            if ($resposta->getStatusCode() === 200 && is_array($dados) && isset($dados['permissoes']) && is_array($dados['permissoes'])) {
                $restrito = $restritoLogin || !empty($dados['restrito']);
                $acesso = [
                    'supervisor' => $restrito || eh_supervisor($dados['supervisor'] ?? 'N') ? 'S' : 'N',
                    'restrito'   => $restrito,
                    'permissoes' => array_map('strval', $dados['permissoes']),
                    'tamanho_fonte' => $dados['tamanho_fonte'] ?? $acesso['tamanho_fonte'],
                    'livraria' => array_key_exists('livraria', $dados) ? !empty($dados['livraria']) : $acesso['livraria'],
                    // null: a API não conseguiu conferir agora, vale a última resposta
                    'shopping' => isset($dados['shopping']) ? !empty($dados['shopping']) : $acesso['shopping'],
                    'modulos' => isset($dados['modulos']) && is_array($dados['modulos']) ? array_map('strval', $dados['modulos']) : $acesso['modulos'],
                ];
                if (isset($dados['modulos']) && is_array($dados['modulos']) && session()->get('modulos_licenciados') !== $acesso['modulos']) {
                    session()->set('modulos_licenciados', $acesso['modulos']);
                }
                if (array_key_exists('livraria', $dados) && (bool) session()->get('empresa_livraria') !== !empty($dados['livraria'])) {
                    session()->set('empresa_livraria', !empty($dados['livraria']));
                }
                if (isset($dados['shopping']) && (bool) session()->get('empresa_shopping') !== !empty($dados['shopping'])) {
                    session()->set('empresa_shopping', !empty($dados['shopping']));
                }
                // Guarda o tamanho das letras para as páginas em que a API não responder
                if (!empty($dados['tamanho_fonte']) && session()->get('tamanho_fonte') !== $dados['tamanho_fonte']) {
                    session()->set('tamanho_fonte', (string) $dados['tamanho_fonte']);
                }
            } else {
                log_message('error', 'Permissões: resposta inesperada de auth/acesso (HTTP ' . $resposta->getStatusCode() . '); usando os dados do login');
            }
        } catch (\Throwable $e) {
            log_message('error', 'Permissões: falha ao consultar auth/acesso (' . $e->getMessage() . '); usando os dados do login');
        }

        return $acesso;
    }
}

/** Módulo Shopping liberado à empresa do login (API: principal.empresas_liberacao, a mesma liberação do desktop). */
if (!function_exists('modulo_shopping')) {
    function modulo_shopping(): bool
    {
        return !empty(acesso_usuario()['shopping']);
    }
}

/**
 * Verifica se o usuário logado possui uma determinada permissão (fonte: API, ver acesso_usuario()).
 * @param string $code Código da permissão (ex: '001.01')
 * @return bool
 */
/**
 * Nome do cadastro de marcas de produtos: "Editoras / Marcas" quando a empresa do login é livraria
 * (Empresas > Parâmetros da empresa > Produtos > Tipo de sistema da empresa = Livraria, como o desktop), senão "Marcas".
 */
if (!function_exists('nome_tela_marcas')) {
    function nome_tela_marcas(): string
    {
        return !empty(acesso_usuario()['livraria']) ? 'Editoras / Marcas' : 'Marcas';
    }
}

if (!function_exists('has_permission')) {
    function has_permission(string $code): bool
    {
        if (!session()->get('user_data')) {
            return false;
        }

        $acesso = acesso_usuario();

        // Supervisor e acesso restrito têm acesso total, mesmo sem as permissões vinculadas
        if ($acesso['supervisor'] === 'S' || $acesso['restrito']) {
            return true;
        }

        // "445.01|704.01": a mesma tela em dois itens de permissão (ex.: Imobiliária e Shopping); basta um deles
        return (bool) array_intersect(explode('|', $code), $acesso['permissoes']);
    }
}

/**
 * Grupos de permissão usados pelo Maestria ERP, com o caminho na tela Permissões de Acesso
 * (conferido em permissoes_item/permissoes_funcoes). Ao proteger uma tela nova, cadastre o grupo aqui.
 *  - caminho: a partir de "Permissões de Acesso"
 *  - objeto:  complemento das funções padrão ("consultar <objeto>", "cadastrar <objeto>"...)
 *  - funcoes: funções que fogem do padrão => [frase da ação, nome da função na tela]
 */
if (!function_exists('permissoes_grupos')) {
    function permissoes_grupos(): array
    {
        $dashboard = function (string $codigo, string $nome) {
            return [
                'caminho' => 'Aba Financeiro &gt; Dashboard Gerencial &gt; ' . $codigo . ' - ' . $nome,
                'funcoes' => ['01' => ['acessar o ' . $nome, 'Visualizar']],
            ];
        };

        // Cadastros do PPCP no desktop: .01 Visualizar, .02 Inserir, .03 Alterar, .04 Excluir, .05 Filtrar, .06 Relatórios
        $cadastroPpcp = function (string $item, string $objeto) {
            return [
                'caminho' => 'Aba PPCP &gt; Cadastro &gt; ' . $item,
                'objeto' => $objeto,
                'funcoes' => [
                    '01' => ['consultar ' . $objeto, 'Visualizar'],
                    '02' => ['cadastrar ' . $objeto, 'Inserir'],
                    '05' => ['filtrar ' . $objeto, 'Filtrar'],
                    '06' => ['emitir relatórios de ' . $objeto, 'Relatórios'],
                ],
            ];
        };

        // Cadastros do CRM no desktop (Aba CRM > Cadastro): .01 Visualizar, .02 Inserir, .03 Alterar, .04 Excluir, .05 Filtrar
        $cadastroCrm = function (string $item, string $objeto) {
            return [
                'caminho' => 'Aba CRM &gt; Cadastro &gt; ' . $item,
                'objeto' => $objeto,
                'funcoes' => [
                    '01' => ['consultar ' . $objeto, 'Visualizar'],
                    '02' => ['cadastrar ' . $objeto, 'Inserir'],
                    '05' => ['filtrar ' . $objeto, 'Filtrar'],
                ],
            ];
        };

        return [
            '001' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 001 - Cadastro',
                'objeto' => 'clientes',
                'funcoes' => [
                    '06' => ['alterar os contatos de clientes', 'Contatos'],
                    '12' => ['alterar os descontos especiais de produtos do cliente', 'Descontos especiais para produtos'],
                    '23' => ['alterar os avalistas de clientes', 'Avalistas'],
                    '10' => ['consultar os históricos e as observações do cliente', 'Consultar observações'],
                    '19' => ['inserir observações do cliente', 'Inserir observações'],
                    '20' => ['excluir observações do cliente', 'Excluir observações'],
                    '30' => ['ver as promessas de pagamento do cliente', 'Visualizar/Consultar Promessas'],
                    '31' => ['incluir promessas de pagamento do cliente', 'Inserir Promessas'],
                    '32' => ['excluir promessas de pagamento do cliente', 'Excluir Promessas'],
                    '11' => ['ver os produtos comprados pelo cliente', 'Produtos comprados por este cliente'],
                    '16' => ['ver os serviços comprados pelo cliente', 'Serviços comprados por este cliente'],
                    '17' => ['ver os movimentos de saldo/R.M.A. do cliente', 'Movimentos de R.M.A./Saldo de produtos deste cliente'],
                    '27' => ['ver a posição do cliente', 'Dashboard de Posição do Cliente'],
                    '28' => ['criar fornecedor a partir do cliente', 'Criar Fornecedor Cópia do Cliente'],
                    '36' => ['ver o histórico de vendedores do cliente', 'Histórico Vendedor'],
                    '14' => ['alterar o vendedor de clientes', 'Alterar vendedor'],
                    '15' => ['alterar o CPF/CNPJ de clientes', 'Alterar CPF/CNPJ'],
                    '21' => ['alterar o limite de crédito de clientes', 'Alterar Limite de Crédito'],
                    '25' => ['alterar a data de recadastro de clientes', 'Editar Data de Recadastro'],
                    '37' => ['alterar o % de desconto adicional financeiro de clientes', '% de desconto (Adicional Financeiro)'],
                    '18' => ['ver clientes de outros vendedores', 'Ver clientes de outros vendedores'],
                    '22' => ['consultar detalhes de clientes de outros vendedores', 'Consultar detalhes de clientes de outros vendedores'],
                    '35' => ['alterar a rede/grupo de clientes', 'Alterar/Atualizar Redes/Grupos'],
                    '13' => ['ver ou alterar os produtos que o cliente possui', 'Produtos que o cliente possui'],
                    '34' => ['incluir, alterar ou remover anexos de clientes', 'Alterar/Atualizar Anexos'],
                ],
            ],
            '364' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 364 - Liberar crédito de clientes',
                'funcoes' => ['01' => ['liberar crédito de clientes', 'Acessar']],
            ],
            '002' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 002 - Fornecedores',
                'objeto' => 'fornecedores',
                'funcoes' => [
                    '06' => ['ver e alterar os contatos do fornecedor', 'Contatos'],
                    '07' => ['consultar o crédito do fornecedor', 'Crédito'],
                    '09' => ['ver os produtos comprados do fornecedor', 'Produtos comprados deste fornecedor'],
                    '10' => ['ver os serviços comprados do fornecedor', 'Serviços comprados deste fornecedor'],
                    '11' => ['ver os movimentos de saldo/R.M.A. de produtos do fornecedor', 'Movimentos de saldo de produtos deste fornecedor'],
                    '19' => ['criar cliente a partir do fornecedor', 'Criar Cliente Cópia do Fornecedor'],
                    '20' => ['gerar a lista de fornecedores do colaborador', 'Gerar lista de fornecedores bloqueados para o colaborador'],
                    '21' => ['ver fornecedores fora da sua lista', 'Visual. fornecedores bloqueados para colaborador'],
                ],
            ],
            '003' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Funcionários &gt; 003 - Funcionários / Indicações',
                'objeto' => 'colaboradores',
                'funcoes' => [
                    '06' => ['alterar a hierarquia de comissão', 'Hierarquia de comissão'],
                    '07' => ['alterar a data de ativação do colaborador', 'Data de ativação'],
                    '08' => ['definir os vendedores com pedido aguardando aprovação', 'Vendedores com pedido aguardando aprovação'],
                ],
            ],
            '1011' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Funcionários &gt; 1011 - Dados de RH do colaborador',
                'funcoes' => [
                    '01' => ['ver os dados de RH do colaborador (salário, banco, PIX, CTPS, CNH)', 'Visualizar'],
                    '02' => ['alterar os dados de RH do colaborador', 'Alterar'],
                ],
            ],
            '1012' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 1012 - Alterações dinâmicas de clientes',
                'funcoes' => ['01' => ['usar as alterações dinâmicas de clientes', 'Acessar/Efetuar']],
            ],
            '363' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 363 - Alteração dinâmica',
                'funcoes' => ['01' => ['usar a alteração dinâmica de produtos', 'Acessar']],
            ],
            '396' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Tabelas de preço &gt; 396 - Tabela Preços do Funcionario',
                'funcoes' => ['01' => ['liberar tabelas de preço ao colaborador', 'Acessar']],
            ],
            // Financeiro > Pagamentos > Solicitação de viagem (SolicitacaoViagem.pas do desktop)
            '201' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 201 - Solicitação de Viagem',
                'objeto' => 'solicitações de viagem',
                'funcoes' => [
                    '01' => ['aprovar, rejeitar ou estornar solicitações de viagem', 'Aprova'],
                    '02' => ['solicitar viagem para outros colaboradores', 'Solicita para outros'],
                    '03' => ['escolher o veículo da viagem', 'Específica Veículo'],
                    '04' => ['cadastrar, alterar ou excluir solicitações de viagem', 'Solicita Viagem'],
                ],
            ],
            '202' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Funcionários &gt; 202 - Histórico',
                'funcoes' => [
                    '01' => ['consultar os históricos do colaborador', 'Consulta Histórico'],
                    '02' => ['incluir históricos no colaborador', 'Inclui Histórico'],
                    '03' => ['excluir históricos do colaborador', 'Exclui Histórico'],
                ],
            ],
            '464' => [
                'caminho' => 'Aba Venda e Faturamento &gt; 464 - Conta Corrente do Vendedor',
                'funcoes' => ['01' => ['consultar a conta corrente do vendedor', 'Consultar'], '02' => ['incluir lançamentos diretos na conta corrente', 'Lançamento Direto'],
                    '06' => ['alterar lançamentos diretos', 'Alterar Lançamento Direto'], '07' => ['excluir lançamentos diretos', 'Excluir Lançamento Direto'],
                    '08' => ['aceitar lançamentos da conta corrente', 'Aceitar Lançamento'], '09' => ['fazer a verificação financeira dos lançamentos', 'Verificação Financeira'],
                    '10' => ['ver a conta corrente de outros vendedores', 'Visualizar Saldo de Conta Corrente de Outros Vendedores'],
                    '11' => ['aprovar pedidos pela conta corrente do vendedor', 'Aprovar Conta Corrente do Vendedor'],
                    '15' => ['ver a conta corrente de vendedores de todos os departamentos', 'Ver Saldo C.Corrente Vendedores todos Departamentos']],
            ],
            '718' => [
                'caminho' => 'Aba Venda e Faturamento &gt; 718 - Controle de Sucata',
                'funcoes' => ['01' => ['consultar o controle de sucata', 'Consulta'], '02' => ['incluir lançamentos de sucata', 'Novo'],
                    '03' => ['alterar lançamentos de sucata', 'Alterar'], '04' => ['excluir lançamentos de sucata', 'Excluir'],
                    '06' => ['alterar o vencimento de lançamentos de sucata', 'Alterar vencimento'], '08' => ['aceitar lançamentos de sucata', 'Aceitar lançamento']],
            ],
            '489' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 489 - Canais de vendas Plug4Market',
                'funcoes' => ['01' => ['consultar os canais de venda do MaestriaTech Marketplace', 'Consulta'], '02' => ['incluir canais de venda do MaestriaTech Marketplace', 'Novo'],
                    '03' => ['alterar canais de venda do MaestriaTech Marketplace', 'Alterar'], '04' => ['excluir canais de venda do MaestriaTech Marketplace', 'Excluir']],
            ],
            '015' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 015 - Padronizados', 'objeto' => 'padronizados'],
            '079' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 079 - Características', 'objeto' => 'características de produtos'],
            '058' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 058 - Tipos de O.S.', 'objeto' => 'tipos de OS'],
            '369' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 369 - Localidades', 'objeto' => 'localidades'],
            '360' => ['caminho' => 'Aba Venda e Faturamento &gt; 360 - Regras de aplicação de comissão', 'objeto' => 'regras de comissão'],
            // Vendas > Comissões > Gerenciador de comissões (códigos do desktop; a API confere de novo)
            '072' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 072 - Gerenciador de comissão',
                'objeto' => 'o gerenciador de comissões',
                'funcoes' => [
                    '01' => ['consultar o gerenciador de comissões', 'Acessar'],
                    '02' => ['ver as comissões de outros vendedores', 'Alterar vendedor'],
                    '03' => ['alterar comissões (liberar, bloquear, ajustar e gerar ou estornar pagamentos)', 'Alterar valores'],
                    '04' => ['ver os dados restritos das comissões (faturamento, transação e valores) e liberá-las ou bloqueá-las', 'Visualizar dados restritos'],
                    '05' => ['ver a base de cálculo efetiva das comissões', 'Visualizar Base de Cálculo efetiva'],
                    '06' => ['listar os produtos e serviços no relatório de comissões', 'Exibir Produtos e Serviços (Relatório)'],
                    '07' => ['ver o total com desconto dos itens da comissão', 'Visualizar Base total c/ desconto'],
                    '08' => ['exportar o gerenciador de comissões', 'Relatórios'],
                ],
            ],
            '344' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 344 - Gerador de comissões',
                'objeto' => 'o gerador de comissões',
                'funcoes' => ['01' => ['gerar comissões', 'Acessar']],
            ],
            '321' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 321 - Relatório de venda/custo/lucro - Produtos',
                'objeto' => 'o relatório de vendas, custos e lucros',
                'funcoes' => ['01' => ['ver vendas, custos e lucros dos produtos', 'Acessar']],
            ],
            '337' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 337 - Relatório de venda/custo/lucro - Serviços',
                'objeto' => 'o relatório de vendas, custos e lucros dos serviços',
                'funcoes' => ['01' => ['ver vendas, custos e lucros dos serviços', 'Acessar']],
            ],
            '365' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 365 - Relatório de comissões',
                'objeto' => 'o relatório de comissões',
                'funcoes' => ['01' => ['emitir o relatório de comissões', 'Acessar']],
            ],
            '487' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 487 - Regras de desconto', 'objeto' => 'regras de desconto'],
            '361' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 361 - Regras de liberação de venda', 'objeto' => 'exceções de bloqueio de vendas'],
            '362' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 362 - Parâmetros de bloqueio de vendas', 'objeto' => 'parâmetros de bloqueio de vendas'],
            '393' => ['caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 393 - Metas de Vendas', 'objeto' => 'metas de vendas', 'funcoes' => ['06' => ['ver o dashboard de metas', 'Dashboard de Metas']]],
            '009' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 009 - Cadastro', 'objeto' => 'produtos', 'funcoes' => ['05' => ['emitir o relatório de produtos', 'Relatórios'], '09' => ['incluir ou remover fotos de produtos', 'Foto'], '10' => ['ver produtos inativos', 'Ver produtos inativos'], '11' => ['ver os custos dos produtos', 'Visualizar custos'], '17' => ['alterar preços, nível e desconto máximo de produtos', 'Acessar a guia Custos Preços'], '22' => ['alterar preços e promoções de produtos e ver os preços por cliente', 'Preços/promoções do produto'],
                '07' => ['ver os clientes que compraram o produto', 'Clientes que compraram este produto'], '12' => ['ver os fornecedores do produto', 'Fornecedores deste produto (baseado nas últimas compras)'],
                '20' => ['ver as regras de ICMS do produto', 'Regras de tributação do ICMS aplicáveis a este produto'], '21' => ['duplicar produtos', 'Duplicar produto'], '43' => ['alterar itens na engenharia (estrutura) dos produtos', 'Altera Item na Engenharia'], '26' => ['ver o preço e o estoque do produto por unidade de medida', 'Preços/Estoque Atual do produto por Unidade de medida'], '44' => ['destacar produtos na listagem', 'Destacar Produto'], '08' => ['consultar a estrutura (composição) dos produtos', 'Subprodutos que compõe este produto'], '24' => ['alterar o custo médio pela composição', 'Alterar custo médio através da composição'],
                '30' => ['ver as regras de IPI e II do produto', 'Regras de tributação do IPI e II aplicáveis a este produto'], '34' => ['ver a movimentação do produto', 'Movimentações'],
                '23' => ['ver a distribuição do produto nos lotes e séries', 'Distribuição do produto nas(os) Séries/Lotes'], '27' => ['consultar o histórico (observações) do produto', 'Consultar observações'],
                '28' => ['incluir observações no histórico do produto', 'Inserir observações'], '29' => ['excluir observações do histórico do produto', 'Excluir observações'],
                '45' => ['ver os orçamentos com o produto', 'Consultar - Acesso Orçamentos'], '41' => ['usar a classificação de produtos', 'Classificação de Produtos'], '42' => ['alterar o local do produto nos setores', 'Altera Local do Produto']]],
            '300' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; Grades &gt; 300 - Cadastro', 'objeto' => 'grades de produtos'],
            '057' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; Grades &gt; 057 - Características', 'objeto' => 'características de grade'],
            '010' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 010 - Editoras / Marcas', 'objeto' => 'marcas de produtos'],
            '011' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 011 - Grupos', 'objeto' => 'grupos de produtos'],
            '012' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 012 - Subgrupos', 'objeto' => 'subgrupos de produtos'],
            '1002' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 1002 - Categorias', 'objeto' => 'categorias de produtos'],
            '1003' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 1003 - Unidades de medida', 'objeto' => 'unidades de medida'],
            '1015' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 1015 - Ambientes', 'objeto' => 'ambientes'],
            '1016' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 1016 - Garantias', 'objeto' => 'garantias'],
            '013' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Serviços &gt; 013 - Cadastro', 'objeto' => 'serviços', 'funcoes' => ['05' => ['exportar a lista de serviços', 'Relatórios'], '06' => ['ver os clientes que compraram o serviço', 'Clientes que compraram este serviço'], '07' => ['ver os fornecedores do serviço', 'Fornecedores deste serviço']]],
            '014' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Serviços &gt; 014 - Grupos', 'objeto' => 'grupos de serviços'],
            // 174 - Gerar plano contábil idêntico ao plano financeiro (no Maestria ERP, uma das ações do Plano contábil). A árvore do
            // desktop (FINANCEIRO-TREEVIEW.TRV) mostra o item como "Gerar fornecedores no plano contábil", o nome do 175
            '174' => ['caminho' => 'Aba Financeiro &gt; Supervisor &gt; 174 - Gerar fornecedores no plano contábil (é o item do plano contábil idêntico; o nome está trocado na árvore do desktop)', 'objeto' => 'o plano contábil idêntico ao plano financeiro', 'funcoes' => ['01' => ['gerar o plano contábil idêntico ao plano financeiro', 'Acessar']]],
            // Contábil > Competências: a 163.01 abre a tela e libera incluir, alterar e excluir, como no desktop (só tem .01 e .02 Encerrar)
            '163' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 163 - Competências', 'objeto' => 'competências', 'funcoes' => ['01' => ['consultar, cadastrar, alterar e excluir competências', 'Consultar']]],
            // Contábil > Histórico contábil: como no desktop, a .01 abre a tela e libera cadastrar, alterar e excluir
            '172' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 172 - Histórico Contábil', 'objeto' => 'históricos contábeis', 'funcoes' => ['01' => ['consultar, cadastrar, alterar e excluir históricos contábeis', 'Acessar']]],
            // Contábil > Relatório diário: o item só tem a .01 (Visualizar), que abre a tela e libera a exportação (PDF, XLSX e CSV)
            '165' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 165 - Relatório Diário', 'objeto' => 'o relatório diário', 'funcoes' => ['01' => ['emitir o relatório diário', 'Visualizar']]],
            // Contábil > Relatório razão: o item só tem a .01 (Visualizar), que abre a tela e libera o razão de cada conta e a exportação
            '166' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 166 - Relatório Razão', 'objeto' => 'o relatório razão', 'funcoes' => ['01' => ['emitir o relatório razão', 'Visualizar']]],
            // Contábil > Balancete: a .01 (Visualizar) abre o balancete e libera a exportação; a .02 o resumo do balancete
            // e a .03 a configuração dos blocos do resumo (funções criadas pelo Maestria ERP, também no PERMISSOES.xml do desktop)
            '167' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 167 - Relatório Balancete', 'objeto' => 'o balancete', 'funcoes' => [
                '01' => ['emitir o balancete', 'Visualizar'],
                '02' => ['emitir o resumo do balancete', 'Resumo do balancete'],
                '03' => ['configurar os blocos do resumo do balancete', 'Configurar o resumo'],
                '04' => ['emitir o balanço patrimonial', 'Balanço patrimonial'],
                '05' => ['emitir o DRE contábil', 'DRE contábil'],
                '06' => ['configurar as linhas do DRE contábil', 'Configurar o DRE contábil'],
            ]],
            // Contábil > Lote de lançamentos e Lançamentos contábeis (no desktop o item se chama 164 - Consulta Lançamentos);
            // a .06 altera e recalcula os lotes e lançamentos gerados pela integração (pagar, receber e arquivo retorno), além da .03
            '164' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 164 - Consulta Lançamentos', 'objeto' => 'lotes e lançamentos contábeis', 'funcoes' => [
                '05' => ['exportar e emitir o relatório de conferência de lotes e lançamentos contábeis', 'Relatório'],
                '06' => ['alterar ou recalcular lotes e lançamentos gerados pela integração (pagar, receber e arquivo retorno)', 'Alterar lançamento da integração'],
            ]],
            // Contábil e Escrita > Exportação > Cordilheira (permissão criada pelo Maestria ERP; no desktop a tela segue a 164)
            '1070' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 1070 - Exportação contábil (Cordilheira)', 'objeto' => 'a exportação para o Cordilheira', 'funcoes' => [
                '01' => ['consultar a exportação para o Cordilheira', 'Consultar'],
                '02' => ['gerar arquivos para o Cordilheira', 'Gerar'],
                '03' => ['excluir lotes da exportação para o Cordilheira', 'Excluir'],
                '04' => ['encerrar lotes da exportação para o Cordilheira', 'Encerrar'],
                '05' => ['reabrir lotes da exportação para o Cordilheira', 'Reabrir'],
                '06' => ['emitir relatórios da exportação para o Cordilheira', 'Relatórios'],
            ]],
            // Contábil e Escrita > Inventário > Inventários (na árvore de permissões o item fica em Escrita Fiscal); a .06
            // encerra e também gera as diferenças do bloco K280
            '096' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; 096 - Inventários', 'objeto' => 'inventários', 'funcoes' => [
                '01' => ['consultar inventários e correções do inventário SPED', 'Consultar'],
                '02' => ['gerar inventários e incluir correções do inventário SPED', 'Novo'],
                '03' => ['incluir, alterar e remover itens de inventários e alterar correções do inventário SPED', 'Alterar'],
                '04' => ['excluir inventários e correções do inventário SPED', 'Excluir'],
                '05' => ['exportar inventários e correções do inventário SPED, emitir o livro de inventário e a posição do estoque inventariado', 'Relatórios'],
                '06' => ['encerrar inventários e gerar as diferenças do bloco K280', 'Encerrar'],
                '07' => ['reabrir inventários', 'Reabrir'],
                '08' => ['corrigir os custos do inventário', 'Corrigir custos do inventário'],
                '09' => ['zerar as quantidades negativas do inventário', 'Zerar quantidade negativa'],
            ]],
            // Contábil e Escrita > Relatórios gerenciais > Apuração do ICMS (no desktop: Escrita Fiscal > Relatórios > 313)
            '313' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 313 - Apuração de ICMS', 'objeto' => 'a apuração do ICMS', 'funcoes' => ['01' => ['emitir a apuração do ICMS', 'Acessar']]],
            // Contábil e Escrita > Escrita fiscal > Apurações > Faturamento detalhado (código do desktop, que não o conferia)
            '021' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 021 - Relatório Detalhado de Faturamentos', 'objeto' => 'o faturamento detalhado', 'funcoes' => ['01' => ['emitir o faturamento detalhado', 'Acessar']]],
            // Contábil e Escrita > Relatórios gerenciais > Apuração do NCM (código do Maestria ERP, ao lado da 313)
            '1050' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 1050 - Apuração por NCM', 'objeto' => 'a apuração por NCM', 'funcoes' => ['01' => ['emitir a apuração por NCM', 'Acessar']]],
            // Contábil e Escrita > Relatórios gerenciais > Apuração do PIS/PASEP e da COFINS (código do Maestria ERP, ao lado da 1050)
            '1051' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 1051 - Apuração de PIS/COFINS', 'objeto' => 'a apuração do PIS/PASEP e da COFINS', 'funcoes' => ['01' => ['emitir a apuração do PIS/PASEP e da COFINS', 'Acessar']]],
            // Contábil e Escrita > Relatórios gerenciais > Créditos de CBS/IBS (código do Maestria ERP)
            '1052' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 1052 - Créditos de CBS/IBS', 'objeto' => 'os créditos de CBS/IBS', 'funcoes' => [
                '01' => ['consultar os créditos de CBS/IBS', 'Consultar'], '02' => ['buscar os créditos na Receita', 'Buscar na Receita'], '03' => ['importar o arquivo do IBS', 'Importar arquivo'],
                '04' => ['marcar documentos sem direito a crédito', 'Marcar sem direito a crédito'], '05' => ['exportar os créditos de CBS/IBS', 'Relatórios'], '06' => ['configurar a credencial da Receita', 'Configurar credencial da Receita'],
                '07' => ['gerar o DARF das notas do fornecedor', 'Gerar DARF das notas do fornecedor'],
            ]],
            '1060' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 1060 - Débitos de CBS', 'objeto' => 'os débitos de CBS', 'funcoes' => [
                '01' => ['consultar os débitos de CBS', 'Consultar'], '02' => ['buscar os débitos na Receita', 'Buscar na Receita'], '03' => ['justificar divergências dos débitos', 'Justificar divergência'],
                '04' => ['exportar os débitos de CBS', 'Relatórios'], '05' => ['gerar o DARF do saldo do período', 'Gerar DARF do período'],
            ]],
            '1063' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 1063 - Pagamentos de CBS', 'objeto' => 'os pagamentos de CBS', 'funcoes' => [
                '01' => ['consultar os pagamentos de CBS', 'Consultar'], '02' => ['buscar os pagamentos na Receita', 'Buscar na Receita'], '03' => ['ligar e desligar o título ou o DARF do pagamento', 'Ligar e desligar título'],
                '04' => ['exportar os pagamentos de CBS', 'Relatórios'],
            ]],
            '1064' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Relatórios &gt; 1064 - Painel da CBS', 'objeto' => 'o painel da CBS', 'funcoes' => [
                '01' => ['consultar o painel da CBS', 'Consultar'],
            ]],
            // Contábil e Escrita > SPED > Espelho fiscal (a tela única que substitui Sincronizar notas e Auditar notas do desktop)
            '381' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 381 - Sincronizar Notas', 'objeto' => 'o espelho fiscal', 'funcoes' => [
                '01' => ['sincronizar as notas no espelho fiscal', 'Acessar'],
                '02' => ['gerar a recuperação de ST na sincronização', 'Gerar Entradas c/ST'],
            ]],
            '382' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 382 - Auditar Notas', 'objeto' => 'o espelho fiscal', 'funcoes' => [
                '01' => ['consultar o espelho fiscal', 'Acessar'],
                '02' => ['excluir o período do espelho fiscal', 'Excluir período'],
                '03' => ['excluir notas do espelho fiscal', 'Excluir nota'],
                '04' => ['recalcular os impostos das notas do espelho fiscal', 'Recalcular'],
                '05' => ['atualizar o espelho fiscal pelo faturamento', 'Atualizar do faturamento'],
            ]],
            // Contábil e Escrita > SPED > Gerar SPED Fiscal (383.02 "Excuir" do desktop não é usada: o histórico das gerações não é apagado)
            '383' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 383 - Sped Fiscal e Sped Pis/Cofins', 'objeto' => 'o SPED Fiscal e o SPED PIS/COFINS', 'funcoes' => [
                '01' => ['gerar e consultar o SPED Fiscal e o SPED PIS/COFINS e conferir o estoque de abertura da CBS', 'Acessar'],
                '03' => ['marcar o arquivo do SPED como transmitido', '"Marcar como transmitida"'],
            ]],
            // Contábil e Escrita > SPED > CIAP: 398 para os bens e 399 para as parcelas e a baixa
            '398' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 398 - CIAP', 'objeto' => 'o CIAP', 'funcoes' => [
                '01' => ['consultar o CIAP', 'Consultar'],
                '02' => ['incluir bens no CIAP', 'Nova'],
                '03' => ['alterar bens do CIAP', 'Alterar'],
                '04' => ['excluir bens do CIAP', 'Excluir'],
                '05' => ['exportar o CIAP', 'Relatórios'],
            ]],
            '399' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 399 - CIAP movimentacao', 'objeto' => 'as parcelas do CIAP', 'funcoes' => [
                '01' => ['consultar as parcelas do CIAP', 'Consultar'],
                '02' => ['incluir movimentos do CIAP', 'Nova'],
                '03' => ['alterar as parcelas do CIAP', 'Alterar'],
                '04' => ['excluir movimentos do CIAP', 'Excluir'],
                '05' => ['gerar as parcelas do CIAP', 'Gerar parcelas de um produto'],
                '06' => ['gerar as parcelas de vários bens do CIAP', 'Gerar parcelas de TODOS os produtos'],
            ]],
            // Contábil e Escrita > SPED > Estoque do bloco K
            '1067' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 1067 - Estoque do bloco K', 'objeto' => 'o estoque do bloco K', 'funcoes' => [
                '01' => ['consultar o estoque do bloco K', 'Consultar'],
                '02' => ['apurar o estoque do bloco K', 'Apurar'],
                '03' => ['fechar ou reabrir o mês do estoque do bloco K', 'Fechar e reabrir o mês'],
                '04' => ['exportar o estoque do bloco K', 'Relatórios'],
            ]],
            // Contábil e Escrita > Escrita fiscal > Guias e impostos
            '1076' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 1076 - Guias e impostos', 'objeto' => 'as guias de impostos', 'funcoes' => [
                '01' => ['consultar as guias de impostos', 'Consultar'],
                '02' => ['enviar guias de impostos', 'Enviar'],
                '03' => ['excluir ou cancelar guias de impostos', 'Excluir ou cancelar'],
                '04' => ['gerar a conta a pagar das guias de impostos', 'Gerar conta a pagar'],
            ]],
            // Contábil e Escrita > SPED e arquivos > Contador > Pendências e Documentos
            '1077' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 1077 - Pendências e documentos', 'objeto' => 'as pendências e os documentos com o contador', 'funcoes' => [
                '01' => ['consultar as pendências e os documentos com o contador', 'Consultar'],
                '02' => ['abrir e responder pendências com o contador', 'Abrir e responder pendências'],
                '03' => ['excluir ou cancelar pendências com o contador', 'Excluir ou cancelar pendências'],
                '04' => ['enviar ou alterar documentos com o contador', 'Enviar documentos'],
                '05' => ['excluir documentos com o contador', 'Excluir documentos'],
                '06' => ['ver ou enviar documentos de folha de pagamento', 'Documentos de folha'],
            ]],
            // Contábil e Escrita > SPED > Conferência do mês: fechamento do mês fiscal
            '1074' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 1074 - Fechamento do mês fiscal', 'objeto' => 'o fechamento do mês fiscal', 'funcoes' => [
                '01' => ['consultar o fechamento do mês fiscal', 'Consultar'],
                '02' => ['fechar o mês fiscal', 'Fechar'],
                '03' => ['reabrir o mês fiscal', 'Reabrir'],
            ]],
            // Contábil e Escrita > SPED > Importação e antecipação (RS)
            '1068' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 1068 - Importação e antecipação do RS', 'objeto' => 'a importação e a antecipação do RS', 'funcoes' => [
                '01' => ['consultar a importação e a antecipação do RS', 'Consultar'],
                '02' => ['incluir notas na importação e na antecipação do RS', 'Incluir'],
                '03' => ['alterar lançamentos da importação e da antecipação do RS', 'Alterar'],
                '04' => ['excluir lançamentos da importação e da antecipação do RS', 'Excluir'],
                '05' => ['exportar a importação e a antecipação do RS', 'Relatórios'],
            ]],
            // Contábil e Escrita > SPED > Ressarcimento de ST
            '1066' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 1066 - Ressarcimento de ST', 'objeto' => 'o ressarcimento de ST', 'funcoes' => [
                '01' => ['consultar o ressarcimento de ST', 'Consultar'],
                '02' => ['apurar o ressarcimento de ST', 'Apurar'],
                '03' => ['fechar ou reabrir o mês do ressarcimento de ST', 'Fechar e reabrir o mês'],
                '04' => ['exportar o ressarcimento de ST', 'Relatórios'],
            ]],
            // Contábil e Escrita > SPED > Créditos de ICMS, ICMS ST e IPI e Indicador de benefício (o desktop não tem permissão própria para o indicador)
            '692' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Sped Fiscal/Pis e Cofins &gt; 692 - Creditos ICMS/ICMSST/IPI', 'objeto' => 'as regras de crédito e o indicador de benefício do SPED Fiscal', 'funcoes' => [
                '01' => ['consultar as regras de crédito e o indicador de benefício do SPED Fiscal', 'Consultar'],
                '02' => ['incluir regras de crédito e códigos no indicador de benefício do SPED Fiscal', 'Novo'],
                '03' => ['alterar as regras de crédito e o indicador de benefício do SPED Fiscal', 'Alterar'],
                '04' => ['excluir regras de crédito e códigos do indicador de benefício do SPED Fiscal', 'Excluir'],
            ]],
            // Escrita Fiscal > Livro Fiscal: cada item só tem a .01 (Acessar), que abre a tela e libera a exportação
            '067' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Livro Fiscal &gt; 067 - Termo de Abertura/Encerramento', 'objeto' => 'o termo de abertura/encerramento do livro fiscal', 'funcoes' => ['01' => ['emitir o termo de abertura/encerramento do livro fiscal', 'Acessar']]],
            '069' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Livro Fiscal &gt; 069 - Registros de entradas', 'objeto' => 'o livro de registro de entradas', 'funcoes' => ['01' => ['emitir o livro de registro de entradas', 'Acessar']]],
            '097' => ['caminho' => 'Aba Contábil e Escrita &gt; Escrita Fiscal &gt; Livro Fiscal &gt; 097 - Registros de saídas', 'objeto' => 'o livro de registro de saídas', 'funcoes' => ['01' => ['emitir o livro de registro de saídas', 'Acessar']]],
            // Contábil > Apuração de Resultados: o encerramento das competências e o estorno dele
            '176' => ['caminho' => 'Aba Contábil e Escrita &gt; Contábil &gt; 176 - Apuração de Resultados', 'objeto' => 'a apuração de resultados', 'funcoes' => ['01' => ['encerrar competências e estornar o encerramento', 'Acessar']]],
            // Editora > Cadastro > Tipos de periódico, Periodicidades, Periódicos, Mídias e Especialidades (mesmos itens do desktop)
            '401' => ['caminho' => 'Aba Editora &gt; Cadastro &gt; 401 - Tipo de Periódico', 'objeto' => 'tipos de periódico'],
            '402' => ['caminho' => 'Aba Editora &gt; Cadastro &gt; 402 - Periodicidade', 'objeto' => 'periodicidades'],
            '403' => ['caminho' => 'Aba Editora &gt; Cadastro &gt; 403 - Periódico', 'objeto' => 'periódicos'],
            '404' => ['caminho' => 'Aba Editora &gt; Cadastro &gt; 404 - Mídias', 'objeto' => 'mídias'],
            '423' => ['caminho' => 'Aba Editora &gt; Cadastro &gt; 423 - Especialidades', 'objeto' => 'especialidades'],
            // Editora > Direitos autorais
            '475' => [
                'caminho' => 'Aba Editora &gt; Direitos Autorais &gt; 475 - Apuração',
                'objeto' => 'apurações de direitos autorais',
                'funcoes' => ['03' => ['refazer apurações de direitos autorais', 'Alterar']],
            ],
            '476' => [
                'caminho' => 'Aba Editora &gt; Direitos Autorais &gt; 476 - Comissão',
                'objeto' => 'comissões de direitos autorais',
                'funcoes' => ['04' => ['excluir ou estornar comissões de direitos autorais', 'Excluir'], '06' => ['finalizar as comissões e gerar os pagamentos', 'Finalizar']],
            ],
            // Imobiliária > Cadastros > Tipos de administração (no desktop: 444 - Tipo de Loja/Box)
            '444' => ['caminho' => 'Aba Imobiliária &gt; Cadastros &gt; 444 - Tipo de Loja/Box', 'objeto' => 'tipos de administração'],
            // Imobiliária > Cadastros > Imóveis (no desktop: 445 - Box/Imóvel) e as consultas do menu Mais ações
            '445' => ['caminho' => 'Aba Imobiliária &gt; Cadastros &gt; 445 - Box/Imóvel', 'objeto' => 'imóveis'],
            // Imobiliária > Cadastros > Ramos de atividade (no desktop: 446 - Ramo de atividade)
            '446' => ['caminho' => 'Aba Imobiliária &gt; Cadastros &gt; 446 - Ramo de atividade', 'objeto' => 'ramos de atividade'],
            // Imobiliária > Cadastros > Tabela do imposto de renda - pessoa física e Tabela de isenção e redução do IR
            // (no desktop as duas usam 447 - Tabela IR PF)
            '447' => ['caminho' => 'Aba Imobiliária &gt; Cadastros &gt; 447 - Tabela IR PF', 'objeto' => 'tabelas do imposto de renda e de redução do IR'],
            // Imobiliária > Contratos de administração (no desktop: 448 - Contrato de Adm)
            '448' => [
                'caminho' => 'Aba Imobiliária &gt; Contratos &gt; 448 - Contrato de Adm',
                'objeto' => 'contratos de administração',
                'funcoes' => ['06' => ['cancelar contratos de administração', 'Cancelar contrato'], '07' => ['duplicar contratos de administração', 'Duplicar contrato']],
            ],
            // Imobiliária > Contratos de administração > Lançamentos extras do proprietário (no desktop: 450 - Extras do Contrato de Adm)
            '450' => ['caminho' => 'Aba Imobiliária &gt; Contratos &gt; 448 - Contrato de Administração &gt; 450 - Extras Contrato Administração', 'objeto' => 'lançamentos extras do proprietário'],
            // Imobiliária > Contratos de locação > Lançamentos extras da locação (no desktop: 451 - Extras Contrato de Locação)
            '451' => ['caminho' => 'Aba Imobiliária &gt; Contratos &gt; 449 - Contrato de Locação &gt; 451 - Extras Contrato de Locação', 'objeto' => 'lançamentos extras da locação'],
            // Imobiliária > Contratos de locação > Faturamento de loja (no desktop: 452 - Faturamento de Loja)
            '452' => ['caminho' => 'Aba Imobiliária &gt; Contratos &gt; 449 - Contrato de Locação &gt; 452 - Faturamento de Loja', 'objeto' => 'o faturamento de loja'],
            // Imobiliária > Ordens de faturamento > Aluguéis (no desktop: Faturamento > 455 - Aluguéis). Prévia, definitivo e
            // estorno (.06 a .08) continuam no SAX desktop; a tela web só mostra o aviso com essas permissões
            '455' => [
                'caminho' => 'Aba Imobiliária &gt; Faturamento &gt; 455 - Aluguéis',
                'objeto' => 'ordens de faturamento de aluguel',
                'funcoes' => [
                    '06' => ['fazer a prévia das ordens de faturamento de aluguel', 'Prévia'],
                    '07' => ['faturar (definitivo) as ordens de faturamento de aluguel', 'Definitivo'],
                    '08' => ['estornar as ordens de faturamento de aluguel', 'Estornar'],
                ],
            ],
            // Imobiliária > Ordens de faturamento > Repasse (no desktop: Faturamento > 456 - Repasse). No menu "Mais ações":
            // .03 também recalcular pré-nota/total, corrigir ligação e IBS/CBS; .04 também os estornos individuais;
            // .05 relatório do movimento e recibo; .06 prévia; .07 definitivo e NFS-e; .08 estorno da ordem
            '456' => [
                'caminho' => 'Aba Imobiliária &gt; Faturamento &gt; 456 - Repasse',
                'objeto' => 'ordens de faturamento de repasse',
                'funcoes' => [
                    '03' => ['alterar e ajustar (recalcular, corrigir ligação, IBS/CBS) as ordens de faturamento de repasse', 'Alterar'],
                    '04' => ['excluir as ordens de faturamento de repasse e fazer os estornos individuais', 'Excluir'],
                    '05' => ['emitir os relatórios e o recibo das ordens de faturamento de repasse', 'Relatórios'],
                    '06' => ['fazer a prévia das ordens de faturamento de repasse', 'Prévia'],
                    '07' => ['faturar (definitivo) e gerar a NFS-e das ordens de faturamento de repasse', 'Definitivo'],
                    '08' => ['estornar as ordens de faturamento de repasse', 'Estornar'],
                ],
            ],
            // Imobiliária > Recibos > Consulta recibos do proprietário e Imobiliária > Relatórios gerenciais > Repasse personalizado
            // (no desktop: Relatórios > 457 - Gerenciais, função única que libera consultar, exportar, emitir e enviar os recibos
            // por e-mail e consultar, apurar, reapurar, imprimir, exportar e excluir o repasse personalizado)
            '457' => [
                'caminho' => 'Aba Imobiliária &gt; Relatórios &gt; 457 - Gerenciais',
                'objeto' => 'os relatórios gerenciais da imobiliária',
                'funcoes' => ['01' => ['consultar, emitir e enviar os recibos do proprietário, consultar, apurar, imprimir e excluir o repasse personalizado, consultar os recebimentos por imóvel e o movimento de aluguel por período', 'Acessar']],
            ],
            // Imobiliária > Imposto de renda > Consulta imposto de renda (no desktop: Imposto de Renda > 458 - Consultar IRPF).
            // .02 inclui e altera a ordem; .04 gera o movimento e corrige as ligações (esta só supervisor)
            '458' => [
                'caminho' => 'Aba Imobiliária &gt; Imposto de Renda &gt; 458 - Consultar IRPF',
                'objeto' => 'as ordens IRPF (consulta do imposto de renda)',
                'funcoes' => [
                    '01' => ['consultar as ordens IRPF e o movimento do imposto de renda', 'Consultar'],
                    '02' => ['incluir e alterar ordens IRPF', 'Novo'],
                    '03' => ['excluir ordens IRPF e o movimento do ano', 'Excluir'],
                    '04' => ['gerar o movimento Dimob/informe de rendimentos e corrigir as ligações', 'Gerar Mvto Dimob'],
                ],
            ],
            // Imobiliária > Auditoria > Histórico de locações (no desktop: Auditoria > 459 - Auditoria locação): só "Acessar",
            // que vale para consultar, registrar, alterar e excluir observações e imprimir o histórico
            '459' => [
                'caminho' => 'Aba Imobiliária &gt; Auditoria &gt; 459 - Auditoria locação',
                'objeto' => 'o histórico de locações',
                'funcoes' => ['01' => ['consultar o histórico de locações e registrar, alterar e excluir observações', 'Acessar']],
            ],
            // Imobiliária e Editora > Parâmetros gerais (no desktop, o mesmo item 460 nas duas abas): consultar e gravar
            '460' => [
                'caminho' => 'Aba Imobiliária ou Editora &gt; Parâmetros Gerais &gt; 460 - Parâmetros',
                'objeto' => 'os parâmetros gerais da imobiliária e da Editora',
                'funcoes' => ['01' => ['consultar e alterar os parâmetros gerais', 'Acessar']],
            ],
            // Imobiliária > Imposto de renda > Informe de rendimentos (no desktop: Imposto de Renda > 462 - Informe de Rendimentos)
            '462' => [
                'caminho' => 'Aba Imobiliária &gt; Imposto de Renda &gt; 462 - Informe de Rendimentos',
                'objeto' => 'o informe de rendimentos',
                'funcoes' => [
                    '01' => ['emitir o informe de rendimentos dos proprietários', 'Acessar'],
                    '02' => ['alterar os valores do informe de rendimentos e da Dimob', 'Alterar Valores'],
                ],
            ],
            // Imobiliária > Imposto de renda > Consulta Dimob e Dimob (arquivo da Receita) (no desktop: 461 - Dimob, função única Acessar)
            '461' => [
                'caminho' => 'Aba Imobiliária &gt; Imposto de Renda &gt; 461 - Dimob',
                'objeto' => 'a Dimob',
                'funcoes' => ['01' => ['consultar a Dimob e gerar o arquivo da Dimob', 'Acessar']],
            ],
            // Imobiliária > Contratos de locação > Contratos de locação vencidos (no desktop: 453 - Contratos Vencidos)
            '453' => ['caminho' => 'Aba Imobiliária &gt; Contratos &gt; 449 - Contrato de Locação &gt; 453 - Contratos Vencidos', 'objeto' => 'os contratos de locação vencidos'],
            // Imobiliária > Contratos de locação (no desktop: 449 - Contrato de Locação) e as ações do menu Mais ações
            '449' => [
                'caminho' => 'Aba Imobiliária &gt; Contratos &gt; 449 - Contrato de Locação',
                'objeto' => 'contratos de locação',
                'funcoes' => [
                    '06' => ['cancelar, ativar ou desativar contratos de locação', 'Cancelar contrato'],
                    '07' => ['duplicar contratos de locação', 'Duplicar contrato'],
                    '08' => ['registrar observações nos contratos de locação', 'Registrar histórico de observações'],
                    '09' => ['ver o histórico de observações dos contratos de locação', 'Visualizar histórico de observações'],
                    '10' => ['alterar a contabilidade personalizada dos contratos de locação', 'Contabilidade personalizada'],
                    '11' => ['alterar ou atualizar a Res Sperata', 'Alterar/Atualizar Res Sperata'],
                    '12' => ['alterar o valor da parcela do contrato de locação', 'Alterar Valor da Parcela'],
                ],
            ],
            '454' => ['caminho' => 'Aba Imobiliária &gt; Contratos &gt; 449 - Contrato de Locação &gt; 454 - Reajuste de Aluguel', 'objeto' => 'reajustes de aluguel'],
            // Shopping > Cadastros > Box/Imóvel: o mesmo cadastro de Imobiliária > Imóveis (445); vale qualquer um dos dois
            '704' => ['caminho' => 'Aba Shopping &gt; Cadastros &gt; 704 - Box/Imóvel', 'objeto' => 'boxes'],
            '705' => ['caminho' => 'Aba Shopping &gt; Cadastros &gt; 705 - Histórico Box', 'objeto' => 'histórico do box'],
            '706' => ['caminho' => 'Aba Shopping &gt; Locações &gt; 706 - Consulta Locação', 'objeto' => 'locações do Shopping'],
            '179' => [
                'caminho' => 'Aba Shopping &gt; Faturamento &gt; 179 - Extras',
                'objeto' => 'extras do Shopping',
                'funcoes' => [
                    '02' => ['lançar extras do Shopping', 'Novo'],
                    '04' => ['emitir relatórios de extras do Shopping', 'Relatórios'],
                    '05' => ['excluir extras do Shopping', 'Excluir'],
                ],
            ],
            '707' => [
                'caminho' => 'Aba Shopping &gt; Faturamento &gt; 707 - Ordem de Faturamento',
                'objeto' => 'ordens de faturamento do Shopping',
                'funcoes' => [
                    '02' => ['criar ordens de faturamento do Shopping', 'Novo'],
                    '04' => ['excluir ordens de faturamento do Shopping', 'Excluir'],
                    '05' => ['emitir relatórios de ordens de faturamento do Shopping', 'Relatório'],
                    '06' => ['gerar a prévia de ordens de faturamento do Shopping', 'Gerar Prévia'],
                    '07' => ['faturar ordens e extras do Shopping', 'Gerar Definitivo'],
                    '08' => ['estornar ordens e extras faturados do Shopping', 'Estornar'],
                ],
            ],
            '719' => [
                'caminho' => 'Aba Shopping &gt; Faturamento &gt; 719 - Ordem Chamada de Capital',
                'objeto' => 'ordens de chamada de capital do Shopping',
                'funcoes' => [
                    '02' => ['criar ordens de chamada de capital do Shopping', 'Novo'],
                    '04' => ['excluir ordens de chamada de capital do Shopping', 'Excluir'],
                    '05' => ['emitir relatórios de chamada de capital do Shopping', 'Relatório'],
                    '06' => ['gerar a prévia da chamada de capital do Shopping', 'Gerar Prévia'],
                    '07' => ['gerar os títulos da chamada de capital do Shopping', 'Gerar Definitivo'],
                    '08' => ['estornar a chamada de capital do Shopping', 'Estornar'],
                ],
            ],
            // Compras / Estoque > Custos e preços (o desktop confere a 005 nos níveis; o Maestria ERP usa a 372)
            '372' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 372 - Níveis', 'objeto' => 'níveis de margem'],
            '024' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 024 - Tabelas de preços',
                'objeto' => 'tabelas de preços',
                'funcoes' => [
                    '02' => ['cadastrar ou duplicar tabelas de preços', 'Novo'],
                    '06' => ['marcar a tabela de preços padrão', 'Marcar como padrão'],
                    '07' => ['marcar tabelas de consulta', 'Marcar como Tabela de Consulta'],
                ],
            ],
            '339' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 339 - Composições da margem',
                'objeto' => 'margens adicionais',
                'funcoes' => ['02' => ['cadastrar margens adicionais', 'Nova']],
            ],
            '302' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; 302 - Recálculo de custos, preços e lucros',
                'objeto' => 'desbloqueio de produtos para recálculo de preço',
                'funcoes' => ['01' => ['desbloquear produtos para recálculo de preço', 'Acessar']],
            ],
            '055' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Produtos &gt; Reajuste &gt; 055 - Reajuste de custos, preços e lucros',
                'objeto' => 'reajuste de preços',
                'funcoes' => ['01' => ['reajustar custos, preços e lucros', 'Acessar']],
            ],
            // PPCP (Aba PPCP > Cadastro), as permissões do desktop e as do Maestria ERP (1007 a 1010 e 1037)
            '400' => [
                'caminho' => 'Aba PPCP &gt; Cadastro &gt; 400 - Lista de Operações',
                'funcoes' => [
                    '01' => ['consultar as operações e os apontamentos de produção', 'Consultar'],
                    '03' => ['imprimir e exportar a lista de operações', 'Imprimir'],
                    '04' => ['fazer o apontamento da produção', 'Apontamento Produção'],
                    '05' => ['abrir o apontamento de chão de fábrica (apontamento direto)', 'Apontamento Chão de Fábrica'],
                    '06' => ['alterar o recurso da operação', 'Alterar Recurso'],
                    '07' => ['alterar a célula de trabalho da operação', 'Alterar Célula'],
                    '08' => ['imprimir etiquetas de operações', 'Imprimir Etiquetas'],
                    '09' => ['excluir entradas, apontamentos e pausas', 'Excluir Entradas/Apontamentos/Pausas'],
                    '10' => ['iniciar e finalizar apontamentos', 'Iniciar/Finalizar'],
                    '11' => ['fazer apontamento manual', 'Apontamento Manual'],
                    '12' => ['ver as ordens de produção de todos os usuários e escolher outro responsável pela produção', 'Visualiza Todas as Produções'],
                ],
            ],
            '424' => [
                'caminho' => 'Aba PPCP &gt; Cadastro &gt; 424 - Ordem de Produção',
                'objeto' => 'ordens de produção',
                'funcoes' => [
                    '02' => ['criar ordens de produção', 'Inserir'],
                    '03' => ['alterar ordens de produção', 'Alterar'],
                    '04' => ['emitir relatórios de ordens de produção', 'Relatórios'],
                    '05' => ['separar estoque para a produção', 'Separar Estoque'],
                    '06' => ['encerrar ordens de produção', 'Encerrar'],
                    '07' => ['estornar ordens de produção', 'Estornar'],
                    '08' => ['fazer o encerramento parcial de ordens de produção', 'Encerramento Parcial'],
                    '09' => ['estornar o encerramento parcial', 'Estornar Encerramento Parcial'],
                    '10' => ['reimprimir relatórios de ordens de produção', 'Reimprimir Relatórios'],
                    '11' => ['excluir ordens de produção', 'Excluir'],
                ],
            ],
            // Pedagogia > Cursos (faixa do Maestria ERP: o desktop não tinha código para cursos e pacotes)
            '1055' => ['caminho' => 'Aba Pedagógico &gt; Cursos &gt; 1055 - Cursos', 'objeto' => 'cursos'],
            '1056' => ['caminho' => 'Aba Pedagógico &gt; Cursos &gt; 1056 - Pacotes e sub-pacotes', 'objeto' => 'pacotes e sub-pacotes'],
            '1057' => ['caminho' => 'Aba Pedagógico &gt; Disciplinas &gt; 1057 - Disciplinas', 'objeto' => 'disciplinas'],
            '1058' => ['caminho' => 'Aba Pedagógico &gt; Salas de Aula &gt; 1058 - Salas de aula', 'objeto' => 'salas de aula'],
            '434' => [
                'caminho' => 'Aba Pedagógico &gt; Turmas &gt; 434 - Turmas', 'objeto' => 'turmas',
                'funcoes' => [
                    '02' => ['cadastrar turmas', 'Inserir'],
                    '06' => ['recalcular a pré-pauta da turma ou justificar aulas', 'Recalcular pré-pauta'],
                    '07' => ['incluir ou remover alunos da turma', 'Adicionar aluno nesta turma'],
                    '08' => ['criar uma turma a partir de outra', 'Criar turma a partir desta'],
                    '09' => ['trocar o professor ou a sala da turma', 'Trocar professor/sala'],
                    '10' => ['incluir pré-pauta manual na turma', 'Adicionar pré-pauta'],
                ],
            ],
            // Pedagogia > Turmas > Avaliações (1061 do Maestria ERP)
            '1061' => [
                'caminho' => 'Aba Pedagógico &gt; Turmas &gt; 1061 - Avaliações', 'objeto' => 'avaliações',
                'funcoes' => [
                    '01' => ['consultar as avaliações e as notas dos alunos', 'Consultar'],
                    '02' => ['lançar avaliações e as notas dos alunos', 'Lançar avaliação'],
                    '03' => ['alterar as avaliações e as notas dos alunos', 'Alterar notas'],
                    '04' => ['excluir avaliações', 'Excluir'],
                    '05' => ['emitir os relatórios de avaliações e notas', 'Relatórios'],
                ],
            ],
            // Pedagogia > Turmas > Transferências (1062 do Maestria ERP)
            '1062' => [
                'caminho' => 'Aba Pedagógico &gt; Turmas &gt; 1062 - Transferências', 'objeto' => 'transferências',
                'funcoes' => [
                    '01' => ['consultar as transferências de alunos entre turmas', 'Consultar'],
                    '02' => ['transferir alunos de uma turma para outra', 'Transferir aluno'],
                    '03' => ['alterar a observação das transferências', 'Alterar observação'],
                    '04' => ['desfazer transferências', 'Desfazer transferência'],
                    '05' => ['emitir o termo e os relatórios de transferências', 'Relatórios'],
                ],
            ],
            // Pedagogia > Atividade extra classe (463 do desktop): atividades e matrículas
            '463' => [
                'caminho' => 'Aba Pedagógico &gt; Extra Classe &gt; 463 - Lista de Extra-Classe', 'objeto' => 'atividades extra classe',
                'funcoes' => [
                    '01' => ['consultar as atividades extra classe e as matrículas', 'Consultar'],
                    '02' => ['cadastrar atividades extra classe', 'Novo'],
                    '03' => ['alterar atividades extra classe', 'Alterar'],
                    '04' => ['excluir atividades extra classe', 'Excluir'],
                    '05' => ['matricular, alterar ou remover matrículas em atividades extra classe', 'Matricular'],
                    '06' => ['fazer a chamada das atividades extra classe', 'Pauta/Chamada'],
                    '07' => ['emitir os relatórios, a pauta e os certificados das atividades extra classe', 'Imprimir'],
                    '08' => ['matricular acima da capacidade da atividade extra classe', 'Matricular Acima da Capacidade'],
                ],
            ],
            '182' => ['caminho' => 'Aba Pedagógico &gt; Status &gt; 182 - Alterar Status da Turma', 'funcoes' => ['01' => ['trocar o status da turma', 'Permitir']]],
            // Pedagogia > Pautas de chamada (1059 do Maestria ERP; 180, 181 e 183 do desktop)
            '1059' => [
                'caminho' => 'Aba Pedagógico &gt; Pautas de chamada &gt; 1059 - Pautas de chamada', 'objeto' => 'pautas de chamada',
                'funcoes' => [
                    '01' => ['consultar as pautas de chamada', 'Consultar'],
                    '02' => ['lançar a chamada das aulas', 'Lançar chamada'],
                    '03' => ['emitir os relatórios das pautas de chamada', 'Relatórios'],
                    '04' => ['finalizar ou estornar a finalização da disciplina na turma', 'Finalizar/estornar disciplina'],
                    '05' => ['justificar faltas dos alunos e marcar o contato efetuado sobre a falta', 'Justificar falta'],
                    '06' => ['agendar, alterar ou excluir reposições de aula e registrar a presença nelas', 'Agendar/excluir reposição'],
                ],
            ],
            '180' => ['caminho' => 'Aba Pedagógico &gt; Pautas de chamada &gt; 180 - Excluir Chamadas', 'funcoes' => ['01' => ['excluir a chamada de uma aula', 'Excluir Chamadas']]],
            '181' => ['caminho' => 'Aba Pedagógico &gt; Pautas de chamada &gt; 181 - Alterar Chamadas', 'funcoes' => ['01' => ['alterar a chamada de uma aula já lançada', 'Alterar Chamadas']]],
            '183' => ['caminho' => 'Aba Pedagógico &gt; Pautas de chamada &gt; 183 - Alterar Data da Aula', 'funcoes' => ['01' => ['alterar a data da aula', 'Permitir Alterar data da aula - pauta']]],
            '427' => $cadastroPpcp('427 - Máquinas', 'máquinas'),
            '428' => $cadastroPpcp('428 - Ferramentas', 'ferramentas'),
            '429' => $cadastroPpcp('429 - Conjunto', 'conjuntos'),
            '430' => $cadastroPpcp('430 - Recursos', 'recursos'),
            '431' => $cadastroPpcp('431 - Células', 'células de trabalho'),
            '703' => ['caminho' => 'Aba PPCP &gt; Producao &gt; 703 - Imprimir quantidade superior de etiquetas', 'funcoes' => ['01' => ['imprimir mais etiquetas que a quantidade da produção', 'Imprimir']]],
            '1007' => ['caminho' => 'Aba PPCP &gt; Cadastro &gt; 1007 - Roteiros de produção', 'objeto' => 'roteiros de produção'],
            '1008' => ['caminho' => 'Aba PPCP &gt; Cadastro &gt; 1008 - Motivos de perda', 'objeto' => 'motivos de perda'],
            '1009' => ['caminho' => 'Aba PPCP &gt; Cadastro &gt; 1009 - Operadores', 'objeto' => 'operadores'],
            '1010' => ['caminho' => 'Aba PPCP &gt; Cadastro &gt; 1010 - Lotes de produção', 'objeto' => 'lotes de produção'],
            '1037' => ['caminho' => 'Aba PPCP &gt; Cadastro &gt; 1037 - Horários de trabalho', 'objeto' => 'horários de trabalho'],
            // PPCP > Ajuste de empenho (tela de operação por OP, ao lado da 424 - Ordem de Produção)
            '1038' => [
                'caminho' => 'Aba PPCP &gt; Cadastro &gt; 1038 - Ajuste de empenho',
                'objeto' => 'o ajuste de empenho',
                'funcoes' => [
                    '01' => ['consultar o ajuste de empenho das ordens de produção', 'Consultar'],
                    '02' => ['gravar o ajuste de empenho (utilizado, perdido, setor e lotes dos componentes)', 'Gravar o ajuste'],
                    '03' => ['incluir, trocar ou excluir componentes do empenho da ordem de produção', 'Incluir, trocar e excluir componente'],
                    '04' => ['registrar ou remover perdas no ajuste de empenho', 'Registrar perdas'],
                    '05' => ['emitir o relatório do ajuste de empenho', 'Relatórios'],
                ],
            ],
            // PPCP > Previsão de carregamento (recurso exclusivo previsao_carregamento, Config\Empresas)
            '1028' => [
                'caminho' => 'Aba PPCP &gt; Producao &gt; 1028 - Previsão de carregamento',
                'objeto' => 'a previsão de carregamento',
                'funcoes' => [
                    '01' => ['consultar a previsão de carregamento', 'Consultar'],
                    '02' => ['gerar o checklist de carregamento', 'Checklist de carregamento'],
                    '03' => ['exportar a previsão de carregamento', 'Relatórios'],
                ],
            ],
            // PPCP > Retrabalhos (registro, custos pela OP de retrabalho, análise e importação da planilha)
            '1048' => [
                'caminho' => 'Aba PPCP &gt; Producao &gt; 1048 - Retrabalhos',
                'objeto' => 'os retrabalhos',
                'funcoes' => [
                    '01' => ['consultar os retrabalhos', 'Consultar'],
                    '02' => ['registrar retrabalhos e cadastrar classificações', 'Novo'],
                    '03' => ['alterar retrabalhos, as fotos e as classificações', 'Alterar'],
                    '04' => ['excluir retrabalhos e classificações', 'Excluir'],
                    '05' => ['exportar os retrabalhos e abrir a análise', 'Relatórios'],
                    '06' => ['gerar a OP de retrabalho', 'Gerar OP de retrabalho'],
                    '07' => ['importar a planilha de retrabalhos', 'Importar planilha'],
                    '08' => ['alterar a situação dos retrabalhos', 'Alterar situação'],
                    '09' => ['gerar e enviar o termo de entrega dos retrabalhos', 'Termo de entrega'],
                    '10' => ['lançar, alterar e excluir as despesas dos retrabalhos', 'Lançar despesas'],
                    '11' => ['aprovar as despesas dos retrabalhos e gerar o financeiro', 'Aprovar despesas e gerar financeiro'],
                ],
            ],
            '087' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Legislações &gt; Federais &gt; 087 - Classificações fiscais', 'objeto' => 'classificações fiscais'],
            // O mesmo item 473 libera a Tabela Camex e a Tabela CEST
            '473' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Legislações &gt; Federais &gt; 473 - Tabela CAMEX / CEST',
                'objeto' => 'as tabelas Camex e CEST',
                'funcoes' => [
                    '01' => ['consultar e exportar as tabelas Camex e CEST', 'Consultar'],
                    '02' => ['incluir itens nas tabelas Camex e CEST', 'Nova'],
                    '03' => ['alterar itens das tabelas Camex e CEST', 'Alterar'],
                    '04' => ['excluir itens das tabelas Camex e CEST', 'Excluir'],
                ],
            ],
            // A 472 não tem "Relatórios": a exportação da tela usa a 472.01
            '472' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 472 - Tabela ANP',
                'objeto' => 'a tabela ANP',
                'funcoes' => [
                    '01' => ['consultar e exportar a tabela ANP', 'Consultar'],
                    '02' => ['incluir itens na tabela ANP', 'Nova'],
                    '03' => ['alterar itens da tabela ANP', 'Alterar'],
                    '04' => ['excluir itens da tabela ANP', 'Excluir'],
                ],
            ],
            // A 699 não tem "Relatórios": a exportação da tela usa a 699.01
            '699' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 699 - Receitas GNRe',
                'objeto' => 'receitas GNRe',
                'funcoes' => ['01' => ['consultar e exportar receitas GNRe', 'Consulta']],
            ],
            // A 700 não tem "Relatórios": a exportação da tela usa a 700.01
            '700' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 700 - Produtos GNRe',
                'objeto' => 'produtos GNRe',
                'funcoes' => ['01' => ['consultar e exportar produtos GNRe', 'Consulta']],
            ],
            // A 702 não tem "Relatórios": a exportação da tela usa a 702.01
            '702' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 702 - Campos Extras GNRe',
                'objeto' => 'campos extras GNRe',
                'funcoes' => ['01' => ['consultar e exportar campos extras GNRe', 'Consulta']],
            ],
            // A 701 não tem "Relatórios": a exportação da tela usa a 701.01
            '701' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 701 - Documentos GNRe',
                'objeto' => 'documentos GNRe',
                'funcoes' => ['01' => ['consultar e exportar documentos GNRe', 'Consulta']],
            ],
            // A 711 não tem "Relatórios": a exportação da tela usa a 711.01
            '711' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 711 - Detalhamentos GNRe',
                'objeto' => 'detalhamentos GNRe',
                'funcoes' => ['01' => ['consultar e exportar detalhamentos GNRe', 'Consulta']],
            ],
            '1004' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 1004 - Status', 'objeto' => 'status'],
            // CRM > Cadastros do CRM
            '195' => $cadastroCrm('195 - Lista de Eventos', 'eventos do CRM'),
            '196' => $cadastroCrm('196 - Lista de Campanhas', 'campanhas do CRM'),
            '197' => $cadastroCrm('197 - Lista de Mídias', 'mídias do CRM'),
            // CRM > Cadastros > Estratégias: a .05 do desktop é "Inativar"
            '194' => array_replace_recursive($cadastroCrm('194 - Lista de Estratégias', 'estratégias do CRM'), [
                'funcoes' => ['05' => ['ativar ou inativar estratégias do CRM', 'Inativar']],
            ]),
            // CRM > Configurações > Status de oportunidades (código do Maestria ERP; no desktop a tela não tinha permissão)
            '1049' => [
                'caminho' => 'Aba CRM &gt; Cadastro &gt; 1049 - Status de oportunidades',
                'objeto' => 'status de oportunidades',
                'funcoes' => [
                    '01' => ['consultar os status de oportunidades', 'Consultar'],
                    '02' => ['cadastrar status de oportunidades', 'Novo'],
                    '03' => ['alterar status de oportunidades', 'Alterar'],
                    '04' => ['excluir status de oportunidades', 'Excluir'],
                    '05' => ['exportar os status de oportunidades', 'Relatórios'],
                ],
            ],
            // BI > Planejamento estratégico (códigos do Maestria ERP; ficam ao lado da 1049 na aba "CRM e BI", que é o nome do módulo em Configurar Permissões)
            '1078' => [
                'caminho' => 'Aba CRM e BI &gt; Cadastro &gt; 1078 - Planejamento estratégico',
                'objeto' => 'planejamento estratégico',
                'funcoes' => [
                    '01' => ['consultar o painel do planejamento estratégico', 'Consultar'],
                    '02' => ['exportar os indicadores do planejamento estratégico', 'Exportar'],
                ],
            ],
            '1079' => [
                'caminho' => 'Aba CRM e BI &gt; Cadastro &gt; 1079 - Objetivos e planos de ação',
                'objeto' => 'objetivos e planos de ação',
                'funcoes' => [
                    '01' => ['consultar os objetivos e planos de ação', 'Consultar'],
                    '02' => ['cadastrar objetivos e planos de ação', 'Novo'],
                    '03' => ['alterar objetivos e planos de ação', 'Alterar'],
                    '04' => ['excluir objetivos e planos de ação', 'Excluir'],
                    '05' => ['exportar os objetivos e planos de ação', 'Relatórios'],
                ],
            ],
            '1080' => [
                'caminho' => 'Aba CRM e BI &gt; Cadastro &gt; 1080 - Metas e indicadores',
                'objeto' => 'metas e indicadores',
                'funcoes' => [
                    '01' => ['consultar as metas e os indicadores', 'Consultar'],
                    '02' => ['escolher os indicadores e os responsáveis', 'Alterar indicadores e responsáveis'],
                    '03' => ['alterar as metas dos indicadores', 'Alterar metas'],
                    '04' => ['alterar os pesos de influência entre os indicadores', 'Alterar pesos de influência'],
                ],
            ],
            // Concorrentes: sem tela própria no Maestria ERP (cadastrados pela busca da aba Concorrentes da oportunidade); o desktop não tem a .05
            '193' => [
                'caminho' => 'Aba CRM &gt; Cadastro &gt; 193 - CRM Lista de Concorrentes',
                'objeto' => 'concorrentes do CRM',
                'funcoes' => [
                    '01' => ['consultar concorrentes do CRM', 'Visualizar'],
                    '02' => ['cadastrar concorrentes do CRM', 'Inserir'],
                    '03' => ['alterar concorrentes do CRM', 'Alterar'],
                    '04' => ['excluir concorrentes do CRM', 'Excluir'],
                ],
            ],
            '190' => [
                'caminho' => 'Aba CRM &gt; Cadastro &gt; 190 - CRM Lista de Oportunidades',
                'objeto' => 'oportunidades do CRM',
                'funcoes' => [
                    '01' => ['consultar as oportunidades do CRM', 'Acessar a Tela(Listar)'],
                    '02' => ['cadastrar oportunidades', 'Inserir Novo Registro'],
                    '03' => ['alterar oportunidades', 'Alterar Registro'],
                    '04' => ['excluir oportunidades', 'Excluir'],
                    '05' => ['incluir notas nas oportunidades', 'Inserir Nota(Anotações)'],
                    '06' => ['ver os detalhes das oportunidades', 'Exibir Detalhes'],
                    '07' => ['ver o funil de vendas', 'Exibir Funil de Vendas'],
                    '08' => ['escolher outro colaborador na oportunidade', 'Alterar Colaborador'],
                    '09' => ['escolher o responsável da oportunidade', 'Alterar Responsável'],
                    '10' => ['escolher a si mesmo como responsável da oportunidade', 'Alterar Responsável(Somente alterar para o usuário atual)'],
                    '11' => ['gerar os relatórios e exportar as oportunidades', 'Relatórios'],
                ],
            ],
            // Leads do CRM: .05/.06/.08/.09/.10/.14/.15 sem uso na etapa 4a do Maestria ERP; .17 criada pelo Maestria ERP
            '191' => [
                'caminho' => 'Aba CRM &gt; Cadastro &gt; 191 - CRM Lista de Leads',
                'objeto' => 'leads do CRM',
                'funcoes' => [
                    '01' => ['consultar os leads do CRM', 'Visualizar'],
                    '02' => ['cadastrar leads', 'Inserir Novo Registro'],
                    '03' => ['alterar leads (dados, notas, fase e tarefas)', 'Alterar Registro'],
                    '04' => ['excluir leads', 'Excluir'],
                    '06' => ['criar compromissos para os leads', 'Criar Compromissos'],
                    '07' => ['converter leads em clientes', 'Converter para Cliente'],
                    '10' => ['importar leads', 'Importar Leads'],
                    '11' => ['ver os leads de outros colaboradores', 'Visualizar Leads de outros colaboradores'],
                    '12' => ['ver os leads vencidos', 'Visualizar Leads vencidos'],
                    '13' => ['atribuir vendedores, operadores e captadores aos leads', 'Atribuir vendedores'],
                    '14' => ['importar leads por arquivo', 'Importar Leads por Arquivo'],
                    '16' => ['agendar o retorno dos leads', 'Cadastrar Data de Retorno de Leads'],
                    '17' => ['gerar os relatórios e exportar os leads', 'Relatórios'],
                ],
            ],
            // Histórico de leads: a 443 só tem "Permitir" (consultar e exportar)
            '443' => [
                'caminho' => 'Aba CRM &gt; Cadastro &gt; 443 - Histórico de Leads',
                'objeto' => 'o histórico de leads do CRM',
                'funcoes' => ['01' => ['consultar o histórico de leads do CRM', 'Permitir']],
            ],
            // A 488 só tem "Acessar": libera ver e gravar a matriz, como no desktop
            '488' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 488 - Parâmetros de Status de Ordem de Serviço',
                'objeto' => 'a parametrização de status da ordem de serviço',
                'funcoes' => ['01' => ['acessar a parametrização de status da ordem de serviço', 'Acessar']],
            ],
            // Formas de pagamento (o mesmo item 004 aparece também em Aba Financeiro > Cadastros)
            '004' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 004 - Formas de pagamento',
                'objeto' => 'formas de pagamento',
                'funcoes' => [
                    '06' => ['disponibilizar formas de pagamento no site', 'Incluir/atualizar forma de pagamento no site'],
                    '07' => ['retirar formas de pagamento do site', 'Remover forma de pagamento do site'],
                ],
            ],
            '1005' => ['caminho' => 'Aba Financeiro &gt; Movimentação &gt; 1005 - Modelos de DRE', 'objeto' => 'modelos de DRE'],
            '1006' => ['caminho' => 'Aba Financeiro &gt; Movimentação &gt; 1006 - Variáveis de DRE', 'objeto' => 'variáveis de DRE'],
            // Financeiro > Cadastros > Alçadas de aprovação (níveis, regras, aprovadores, substitutos e motivos de reprovação)
            '1021' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 1021 - Alçadas de aprovação',
                'objeto' => 'alçadas de aprovação',
                'funcoes' => ['03' => ['alterar as alçadas de aprovação e sincronizar a aprovação', 'Alterar']],
            ],
            // Financeiro > Pagamentos > Aprovação de pagamentos (alçadas): consultar a aprovação de qualquer título e reenviar
            '1022' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 1022 - Aprovação de pagamentos',
                'objeto' => 'a aprovação de pagamentos',
                'funcoes' => [
                    '01' => ['consultar a aprovação por alçada de qualquer título', 'Consultar'],
                    '02' => ['reenviar títulos para aprovação', 'Reenviar para aprovação'],
                ],
            ],
            // Financeiro > Pagamentos > Pagamentos por remessa (CNAB 240 a pagar, Sicredi)
            '1024' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 1024 - Pagamentos por remessa',
                'objeto' => 'os pagamentos por remessa',
                'funcoes' => [
                    '01' => ['consultar os pagamentos por remessa', 'Consultar'],
                    '02' => ['gerar ou descartar remessas de pagamento', 'Gerar remessa'],
                    '03' => ['liberar e baixar o arquivo da remessa', 'Liberar e baixar o arquivo'],
                    '04' => ['importar o retorno do banco', 'Importar retorno'],
                    '05' => ['cancelar pagamentos enviados ao banco', 'Cancelar envio ao banco'],
                    '06' => ['configurar os convênios de pagamento e os feriados bancários', 'Configurar convênios'],
                    '07' => ['emitir relatórios das remessas', 'Relatórios'],
                ],
            ],
            // Financeiro > Cartões corporativos (Cartões, Compras e Faturas; criada pelo Maestria ERP)
            '1035' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 1035 - Cartões corporativos',
                'objeto' => 'os cartões corporativos',
                'funcoes' => [
                    '01' => ['consultar os cartões corporativos, as compras e as faturas', 'Consultar'],
                    '02' => ['cadastrar cartões corporativos', 'Novo'],
                    '03' => ['alterar cartões corporativos e os portadores', 'Alterar'],
                    '04' => ['excluir cartões corporativos e compras', 'Excluir'],
                    '05' => ['emitir relatórios e exportar os cartões corporativos', 'Relatórios'],
                    '06' => ['lançar e alterar compras no cartão corporativo', 'Lançar compras'],
                    '07' => ['fechar, reabrir e lançar encargos e estornos nas faturas do cartão', 'Fechar e reabrir faturas'],
                    '08' => ['pagar e estornar o pagamento das faturas do cartão', 'Pagar faturas'],
                    '09' => ['conferir a fatura pelo arquivo do banco (OFX/CSV)', 'Conferir fatura (OFX/CSV)'],
                    '10' => ['ver e lançar compras de outros portadores', 'Ver compras de todos os portadores'],
                ],
            ],
            // Financeiro > Cadastros > Projetos (obras) (o desktop não tem permissão para o cadastro de projetos)
            '1023' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 1023 - Projetos (obras)',
                'objeto' => 'projetos (obras)',
                'funcoes' => [
                    '06' => ['criar e usar modelos de projeto', 'Modelos de projeto'],
                    '07' => ['gravar a linha de base do cronograma do projeto', 'Linha de base'],
                    '08' => ['liberar o portal do cliente do projeto', 'Portal do cliente'],
                ],
            ],
            // Gerenciamento de Projeto > Cadastro: tarefas, apontamento de horas e equipe (criadas pelo Maestria ERP)
            '1045' => [
                'caminho' => 'Aba Gerenciamento de Projeto &gt; Cadastro &gt; 1045 - Tarefas de projeto',
                'objeto' => 'tarefas de projeto',
                'funcoes' => [
                    '05' => ['emitir relatórios e exportar as tarefas de projeto', 'Relatórios'],
                    '06' => ['alterar tarefas em que não é responsável, auxiliar nem quem criou', 'Alterar tarefas de outros'],
                    '07' => ['ver as tarefas de todos os projetos, mesmo sem participar deles', 'Ver todos os projetos'],
                ],
            ],
            '1046' => [
                'caminho' => 'Aba Gerenciamento de Projeto &gt; Cadastro &gt; 1046 - Apontamento de horas',
                'objeto' => 'o apontamento de horas',
                'funcoes' => [
                    '01' => ['lançar as próprias horas nas tarefas', 'Lançar as próprias'],
                    '02' => ['lançar horas para outros colaboradores', 'Lançar para outros'],
                    '03' => ['aprovar ou rejeitar as horas lançadas', 'Aprovar'],
                    '04' => ['ver o custo das horas', 'Ver custo'],
                    '05' => ['reabrir um período de apontamento fechado', 'Reabrir período'],
                    '06' => ['emitir relatórios e exportar as horas', 'Relatórios'],
                ],
            ],
            '1047' => [
                'caminho' => 'Aba Gerenciamento de Projeto &gt; Cadastro &gt; 1047 - Custo e capacidade da equipe',
                'objeto' => 'o custo e a capacidade da equipe',
                'funcoes' => [
                    '01' => ['consultar o custo por hora e a capacidade da equipe', 'Consultar'],
                    '02' => ['alterar o custo por hora e a capacidade da equipe', 'Alterar'],
                ],
            ],
            // Financeiro > Cadastros > Atividades do projeto (o desktop não confere permissão na tela de atividades)
            '1033' => ['caminho' => 'Aba Financeiro &gt; Cadastros &gt; 1033 - Atividades do projeto', 'objeto' => 'atividades do projeto'],
            // Financeiro > Cadastros > Índice financeiro (desktop: .01 Acessar, .02 Novo, .03 Alterar, .04 Excluir, .05 Relatórios)
            '066' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 066 - Índice financeiro',
                'objeto' => 'índices financeiros',
                'funcoes' => ['01' => ['acessar o cadastro de índices financeiros e o índice dos produtos indexados', 'Acessar']],
            ],
            // Financeiro > Cadastros > Despesas de viagem (desktop: só .01 Cadastra, .02 Altera, .03 Exclui; a consulta é livre)
            // Financeiro > Pagamentos > Holerites (TFRM_ConsultaHolerite do desktop) e Importar holerites
            '138' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; Holerites &gt; 138 - Cadastro',
                'objeto' => 'holerites',
                'funcoes' => [
                    '01' => ['consultar os holerites', 'Acessar'],
                    '02' => ['cadastrar e importar holerites', 'Novo'],
                    '03' => ['alterar holerites', 'Alterar'],
                    '04' => ['excluir holerites', 'Excluir'],
                    '05' => ['emitir os relatórios de holerites', 'Relatórios'],
                    '06' => ['imprimir ou visualizar holerites', 'Imprimir/visualizar holerite'],
                    '07' => ['gerar o pagamento de holerites', 'Gerar o pagamento'],
                    '08' => ['estornar o pagamento de holerites', 'Estornar pagamento'],
                ],
            ],
            // Holerites > Vencimentos/descontos; na web também vale para o cadastro de sistemas de folha (o desktop não confere permissão nele)
            '139' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; Holerites &gt; 139 - Vencimentos/descontos',
                'objeto' => 'sistemas de folha e vencimentos/descontos',
                'funcoes' => [
                    '01' => ['consultar os vencimentos/descontos', 'Consultar'],
                    '02' => ['cadastrar sistemas de folha e vencimentos/descontos', 'Novo'],
                    '03' => ['alterar sistemas de folha e vencimentos/descontos', 'Alterar'],
                    '04' => ['excluir sistemas de folha e vencimentos/descontos', 'Excluir'],
                    '05' => ['emitir os relatórios de vencimentos/descontos', 'Relatórios'],
                ],
            ],
            '200' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 200 - Despesas de Viagem',
                'objeto' => 'despesas de viagem',
                'funcoes' => [
                    '01' => ['cadastrar despesas de viagem', 'Cadastra'],
                    '02' => ['alterar despesas de viagem', 'Altera'],
                    '03' => ['excluir despesas de viagem', 'Exclui'],
                ],
            ],
            // Financeiro > Cadastros > Cotação de sucata (desktop: .01 Consulta, .02 Novo, .03 Alterar, .04 Excluir; sem Relatórios)
            '717' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 717 - Cotação de Sucata',
                'objeto' => 'cotações de sucata',
                'funcoes' => ['01' => ['consultar as cotações de sucata', 'Consulta']],
            ],
            // Financeiro > Cadastros > Redes e bandeiras de cartão (o desktop não tem permissão para a tela)
            '1025' => ['caminho' => 'Aba Financeiro &gt; Cadastros &gt; 1025 - Redes e bandeiras de cartão', 'objeto' => 'redes e bandeiras de cartão'],
            // Financeiro > Cadastros > Feriados (o desktop não tem permissão para a tela)
            '1026' => ['caminho' => 'Aba Financeiro &gt; Cadastros &gt; 1026 - Feriados', 'objeto' => 'feriados'],
            // Financeiro > Movimentação > Financiamentos/empréstimos (Emprestimo.pas do desktop)
            '124' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 124 - Financiamentos/empréstimos',
                'objeto' => 'financiamentos e empréstimos',
                'funcoes' => ['01' => ['acessar e efetuar financiamentos/empréstimos', 'Acessar']],
            ],
            // Financeiro > Movimentação > Descontos de duplicatas (funções do desktop)
            '129' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 129 - Descontos de duplicatas',
                'objeto' => 'descontos de duplicatas',
                'funcoes' => [
                    '01' => ['consultar os descontos de duplicatas', 'Acessar'],
                    '02' => ['cadastrar descontos de duplicatas', 'Novo'],
                    '03' => ['alterar descontos de duplicatas', 'Alterar'],
                    '04' => ['efetuar descontos de duplicatas', 'Efetuar'],
                    '05' => ['estornar descontos de duplicatas', 'Estornar'],
                    '06' => ['excluir descontos de duplicatas', 'Excluir'],
                    '07' => ['imprimir o borderô e exportar os descontos de duplicatas', 'Imprimir'],
                ],
            ],
            // Financeiro > Modelos de carta de cobrança (desktop: Configuração de carta de cobrança; o desktop só confere a .01;
            // .02 a .05 criadas pelo Maestria ERP em script_carta_cobranca_ajustes.sql)
            '110' => [
                'caminho' => 'Aba Financeiro &gt; Configurações &gt; 110 - Configurar Carta de Cobrança',
                'objeto' => 'modelos de carta de cobrança',
                'funcoes' => [
                    '01' => ['consultar os modelos de carta de cobrança', 'Acessar'],
                    '02' => ['cadastrar modelos de carta de cobrança', 'Novo'],
                    '03' => ['alterar modelos de carta de cobrança', 'Alterar'],
                    '04' => ['excluir modelos de carta de cobrança', 'Excluir'],
                    '05' => ['exportar os modelos de carta de cobrança', 'Relatórios'],
                ],
            ],
            // Financeiro > Recebimentos > Cobranças (desktop: ImprimeDuplicatas, funções do desktop)
            '113' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; Cobrança &gt; 113 - Bloquetos e arquivos de remessa para cobrança',
                'objeto' => 'cobranças',
                'funcoes' => [
                    '01' => ['acessar as cobranças', 'Acessar'],
                    '02' => ['alterar o tipo de recebimento dos títulos', 'Alterar tipo de recebimentos'],
                    // Cobrança registrada pelo Maestria ERP (boletos pela API do banco)
                    '03' => ['registrar boletos no banco', 'Registrar no banco'],
                    '04' => ['alterar ou prorrogar boletos no banco', 'Alterar e prorrogar no banco'],
                    '05' => ['configurar o convênio de cobrança registrada', 'Configurar o convênio'],
                ],
            ],
            // Financeiro > Recebimentos > Remessas de cobrança: importar o retorno CNAB da cobrança registrada (desktop: Processamento de arquivos de retorno)
            '145' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; Cobrança &gt; 145 - Processamento de arquivos de retorno',
                'objeto' => 'retornos de cobrança',
                'funcoes' => ['01' => ['importar e consultar os arquivos de retorno da cobrança', 'Acessar']],
            ],
            // Financeiro > Recebimentos > Links de pagamento (o desktop abre a consulta sem permissão)
            '1027' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; 1027 - Links de pagamento',
                'objeto' => 'links de pagamento',
                'funcoes' => [
                    '01' => ['consultar os links de pagamento', 'Consultar'],
                    '02' => ['atualizar a situação e efetivar links de pagamento', 'Atualizar situação e efetivar'],
                    '03' => ['enviar links de pagamento ao cliente', 'Enviar ao cliente'],
                    '04' => ['excluir links de pagamento', 'Excluir'],
                    '05' => ['exportar os links de pagamento', 'Relatórios'],
                    '06' => ['informar o cartão do pagamento de links de pagamento', 'Informar cartão do pagamento'],
                    '07' => ['gerar links de pagamento', 'Gerar link'],
                ],
            ],
            // Função "DRE" do desktop, no item 149 - Análise financeira
            '149' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 149 - Análise financeira',
                'funcoes' => ['01' => ['acessar o DRE Gerencial', 'Acessar']],
            ],
            // Financeiro > Conciliação bancária (extrato OFX/Open Finance e lançamentos)
            '120' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de contas &gt; 120 - Conciliação / Lançamentos',
                'objeto' => 'lançamentos de conta',
                'funcoes' => [
                    '01' => ['consultar a conciliação bancária', 'Consultar'],
                    '02' => ['importar extratos (OFX / Open Finance) e fazer lançamentos diretos pela conciliação', 'Novo'],
                    '03' => ['alterar o plano financeiro e o histórico de lançamentos', 'Alterar'],
                    '04' => ['excluir lançamentos diretos', 'Excluir'],
                    '05' => ['exportar a conciliação bancária', 'Relatórios'],
                    '06' => ['conciliar lançamentos e linhas do extrato', 'Conciliar'],
                    '07' => ['desconciliar lançamentos', 'Desconciliar'],
                    '08' => ['ver os detalhes da baixa', 'Detalhes'],
                    '09' => ['ver a origem do lançamento', 'Origem'],
                    '10' => ['alterar a data da conciliação', 'Altera data da Conciliação'],
                    '11' => ['fazer lançamentos em data diferente de hoje', 'Altera data da Conciliação/Lançamento ao incluir'],
                    '12' => ['conciliar ou desconciliar em meses anteriores ao atual', 'Permitir conciliação em meses anteriores ao atual'],
                    '13' => ['alterar o documento do título do lançamento', 'Alterar Documento'],
                ],
            ],
            '125' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de contas &gt; 125 - Transferências',
                'funcoes' => ['01' => ['fazer transferências entre contas e transferir o plano financeiro', 'Acessar']],
            ],
            '347' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 347 - Regiões', 'objeto' => 'regiões'],
            '348' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 348 - Subregiões', 'objeto' => 'sub-regiões'],
            '351' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 351 - Redes/Grupos', 'objeto' => 'redes/grupos'],
            '005' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 005 - Atividades / Profissões', 'objeto' => 'atividades/profissões'],
            '070' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; 070 - Aniversariantes',
                'objeto' => 'aniversariantes',
                'funcoes' => [
                    '01' => ['acessar a consulta de aniversariantes', 'Acessar'],
                    '02' => ['ver os aniversariantes de clientes de outros vendedores', 'Alterar vendedor'],
                ],
            ],
            '477' => [
                'caminho' => 'Gestão Vendas &gt; 477 - Clientes',
                'objeto' => 'clientes',
                'funcoes' => [
                    '01' => ['consultar a data da última compra', 'Consultar Data da Última Compra'],
                    '02' => ['ver a última compra de clientes de outros vendedores', 'Visualizar Data da Última Compra, Outros Vendedores'],
                    '03' => ['enviar e-mail personalizado', 'Enviar Email Personalizado'],
                ],
            ],
            '479' => [
                'caminho' => 'Gestão Vendas &gt; 479 - Catálogos',
                'objeto' => 'catálogos',
                'funcoes' => [
                    '06' => ['ver os catálogos enviados ao cliente', 'Visualizar Catálogos do Cliente'],
                    '07' => ['incluir, marcar como enviado ou remover catálogos do cliente', 'Vincular ao Cliente'],
                    '09' => ['atualizar o telefone e o e-mail do cliente', 'Altera email do cliente'],
                ],
            ],
            '480' => [
                'caminho' => 'Gestão Vendas &gt; 480 - Catálogos - Lotes',
                'objeto' => 'lotes de catálogos',
                'funcoes' => [
                    '06' => ['imprimir as etiquetas dos catálogos', 'Imprimir Etiquetas'],
                    '07' => ['ver os lotes de catálogos de outros vendedores', 'Visualizar Catálogos de Outros Vendedores'],
                ],
            ],
            '482' => [
                'caminho' => 'Gestão Vendas &gt; 482 - Contatos efetuados',
                'objeto' => 'contatos efetuados',
                'funcoes' => [
                    '01' => ['consultar os contatos efetuados', 'Consultar'],
                    '02' => ['registrar contatos efetuados', 'Novo'],
                    '04' => ['excluir contatos efetuados', 'Excluir'],
                    '07' => ['ver a data do último contato de clientes', 'Visualizar Data Último Contato'],
                    '08' => ['alterar a data do último contato de clientes', 'Alterar Data Último Contato'],
                    '09' => ['ver os contatos efetuados dos clientes de outros vendedores', 'Visualizar Outros Vendedores'],
                    '10' => ['registrar contatos e retornos dos clientes de outros vendedores', 'Alterar Outros Vendedores'],
                ],
            ],
            // Vendas > Gestão de Vendas > Configuração de Email (TFRM_ConsultaConfiguracaoModelosEmail)
            '484' => [
                'caminho' => 'Gestão Vendas &gt; 484 - Configuração Modelo Email',
                'objeto' => 'modelos de e-mail',
            ],
            // Vendas > Gestão de Vendas > Dashboard (TFRM_DashboardGestaoVendas): 483 para acessar, 478 para escolher o vendedor
            '483' => [
                'caminho' => 'Gestão Vendas &gt; Dashboard &gt; 483 - Acessar',
                'objeto' => 'Dashboard da Gestão de Vendas',
                'funcoes' => [
                    '01' => ['acessar o Dashboard da Gestão de Vendas', 'Consultar'],
                ],
            ],
            '478' => [
                'caminho' => 'Gestão Vendas &gt; Dashboard &gt; 478 - Vendedores',
                'objeto' => 'vendedores do Dashboard da Gestão de Vendas',
                'funcoes' => [
                    '01' => ['escolher outro vendedor no Dashboard da Gestão de Vendas', 'Consultar'],
                ],
            ],
            '006' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 006 - Cadastro',
                'objeto' => 'veículos',
                'funcoes' => [
                    '06' => ['consultar observações de veículos', 'Consultar observações'],
                    '07' => ['excluir observações de veículos', 'Excluir observações'],
                ],
            ],
            '007' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 007 - Marcas', 'objeto' => 'marcas de veículos'],
            '008' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 008 - Modelos', 'objeto' => 'modelos de veículos'],
            // Nota de saída manual (Financeiro > Faturamentos > Nota de saída); nomes do PERMISSOES.xml do desktop
            '031' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 031 - Saídas',
                'funcoes' => [
                    '01' => ['emitir notas de saída', 'Acessar'],
                    '02' => ['trocar a forma de pagamento da nota de saída', 'Alterar Forma de pagamento'],
                    '03' => ['trocar o vendedor da nota de saída', 'Alterar Vendedor'],
                    '04' => ['alterar o produto em transação com integração obrigatória', 'Alterar produto (somente para Trans. com Integr. Obrigatória)'],
                    '05' => ['alterar o serviço em transação com integração obrigatória', 'Alterar serviço (somente para Trans. com Integr. Obrigatória)'],
                    '06' => ['faturar com preço abaixo do mínimo', 'Preço abaixo do mínimo'],
                    '07' => ['alterar a data de emissão da nota de saída', 'Alterar Data de Emissão'],
                    '08' => ['liberar a venda bloqueada do cliente na nota de saída', 'Liberar venda'],
                    '09' => ['distribuir quantidades na nota de saída', 'Distribuição de quantidades'],
                    '10' => ['distribuir valores na nota de saída', 'Distribuição de valores'],
                    '11' => ['usar forma de pagamento personalizada (parcelas digitadas)', 'Usar Forma de Pgto. Personalizada'],
                    '12' => ['alterar os vencimentos das parcelas da forma de pagamento', 'Alterar vencim. das parc. (Formas de Pgto. Não Personal.)'],
                    '13' => ['trocar a tabela de preços na nota de saída', 'Alterar Tabela de Preços'],
                    '14' => ['informar o responsável financeiro (cliente/fornecedor do financeiro)', 'Alterar Cliente/Fornecedor (Financeiro)'],
                    '15' => ['alterar o custo dos produtos e serviços da nota de saída', 'Alterar Custos do Produto/Serviço do Faturamento'],
                    '16' => ['escolher se atualiza os valores unitários pela forma de pagamento', 'Atualização de Valores Unit. opcional (Forma de Pagamento)'],
                    '17' => ['alterar o total do produto na nota de saída', 'Permite alterar total do produto'],
                    '18' => ['alterar o tipo de recebimento das parcelas', 'Alterar tipo de recebimento (Clientes > Integridades)'],
                    '19' => ['alterar os vencimentos e valores das parcelas da forma de pagamento', 'Alterar vencim. das parc. (Formas de Pgto. Não Personal.)'],
                    '20' => ['alterar o peso das caixas (separação por caixas)', 'Alterar peso caixas (Somente se separado por caixas)'],
                    '21' => ['informar o adicional financeiro', 'Alterar o campo Adicional Financeiro'],
                    '22' => ['faturar com valor abaixo do custo', 'Permitir venda abaixo do custo'],
                    '23' => ['referenciar pedidos de outras empresas', 'Selecionar Pedidos de Outras Filiais (Referenciar Pedidos)'],
                ],
            ],
            // Conta a pagar do frete gerada ao faturar o pedido com previsão de viagem (chamado 51693)
            '1054' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 1054 - Conta a pagar do frete',
                'funcoes' => ['01' => ['alterar a conta a pagar do frete no faturamento', 'Alterar a conta a pagar do frete no faturamento']],
            ],
            '032' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 032 - Entradas',
                'funcoes' => [
                    '01' => ['lançar notas de entrada e incluir ou remover as fotos delas', 'Acessar'],
                    '02' => ['alterar a data de emissão da nota de entrada', 'Alterar Data de Emissão'],
                    '03' => ['alterar a data de entrada da nota de entrada', 'Alterar Data de Saída/Entrada'],
                ],
            ],
            // Cadastro de CT-e pela Consulta CT-e (o desktop não confere permissão; visualizar é a 033.01)
            '1065' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 1065 - Cadastro de CT-e',
                'funcoes' => [
                    '01' => ['incluir CT-e', 'Incluir'],
                    '02' => ['alterar CT-e', 'Alterar'],
                ],
            ],
            // Gerenciador de faturamentos (listagem e visualização das notas)
            '033' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 033 - Gerenciador de faturamentos',
                'objeto' => 'faturamentos',
                'funcoes' => [
                    '03' => ['cancelar faturamentos de saída, CT-e e MDF-e', 'Cancelar (Saída)'],
                    '04' => ['excluir faturamentos de saída', 'Excluir (Saída)'],
                    '08' => ['cancelar faturamentos de entrada', 'Cancelar (Entrada)'],
                    '05' => ['emitir relatórios de faturamentos', 'Relatórios'],
                    '09' => ['excluir faturamentos de entrada', 'Excluir (Entrada)'],
                    '20' => ['transmitir, baixar o XML ou enviar por e-mail a nota fiscal eletrônica (NF-e), o CT-e e o MDF-e, e encerrar o MDF-e', 'Nota Fiscal Eletrônica (NF-e)'],
                    '17' => ['ver faturamentos de outros compradores/vendedores', 'Ver Faturamentos de outros compradores/vendedores'],
                    '43' => ['excluir faturamentos lançados antes de um balanço', 'Excluir Faturamento Lançado Anterior Ao Balanço'],
                    '11' => ['imprimir etiquetas de faturamentos', 'Etiquetas'],
                    '01' => ['consultar faturamentos', 'Consultar'],
                    '02' => ['imprimir faturamentos', '(Re)Imprimir faturamento'],
                    '06' => ['alterar o comprador/vendedor do faturamento', 'Alterar comprador/vendedor do Faturamento'],
                    '07' => ['alterar dados do faturamento (rastreamento, avaliação, chave da NF-e e outros dados)', 'Alterar dados do Faturamento'],
                    '10' => ['alterar as observações do faturamento', 'Alterar observações do Faturamento'],
                    '12' => ['alterar a data de saída/entrada do faturamento', 'Alterar a Data de saída/entrada do Faturamento'],
                    '13' => ['excluir o comprador/vendedor do faturamento', 'Excluir comprador/vendedor do Faturamento'],
                    '14' => ['consultar as séries/lotes dos produtos do faturamento', 'Consultar Séries/Lotes do Produto do Faturamento'],
                    '15' => ['alterar o CFOP dos produtos do faturamento', 'Alterar CFOP do item do Faturamento'],
                    '16' => ['alterar o custo dos itens e o CFOP dos serviços do faturamento', 'Alterar Custos do Produto/Serviço do Faturamento'],
                    '18' => ['imprimir a declaração de isenção de CSLL e PIS/Pasep', 'Imprimir Declaração (CSLL e PIS/Pasep)'],
                    '19' => ['alterar os tributos do faturamento (digitar CST e alíquotas)', 'Alterar tributos do Faturamento'],
                    '22' => ['ver o total de registros', 'Totalizar Registros'],
                    '23' => ['ver a soma dos valores', 'Totalizar Valores'],
                    '34' => ['gerar a guia GNRE do faturamento', 'Gerar GNRE'],
                    '35' => ['alterar os tributos do faturamento espelho', 'Alterar Tributos do Faturamento ESPELHO'],
                    '36' => ['ver os faturamentos de todas as transações', 'Acessar Todas Transações'],
                    '37' => ['transmitir a guia GNRE', 'Transmitir GNRE'],
                    '38' => ['imprimir a guia GNRE', 'Imprimir GNRE'],
                    // No catálogo as funções 39 e 40 se chamam "Transmitir NFCom" e "Cancelar NFCom", mas são as que o desktop
                    // confere em "Consultar situação" e "Alterar dados" da GNRE
                    '39' => ['consultar a situação da guia GNRE', 'Transmitir NFCom'],
                    '40' => ['alterar os dados da guia GNRE', 'Cancelar NFCom'],
                    '42' => ['alterar a data de emissão do faturamento', 'Alterar a Data de emissão do Faturamento'],
                    '44' => ['atualizar os impostos do faturamento pelo XML', 'Atualizar Impostos via XML'],
                ],
            ],
            // Transmissão de NF-e/NFS-e e de CT-e em lote (no Maestria ERP, pela seleção na grid do Gerenciador de faturamentos e da Consulta CT-e)
            '471' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 471 - Transmissão de NF em Lote',
                'objeto' => 'a transmissão em lote',
                'funcoes' => [
                    '01' => ['consultar a transmissão em lote', 'Consultar'],
                    '02' => ['transmitir notas e CT-e em lote', 'Transmitir'],
                    '03' => ['emitir a relação de divergências', 'Relatórios'],
                ],
            ],
            // Transmissão de GNRe em Lote do desktop. No catálogo de permissões o item 710 está no menu do Contábil, com o nome "Lote de Lançamentos"
            '710' => [
                'caminho' => 'Aba Contábil &gt; Contábil &gt; 710 - Lote de Lançamentos',
                'objeto' => 'a transmissão da GNRE em lote',
                'funcoes' => [
                    '01' => ['transmitir a guia GNRE em lote', 'Transmitir'],
                    '02' => ['emitir a relação de divergências da GNRE', 'Relatórios'],
                ],
            ],
            // Documentos fiscais recebidos (MD-e e Distribuição DF-e de NF-e e CT-e; Maestria ERP, ao lado da 033 no desktop)
            '1043' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 1043 - Documentos fiscais recebidos (MD-e)',
                'objeto' => 'os documentos fiscais recebidos',
                'funcoes' => [
                    '01' => ['consultar os documentos fiscais recebidos', 'Consultar'],
                    '02' => ['buscar os documentos fiscais recebidos na SEFAZ', 'Buscar na SEFAZ'],
                    '03' => ['manifestar os documentos fiscais recebidos (ciência, confirmação, desconhecimento, operação não realizada e desacordo do CT-e)', 'Manifestar'],
                    '04' => ['lançar a entrada a partir dos documentos fiscais recebidos', 'Lançar entrada'],
                    '05' => ['emitir relatórios e exportar os documentos fiscais recebidos', 'Relatórios'],
                    '06' => ['configurar o certificado digital e os documentos fiscais recebidos', 'Certificado e configuração'],
                ],
            ],
            // Notas de débito de antecipações (Reforma Tributária: NF-e de débito do pagamento antecipado; Maestria ERP, ao lado da 033)
            '1053' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 1053 - Notas de débito de antecipações',
                'objeto' => 'as notas de débito de antecipações',
                'funcoes' => [
                    '01' => ['consultar as notas de débito de antecipações', 'Consultar'],
                    '02' => ['emitir a nota de débito de uma antecipação', 'Emitir nota de débito'],
                    '03' => ['dispensar a nota de débito ou cancelar a antecipação', 'Dispensar e cancelar'],
                    '04' => ['exportar as notas de débito de antecipações', 'Relatórios'],
                ],
            ],
            // Etiquetas (Parâmetros > Configurações de etiquetas e geração a partir de pedidos, faturamentos e caixas)
            '085' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 085 - Configurações de etiquetas',
                'objeto' => 'modelos de etiqueta',
            ],
            // Parâmetros > textos dos documentos de cada empresa e notificação de tarefas (o desktop só tem Acessar)
            '099' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 099 - Configurar Declaração (CSLL, PIS/Pasep)',
                'funcoes' => ['01' => ['configurar a declaração de CSLL e PIS/Pasep', 'Acessar']],
            ],
            '326' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 326 - Configurar Recibo',
                'funcoes' => ['01' => ['configurar o recibo', 'Acessar']],
            ],
            '334' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 334 - Configurar Termo de Abertura/Encerramento dos Livros Fiscais',
                'funcoes' => ['01' => ['configurar o termo dos livros fiscais', 'Acessar']],
            ],
            '140' => [
                'caminho' => 'Aba Financeiro &gt; Configurações &gt; 140 - Configurar impressão de holerite',
                'funcoes' => ['01' => ['configurar o holerite', 'Acessar']],
            ],
            '412' => [
                'caminho' => 'Aba Financeiro &gt; Configurações &gt; 412 - Configurar Notificação de Tarefas',
                'funcoes' => ['01' => ['configurar as notificações de tarefas', 'Acessar']],
            ],
            // Parâmetros > Modelos de documentos (orçamento, pedido e contrato de venda; Maestria ERP, ao lado da 080 no desktop)
            '1034' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 1034 - Modelos de documentos',
                'objeto' => 'modelos de documentos',
                'funcoes' => [
                    '01' => ['consultar os modelos de documentos', 'Consultar'],
                    '02' => ['cadastrar modelos de documentos', 'Novo'],
                    '03' => ['alterar modelos de documentos', 'Alterar'],
                    '04' => ['excluir modelos de documentos', 'Excluir'],
                    '05' => ['exportar os modelos de documentos', 'Relatórios'],
                    '06' => ['importar modelos do SAX desktop', 'Importar do desktop'],
                    '07' => ['definir o modelo padrão', 'Definir como padrão'],
                ],
            ],
            '322' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 322 - Pedidos',
                'funcoes' => ['01' => ['imprimir etiquetas de pedidos e das caixas da separação', 'Acessar']],
            ],
            // Parâmetros > Mala direta de clientes (TForm_EtiqClientes do desktop)
            '086' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 086 - Clientes',
                'funcoes' => ['01' => ['imprimir etiquetas de clientes (mala direta)', 'Acessar']],
            ],
            // Parâmetros > Mala direta de produtos (TForm_EtiqProdutos do desktop)
            '023' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 023 - Produtos',
                'funcoes' => ['01' => ['imprimir etiquetas de produtos (mala direta)', 'Acessar']],
            ],
            '112' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 112 - Faturamentos',
                'funcoes' => ['01' => ['imprimir etiquetas de faturamentos', 'Acessar']],
            ],
            // Parâmetros > Mala direta de grades (TForm_EtiqGrades do desktop)
            '018' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 018 - Grades',
                'funcoes' => ['01' => ['imprimir etiquetas de grades (mala direta)', 'Acessar']],
            ],
            // Parâmetros > Mala direta de veículos (TForm_EtiqVeiculos do desktop)
            '318' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 318 - Veículos',
                'funcoes' => ['01' => ['imprimir etiquetas de veículos (mala direta)', 'Acessar']],
            ],
            // Parâmetros > Mala direta de séries/lotes (TForm_EtiqSeriesLotes do desktop)
            '349' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Etiquetas &gt; 349 - Série/Lotes',
                'funcoes' => ['01' => ['imprimir etiquetas de séries/lotes (mala direta)', 'Acessar']],
            ],
            // Pagamentos (contas a pagar)
            '115' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; Lançamentos/baixas &gt; 115 - Geral',
                'objeto' => 'contas a pagar',
                'funcoes' => [
                    '16' => ['aprovar pagamentos', 'Aprovar pagamento'],
                    '23' => ['ver pagamentos ainda não aprovados', 'Visualizar pagamento sem aprovação'],
                    '06' => ['ver o agrupamento de títulos', 'Origem'],
                    '12' => ['emitir recibos de pagamentos baixados', 'Emitir Recibo (baixados)'],
                    '21' => ['ver o rateio de títulos', 'Ratear'],
                    '07' => ['baixar pagamentos', 'Baixar'],
                    '08' => ['estornar baixas de pagamentos', 'Estornar'],
                    '09' => ['dar ou retirar o aceite de pagamentos', 'Aceite'],
                    '19' => ['criar, alterar e excluir tarefas dos títulos a pagar', 'Adicionar Tarefa(CRM)'],
                    '17' => ['usar os anexos dos títulos a pagar', 'Anexos'],
                    '15' => ['baixar pagamentos ainda não aprovados', 'Baixar pagamento sem aprovação'],
                    '10' => ['cancelar agrupamentos/desmembramentos de pagamentos', 'Cancelar agrup./desmemb.'],
                    '18' => ['importar contas a pagar', 'Importar contas a pagar'],
                    '20' => ['exportar os cheques de um pagamento', 'Exportar Cheques'],
                    '22' => ['lançar pagamentos acima do teto de gastos', 'Lançamentos acima do teto de gastos'],
                ],
            ],
            // Financeiro > Utilitários > Emissão de recibo
            '071' => [
                'caminho' => 'Aba Financeiro &gt; Utilitários &gt; 071 - Recibo',
                'funcoes' => ['01' => ['emitir recibos', 'Acessar']],
            ],
            // Financeiro > Recebimentos / Pagamentos > Agrupar/desmembrar (árvore do desktop: 135 em Recebimentos, 136 em Pagamentos)
            '135' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; 135 - Agrupar/desmembrar',
                'funcoes' => ['01' => ['agrupar ou desmembrar títulos a receber', 'Acessar']],
            ],
            '136' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 136 - Agrupar/desmembrar',
                'funcoes' => ['01' => ['agrupar ou desmembrar títulos a pagar', 'Acessar']],
            ],
            // Financeiro > Movimentação > Resumo de caixa/balcão e Movimento de caixa/balcão
            '155' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 155 - Resumo dos caixas',
                'funcoes' => [
                    '01' => ['consultar o resumo de caixa', 'Consultar'],
                    '02' => ['fazer transferências e encerrar caixas', 'Transferências'],
                    '03' => ['estornar o encerramento de caixas', 'Reabrir'],
                    '04' => ['excluir caixas', 'Excluir'],
                    '05' => ['ver os caixas de outros operadores', 'Visualiza Todos os Caixas'],
                ],
            ],
            '156' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 156 - Movimento de caixa',
                'funcoes' => [
                    '01' => ['abrir, fechar e reabrir o seu caixa', 'Abrir/Reabrir'],
                    '02' => ['emitir o relatório e o recibo do caixa', 'Relatório'],
                    '03' => ['ver os saldos do caixa', 'Visualizar Saldos'],
                ],
            ],
            '035' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 035 - Transações', 'objeto' => 'transações'],
            '037' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 037 - Séries', 'objeto' => 'séries', 'funcoes' => [
                '07' => ['inutilizar a numeração das séries', 'Inutilizar numeração'],
            ]],
            '1018' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 1018 - Seguradoras', 'objeto' => 'seguradoras'],
            '353' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 353 - Composição de Outras Despesas Acessórias',
                'objeto' => 'a composição de outras despesas',
                'funcoes' => [
                    '02' => ['cadastrar despesas na composição de outras despesas', 'Nova'],
                    '03' => ['alterar despesas da composição de outras despesas', 'Alterar'],
                    '04' => ['excluir despesas da composição de outras despesas', 'Excluir'],
                ],
            ],
            '1019' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 1019 - Centros de distribuição', 'objeto' => 'centros de distribuição'],
            '380' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Municipais &gt; 380 - Cadastro', 'objeto' => 'itens da lista de serviços'],
            '1020' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Municipais &gt; 1020 - Regras de tributação do ISS', 'objeto' => 'regras de ISS'],
            '034' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Estaduais &gt; 034 - Regras de tributação do ICMS', 'objeto' => 'regras de ICMS'],
            '712' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Estaduais &gt; 712 - Regras de ICMS do CT-e', 'objeto' => 'regras de ICMS do CT-e', 'funcoes' => ['01' => ['consultar regras de ICMS do CT-e', 'Consulta']]],
            '713' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 713 - Regras de PIS/COFINS do CT-e', 'objeto' => 'regras de PIS/COFINS do CT-e', 'funcoes' => ['01' => ['consultar regras de PIS/COFINS do CT-e', 'Consulta']]],
            '036' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 036 - Regras de aplicação de CFOPs', 'objeto' => 'regras de CFOP'],
            '378' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 378 - Regras Contribuição Previdenciária s/Receita Bruta', 'objeto' => 'regras de contribuição previdenciária'],
            '355' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 355 - Regras de tributação do Cofins, PIS/Pasep e CSLL', 'objeto' => 'regras de Cofins, PIS/Pasep e CSLL'],
            '330' => ['caminho' => 'Aba Vendas &gt; 330 - Ordens de faturamento', 'objeto' => 'ordens de faturamento', 'funcoes' => ['01' => ['consultar as ordens de faturamento', 'Acessar'], '02' => ['cadastrar ordens de faturamento', 'Nova'], '03' => ['alterar ordens de faturamento', 'Alterar'], '04' => ['faturar ordens de faturamento', 'Faturar'], '05' => ['excluir ordens de faturamento', 'Excluir'], '06' => ['exportar as ordens de faturamento', 'Relatórios'], '07' => ['estornar ordens de faturamento', 'Estornar'], '08' => ['cancelar ordens de faturamento', 'Cancelar'], '09' => ['visualizar/imprimir ordens de faturamento', 'Visualizar/imprimir']]],
            '331' => ['caminho' => 'Aba Venda e Faturamento &gt; Venda &gt; 331 - Lotes de Orçamentos/Pedidos', 'objeto' => 'lotes de pedidos', 'funcoes' => ['06' => ['imprimir lotes de pedidos', 'Visualizar/imprimir'], '07' => ['fechar ou reabrir lotes de pedidos', 'Fechar/reabrir lote']]],
            '357' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 357 - Regras de tributação do IPI e II', 'objeto' => 'regras de IPI e II'],
            '716' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 716 - Regras IBS/CBS', 'objeto' => 'regras de IBS e CBS'],
            '391' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 391 - Regras de tributação do Fundo de Combate a Pobreza',
                'objeto' => 'regras de FCP',
                'funcoes' => ['02' => ['cadastrar regras de FCP', 'Nova']],
            ],
            '054' => ['caminho' => 'Aba Venda e Faturamento &gt; Legislações &gt; Federais &gt; 054 - Tipos de serviços (Lista de Serviços da Lei Complementar n.º 116/03)', 'objeto' => 'tipos de serviços'],
            // Vendas > Orçamentos e Ordens de serviço (cad_orca em aberto)
            '017' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Venda &gt; 017 - Contratos (em aberto)/Orçamentos/Ordens de serviço',
                'objeto' => 'orçamentos e ordens de serviço',
                'funcoes' => [
                    '01' => ['consultar contratos de venda em aberto', 'Consultar Contratos (em aberto)'],
                    '03' => ['consultar orçamentos de venda', 'Consultar Orçamentos'],
                    '04' => ['consultar ordens de serviço', 'Consultar Ordens de Serviços'],
                    '05' => ['cadastrar orçamentos, ordens de serviço e pedidos', 'Novo(a)'],
                    '06' => ['alterar orçamentos e ordens de serviço', 'Alterar'],
                    '07' => ['excluir orçamentos e ordens de serviço', 'Excluir'],
                    '08' => ['emitir relatórios de orçamentos e ordens de serviço', 'Relatórios'],
                    '09' => ['imprimir ou enviar por e-mail orçamentos, ordens de serviço e contratos em aberto', 'Visualizar'],
                    '10' => ['reprovar orçamentos e ordens de serviço', 'Reprovar'],
                    '12' => ['duplicar orçamentos, ordens de serviço e pedidos', 'Duplicar Contrato/Orçamento/O.S.'],
                    '20' => ['consultar as observações de orçamentos e ordens de serviço', 'Consultar observações'],
                    '24' => ['incluir observações em orçamentos e ordens de serviço', 'Inserir observações'],
                    '25' => ['excluir observações de orçamentos e ordens de serviço', 'Excluir observações'],
                    '19' => ['marcar orçamentos e ordens de serviço como pronta-entrega', 'Pronta-entrega'],
                    '43' => ['destacar orçamentos e ordens de serviço', 'Destacar'],
                    '64' => ['exportar orçamentos e contratos para planilha (XLSX e CSV)', 'Exportação Excel'],
                    '70' => ['atualizar os custos e valores de orçamentos e ordens de serviço', 'Atualizar Custos e Valores do Orçamento'],
                    '77' => ['incluir ou remover anexos de orçamentos, ordens de serviço e contratos em aberto', 'Altera Anexo em Contratos em Aberto'],
                    '42' => ['ver custos e margens no relatório de orçamentos', 'Visualizar Custos e Margens no Relatório'],
                    '47' => ['emitir o relatório de orçamentos de outros vendedores', 'Visualizar relatório de outros vendedores/técnicos'],
                    '72' => ['vender abaixo do custo', 'Permitir venda abaixo do custo'],
                    // Preço de venda do item (etapa 2 do orçamento): mínimo, tabela do item e valor unitário
                    '14' => ['vender abaixo do preço mínimo (ou liberar o desconto como supervisor)', 'Preço abaixo do mínimo'],
                    '36' => ['usar outra tabela de preços no item do orçamento', 'Alterar Tabela de Preços'],
                    '61' => ['alterar o valor unitário do produto no orçamento', 'Alterar Valor Unitário do Produto'],
                    '65' => ['trocar a unidade de medida do produto no orçamento', 'Alterar Unidade de Medida do Produto'],
                    // Frete do orçamento por tipo de veículo (card "Previsão de viagem")
                    '80' => ['lançar a previsão de viagem do orçamento', 'Previsão de Viagem'],
                    // Travas comerciais do orçamento (validade)
                    '66' => ['alterar a validade do orçamento', 'Alterar Data de Vencimento'],
                    '67' => ['finalizar orçamentos vencidos', 'Converter Orçamento Vencido Para Pedido'],
                    '71' => ['lançar orçamentos para clientes com orçamento vencido', 'Lançar novos orçamentos p/clientes com prazo expirado'],
                    '38' => ['finalizar orçamentos com a margem abaixo do mínimo', 'Finalizar com Margem Bruta abaixo do mínimo'],
                    '32' => ['alterar o endereço de entrega do orçamento', 'Alterar Endereço de Entrega'],
                    '11' => ['aprovar orçamentos e ordens de serviço (transformar em pedido)', 'Finalizar'],
                    '21' => ['liberar a venda para cliente bloqueado (crédito, atraso ou bloqueio manual)', 'Liberar venda'],
                    '53' => ['alterar o status de orçamentos, ordens de serviço e pedidos', 'Alterar status do orçamento'],
                    '27' => ['imprimir etiquetas de pedidos e das caixas da separação', 'Etiquetas'],
                    // Contratos (Vendas > Contratos)
                    '13' => ['ver contratos, orçamentos e OS de outros vendedores', 'Ver Contratos/Orçamentos/O.S. de outros vendedores/técnicos'],
                    '26' => ['aprovar contratos e marcar orçamentos e ordens de serviço como aprovados pelo cliente', 'Aprovar/Não aprovar'],
                    '81' => ['solicitar a aprovação de orçamentos e ordens de serviço', 'Solicitar Aprovação'],
                    '82' => ['cancelar a solicitação de aprovação de orçamentos e ordens de serviço', 'Cancelar Solicitação de Aprovação'],
                    '56' => ['alterar o status de contratos', 'Alterar status do contrato manualmente'],
                    '84' => ['reajustar contratos', 'Reajustar contratos'],
                    '85' => ['renovar contratos', 'Renovar contratos'],
                    '86' => ['enviar contratos, orçamentos e pedidos para assinatura eletrônica', 'Enviar contrato para assinatura eletrônica'],
                    '49' => ['imprimir o contrato com um modelo de documento', 'Visualizar HTML'],
                    // Janela de produtos e laudo técnico (menu "Mais ações" das listagens)
                    '17' => ['consultar os produtos de orçamentos e ordens de serviço', 'Produtos do Contrato/Orçamento/O.S.'],
                    '44' => ['ver o laudo técnico de ordens de serviço', 'Ver Laudo Técnico'],
                    '45' => ['gravar o laudo técnico de ordens de serviço', 'Gravar Laudo Técnico'],
                    '46' => ['visualizar o relatório do laudo técnico', 'Visualizar relatório Laudo Técnico'],
                ],
            ],
            // Vendas > Mapa de carga
            '356' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Venda &gt; 356 - Mapas de entrega',
                'objeto' => 'mapas de carga',
                'funcoes' => [
                    '05' => ['gerar relatórios de mapas de carga', 'Relatórios'],
                    '06' => ['alterar a situação dos mapas de carga', 'Alterar situação'],
                ],
            ],
            // Faturamento > Exportação em Lote (XML/DANFE dos documentos fiscais)
            '368' => [
                'caminho' => 'Aba Venda e Faturamento &gt; 368 - Exportação em Lote',
                'objeto' => 'exportação de documentos fiscais em lote',
                'funcoes' => [
                    '01' => ['exportar documentos fiscais em lote', 'Acessar'],
                ],
            ],
            // Vendas > Impressão em lote (faturamentos)
            '073' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Venda &gt; 073 - Impressão de faturamentos',
                'objeto' => 'impressão de faturamentos em lote',
                'funcoes' => [
                    '01' => ['imprimir faturamentos em lote', 'Acessar'],
                ],
            ],
            // Vendas > Pedidos (cad_orca aprovados em diante)
            '019' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Venda &gt; 019 - Contratos (finalizados)/Pedidos',
                'objeto' => 'pedidos de venda',
                'funcoes' => [
                    '01' => ['consultar contratos de venda finalizados', 'Consultar Contratos (finalizados)'],
                    '03' => ['consultar pedidos de venda', 'Consultar Pedidos (orig. de Orçamentos)'],
                    '04' => ['consultar pedidos originados de ordens de serviço', 'Consultar Pedidos (orig. de Ordens de Serviços)'],
                    '05' => ['alterar pedidos de venda', 'Alterar'],
                    '29' => ['alterar o endereço de entrega do pedido', 'Alterar Endereço de Entrega do Pedido'],
                    '06' => ['estornar pedidos de venda', 'Estornar'],
                    '07' => ['emitir relatórios de pedidos de venda', 'Relatórios'],
                    '08' => ['imprimir ou enviar por e-mail pedidos de venda', 'Visualizar'],
                    '18' => ['separar produtos de pedidos', 'Separar produtos'],
                    '12' => ['baixar pedidos de venda', 'Baixar'],
                    '16' => ['faturar pedidos de venda', 'Faturar'],
                    '34' => ['finalizar vendas acima do limite da conta corrente do vendedor', 'Permitir Venda Acima do Limite da Conta Corrente do Vendedor'],
                    '15' => ['consultar as observações de pedidos', 'Consultar observações'],
                    '21' => ['incluir observações em pedidos', 'Inserir observações'],
                    '22' => ['excluir observações de pedidos', 'Excluir observações'],
                    '13' => ['marcar pedidos como pronta-entrega', 'Pronta-entrega'],
                    '24' => ['destacar pedidos', 'Destacar'],
                    '38' => ['incluir ou remover anexos de pedidos e contratos finalizados', 'Altera Anexo em Contratos Finalizados'],
                    '23' => ['ver custos e margens no relatório de pedidos', 'Visualizar Custos e Margens no Relatório'],
                    '26' => ['emitir o relatório de pedidos de outros vendedores', 'Visualizar relatório de outros vendedores/técnicos'],
                    '37' => ['alterar o vendedor de orçamentos e pedidos', 'Altera Vendedor'],
                    '25' => ['cancelar pedidos e contratos de venda', 'Cancelar Pedidos/Serviços/Contratos/Devoluções'],
                    '09' => ['ver contratos e pedidos de outros vendedores', 'Ver Contratos/Pedidos de outros vendedores/técnicos'],
                    // Desktop: "Produtos do pedido" e "Serviços da O.S./do pedido" usam esta mesma função
                    '11' => ['consultar os produtos de pedidos e os serviços de ordens de serviço e pedidos', 'Serviços do Contrato/Pedido'],
                ],
            ],
            // Compras > Pedidos de compra (tela separada dos orçamentos, como a aba Pedidos do desktop)
            '028' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 028 - Pedidos',
                'objeto' => 'pedidos de compra',
                'funcoes' => [
                    '01' => ['consultar pedidos de compra', 'Consultar'],
                    '03' => ['exportar os pedidos de compra', 'Relatórios'],
                    '07' => ['baixar pedidos de compra', 'Baixar'],
                    '08' => ['reabrir pedidos de compra', 'Reabrir pedido'],
                    // Conferência do recebimento (a "Separar produtos" do desktop nos pedidos de compra)
                    '09' => ['conferir o recebimento (separar os produtos) dos pedidos de compra', 'Separar produtos'],
                    '10' => ['trocar o setor na conferência do recebimento', 'Alterar Setor durante a separação'],
                    '11' => ['consultar as observações e os dados de pedidos de compra', 'Consultar dados do pedido'],
                    '12' => ['incluir observações e destacar pedidos de compra', 'Inserir observações adicionais'],
                    '13' => ['excluir observações de pedidos de compra', 'Excluir observações adicionais'],
                    '14' => ['editar os dados e o status de pedidos de compra', 'Editar dados do pedido'],
                    '04' => ['imprimir e enviar por e-mail pedidos de compra', 'Visualizar'],
                ],
            ],
            '698' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 698 - Custos Pedido de Compra',
                'funcoes' => ['01' => ['consultar os custos do pedido de compra', 'Acessar']],
            ],
            // Solicitações de compra (o desktop confere a exclusão com .03 e o relatório com .04; a web usa .04 e .05).
            // .03 também vale para "Vincular a orçamento/pedido" e "Desvincular" (situação "Em compra", 13/11/2026)
            '343' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 343 - Solicitações de compra',
                'objeto' => 'solicitações de compra',
                'funcoes' => [
                    '02' => ['incluir solicitações de compra', 'Nova'],
                    '03' => ['alterar solicitações de compra e vinculá-las ou desvinculá-las de orçamentos e pedidos', 'Alterar'],
                    '05' => ['exportar e imprimir solicitações de compra', 'Relatórios'],
                    '06' => ['atender, rejeitar ou voltar solicitações de compra para aguardando', 'Alterar situação'],
                    '07' => ['fazer solicitações de compra em nome de outro colaborador', 'Fazer solicitação em nome de outro usuário'],
                ],
            ],
            // Relatório de produtos pendentes (desktop VENDAS/RelProdVendidos.pas): o desktop só tem "Acessar", que abre,
            // consulta e exporta (os custos seguem a 009.11)
            '025' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 025 - Relatório de produtos pendentes',
                'objeto' => 'o relatório de produtos pendentes',
                'funcoes' => [
                    '01' => ['consultar e exportar o relatório de produtos pendentes', 'Acessar'],
                ],
            ],
            // Relatório de resumo de faturamentos (desktop VENDAS/RelResumoFatur.pas): o desktop só tem "Acessar", que abre,
            // consulta e exporta
            '342' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 342 - Relatório de resumo de faturamentos',
                'objeto' => 'o relatório de resumo de faturamentos',
                'funcoes' => ['01' => ['ver o resumo de faturamentos', 'Acessar']],
            ],
            // Relatório de recebimentos (desktop FINANCEIRO/forms_relatorio/u_relRecebimentos.pas): o desktop só tem
            // "Visualizar", que abre, consulta e exporta
            '375' => [
                'caminho' => 'Aba Financeiro &gt; Relatório Gerencial &gt; 375 - Relatório de recebimentos',
                'objeto' => 'o relatório de recebimentos',
                'funcoes' => ['01' => ['ver o relatório de recebimentos e os recebimentos da análise por centro de custo', 'Visualizar']],
            ],
            // Relatório de pagamentos (desktop FINANCEIRO/RelPagamentos.pas): o desktop só tem "Visualizar", que abre,
            // consulta e exporta
            '386' => [
                'caminho' => 'Aba Financeiro &gt; Relatório Gerencial &gt; 386 - Relatório de pagamentos',
                'objeto' => 'o relatório de pagamentos',
                'funcoes' => ['01' => ['ver o relatório de pagamentos e os pagamentos da análise por centro de custo', 'Visualizar']],
            ],
            // Necessidade de compra (desktop VENDAS/NecCompra.pas): .01 abre, consulta, exporta e é exigida pelas ações em
            // lote (que conferem também a permissão da tela de destino); .02 libera a transferência entre setores
            '060' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 060 - Necessidade de compra',
                'objeto' => 'a necessidade de compra',
                'funcoes' => [
                    '01' => ['consultar e exportar a necessidade de compra e a necessidade para produção', 'Acessar'],
                    '02' => ['transferir estoque entre setores pela necessidade de compra', 'Acessar Transferência De Estoque'],
                ],
            ],
            // Avaliação de fornecedores (IQF), decisões de 13/11/2026 (saxweb-ia/decisoes/compras/avaliacao_fornecedores.md)
            '1029' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 1029 - Avaliação de fornecedores',
                'objeto' => 'a avaliação de fornecedores',
                'funcoes' => [
                    '01' => ['consultar a avaliação de fornecedores', 'Consultar'],
                    '02' => ['exportar a avaliação de fornecedores e emitir o scorecard', 'Relatórios e scorecard'],
                    '03' => ['recalcular a avaliação de fornecedores', 'Recalcular'],
                    '04' => ['justificar atraso de entrega causado pela empresa', 'Justificar atraso causado pela empresa'],
                    '05' => ['comprar de fornecedor classe D', 'Comprar de fornecedor classe D'],
                    '06' => ['aprovar compra de fornecedor classe C', 'Aprovar compra de fornecedor classe C'],
                ],
            ],
            '1030' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 1030 - Ocorrências de fornecedor',
                'objeto' => 'ocorrências de fornecedor',
                'funcoes' => [
                    '06' => ['encerrar o plano de ação de ocorrências de fornecedor', 'Encerrar plano de ação'],
                ],
            ],
            '1031' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 1031 - Parametrização da avaliação de fornecedores',
                'objeto' => 'a parametrização da avaliação de fornecedores',
                'funcoes' => [
                    '01' => ['consultar a parametrização da avaliação de fornecedores', 'Consultar'],
                    '02' => ['alterar a parametrização da avaliação de fornecedores', 'Alterar'],
                ],
            ],
            // Cotações de compra: gerar orçamentos exige também 027.02 (Novo orçamento de compra)
            '029' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 029 - Cotação',
                'objeto' => 'cotações de compra',
                'funcoes' => [
                    '03' => ['alterar cotações de compra (respostas, itens escolhidos, reabrir, cancelar e gerar orçamentos)', 'Alterar'],
                    '05' => ['exportar e imprimir cotações de compra', 'Relatórios'],
                ],
            ],
            '027' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; 027 - Orçamentos',
                'objeto' => 'orçamentos de compra',
                'funcoes' => [
                    '07' => ['reprovar orçamentos de compra', 'Reprovar'],
                    '10' => ['aprovar orçamentos de compra', 'Aprovar'],
                    '03' => ['alterar orçamentos de compra (status e destaque)', 'Alterar'],
                    '08' => ['finalizar orçamentos de compra', 'Finalizar'],
                    '09' => ['duplicar orçamentos de compra', 'Duplicar'],
                    '11' => ['consultar as observações e os dados de orçamentos de compra', 'Consultar observações'],
                    '12' => ['incluir observações em orçamentos de compra', 'Inserir observações adicionais'],
                    '13' => ['excluir observações de orçamentos de compra', 'Excluir observações adicionais'],
                    '14' => ['editar os dados de orçamentos de compra', 'Editar observações'],
                    '16' => ['cancelar orçamentos e pedidos de compra', 'Cancelar'],
                    '06' => ['imprimir e enviar por e-mail orçamentos de compra', 'Visualizar'],
                ],
            ],
            // 049 não tem Alterar nem Excluir (como no desktop): o estorno é um novo acerto e usa o Novo (02)
            '049' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 049 - Acertos de estoque',
                'funcoes' => [
                    '01' => ['consultar os acertos de estoque', 'Consultar'],
                    '02' => ['lançar e estornar acertos de estoque', 'Novo'],
                    '03' => ['exportar e imprimir os relatórios de acertos de estoque', 'Relatórios'],
                ],
            ],
            // 324 vale para clientes e fornecedores; sem Alterar nem Excluir (como no desktop): o estorno é um acerto oposto e usa o Novo (02)
            '324' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 324 - Acertos de saldos/R.M.A.',
                'funcoes' => [
                    '01' => ['consultar os acertos MPT', 'Consultar'],
                    '02' => ['lançar e estornar acertos MPT', 'Novo'],
                    '03' => ['exportar e imprimir os relatórios de acertos MPT', 'Relatórios'],
                ],
            ],
            // 325 abre a mesma tela de Acertos MPT na visão do relatório (extrato e resumos); 02/03 liberam os valores
            '325' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Relatórios &gt; 325 - Movimentação de saldo/R.M.A. do cliente/fornecedor (produtos)',
                'funcoes' => [
                    '01' => ['consultar e exportar a movimentação de saldo/R.M.A.', 'Acessar'],
                    '02' => ['ver o custo médio na movimentação de saldo/R.M.A.', 'Exibir Custo Médio'],
                    '03' => ['ver o valor unitário na movimentação de saldo/R.M.A.', 'Exibir Valor Unitário'],
                ],
            ],
            // Balanço: 088 é a tela (Cancelar = estornar e excluir), 089/090 a contagem e a recontagem, 091–095 os relatórios
            '088' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Balanço &gt; 088 - Balanços',
                'funcoes' => [
                    '01' => ['consultar os balanços', 'Consultar'],
                    '02' => ['abrir balanços e alterar a previsão e os colaboradores', 'Novo'],
                    '03' => ['encerrar balanços', 'Encerrar'],
                    '04' => ['estornar e excluir balanços', 'Cancelar'],
                    '05' => ['emitir os relatórios e exportar os balanços', 'Relatórios'],
                ],
            ],
            '089' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Balanço &gt; 089 - Contagem', 'funcoes' => ['01' => ['lançar a contagem do balanço', 'Acessar']]],
            '090' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Balanço &gt; 090 - Recontagem', 'funcoes' => ['01' => ['lançar a recontagem do balanço', 'Acessar']]],
            '091' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Balanço &gt; Relatórios &gt; 091 - Formulário de contagem', 'funcoes' => ['01' => ['emitir o formulário de contagem', 'Acessar']]],
            '094' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Balanço &gt; Relatórios &gt; 094 - Relatório final de balanço', 'funcoes' => ['01' => ['emitir o relatório final de balanço', 'Acessar']]],
            '095' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Balanço &gt; Relatórios &gt; 095 - Diferença entre balanço (contagem) e estoque', 'funcoes' => ['01' => ['emitir o relatório de diferença entre a contagem e o estoque', 'Acessar']]],
            '379' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 379 - Corretor de estoque',
                'funcoes' => [
                    '01' => ['consultar as correções de estoque', 'Acessar'],
                    '02' => ['efetuar a correção do estoque', 'Efetuar correção'],
                    '03' => ['exportar e imprimir os relatórios do corretor de estoque', 'Relatório'],
                ],
            ],
            '052' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Movimentação interna &gt; 052 - Relatório',
                'funcoes' => [
                    '01' => ['emitir o relatório de transferências e requisições', 'Acessar'],
                ],
            ],
            // 053 vale para as requisições e as transferências; Copiar usa o Novo (02) e Estornar o Cancelar (05)
            '053' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Movimentação interna &gt; 053 - Requisições e Transferências',
                'funcoes' => [
                    '01' => ['consultar as requisições e as transferências entre setores', 'Consultar'],
                    '02' => ['incluir e copiar requisições e transferências entre setores', 'Novo'],
                    '03' => ['alterar requisições e transferências entre setores', 'Alterar'],
                    '04' => ['imprimir e exportar as requisições e as transferências entre setores', 'Relatórios'],
                    '05' => ['cancelar, estornar e marcar como aguardando requisições e transferências entre setores', 'Cancelar'],
                    '06' => ['efetuar requisições e transferências entre setores', 'Efetuar'],
                    '07' => ['efetuar requisições e transferências com estoque insuficiente', 'Efetuar com estoque insuficiente na origem'],
                    '08' => ['ver o custo no relatório da requisição e da transferência', 'Visualizar relatório com o custo médio do produto'],
                    '09' => ['ver o preço de venda no relatório da requisição e da transferência', 'Visualizar relatório com o preço de venda do produto'],
                    '11' => ['efetuar a transferência sendo o responsável', 'Efetuar transferência sendo o Responsável'],
                    '12' => ['transferir sem informar a ordem de produção', 'Não Obrigatório informar ordem de produção para efetuar transferência entre setores'],
                ],
            ],
            // Endereçamento (Compras > Estoque > Endereços, Áreas e Setores de endereçamento), códigos do Maestria ERP
            '1039' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 1039 - Endereços',
                'objeto' => 'endereços',
                'funcoes' => [
                    '05' => ['emitir relatórios e etiquetas de endereços', 'Relatórios e etiquetas'],
                    '06' => ['vincular produtos aos endereços e marcar o endereço principal', 'Vincular produtos'],
                    '07' => ['pedir e finalizar a reposição de produtos nos endereços', 'Reposição'],
                ],
            ],
            '1040' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 1040 - Áreas de endereçamento', 'objeto' => 'áreas de endereçamento'],
            '1041' => ['caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 1041 - Setores de endereçamento', 'objeto' => 'setores de endereçamento'],
            '051' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; 051 - Produtos nos setores',
                'funcoes' => [
                    '01' => ['consultar a movimentação e a evolução do estoque', 'Consultar'],
                    '02' => ['exportar a movimentação e a evolução do estoque e emitir os relatórios de produtos nos setores, do comparativo de estoque entre setores e de estoque e entrega futura', 'Relatórios'],
                    '03' => ['consultar os lotes e séries', 'Distribuição do estoque deste produto nas(os) Séries/Lotes'],
                ],
            ],
            // Compras > Estoque > Planilha do estoque geral (desktop VENDAS/RelEstoqueGeral.pas)
            '061' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Relatórios &gt; 061 - Planilha do estoque geral',
                'objeto' => 'a planilha do estoque geral',
                'funcoes' => ['01' => ['consultar e exportar a planilha do estoque geral', 'Acessar']],
            ],
            '059' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Relatórios &gt; 059 - Movimentação de produtos/séries/lotes',
                'funcoes' => ['01' => ['emitir o extrato e a movimentação de produtos e exportar os lotes e séries', 'Acessar']],
            ],
            // Compras > Estoque > Movimentação por intervalo (desktop VENDAS/CurvaABC.pas)
            '030' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Estoque &gt; Relatórios &gt; 030 - Movimentação de produtos por intervalo',
                'objeto' => 'a movimentação de produtos por intervalo',
                'funcoes' => ['01' => ['emitir e exportar a movimentação de produtos por intervalo', 'Acessar']],
            ],
            '063' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Montagem &gt; 063 - Lotes de montagem',
                'objeto' => 'lotes de montagem',
                'funcoes' => [
                    '05' => ['emitir a ficha e exportar os lotes de montagem e o relatório de comissão sobre montagem', 'Relatórios'],
                    '07' => ['finalizar lotes de montagem', 'Finalizar lote'],
                    '08' => ['reabrir lotes de montagem', 'Reabrir lote'],
                    '09' => ['ver os custos na ficha do lote de montagem', 'Visualizar custos nos relatórios'],
                    '11' => ['alterar a data de abertura do lote de montagem', 'Alterar data de abertura do lote'],
                ],
            ],
            // Só a função 01 (como o desktop): gerar e acrescentar a lote usam 063.02/063.03; relatório e exportação, 063.05
            '335' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Montagem &gt; 335 - Necessidades de montagem',
                'funcoes' => ['01' => ['consultar as necessidades de montagem', 'Acessar']],
            ],
            // 064 não tem Excluir: a função 04 é Relatórios
            '064' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 064 - Plano financeiro',
                'objeto' => 'planos financeiros',
                'funcoes' => ['04' => ['emitir relatórios de planos financeiros', 'Relatórios'], '06' => ['excluir planos financeiros', 'Excluir']],
            ],
            '065' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 065 - Monitoramento de usuários (LOG)',
                'funcoes' => [
                    '01' => ['consultar o log, os eventos de impressão e os usuários logados', 'Acessar'],
                    '03' => ['emitir relatórios do log e dos eventos de impressão', 'Relatórios'],
                ],
            ],
            // Vendas > Utilitários > Agenda; 578.06 (link de agendamento) é do Maestria ERP (script_agenda_link.sql)
            '578' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; 578 - Agenda',
                'objeto' => 'compromissos da agenda',
                'funcoes' => [
                    '01' => ['consultar a agenda', 'Consultar'],
                    '05' => ['ver a agenda de outros colaboradores', 'Ver Agenda de outros colaboradores'],
                    '06' => ['configurar o link de agendamento e responder os pedidos de reunião', 'Link de agendamento'],
                ],
            ],
            // Separação de pedidos (SAX Separação no Windows e aplicativo): 580.04 é do Maestria ERP (script_separacao_fora_status_permissao.sql)
            '580' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Venda &gt; 580 - Separação de Produtos',
                'objeto' => 'a separação de pedidos',
                'funcoes' => [
                    '02' => ['encerrar a separação sem separar todos os produtos', 'Finalizar a separação de mercadorias sem separar todos os produtos do pedido'],
                    '04' => ['separar pedidos fora dos status disponíveis para separação', 'Separar pedido fora dos status disponíveis'],
                ],
            ],
            // Vendas > Relatórios gerenciais > Pedidos por produto (desktop PedidosProduto.pas; só a função Acessar)
            '026' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 026 - Relatório de pedidos por produto',
                'objeto' => 'o relatório de pedidos por produto',
                'funcoes' => [
                    '01' => ['consultar e exportar o relatório de pedidos por produto', 'Acessar'],
                ],
            ],
            // Tagliari > Planilhas de emplacamento (tela feita sob medida, sem equivalente no desktop)
            '1075' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 1075 - Planilhas de emplacamento',
                'objeto' => 'as planilhas de emplacamento',
                'funcoes' => [
                    '01' => ['consultar as planilhas de emplacamento', 'Consultar'],
                    '02' => ['importar planilhas de emplacamento', 'Importar'],
                    '03' => ['alterar o acompanhamento dos emplacamentos', 'Alterar'],
                    '05' => ['exportar os emplacamentos', 'Relatórios'],
                ],
            ],
            // Vendas > Relatórios gerenciais > Produtos locados (desktop RelProdutosLocados.pas, que não tinha permissão)
            '1042' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 1042 - Relatório de produtos locados',
                'objeto' => 'o relatório de produtos locados',
                'funcoes' => [
                    '01' => ['consultar o relatório de produtos locados', 'Consultar'],
                    '02' => ['exportar o relatório de produtos locados', 'Relatórios'],
                ],
            ],
            // Vendas > Relatórios gerenciais > Produtos sem movimentação (desktop u_relProdutosSemMovimentacao.pas, que não tinha permissão)
            '1044' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 1044 - Relatório de produtos sem movimentação',
                'objeto' => 'o relatório de produtos sem movimentação',
                'funcoes' => [
                    '01' => ['consultar o relatório de produtos sem movimentação', 'Consultar'],
                    '02' => ['exportar o relatório de produtos sem movimentação', 'Relatórios'],
                ],
            ],
            // Vendas > Relatórios gerenciais > Ocorrências da separação (log da aplicação SAX Separação)
            '1017' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Relatório Gerencial &gt; 1017 - Ocorrências da separação',
                'objeto' => 'as ocorrências da separação',
                'funcoes' => [
                    '01' => ['consultar as ocorrências da separação', 'Consultar'],
                    '02' => ['exportar as ocorrências da separação', 'Relatórios'],
                ],
            ],
            // Vendas > Ocorrências de entrega (arquivo OCOREN das transportadoras); no desktop, Compras > Arquivos Transportadora
            '486' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; Arquivos Transportadora &gt; 486 - Arquivo OCORREN',
                'objeto' => 'as ocorrências de entrega',
                'funcoes' => [
                    '01' => ['importar o arquivo OCOREN', 'Acessar'],
                    '02' => ['consultar as ocorrências de entrega', 'Consultar ocorrências'],
                    '03' => ['vincular ou reprocessar ocorrências pendentes', 'Vincular/reprocessar'],
                    '04' => ['emitir relatórios e exportar as ocorrências de entrega e o relatório de cruzamento de frete', 'Relatórios'],
                    '05' => ['configurar os códigos de ocorrência (efeito e avisos)', 'Configurar ocorrências'],
                ],
            ],
            // Compras > Importação do arquivo CONEMB (conhecimentos de frete da transportadora); no desktop, Compras > Arquivos Transportadora
            '466' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 466 - Importação do Arquivo CONEMB',
                'objeto' => 'a importação do arquivo CONEMB',
                'funcoes' => ['01' => ['importar o arquivo CONEMB', 'Acessar']],
            ],
            // Compras > Importação do arquivo DOCCOB (cobrança dos fretes da transportadora); no desktop, Compras > Arquivos Transportadora
            '491' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; Arquivos Transportadora &gt; 491 - Arquivo DOCCOB',
                'objeto' => 'a importação do arquivo DOCCOB',
                'funcoes' => ['01' => ['importar o arquivo DOCCOB', 'Acessar']],
            ],
            // Compras > Geração do arquivo NOTFIS (notas fiscais para a transportadora); no desktop, Compras > Arquivos Transportadora
            '694' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Compra &gt; Arquivos Transportadora &gt; 694 - Arquivo NOTFIS',
                'objeto' => 'a geração do arquivo NOTFIS',
                'funcoes' => ['01' => ['gerar o arquivo NOTFIS', 'Acessar']],
            ],
            '341' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Exportação de dados &gt; Gerador de arquivos (personalizado) &gt; 341 - Fornecedores',
                'funcoes' => ['01' => ['exportar dados de fornecedores', 'Acessar']],
            ],
            '114' => ['caminho' => 'Aba Financeiro &gt; Cadastros &gt; 114 - Bancos', 'objeto' => 'bancos'],
            '122' => ['caminho' => 'Aba Financeiro &gt; Cadastros &gt; 122 - Contas movimento', 'objeto' => 'contas movimento'],
            '103' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; 103 - Cheques recebidos',
                'objeto' => 'cheques recebidos',
                'funcoes' => [
                    '05' => ['emitir relatórios e exportar os cheques recebidos', 'Relatórios'],
                    '06' => ['devolver, substituir ou trocar cheques recebidos', 'Alterar situação'],
                    '07' => ['consultar a origem e o destino dos cheques recebidos', 'Detalhes'],
                    '08' => ['cancelar o desconto de cheques recebidos e estornar o cancelamento', 'Cancelar desconto'],
                    '09' => ['exportar os cheques para o RGBsys', 'Exportação RGBsys'],
                ],
            ],
            '126' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de cheques &gt; 126 - Depósitos',
                'objeto' => 'depósitos de cheques',
                'funcoes' => [
                    '01' => ['consultar os depósitos de cheques', 'Acessar'],
                    '02' => ['cadastrar depósitos de cheques', 'Novo'],
                    '03' => ['alterar depósitos de cheques', 'Alterar'],
                    '04' => ['efetuar depósitos de cheques', 'Efetuar'],
                    '05' => ['estornar depósitos de cheques', 'Estornar'],
                    '06' => ['excluir depósitos de cheques', 'Excluir'],
                    '07' => ['emitir relatórios e exportar os depósitos de cheques', 'Imprimir'],
                ],
            ],
            // Financeiro > Pagamentos > Férias > Controle de férias (TFRM_ConsultaFerias do desktop)
            '204' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; Férias &gt; 204 - Cadastro',
                'objeto' => 'férias dos colaboradores',
                'funcoes' => [
                    '01' => ['consultar o controle de férias', 'Consultar'],
                    '02' => ['lançar férias', 'Novo'],
                    '03' => ['alterar lançamentos de férias', 'Alterar'],
                    '04' => ['excluir lançamentos de férias', 'Excluir'],
                    '05' => ['emitir o aviso de férias e exportar o controle de férias', 'Relatórios'],
                ],
            ],
            '168' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 168 - Cenários',
                'objeto' => 'cenários',
                'funcoes' => [
                    '01' => ['consultar os cenários', 'Consultar'],
                    '02' => ['cadastrar cenários', 'Novo'],
                    '03' => ['alterar cenários e lançar a previsão', 'Alterar'],
                    '04' => ['excluir cenários', 'Excluir'],
                    '05' => ['emitir relatórios e exportar os cenários', 'Relatórios'],
                ],
            ],
            // Previsão e realização, também usada pelas telas de Contábil: a .02 (Relatórios) abre a previsão e realização, o
            // demonstrativo anual, a publicidade, a taxa de inadimplência e o condomínio a receber; a .01 grava as contas e o
            // saldo da publicidade; a .03 as linhas do demonstrativo (criada pelo Maestria ERP, também no PERMISSOES.xml do desktop)
            '169' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 169 - Previsão e Realização de Receitas e Despesas',
                'objeto' => 'a previsão e realização de receitas e despesas',
                'funcoes' => [
                    '01' => ['lançar a previsão de receitas e despesas', 'Lançamentos'],
                    '02' => ['emitir os relatórios de previsão e realização, do demonstrativo anual e dos valores a receber', 'Relatórios'],
                    '03' => ['configurar as linhas do demonstrativo anual', 'Configurar o demonstrativo anual'],
                ],
            ],
            '170' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 170 - Relatório Comparativo de Cenários',
                'objeto' => 'comparativo de cenários',
                'funcoes' => [
                    '01' => ['emitir e exportar a comparação de cenários', 'Acessar'],
                ],
            ],
            '128' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de cheques &gt; 128 - Descontos',
                'objeto' => 'descontos de cheques',
                'funcoes' => [
                    '01' => ['consultar os descontos de cheques', 'Acessar'],
                    '02' => ['cadastrar descontos de cheques', 'Novo'],
                    '03' => ['alterar descontos de cheques', 'Alterar'],
                    '04' => ['efetuar descontos de cheques', 'Efetuar'],
                    '05' => ['estornar descontos de cheques', 'Estornar'],
                    '06' => ['excluir descontos de cheques', 'Excluir'],
                    '07' => ['emitir relatórios e exportar os descontos de cheques', 'Imprimir'],
                ],
            ],
            '117' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 117 - Cheques emitidos',
                'objeto' => 'cheques emitidos',
                'funcoes' => [
                    '05' => ['emitir relatórios e exportar os cheques emitidos', 'Relatórios'],
                    '06' => ['descontar cheques', 'Descontar cheque'],
                    '07' => ['cancelar cheques', 'Cancelar cheque'],
                    '08' => ['imprimir cheques', 'Imprimir cheque'],
                    '09' => ['consultar o destino dos cheques', 'Destino'],
                    '10' => ['registrar devolução e reapresentação de cheques', 'Devolução de cheque'],
                ],
            ],
            '109' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 109 - Talão de cheques',
                'funcoes' => ['01' => ['cadastrar talões de cheques', 'Acessar']],
            ],
            // Parâmetros > Assistentes conectados (permissão criada pelo Maestria ERP; .02 Ações pelo assistente está reservada)
            '1073' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 1073 - Assistentes de IA',
                'funcoes' => ['01' => ['conectar assistentes de IA', 'Conectar assistente'], '02' => ['fazer ações pelo assistente de IA', 'Ações pelo assistente'],
                    '03' => ['ver e cancelar os assistentes de outros colaboradores', 'Ver e cancelar conexões de todos']],
            ],
            // Parâmetros > Tabela IBPT (permissão criada pelo Maestria ERP; no desktop a importação não confere nenhuma)
            '1072' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 1072 - Tabela IBPT',
                'objeto' => 'a Tabela IBPT',
                'funcoes' => ['01' => ['consultar a Tabela IBPT', 'Consultar'], '02' => ['importar a Tabela IBPT', 'Importar'], '03' => ['emitir relatórios da Tabela IBPT', 'Relatórios']],
            ],
            '076' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 076 - Parâmetros do sistema',
                'funcoes' => ['01' => ['alterar os parâmetros do sistema', 'Acessar']],
            ],
            '338' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 338 - Alterações de custos, preços e lucros dos produtos (LOG)',
                'funcoes' => ['01' => ['consultar os eventos de custos e preços', 'Acessar']],
            ],
            // Conferida pelo desktop, mas fora da árvore de permissões: na prática, só o supervisor passa
            '715' => [
                'caminho' => '715 - Atualizar tabelas espelho (não aparece na árvore de permissões: peça a um supervisor)',
                'funcoes' => ['01' => ['atualizar as tabelas espelho', 'Acessar']],
            ],
            '315' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 315 - Cadastro/parâmetros de empresas',
                'objeto' => 'empresas',
                'funcoes' => ['02' => ['cadastrar empresas', 'Nova'], '03' => ['alterar empresas e seus parâmetros (inclusive integrações)', 'Alterar']],
            ],
            // Parâmetros > Parâmetros da API (tokens da API Maestria ERP)
            '470' => [
                'caminho' => '470 - API Maestria ERP',
                'objeto' => 'parâmetros da API',
                'funcoes' => [
                    '01' => ['consultar os parâmetros da API', 'Acessar'],
                    '02' => ['cadastrar parâmetros da API', 'Novo'],
                    '03' => ['alterar parâmetros da API', 'Alterar'],
                    '04' => ['excluir parâmetros da API', 'Excluir'],
                    '05' => ['ver o token ou gerar um novo token da API', 'Ver / gerar novo token'],
                ],
            ],
            '409' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 409 - Departamentos', 'objeto' => 'departamentos'],
            // Tela inicial de Vendas (painel "Visão comercial") e BI > Lucratividade de pedidos
            '394' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 394 - Dashboard de Vendas',
                'funcoes' => [
                    '01' => ['acessar o painel e a lucratividade de vendas', 'Acessar'],
                    '02' => ['ver as vendas de outros vendedores do departamento', 'Visualizar outros vendedores'],
                    '03' => ['ver as vendas de todos os departamentos', 'Visualizar outros departamentos'],
                    '04' => ['ver custos, lucro e margem das vendas', 'Visualizar valores financeiros'],
                    '05' => ['filtrar o período do painel e da lucratividade de vendas', 'Filtrar período'],
                ],
            ],
            // Vendas > Pedidos/Orçamentos > Mais ações > Comissão marketplace (demonstrativo do pedido, só leitura)
            '696' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 696 - Gerenciador de comissão marketplace',
                'funcoes' => [
                    '01' => ['consultar a comissão marketplace do pedido', 'Acessar'],
                    '06' => ['emitir o relatório da comissão marketplace', 'Relatório'],
                ],
            ],
            '1013' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 1013 - Loja de integrações',
                'objeto' => 'a loja de integrações',
                'funcoes' => ['02' => ['ativar ou desativar integrações na loja', 'Ativar/desativar']],
            ],
            // MaestriaTech Chat (WhatsApp oficial): configuração, envios, mensagens e cobrança automática (a API confere de novo)
            '1032' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 1032 - MaestriaTech Chat',
                'objeto' => 'o MaestriaTech Chat',
                'funcoes' => [
                    '01' => ['consultar os envios do MaestriaTech Chat', 'Consultar envios'],
                    '02' => ['configurar a integração com o MaestriaTech Chat', 'Configurar a integração'],
                    '03' => ['enviar mensagens pelo MaestriaTech Chat', 'Enviar mensagens'],
                    '04' => ['reenviar e cancelar envios do MaestriaTech Chat', 'Reenviar e cancelar envios'],
                    '05' => ['exportar os envios do MaestriaTech Chat', 'Relatórios'],
                    '06' => ['configurar a cobrança automática pelo MaestriaTech Chat', 'Configurar a cobrança automática'],
                ],
            ],
            // Meus relatórios (gerador): os dados de cada relatório ainda seguem a permissão da tela de origem
            '1071' => [
                'caminho' => 'Aba Venda e Faturamento, Contábil e Escrita ou Financeiro &gt; Supervisor &gt; 1071 - Meus relatórios',
                'objeto' => 'relatórios em Meus relatórios',
                'funcoes' => [
                    '01' => ['abrir Meus relatórios', 'Consultar'],
                    '02' => ['criar relatórios', 'Novo'],
                    '03' => ['alterar relatórios', 'Alterar'],
                    '04' => ['excluir relatórios', 'Excluir'],
                    '05' => ['exportar em Meus relatórios', 'Exportar'],
                    '06' => ['compartilhar relatórios com todos', 'Compartilhar com todos'],
                    '07' => ['agendar o envio de relatórios por e-mail', 'Agendar envio'],
                ],
            ],
            // API Distribuidor: pedidos lidos do distribuidor e fila de produtos (a configuração segue a 1014; a API confere de novo)
            '1069' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 1069 - API Distribuidor',
                'objeto' => 'a API Distribuidor',
                'funcoes' => [
                    '01' => ['consultar os pedidos da API Distribuidor', 'Consultar pedidos'],
                    '02' => ['sincronizar, reprocessar e atualizar os pedidos da API Distribuidor', 'Sincronizar pedidos'],
                    '03' => ['enviar produtos para a API Distribuidor', 'Enviar produtos'],
                    '04' => ['excluir pendências da API Distribuidor', 'Excluir pendências'],
                ],
            ],
            '1014' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações',
                'objeto' => 'os parâmetros das integrações',
                'funcoes' => ['03' => ['alterar os parâmetros das integrações', 'Alterar'], '06' => ['testar a conexão das integrações', 'Testar conexão']],
            ],
            // Etiquetas dos títulos a receber (TForm_EtiqReceb do desktop; contas a receber > Cobrança > Etiquetas)
            '151' => [
                'caminho' => 'Aba Financeiro &gt; Utilitários &gt; Etiquetas &gt; 151 - Recebimentos',
                'funcoes' => ['01' => ['imprimir etiquetas de recebimentos', 'Acessar']],
            ],
            // Contas a receber (Financeiro > Contas a receber e BI > Financeiro > Contas a receber; a API confere de novo)
            '102' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; Lançamentos/baixas &gt; 102 - Geral',
                'objeto' => 'o contas a receber',
                'funcoes' => [
                    '01' => ['consultar o contas a receber', 'Consultar'],
                    '02' => ['incluir títulos a receber', 'Novo'],
                    '03' => ['alterar títulos a receber', 'Alterar'],
                    '04' => ['excluir títulos a receber', 'Excluir'],
                    '05' => ['emitir relatórios do contas a receber', 'Relatórios'],
                    '06' => ['consultar e incluir históricos de cobrança', 'Histórico de cobrança'],
                    '07' => ['ver o agrupamento de títulos', 'Origem'],
                    '08' => ['baixar recebimentos', 'Baixar'],
                    '09' => ['estornar baixas de recebimentos', 'Estornar'],
                    '11' => ['marcar ou estornar títulos perdidos (recebimentos e pagamentos)', 'Perdido'],
                    '12' => ['cancelar agrupamentos/desmembramentos de recebimentos', 'Cancelar agrup./desmemb.'],
                    '13' => ['alterar a data de lançamento de títulos a receber', 'Alterar data de lançamento'],
                    '14' => ['ver os recebimentos de outros vendedores do seu departamento', 'Ver recebimentos de outros vend. mesmo Departamento'],
                    '15' => ['emitir recibo de títulos ainda não baixados', 'Emitir Recibo (não-baixados)'],
                    '16' => ['enviar ou retirar títulos de cartório e protesto', 'Em Cartório'],
                    '18' => ['enviar ou retirar títulos de caução', 'Em Caução'],
                    '19' => ['ver os detalhes do faturamento de origem', 'Detalhes do Faturamento'],
                    '20' => ['imprimir ou enviar boletos e imprimir duplicatas', '(Re)Imprimir documento de cobrança'],
                    '28' => ['criar, alterar e excluir tarefas dos títulos a receber', 'Adicionar Tarefa(CRM)'],
                    '26' => ['usar os anexos dos títulos a receber', 'Anexos'],
                    '27' => ['exportar títulos para o RGBsys', 'Exportar Layout RGBsys'],
                    '23' => ['excluir históricos de cobrança', 'Excluir Histórico de Cobrança'],
                    '29' => ['simular a atualização de títulos pelo índice financeiro', 'Simular atualização com índice financeiro'],
                    '30' => ['ver a atualização de títulos pelo índice financeiro', 'Atualização do índice financeiro'],
                    '32' => ['fazer a atualização monetária de títulos a receber', 'Alterar Índice de Moeda/Valor Convertido'],
                    '33' => ['ver o rateio de títulos', 'Ratear'],
                    '34' => ['baixar o boleto no banco (o título continua em aberto)', 'Baixar Boleto Manualmente no Sistema do Banco (API)'],
                    '38' => ['alterar o vínculo de títulos com o ProJuris', 'Alterar Projuris'],
                    '39' => ['ver os recebimentos de vendedores de todos os departamentos', 'Ver recebimentos de outros vendedores de todos Departamentos'],
                ],
            ],
            '142' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; Lançamentos/baixas &gt; 142 - Baixados',
                'funcoes' => [
                    '01' => ['alterar o histórico de títulos já recebidos', 'Alterar Histórico'],
                    '02' => ['emitir recibo de títulos já recebidos', 'Emitir Recibo'],
                    '03' => ['alterar a competência de títulos já recebidos', 'Alterar Competência'],
                ],
            ],
            '141' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; Lançamentos/baixas &gt; 141 - Provenientes de faturamento',
                'funcoes' => [
                    '01' => ['alterar o documento de títulos gerados por faturamento', 'Alterar Documento'],
                    '02' => ['alterar o bloqueto de títulos gerados por faturamento', 'Alterar Bloqueto'],
                    '03' => ['alterar o vencimento de títulos gerados por faturamento', 'Alterar Vencimento'],
                    '04' => ['alterar o plano financeiro de títulos gerados por faturamento', 'Alterar Plano de contas'],
                    '05' => ['alterar o tipo de recebimento de títulos gerados por faturamento', 'Alterar Tipo de Recebimento'],
                    '06' => ['alterar o histórico de títulos gerados por faturamento', 'Alterar Histórico'],
                    '07' => ['ver os títulos a receber gerados por faturamento', 'Visualizar'],
                ],
            ],
            '154' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; Lançamentos/baixas &gt; 154 - Cadastrados manualmente',
                'funcoes' => ['01' => ['ver os títulos a receber lançados manualmente', 'Visualizar']],
            ],
            // Financeiro > Contas a receber > Alteração dinâmica (desktop AlteraTipoRecPag.pas; .02 criada pelo Maestria ERP, script_contas_receber_alteracao_dinamica.sql)
            '153' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; 153 - Efetuar Alteração Dinâmica',
                'objeto' => 'a alteração dinâmica dos recebimentos',
                'funcoes' => [
                    '01' => ['usar a alteração dinâmica dos recebimentos', 'Acessar'],
                    '02' => ['alterar o vendedor de títulos de nota fiscal na alteração dinâmica', 'Alterar vendedor de títulos de nota fiscal'],
                ],
            ],
            // Financeiro > Pagamentos: títulos gerados por faturamento (desktop PERMISSOES.xml, item 143; .03/.04/.05 conferidas na alteração dinâmica)
            '143' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; Lançamentos/baixas &gt; 143 - Provenientes de faturamento',
                'funcoes' => [
                    '01' => ['alterar o documento de títulos a pagar gerados por faturamento', 'Alterar Documento'],
                    '02' => ['alterar a competência de títulos a pagar gerados por faturamento', 'Alterar Competência'],
                    '03' => ['alterar o vencimento de títulos a pagar gerados por faturamento', 'Alterar Vencimento'],
                    '04' => ['alterar o plano financeiro de títulos a pagar gerados por faturamento', 'Alterar Plano de contas'],
                    '05' => ['alterar o tipo de pagamento de títulos a pagar gerados por faturamento', 'Alterar Tipo de Pagamento'],
                    '06' => ['alterar o histórico de títulos a pagar gerados por faturamento', 'Alterar Histórico'],
                    '07' => ['ver os títulos a pagar gerados por faturamento', 'Visualizar'],
                    '08' => ['fazer a atualização monetária de títulos a pagar', 'Alterar Índice de Moeda/Valor Convertido'],
                    '09' => ['excluir somente o pagamento de títulos gerados por faturamento', 'Excluir somente o pagamento'],
                ],
            ],
            // Financeiro > Pagamentos > Alteração dinâmica (desktop AlteraTipoRecPag.pas com Tag 1)
            '152' => [
                'caminho' => 'Aba Financeiro &gt; Pagamentos &gt; 152 - Alterar tipos de pagamento',
                'objeto' => 'a alteração dinâmica dos pagamentos',
                'funcoes' => [
                    '01' => ['usar a alteração dinâmica dos pagamentos', 'Acessar'],
                ],
            ],
            // Financeiro > Movimento de contas > Fluxo de caixa e BI > Financeiro > Fluxo de caixa realizado
            '150' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; 150 - Fluxo de caixa',
                'funcoes' => ['01' => ['consultar o fluxo de caixa', 'Acessar']],
            ],
            // Financeiro > Cartões recebidos > Antecipação (desktop CadAntecipaCartao.pas)
            '157' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de cartões &gt; 157 - Antecipação de cartões',
                'funcoes' => [
                    '01' => ['consultar as antecipações de cartões', 'Consultar'],
                    '02' => ['incluir antecipações de cartões', 'Novo'],
                    '03' => ['efetuar antecipações de cartões', 'Efetuar'],
                    '04' => ['alterar antecipações de cartões', 'Alterar'],
                    '05' => ['estornar antecipações de cartões', 'Estornar'],
                    '06' => ['excluir antecipações de cartões', 'Excluir'],
                    '07' => ['exportar as antecipações de cartões', 'Relatórios'],
                ],
            ],
            // Financeiro > Cartões recebidos > Conciliação e Movimento (desktop Cartoes.pas)
            '158' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de cartões &gt; 158 - Conciliar',
                'funcoes' => [
                    '01' => ['consultar o movimento de cartões', 'Consultar'],
                    '02' => ['conciliar cartões recebidos', 'Conciliar'],
                    '03' => ['estornar conciliações de cartão', 'Estornar'],
                    '04' => ['exportar os cartões recebidos', 'Relatórios'],
                    '05' => ['lançar cartões à mão', 'Novo'],
                    '06' => ['alterar o cartão/bandeira dos lançamentos', 'Alterar'],
                    '07' => ['excluir lançamentos de cartão', 'Excluir'],
                    '08' => ['alterar o NSU dos lançamentos de cartão', 'Alterar NSU'],
                    '09' => ['alterar o código de autorização dos lançamentos de cartão', 'Alterar código de autorização'],
                ],
            ],
            '159' => [
                'caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de cartões &gt; 159 - Movimento',
                'funcoes' => [
                    '01' => ['consultar o movimento de cartões recebidos', 'Acessar'],
                    '02' => ['exportar o movimento de cartões recebidos', 'Relatórios'],
                ],
            ],
            // Financeiro > Conciliação marketplace (Mercado Livre); .04 criada pelo Maestria ERP (script_conciliacao_marketplace.sql)
            '465' => [
                'caminho' => 'Aba Financeiro &gt; Recebimentos &gt; 465 - Conciliação de Arquivos MarketPlace',
                'funcoes' => [
                    '01' => ['consultar a conciliação marketplace', 'Acessar'],
                    '02' => ['importar o relatório, baixar as vendas e fazer lançamentos da conciliação marketplace', 'Processar'],
                    '03' => ['estornar lotes da conciliação marketplace', 'Estornar'],
                    '04' => ['cadastrar as contas do Mercado Livre e os parâmetros da conciliação', 'Conectar conta'],
                ],
            ],
            // Integrações do desktop: funções da Conciliadora (Financeiro > Conciliação de cartões), do ProJuris e da Qive
            '433' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP',
                'funcoes' => [
                    '87' => ['consultar e conciliar os pagamentos de cartão da Conciliadora', 'Conciliar Dados MaestriaTech Conciliação'],
                    '88' => ['estornar conciliações de cartão da Conciliadora', 'Estornar Dados MaestriaTech Conciliação'],
                    '106' => ['sincronizar os clientes do ProJuris', 'Sincronizar Clientes ProJuris'],
                    '107' => ['sincronizar o contas a receber do ProJuris', 'Sincronizar Contas a Receber ProJuris'],
                    '108' => ['enviar as pendências de integração do ProJuris', 'Dados ProJuris'],
                    '109' => ['consultar as notas fiscais da Qive', 'Notas Fiscais Qive'],
                    '110' => ['configurar o contrato dos Correios do cliente', 'Cliente Correios API'],
                    '47' => ['enviar as notas fiscais à Datafrete (pendências de integração)', 'Integrar Objetos Datafrete'],
                    '48' => ['excluir pendências da integração Datafrete', 'Excluir Pendências Datafrete'],
                    '111' => ['abrir a cotação de frete por volumes', 'Cotação de Volumes DataFrete'],
                    '113' => ['informar os volumes na cotação de frete', 'Permitir informar volumes na cotação de frete'],
                    '114' => ['cotar o frete (pela Datafrete ou manual) na cotação de volumes', 'Pemitir cotar frete manual/por integração na cotação de volumes'],
                    '116' => ['consultar as notas fiscais de serviço da Qive', 'Notas Fiscais de Serviço Qive'],
                    '112' => ['excluir pendências de integração do ProJuris', 'Excluir Pendências ProJuris'],
                    '01' => ['imprimir as etiquetas da Precode', 'Sincronizar Dados Precode'],
                    '20' => ['gerar e imprimir as etiquetas dos Correios e montar a pré-lista de postagem', 'Sincronizar Dados Correios'],
                    '11' => ['alterar os vínculos dos cadastros com a Mercos e enviar a fila de envio à Mercos', 'Sincronizar Dados Mercos'],
                    '13' => ['sincronizar e reprocessar os pedidos da Mercos', 'Sincronizar Pedidos Mercos'],
                    '14' => ['descartar pendências dos pedidos e da fila de envio à Mercos', 'Excluir Pendências Mercos'],
                    '15' => ['enviar os títulos vencidos à Mercos', 'Sincronizar Titulos Vencidos Mercos'],
                    '35' => ['enviar os dados (produtos, fotos, estoque, preços, nota e rastreio) para a Wapstore', 'Integrar Objetos Wapstore'],
                    '36' => ['sincronizar, reprocessar e ligar os pedidos da Wapstore', 'Sincronizar Pedidos Wapstore'],
                    '37' => ['descartar pendências da integração Wapstore', 'Excluir Pendências Wapstore'],
                    '96' => ['conferir a situação final dos pedidos da Wapstore', 'Atualizar Status Pedidos Wapstore'],
                    '50' => ['enviar os dados (estoque, preços, nota e rastreio) para a AnyMarket', 'Integrar Objetos AnyMarket'],
                    '51' => ['sincronizar e reprocessar os pedidos da AnyMarket', 'Sincronizar Pedidos AnyMarket'],
                    '52' => ['descartar pendências da integração AnyMarket', 'Excluir Pendências AnyMarket'],
                    '53' => ['enviar os dados (produtos, estoque, preços, nota e rastreio) para a Commerceplus', 'Integrar Objetos Commerceplus'],
                    '54' => ['sincronizar, reprocessar e ligar os pedidos da Commerceplus', 'Sincronizar Pedidos Commerceplus'],
                    '55' => ['descartar pendências da integração Commerceplus', 'Excluir Pendências Commerceplus'],
                    '65' => ['enviar os dados (estoque, preços, nota e rastreio) para a Loja Integrada', 'Integrar Objetos Loja Integrada'],
                    '66' => ['sincronizar e reprocessar os pedidos da Loja Integrada', 'Sincronizar Pedidos Loja Integrada'],
                    '67' => ['descartar pendências da integração Loja Integrada', 'Excluir Pendências Loja Integrada'],
                    '68' => ['enviar os dados (produtos, estoque e preços) para a loja Magento 2', 'Sincronizar Dados Magento2'],
                    '69' => ['sincronizar e reprocessar os pedidos da loja Magento 2', 'Sincronizar Pedidos Magento2'],
                    '70' => ['descartar pendências da integração Magento 2', 'Excluir Pendências Magento2'],
                    '71' => ['enviar os dados (estoque e preços) para a SIS eCommerce', 'Sincronizar Dados SISeCommerce'],
                    '72' => ['sincronizar e reprocessar os pedidos da SIS eCommerce', 'Sincronizar Pedidos SISeCommerce'],
                    '73' => ['descartar pendências da integração SIS eCommerce', 'Excluir Pendências SISeCommerce'],
                    '74' => ['enviar os dados (produtos, anúncios, fotos, estoque e preços) para a MaestriaTech Marketplace', 'Sincronizar Dados Plug4Market'],
                    '94' => ['sincronizar, reprocessar e descartar os pedidos da Demander', 'Sincronizar Pedidos Demander'],
                    '75' => ['sincronizar os pedidos da MaestriaTech Marketplace', 'Sincronizar Pedidos Plug4Market'],
                    '76' => ['excluir pendências da integração MaestriaTech Marketplace', 'Excluir Pendências Plug4Market'],
                    '77' => ['enviar os dados (produtos, fotos, estoque, preços, nota e rastreio) para a Tray', 'Integrar Objetos Tray'],
                    '78' => ['sincronizar, reprocessar e ligar os pedidos da Tray', 'Sincronizar Pedidos Tray'],
                    '79' => ['descartar pendências da integração Tray', 'Excluir Pendências Tray'],
                ],
            ],
            '146' => ['caminho' => 'Aba Financeiro &gt; Cadastros &gt; 146 - Centros de custo', 'objeto' => 'centros de custo'],
            '123' => ['caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de créditos/débitos &gt; 123 - Clientes', 'objeto' => 'créditos de clientes'],
            '131' => [
                'caminho' => 'Aba Financeiro &gt; Utilitários &gt; 131 - Recalcular saldos das contas movimento',
                'funcoes' => ['01' => ['recalcular os saldos das contas movimento', 'Acessar']],
            ],
            '132' => [
                'caminho' => 'Aba Financeiro &gt; Utilitários &gt; 132 - Recalcular créditos dos clientes',
                'funcoes' => ['01' => ['recalcular o crédito dos clientes', 'Acessar']],
            ],
            '111' => ['caminho' => 'Aba Financeiro &gt; Movimentação &gt; Movimento de créditos/débitos &gt; 111 - Fornecedores', 'objeto' => 'créditos de fornecedores'],
            '133' => [
                'caminho' => 'Aba Financeiro &gt; Utilitários &gt; 133 - Recalcular créditos dos fornecedores',
                'funcoes' => ['01' => ['recalcular o crédito dos fornecedores', 'Acessar']],
            ],
            '101' => [
                'caminho' => 'Aba Financeiro &gt; Cadastros &gt; 101 - Tipos de pagamento/recebimento',
                'objeto' => 'tipos de pagamento/recebimento',
                'funcoes' => ['06' => ['configurar a impressão de cobrança', 'Configurar documento']],
            ],
            '050' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 050 - Setores',
                'objeto' => 'setores de estoque',
                'funcoes' => [
                    '06' => ['alterar os setores padrões e de estoque atual', 'Alterar setores padrões e de est. atual'],
                    '07' => ['ver os produtos do setor', 'Produtos do setor'],
                ],
            ],
            '407' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 407 - Grupos de Usuários',
                'objeto' => 'grupos de usuários',
                'funcoes' => ['06' => ['configurar as permissões de acesso de grupos de usuários', 'Permissões de Acesso']],
            ],
            '432' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 432 - Tipos de Pedidos', 'objeto' => 'tipos de pedido'],
            '720' => $dashboard('720', 'Dashboard Financeiro'),
            '721' => $dashboard('721', 'Dashboard Vendedores'),
            '722' => $dashboard('722', 'Dashboard Competência'),
            '723' => $dashboard('723', 'Dashboard Competência Anual'),
            '724' => $dashboard('724', 'Dashboard Caixa'),
            '725' => $dashboard('725', 'Dashboard Caixa Anual'),
            '1000' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 1000 - Motoristas', 'objeto' => 'motoristas'],
            '1001' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Separação de Pedido &gt; 1001 - Caixas / Carrinhos',
                'objeto' => 'caixas/carrinhos',
                'funcoes' => [
                    '04' => ['inativar caixas/carrinhos', 'Excluir'],
                    '06' => ['consultar o histórico de uso de caixas/carrinhos', 'Histórico de uso'],
                    '07' => ['liberar manualmente caixas/carrinhos', 'Liberar carrinho manualmente'],
                ],
            ],
            // Vendas > Cadastros > Caixas padronizadas (caixa de cada volume na conferência do SAX Separação)
            '1036' => ['caminho' => 'Aba Venda e Faturamento &gt; Separação de Pedido &gt; 1036 - Caixas padronizadas', 'objeto' => 'caixas padronizadas'],
        // Grupos dos módulos contratados à parte instalados (Modulos_helper.php); os do Maestria ERP prevalecem
        ] + modulos_permissoes_grupos();
    }
}

/**
 * Mensagem padrão de acesso negado, com o caminho para o supervisor liberar a permissão.
 * @param string $acao    Ex.: 'lançar notas de entrada'
 * @param string $caminho Caminho a partir de "Permissões de Acesso" (ex.: 'Aba Venda e Faturamento &gt; Faturamento &gt; 032 - Entradas')
 * @param string $funcao  Ex.: 'Acessar (032.01)'
 */
if (!function_exists('mensagem_sem_permissao')) {
    function mensagem_sem_permissao(string $acao, string $caminho, string $funcao): string
    {
        return 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; ' . $caminho . ' &gt; Marcar ' . $funcao . '</small>';
    }
}

/**
 * Aviso de acesso negado de um código cadastrado em permissoes_grupos() (ex.: '002.03').
 */
if (!function_exists('aviso_permissao')) {
    function aviso_permissao(string $code): string
    {
        // Tela liberada por mais de um item ("445.01|704.01"): a mensagem do primeiro, com o caminho dos outros
        if (strpos($code, '|') !== false) {
            $avisos = array_map('aviso_permissao', explode('|', $code));
            $mensagem = array_shift($avisos);
            foreach ($avisos as $aviso) {
                if (preg_match('#<small>.*</small>#s', $aviso, $m)) {
                    $mensagem .= '<br>ou<br>' . $m[0];
                }
            }
            return $mensagem;
        }

        [$grupo, $numero] = array_pad(explode('.', $code, 2), 2, '');
        $dados = permissoes_grupos()[$grupo] ?? null;

        if (!$dados) {
            return 'Você não tem permissão para acessar esta funcionalidade.<br><br><b>Solicite a um supervisor a liberação da permissão ' . esc($code) . '.</b>';
        }

        $padrao = [
            '01' => ['consultar', 'Consultar'],
            '02' => ['cadastrar', 'Novo'],
            '03' => ['alterar', 'Alterar'],
            '04' => ['excluir', 'Excluir'],
            '05' => ['emitir relatórios de', 'Relatórios'],
        ];

        if (isset($dados['funcoes'][$numero])) {
            [$acao, $funcao] = $dados['funcoes'][$numero];
        } elseif (isset($padrao[$numero])) {
            [$verbo, $funcao] = $padrao[$numero];
            $acao = $verbo . ' ' . ($dados['objeto'] ?? 'esta funcionalidade');
        } else {
            [$acao, $funcao] = ['acessar esta funcionalidade', 'a função ' . $numero];
        }

        return mensagem_sem_permissao($acao, $dados['caminho'], $funcao . ' (' . $code . ')');
    }
}

/**
 * Atributo para links/botões que continuam visíveis sem a permissão: o clique mostra o aviso
 * em vez de executar a ação. Com vários códigos, avisa o primeiro que faltar.
 * Uso: <a href="..." <?= bloqueio_permissao('032.01') ?>>
 * Em grids montadas no JS, use outro atributo no container (ex.: 'data-aviso-alterar') e
 * repasse o texto para o data-sem-permissao do botão.
 */
if (!function_exists('bloqueio_permissao')) {
    function bloqueio_permissao($codes, string $atributo = 'data-sem-permissao'): string
    {
        foreach ((array) $codes as $code) {
            if (!has_permission($code)) {
                return $atributo . '="' . esc(aviso_permissao($code), 'attr') . '"';
            }
        }
        return '';
    }
}

/**
 * Barra o acesso direto a uma tela: sem a permissão, grava o aviso (exibido pelo template) e
 * volta para a página anterior ou, se ela for a própria tela, para $voltar.
 * Uso no controller: if ($negado = sem_permissao('721.01', 'sales/home')) return $negado;
 */
if (!function_exists('sem_permissao')) {
    function sem_permissao(string $code, string $voltar = 'modulos')
    {
        if (has_permission($code)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($code));

        $anterior = url_anterior();
        return redirect()->to($anterior !== '' ? $anterior : base_url($voltar));
    }
}

/**
 * Rota da tela inicial de um módulo (o da sessão, se não informado), ou '' sem módulo.
 * Em Parâmetros (sem painel) é Empresas ou, sem a 315.01, a primeira tela do menu que o usuário pode abrir.
 */
if (!function_exists('tela_inicial_modulo')) {
    function tela_inicial_modulo($modulo = null): string
    {
        $modulo = (int) ($modulo ?? session()->get('modulo'));
        $rotas = [1 => 'sales/home', 2 => 'purchase/home', 3 => 'financial/home', 4 => 'accounting/home', 5 => 'pedagogia/home', 6 => 'crm/painel', 7 => 'project/home', 9 => 'ppcp/home', \App\Libraries\MapaTelas::BI => 'crm/home'];
        if (isset($rotas[$modulo])) {
            return $rotas[$modulo];
        }
        // Módulo contratado à parte (com a licença da empresa): a tela inicial que ele declarou
        $instalado = function_exists('modulo_instalado_por_id') ? modulo_instalado_por_id($modulo) : null;
        if ($instalado !== null) {
            return (string) ($instalado['home'] ?? '');
        }
        if ($modulo === 11 || $modulo === 8 || $modulo === 10 || $modulo === \App\Libraries\MapaTelas::SHOPPING) {
            if ($modulo === 11 && has_permission('315.01')) {
                return 'param/companies';
            }
            foreach (\App\Libraries\MapaTelas::telas() as $tela) {
                if ($tela['m'] === $modulo && $tela['bloqueio'] === '') {
                    return $tela['rota'];
                }
            }
        }
        return '';
    }
}

/**
 * Página de onde o usuário veio, para voltar a ela depois de um "Acesso Negado": a do clique (Referer)
 * ou a última página aberta. Ignora a própria tela, páginas fora do sistema e a tela inicial (modulos),
 * que tira o módulo da sessão — nesse caso volta para a tela inicial do módulo. '' se não houver.
 */
if (!function_exists('url_anterior')) {
    function url_anterior(): string
    {
        $semEsquema = static fn (string $url): string => rtrim((string) preg_replace('#^https?://#i', '', strtok($url, '?#') ?: ''), '/');
        $base = $semEsquema(base_url()) . '/';
        $atual = $semEsquema(current_url());
        $candidatas = [service('request')->getHeaderLine('Referer'), (string) previous_url()];

        foreach ($candidatas as $url) {
            $limpa = $semEsquema((string) $url);
            if ($url === '' || $limpa === $atual || strpos($limpa . '/', $base) !== 0) {
                continue;
            }
            $rota = trim(substr($limpa, strlen($base)), '/');
            if ($rota === '' || strpos($rota, 'modulos') === 0 || strpos($rota, 'auth') === 0) {
                $inicio = tela_inicial_modulo();
                return $inicio !== '' && $semEsquema(base_url($inicio)) !== $atual ? base_url($inicio) : '';
            }
            return $url;
        }
        return '';
    }
}

if (!function_exists('avisos_acoes_faturamento')) {
    /**
     * Atributos data-aviso-* da .tela das telas com o "Mais ações" do faturamento (Gerenciador de faturamentos e
     * Impressão em lote): sem a permissão o item aparece e o clique mostra o aviso.
     */
    function avisos_acoes_faturamento(): string
    {
        $avisosAcoes = [
            'correios' => '433.20', 'precode' => '433.01', 'transmitir' => '033.20', 'cancelar' => '033.03', 'xml' => '033.20', 'xml-cancelamento' => '033.20', 'email' => '033.20', 'pagar' => '115.01',
            'vendedor-alterar' => '033.06', 'vendedor-excluir' => '033.13', 'chave' => '033.07',
            'imprimir' => '033.02', 'declaracao' => '033.18', 'remessa' => '033.02', 'envio' => '033.02', 'email-faturamento' => '033.20',
            'tributos' => '033.19', 'tributos-espelho' => '033.35', 'gnre-gerar' => '033.34', 'gnre-alterar' => '033.40', 'gnre-transmitir' => '033.37', 'gnre-consultar' => '033.39', 'gnre-imprimir' => '033.38', 'gnre-divergencias' => '710.02', 'impostos-xml' => '033.44', 'exportar-fiscais' => '033.05', 'transmitir-lote' => ['471.02', '033.20'],
        ];
        $atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
        // Etiquetas de faturamento: 112.01 Etiquetas - Faturamentos ou 033.11 Gerenciador > Etiquetas
        if (!has_permission('112.01') && !has_permission('033.11')) $atributosAvisos .= ' ' . bloqueio_permissao('033.11', 'data-aviso-etiquetas');
        return $atributosAvisos;
    }
}
