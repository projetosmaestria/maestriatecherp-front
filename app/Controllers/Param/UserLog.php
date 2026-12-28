<?php

namespace App\Controllers\Param;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros > Log de usuário: todas as alterações feitas pelo Maestria ERP nos cadastros
 * (xlog.log_alteracao, gravado pela API em utils/auditoria.js).
 */
class UserLog extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > 065 - Monitoramento de usuários (LOG)
    private const PERMISSAO_ACESSAR = '065.01';
    private const PERMISSAO_RELATORIOS = '065.03';

    // Cadastros auditados: nome exibido e tela do registro. Inclua aqui cada nova tela que gravar log.
    public const CADASTROS = [
        'cad_forn'   => ['nome' => 'Fornecedores', 'tela' => 'general/providers/view/'],
        // Vendas > Utilitários > Pesagem (Balança): abre a lista com a prévia do ticket
        'cad_pesagem' => ['nome' => 'Pesagem (Balança)', 'tela' => 'general/weighing#'],
        // Parâmetros e Configurações > Novidades (modal ao entrar no módulo)
        'novidade' => ['nome' => 'Novidades', 'tela' => 'param/novidades/view/'],
        // Parametrização da avaliação de fornecedores (listas gravadas inteiras: o código do registro é 0 e é ignorado)
        'fornecedor_avaliacao_categoria' => ['nome' => 'Avaliação de fornecedores: categorias', 'tela' => 'purchase/supplier_rating_settings#'],
        'fornecedor_avaliacao_faixa' => ['nome' => 'Avaliação de fornecedores: faixas, penalidades e classes', 'tela' => 'purchase/supplier_rating_settings#'],
        'fornecedor_avaliacao_documento' => ['nome' => 'Avaliação de fornecedores: documentos da homologação', 'tela' => 'purchase/supplier_rating_settings#'],
        'fornecedor_ocorrencia' => ['nome' => 'Ocorrências de fornecedor', 'tela' => 'purchase/supplier_occurrences/view/'],
        // Vendas > Ocorrências de entrega (arquivo OCOREN das transportadoras: sales/delivery_occurrences)
        'arquivo_ocoren' => ['nome' => 'Ocorrências de entrega: arquivos OCOREN importados', 'tela' => 'sales/delivery_occurrences?arquivo='],
        'ocorrencia_entrega' => ['nome' => 'Ocorrências de entrega: vínculo e reprocessamento', 'tela' => 'sales/delivery_occurrences?ocorrencia='],
        'ocorrencia_entrega_codigo' => ['nome' => 'Ocorrências de entrega: códigos (efeito e avisos)', 'tela' => 'sales/delivery_occurrences#'],
        'codigo_rastreamento' => ['nome' => 'Rastreio da nota (coleta, entrega e previsão)', 'tela' => 'sales/delivery_occurrences?rastreio='],
        'fornecedor_homologacao' => ['nome' => 'Homologação do fornecedor', 'tela' => 'purchase/supplier_rating?homologacao='],
        'fornecedor_documento' => ['nome' => 'Documentos do fornecedor (homologação)', 'tela' => 'purchase/supplier_rating#'],
        'fornecedor_avaliacao_nota' => ['nome' => 'Notas do fornecedor no pedido de compra', 'tela' => 'purchase/purchase_orders/view/'],
        'fornecedor_avaliacao_item' => ['nome' => 'Justificativa de atraso do recebimento', 'tela' => 'purchase/purchase_orders/view/'],
        'cad_status' => ['nome' => 'Status', 'tela' => 'general/status/view/'],
        // CRM > Cadastros do CRM
        'crm_midias' => ['nome' => 'Mídias do CRM', 'tela' => 'crm/midias/view/'],
        'crm_campanhas' => ['nome' => 'Campanhas do CRM', 'tela' => 'crm/campanhas/view/'],
        'crm_eventos' => ['nome' => 'Eventos do CRM', 'tela' => 'crm/eventos/view/'],
        'crm_estrategia' => ['nome' => 'Estratégias do CRM', 'tela' => 'crm/estrategias/view/'],
        'status_oportunidade_crm' => ['nome' => 'Status de oportunidades', 'tela' => 'crm/status_oportunidades/view/'],
        // Concorrentes do CRM: sem tela própria (cadastrados pela aba Concorrentes da oportunidade)
        'crm_concorrente' => ['nome' => 'Concorrentes do CRM', 'tela' => ''],
        'crm_oportunidade' => ['nome' => 'Oportunidades do CRM', 'tela' => 'crm/oportunidades/view/'],
        'crm_lead' => ['nome' => 'Leads do CRM', 'tela' => 'crm/leads/view/'],
        // BI > Planejamento estratégico > Metas e indicadores (o registro é "<empresa>:<indicador>": a tela abre nele)
        'pe_indicador' => ['nome' => 'Planejamento estratégico: indicadores e responsáveis', 'tela' => 'bi/planejamento_estrategico/metas?registro='],
        'pe_meta' => ['nome' => 'Planejamento estratégico: metas dos indicadores', 'tela' => 'bi/planejamento_estrategico/metas?registro='],
        'pe_influencia' => ['nome' => 'Planejamento estratégico: pesos de influência', 'tela' => 'bi/planejamento_estrategico/metas?registro='],
        'etiqueta_modelo' => ['nome' => 'Modelos de etiqueta', 'tela' => 'param/label_models/view/'],
        'documento_modelo' => ['nome' => 'Modelos de documentos', 'tela' => 'param/document_models/view/'],
        // Um único registro (a matriz inteira): o link abre a tela, sem o código
        'movimento_status_ordem_servico' => ['nome' => 'Status da ordem de serviço', 'tela' => 'general/os_status_flow?'],
        'tipos_pedidos' => ['nome' => 'Tipos de pedido', 'tela' => 'general/order_types/view/'],
        'departamento' => ['nome' => 'Departamentos', 'tela' => 'purchase/departaments/view/'],
        'setores' => ['nome' => 'Setores de estoque', 'tela' => 'purchase/sectors/view/'],
        'lotes_series' => ['nome' => 'Lotes e séries', 'tela' => 'purchase/lot_series?abrir='],
        'corretor_lotes' => ['nome' => 'Corretor de lotes/séries', 'tela' => 'purchase/lot_corrector?produto='],
        'ace_hist' => ['nome' => 'Acertos de estoque', 'tela' => 'purchase/stock_adjustments/view/'],
        'mvto_saldos' => ['nome' => 'Acertos MPT', 'tela' => 'purchase/mpt_adjustments/view/'],
        'balancos' => ['nome' => 'Balanços', 'tela' => 'purchase/inventory_counts/view/'],
        'corretor_estoque' => ['nome' => 'Corretor de estoque', 'tela' => 'purchase/stock_corrector/view/'],
        // Requisições (Q) e transferências entre setores (T) na mesma tabela: o link abre a tela pelo tipo gravado
        'movinterno' => ['nome' => 'Requisições e transferências entre setores', 'tela' => 'purchase/stock_requisitions/abrir/'],
        'centro_custo' => ['nome' => 'Centros de custo', 'tela' => 'financial/costs_center/view/'],
        'projeto' => ['nome' => 'Projetos', 'tela' => 'financial/projects/view/'],
        'projeto_atividades' => ['nome' => 'Atividades do projeto', 'tela' => 'financial/project_activities/view/'],
        'projeto_tarefa' => ['nome' => 'Tarefas de projeto', 'tela' => 'project/tasks/view/'],
        'projeto_apontamento' => ['nome' => 'Apontamento de horas', 'tela' => ''],
        'projeto_periodo_fechado' => ['nome' => 'Períodos do apontamento de horas', 'tela' => ''],
        'colaborador_custo_hora' => ['nome' => 'Custo/hora da equipe', 'tela' => 'project/hourly_cost/view/'],
        'colaborador_jornada' => ['nome' => 'Capacidade da equipe (jornada)', 'tela' => 'project/capacity/view/'],
        'colaborador_ausencia' => ['nome' => 'Ausências da equipe', 'tela' => ''],
        'projeto_linha_base' => ['nome' => 'Linha de base do projeto', 'tela' => 'project/schedule?projeto='],
        'indice_financeiro' => ['nome' => 'Índices financeiros', 'tela' => 'financial/financial_indexes/view/'],
        'despesas_viagem' => ['nome' => 'Despesas de viagem', 'tela' => 'financial/travel_expenses/view/'],
        'sistema_folha' => ['nome' => 'Sistemas de folha', 'tela' => 'financial/payroll_systems/view/'],
        'cad_venc_desc' => ['nome' => 'Vencimentos/descontos', 'tela' => 'financial/payroll_items/view/'],
        'feriado' => ['nome' => 'Feriados', 'tela' => 'financial/holidays/view/'],
        'cotacao_sucata' => ['nome' => 'Cotações de sucata', 'tela' => 'financial/scrap_quotes/view/'],
        'ct_cartao_bandeira' => ['nome' => 'Bandeiras de cartão', 'tela' => 'financial/card_brands/view/'],
        'configuracao_modelo_email' => ['nome' => 'Modelos de e-mail', 'tela' => 'general/sales_management/modelos?abrir='],
        'configuracao_carta_cobranca' => ['nome' => 'Modelos de carta de cobrança', 'tela' => 'financial/collection_letters/view/'],
        'ct_cartao_rede' => ['nome' => 'Redes de cartão', 'tela' => 'financial/card_brands?redes='],
        'alcada_nivel' => ['nome' => 'Alçadas: níveis', 'tela' => 'financial/approval_levels?aba=niveis&abrir='],
        'alcada_regra' => ['nome' => 'Alçadas: regras', 'tela' => 'financial/approval_levels?aba=regras&abrir='],
        'alcada_aprovador' => ['nome' => 'Alçadas: aprovadores', 'tela' => 'financial/approval_levels?aba=aprovadores&abrir='],
        'alcada_substituto' => ['nome' => 'Alçadas: substitutos', 'tela' => 'financial/approval_levels?aba=substitutos&abrir='],
        'motivo_reprovacao' => ['nome' => 'Alçadas: motivos de reprovação', 'tela' => 'financial/approval_levels?aba=motivos&abrir='],
        // Conciliação marketplace (Mercado Livre): conta, parâmetros por tipo, arquivo importado, lotes (baixa, avulso, estorno) e decisões por venda
        'marketplace_conta' => ['nome' => 'Conciliação marketplace: contas', 'tela' => 'financial/marketplace_reconciliation?'],
        'marketplace_parametro' => ['nome' => 'Conciliação marketplace: parâmetros da conta', 'tela' => 'financial/marketplace_reconciliation?'],
        'marketplace_arquivo' => ['nome' => 'Conciliação marketplace: relatórios importados', 'tela' => 'financial/marketplace_reconciliation?'],
        'conciliacao_financeiro_marketplace' => ['nome' => 'Conciliação marketplace: lotes', 'tela' => 'financial/marketplace_reconciliation?'],
        'marketplace_movimento' => ['nome' => 'Conciliação marketplace: decisões por venda', 'tela' => 'financial/marketplace_reconciliation?'],
        'cred_clie' => ['nome' => 'Créditos de clientes', 'tela' => 'financial/client_credits/view/'],
        'cred_forn' => ['nome' => 'Créditos de fornecedores', 'tela' => 'financial/provider_credits/view/'],
        // Financeiro > Cartões corporativos
        'cartao_corporativo' => ['nome' => 'Cartões corporativos', 'tela' => 'financial/corporate_cards/view/'],
        'cartao_compra' => ['nome' => 'Compras no cartão corporativo', 'tela' => 'financial/corporate_card_purchases/view/'],
        'cartao_fatura' => ['nome' => 'Faturas do cartão corporativo', 'tela' => 'financial/corporate_card_invoices/view/'],
        'tip_rece' => ['nome' => 'Tipos de pagamento/recebimento', 'tela' => 'financial/receipt_type/view/'],
        'grupo_usuario' => ['nome' => 'Grupos de usuários', 'tela' => 'general/user_groups/view/'],
        'cad_motorista' => ['nome' => 'Motoristas', 'tela' => 'general/drivers/view/'],
        // Endereçamento (Compras > Estoque): produtos do endereço gravam com o código do endereço; a reposição, com o do pedido
        'enderecamento' => ['nome' => 'Endereços', 'tela' => 'purchase/addressing/view/'],
        'enderecamento_area' => ['nome' => 'Áreas de endereçamento', 'tela' => 'purchase/addressing_area/view/'],
        'enderecamento_setor' => ['nome' => 'Setores de endereçamento', 'tela' => 'purchase/addressing_sector/view/'],
        'vinculo_prod_enderecamento' => ['nome' => 'Produtos do endereço', 'tela' => 'purchase/addressing/view/'],
        'vinculo_prod_ender_requisicao' => ['nome' => 'Reposição do endereço', 'tela' => 'purchase/addressing#'],
        'cad_marc' => ['nome' => 'Marcas de veículos', 'tela' => 'general/vehicles_brands/view/'],
        'cad_mode' => ['nome' => 'Modelos de veículos', 'tela' => 'general/vehicles_models/view/'],
        'cad_veic' => ['nome' => 'Veículos', 'tela' => 'general/vehicles/view/'],
        'transacoes' => ['nome' => 'Transações', 'tela' => 'general/transactions/view/'],
        'cad_cte' => ['nome' => 'CT-e', 'tela' => 'general/cte_consultation/view/'],
        'cad_mdfe' => ['nome' => 'MDF-e', 'tela' => 'sales/mdfe/view/'],
        'series' => ['nome' => 'Séries', 'tela' => 'general/series/view/'],
        'seguradora' => ['nome' => 'Seguradoras', 'tela' => 'general/insurers/view/'],
        'comp_outras_desp' => ['nome' => 'Composição de outras despesas', 'tela' => 'general/other_expenses/view/'],
        'centro_distribuicao' => ['nome' => 'Centros de distribuição', 'tela' => 'general/distribution_centers/view/'],
        'regras_issqn' => ['nome' => 'Regras de ISS', 'tela' => 'general/iss_rules/view/'],
        'regras_fcp' => ['nome' => 'Regras de FCP', 'tela' => 'general/fcp_rules/view/'],
        'regras_ipi_ii' => ['nome' => 'Regras de IPI e II', 'tela' => 'general/ipi_rules/view/'],
        'regras_cofins' => ['nome' => 'Regras de Cofins, PIS/Pasep e CSLL', 'tela' => 'general/cofins_rules/view/'],
        'regras_icms' => ['nome' => 'Regras de ICMS', 'tela' => 'general/icms_rules/view/'],
        'lista_servicos' => ['nome' => 'Itens da lista de serviços', 'tela' => 'general/service_list_items/view/'],
        'lista_servicos_nbs' => ['nome' => 'Itens da NBS', 'tela' => 'general/nbs_items/view/'],
        'lotes_ped' => ['nome' => 'Lotes de pedidos de venda', 'tela' => 'general/order_lots/view/'],
        'ordens_fatur' => ['nome' => 'Ordens de faturamento', 'tela' => 'general/billing_orders/view/'],
        'regra_icms_cte' => ['nome' => 'Regras de ICMS do CT-e', 'tela' => 'general/cte_icms_rules/view/'],
        'regra_pis_cofins_cte' => ['nome' => 'Regras de PIS/COFINS do CT-e', 'tela' => 'general/cte_pis_cofins_rules/view/'],
        'regras_cfop' => ['nome' => 'Regras de CFOP', 'tela' => 'general/cfop_rules/view/'],
        'regras_contribprev' => ['nome' => 'Regras de contribuição previdenciária', 'tela' => 'general/social_security_rules/view/'],
        'regra_ibscbs' => ['nome' => 'Regras de IBS e CBS', 'tela' => 'general/ibs_cbs_rules/view/'],
        'cad_tipoveiculo' => ['nome' => 'Tipos de veículo', 'tela' => 'general/vehicle_types/view/'],
        'tagliari_planilha' => ['nome' => 'Emplacamentos', 'tela' => 'general/TagliariSheets/view/'],
        'tagliari_planilha_importacao' => ['nome' => 'Importações de emplacamentos', 'tela' => 'general/TagliariSheets?mes='],
        // Editora > Cadastro
        'editora_tipoperiodico' => ['nome' => 'Tipos de periódico', 'tela' => 'general/periodical_types/view/'],
        'editora_periodicidade' => ['nome' => 'Periodicidades', 'tela' => 'general/periodicities/view/'],
        'editora_periodico' => ['nome' => 'Periódicos', 'tela' => 'general/periodicals/view/'],
        'editora_midias' => ['nome' => 'Mídias', 'tela' => 'general/periodical_media/view/'],
        // Editora > Direitos autorais e Parâmetros
        'direitosautorais_ordem' => ['nome' => 'Apurações de direitos autorais', 'tela' => 'editora/copyright_calculations?abrir='],
        'direitosautorais_comissao' => ['nome' => 'Comissões de direitos autorais', 'tela' => 'editora/copyright_commissions?abrir='],
        'direitosautorais_lotecomissao' => ['nome' => 'Lotes de comissões de direitos autorais', 'tela' => 'editora/copyright_commissions?lote='],
        'editora_parametros' => ['nome' => 'Parâmetros gerais da Editora', 'tela' => 'editora/parameters?filial='],
        'regras_liberacao' => ['nome' => 'Exceções de bloqueio de vendas', 'tela' => 'general/sale_block_exceptions/view/'],
        // Parâmetros de bloqueio de vendas (um registro só: o código é ignorado)
        'bloq_venda' => ['nome' => 'Parâmetros de bloqueio de vendas', 'tela' => 'general/sale_block_parameters#'],
        'metas' => ['nome' => 'Metas de vendas', 'tela' => 'general/sales_goals/view/'],
        'cad_anp' => ['nome' => 'Tabela ANP', 'tela' => 'general/anp_table/view/'],
        'cad_cest' => ['nome' => 'Tabela CEST', 'tela' => 'general/cest_table/view/'],
        'tipos_serv' => ['nome' => 'Tipos de serviços', 'tela' => 'general/service_types/view/'],
        'cad_clie' => ['nome' => 'Clientes', 'tela' => 'general/clients/view/'],
        'cad_vend' => ['nome' => 'Colaboradores', 'tela' => 'general/collaborators/view/'],
        // PPCP > Cadastros auxiliares (App\Controllers\Ppcp\Cadastros)
        'celulas_trab' => ['nome' => 'Células de trabalho', 'tela' => 'ppcp/cadastros/celulas/view/'],
        'maquinas' => ['nome' => 'Máquinas', 'tela' => 'ppcp/cadastros/maquinas/view/'],
        'recursos' => ['nome' => 'Recursos da produção', 'tela' => 'ppcp/cadastros/recursos/view/'],
        'ferramentas' => ['nome' => 'Ferramentas', 'tela' => 'ppcp/cadastros/ferramentas/view/'],
        'conjunto' => ['nome' => 'Conjuntos de ferramentas', 'tela' => 'ppcp/cadastros/conjuntos/view/'],
        'motivo_perda' => ['nome' => 'Motivos de perda', 'tela' => 'ppcp/cadastros/motivos_perda/view/'],
        'operadores' => ['nome' => 'Operadores', 'tela' => 'ppcp/cadastros/operadores/view/'],
        'horario' => ['nome' => 'Horários de trabalho', 'tela' => 'ppcp/cadastros/horarios/view/'],
        // Pedagogia > Cursos e Disciplinas
        'curso' => ['nome' => 'Cursos', 'tela' => 'pedagogia/cadastros/cursos/view/'],
        'pacote' => ['nome' => 'Pacotes', 'tela' => 'pedagogia/cadastros/pacotes/view/'],
        'pacote_sub' => ['nome' => 'Sub-pacotes', 'tela' => 'pedagogia/cadastros/sub_pacotes/view/'],
        'disciplina' => ['nome' => 'Disciplinas', 'tela' => 'pedagogia/cadastros/disciplinas/view/'],
        'sala' => ['nome' => 'Salas de aula', 'tela' => 'pedagogia/cadastros/salas/view/'],
        'turma' => ['nome' => 'Turmas', 'tela' => 'pedagogia/cadastros/turmas/view/'],
        'pauta' => ['nome' => 'Pautas de chamada', 'tela' => 'pedagogia/pautas/chamada/'],
        'pauta_aula' => ['nome' => 'Aluno x presença', 'tela' => 'pedagogia/cadastros/presencas/view/'],
        'pauta_aula_reposicao' => ['nome' => 'Reposições de aulas', 'tela' => 'pedagogia/cadastros/reposicoes/view/'],
        'avaliacoes' => ['nome' => 'Avaliações', 'tela' => 'pedagogia/cadastros/avaliacoes/view/'],
        'contrato_turma' => ['nome' => 'Transferências entre turmas', 'tela' => 'pedagogia/cadastros/transferencias/view/'],
        'extra_classe' => ['nome' => 'Atividades extra classe', 'tela' => 'pedagogia/cadastros/extra_classes/view/'],
        'extra_classe_matricula' => ['nome' => 'Matrículas em atividades extra classe', 'tela' => 'pedagogia/cadastros/extra_matriculas/view/'],
        // Parâmetros > Parâmetros do sistema (o código do registro é ignorado: a tela é uma só)
        'parametros' => ['nome' => 'Parâmetros do sistema', 'tela' => 'param/parameters#'],
        'empresas' => ['nome' => 'Empresas', 'tela' => 'param/companies/view/'],
        // O código do registro é a empresa
        'empresas_grupos' => ['nome' => 'Grupos de produtos por empresa', 'tela' => 'param/company_groups?filial='],
        'empresas_declaracao' => ['nome' => 'Declaração de CSLL e PIS/Pasep', 'tela' => 'param/declaration_text?filial='],
        'empresas_recibo' => ['nome' => 'Configuração do recibo', 'tela' => 'param/receipt_text?filial='],
        'empresas_termo' => ['nome' => 'Termo dos livros fiscais', 'tela' => 'param/fiscal_term_text?filial='],
        'empresas_holerite' => ['nome' => 'Configuração do holerite', 'tela' => 'param/payslip_text?filial='],
        'assistente_conexao' => ['nome' => 'Assistentes conectados', 'tela' => 'param/assistentes#'],
        'ibpt' => ['nome' => 'Tabela IBPT', 'tela' => 'param/ibpt#'],
        'parametros_indice' => ['nome' => 'Índice dos produtos indexados', 'tela' => 'param/product_index#'],
        'configuracao_notificacao_tarefa' => ['nome' => 'Notificação de tarefas', 'tela' => 'param/task_notifications?abrir='],
        // Ações do supervisor (o código do registro é 0 e é ignorado)
        'empresa_acesso' => ['nome' => 'Usuários logados: acessos limpos', 'tela' => 'param/logged_users#'],
        'conexoes_banco' => ['nome' => 'Usuários logados: conexões encerradas', 'tela' => 'param/logged_users#'],
        'tabelas_espelho' => ['nome' => 'Tabelas espelho', 'tela' => 'param/mirror_tables#'],
        'redes_grupos' => ['nome' => 'Redes e grupos', 'tela' => 'general/group_mesh/view/'],
        'cad_ativ' => ['nome' => 'Atividades e profissões', 'tela' => 'general/activities/view/'],
        'regioes' => ['nome' => 'Regiões', 'tela' => 'general/regions/view/'],
        'subregioes' => ['nome' => 'Sub-regiões', 'tela' => 'general/subregions/view/'],
        'cad_pmar' => ['nome' => 'Marcas de produtos', 'tela' => 'general/brands/view/'],
        'cad_pgru' => ['nome' => 'Grupos de produtos', 'tela' => 'general/groups/view/'],
        'subgrupos' => ['nome' => 'Subgrupos de produtos', 'tela' => 'general/subgroups/view/'],
        'cad_categ' => ['nome' => 'Categorias de produtos', 'tela' => 'general/categories/view/'],
        'cad_unid' => ['nome' => 'Unidades de medida', 'tela' => 'general/unit_measurement/view/'],
        'ambientes' => ['nome' => 'Ambientes', 'tela' => 'general/environments/view/'],
        'garantia' => ['nome' => 'Garantias', 'tela' => 'general/warranties/view/'],
        'cad_sgru' => ['nome' => 'Grupos de serviços', 'tela' => 'general/service_groups/view/'],
        // Cadastro de serviços (gravado pela API /servico e pelo "Cadastrar serviço" da solicitação); sem tela de cadastro no Maestria ERP
        'cad_serv' => ['nome' => 'Serviços', 'tela' => 'general/services/view/'],
        'box_tipoadmin' => ['nome' => 'Tipos de administração (Imobiliária)', 'tela' => 'realty/administration_types/view/'],
        'ramos' => ['nome' => 'Ramos de atividade (Imobiliária)', 'tela' => 'realty/activity_branches/view/'],
        'especialidades' => ['nome' => 'Especialidades (Editora)', 'tela' => 'editora/specialties/view/'],
        'contabil_competencia' => ['nome' => 'Competências (Contábil)', 'tela' => 'accounting/competences/view/'],
        'contabil_publicidade' => ['nome' => 'Planejamento e realização em publicidade (por empresa)', 'tela' => 'accounting/advertising_fund?filial='],
        'contabil_lote' => ['nome' => 'Lotes de lançamentos (Contábil)', 'tela' => 'accounting/lots/view/'],
        'contabil_lote_mvto' => ['nome' => 'Lançamentos contábeis (Contábil)', 'tela' => 'accounting/entries/view/'],
        'relatorio_personalizado' => ['nome' => 'Meus relatórios', 'tela' => 'general/custom_reports/view/'],
        'contabil_lote_exportacao' => ['nome' => 'Exportação para o Cordilheira (Contábil e Escrita)', 'tela' => 'accounting/cordilheira/view/'],
        'contabil_historico' => ['nome' => 'Histórico contábil (Contábil)', 'tela' => 'accounting/histories/view/'],
        'resumo_contabil' => ['nome' => 'Blocos do resumo do balancete (Contábil)', 'tela' => 'accounting/trial_balance_blocks/'],
        'contabil_demonstrativo_linha' => ['nome' => 'Linhas do demonstrativo anual (Contábil)', 'tela' => 'accounting/annual_statement_lines/'],
        'contabil_dre_linha' => ['nome' => 'Linhas do DRE contábil', 'tela' => 'accounting/income_statement_lines/'],
        'inventarios' => ['nome' => 'Inventários (Contábil e Escrita)', 'tela' => 'accounting/inventories/view/'],
        'correcao_inventario_sped' => ['nome' => 'Correções do inventário SPED (Contábil e Escrita)', 'tela' => 'accounting/inventory_corrections/view/'],
        'cad_nf_espelho' => ['nome' => 'Espelho fiscal (Contábil e Escrita)', 'tela' => ''],
        // SPED Fiscal: a geração abre na listagem (prévia lateral), sem tela de registro
        'sped_geracao' => ['nome' => 'SPED Fiscal (Contábil e Escrita)', 'tela' => ''],
        'sped_contrib_geracao' => ['nome' => 'SPED PIS/COFINS (Contábil e Escrita)', 'tela' => ''],
        'sped_contrib_lancamento' => ['nome' => 'Lançamento do SPED PIS/COFINS (Contábil e Escrita)', 'tela' => 'accounting/sped_contributions_entries/view/'],
        'sped_contrib_conta' => ['nome' => 'Contas do SPED PIS/COFINS (Contábil e Escrita)', 'tela' => ''],
        'sped_contrib_natureza_receita' => ['nome' => 'Naturezas da receita do SPED PIS/COFINS (Contábil e Escrita)', 'tela' => ''],
        'sped_contrib_credito' => ['nome' => 'Saldo inicial do SPED PIS/COFINS (Contábil e Escrita)', 'tela' => ''],
        'sped_contrib_estoque' => ['nome' => 'Estoque de abertura da CBS (Contábil e Escrita)', 'tela' => ''],
        'contador_guia' => ['nome' => 'Guia de imposto (Contábil e Escrita)', 'tela' => 'accounting/tax_guides/view/'],
        'contador_pendencia' => ['nome' => 'Pendência com o contador (Contábil e Escrita)', 'tela' => 'accounting/accountant_requests/view/'],
        'contador_documento' => ['nome' => 'Documento com o contador (Contábil e Escrita)', 'tela' => 'accounting/accountant_documents/view/'],
        'prod_ciap' => ['nome' => 'Bem do CIAP (Contábil e Escrita)', 'tela' => 'accounting/ciap/view/'],
        'sped_estoque_apuracao' => ['nome' => 'Estoque do bloco K (Contábil e Escrita)', 'tela' => 'accounting/estoque_sped/view/'],
        'ressarcimento_st_apuracao' => ['nome' => 'Ressarcimento de ST (Contábil e Escrita)', 'tela' => 'accounting/ressarcimento_st/view/'],
        'ressarcimento_st_entrada' => ['nome' => 'Compra com ST do ressarcimento (Contábil e Escrita)', 'tela' => ''],
        'fiscal_fechamento' => ['nome' => 'Fechamento do mês fiscal (Contábil e Escrita)', 'tela' => ''],
        'sped_icms_rs' => ['nome' => 'Importação e antecipação do RS (Contábil e Escrita)', 'tela' => 'accounting/icms_rs/view/'],
        'sped_fiscal_creditos' => ['nome' => 'Regra de crédito do SPED Fiscal (Contábil e Escrita)', 'tela' => 'accounting/sped_credits/view/'],
        'sped_ajuste_beneficio' => ['nome' => 'Indicador de benefício do SPED Fiscal (Contábil e Escrita)', 'tela' => 'accounting/sped_benefits/view/'],
        'tabela_irpf' => ['nome' => 'Tabela do imposto de renda - pessoa física (Imobiliária)', 'tela' => 'realty/income_tax_tables/view/'],
        'tabela_reducao' => ['nome' => 'Tabela de isenção e redução do IR (Imobiliária)', 'tela' => 'realty/income_tax_reductions/view/'],
        'boxes' => ['nome' => 'Imóveis (Imobiliária)', 'tela' => 'realty/properties/view/'],
        'contrato_adm' => ['nome' => 'Contratos de administração (Imobiliária)', 'tela' => 'realty/administration_contracts/view/'],
        'contrato_adm_extras' => ['nome' => 'Lançamentos extras do proprietário (Imobiliária)', 'tela' => 'realty/administration_extras/view/'],
        'locacoes' => ['nome' => 'Contratos de locação (Imobiliária)', 'tela' => 'realty/leases/view/'],
        'locacao_extras' => ['nome' => 'Lançamentos extras da locação (Imobiliária)', 'tela' => 'realty/lease_extras/view/'],
        'locacao_auditoria' => ['nome' => 'Histórico de locações (Imobiliária)', 'tela' => 'realty/lease_history/view/'],
        'shp_locacoes' => ['nome' => 'Locações (Shopping)', 'tela' => 'realty/shopping_leases/view/'],
        'shp_extras' => ['nome' => 'Extras (Shopping)', 'tela' => 'realty/shopping_extras/view/'],
        'shp_ordens_fatur' => ['nome' => 'Ordens de faturamento (Shopping)', 'tela' => 'realty/shopping_billing_orders/view/'],
        'shp_ordens_chamadacap' => ['nome' => 'Ordens de chamada de capital (Shopping)', 'tela' => 'realty/shopping_capital_calls/view/'],
        'locacao_faturloja' => ['nome' => 'Faturamento de loja (Imobiliária)', 'tela' => 'realty/store_billings/view/'],
        // Código do registro = a empresa (filial); a tela abre na empresa escolhida
        'contabil_param_imobiliaria' => ['nome' => 'Parâmetros gerais da Imobiliária (por empresa)', 'tela' => 'realty/general_parameters?filial='],
        'ordens_locacao_parcelas' => ['nome' => 'Ordens de aluguel (Imobiliária)', 'tela' => 'realty/lease_orders/view/'],
        'ordens_contrato_adm' => ['nome' => 'Ordens de repasse (Imobiliária)', 'tela' => 'realty/transfer_orders/view/'],
        'contrato_adm_ct_pagar' => ['nome' => 'Recibos do proprietário (Imobiliária)', 'tela' => null],
        'ordem_repasse_personalizado' => ['nome' => 'Repasse personalizado (Imobiliária)', 'tela' => 'realty/custom_transfers/view/'],
        'ordens_irpf' => ['nome' => 'Ordens IRPF (Imobiliária)', 'tela' => 'realty/income_tax_orders/view/'],
        'mvto_irpf_cnpj' => ['nome' => 'Consulta Dimob (Imobiliária)', 'tela' => 'realty/dimob/view/'],
        'reajuste_aluguel' => ['nome' => 'Reajuste anual de aluguel (Imobiliária)', 'tela' => 'realty/rent_adjustments/view/'],
        'niveis' => ['nome' => 'Níveis de margem', 'tela' => 'purchase/margin_levels/view/'],
        'comp_margem' => ['nome' => 'Margens adicionais', 'tela' => 'purchase/additional_margins/view/'],
        'tab_precos' => ['nome' => 'Tabelas de preços', 'tela' => 'purchase/price_tables/view/'],
        'cad_prod' => ['nome' => 'Produtos', 'tela' => 'general/products/view/'],
        'cad_padr' => ['nome' => 'Padronizados', 'tela' => 'general/standard_kits/view/'],
        'modelo_produto' => ['nome' => 'Modelos de produto', 'tela' => 'general/product_models/view/'],
        'imagem' => ['nome' => 'Etiquetas do produto', 'tela' => 'general/product_labels/view/'],
        'tipos_os' => ['nome' => 'Tipos de OS', 'tela' => 'general/os_types/view/'],
        'municipios' => ['nome' => 'Localidades', 'tela' => 'general/localities/view/'],
        'classificacao_produto' => ['nome' => 'Classificação de produtos', 'tela' => 'general/product_classifications/view/'],
        'caracteristicas' => ['nome' => 'Características de produtos', 'tela' => 'general/characteristics/view/'],
        // Documentos fiscais recebidos: manifestações e XML completo (registro = nfe_destinadas.ID) e a configuração por empresa
        'nfe_destinadas' => ['nome' => 'Documentos fiscais recebidos', 'tela' => 'sales/received_documents#'],
        'dfe_configuracao' => ['nome' => 'Configuração dos documentos fiscais recebidos', 'tela' => 'sales/received_documents/configuracao?empresa='],
        // Notas de débito de antecipações: pendência criada pela antecipação, emissão, dispensa e cancelamento (registro = ID)
        'nota_debito_antecipacao' => ['nome' => 'Notas de débito de antecipações', 'tela' => 'sales/nota_debito_antecipacao?id='],
        // Créditos de CBS/IBS: marcação "sem direito" (registro = ID do documento) e a credencial da Receita por raiz de CNPJ
        'credito_ibscbs_documento' => ['nome' => 'Créditos de CBS/IBS', 'tela' => 'accounting/ibs_cbs_credits#'],
        'credito_ibscbs_configuracao' => ['nome' => 'Credencial da Receita (CBS)', 'tela' => 'accounting/ibs_cbs_credits/configuracao?base='],
        'debito_cbs_documento' => ['nome' => 'Débitos de CBS', 'tela' => 'accounting/cbs_debits#'],
        'cbs_darf' => ['nome' => 'DARF da CBS', 'tela' => 'accounting/cbs_debits#'],
        'cbs_pagamento' => ['nome' => 'Pagamentos de CBS', 'tela' => 'accounting/cbs_payments#'],
        'regras_comis' => ['nome' => 'Regras de comissão', 'tela' => 'general/commission_rules/view/'],
        'regras_desconto' => ['nome' => 'Regras de desconto', 'tela' => 'general/discount_rules/view/'],
        'obs_prod' => ['nome' => 'Histórico (observações) do produto', 'tela' => 'general/products/view/'],
        'producoes' => ['nome' => 'Ordens de produção', 'tela' => 'ppcp/production_orders/view/'],
        'cad_lote' => ['nome' => 'Lotes de montagem', 'tela' => 'purchase/assembly_batch/view/'],
        'operacoes' => ['nome' => 'Roteiros de produção', 'tela' => 'ppcp/routings/view/'],
        // PPCP > Ajuste de empenho (API services/ppcp/ajuste_empenho.js): o registro do log é o código da OP
        'ajuste_empenho' => ['nome' => 'Ajuste de empenho (componentes da OP)', 'tela' => 'ppcp/production_orders/empenho/'],
        'apon_perda' => ['nome' => 'Perdas da ordem de produção', 'tela' => 'ppcp/production_orders/empenho/'],
        // PPCP > Retrabalhos (API controllers/ppcp/retrabalho.js e retrabalho_classificacao.js)
        'retrabalho' => ['nome' => 'Retrabalhos', 'tela' => 'ppcp/reworks/view/'],
        'retrabalho_classificacao' => ['nome' => 'Classificações de retrabalho', 'tela' => 'ppcp/reworks#'],
        // O registro do log é a despesa (não o retrabalho): sem link direto para a tela
        'retrabalho_despesa' => ['nome' => 'Despesas do retrabalho', 'tela' => 'ppcp/reworks#'],
        // PPCP > Operações/Apontamentos (API services/ppcp/apontamento.js): o registro do log é a operação da OP
        // (apontamento.ID_REGISTRO) e, nas tabelas filhas, o ID da entrada, do apontamento ou da pausa
        'apontamento' => ['nome' => 'Operações da produção (apontamento)', 'tela' => 'ppcp/operations_panel#'],
        'apontamento_detalhe' => ['nome' => 'Apontamentos de produção', 'tela' => 'ppcp/operations_panel#'],
        'apontamento_entrada' => ['nome' => 'Entradas nas operações da produção', 'tela' => 'ppcp/operations_panel#'],
        'apontamento_parada' => ['nome' => 'Pausas das operações da produção', 'tela' => 'ppcp/operations_panel#'],
        'grades' => ['nome' => 'Grades de produtos', 'tela' => 'general/grades/view/'],
        'carac_grade' => ['nome' => 'Características de grade', 'tela' => 'general/grade_characteristics/view/'],
        'caixa_carrinho' => ['nome' => 'Caixas / carrinhos', 'tela' => 'general/boxes/view/'],
        'caixa_padrao' => ['nome' => 'Caixas padronizadas', 'tela' => 'general/standard_boxes/view/'],
        'bancos' => ['nome' => 'Bancos', 'tela' => 'financial/banks/view/'],
        'ct_mvto' => ['nome' => 'Contas movimento', 'tela' => 'financial/movement_accounts/view/'],
        'che_emit' => ['nome' => 'Cheques emitidos', 'tela' => 'financial/issued_checks/view/'],
        'cheques' => ['nome' => 'Cheques recebidos', 'tela' => 'financial/received_checks/view/'],
        'depositos' => ['nome' => 'Depósitos de cheques', 'tela' => 'financial/check_deposits/view/'],
        'cenarios' => ['nome' => 'Cenários', 'tela' => 'financial/scenarios/view/'],
        'desc_cheques' => ['nome' => 'Descontos de cheques', 'tela' => 'financial/check_discounts/view/'],
        'ct_receb_linkpagamento' => ['nome' => 'Links de pagamento', 'tela' => 'financial/payment_links?link='],
        'desc_duplic' => ['nome' => 'Descontos de duplicatas', 'tela' => 'financial/bill_discounts/view/'],
        'plano_financeiro' => ['nome' => 'Plano financeiro', 'tela' => 'financial/financial_plan/view/'],
        'plano_contabil' => ['nome' => 'Plano contábil (Contábil)', 'tela' => 'accounting/accounting_plan/view/'],
        'dre_modelo' => ['nome' => 'Modelos de DRE', 'tela' => 'financial/dre_models/view/'],
        'dre_variavel' => ['nome' => 'Variáveis de DRE', 'tela' => 'financial/dre_variables/view/'],
        'dre_variavel_valor' => ['nome' => 'Valores digitados no DRE Gerencial', 'tela' => null],
        // Conciliação bancária: conciliar/desconciliar, baixa de títulos e linhas do extrato (sem tela própria do registro)
        // Financeiro > Conciliação bancária (a tela é uma só; o registro abre na aba correspondente)
        'mv_conta' => ['nome' => 'Lançamentos de conta (conciliação bancária)', 'tela' => 'financial/conciliations?lancamento='],
        'cad_extratobanco_linhas' => ['nome' => 'Linhas do extrato bancário', 'tela' => 'financial/conciliations?linha='],
        'cad_extratobanco_tabela' => ['nome' => 'Extratos bancários importados (OFX)', 'tela' => null],
        'cad_extratobanco_texto' => ['nome' => 'Regras de texto do extrato (textos padrão)', 'tela' => 'financial/conciliations?regra='],
        'cad_extratobanco_saldo' => ['nome' => 'Saldos do banco informados (conciliação)', 'tela' => 'financial/conciliations?saldo='],
        'ct_pagar' => ['nome' => 'Contas a pagar', 'tela' => 'financial/payments/view/'],
        'pagamento_remessa' => ['nome' => 'Remessas de pagamento', 'tela' => 'financial/payment_remittance?abrir='],
        'pagamento_convenio' => ['nome' => 'Convênios de pagamento', 'tela' => 'financial/payment_remittance?convenio='],
        // Cobrança registrada: o registro do log é o tipo de recebimento do convênio
        'cobranca_convenio' => ['nome' => 'Convênios de cobrança registrada', 'tela' => 'financial/receipt_type/view/'],
        'cobranca_remessa' => ['nome' => 'Remessas de cobrança', 'tela' => 'financial/collection_remittance?abrir='],
        'cobranca_retorno' => ['nome' => 'Retornos de cobrança', 'tela' => 'financial/collection_remittance?retorno='],
        'feriado_bancario' => ['nome' => 'Feriados bancários', 'tela' => 'financial/payment_remittance?feriados='],
        'cad_fpgt' => ['nome' => 'Formas de pagamento', 'tela' => 'financial/payment_form/view/'],
        'class_fiscal' => ['nome' => 'Classificações fiscais', 'tela' => 'general/tax_class/view/'],
        'camex' => ['nome' => 'Tabela Camex', 'tela' => 'general/camex/view/'],
        'receitas_gnre' => ['nome' => 'Receitas GNRe', 'tela' => 'general/gnre_revenues/view/'],
        'produtos_gnre' => ['nome' => 'Produtos GNRe', 'tela' => 'general/gnre_products/view/'],
        'detalhamentos_gnre' => ['nome' => 'Detalhamentos GNRe', 'tela' => 'general/gnre_details/view/'],
        'campoextra_gnre' => ['nome' => 'Campos extras GNRe', 'tela' => 'general/gnre_extra_fields/view/'],
        'documentos_gnre' => ['nome' => 'Documentos GNRe', 'tela' => 'general/gnre_documents/view/'],
        // Aprovados/reprovados pelo aplicativo; sem tela no Maestria ERP
        // Orçamentos e pedidos de compra: o link abre a tela certa (pedido redireciona para purchase_orders)
        'cad_comp' => ['nome' => 'Orçamentos e pedidos de compra', 'tela' => 'purchase/purchase_quotes/view/'],
        // Cotações de compra: cadastro, respostas digitadas, itens escolhidos, geração de orçamentos, reabrir/cancelar
        'cad_cota' => ['nome' => 'Cotações de compra', 'tela' => 'purchase/quotations/view/'],
        // Solicitações de compra: inclusão, alteração, exclusão e mudança de situação (inclusive atendida pela cotação)
        'solic_compra' => ['nome' => 'Solicitações de compra', 'tela' => 'purchase/purchase_requests/view/'],
        // Solicitações de serviço (mesma tela, tipo do item Serviço): inclusão, alteração, associação ao cadastro, situação e exclusão
        'solic_servico' => ['nome' => 'Solicitações de serviço', 'tela' => 'purchase/purchase_requests/servico/view/'],
        // Produto pedido sem cadastro (mesma tela, chave N-12): inclusão, alteração, anexos, situação, associação e exclusão
        'solic_compra_sem_cadastro' => ['nome' => 'Solicitações de produto sem cadastro', 'tela' => 'purchase/purchase_requests/sem_cadastro/view/'],
        // Item sem cadastro da cotação (o registro é o ID do item, não a cotação): situação, cadastro/associação e anexos; sem tela própria
        'cotacao_item_sem_cadastro' => ['nome' => 'Itens sem cadastro da cotação de compra', 'tela' => ''],
        'cad_orca' => ['nome' => 'Orçamentos, OS, pedidos e contratos de venda', 'tela' => 'sales/details_view/'],
        'ct_receb' => ['nome' => 'Contas a receber', 'tela' => 'financial/receipts/view/'],
        // Sessões de caixa/balcão: abertura, fechamento, transferências, encerramento e exclusão
        'mov_caixa' => ['nome' => 'Caixas (resumo/movimento)', 'tela' => 'financial/cash_summary/view/'],
        // Faturamentos (notas de entrada/saída, inclusive as fotos enviadas pelo aplicativo)
        'cad_nf' => ['nome' => 'Faturamentos', 'tela' => 'financial/billings/view/'],
        'carta_correcao' => ['nome' => 'Cartas de correção pela chave', 'tela' => ''],
        // Parâmetros da empresa (aba Parâmetros Aplicativo, inclusive o WhatsApp do faturamento de entrada)
        'empresa_parametros' => ['nome' => 'Parâmetros da empresa', 'tela' => 'param/companies/parameters/'],
        // Integração com a Conciliadora (registro = código da empresa; aba Integrações do Parâm. da Empresa)
        'integracao_conciliadora' => ['nome' => 'Integração Conciliadora', 'tela' => 'param/integracoes/conciliadora/'],
        'integracao_correios' => ['nome' => 'Integração Correios', 'tela' => 'param/integracoes/correios/'],
        'integracao_cliente_correio_api' => ['nome' => 'Contrato dos Correios do cliente', 'tela' => 'general/clients/view/'],
        'integracao_datafrete' => ['nome' => 'Integração Datafrete', 'tela' => 'param/integracoes/datafrete/'],
        'integracao_increazy' => ['nome' => 'Integração MaestriaTech Pagamentos', 'tela' => 'param/integracoes/xkey-pagamentos/'],
        'integracao_bbpay' => ['nome' => 'Integração BB Pay', 'tela' => 'param/integracoes/bb-pay/'],
        'integracao_qive' => ['nome' => 'Integração Qive', 'tela' => 'param/integracoes/qive/'],
        'integracao_nextop' => ['nome' => 'Integração Nextop', 'tela' => 'param/integracoes/nextop/'],
        'integracao_empresa' => ['nome' => 'Loja de integrações', 'tela' => 'param/integracoes/loja/'],
        // ProJuris: integração da empresa (registro = empresa), vínculo do título, diferenças confirmadas e pendências excluídas
        'integracao_projuris' => ['nome' => 'Integração ProJuris', 'tela' => 'param/integracoes/projuris/'],
        'balancas' => ['nome' => 'Integração Balanças', 'tela' => 'param/integracoes/balanca/'],
        'integracao_assinaturaeletronicad4sign' => ['nome' => 'Integração D4Sign', 'tela' => 'param/integracoes/d4sign/'],
        // MaestriaTech Chat: configuração por empresa, cobrança automática (ligada na web) e regras
        'integracao_helena' => ['nome' => 'Integração MaestriaTech Chat', 'tela' => 'param/integracoes/xkeychat/'],
        'integracao_magento2' => ['nome' => 'Integração Magento 2', 'tela' => 'param/integracoes/magento2/'],
        'integracao_magento2_pagamento' => ['nome' => 'Magento 2: métodos de pagamento', 'tela' => 'param/integracoes/magento2#'],
        'loja_magento2' => ['nome' => 'Magento 2: lojas (sites)', 'tela' => 'param/integracoes/magento2#'],
        'vendedores_sax_magento2' => ['nome' => 'Magento 2: vendedor da loja', 'tela' => 'param/integracoes/magento2#'],
        'pedido_magento2' => ['nome' => 'Magento 2: pedidos da loja', 'tela' => 'param/integracoes/magento2/pedidos#'],
        // Demander: configuração por empresa (registro = empresa) e pedidos lidos do portal
        'integracao_demander' => ['nome' => 'Integração Demander', 'tela' => 'param/integracoes/demander/'],
        'pedido_demander' => ['nome' => 'Demander: pedidos da Demander', 'tela' => 'param/integracoes/demander/pedidos#'],
        // AnyMarket: configuração por empresa (registro = empresa) e pedidos lidos dos marketplaces
        'integracao_anymarket' => ['nome' => 'Integração AnyMarket', 'tela' => 'param/integracoes/anymarket/'],
        'pedido_anymarket' => ['nome' => 'AnyMarket: pedidos lidos', 'tela' => 'param/integracoes/anymarket/pedidos#'],
        // Loja Integrada: configuração por empresa (registro = empresa), de-para das formas de pagamento e pedidos lidos da loja
        'integracao_lojaintegrada' => ['nome' => 'Integração Loja Integrada', 'tela' => 'param/integracoes/lojaintegrada/'],
        'integracao_lojaintegrada_pagamento' => ['nome' => 'Loja Integrada: formas de pagamento', 'tela' => 'param/integracoes/lojaintegrada#'],
        'pedido_lojaintegrada' => ['nome' => 'Loja Integrada: pedidos da loja', 'tela' => 'param/integracoes/lojaintegrada/pedidos#'],
        'integracao_distribuidor' => ['nome' => 'Integração API Distribuidor', 'tela' => 'param/integracoes/distribuidor/'],
        'integracao_distribuidor_pagamento' => ['nome' => 'API Distribuidor: formas de pagamento', 'tela' => 'param/integracoes/distribuidor#'],
        'pedido_distribuidor' => ['nome' => 'API Distribuidor: pedidos', 'tela' => 'param/integracoes/distribuidor/pedidos#'],
        'integracao_commerceplus' => ['nome' => 'Integração Commerceplus', 'tela' => 'param/integracoes/commerceplus/'],
        'integracao_commerceplus_pagamento' => ['nome' => 'Commerceplus: instituições de pagamento', 'tela' => 'param/integracoes/commerceplus#'],
        'pedido_commerceplus' => ['nome' => 'Commerceplus: pedidos da loja', 'tela' => 'param/integracoes/commerceplus/pedidos#'],
        'integracao_sisecommerce' => ['nome' => 'Integração SIS eCommerce', 'tela' => 'param/integracoes/sisecommerce/'],
        'integracao_sisecommerce_pagamento' => ['nome' => 'SIS eCommerce: formas de pagamento', 'tela' => 'param/integracoes/sisecommerce#'],
        'pedido_sisecommerce' => ['nome' => 'SIS eCommerce: pedidos da loja', 'tela' => 'param/integracoes/sisecommerce/pedidos#'],
        'integracao_tray' => ['nome' => 'Integração Tray', 'tela' => 'param/integracoes/tray/'],
        'integracao_tray_pagamento' => ['nome' => 'Tray: formas de pagamento', 'tela' => 'param/integracoes/tray#'],
        'pedido_tray' => ['nome' => 'Tray: pedidos da loja', 'tela' => 'param/integracoes/tray/pedidos#'],
        'integracao_wapstore' => ['nome' => 'Integração Wapstore', 'tela' => 'param/integracoes/wapstore/'],
        'pedido_wapstore' => ['nome' => 'Wapstore: pedidos da loja', 'tela' => 'param/integracoes/wapstore/pedidos#'],
        'integracao_mercos' => ['nome' => 'Integração Mercos', 'tela' => 'param/integracoes/mercos/'],
        'pedido_mercos_importacao' => ['nome' => 'Mercos: pedidos da Mercos', 'tela' => 'param/integracoes/mercos/pedidos#'],
        // MaestriaTech Marketplace (Plug4Market): configuração por empresa (registro = empresa) e canais de venda (489)
        'integracao_plug4market' => ['nome' => 'Integração MaestriaTech Marketplace', 'tela' => 'param/integracoes/xkey-marketplace/'],
        'canais_vendas_plug4market' => ['nome' => 'MaestriaTech Marketplace: canais de venda', 'tela' => 'param/integracoes/xkey-marketplace#'],
        'pedido_plug4market' => ['nome' => 'MaestriaTech Marketplace: pedidos', 'tela' => 'param/integracoes/xkey-marketplace/pedidos#'],
        'xkeychat_configuracao' => ['nome' => 'Cobrança automática (MaestriaTech Chat)', 'tela' => 'param/integracoes/xkeychat/'],
        'parametros_cobranca_automatica' => ['nome' => 'Regra de cobrança automática', 'tela' => ''],
        'ct_receb_projuris' => ['nome' => 'Vínculo ProJuris do título', 'tela' => 'financial/receipts/view/'],
        'projuris_diferenca' => ['nome' => 'Diferença ProJuris', 'tela' => 'param/integracoes/projuris?diferenca='],
        'pendencias_integracao' => ['nome' => 'Pendência de integração', 'tela' => 'param/integracoes/pendencias?pendencia='],
        // Movimento e conciliação dos cartões: a prévia abre pelo código na própria listagem
        'cartao_mvtos' => ['nome' => 'Cartões recebidos', 'tela' => 'financial/received_cards?lancamento='],
        'conciliacao_conciliadora' => ['nome' => 'Conciliação de cartões: lotes', 'tela' => 'financial/card_reconciliation?lote='],
        // Cartões da conta movimento (dados da Conciliadora; o cartão não tem tela própria no Maestria ERP)
        'ct_cartao' => ['nome' => 'Cartões das contas movimento', 'tela' => null],
        'conciliacao_manual_conciliadora' => ['nome' => 'Vínculos manuais da Conciliadora', 'tela' => null],
        'cad_extratobanco_linhas' => ['nome' => 'Linhas de extrato bancário', 'tela' => null],
        // Gerenciador de comissões (liberar/bloquear, ajuste, pagamento gerado e estornado); a tela é a da etapa 2 (sales/commissions)
        'comis_pgto' => ['nome' => 'Comissões (gerenciador)', 'tela' => 'sales/commissions#'],
        // Agenda: link de agendamento e pedidos de reunião (578.06)
        'agenda_link' => ['nome' => 'Link de agendamento', 'tela' => 'general/agenda#'],
        'agenda_solicitacao' => ['nome' => 'Pedidos de reunião', 'tela' => 'general/agenda?pedido='],
        'agenda_google_conta' => ['nome' => 'Google Agenda (conta do colaborador)', 'tela' => 'general/agenda#'],
    ];

    /**
     * Cadastros do log: os do Maestria ERP e os dos módulos contratados à parte licenciados, que declaram no web/modulo.php
     * 'cadastros' => ['tabela' => ['nome' => ..., 'tela' => 'rota/do/registro/']] (os do Maestria ERP prevalecem).
     */
    public static function cadastros(): array
    {
        $lista = self::CADASTROS;
        if (function_exists('modulos_licenciados')) {
            foreach (modulos_licenciados() as $modulo) {
                foreach ((array) ($modulo['cadastros'] ?? []) as $tabela => $def) {
                    if (is_string($tabela) && is_array($def) && !isset($lista[$tabela]) && !empty($def['nome'])) {
                        $lista[$tabela] = ['nome' => (string) $def['nome'], 'tela' => (string) ($def['tela'] ?? '')];
                    }
                }
            }
        }
        return $lista;
    }
    private const ACOES = ['I' => 'Inclusão', 'A' => 'Alteração', 'E' => 'Exclusão'];
    private const ORDENACOES = ['data_hora', 'apelido', 'tabela', 'acao', 'registro_id'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => "Log de usuário",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_ACESSAR && has_permission(self::PERMISSAO_ACESSAR)) {
            return redirect()->to(base_url('param/user_log'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'param/user_log') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }

        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/param/user_log/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['cadastros'] = self::cadastros();
        return view('param/user_log/index', $this->context);
    }

    /**
     * Exporta o log com os mesmos filtros e ordem da listagem.
     * GET param/user_log/exportar/{csv|xlsx|pdf}?texto=&data_inicio=&data_fim=&usuario_id=&tabela=&acao=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $filtros = [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'data_inicio' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $this->request->getGet('data_inicio')) ? $this->request->getGet('data_inicio') : '',
            'data_fim'    => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $this->request->getGet('data_fim')) ? $this->request->getGet('data_fim') : '',
            'usuario_id'  => (string) (int) $this->request->getGet('usuario_id'),
            'usuario'     => trim((string) $this->request->getGet('usuario')),
            'tabela'      => array_key_exists((string) $this->request->getGet('tabela'), self::cadastros()) ? (string) $this->request->getGet('tabela') : '',
            'acao'        => array_key_exists((string) $this->request->getGet('acao'), self::ACOES) ? (string) $this->request->getGet('acao') : '',
        ];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'data_hora';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'log_alteracao/', [
            'http_errors' => false,
            'query' => [
                'texto'       => $filtros['texto'],
                'data_inicio' => $filtros['data_inicio'],
                'data_fim'    => $filtros['data_fim'],
                'usuario_id'  => $filtros['usuario_id'],
                'tabela'      => $filtros['tabela'],
                'acao'        => $filtros['acao'],
                'offset'      => 0,
                'limit'       => -1,
                'ordem'       => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do log agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'log-usuarios-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Data/hora', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Usuário', 'largura' => '11%'],
                ['titulo' => 'Ação', 'largura' => '8%'],
                ['titulo' => 'Cadastro', 'largura' => '20%'],
                ['titulo' => 'O que mudou', 'largura' => '50%'],
            ];
            $linhas = array_map(fn($l) => [
                self::dataHora($l->data_hora),
                ['texto' => $l->apelido, 'sub' => implode(' · ', array_filter([self::notaAcesso($l), $l->ip ? 'IP ' . $l->ip : '']))],
                self::ACOES[$l->acao] ?? $l->acao,
                ['texto' => (self::cadastros()[$l->tabela]['nome'] ?? $l->tabela) . ' nº ' . $l->registro_id, 'sub' => self::descricao($l->resumo)],
                $this->textoAlteracoes($l),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Log de usuários', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilhas: uma linha por campo alterado, para filtrar e conferir no Excel
        $linhas = [['Data/hora', 'Usuário', 'Código do usuário', 'IP', 'Ação', 'Cadastro', 'Código do registro', 'Descrição', 'Campo', 'Antes', 'Depois']];
        foreach ($dados->data as $l) {
            $nota = self::notaAcesso($l);
            $usuarioExport = $nota !== '' ? ($l->apelido . ' (' . $nota . ')') : $l->apelido;
            $base = [self::dataHora($l->data_hora), $usuarioExport, $l->usuario_id, $l->ip, self::ACOES[$l->acao] ?? $l->acao,
                self::cadastros()[$l->tabela]['nome'] ?? $l->tabela, $l->registro_id, self::descricao($l->resumo)];
            $alteracoes = $l->alteracoes ?: [(object) ['rotulo' => '', 'de' => '', 'para' => '']];
            foreach ($alteracoes as $c) {
                $linhas[] = array_merge($base, [$c->rotulo, $c->de, $c->para]);
            }
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Log de usuários', $linhas, $descricaoFiltros, [4, 7, 10, 11], 'C2');
    }

    private function textoAlteracoes($l): string
    {
        $partes = [];
        foreach ($l->alteracoes ?? [] as $c) {
            if ($l->acao === 'A') {
                $partes[] = $c->rotulo . ': ' . ($c->de !== '' ? $c->de : '(vazio)') . ' → ' . ($c->para !== '' ? $c->para : '(vazio)');
            } else {
                $partes[] = $c->rotulo . ': ' . ($l->acao === 'E' ? $c->de : $c->para);
            }
        }
        return implode('; ', $partes);
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['data_inicio'] !== '' || $filtros['data_fim'] !== '') {
            $partes[] = 'Período: ' . ($filtros['data_inicio'] !== '' ? date('d/m/Y', strtotime($filtros['data_inicio'])) : 'início')
                . ' a ' . ($filtros['data_fim'] !== '' ? date('d/m/Y', strtotime($filtros['data_fim'])) : 'hoje');
        }
        if ($filtros['usuario_id'] !== '0') {
            $partes[] = 'Usuário: ' . ($filtros['usuario'] !== '' ? $filtros['usuario'] : $filtros['usuario_id']);
        }
        if ($filtros['tabela'] !== '') {
            $partes[] = 'Cadastro: ' . self::cadastros()[$filtros['tabela']]['nome'];
        }
        if ($filtros['acao'] !== '') {
            $partes[] = 'Ação: ' . self::ACOES[$filtros['acao']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        return implode(' · ', $partes);
    }

    // "Fornecedor 5 (MARINGA EPI) alterado: ..." ou "Tipo de pedido 5 (VENDA) alterado" → nome entre parênteses
    private static function descricao(string $resumo): string
    {
        return preg_match('/^[^(]+ \((.*)\) (incluído|alterado|excluído)/u', $resumo, $m) ? $m[1] : '';
    }

    private static function notaAcesso($l): string
    {
        $nota = trim((string) ($l->nota_acesso ?? ''));
        if ($nota !== '') {
            return $nota;
        }
        return preg_match('/\[(Alteração feita por .+? utilizando a conta de .+?)\]$/u', (string) ($l->resumo ?? ''), $m) ? $m[1] : '';
    }

    private static function dataHora(string $valor): string
    {
        return strtotime($valor) ? date('d/m/Y H:i:s', strtotime($valor)) : $valor;
    }
}
