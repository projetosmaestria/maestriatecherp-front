<?php

/*
 * Permissões do SAX Web (fonte única; app/Common.php inclui este arquivo).
 *
 * Regra das telas: a falta de permissão nunca oculta menu, card, atalho ou botão. O item continua
 * visível e o clique mostra o aviso "Acesso Negado" com o caminho e o código que o supervisor
 * precisa liberar (bloqueio_permissao() + tratamento em templates/admin_template.php). O acesso
 * direto pela URL é barrado no controller com sem_permissao() / aviso_permissao().
 */

/**
 * Verifica se o usuário logado possui uma determinada permissão.
 * @param string $code Código da permissão (ex: '001.01')
 * @return bool
 */
if (!function_exists('has_permission')) {
    function has_permission(string $code): bool
    {
        $user_data = session()->get('user_data');

        // Sem dados de sessão, nega acesso
        if (!$user_data) {
            return false;
        }

        // Supervisor tem acesso total
        if (isset($user_data['supervisor']) && $user_data['supervisor'] === 'S') {
            return true;
        }

        // Verifica se o código está no array de permissões
        $permissoes = $user_data['permissoes'] ?? [];
        return in_array($code, $permissoes, true);
    }
}

/**
 * Grupos de permissão usados pelo SAX Web, com o caminho na tela Permissões de Acesso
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

        return [
            '001' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; Clientes &gt; 001 - Cadastro', 'objeto' => 'clientes'],
            '002' => ['caminho' => 'Aba Venda e Faturamento &gt; Cadastros &gt; 002 - Fornecedores', 'objeto' => 'fornecedores'],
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
            '032' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Faturamento &gt; 032 - Entradas',
                'funcoes' => ['01' => ['lançar notas de entrada', 'Acessar']],
            ],
            '063' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Montagem &gt; 063 - Lotes de montagem',
                'objeto' => 'lotes de montagem',
                'funcoes' => ['07' => ['finalizar lotes de montagem', 'Finalizar lote']],
            ],
            '065' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Supervisor &gt; 065 - Monitoramento de usuários (LOG)',
                'funcoes' => [
                    '01' => ['consultar o log de usuários', 'Acessar'],
                    '03' => ['emitir relatórios do log de usuários', 'Relatórios'],
                ],
            ],
            '341' => [
                'caminho' => 'Aba Venda e Faturamento &gt; Utilitários &gt; Exportação de dados &gt; Gerador de arquivos (personalizado) &gt; 341 - Fornecedores',
                'funcoes' => ['01' => ['exportar dados de fornecedores', 'Acessar']],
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
                ],
            ],
        ];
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
        return 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; ' . $caminho . ' &gt; Marcar ' . $funcao . '</small>';
    }
}

/**
 * Aviso de acesso negado de um código cadastrado em permissoes_grupos() (ex.: '002.03').
 */
if (!function_exists('aviso_permissao')) {
    function aviso_permissao(string $code): string
    {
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

        $atual = current_url();
        $anterior = previous_url();
        return redirect()->to($anterior && rtrim($anterior, '/') !== rtrim($atual, '/') ? $anterior : base_url($voltar));
    }
}
