import { api_get } from "../js/helpers/api/get.js";

// Variáveis de paginação para as abas financeiras e de pedidos
let revCurrentPage = 1;
let revPageSize = 15;
let expCurrentPage = 1;
let expPageSize = 15;
let ordCurrentPage = 1;
let ordPageSize = 15;

let lastFilteredExpenses = [];
let lastFilteredRevenues = [];
let lastFilteredOrders = [];
let rawOrders = [];

const fmt = v => v.toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
const fmtDate = s => {
  if (!s) return '—';
  const parts = s.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return new Date(s + 'T12:00:00').toLocaleDateString('pt-BR');
};

const STATUS_CLASS = {
  concluido:'badge-concluido', andamento:'badge-andamento', planejado:'badge-light text-muted',
  entregue:'badge-concluido', pausado:'badge-pausado', cancelado:'badge-danger',
  producao:'badge-andamento', convertido:'badge-concluido', pago:'badge-concluido',
  aprovado:'badge-andamento', pendente:'badge-pausado',
  EA: 'badge-light text-secondary border',
  AI: 'badge-concluido',
  AP: 'badge-andamento',
  RE: 'badge-danger',
  FI: 'badge-concluido',
  FP: 'badge-andamento',
  BM: 'badge-light text-muted border',
  CA: 'badge-danger',
  'NÃO INICIADA': 'badge-light text-muted border',
  'EM ANDAMENTO': 'badge-warning',
  'FINALIZADA': 'badge-concluido',
  'FINALIZADO': 'badge-concluido',
  'CONCLUÍDA': 'badge-concluido',
  'CONCLUIDA': 'badge-concluido'
};

const STATUS_LABEL = {
  concluido:'Concluído', andamento:'Em andamento', planejado:'Planejado',
  entregue:'Entregue', pausado:'Pausado', cancelado:'Cancelado',
  producao:'Em Produção', convertido:'Convertido', pago:'Pago',
  aprovado:'Aprovado', pendente:'Pendente',
  EA: 'Orçamento',
  AI: 'Aprovado Integral',
  AP: 'Aprovado Parcial',
  RE: 'Reprovado',
  FI: 'Faturado Integral',
  FP: 'Faturado parcial',
  BM: 'Baixa manual',
  CA: 'Cancelado',
  'NÃO INICIADA': 'Não Iniciada',
  'EM ANDAMENTO': 'Em Andamento',
  'FINALIZADA': 'Finalizada',
  'FINALIZADO': 'Finalizada',
  'CONCLUÍDA': 'Concluída',
  'CONCLUIDA': 'Concluída'
};

const CAT_CLASS = { material:'chip-material', servico:'chip-servico', logistica:'chip-logistica', overhead:'chip-overhead', maoobra:'chip-maoobra' };
const CAT_LABEL = { material:'Material', servico:'Serviço', logistica:'Logística', overhead:'Overhead', maoobra:'Mão de Obra' };

function pill(status) {
  const cls = STATUS_CLASS[status] || 'badge-light';
  const lbl = STATUS_LABEL[status] || status;
  return `<span class="badge ${cls} p-1 px-2 font-weight-bold" style="font-size: 11px;">${lbl}</span>`;
}

function countNodes(nodes) {
  let c = 0;
  for (const n of nodes) { c++; if (n.children) c += countNodes(n.children); }
  return c;
}

let allExpanded = false;
let filiaisCarregadas = [];
let projetosReaisCarregados = [];
let centrosCustoCarregados = [];
let rawExpenses = [];
let rawRevenues = [];

// Atualiza de forma reativa a interface financeira (tabelas, contadores e KPIs) com filtros locais
function atualizarInterfaceFinanceira() {
  const filteredExpenses = filtrarDespesasEspecificas(rawExpenses);
  const filteredRevenues = filtrarReceitasEspecificas(rawRevenues);

  renderExpenses(filteredExpenses);
  renderRevenues(filteredRevenues);

  // Define counts nas abas (badges superiores)
  const expCountBadge = document.getElementById('expCount');
  const revCountBadge = document.getElementById('revCount');
  if (expCountBadge) expCountBadge.textContent = filteredExpenses.length;
  if (revCountBadge) revCountBadge.textContent = filteredRevenues.length;

  // Atualiza os KPIs no topo
  const totalExp = filteredExpenses.reduce((a,e) => a + e.value, 0);
  const totalRev = filteredRevenues.reduce((a,r) => a + r.value, 0);

  const revKpiValue = document.querySelector('.kpi-total-receitas .kpi-value');
  if (revKpiValue) revKpiValue.textContent = fmt(totalRev);

  const revKpiText = document.querySelector('.kpi-total-receitas .kpi-text');
  if (revKpiText) revKpiText.textContent = `${filteredRevenues.length} lançamentos`;

  const despKpiValue = document.querySelector('.kpi-total-despesas .kpi-value');
  if (despKpiValue) despKpiValue.textContent = fmt(totalExp);

  const despKpiText = document.querySelector('.kpi-total-despesas .kpi-text');
  if (despKpiText) despKpiText.textContent = `${filteredExpenses.length} lançamentos`;

  const margemKpiValue = document.querySelector('.kpi-margem .kpi-value');
  if (margemKpiValue) margemKpiValue.textContent = fmt(totalRev - totalExp);

  const margemKpiText = document.querySelector('.kpi-margem .kpi-text');
  if (margemKpiText) margemKpiText.textContent = `${fmt(totalRev)} em receitas`;
}

// Retorna a descrição de um centro de custo a partir do seu código
function obterDescricaoCC(codigo) {
  if (!codigo) return '';
  const cc = centrosCustoCarregados.find(c => String(c.codigo) === String(codigo));
  return cc ? cc.nome : '';
}

// Exibe o overlay de carregamento na tela
function showLoading() {
  const loading = document.getElementById("loading");
  if (loading) {
    $(loading).fadeIn(200);
  }
  document.body.classList.add("loading");
}

// Oculta o overlay de carregamento na tela
function hideLoading() {
  const loading = document.getElementById("loading");
  if (loading) {
    $(loading).fadeOut(200);
  }
  document.body.classList.remove("loading");
}

// Busca as filiais ativas no banco de dados
function carregarFiliaisBanco() {
  api_get("/empresa/", { situacao: "A" }).then(response => {
    const filialSelect = document.getElementById("filialSelect");
    if (filialSelect && response && response.data) {
      const valorAnterior = filialSelect.value || "";

      filiaisCarregadas = response.data.sort((a, b) => a.codigo - b.codigo);
      
      filialSelect.innerHTML = '<option value="">Todas as filiais</option>';
      filiaisCarregadas.forEach(empresa => {
        const option = document.createElement("option");
        option.value = empresa.codigo;
        option.textContent = `${empresa.codigo} - ${empresa.nome_fantasia || empresa.razao_social}`;
        filialSelect.appendChild(option);
      });
      
      filialSelect.value = valorAnterior;

      if ($.fn.select2) {
        if ($(filialSelect).data('select2')) {
          $(filialSelect).select2('destroy');
        }
        $(filialSelect).select2({
          theme: 'bootstrap4',
          width: '100%'
        }).off('change.onFilialChange').on('change.onFilialChange', function() {
          onFilialChange($(this).val());
        });
      }
    }
    
    // Busca os projetos ativos filtrando pelo valor inicial do select
    carregarProjetosBanco(filialSelect ? filialSelect.value : "");
  }).catch(error => {
    console.error("Erro ao carregar empresas/filiais:", error);
    carregarProjetosBanco("");
  });
}

// Busca os centros de custo ativos no banco de dados e popula o multiselect
function carregarCentrosCustoBanco() {
  api_get("/centro_custo/", { ativo: "S", limit: -1 }).then(response => {
    const revCcSelect = document.getElementById("revCcSelect");
    const expCcSelect = document.getElementById("expCcSelect");
    if (response && response.data) {
      centrosCustoCarregados = response.data;
      const ccs = response.data.sort((a, b) => a.codigo - b.codigo);
      
      if (revCcSelect) revCcSelect.innerHTML = '';
      if (expCcSelect) expCcSelect.innerHTML = '';
      
      ccs.forEach(item => {
        const opt1 = document.createElement("option");
        opt1.value = item.codigo;
        opt1.textContent = `${item.codigo} - ${item.nome}`;
        if (revCcSelect) revCcSelect.appendChild(opt1);
        
        const opt2 = document.createElement("option");
        opt2.value = item.codigo;
        opt2.textContent = `${item.codigo} - ${item.nome}`;
        if (expCcSelect) expCcSelect.appendChild(opt2);
      });
      
      if ($.fn.select2) {
        if (revCcSelect) {
          if ($(revCcSelect).data('select2')) $(revCcSelect).select2('destroy');
          $(revCcSelect).select2({
            theme: 'bootstrap4',
            width: '100%',
            placeholder: 'Todos os centros de custo',
            allowClear: true,
            closeOnSelect: false
          }).val(null).trigger('change');
        }
        if (expCcSelect) {
          if ($(expCcSelect).data('select2')) $(expCcSelect).select2('destroy');
          $(expCcSelect).select2({
            theme: 'bootstrap4',
            width: '100%',
            placeholder: 'Todos os centros de custo',
            allowClear: true,
            closeOnSelect: false
          }).val(null).trigger('change');
        }
      }
    }
  }).catch(error => {
    console.error("Erro ao carregar centros de custo do banco:", error);
  });
}

// Busca os planos financeiros ativos no banco de dados e popula o multiselect
function carregarPlanosFinanceirosBanco() {
  api_get("/plano_financeiro/", { ativo: "S", limit: -1 }).then(response => {
    const revPlanoSelect = document.getElementById("revPlanoSelect");
    const expPlanoSelect = document.getElementById("expPlanoSelect");
    if (response && response.data) {
      const planos = response.data.sort((a, b) => a.codigo - b.codigo);
      
      if (revPlanoSelect) revPlanoSelect.innerHTML = '';
      if (expPlanoSelect) expPlanoSelect.innerHTML = '';
      
      planos.forEach(item => {
        const opt1 = document.createElement("option");
        opt1.value = item.codigo;
        opt1.textContent = `${item.codigo} - ${item.nome}`;
        if (revPlanoSelect) revPlanoSelect.appendChild(opt1);
        
        const opt2 = document.createElement("option");
        opt2.value = item.codigo;
        opt2.textContent = `${item.codigo} - ${item.nome}`;
        if (expPlanoSelect) expPlanoSelect.appendChild(opt2);
      });
      
      if ($.fn.select2) {
        if (revPlanoSelect) {
          if ($(revPlanoSelect).data('select2')) $(revPlanoSelect).select2('destroy');
          $(revPlanoSelect).select2({
            theme: 'bootstrap4',
            width: '100%',
            placeholder: 'Todos os planos financeiros',
            allowClear: true,
            closeOnSelect: false
          }).val(null).trigger('change');
        }
        if (expPlanoSelect) {
          if ($(expPlanoSelect).data('select2')) $(expPlanoSelect).select2('destroy');
          $(expPlanoSelect).select2({
            theme: 'bootstrap4',
            width: '100%',
            placeholder: 'Todos os planos financeiros',
            allowClear: true,
            closeOnSelect: false
          }).val(null).trigger('change');
        }
      }
    }
  }).catch(error => {
    console.error("Erro ao carregar planos financeiros do banco:", error);
  });
}

// Carrega os projetos da API filtrando ou não pela filial selecionada
function carregarProjetosBanco(filialId) {
  const params = { ativo: "S" };
  if (filialId) {
    params.empresa = filialId;
  }
  
  api_get("/projeto/", params).then(response => {
    const projectSelect = document.getElementById("projectSelect");
    if (projectSelect) {
      projectSelect.innerHTML = '<option value="">Todos os Projetos</option>';
      
      if (response && response.data && response.data.length > 0) {
        projetosReaisCarregados = response.data.sort((a, b) => a.id_projeto - b.id_projeto);
        
        projetosReaisCarregados.forEach(proj => {
          const option = document.createElement("option");
          option.value = proj.id_projeto;
          option.textContent = `${proj.id_projeto} · ${proj.descricao}`;
          projectSelect.appendChild(option);
        });
        
        projectSelect.disabled = false;
      } else {
        projetosReaisCarregados = [];
        projectSelect.disabled = true;
      }
      
      // Reinicializa o Select2 destruindo a instância anterior se houver
      if ($.fn.select2) {
        if ($(projectSelect).data('select2')) {
          $(projectSelect).select2('destroy');
        }
        $(projectSelect).select2({
          theme: 'bootstrap4',
          width: '100%'
        }).trigger('change');
      }
    }
    
    // Reseta o seletor de atividades e atualiza o dashboard com os dados consolidados
    carregarAtividadesProjeto("");
    loadProject("");
  }).catch(error => {
    console.error("Erro ao carregar projetos do banco:", error);
  });
}

// Atualiza o dashboard ao alterar a filial selecionada
function onFilialChange(filialId) {
  carregarProjetosBanco(filialId);
}

// Busca as atividades vinculadas ao projeto selecionado na API
function carregarAtividadesProjeto(projectId) {
  const activitySelect = document.getElementById("activitySelect");
  if (!activitySelect) return;

  // Se nenhum projeto for selecionado, limpa e desabilita o seletor de atividades
  if (!projectId) {
    activitySelect.innerHTML = '<option value="">Todas as atividades</option>';
    activitySelect.disabled = true;
    if ($.fn.select2) {
      if ($(activitySelect).data('select2')) {
        $(activitySelect).select2('destroy');
      }
      $(activitySelect).select2({
        theme: 'bootstrap4',
        width: '100%'
      }).trigger('change');
    }
    return;
  }

  // Consulta a API buscando as atividades do projeto específico
  api_get("/projeto_atividade/", { id_projeto: projectId, limit: -1 }).then(response => {
    if (response && response.data && response.data.length > 0) {
      activitySelect.innerHTML = '<option value="">Todas as atividades</option>';
      // Ordena as atividades pelo identificador
      const atividades = response.data.sort((a, b) => a.id_atividade - b.id_atividade);
      
      atividades.forEach(ativ => {
        const option = document.createElement("option");
        option.value = ativ.id_atividade;
        option.textContent = `${ativ.id_atividade} - ${ativ.descricao}`;
        activitySelect.appendChild(option);
      });
      
      activitySelect.disabled = false;
    } else {
      // Define mensagem informando que não há nenhuma atividade vinculada a esse projeto
      activitySelect.innerHTML = '<option value="">Nenhuma atividade vinculada a este projeto</option>';
      activitySelect.disabled = true;
    }
    
    // Reinicializa o Select2 das atividades destruindo a instância anterior
    if ($.fn.select2) {
      if ($(activitySelect).data('select2')) {
        $(activitySelect).select2('destroy');
      }
      $(activitySelect).select2({
        theme: 'bootstrap4',
        width: '100%'
      }).trigger('change');
    }
  }).catch(error => {
    console.error("Erro ao carregar atividades do projeto:", error);
    activitySelect.innerHTML = '<option value="">Nenhuma atividade vinculada a este projeto</option>';
    activitySelect.disabled = true;
    if ($.fn.select2) {
      if ($(activitySelect).data('select2')) {
        $(activitySelect).select2('destroy');
      }
      $(activitySelect).select2({
        theme: 'bootstrap4',
        width: '100%'
      }).trigger('change');
    }
  });
}

// Atualiza o dashboard ao alterar o projeto selecionado
function onProjectChange(projectId) {
  carregarAtividadesProjeto(projectId);
  loadProject(projectId);
}

// Filtra as despesas com base nos critérios selecionados no frontend
function filtrarDespesasEspecificas(expenses) {
  let filtered = [...expenses];

  const ccs = $('#expCcSelect').val();
  if (ccs && ccs.length > 0) {
    filtered = filtered.filter(e => ccs.includes(String(e.ccId)) || ccs.includes(String(e.cc)));
  }

  const planos = $('#expPlanoSelect').val();
  if (planos && planos.length > 0) {
    filtered = filtered.filter(e => planos.includes(String(e.planoFinanceiroId)) || planos.includes(String(e.category)));
  }

  const queryInput = document.getElementById('expTextSearch');
  const query = queryInput ? queryInput.value.toLowerCase().trim() : '';
  if (query) {
    filtered = filtered.filter(e => 
      e.description.toLowerCase().includes(query) || 
      e.supplier.toLowerCase().includes(query) ||
      (e.documento && e.documento.toLowerCase().includes(query)) ||
      e.id.toLowerCase().includes(query)
    );
  }

  return filtered;
}

// Filtra as receitas com base nos critérios selecionados no frontend
function filtrarReceitasEspecificas(revenues) {
  let filtered = [...revenues];

  const ccs = $('#revCcSelect').val();
  if (ccs && ccs.length > 0) {
    filtered = filtered.filter(r => ccs.includes(String(r.ccId)) || ccs.includes(String(r.cc)));
  }

  const planos = $('#revPlanoSelect').val();
  if (planos && planos.length > 0) {
    filtered = filtered.filter(r => planos.includes(String(r.planoFinanceiroId)) || planos.includes(String(r.category)));
  }

  const queryInput = document.getElementById('revTextSearch');
  const query = queryInput ? queryInput.value.toLowerCase().trim() : '';
  if (query) {
    filtered = filtered.filter(r => 
      r.description.toLowerCase().includes(query) || 
      r.customer.toLowerCase().includes(query) ||
      (r.documento && r.documento.toLowerCase().includes(query)) ||
      r.id.toLowerCase().includes(query)
    );
  }

  return filtered;
}

// Filtra orçamentos e pedidos com base nos critérios locais
function filtrarOrdersEspecificas(ordersList) {
  const statusFilter = $('#orderStatusFilter').val() || 'ativos';
  
  if (statusFilter === 'todos') {
    return ordersList;
  }
  
  if (statusFilter === 'ativos') {
    // Esconde FI (Faturado Integral), BM (Baixa Manual) e CA (Cancelado)
    return ordersList.filter(o => o.status !== 'FI' && o.status !== 'BM' && o.status !== 'CA');
  }
  
  return ordersList.filter(o => o.status === statusFilter);
}

// Atualiza a interface da aba de orçamentos e pedidos com filtros locais
function atualizarInterfaceOrders() {
  const filteredOrders = filtrarOrdersEspecificas(rawOrders);
  renderOrders(filteredOrders);
  
  const ordCountBadge = document.getElementById('ordCount');
  if (ordCountBadge) {
    ordCountBadge.textContent = filteredOrders.length;
  }

  // Calcula o total e quantidade de pedidos atualmente exibidos/filtrados na tabela
  const totalOrdExibido = filteredOrders.reduce((a,o) => a + o.totalGeral, 0);
  const countPedidos = filteredOrders.length;

  // O chip lateral da aba de pedidos continua exibindo apenas os aprovados (AI)
  const totalAprovados = rawOrders.filter(o => o.status === 'AI').reduce((a,o) => a + o.totalGeral, 0);
  const ordTotalChip = document.getElementById('ordTotalChip');
  if (ordTotalChip) {
    ordTotalChip.textContent = fmt(totalAprovados);
  }

  // Atualiza dinamicamente o card de KPI do topo (Valor em Pedidos) com o total exibido
  const pedKpiValue = document.querySelector('.kpi-pedidos-valor');
  if (pedKpiValue) {
    pedKpiValue.textContent = fmt(totalOrdExibido);
  }

  const pedKpiText = document.querySelector('.kpi-pedidos-count');
  if (pedKpiText) {
    pedKpiText.textContent = `${countPedidos} pedido${countPedidos !== 1 ? 's' : ''}`;
  }
}

// Filtra ordens de produção por período
function filtrarProdOrdersPorPeriodo(orders, de, ate) {
  function filtrarNo(node) {
    let matches = true;
    if (de && node.startDate < de) matches = false;
    if (ate && node.endDate > ate) matches = false;
    
    const newChildren = [];
    if (node.children) {
      for (const child of node.children) {
        const filteredChild = filtrarNo(child);
        if (filteredChild) {
          newChildren.push(filteredChild);
        }
      }
    }
    
    if (matches || newChildren.length > 0) {
      return {
        ...node,
        children: newChildren
      };
    }
    return null;
  }

  return orders.map(o => filtrarNo(o)).filter(o => o !== null);
}

// Aplica os filtros na aba financeira
function applyFinanceFilters() {
  const projectSelect = document.getElementById('projectSelect');
  const projectId = projectSelect ? projectSelect.value : "";
  loadProject(projectId);
}

// Carrega as informações do projeto ou visão consolidada no dashboard
async function loadProject(id) {
  // Reseta páginas de controle
  revCurrentPage = 1;
  expCurrentPage = 1;
  ordCurrentPage = 1;
  showLoading();
  try {
    const filialSelect = document.getElementById('filialSelect');
    const filialIdSelected = filialSelect ? filialSelect.value : "";
    
    const de = document.getElementById('periodoDe').value;
    const ate = document.getElementById('periodoAte').value;
    const activityIdSelected = $('#activitySelect').val();
    
    const expDateType = document.getElementById('expDateTypeSelect')?.value || 'vencimento';
    const revDateType = document.getElementById('revDateTypeSelect')?.value || 'vencimento';
    
    let expenses = [];
    let orders = [];
    let prodOrders = [];

    // Exibe seções principais do dashboard
    document.getElementById('placeholder').style.display = 'none';
    document.getElementById('projectBanner').style.display = 'block';
    document.getElementById('kpiGrid').style.display = 'flex';
    document.getElementById('mainContentCard').style.display = 'block';

    // Parâmetros comuns para as requisições
    const params = { 
      limit: -1,
      incluir_transferencias: "S"
    };
    if (de) params.data_inicial = de;
    if (ate) params.data_final = ate;
    if (id) params.projeto = id;
    if (filialIdSelected) params.filial = filialIdSelected;
    if (activityIdSelected) params.id_atividade = activityIdSelected;

    // Carrega as despesas (Contas a Pagar) do banco de dados de forma assíncrona
    try {
      const expStatus = document.getElementById('expStatusSelect')?.value || 'todos';
      const response = await api_get("/contas_pagar/", { ...params, situacao: expStatus, tipo_data: expDateType });
      if (response && response.data) {
        expenses = response.data.map(item => {
          let itemDate = item.vencimento;
          if (expDateType === 'lancamento') itemDate = item.data_lancamento;
          else if (expDateType === 'pagamento') itemDate = item.data_pagamento;

          // Converte o histórico BLOB para string amigável
          let desc = "—";
          if (item.historico) {
            if (typeof item.historico === 'object' && item.historico.type === 'Buffer') {
              desc = String.fromCharCode.apply(null, new Uint8Array(item.historico.data));
            } else {
              desc = String(item.historico);
            }
          }
          
          let categoryName = "servico";
          if (item.plano_financeiro_rel) {
            categoryName = item.plano_financeiro_rel.descricao || "servico";
          }
          
          const isMaterial = categoryName.toLowerCase().includes('mat') || categoryName.toLowerCase().includes('compr');
          
          // Trata o fornecedor no formato "código - nome" evitando máscaras de asteriscos
          let supplierName = '—';
          if (item.fornecedor_rel?.nome) {
            supplierName = item.fornecedor_rel.nome;
          } else if (item.fornecedor) {
            if (typeof item.fornecedor === 'object') {
              const code = item.fornecedor.codigo || '';
              const fantasia = (item.fornecedor.nome_fantasia || '').trim();
              const razao = (item.fornecedor.razao_social || '').trim();
              const nome = (item.fornecedor.nome || '').trim();
              
              // Expressão regular para verificar se contém apenas asteriscos
              const isAsterisks = str => str === '' || /^\*+$/.test(str);
              
              let chosenName = '';
              if (fantasia && !isAsterisks(fantasia)) {
                chosenName = fantasia;
              } else if (razao && !isAsterisks(razao)) {
                chosenName = razao;
              } else if (nome && !isAsterisks(nome)) {
                chosenName = nome;
              } else {
                // Caso todos sejam compostos de asteriscos, usa o primeiro que existir
                chosenName = fantasia || razao || nome || '—';
              }
              
              supplierName = code ? `${code} - ${chosenName}` : chosenName;
            } else {
              supplierName = item.fornecedor;
            }
          }

          return {
            id: `CP-${item.codigo}`,
            documento: item.documento || '—',
            date: itemDate ? itemDate.split('T')[0] : '—',
            description: desc,
            category: isMaterial ? 'material' : 'servico',
            cc: item.centro_custo_rel?.nome || item.centro_custo || 'Geral',
            ccId: String(item.depart || ''),
            planoFinanceiroId: String(item.centro_custo || ''),
            idAtividade: String(item.id_atividade || ''),
            supplier: supplierName,
            value: parseFloat(item.valor) || 0,
            valorPago: parseFloat(item.valor_pago) || 0,
            status: (item.data_pagamento && item.data_pagamento !== '0000-00-00' && item.data_pagamento !== '1899-12-30') ? 'pago' : 'pendente'
          };
        });
      }
    } catch (err) {
      console.error("Erro ao carregar despesas reais:", err);
    }

    let revenues = [];
    // Carrega as receitas (Contas a Receber) do banco de dados de forma assíncrona
    try {
      const revStatus = document.getElementById('revStatusSelect')?.value || 'todos';
      const response = await api_get("/contas_receber/", { ...params, situacao: revStatus, tipo_data: revDateType });
      if (response && response.data) {
        revenues = response.data.map(item => {
          let itemDate = item.vencimento;
          if (revDateType === 'lancamento') itemDate = item.data_lancamento;
          else if (revDateType === 'recebido') itemDate = item.data_pagamento;

          return {
            id: `CR-${item.codigo}`,
            documento: item.documento || '—',
            date: itemDate ? itemDate.split('T')[0] : '—',
            description: item.documento || 'Receita de Projeto',
            category: 'servico',
            cc: item.centro_custo || 'Geral',
            ccId: String(item.centro_custo || ''),
            planoFinanceiroId: String(item.plano_financeiro || ''),
            idAtividade: String(item.id_atividade || ''),
            customer: item.cliente_nome || item.cliente?.nome || '—',
            value: parseFloat(item.valor) || 0,
            valorPago: parseFloat(item.valor_pago) || 0,
            status: (item.data_pagamento && item.data_pagamento !== '0000-00-00' && item.data_pagamento !== '1899-12-30') ? 'pago' : 'pendente'
          };
        });
      }
    } catch (err) {
      console.error("Erro ao carregar receitas reais:", err);
    }

    // Carrega as ordens de produção
    try {
      const response = await api_get("/ordens_producao/", params);
      if (response && response.data) {
        prodOrders = response.data.map(item => {
          // Mapeia as operações vinculadas como nós filhos da OP
          const operationsMapped = (item.operacoes || []).map(op => {
            return {
              id: op.id,
              code: op.cod_barras || `Seq: ${op.sequencia}`,
              productCode: '',
              productName: op.descricao,
              qty: undefined,
              unit: '',
              startDate: null,
              endDate: null,
              status: op.situacao || 'NÃO INICIADA',
              cost: 0,
              children: []
            };
          });

          return {
            id: item.codigo,
            code: item.cod_producao || String(item.codigo_original),
            productCode: item.produto,
            productName: item.produto_descricao,
            qty: parseFloat(item.quantidade) || 0,
            unit: 'UN',
            startDate: item.inicio ? item.inicio.split('T')[0] : null,
            endDate: item.previsao ? item.previsao.split('T')[0] : null,
            status: item.situacao === 'E' ? 'concluido' : (item.progresso > 0 ? 'andamento' : 'planejado'),
            progress: item.progresso || 0,
            cost: 0,
            children: operationsMapped
          };
        });
      }
    } catch (err) {
      console.error("Erro ao carregar ordens de produção:", err);
    }

    // Inicializa variáveis do KPI de pedidos
    let totalOrd = 0;
    let countConfirmados = 0;


    // Filtra despesas e receitas por período localmente (redundância/garantia)
    if (de) {
      expenses = expenses.filter(e => e.date >= de);
      revenues = revenues.filter(r => r.date >= de);
    }
    if (ate) {
      expenses = expenses.filter(e => e.date <= ate);
      revenues = revenues.filter(r => r.date <= ate);
    }

    // Filtra OPs por período se houvessem
    if (de || ate) {
      prodOrders = filtrarProdOrdersPorPeriodo(prodOrders, de, ate);
    }

    // Aplica filtros adicionais de despesas e receitas
    expenses = filtrarDespesasEspecificas(expenses);
    revenues = filtrarReceitasEspecificas(revenues);

    // Aplica filtro de atividade selecionada
    if (activityIdSelected) {
      expenses = expenses.filter(e => String(e.idAtividade) === String(activityIdSelected));
      revenues = revenues.filter(r => String(r.idAtividade) === String(activityIdSelected));
    }

    const bd = document.getElementById('projectStatusBadge');
    bd.style.display = 'inline-block';
    
    if (id) {
      // Busca informações reais do projeto selecionado
      const projReal = projetosReaisCarregados.find(p => String(p.id_projeto) === String(id));
      
      bd.className = 'badge p-2 px-3 font-weight-bold badge-info';
      bd.textContent = projReal && projReal.ativo === 'S' ? 'Ativo' : 'Inativo';
      
      document.getElementById('bannerTitle').textContent = projReal ? projReal.descricao : '—';
      document.getElementById('bannerSub').textContent = `Código: PRJ-${id} · Cliente ID: ${projReal ? projReal.lig_id_cliente || '—' : '—'}`;
      
      const dataInicio = projReal ? projReal.data_inicio_estimado || projReal.data_cadastro : '—';
      const dataFim = projReal ? projReal.data_fim_estimado : '—';
      
      document.getElementById('bannerMeta').innerHTML = `
        <div class="banner-meta-item"><div class="label text-uppercase text-white-50 small font-weight-bold" style="letter-spacing: .5px;">Início Estimado</div><div class="value font-weight-bold" style="font-size: 16px;">${fmtDate(dataInicio)}</div></div>
        <div class="banner-meta-item"><div class="label text-uppercase text-white-50 small font-weight-bold" style="letter-spacing: .5px;">Fim Estimado</div><div class="value font-weight-bold" style="font-size: 16px;">${fmtDate(dataFim)}</div></div>
        <div class="banner-meta-item"><div class="label text-uppercase text-white-50 small font-weight-bold" style="letter-spacing: .5px;">Progresso</div><div class="value font-weight-bold" style="font-size: 16px;">0%</div></div>
      `;
    } else {
      // Configura os dados consolidados
      bd.className = 'badge p-2 px-3 font-weight-bold badge-info';
      bd.textContent = 'Consolidado';
      
      let labelFilial = "Todas as Filiais";
      if (filialIdSelected) {
        const filialReal = filiaisCarregadas.find(f => String(f.codigo) === String(filialIdSelected));
        labelFilial = filialReal ? (filialReal.nome_fantasia || filialReal.razao_social) : `Filial ${filialIdSelected}`;
      }
      
      // Obtém o range de datas com base nos projetos da filial
      const projetosFiltrados = filialIdSelected 
        ? projetosReaisCarregados 
        : projetosReaisCarregados;
      
      const datasInicio = projetosFiltrados.map(p => p.data_inicio_estimado || p.data_cadastro).filter(Boolean).sort();
      const datasFim = projetosFiltrados.map(p => p.data_fim_estimado).filter(Boolean).sort();
      
      const minStart = datasInicio[0] || '—';
      const maxEnd = datasFim[datasFim.length - 1] || '—';
      
      document.getElementById('bannerTitle').textContent = `Consolidado — ${labelFilial}`;
      document.getElementById('bannerSub').textContent = `Exibindo informações unificadas de ${projetosFiltrados.length} projetos.`;
      
      document.getElementById('bannerMeta').innerHTML = `
        <div class="banner-meta-item"><div class="label text-uppercase text-white-50 small font-weight-bold" style="letter-spacing: .5px;">Início Geral</div><div class="value font-weight-bold" style="font-size: 16px;">${fmtDate(minStart)}</div></div>
        <div class="banner-meta-item"><div class="label text-uppercase text-white-50 small font-weight-bold" style="letter-spacing: .5px;">Prazo Máximo</div><div class="value font-weight-bold" style="font-size: 16px;">${fmtDate(maxEnd)}</div></div>
        <div class="banner-meta-item"><div class="label text-uppercase text-white-50 small font-weight-bold" style="letter-spacing: .5px;">Média Progresso</div><div class="value font-weight-bold" style="font-size: 16px;">0%</div></div>
      `;
    }

    // Calcula valores agregados para KPIs
    const totalExp = expenses.reduce((a,e) => a + e.value, 0);
    const totalRev = revenues.reduce((a,r) => a + r.value, 0);
    // Conta apenas ordens de produção principais
    const totalProd = prodOrders.length;
    const ordConcluidas = prodOrders.filter(o => o.status === 'concluido' || o.status === 'entregue').length;
    
    // Preenche Grid de KPIs com layout auto-ajustado em telas XL
    document.getElementById('kpiGrid').innerHTML = `
      <!-- Card Receitas -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card kpi-total-receitas receita-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">Total Receitas</div>
                  <div class="kpi-value font-weight-bold">${fmt(totalRev)}</div>
                  <div class="kpi-text small text-white-50">${revenues.length} lançamentos</div>
                  <div class="kpi-icon">
                      <i class="fas fa-hand-holding-usd"></i>
                  </div>
              </div>
          </div>
      </div>

      <!-- Card Despesas -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card kpi-total-despesas despesa-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">Total Despesas</div>
                  <div class="kpi-value font-weight-bold">${fmt(totalExp)}</div>
                  <div class="kpi-text small text-white-50">${expenses.length} lançamentos</div>
                  <div class="kpi-icon">
                      <i class="fas fa-money-bill-wave"></i>
                  </div>
              </div>
          </div>
      </div>

      <!-- Card Pedidos -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card total-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">Valor em Pedidos</div>
                  <div class="kpi-value font-weight-bold kpi-pedidos-valor">${fmt(totalOrd)}</div>
                  <div class="kpi-text small text-white-50 kpi-pedidos-count">${countConfirmados} confirmado${countConfirmados !== 1 ? 's' : ''}</div>
                  <div class="kpi-icon">
                      <i class="fas fa-file-invoice-dollar"></i>
                  </div>
              </div>
          </div>
      </div>

      <!-- Card Ordens de Produção -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card resultado-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">Ordens de Produção</div>
                  <div class="kpi-value font-weight-bold">${totalProd}</div>
                  <div class="kpi-text small text-white-50">${totalProd} principais</div>
                  <div class="kpi-icon">
                      <i class="fas fa-industry"></i>
                  </div>
              </div>
          </div>
      </div>

      <!-- Card OPs Concluídas -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card receita-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">OPs Concluídas</div>
                  <div class="kpi-value font-weight-bold">${ordConcluidas}</div>
                  <div class="kpi-text small text-white-50">de ${totalProd} totais</div>
                  <div class="kpi-icon">
                      <i class="fas fa-check-circle"></i>
                  </div>
              </div>
          </div>
      </div>

      <!-- Card Progresso Geral -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card alerta-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">Progresso Médio</div>
                  <div class="kpi-value font-weight-bold">0%</div>
                  <div class="progress mt-2" style="height: 5px; width: 80px; background: rgba(255,255,255,0.3);">
                      <div class="progress-bar bg-white" role="progressbar" style="width: 0%;" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
                  </div>
                  <div class="kpi-icon">
                      <i class="fas fa-chart-line"></i>
                  </div>
              </div>
          </div>
      </div>

      <!-- Card Margem -->
      <div class="col-xl col-lg-4 col-md-6 col-sm-12 mb-4">
          <div class="card kpi-margem filial-card info-cards shadow-sm border-0 h-100 rounded">
              <div class="card-body">
                  <div class="kpi-title text-uppercase font-weight-bold">Margem (Receita - Desp.)</div>
                  <div class="kpi-value font-weight-bold">${fmt(totalRev - totalExp)}</div>
                  <div class="kpi-text small text-white-50">${fmt(totalRev)} em receitas</div>
                  <div class="kpi-icon">
                      <i class="fas fa-wallet"></i>
                  </div>
              </div>
          </div>
      </div>
    `;

    // Guarda dados brutos para filtros locais
    rawExpenses = expenses;
    rawRevenues = revenues;

    // Renderiza as outras abas
    carregarPedidosDashboard(id, filialIdSelected);
    renderProduction(prodOrders);

    // Define contagens das outras abas
    document.getElementById('prodCount').textContent = totalProd;

    // Atualiza a visualização das abas financeiras locais
    atualizarInterfaceFinanceira();
  } catch (globalErr) {
    console.error("Erro geral no carregamento do projeto:", globalErr);
  } finally {
    hideLoading();
  }
}

function countStatus(nodes, st) {
  let c = 0;
  for (const n of nodes) {
    if (n.status === st) c++;
    if (n.children?.length) c += countStatus(n.children, st);
  }
  return c;
}

// Função auxiliar para gerar a paginação local
function buildPaginationHTML(currentPage, totalPages, callbackName) {
  if (totalPages <= 1) return '';

  let html = '';
  
  // Botão Anterior
  const prevDisabled = currentPage === 1 ? 'disabled' : '';
  html += `
    <li class="page-item ${prevDisabled}">
      <a class="page-link" href="javascript:void(0)" onclick="${callbackName}(${currentPage - 1})" aria-label="Anterior">
        <span aria-hidden="true">&laquo;</span>
      </a>
    </li>
  `;

  // Páginas
  let startPage = Math.max(1, currentPage - 2);
  let endPage = Math.min(totalPages, startPage + 4);
  if (endPage - startPage < 4) {
    startPage = Math.max(1, endPage - 4);
  }

  for (let i = startPage; i <= endPage; i++) {
    const activeClass = i === currentPage ? 'active' : '';
    html += `
      <li class="page-item ${activeClass}">
        <a class="page-link" href="javascript:void(0)" onclick="${callbackName}(${i})">${i}</a>
      </li>
    `;
  }

  // Botão Próximo
  const nextDisabled = currentPage === totalPages ? 'disabled' : '';
  html += `
    <li class="page-item ${nextDisabled}">
      <a class="page-link" href="javascript:void(0)" onclick="${callbackName}(${currentPage + 1})" aria-label="Próximo">
        <span aria-hidden="true">&raquo;</span>
      </a>
    </li>
  `;

  return html;
}

window.changeExpPage = function(page) {
  expCurrentPage = page;
  renderExpenses(lastFilteredExpenses);
};

window.changeRevPage = function(page) {
  revCurrentPage = page;
  renderRevenues(lastFilteredRevenues);
};

// Renderiza a aba Despesas
function renderExpenses(expenses) {
  lastFilteredExpenses = expenses;
  
  const body = document.getElementById('expensesBody');
  const foot = document.getElementById('expensesFoot');

  if (!body) return;

  if (!expenses.length) {
    body.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted"><i class="far fa-clipboard d-block mb-2" style="font-size: 32px;"></i>Nenhuma despesa lançada neste projeto.</td></tr>`;
    if (foot) foot.innerHTML = '';
    document.getElementById('expTotalChip').textContent = '';
    
    const paginationEl = document.getElementById('expPagination');
    if (paginationEl) paginationEl.innerHTML = '';
    return;
  }

  const total = expenses.reduce((a,e) => a + e.value, 0);

  // Lógica de paginação local
  const totalPages = Math.ceil(expenses.length / expPageSize) || 1;
  if (expCurrentPage > totalPages) expCurrentPage = totalPages;
  if (expCurrentPage < 1) expCurrentPage = 1;

  const paginated = expenses.slice((expCurrentPage - 1) * expPageSize, expCurrentPage * expPageSize);

  body.innerHTML = paginated.map(e => {
    const descCC = obterDescricaoCC(e.ccId);
    const ccLabel = descCC ? `${e.ccId} - ${descCC}` : (e.ccId || 'Geral');
    const pagoLabel = e.status === 'pago' ? fmt(e.valorPago || e.value) : '—';

    return `
      <tr>
        <td class="font-weight-bold text-dark">${e.documento}</td>
        <td class="text-muted">${e.supplier}</td>
        <td class="text-muted">${ccLabel}</td>
        <td class="text-muted">${fmtDate(e.date)}</td>
        <td class="text-right font-weight-bold text-dark">${fmt(e.value)}</td>
        <td class="text-right font-weight-bold text-danger">${pagoLabel}</td>
        <td class="text-center">${pill(e.status)}</td>
      </tr>
    `;
  }).join('');

  if (foot) {
    foot.innerHTML = `
      <tr class="bg-light font-weight-bold" style="border-top: 2px solid #dee2e6;">
        <td colspan="4" class="text-right py-3 text-uppercase small text-muted">TOTAL DESPESAS:</td>
        <td class="text-right text-danger py-3 font-weight-bold" style="font-size: 16px;">${fmt(total)}</td>
        <td></td>
        <td></td>
      </tr>
    `;
  }

  // Gera e atualiza a paginação no DOM
  const paginationEl = document.getElementById('expPagination');
  if (paginationEl) {
    paginationEl.innerHTML = buildPaginationHTML(expCurrentPage, totalPages, 'changeExpPage');
  }

  document.getElementById('expTotalChip').textContent = fmt(total);
}

// Renderiza a aba Receitas
function renderRevenues(revenues) {
  lastFilteredRevenues = revenues;

  const body = document.getElementById('revenuesBody');
  const foot = document.getElementById('revenuesFoot');

  if (!body) return;

  if (!revenues.length) {
    body.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted"><i class="far fa-clipboard d-block mb-2" style="font-size: 32px;"></i>Nenhuma receita lançada neste projeto.</td></tr>`;
    if (foot) foot.innerHTML = '';
    document.getElementById('revTotalChip').textContent = '';
    
    const paginationEl = document.getElementById('revPagination');
    if (paginationEl) paginationEl.innerHTML = '';
    return;
  }

  const total = revenues.reduce((a, r) => a + r.value, 0);

  // Lógica de paginação local
  const totalPages = Math.ceil(revenues.length / revPageSize) || 1;
  if (revCurrentPage > totalPages) revCurrentPage = totalPages;
  if (revCurrentPage < 1) revCurrentPage = 1;

  const paginated = revenues.slice((revCurrentPage - 1) * revPageSize, revCurrentPage * revPageSize);

  body.innerHTML = paginated.map(r => {
    const descCC = obterDescricaoCC(r.ccId);
    const ccLabel = descCC ? `${r.ccId} - ${descCC}` : (r.ccId || 'Geral');
    const pagoLabel = r.status === 'pago' ? fmt(r.valorPago || r.value) : '—';

    return `
      <tr>
        <td class="font-weight-bold text-dark">${r.documento}</td>
        <td class="text-muted">${r.customer}</td>
        <td class="text-muted">${ccLabel}</td>
        <td class="text-muted">${fmtDate(r.date)}</td>
        <td class="text-right font-weight-bold text-dark">${fmt(r.value)}</td>
        <td class="text-right font-weight-bold text-success">${pagoLabel}</td>
        <td class="text-center">${pill(r.status)}</td>
      </tr>
    `;
  }).join('');

  if (foot) {
    foot.innerHTML = `
      <tr class="bg-light font-weight-bold" style="border-top: 2px solid #dee2e6;">
        <td colspan="4" class="text-right py-3 text-uppercase small text-muted">TOTAL RECEITAS:</td>
        <td class="text-right text-success py-3 font-weight-bold" style="font-size: 16px;">${fmt(total)}</td>
        <td></td>
        <td></td>
      </tr>
    `;
  }

  // Gera e atualiza a paginação no DOM
  const paginationEl = document.getElementById('revPagination');
  if (paginationEl) {
    paginationEl.innerHTML = buildPaginationHTML(revCurrentPage, totalPages, 'changeRevPage');
  }

  document.getElementById('revTotalChip').textContent = fmt(total);
}

window.changeOrdPage = function(page) {
  ordCurrentPage = page;
  renderOrders(lastFilteredOrders);
};

// Carrega os orçamentos e pedidos vinculados da aba de forma assíncrona
async function carregarPedidosDashboard(id, filialIdSelected) {
  const body = document.getElementById('ordersBody');
  if (!body) return;

  body.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-primary" role="status"><span class="sr-only">Carregando...</span></div></div>`;

  const statusFilterVal = $('#orderStatusFilter').val() || 'ativos';
  let apiSituacao = 'AI,AP,EA,RE,FI,FP,BM,CA'; // caso 'todos'
  if (statusFilterVal === 'ativos') {
    apiSituacao = 'AI,AP,EA,RE,FP';
  } else if (statusFilterVal !== 'todos') {
    apiSituacao = statusFilterVal;
  }

  const de = document.getElementById('periodoDe').value;
  const ate = document.getElementById('periodoAte').value;
  const activityIdSelected = $('#activitySelect').val();

  try {
    const paramsPedido = {
      limit: id ? -1 : 100, // Se for projeto específico, traz todos. Se consolidado, limita a 100 mais recentes para alta performance.
      situacao: apiSituacao
    };
    if (id) paramsPedido.projeto = id;
    if (filialIdSelected) paramsPedido.filial = filialIdSelected;
    if (activityIdSelected) paramsPedido.id_atividade = activityIdSelected;
    if (de) paramsPedido.data_inicial = de;
    if (ate) paramsPedido.data_final = ate;

    const resPedido = await api_get("/pedido/", paramsPedido);
    let orders = [];
    if (resPedido && resPedido.data) {
      orders = resPedido.data.map(rawOrder => {
        const isOrc = rawOrder.situacao === 'EA';
        return {
          id: rawOrder.codigo,
          id_interna: rawOrder.id_interna || '—',
          type: isOrc ? 'orcamento' : 'pedido',
          status: rawOrder.situacao,
          date: rawOrder.data_cadastro ? rawOrder.data_cadastro.split('T')[0] : '—',
          cliente: rawOrder.cliente ? rawOrder.cliente.nome : '—',
          vendedor: rawOrder.vendedor ? rawOrder.vendedor.nome : '—',
          totalProdutos: parseFloat(rawOrder.total_produtos) || 0,
          totalServicos: parseFloat(rawOrder.total_servico) || 0,
          descontos: parseFloat(rawOrder.desconto_produto) || 0,
          totalGeral: parseFloat(rawOrder.total_geral) || 0
        };
      });
    }

    rawOrders = orders;
    atualizarInterfaceOrders();
  } catch (err) {
    console.error("Erro ao carregar orçamentos e pedidos da aba:", err);
    body.innerHTML = `<div class="text-center py-5 text-danger"><i class="fas fa-exclamation-triangle d-block mb-2" style="font-size: 32px;"></i>Erro ao carregar orçamentos e pedidos.</div>`;
  }
}

// Renderiza a aba Orçamentos e Pedidos
function renderOrders(orders) {
  const body = document.getElementById('ordersBody');
  if (!body) return;

  lastFilteredOrders = orders;

  if (!orders.length) {
    body.innerHTML = `<div class="text-center py-5 text-muted"><i class="far fa-file-alt d-block mb-2" style="font-size: 32px;"></i>Nenhum orçamento ou pedido vinculado.</div>`;
    return;
  }

  const totalFiltrado = orders.reduce((a, o) => a + o.totalGeral, 0);

  // Lógica de paginação local
  const totalPages = Math.ceil(orders.length / ordPageSize) || 1;
  if (ordCurrentPage > totalPages) ordCurrentPage = totalPages;
  if (ordCurrentPage < 1) ordCurrentPage = 1;

  const paginated = orders.slice((ordCurrentPage - 1) * ordPageSize, ordCurrentPage * ordPageSize);

  body.innerHTML = `
    <div class="table-responsive rounded border bg-white">
      <table class="table table-hover table-striped align-middle m-0" style="font-size:13.5px;">
        <thead class="thead-light">
          <tr>
            <th style="width: 100px;">Cód.</th>
            <th style="width: 130px;">Cód. Interno</th>
            <th style="width: 110px;">Data</th>
            <th>Cliente</th>
            <th>Vendedor</th>
            <th class="text-right" style="width: 120px;">Produtos</th>
            <th class="text-right" style="width: 120px;">Serviços</th>
            <th class="text-right" style="width: 110px;">Descontos</th>
            <th class="text-right" style="width: 130px;">Total Geral</th>
            <th class="text-center" style="width: 140px;">Situação</th>
          </tr>
        </thead>
        <tbody>
          ${paginated.map(ord => {
            return `
              <tr>
                <td class="font-weight-bold text-primary">${ord.id}</td>
                <td class="font-weight-bold text-dark">${ord.id_interna}</td>
                <td class="text-muted">${fmtDate(ord.date)}</td>
                <td class="text-muted font-weight-bold">${ord.cliente}</td>
                <td class="text-muted">${ord.vendedor}</td>
                <td class="text-right text-muted">${fmt(ord.totalProdutos)}</td>
                <td class="text-right text-muted">${fmt(ord.totalServicos)}</td>
                <td class="text-right text-danger">${fmt(ord.descontos)}</td>
                <td class="text-right font-weight-bold text-dark">${fmt(ord.totalGeral)}</td>
                <td class="text-center">${pill(ord.status)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr class="bg-light font-weight-bold" style="border-top: 2px solid #dee2e6;">
            <td colspan="8" class="text-right py-3 text-uppercase small text-muted">TOTAL EXIBIDO:</td>
            <td class="text-right text-primary py-3 font-weight-bold" style="font-size: 16px;">${fmt(totalFiltrado)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;

  // Gera e atualiza a paginação no DOM
  const paginationEl = document.getElementById('ordPagination');
  if (paginationEl) {
    paginationEl.innerHTML = buildPaginationHTML(ordCurrentPage, totalPages, 'changeOrdPage');
  }
}

// Renderiza a aba Ordens de Produção
function renderProduction(prodOrders) {
  const body = document.getElementById('productionBody');
  if (!prodOrders.length) {
    body.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted"><i class="fas fa-industry d-block mb-2" style="font-size: 32px;"></i>Nenhuma ordem de produção vinculada a este projeto.</td></tr>`;
    return;
  }

  body.innerHTML = prodOrders.map(n => renderNodeFlat(n, 0, null)).join('');
}

const STATUS_PROGRESS = { concluido:100, entregue:100, andamento:55, planejado:0, cancelado:0, pausado:30 };
const PROG_CLASS = { concluido:'prog-success', entregue:'prog-success', andamento:'prog-warning', planejado:'prog-info', cancelado:'prog-danger' };

function renderNodeFlat(node, depth, parentId = null) {
  const hasChildren = node.children && node.children.length > 0;
  const trId = 'tr_' + node.id;
  
  // Resolve o progresso e a classe da barra
  let prog = 0;
  let progCls = 'prog-info';
  if (depth === 0) {
    prog = node.progress !== undefined ? node.progress : (STATUS_PROGRESS[node.status] || 0);
    progCls = PROG_CLASS[node.status] || 'prog-info';
  } else {
    // Para operações internas
    const sit = String(node.status).toUpperCase().trim();
    if (sit === 'FINALIZADA' || sit === 'FINALIZADO' || sit === 'CONCLUÍDA' || sit === 'CONCLUIDA' || sit === 'CONCLUIDO') {
      prog = 100;
      progCls = 'prog-success';
    } else if (sit === 'EM ANDAMENTO' || sit === 'INICIADA' || sit === 'APONTADA') {
      prog = 50;
      progCls = 'prog-warning';
    } else {
      prog = 0;
      progCls = 'prog-info';
    }
  }

  let rowClasses = [];
  if (depth > 0) {
    rowClasses.push('hidden-row');
    rowClasses.push(`child-of-${parentId}`);
  }
  if (depth === 0) {
    rowClasses.push('conta-titular');
  } else {
    rowClasses.push('conta-operacional');
  }

  const classStr = rowClasses.join(' ');
  const paddingLeft = depth * 25;
  const toggleHtml = hasChildren
    ? `<span class="toggle-btn" onclick="toggleTreeNode('${node.id}', this)">+</span>`
    : `<span style="display: inline-block; width: 20px;"></span>`;

  let currentTr = `
    <tr id="${trId}" class="${classStr}" data-depth="${depth}" data-node-id="${node.id}">
      <td>
        <div style="padding-left: ${paddingLeft}px; display: flex; align-items: center;">
          ${toggleHtml}
          ${depth === 0 
            ? `<i class="fas fa-industry text-primary mr-2" style="font-size: 13px;"></i>` 
            : `<i class="fas fa-cog text-secondary mr-2" style="font-size: 11px;"></i>`
          }
          <span class="conta-codigo font-weight-bold ${depth === 0 ? 'text-primary' : 'text-secondary'}">${node.code}</span>
        </div>
      </td>
      <td>
        ${depth === 0 
          ? `<span class="font-weight-bold text-dark">${node.productCode}</span> - <span class="text-muted">${node.productName}</span>` 
          : `<span class="text-muted font-weight-bold">${node.productName}</span>`
        }
      </td>
      <td>${node.qty !== undefined ? node.qty + ' ' + node.unit : '—'}</td>
      <td class="text-center">${node.startDate ? fmtDate(node.startDate) + ' <i class="fas fa-long-arrow-alt-right mx-1 text-muted"></i> ' + fmtDate(node.endDate) : '—'}</td>
      <td>
        <div class="d-flex align-items-center justify-content-center" style="gap: 8px;">
          <div class="tree-progress-bar" style="width: 60px; height: 6px; background: #e9ecef; border-radius: 10px; overflow: hidden;">
            <div class="tree-progress-bar-fill ${progCls}" style="height: 100%; border-radius: 10px; width: ${prog}%;"></div>
          </div>
          <span class="progress-label font-weight-bold" style="font-size: 11px;">${prog}%</span>
        </div>
      </td>
      <td class="text-right font-weight-bold text-success">${depth === 0 ? fmt(node.cost) : '—'}</td>
      <td class="text-center">${pill(node.status)}</td>
      <td class="text-center">—</td>
    </tr>
  `;

  let childrenTrs = '';
  if (hasChildren) {
    childrenTrs = node.children.map(child => renderNodeFlat(child, depth + 1, node.id)).join('');
  }

  return currentTr + childrenTrs;
}

function toggleTreeNode(nodeId, btn) {
  const isExpanded = btn.textContent === '-';
  if (isExpanded) {
    btn.textContent = '+';
    collapseDescendants(nodeId);
  } else {
    btn.textContent = '-';
    expandDirectChildren(nodeId);
  }
}

function collapseDescendants(nodeId) {
  const children = document.querySelectorAll(`.child-of-${nodeId}`);
  children.forEach(row => {
    row.classList.add('hidden-row');
    const childNodeId = row.getAttribute('data-node-id');
    if (childNodeId) {
      const childBtn = row.querySelector('.toggle-btn');
      if (childBtn && childBtn.textContent === '-') {
        childBtn.textContent = '+';
      }
      collapseDescendants(childNodeId);
    }
  });
}

function expandDirectChildren(nodeId) {
  const children = document.querySelectorAll(`.child-of-${nodeId}`);
  children.forEach(row => {
    row.classList.remove('hidden-row');
    const childNodeId = row.getAttribute('data-node-id');
    if (childNodeId) {
      const childBtn = row.querySelector('.toggle-btn');
      if (childBtn && childBtn.textContent === '-') {
        expandDirectChildren(childNodeId);
      }
    }
  });
}

function toggleAllNodes() {
  allExpanded = !allExpanded;
  const rows = document.querySelectorAll('#productionBody tr');
  const btns = document.querySelectorAll('#productionBody .toggle-btn');

  rows.forEach(row => {
    if (allExpanded) {
      row.classList.remove('hidden-row');
    } else {
      const depth = parseInt(row.getAttribute('data-depth') || '0');
      if (depth > 0) {
        row.classList.add('hidden-row');
      }
    }
  });

  btns.forEach(btn => {
    btn.textContent = allExpanded ? '-' : '+';
  });

  document.getElementById('expandBtn').innerHTML = allExpanded ? '<i class="fas fa-angle-double-up mr-1"></i>Recolher Tudo' : '<i class="fas fa-angle-double-down mr-1"></i>Expandir Tudo';
}

// Expõe as funções que interagem com o HTML no escopo global
window.onFilialChange = onFilialChange;
window.onProjectChange = onProjectChange;
window.applyFinanceFilters = applyFinanceFilters;
window.toggleAllNodes = toggleAllNodes;
window.toggleTreeNode = toggleTreeNode;

// Inicializa os filtros e eventos do dashboard
$(document).ready(function() {
    if ($.fn.select2) {
        // Inicializa cada select2 de forma individual e configurada corretamente
        $('.select2').each(function() {
            const isMultiple = $(this).attr('multiple') === 'multiple';
            const placeholder = $(this).attr('data-placeholder') || $(this).data('placeholder') || '';
            const minResults = $(this).attr('data-minimum-results-for-search') === 'Infinity' ? Infinity : undefined;
            
            $(this).select2({
                theme: 'bootstrap4',
                width: '100%',
                placeholder: placeholder,
                allowClear: isMultiple,
                closeOnSelect: !isMultiple,
                minimumResultsForSearch: minResults
            });
        });
    }

    // Define a data inicial como o primeiro dia do mês atual e a data final como hoje
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    
    const primeiroDia = `${ano}-${mes}-01`;
    const dataAtual = `${ano}-${mes}-${dia}`;
    
    const deInput = document.getElementById('periodoDe');
    const ateInput = document.getElementById('periodoAte');
    if (deInput) deInput.value = primeiroDia;
    if (ateInput) ateInput.value = dataAtual;

    carregarFiliaisBanco();
    carregarCentrosCustoBanco();
    carregarPlanosFinanceirosBanco();

    let dateFilterTimeout;
    function aplicarFiltroComDebounce() {
        clearTimeout(dateFilterTimeout);
        dateFilterTimeout = setTimeout(function() {
            const projectSelect = document.getElementById('projectSelect');
            const projectId = projectSelect ? projectSelect.value : "";
            loadProject(projectId);
        }, 1000);
    }

    $('#periodoDe, #periodoAte').on('input change', aplicarFiltroComDebounce);

    $('#activitySelect').on('change', function() {
        const projectSelect = document.getElementById('projectSelect');
        const projectId = projectSelect ? projectSelect.value : "";
        loadProject(projectId);
    });

    // Escuta alteração nos filtros de abas financeiras locais
    $('#revCcSelect, #revPlanoSelect, #expCcSelect, #expPlanoSelect').on('change', function() {
        revCurrentPage = 1;
        expCurrentPage = 1;
        atualizarInterfaceFinanceira();
    });

    // Escuta alteração na situação ou tipo de data que exige nova busca na API
    $('#revStatusSelect, #expStatusSelect, #revDateTypeSelect, #expDateTypeSelect').on('change', function() {
        const projectSelect = document.getElementById('projectSelect');
        const projectId = projectSelect ? projectSelect.value : "";
        loadProject(projectId);
    });

    // Escuta a busca de texto rápida local para cada aba
    $('#revTextSearch, #expTextSearch').on('input', function() {
        revCurrentPage = 1;
        expCurrentPage = 1;
        atualizarInterfaceFinanceira();
    });

    // Escuta alteração da quantidade de registros por página
    $('#revPageSizeSelect').on('change', function() {
        revPageSize = parseInt($(this).val()) || 15;
        revCurrentPage = 1;
        renderRevenues(lastFilteredRevenues);
    });

    $('#expPageSizeSelect').on('change', function() {
        expPageSize = parseInt($(this).val()) || 15;
        expCurrentPage = 1;
        renderExpenses(lastFilteredExpenses);
    });

    // Escuta alteração no filtro de situação dos orçamentos/pedidos
    $('#orderStatusFilter').on('change', function() {
        ordCurrentPage = 1;
        const projectSelect = document.getElementById('projectSelect');
        const projectId = projectSelect ? projectSelect.value : "";
        const filialSelect = document.getElementById('filialSelect');
        const filialIdSelected = filialSelect ? filialSelect.value : "";
        carregarPedidosDashboard(projectId, filialIdSelected);
    });

    // Escuta alteração da quantidade de registros por página de pedidos
    $('#ordPageSizeSelect').on('change', function() {
        ordPageSize = parseInt($(this).val()) || 15;
        ordCurrentPage = 1;
        renderOrders(lastFilteredOrders);
    });

    // Escuta cliques nos botões de exportação para Excel
    $('#btnExportRevenues').on('click', function() {
        exportToExcel('revenues');
    });

    $('#btnExportExpenses').on('click', function() {
        exportToExcel('expenses');
    });
});

// Exporta os dados filtrados das abas financeiras para o formato Excel
function exportToExcel(type) {
  if (typeof XLSX === 'undefined') {
    alert('Biblioteca de exportação XLSX não carregada.');
    return;
  }

  let dataToExport = [];
  let filename = '';
  let sheetName = '';

  const projectSelect = document.getElementById('projectSelect');
  const projectText = projectSelect?.options[projectSelect.selectedIndex]?.text || '';
  const filialSelect = document.getElementById('filialSelect');
  const filialText = filialSelect?.options[filialSelect.selectedIndex]?.text || 'Todas as filiais';
  const de = document.getElementById('periodoDe')?.value || '';
  const ate = document.getElementById('periodoAte')?.value || '';

  // Metadados comuns para o cabeçalho do arquivo Excel
  const metadata = [
    ['Relatório de Projetos - SaxWeb'],
    ['Filial:', filialText],
    ['Projeto:', projectText || 'Todos os projetos'],
    ['Período:', `${de ? fmtDate(de) : 'Início'} até ${ate ? fmtDate(ate) : 'Fim'}`],
    ['Exportado em:', new Date().toLocaleString('pt-BR')],
    []
  ];

  if (type === 'revenues') {
    filename = `Receitas_Projeto_${new Date().getTime()}.xlsx`;
    sheetName = 'Receitas';

    metadata.forEach(row => dataToExport.push(row));

    // Cabeçalho da tabela de receitas
    dataToExport.push(['Documento', 'Cliente', 'Centro de Custo', 'Vencimento', 'Valor', 'Valor Pago', 'Status']);

    if (lastFilteredRevenues && lastFilteredRevenues.length > 0) {
      lastFilteredRevenues.forEach(r => {
        const descCC = obterDescricaoCC(r.ccId);
        const ccLabel = descCC ? `${r.ccId} - ${descCC}` : (r.ccId || 'Geral');
        const statusLabel = STATUS_LABEL[r.status] || r.status;
        const dataFmt = r.date ? fmtDate(r.date) : '—';
        
        dataToExport.push([
          r.documento || '—',
          r.customer || '—',
          ccLabel,
          dataFmt,
          r.value,
          r.status === 'pago' ? (r.valorPago || r.value) : 0,
          statusLabel
        ]);
      });
    } else {
      dataToExport.push(['Nenhum registro encontrado']);
    }
  } else if (type === 'expenses') {
    filename = `Despesas_Projeto_${new Date().getTime()}.xlsx`;
    sheetName = 'Despesas';

    metadata.forEach(row => dataToExport.push(row));

    // Cabeçalho da tabela de despesas
    dataToExport.push(['Documento', 'Fornecedor', 'Centro de Custo', 'Vencimento', 'Valor', 'Valor Pago', 'Status']);

    if (lastFilteredExpenses && lastFilteredExpenses.length > 0) {
      lastFilteredExpenses.forEach(e => {
        const descCC = obterDescricaoCC(e.ccId);
        const ccLabel = descCC ? `${e.ccId} - ${descCC}` : (e.ccId || 'Geral');
        const statusLabel = STATUS_LABEL[e.status] || e.status;
        const dataFmt = e.date ? fmtDate(e.date) : '—';
        
        dataToExport.push([
          e.documento || '—',
          e.supplier || '—',
          ccLabel,
          dataFmt,
          e.value,
          e.status === 'pago' ? (e.valorPago || e.value) : 0,
          statusLabel
        ]);
      });
    } else {
      dataToExport.push(['Nenhum registro encontrado']);
    }
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(dataToExport);

  // Calcula a largura adequada para cada coluna baseado no conteúdo
  const colWidths = dataToExport.reduce((widths, row) => {
    row.forEach((cell, i) => {
      const value = cell ? cell.toString() : '';
      const length = typeof cell === 'number' ? value.length + 5 : value.length;
      widths[i] = Math.max(widths[i] || 0, length);
    });
    return widths;
  }, []);

  ws['!cols'] = colWidths.map(w => ({ wch: Math.min(Math.max(w + 2, 10), 50) }));

  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}
