import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";

let currentBlocos = [];
let currentPlanosDashboard = [];
let currentValoresVariaveis = {};
let isLoading = false;

function showLoading() {
  isLoading = true;
  const loadingEl = document.getElementById("loading");
  if (loadingEl) loadingEl.style.display = "flex";
  document.body.classList.add("loading");
  setFiltrosDisabled(true);
}


function hideLoading() {
  isLoading = false;
  const loadingEl = document.getElementById("loading");
  if (loadingEl) loadingEl.style.display = "none";
  document.body.classList.remove("loading");
  setFiltrosDisabled(false);
}

function setFiltrosDisabled(disabled) {
  const ids = ["modelo", "filial", "projeto", "centro_custo", "mes", "ano", "todos_planos", "competencia_pagamento", "btn-gerar"];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.disabled = disabled;
      if ($(el).hasClass("select2-hidden-accessible")) {
        $(el).prop("disabled", disabled);
      }
    }
  });
}

function GetModelos() {
  return api_get("/dre_modelo/", { ativo: "S", limit: 1000 })
    .then((response) => {
      const select = document.getElementById("modelo");
      if (select && response && Array.isArray(response.data)) {
        select.innerHTML = '<option value="">Selecione um modelo</option>';
        response.data.forEach((modelo) => {
          const option = new Option(modelo.nome, modelo.codigo, false, false);
          $(select).append(option);
        });
        $(select).trigger('change.select2');
      }
    })
    .catch((error) => console.error("Erro ao carregar modelos de DRE:", error));
}

function GetEmpresa() {
  return api_get("/empresa/", { situacao: "A" })
    .then((response) => {
      const select = document.getElementById("filial");
      if (select && response && Array.isArray(response.data)) {
        select.innerHTML = '<option value="">Todas as filiais</option>';
        response.data.forEach((empresa) => {
          const option = new Option(empresa.nome_fantasia || empresa.razao_social, empresa.codigo, false, false);
          $(select).append(option);
        });
        $(select).trigger('change.select2');
      }
    })
    .catch((error) => console.error("Erro ao carregar empresas:", error));
}

function GetProjeto() {
  return api_get("/projeto/", { ativo: "S" })
    .then((response) => {
      const select = document.getElementById("projeto");
      if (select && response && Array.isArray(response.data)) {
        select.innerHTML = '<option value="">Todos os Projetos</option>';
        response.data.forEach((projeto) => {
          const option = new Option(projeto.descricao, projeto.id_projeto, false, false);
          $(select).append(option);
        });
        $(select).trigger('change.select2');
      }
    })
    .catch((error) => console.error("Erro ao carregar projetos:", error));
}

function GetCentroCusto() {
  return api_get("/centro_custo/", { ativo: "S", limit: 1000 })
    .then((response) => {
      const select = document.getElementById("centro_custo");
      if (select && response && Array.isArray(response.data)) {
        select.innerHTML = '<option value="">Todos os Centros de Custos</option>';
        response.data.forEach((cc) => {
          const option = new Option(cc.nome, cc.codigo, false, false);
          $(select).append(option);
        });
        $(select).trigger('change.select2');
      }
    })
    .catch((error) => console.error("Erro ao carregar centros de custo:", error));
}

/**
 * Calcula o saldo consolidado de um conjunto de contas a partir dos dados do Dashboard de Competência.
 * Garante que:
 * 1. Não haja dupla contagem caso o usuário tenha selecionado pai e filho no mesmo bloco.
 * 2. Se a conta selecionada existir no retorno do dashboard, utiliza o saldo consolidado já calculado por ele.
 * 3. Se a conta selecionada for sintética mas não constar diretamente, soma os filhos analíticos correspondentes.
 */
function calcularValorContasBloco(contasBloco, planosDashboard) {
  if (!contasBloco || !contasBloco.length || !planosDashboard || !planosDashboard.length) {
    return 0;
  }

  const planosPorCodigo = new Map();
  planosDashboard.forEach((p) => {
    planosPorCodigo.set(p.COD_CONTABIL, p);
  });

  // Filtra apenas as contas mais abrangentes para evitar sobreposição interna
  const contasRaiz = contasBloco.filter((cod) => {
    return !contasBloco.some((outro) => outro !== cod && cod.startsWith(outro + '.'));
  });

  let totalSaldo = 0;

  contasRaiz.forEach((cod) => {
    if (planosPorCodigo.has(cod)) {
      const plano = planosPorCodigo.get(cod);
      const saldo = parseFloat(plano.saldo) || 0;
      totalSaldo += saldo;
    } else {
      // Se a conta não veio diretamente no array, busca filhos dela
      const filhos = planosDashboard.filter((p) => p.COD_CONTABIL.startsWith(cod + '.'));
      const filhosRaiz = filhos.filter((f) => {
        return !filhos.some((outro) => outro !== f && f.COD_CONTABIL.startsWith(outro.COD_CONTABIL + '.'));
      });
      filhosRaiz.forEach((f) => {
        totalSaldo += parseFloat(f.saldo) || 0;
      });
    }
  });

  return totalSaldo;
}

function formatValor(valor) {
  const isNegativo = valor < 0;
  const sinal = isNegativo ? '-' : '';
  const classe = isNegativo ? 'valor-negativo' : 'valor-positivo';
  return '<span class="' + classe + '">' + sinal + 'R$ ' + Math.abs(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + '</span>';
}

function tipoLabel(tipo) {
  if (tipo === 'contas') return 'Contas';
  if (tipo === 'variavel') return 'Variável';
  if (tipo === 'formula') return 'Fórmula';
  return tipo;
}

function isVariavelCmv(bloco) {
  const ident = bloco.variavel_identificador || (bloco.variavel ? bloco.variavel.identificador : null);
  return bloco.tipo === 'variavel' && ident && String(ident).trim().toLowerCase() === 'cmv';
}

function recalcular() {
  const valoresPorOrdem = {};

  currentBlocos.forEach((bloco) => {
    let valorFinal = 0;

    if (bloco.tipo === 'contas') {
      const saldoContabil = calcularValorContasBloco(bloco.contas || [], currentPlanosDashboard);
      // Regra contábil: despesa é negativo e receita é positivo.
      // Se o saldo contábil for negativo (despesa no dashboard), permanece sempre negativo.
      // Se for receita (saldo positivo) e o bloco estiver configurado com sinal '-', inverte para negativo.
      if (saldoContabil < 0) {
        valorFinal = saldoContabil;
      } else if (bloco.sinal === '-') {
        valorFinal = -saldoContabil;
      } else {
        valorFinal = saldoContabil;
      }
    } else if (bloco.tipo === 'variavel') {
      let val = 0;
      if (isVariavelCmv(bloco) && currentValoresVariaveis['cmv'] !== undefined) {
        val = currentValoresVariaveis['cmv'];
      } else {
        const input = document.querySelector('.variavel-input[data-ordem="' + bloco.ordem + '"]');
        if (input) {
          val = parseFloat(String(input.value).replace(/\./g, '').replace(',', '.')) || 0;
        }
      }
      valorFinal = (bloco.sinal === '-') ? -Math.abs(val) : val;
    } else if (bloco.tipo === 'formula') {
      valorFinal = (bloco.formula || []).reduce((acc, ref) => {
        const blocoOrigem = currentBlocos.find((b) => b.ordem == ref.bloco_ordem);
        const valorRef = valoresPorOrdem[ref.bloco_ordem] || 0;

        let valorAComputar = 0;
        if (blocoOrigem && blocoOrigem.tipo === 'formula') {
          // Bloco anterior de fórmula já é um resultado acumulado
          valorAComputar = (ref.operador === '-') ? -valorRef : valorRef;
        } else {
          // Bloco anterior de contas ou variável:
          // Se o operador for '-', subtrai a magnitude do bloco (abate da DRE).
          // Se for '+', soma o valor contábil (despesa abate, receita soma).
          if (ref.operador === '-') {
            valorAComputar = -Math.abs(valorRef);
          } else {
            valorAComputar = valorRef;
          }
        }

        return acc + valorAComputar;
      }, 0);
    }

    valoresPorOrdem[bloco.ordem] = valorFinal;

    const cell = document.querySelector('.valor-dre[data-ordem="' + bloco.ordem + '"]');
    if (cell) cell.innerHTML = formatValor(valorFinal);
  });

  return valoresPorOrdem;
}

function renderDreTable(blocos, valoresPorOrdem) {
  const tbody = document.getElementById("tabela-dre-body");
  tbody.innerHTML = '';

  if (!blocos.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">Este modelo não possui blocos configurados.</td></tr>';
    return;
  }

  blocos.forEach((bloco) => {
    const tr = document.createElement('tr');
    if (bloco.destaque) tr.classList.add('destaque');

    const isCmv = isVariavelCmv(bloco);

    const valorCelula = (bloco.tipo === 'variavel' && !isCmv)
      ? '<input type="text" class="form-control form-control-sm variavel-input" data-ordem="' + bloco.ordem + '" value="0,00">'
      : '<span class="valor-dre" data-ordem="' + bloco.ordem + '">' + formatValor(valoresPorOrdem[bloco.ordem] || 0) + '</span>';

    const valorBloco = valoresPorOrdem[bloco.ordem] || 0;
    const sinalBadge = (valorBloco < 0 || bloco.sinal === '-') ? '-' : '+';

    tr.innerHTML =
      '<td>' + (bloco.nome || '') + '</td>' +
      '<td class="text-center"><span class="tipo-badge">' + tipoLabel(bloco.tipo) + '</span></td>' +
      '<td class="text-center"><span class="sinal-badge">' + sinalBadge + '</span></td>' +
      '<td class="valor-dre" data-ordem="' + (bloco.tipo === 'variavel' && !isCmv ? '' : bloco.ordem) + '" style="text-align:right;">' + valorCelula + '</td>';

    tbody.appendChild(tr);
  });

  document.querySelectorAll('.variavel-input').forEach((input) => {
    input.addEventListener('input', recalcular);
  });
}

function GerarDRE() {
  if (isLoading) return;

  const modeloId = document.getElementById("modelo").value;
  if (!modeloId) {
    toastr["warning"]("Selecione um modelo de DRE para gerar.", "Atenção");
    return;
  }

  showLoading();

  const filial = document.getElementById("filial").value;
  const projeto = document.getElementById("projeto").value;
  const centroCusto = document.getElementById("centro_custo").value;
  const mes = document.getElementById("mes").value;
  const ano = document.getElementById("ano").value;
  const todosPlanos = document.getElementById("todos_planos").checked;
  const competenciaPagamento = document.getElementById("competencia_pagamento").checked;

  const paramsDashboard = {
    filial,
    projeto,
    mes,
    ano,
    todos_planos: todosPlanos ? "S" : "N",
    competencia_pagamento: competenciaPagamento ? "S" : "N"
  };

  // Se o usuário selecionou um centro de custo específico, envia o parâmetro.
  // Caso esteja em 'Todos os Centros de Custos' (vazio), o parâmetro não é enviado e o backend soma tudo.
  if (centroCusto && String(centroCusto).trim() !== "") {
    paramsDashboard.centro_custo = centroCusto;
  }

  console.log('[DRE] -> Iniciando GerarDRE()');
  console.log('[DRE] Filtros selecionados:', { modeloId, filial, projeto, centroCusto, mes, ano, todosPlanos, competenciaPagamento });

  api_get_id('/dre_modelo/', modeloId).then((modelo) => {
    currentBlocos = (modelo.blocos || []).slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
    console.log('[DRE] Blocos carregados do modelo:', currentBlocos);

    const temBlocoCmv = currentBlocos.some(isVariavelCmv);
    console.log('[DRE] Bloco com identificador CMV detectado?', temBlocoCmv);

    const promises = [
      api_get("/dashboard_competence/", paramsDashboard)
    ];

    if (temBlocoCmv) {
      const paramsCmv = { mes, ano };
      if (filial && String(filial).trim() !== "") paramsCmv.filial = filial;
      if (centroCusto && String(centroCusto).trim() !== "") paramsCmv.centro_custo = centroCusto;

      console.log('[DRE] Disparando requisição /dre_variavel/cmv com parâmetros:', paramsCmv);
      promises.push(api_get("/dre_variavel/cmv", paramsCmv));
    }

    return Promise.all(promises);
  }).then(([dashboard, cmvRes]) => {
    console.log('[DRE] Retorno Dashboard de Competência:', dashboard);
    currentPlanosDashboard = (dashboard && dashboard.success && Array.isArray(dashboard.data.planos))
      ? dashboard.data.planos
      : [];

    currentValoresVariaveis = {};
    if (cmvRes) {
      console.log('[DRE] Retorno da API CMV:', cmvRes);
      if (cmvRes.success) {
        currentValoresVariaveis['cmv'] = parseFloat(cmvRes.valor) || 0;
      }
    }

    console.log('[DRE] Valores de variáveis fixados:', currentValoresVariaveis);
    const valoresPorOrdem = recalcular();
    console.log('[DRE] Resultado do recálculo por ordem dos blocos:', valoresPorOrdem);
    renderDreTable(currentBlocos, valoresPorOrdem);
  }).catch((error) => {
    console.error("[DRE] Erro ao gerar DRE:", error);
    toastr["error"]("Erro ao gerar o DRE. Tente novamente.", "Erro");
  }).finally(() => {
    hideLoading();
  });
}

$(document).ready(function () {
  $('.select2').select2({
    theme: 'bootstrap4',
    width: '100%'
  });

  Promise.all([GetModelos(), GetEmpresa(), GetProjeto(), GetCentroCusto()]);

  document.getElementById("btn-gerar").addEventListener("click", GerarDRE);
});
