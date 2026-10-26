import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";

let currentBlocos = [];
let currentSaldoPorConta = {};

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

function GetMarca() {
  return api_get("/marca/", { ativo: "S", limit: 1000 })
    .then((response) => {
      const select = document.getElementById("marca");
      if (select && response && Array.isArray(response.data)) {
        select.innerHTML = '';
        response.data.forEach((marca) => {
          const option = new Option(marca.descricao, marca.codigo, false, false);
          $(select).append(option);
        });
        $(select).trigger('change.select2');
      }
    })
    .catch((error) => console.error("Erro ao carregar marcas:", error));
}

function contaOuFilha(codContabil, contasBloco) {
  return contasBloco.some((codigo) => codContabil === codigo || codContabil.indexOf(codigo + '.') === 0);
}

function somaContas(contasBloco, saldoPorConta) {
  if (!contasBloco || !contasBloco.length) return 0;
  let total = 0;
  Object.keys(saldoPorConta).forEach((codContabil) => {
    if (contaOuFilha(codContabil, contasBloco)) {
      total += saldoPorConta[codContabil];
    }
  });
  return total;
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

function recalcular() {
  const valoresPorOrdem = {};

  currentBlocos.forEach((bloco) => {
    let base = 0;

    if (bloco.tipo === 'contas') {
      base = somaContas(bloco.contas || [], currentSaldoPorConta);
    } else if (bloco.tipo === 'variavel') {
      const input = document.querySelector('.variavel-input[data-ordem="' + bloco.ordem + '"]');
      base = input ? (parseFloat(String(input.value).replace(',', '.')) || 0) : 0;
    } else if (bloco.tipo === 'formula') {
      base = (bloco.formula || []).reduce((acc, ref) => {
        const valorRef = valoresPorOrdem[ref.bloco_ordem] || 0;
        return acc + (ref.operador === '-' ? -valorRef : valorRef);
      }, 0);
    }

    const valor = (bloco.tipo === 'formula') ? base : base * (bloco.sinal === '-' ? -1 : 1);
    valoresPorOrdem[bloco.ordem] = valor;

    const cell = document.querySelector('.valor-dre[data-ordem="' + bloco.ordem + '"]');
    if (cell) cell.innerHTML = formatValor(valor);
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

    const valorCelula = (bloco.tipo === 'variavel')
      ? '<input type="text" class="form-control form-control-sm variavel-input" data-ordem="' + bloco.ordem + '" value="0,00">'
      : '<span class="valor-dre" data-ordem="' + bloco.ordem + '">' + formatValor(valoresPorOrdem[bloco.ordem] || 0) + '</span>';

    tr.innerHTML =
      '<td>' + (bloco.nome || '') + '</td>' +
      '<td class="text-center"><span class="tipo-badge">' + tipoLabel(bloco.tipo) + '</span></td>' +
      '<td class="text-center"><span class="sinal-badge">' + (bloco.sinal === '-' ? '-' : '+') + '</span></td>' +
      '<td class="valor-dre" data-ordem="' + (bloco.tipo === 'variavel' ? '' : bloco.ordem) + '" style="text-align:right;">' + valorCelula + '</td>';

    tbody.appendChild(tr);
  });

  document.querySelectorAll('.variavel-input').forEach((input) => {
    input.addEventListener('input', recalcular);
  });
}

function GerarDRE() {
  const modeloId = document.getElementById("modelo").value;
  if (!modeloId) {
    toastr["warning"]("Selecione um modelo de DRE para gerar.", "Atenção");
    return;
  }

  const filial = document.getElementById("filial").value;
  const projeto = document.getElementById("projeto").value;
  const marcaIds = $("#marca").val() || [];
  const mes = document.getElementById("mes").value;
  const ano = document.getElementById("ano").value;
  const todosPlanos = document.getElementById("todos_planos").checked;
  const competenciaPagamento = document.getElementById("competencia_pagamento").checked;

  const btn = document.getElementById("btn-gerar");
  btn.disabled = true;

  Promise.all([
    api_get_id('/dre_modelo/', modeloId),
    api_get("/dashboard_competence/", {
      filial,
      projeto,
      marca_id: marcaIds.join(','),
      mes,
      ano,
      todos_planos: todosPlanos ? "S" : "N",
      competencia_pagamento: competenciaPagamento ? "S" : "N"
    })
  ]).then(([modelo, dashboard]) => {
    currentBlocos = (modelo.blocos || []).slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));

    currentSaldoPorConta = {};
    if (dashboard && dashboard.success && Array.isArray(dashboard.data.planos)) {
      dashboard.data.planos.forEach((plano) => {
        currentSaldoPorConta[plano.COD_CONTABIL] = parseFloat(plano.saldo) || 0;
      });
    }

    const valoresPorOrdem = {};
    currentBlocos.forEach((bloco) => {
      let base = 0;
      if (bloco.tipo === 'contas') base = somaContas(bloco.contas || [], currentSaldoPorConta);
      else if (bloco.tipo === 'formula') {
        base = (bloco.formula || []).reduce((acc, ref) => {
          const valorRef = valoresPorOrdem[ref.bloco_ordem] || 0;
          return acc + (ref.operador === '-' ? -valorRef : valorRef);
        }, 0);
      }
      valoresPorOrdem[bloco.ordem] = (bloco.tipo === 'formula') ? base : base * (bloco.sinal === '-' ? -1 : 1);
    });

    renderDreTable(currentBlocos, valoresPorOrdem);
  }).catch((error) => {
    console.error("Erro ao gerar DRE:", error);
    toastr["error"]("Erro ao gerar o DRE. Tente novamente.", "Erro");
  }).finally(() => {
    btn.disabled = false;
  });
}

$(document).ready(function () {
  $('.select2').select2({
    theme: 'bootstrap4',
    width: '100%'
  });

  Promise.all([GetModelos(), GetEmpresa(), GetProjeto(), GetMarca()]);

  document.getElementById("btn-gerar").addEventListener("click", GerarDRE);
});
