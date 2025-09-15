import { api_get } from "../../helpers/api/get.js";

let isLoading = false;
let currentRequestId = 0;

function GetEmpresa() {
  return new Promise((resolve) => {
    api_get("/empresa/", { situacao: "A" })
      .then((response) => {
        const filialSelect = document.getElementById("filial");

        if (filialSelect) {
          filialSelect._defaultHTML =
            '<option value="">Todas as filiais</option>';
          filialSelect.innerHTML = filialSelect._defaultHTML;

          const empresasOrdenadas = response.data.sort(
            (a, b) => a.codigo - b.codigo
          );

          empresasOrdenadas.forEach((empresa) => {
            const option = document.createElement("option");
            option.value = empresa.codigo;
            option.textContent = empresa.nome_fantasia || empresa.razao_social;
            filialSelect.appendChild(option);
          });

          filialSelect.value = "1";
        }
        resolve();
      })
      .catch((error) => {
        console.error("Erro ao carregar empresas:", error);
        resolve();
      });
  });
}

function GetProjeto() {
  return new Promise((resolve) => {
    api_get("/projeto/", { ativo: "S" })
      .then((response) => {
        const projetoSelect = document.getElementById("projeto");

        if (projetoSelect) {
          projetoSelect._defaultHTML =
            '<option value="">Todos os Projetos</option>';
          projetoSelect.innerHTML = projetoSelect._defaultHTML;

          const projetoOrdenados = response.data.sort(
            (a, b) => a.id_projeto - b.id_projeto
          );

          projetoOrdenados.forEach((projeto) => {
            const option = document.createElement("option");
            option.value = projeto.id_projeto;
            option.textContent = projeto.descricao;
            projetoSelect.appendChild(option);
          });
        }
        resolve();
      })
      .catch((error) => {
        console.error("Erro ao carregar projetos:", error);
        resolve();
      });
  });
}

function showLoading() {
  isLoading = true;
  document.getElementById("loading").style.display = "block";
  document.body.classList.add("loading");
}

function hideLoading() {
  isLoading = false;
  document.getElementById("loading").style.display = "none";
  document.body.classList.remove("loading");
}

function CarregarDadosDashboard() {
  if (isLoading) {
    //console.log('Requisição já em andamento, ignorando...');
    return;
  }

  const requestId = ++currentRequestId;
  //console.log(`Iniciando requisição #${requestId}`);

  showLoading();

  const filial = document.getElementById("filial").value;
  const projeto = document.getElementById("projeto").value;
  const mes = document.getElementById("mes").value;
  const ano = document.getElementById("ano").value;

  //console.log('Carregando dados com filtros:', { filial, projeto, mes, ano });

  const loadingText = document.querySelector("#loading .text-center");
  if (loadingText) {
    loadingText.textContent = `Carregando dados para ${mes}/${ano}...`;
  }

  api_get("/dashboard_competence/", {
    filial,
    projeto,
    mes,
    ano,
  })
    .then((response) => {
      //console.log(`Resposta recebida para requisição #${requestId}:`, response);

      if (requestId !== currentRequestId) {
        //console.log(`Resposta #${requestId} ignorada (requisição mais recente: #${currentRequestId})`);
        return;
      }

      if (response.success) {
        AtualizarCards(response.data.totais, response.data.competencia);
        PreencherTabelaPlanos(response.data.planos);
      } else {
        alert("Erro ao carregar dados: " + response.message);
      }
    })
    .catch((error) => {
      console.error("Erro na requisição:", error);

      if (requestId === currentRequestId) {
        alert(
          "Erro ao carregar dados do dashboard. Entre em contato com o suporte."
        );
      }
    })
    .finally(() => {
      if (requestId === currentRequestId) {
        hideLoading();
      }
    });
}

function AtualizarCards(totais, competencia) {
    // Atualizar card de Receitas
    const receitaCard = document.querySelector(".receita-card");
    if (receitaCard) {
        const valorReceita = parseFloat(totais.receitas);
        const sinal = valorReceita < 0 ? "-" : "";
        receitaCard.querySelector(".card-value").textContent = `R$ ${sinal} ${Math.abs(
            valorReceita
        ).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
        receitaCard.querySelector(
            ".card-text"
        ).textContent = `Competência ${competencia}`;
    }

    // Atualizar card de Despesas
    const despesaCard = document.querySelector(".despesa-card");
    if (despesaCard) {
        const valorDespesa = parseFloat(totais.despesas);
        const sinal = valorDespesa < 0 ? "-" : "";
        despesaCard.querySelector(".card-value").textContent = `R$ ${sinal} ${Math.abs(
            valorDespesa
        ).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
        despesaCard.querySelector(
            ".card-text"
        ).textContent = `Competência ${competencia}`;
    }

    // Atualizar card de Resultado Operacional
    const resultadoCard = document.querySelector(".resultado-card");
    if (resultadoCard) {
        const resultado = parseFloat(totais.resultado);
        const sinal = resultado < 0 ? "-" : "";
        resultadoCard.querySelector(".card-value").textContent = `R$ ${sinal} ${Math.abs(
            resultado
        ).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
        resultadoCard.querySelector(
            ".card-text"
        ).textContent = `Competência ${competencia}`;
    }
}

function PreencherTabelaPlanos(planos) {
    const tbody = document.querySelector(".table-contas tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (!planos || planos.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" class="text-center py-4">
                    Nenhum plano financeiro encontrado para os filtros selecionados.
                </td>
            </tr>
        `;
        return;
    }

    // Filtrar planos para exibir apenas os que têm saldo (para tipos 'O')
    const planosFiltrados = planos.filter((plano) => {
        // Manter todos os planos titulares
        if (plano.TIPO === "T") {
            return true;
        }

        // Para planos operacionais, verificar se têm saldo
        if (plano.TIPO === "O") {
            const saldo = parseFloat(plano.saldo);
            return Math.abs(saldo) > 0.01; // Considera valores acima de 1 centavo
        }

        return false;
    });

    if (planosFiltrados.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" class="text-center py-4">
                    Nenhum plano financeiro com movimentação encontrado para os filtros selecionados.
                </td>
            </tr>
        `;
        return;
    }

    // Mapa para controlar quais planos têm filhos
    const planosComFilhos = new Map();
    const planosPorCodigo = new Map();

    planosFiltrados.forEach((plano) => {
        const partesCodigo = plano.COD_CONTABIL.split(".");
        const nivel = partesCodigo.length;

        // Verificar se este plano tem filhos (apenas entre os planos filtrados)
        const temFilhos = planosFiltrados.some(
            (p) =>
                p.COD_CONTABIL.startsWith(plano.COD_CONTABIL + ".") &&
                p.COD_CONTABIL.split(".").length === nivel + 1
        );

        planosComFilhos.set(plano.COD_CONTABIL, temFilhos);
        planosPorCodigo.set(plano.COD_CONTABIL, plano);
    });

    // Função para determinar se um plano deve ser exibido inicialmente
    function deveExibirInicialmente(codigo) {
        return true;
    }

    planosFiltrados.forEach((plano) => {
        const partesCodigo = plano.COD_CONTABIL.split(".");
        const nivel = partesCodigo.length;
        const nivelClass = `nivel-${nivel}`;

        const tr = document.createElement("tr");

        if (plano.TIPO === "T") {
            tr.className = "conta-titular";
        } else {
            tr.className = "conta-operacional";
        }

        // Verificar se este plano tem filhos
        const temFilhos = planosComFilhos.get(plano.COD_CONTABIL);

        // Determinar se deve exibir inicialmente - SEMPRE TRUE
        const exibirInicialmente = deveExibirInicialmente(plano.COD_CONTABIL);

        // Calcular valores e estilos
        const saldo = parseFloat(plano.saldo);
        const isNegativo = saldo < 0;
        const valorClass = isNegativo ? 'valor-negativo' : '';
        const sinal = isNegativo ? '-' : '';

        tr.innerHTML = `
            <td>
                <div class="conta-nome ${nivelClass}" ${temFilhos ? `onclick="toggleContas('${plano.COD_CONTABIL}', this.querySelector('.toggle-btn'))" style="cursor: pointer;"` : ''}>
                    ${temFilhos ? `<span class="toggle-btn">-</span>` : `<span class="toggle-btn" style="visibility: hidden;">+</span>`}
                    <span class="conta-codigo">${plano.COD_CONTABIL}</span>
                    ${plano.NOME}
                </div>
            </td>
            <td class="valor-conta ${valorClass}">${sinal}R$ ${Math.abs(saldo).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
            <td class="text-center">
                <span class="badge badge-tipo ${plano.RECEITA_DESPESA === "R" ? "badge-success" : "badge-danger"}">
                    ${plano.RECEITA_DESPESA === "R" ? "Receita" : "Despesa"}
                </span>
            </td>
        `;

        tr.id = `plano-${plano.COD_CONTABIL}`;
        tr.setAttribute("data-nivel", nivel);
        tr.setAttribute("data-codigo", plano.COD_CONTABIL);

        tbody.appendChild(tr);
    });
}

// Função para expandir/recolher todos os planos filhos
function toggleContas(codigoPai, btn) {
    // Prevenir que o evento de clique se propague para evitar múltiplas chamadas
    if (event) {
        event.stopPropagation();
    }
    
    const todasLinhas = document.querySelectorAll(".table-contas tbody tr");
    const linhaPai = document.getElementById(`plano-${codigoPai}`);
    
    if (!linhaPai) return;
    
    const nivelPai = parseInt(linhaPai.getAttribute("data-nivel"));

    // Verificar se está expandido (olha o primeiro filho)
    const primeiroFilho = Array.from(todasLinhas).find((tr) => {
        const codigo = tr.getAttribute("data-codigo");
        const nivel = parseInt(tr.getAttribute("data-nivel"));
        return codigo.startsWith(codigoPai + ".") && nivel === nivelPai + 1;
    });

    const estaExpandido = primeiroFilho && primeiroFilho.style.display !== "none";

    todasLinhas.forEach((tr) => {
        const codigo = tr.getAttribute("data-codigo");
        const nivel = parseInt(tr.getAttribute("data-nivel"));

        if (codigo.startsWith(codigoPai + ".") && nivel === nivelPai + 1) {
            if (estaExpandido) {
                tr.style.display = "none";
                toggleContasRecursivamente(codigo, true);
            } else {
                tr.style.display = "";
            }
        }
    });

    if (btn && btn.style.visibility !== "hidden") {
        btn.textContent = estaExpandido ? "+" : "-";
    }
}

function toggleContasRecursivamente(codigoPai, esconder) {
  const todasLinhas = document.querySelectorAll(".table-contas tbody tr");

  todasLinhas.forEach((tr) => {
    const codigo = tr.getAttribute("data-codigo");
    const nivel = parseInt(tr.getAttribute("data-nivel"));
    const nivelPai = codigoPai.split(".").length;

    if (codigo.startsWith(codigoPai + ".") && nivel === nivelPai + 1) {
      if (esconder) {
        tr.style.display = "none";
        toggleContasRecursivamente(codigo, true);
      } else {
        tr.style.display = "";
      }

      const toggleBtn = tr.querySelector(".toggle-btn");
      if (toggleBtn && toggleBtn.style.visibility !== "hidden") {
        toggleBtn.textContent = esconder ? "+" : "-";
      }
    }
  });
}

window.toggleContas = toggleContas;

function ConfigurarEventListeners() {
  const filialSelect = document.getElementById("filial");
  const projetoSelect = document.getElementById("projeto");
  const mesSelect = document.getElementById("mes");
  const anoSelect = document.getElementById("ano");
  const btnLimpar = document.getElementById("btn-limpar");

  let timeoutId;
  function debouncedCarregarDados() {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(CarregarDadosDashboard, 300);
  }

  if (filialSelect)
    filialSelect.addEventListener("change", debouncedCarregarDados);
  if (projetoSelect)
    projetoSelect.addEventListener("change", debouncedCarregarDados);
  if (mesSelect) mesSelect.addEventListener("change", debouncedCarregarDados);
  if (anoSelect) anoSelect.addEventListener("change", debouncedCarregarDados);

  if (btnLimpar) {
    btnLimpar.addEventListener("click", () => {
      if (filialSelect) filialSelect.value = "1";
      if (projetoSelect) projetoSelect.value = "";
      if (mesSelect) mesSelect.value = new Date().getMonth() + 1;
      if (anoSelect) anoSelect.value = new Date().getFullYear();

      CarregarDadosDashboard();
    });
  }
}

window.toggleContas = toggleContas;

$(document).ready(function () {
  //console.log('Documento pronto, inicializando dashboard...');

  Promise.all([GetEmpresa(), GetProjeto()])
    .then(() => {
      //console.log('Selects carregados, configurando eventos...');
      ConfigurarEventListeners();
      CarregarDadosDashboard();
    })
    .catch((error) => {
      //console.error('Erro ao inicializar dashboard:', error);
      hideLoading();
    });
});
