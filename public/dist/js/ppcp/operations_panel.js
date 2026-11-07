import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { distribuirLotes, lotesConferem, resumoLotes } from "../helpers/buscas/lote_serie.js";

// Controle da tela do Painel de Operações (Kanban e Lista) do PPCP
$(document).ready(function () {
  // Estado global do painel
  let currentView = "board";
  let currentCell = "ALL";
  let selectedIds = new Set();
  let allOperations = [];
  let currentFilteredOps = [];
  let availableCells = [];
  let allMaquinas = [];
  let allMotivosPerda = [];

  // Controle do overlay de carregamento global idêntico ao dashboard de vendedores
  let activeRequests = 0;
  function showLoading(msg = "Carregando dados...") {
    activeRequests++;
    const loading = document.getElementById("loading");
    if (loading) {
      $(loading).find(".loading-text").text(msg);
      $(loading).stop(true, true).fadeIn(200);
    }
    document.body.classList.add("loading");
  }

  function hideLoading(force = false) {
    if (force) {
      activeRequests = 0;
    } else {
      activeRequests--;
    }
    if (activeRequests <= 0) {
      activeRequests = 0;
      const loading = document.getElementById("loading");
      if (loading) {
        $(loading).stop(true, true).fadeOut(200, function () {
          $(this).css("display", "none");
        });
      }
      document.body.classList.remove("loading");
    }
  }

  // Chamada de API GET com token JWT
  async function callApiGet(endpoint, params = {}, isSilent = false) {
    if (!isSilent) showLoading();
    try {
      if (typeof headers !== "undefined") {
        headers["x-access-token"] = localStorage.getItem("x-access-token");
      }
      const res = await api_get(endpoint, params);
      if (typeof res === "string" && res.startsWith("HTTP error:")) {
        throw new Error(res);
      }
      return res;
    } finally {
      if (!isSilent) hideLoading();
    }
  }

  // Chamada de API POST com token JWT (suporta isSilent para chamadas em background)
  async function callApiPost(endpoint, body = {}, isSilent = false, loadingMsg = "Processando apontamento...") {
    if (!isSilent) showLoading(loadingMsg);
    try {
      if (typeof headers !== "undefined") {
        headers["x-access-token"] = localStorage.getItem("x-access-token");
      }
      // 403 (caminho da permissão), 409 e 422 mostram o aviso da API antes de seguir com o erro
      const r = await api_requisicao("POST", endpoint, body);
      if (!r.ok) {
          if ([403, 409, 422].includes(r.status)) await avisarErroApi(r, "Não foi possível concluir");
          throw new Error(r.status === 403 ? "Sem permissão para esta operação." : (r.mensagem || `HTTP error: ${r.status}`));
      }
      return r.dados;
    } finally {
      if (!isSilent) hideLoading();
    }
  }

  // Inicializa relógio em tempo real
  function updateClock() {
    $("#clock").text(new Date().toLocaleTimeString("pt-BR"));
  }
  setInterval(updateClock, 1000);
  updateClock();

  // Formata tempo em relógio com contagem contínua de dias, horas, minutos e segundos (ex: 46d 20:31:45 ou 02:15:30)
  function formatTimerClock(ms) {
    const totalSec = Math.floor(Math.abs(ms) / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const pad = (n) => String(n).padStart(2, "0");

    if (days > 0) {
      return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  // Formata tempo decorrido mantendo padrão de dias e horas
  function formatDuration(ms) {
    return formatTimerClock(ms);
  }

  // Formata tempo de atraso mantendo padrão de dias e horas
  function formatDelay(ms) {
    return formatTimerClock(ms);
  }

  // Formata data e hora para exibição amigável
  function formatDateTime(dateVal) {
    if (!dateVal) return "-";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "-";
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function statusClass(s) {
    return (
      {
        EM_ANDAMENTO: "em-andamento",
        PROGRAMADO: "programado",
        FINALIZADO: "finalizado",
        ATRASADO: "atrasado",
      }[s] || ""
    );
  }

  function statusLabel(s) {
    return (
      {
        EM_ANDAMENTO: "Em Andamento",
        PROGRAMADO: "Programado",
        FINALIZADO: "Finalizado",
        ATRASADO: "Atrasado",
      }[s] || s
    );
  }

  function getElapsedMs(op) {
    if (op.status === "FINALIZADO") {
      const end = op.endTime || op.dataFim;
      const start = op.startTime || op.dataInicio;
      if (end && start) {
        const ms = new Date(end).getTime() - new Date(start).getTime();
        return isNaN(ms) ? 0 : Math.max(0, ms);
      }
      return 0;
    }
    if (op.status === "ATRASADO") {
      const refTime = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime;
      if (refTime) {
        return Math.max(0, Date.now() - new Date(refTime).getTime());
      }
    }
    if (op.status === "PROGRAMADO" || !op.startTime) {
      return 0;
    }
    return Math.max(0, Date.now() - new Date(op.startTime).getTime());
  }

  // Verifica se a operação está programada (não iniciada) e com data/hora de início anterior ao momento atual
  function isProgramadoAtrasado(op) {
    if (!op || op.status !== "PROGRAMADO") return false;
    if (typeof op.programadoAtrasado === "boolean") return op.programadoAtrasado;
    if (!op.dataInicio) return false;
    const dInicio = new Date(op.dataInicio);
    return !isNaN(dInicio.getTime()) && dInicio.getTime() < Date.now();
  }

  // Carrega a lista de todos os projetos cadastrados no sistema para o filtro Select2
  async function loadProjetosFilter() {
    try {
      const response = await callApiGet("/projeto", { limit: -1 });
      const $select = $("#filter-projeto");
      $select.html('<option value="">Todos os Projetos</option>');

      if (response && response.data && Array.isArray(response.data)) {
        let optionsHtml = '<option value="">Todos os Projetos</option>';
        response.data.forEach((p) => {
          const id = p.id_projeto || p.codigo;
          const desc = p.descricao || "";
          optionsHtml += `<option value="${id}">${id} - ${desc}</option>`;
        });
        $select.html(optionsHtml);
      }

      // Configura o plugin Select2 para busca rápida de projetos
      $select.select2({
        placeholder: "Selecione ou busque um projeto...",
        allowClear: true,
        width: "100%",
        language: {
          noResults: function () {
            return "Nenhum projeto encontrado";
          }
        }
      });
    } catch (err) {
      console.error("[PAINEL OPERACOES] Erro ao carregar filtro de projetos:", err);
    }
  }

  // Carrega os dados da API (com suporte a recarga em segundo plano)
  async function loadData(isSilent = false) {
    try {
      const response = await callApiGet("/operacoes/painel", {}, isSilent);
      if (response && response.success) {
        allOperations = response.data || [];
        availableCells = response.celulas || [];
        allMaquinas = response.maquinas || [];
        if (response.motivosPerda && Array.isArray(response.motivosPerda)) {
          allMotivosPerda = response.motivosPerda;
        }

        // Preenche o select de células se houver dados novos
        populateCellSelect();
        applyFilters();
      } else if (!isSilent) {
        toastr.error("Erro ao carregar operações do servidor.");
      }
    } catch (err) {
      console.error("[PAINEL OPERACOES] Erro de requisição:", err);
      if (!isSilent) toastr.error("Não foi possível conectar com a API de operações.");
    }
  }

  // Preenche o dropdown de células de trabalho com suporte a busca textual via Select2
  function populateCellSelect() {
    const $select = $("#cell-select");
    const currentVal = currentCell || $select.val() || "ALL";

    let optionsHtml = '<option value="ALL">Todas as Células</option>';

    if (availableCells && availableCells.length > 0) {
      availableCells.forEach((c) => {
        const valStr = "CEL" + String(c.CODIGO).padStart(2, "0");
        const nomeStr = c.NOME || "Célula " + c.CODIGO;
        optionsHtml += `<option value="${valStr}">${nomeStr}</option>`;
      });
    } else {
      optionsHtml += '<option value="" disabled>Nenhuma célula cadastrada</option>';
    }

    $select.html(optionsHtml);
    $select.val(currentVal);

    if (!$select.data("select2")) {
      $select.select2({
        placeholder: "Todas as Células",
        allowClear: false,
        width: "100%",
        language: {
          noResults: function () {
            return "Nenhuma célula encontrada";
          },
          searching: function () {
            return "Buscando célula...";
          }
        }
      });
    } else {
      $select.trigger("change.select2");
    }
  }

  // Aplica os filtros configurados pelo usuário
  function getFilteredOps() {
    const cell = $("#cell-select").val() || currentCell || "ALL";
    const date = $("#filter-date").val();
    const selectedProjetoId = ($("#filter-projeto").val() || "").trim();
    const pedido = $("#filter-pedido").val().trim().toLowerCase();
    const opf = $("#filter-op").val().trim().toLowerCase();

    return allOperations.filter((op) => {
      if (cell !== "ALL" && op.cell !== cell) return false;
      if (date) {
        const opDate = new Date(op.dataProgramada);
        opDate.setHours(0, 0, 0, 0);
        const fd = new Date(date + "T00:00:00");
        if (opDate.getTime() !== fd.getTime()) return false;
      }
      if (selectedProjetoId !== "") {
        // Valida tanto pelo ID do projeto vinculado quanto pelo texto da descrição do projeto
        const matchId = op.idProjeto && String(op.idProjeto) === String(selectedProjetoId);
        const matchNome = (op.projeto || "").toLowerCase().includes(selectedProjetoId.toLowerCase());
        if (!matchId && !matchNome) return false;
      }
      if (
        pedido &&
        !(
          (op.pedido || "").toLowerCase().includes(pedido) ||
          (op.cod_interno || "").toLowerCase().includes(pedido) ||
          (op.id_interna || "").toLowerCase().includes(pedido)
        )
      )
        return false;
      if (
        opf &&
        !(
          (op.ordemProducao || "").toLowerCase().includes(opf) ||
          (op.code || "").toLowerCase().includes(opf) ||
          (op.cod_interno || "").toLowerCase().includes(opf) ||
          (op.id_interna || "").toLowerCase().includes(opf)
        )
      )
        return false;
      return true;
    });
  }

  function applyFilters() {
    currentFilteredOps = getFilteredOps();
    renderSummary(currentFilteredOps);
    renderBoard(currentFilteredOps);
    renderList(currentFilteredOps);
    updateBulkBar();
  }

  function clearFilters() {
    $("#filter-date").val("");
    $("#filter-projeto").val("").trigger("change");
    $("#filter-pedido").val("");
    $("#filter-op").val("");
    applyFilters();
  }

  // Alterna entre visualizações Kanban e Lista
  function setView(view) {
    currentView = view;
    $("#btn-board").toggleClass("active", view === "board");
    $("#btn-list").toggleClass("active", view === "list");
    if (view === "board") {
      $("#board-view").addClass("active");
      $("#list-view").removeClass("active");
    } else {
      $("#list-view").addClass("active");
      $("#board-view").removeClass("active");
    }
  }

  // Renderiza resumo em cards
  function renderSummary(ops) {
    const total = ops.length;
    const prog = ops.filter((o) => o.status === "PROGRAMADO").length;
    const atras = ops.filter((o) => o.status === "ATRASADO").length;
    const and = ops.filter((o) => o.status === "EM_ANDAMENTO").length;
    const fin = ops.filter((o) => o.status === "FINALIZADO").length;
    // Pausadas já estão em Em Andamento ou Em Atraso (começaram e pararam)
    const pausadas = ops.filter((o) => o.pausada && o.status === "EM_ANDAMENTO").length;

    $("#summary").html(`
      <div class="summary-card sc-total"><div class="label">Total Operações</div><div class="value">${total}</div></div>
      <div class="summary-card sc-prog"><div class="label">Programado</div><div class="value">${prog}</div></div>
      <div class="summary-card sc-atras"><div class="label">Em Atraso</div><div class="value">${atras}</div></div>
      <div class="summary-card sc-and"><div class="label">Em Andamento</div><div class="value">${and}${pausadas ? ` <small style="font-size:0.75rem;font-weight:600;color:#6c757d">(${pausadas} pausada${pausadas > 1 ? "s" : ""})</small>` : ""}</div></div>
      <div class="summary-card sc-fin"><div class="label">Finalizadas</div><div class="value">${fin}</div></div>
    `);
  }

  // Renderiza quadro Kanban estilo colunas com limite para alta performance
  function renderBoard(ops) {
    const cols = [
      { key: "PROGRAMADO", id: "col-prog", title: "Programado", class: "col-prog" },
      { key: "ATRASADO", id: "col-atras", title: "Em Atraso", class: "col-atras" },
      { key: "EM_ANDAMENTO", id: "col-and", title: "Em Andamento", class: "col-and" },
      { key: "FINALIZADO", id: "col-fin", title: "Finalizada", class: "col-fin" },
    ];

    const firstSelectedOp =
      selectedIds.size > 0
        ? allOperations.find((o) => selectedIds.has(String(o.id)))
        : null;
    const activeSelectedStatus = firstSelectedOp ? firstSelectedOp.status : null;

    let html = "";
    cols.forEach((col) => {
      let colOps = ops.filter((o) => o.status === col.key);

      // Garante que operações programadas não iniciadas com data/hora de início anterior ao momento atual fiquem sempre no topo da coluna
      if (col.key === "PROGRAMADO") {
        colOps.sort((a, b) => {
          const aAtrasado = isProgramadoAtrasado(a);
          const bAtrasado = isProgramadoAtrasado(b);
          if (aAtrasado && !bAtrasado) return -1;
          if (!aAtrasado && bAtrasado) return 1;
          if (aAtrasado && bAtrasado) {
            const timeA = a.dataInicio ? new Date(a.dataInicio).getTime() : 0;
            const timeB = b.dataInicio ? new Date(b.dataInicio).getTime() : 0;
            return timeA - timeB;
          }
          return (a.priority || 0) - (b.priority || 0);
        });
      }

      const displayOps = colOps.slice(0, 100); // Limita exibição inicial por coluna para garantir 60 FPS

      html += `
        <div class="kanban-col ${col.class}">
          <div class="kanban-col-header">
            <span class="col-title">${col.title}</span>
            <span class="col-count">${colOps.length}</span>
          </div>
          <div class="kanban-col-body">
      `;

      if (colOps.length === 0) {
        html += `<div class="kanban-empty">Nenhuma operação</div>`;
      } else {
        displayOps.forEach((op) => {
          const isSel = selectedIds.has(String(op.id));
          const isBlocked = activeSelectedStatus && op.status !== activeSelectedStatus;
          const sCls = statusClass(op.status);
          const sLbl = statusLabel(op.status);
          const isAtrasado = op.status === "ATRASADO" || op.atrasado;
          const isProgAtrasado = isProgramadoAtrasado(op);
          const isRunning = op.status === "EM_ANDAMENTO" || isAtrasado;
          const elapsedMs = getElapsedMs(op);
          const timeStr = isAtrasado ? formatDelay(elapsedMs) : formatDuration(elapsedMs);
          const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);

          const dataInicioTexto = op.dataInicio ? formatDateTime(op.dataInicio) : null;
          const dataFimTexto = op.dataFim ? formatDateTime(op.dataFim) : null;
          const atrasadoDesdeVal = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime || "";

          html += `
            <div class="board-card ${isSel ? "selected" : ""} ${isAtrasado ? "card-atrasado" : ""} ${isProgAtrasado ? "card-programado-atrasado" : ""} ${isBlocked ? "card-disabled-selection" : ""}" data-id="${op.id}">
              <div class="card-header-row">
                <input type="checkbox" class="card-cb" data-id="${op.id}" ${isSel ? "checked" : ""} ${isBlocked ? `disabled title="Apenas operações ${statusLabel(activeSelectedStatus)} podem ser selecionadas"` : ""}>
                <span class="op-code-badge" title="Cód. Interno do Pedido: ${codInterno}">${codInterno}</span>
                ${isProgAtrasado ? `<span class="badge-inicio-expirado" title="Início previsto já expirou sem início da operação"><i class="fas fa-clock"></i> Início atrasado</span>` : ""}
                ${op.pausada ? `<span class="badge badge-secondary" title="Operação iniciada e pausada: aponte Início para retomar"><i class="fas fa-pause"></i> Pausada</span>` : ""}
                <div class="priority-badge" title="Sequência / Prioridade">${op.priority}</div>
              </div>
              <div class="op-name">${op.name}</div>
              <div class="op-meta">
                <div>📁 <strong>Projetos:</strong> ${op.projeto}</div>
                <div>🛒 <strong>Pedido:</strong> <strong>${op.pedido}</strong> | <strong>OP:</strong> ${op.ordemProducao}</div>
                ${op.maquinaNome ? `<div>⚙️ <strong>Máquina:</strong> ${op.maquinaNome}</div>` : ""}
                ${dataInicioTexto ? `<div class="${(isAtrasado && op.tipoAtraso === 'INICIO') || isProgAtrasado ? 'text-danger font-weight-bold' : ''} ${isProgAtrasado ? 'inicio-destaque-box' : ''}">⏱️ <strong class="${isProgAtrasado ? 'text-danger' : ''}">${isAtrasado && op.tipoAtraso === 'INICIO' ? 'Atrasado desde' : 'Início'}:</strong> ${dataInicioTexto}</div>` : ""}
                ${dataFimTexto ? `<div class="${isAtrasado && op.tipoAtraso === 'FIM' ? 'text-danger font-weight-bold' : ''}">🏁 <strong>${isAtrasado && op.tipoAtraso === 'FIM' ? 'Atrasado desde' : (op.status === 'FINALIZADO' ? 'Fim' : 'Fim previsto')}:</strong> ${dataFimTexto}</div>` : ""}
              </div>

              <div class="elapsed-wrapper my-1">
                ${isAtrasado ? `<span class="elapsed-label text-danger"><i class="fas fa-exclamation-triangle mr-1"></i>Tempo de atraso:</span>` : (op.status === "FINALIZADO" ? `<span class="elapsed-label text-muted">Duração total:</span>` : "")}
                <div class="elapsed ${isRunning ? "timer-running" : ""}" data-start="${(isAtrasado ? atrasadoDesdeVal : op.startTime) || ""}" data-type="${isAtrasado ? "delay" : "normal"}">${timeStr}</div>
              </div>

              <div class="op-worker">👤 ${op.worker}</div>
              <div class="status-pill ${sCls}">
                <span class="dot"></span> ${sLbl}
              </div>
            </div>
          `;
        });

        if (colOps.length > 100) {
          html += `<div class="kanban-empty" style="font-weight:700;">+ ${colOps.length - 100} operações... Use os filtros para refinar.</div>`;
        }
      }

      html += `</div></div>`;
    });

    $("#board-view").html(html);
  }

  // Renderiza tabela em modo lista com suporte a agrupamento retrátil (Collapse)
  function renderList(ops) {
    const groupBy = $("#group-by").val();
    const $tbody = $("#list-body");
    $tbody.empty();

    if (ops.length === 0) {
      $tbody.html(
        `<tr><td colspan="11" class="text-center text-muted py-4">Nenhuma operação encontrada com os filtros selecionados.</td></tr>`
      );
      return;
    }

    if (groupBy === "none") {
      renderRows($tbody, ops);
    } else {
      const groups = {};
      ops.forEach((op) => {
        let key = "Sem grupo";
        if (groupBy === "cell") key = op.cellName || op.cell;
        if (groupBy === "stage") key = op.name;
        if (groupBy === "pedido") key = op.pedido;

        if (!groups[key]) groups[key] = [];
        groups[key].push(op);
      });

      let fullListHtml = "";
      let groupIndex = 0;
      const firstSelectedOp =
        selectedIds.size > 0
          ? allOperations.find((o) => selectedIds.has(String(o.id)))
          : null;
      const activeSelectedStatus = firstSelectedOp ? firstSelectedOp.status : null;

      Object.keys(groups).forEach((gName) => {
        const groupId = `grp-${groupIndex++}`;
        const groupOps = groups[gName];

        // Cabeçalho do Grupo expansível/retrátil
        fullListHtml += `
          <tr class="group-header-row" data-group="${groupId}">
            <td colspan="11">
              <i class="fas fa-chevron-down group-toggle-icon mr-2"></i>
              <strong>${gName}</strong>
              <span class="badge badge-primary ml-2" style="font-size: 0.78rem;">${groupOps.length} operação(ões)</span>
            </td>
          </tr>
        `;

        // Linhas de operações do grupo
        groupOps.forEach((op, index) => {
          const isSel = selectedIds.has(String(op.id));
          const isBlocked = activeSelectedStatus && op.status !== activeSelectedStatus;
          const sCls = statusClass(op.status);
          const sLbl = statusLabel(op.status);
          const isAtrasado = op.status === "ATRASADO" || op.atrasado;
          const isProgAtrasado = isProgramadoAtrasado(op);
          const isRunning = op.status === "EM_ANDAMENTO" || isAtrasado;
          const elapsedMs = getElapsedMs(op);
          const timeStr = isAtrasado ? formatDelay(elapsedMs) : formatDuration(elapsedMs);
          const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);
          const atrasadoDesdeVal = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime || "";
          const atrasadoDesdeTexto = atrasadoDesdeVal ? formatDateTime(atrasadoDesdeVal) : "";

          fullListHtml += `
            <tr class="group-item-${groupId} row-${sCls} ${isProgAtrasado ? "row-programado-atrasado" : ""} ${isSel ? "row-selected" : ""} ${isBlocked ? "row-disabled-selection" : ""}" data-id="${op.id}">
              <td class="cb-col">
                <input type="checkbox" class="list-cb" data-id="${op.id}" ${isSel ? "checked" : ""} ${isBlocked ? `disabled title="Apenas operações ${statusLabel(activeSelectedStatus)} podem ser selecionadas"` : ""}>
              </td>
              <td style="color:#8b949e; font-size:0.8rem;">${index + 1}</td>
              <td class="op-code-cell" title="Cód. Interno do Pedido: ${codInterno}">${codInterno}</td>
              <td class="op-name-cell">${op.name}</td>
              <td class="meta-cell">${op.projeto}</td>
              <td class="meta-cell"><strong>${op.pedido}</strong></td>
              <td class="meta-cell">${op.ordemProducao}</td>
              <td class="meta-cell">${op.cellName}${op.maquinaNome ? `<div class="text-muted" style="font-size:0.75rem;"><i class="fas fa-cogs mr-1"></i>${op.maquinaNome}</div>` : ""}</td>
              <td><span class="status-pill ${sCls}"><span class="dot"></span> ${sLbl}${op.pausada ? " (pausada)" : ""}</span></td>
              <td class="elapsed-cell ${sCls} ${isRunning ? "timer-running" : ""}" data-start="${(isAtrasado ? atrasadoDesdeVal : op.startTime) || ""}" data-type="${isAtrasado ? "delay" : ""}">
                <div>${timeStr}</div>
                ${isAtrasado && atrasadoDesdeTexto ? `<div class="delay-sub-info">Desde ${atrasadoDesdeTexto}</div>` : ""}
              </td>
              <td class="worker-cell">${op.worker}</td>
            </tr>
          `;
        });
      });

      $tbody.html(fullListHtml);
    }

    updateSelectAllCheckbox();
  }

  function renderRows($tbody, ops) {
    const firstSelectedOp =
      selectedIds.size > 0
        ? allOperations.find((o) => selectedIds.has(String(o.id)))
        : null;
    const activeSelectedStatus = firstSelectedOp ? firstSelectedOp.status : null;

    let rowsHtml = "";
    ops.forEach((op, index) => {
      const isSel = selectedIds.has(String(op.id));
      const isBlocked = activeSelectedStatus && op.status !== activeSelectedStatus;
      const sCls = statusClass(op.status);
      const sLbl = statusLabel(op.status);
      const isAtrasado = op.status === "ATRASADO" || op.atrasado;
      const isProgAtrasado = isProgramadoAtrasado(op);
      const isRunning = op.status === "EM_ANDAMENTO" || isAtrasado;
      const elapsedMs = getElapsedMs(op);
      const timeStr = isAtrasado ? formatDelay(elapsedMs) : formatDuration(elapsedMs);
      const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);
      const atrasadoDesdeVal = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime || "";
      const atrasadoDesdeTexto = atrasadoDesdeVal ? formatDateTime(atrasadoDesdeVal) : "";

      rowsHtml += `
        <tr class="row-${sCls} ${isProgAtrasado ? "row-programado-atrasado" : ""} ${isSel ? "row-selected" : ""} ${isBlocked ? "row-disabled-selection" : ""}" data-id="${op.id}">
          <td class="cb-col">
            <input type="checkbox" class="list-cb" data-id="${op.id}" ${isSel ? "checked" : ""} ${isBlocked ? `disabled title="Apenas operações ${statusLabel(activeSelectedStatus)} podem ser selecionadas"` : ""}>
          </td>
          <td style="color:#8b949e; font-size:0.8rem;">${index + 1}</td>
          <td class="op-code-cell" title="Cód. Interno do Pedido: ${codInterno}">${codInterno}</td>
          <td class="op-name-cell">${op.name}</td>
          <td class="meta-cell">${op.projeto}</td>
          <td class="meta-cell"><strong>${op.pedido}</strong></td>
          <td class="meta-cell">${op.ordemProducao}</td>
          <td class="meta-cell">${op.cellName}${op.maquinaNome ? `<div class="text-muted" style="font-size:0.75rem;"><i class="fas fa-cogs mr-1"></i>${op.maquinaNome}</div>` : ""}</td>
          <td><span class="status-pill ${sCls}"><span class="dot"></span> ${sLbl}${op.pausada ? " (pausada)" : ""}</span></td>
          <td class="elapsed-cell ${sCls} ${isRunning ? "timer-running" : ""}" data-start="${(isAtrasado ? atrasadoDesdeVal : op.startTime) || ""}" data-type="${isAtrasado ? "delay" : ""}">
            <div>${timeStr}</div>
            ${isAtrasado && atrasadoDesdeTexto ? `<div class="delay-sub-info">Desde ${atrasadoDesdeTexto}</div>` : ""}
          </td>
          <td class="worker-cell">${op.worker}</td>
        </tr>
      `;
    });
    $tbody.append(rowsHtml);
  }

  // Atualiza temporizadores das operações em andamento e atrasadas ativas (alta performance 0% lag)
  function updateTimers() {
    const runningEls = document.getElementsByClassName("timer-running");
    if (!runningEls || runningEls.length === 0) return;
    const now = Date.now();
    for (let i = 0; i < runningEls.length; i++) {
      const el = runningEls[i];
      const startAttr = el.getAttribute("data-start");
      const isDelay = el.getAttribute("data-type") === "delay";
      if (startAttr) {
        const startMs = new Date(startAttr).getTime();
        if (!isNaN(startMs)) {
          const ms = Math.max(0, now - startMs);
          const formatted = isDelay ? formatDelay(ms) : formatDuration(ms);
          const firstChildDiv = el.querySelector("div:first-child");
          if (firstChildDiv) {
            firstChildDiv.textContent = formatted;
          } else {
            el.textContent = formatted;
          }
        }
      }
    }
  }
  setInterval(updateTimers, 1000);

  // Seleção e Ações em Lote
  function updateBulkBar() {
    const count = selectedIds.size;
    $("#bulk-count").text(`${count} selecionada${count !== 1 ? "s" : ""}`);
    if (count > 0) {
      $("#bulk-bar").addClass("visible");
    } else {
      $("#bulk-bar").removeClass("visible");
    }
  }

  function toggleSelect(id) {
    const strId = String(id);
    if (selectedIds.has(strId)) {
      selectedIds.delete(strId);
    } else {
      const opToSelect = allOperations.find((o) => String(o.id) === strId);
      if (opToSelect && selectedIds.size > 0) {
        const firstSelectedOp = allOperations.find((o) =>
          selectedIds.has(String(o.id))
        );
        if (firstSelectedOp && firstSelectedOp.status !== opToSelect.status) {
          toastr.warning(
            `Não é possível selecionar operações com status diferentes (${statusLabel(firstSelectedOp.status)} e ${statusLabel(opToSelect.status)}).`
          );
          return;
        }
      }
      selectedIds.add(strId);
    }
    applyFilters();
  }

  function deselectAll() {
    selectedIds.clear();
    applyFilters();
  }

  function updateSelectAllCheckbox() {
    const currentIds = currentFilteredOps.map((o) => String(o.id));
    const allSelected =
      currentIds.length > 0 && currentIds.every((id) => selectedIds.has(id));
    $("#select-all-cb").prop("checked", allSelected);
  }

  // Carrega motivos de perda do endpoint dedicado
  async function loadMotivosPerda() {
    try {
      // Só os motivos ativos (para informar novas perdas)
      const response = await callApiGet("/motivo_perda", { limit: -1, ativo: "S" }, true);
      if (response && response.data && Array.isArray(response.data)) {
        allMotivosPerda = response.data;
      }
    } catch (e) {
      console.error("[PAINEL OPERACOES] Erro ao carregar motivos de perda:", e);
    }
  }

  // Variáveis de cache de engenharia consolidada para perdas e retalhos
  let cachedBulkEngenharia = {};
  let currentBulkComponentes = [];

  // Alterna a exibição das seções de opções de fim, perda e retalho dependendo do tipo selecionado
  function updateModalPerdaVisibility() {
    const tipo = $("#modal-tipo").val();
    if (tipo === "FIM") {
      $("#modal-fim-options-wrap").stop(true, true).fadeIn(150);

      const hasPerda = $("#chk-informar-perda").is(":checked");
      const hasRetalho = $("#chk-informar-retalho").is(":checked");

      if (hasPerda) {
        $("#container-informar-perda").show();
        if ($("#modal-perda-engenharia-list tr").length === 0) {
          renderEngenhariaPerda();
        }
      } else {
        $("#container-informar-perda").hide();
      }

      if (hasRetalho) {
        $("#container-informar-retalho").show();
        if ($("#modal-retalho-engenharia-list tr").length === 0) {
          renderEngenhariaRetalho();
        }
      } else {
        $("#container-informar-retalho").hide();
      }

      if (hasPerda || hasRetalho) {
        $(".modal-bulk-apontamento").addClass("has-engenharia");
      } else {
        $(".modal-bulk-apontamento").removeClass("has-engenharia");
      }
    } else {
      $("#modal-fim-options-wrap").hide();
      $("#container-informar-perda").hide();
      $("#container-informar-retalho").hide();
      $("#chk-informar-perda").prop("checked", false);
      $("#chk-informar-retalho").prop("checked", false);
      $(".modal-bulk-apontamento").removeClass("has-engenharia has-perda");
    }
  }

  // Carrega e consolida a engenharia dos produtos das OPs selecionadas no modal
  async function carregarEngenhariaBulk(force = false) {
    const idsArray = Array.from(selectedIds);
    if (idsArray.length === 0) {
      currentBulkComponentes = [];
      return [];
    }

    const listaComp = [];
    for (const opId of idsArray) {
      let dataEng = cachedBulkEngenharia[opId];
      if (!dataEng || force) {
        try {
          dataEng = await callApiGet(`/operacoes/engenharia/${opId}`, {}, true);
          if (dataEng && dataEng.success) {
            cachedBulkEngenharia[opId] = dataEng;
          }
        } catch (e) {
          console.error(`[ENGENHARIA OP ${opId}] Erro ao buscar:`, e);
        }
      }

      if (dataEng && dataEng.componentes && Array.isArray(dataEng.componentes)) {
        const opInfo = dataEng.operacao || {};
        const prodInfo = dataEng.produto || {};
        dataEng.componentes.forEach((comp) => {
          listaComp.push({
            opId: opId,
            opProducao: opInfo.ordemProducao || `OP-${opId}`,
            opNome: opInfo.nome || "Operação",
            produtoPaiId: prodInfo.codigo || 0,
            produtoPaiDesc: prodInfo.descricao || "",
            produto_id: comp.produto_id || comp.codigo,
            codigo: comp.codigo || comp.produto_id,
            descricao: comp.descricao || `Insumo ${comp.codigo}`,
            unidade: comp.unidade || "UN",
            qtd_necessaria: parseFloat(comp.qtd_necessaria) || 0,
            qtd_unitaria: parseFloat(comp.qtd_unitaria) || 0,
            estoque: comp.estoque || 0
          });
        });
      }
    }

    currentBulkComponentes = listaComp;
    return listaComp;
  }

  // Renderiza a lista de engenharia para apontamento de perda
  async function renderEngenhariaPerda() {
    const $tbody = $("#modal-perda-engenharia-list");
    $tbody.empty();
    $("#modal-perda-loading").show();
    $("#modal-perda-empty").hide();

    // Popula o select de motivo padrão global
    let optionsGlobalHtml = '<option value="">-- Selecione um motivo padrão --</option>';
    if (allMotivosPerda && allMotivosPerda.length > 0) {
      allMotivosPerda.forEach((m) => {
        const codM = String(m.codigo || m.CODIGO);
        const descM = m.descricao || m.DESCRICAO || `Motivo ${codM}`;
        optionsGlobalHtml += `<option value="${codM}">${descM}</option>`;
      });
    }
    $("#select-motivo-perda-global").html(optionsGlobalHtml);

    const componentes = await carregarEngenhariaBulk();
    $("#modal-perda-loading").hide();

    if (!componentes || componentes.length === 0) {
      $("#modal-perda-empty").show();
      return;
    }

    let optionsMotivosHtml = '<option value="">-- Selecione o motivo --</option>';
    if (allMotivosPerda && allMotivosPerda.length > 0) {
      allMotivosPerda.forEach((m) => {
        const codM = String(m.codigo || m.CODIGO);
        const descM = m.descricao || m.DESCRICAO || `Motivo ${codM}`;
        optionsMotivosHtml += `<option value="${codM}">${descM}</option>`;
      });
    }

    const showOpBadge = selectedIds.size > 1;
    componentes.forEach((comp) => {
      const qtdFmt = Number(comp.qtd_necessaria || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 4
      });
      const opBadgeHtml = showOpBadge
        ? `<span class="badge badge-info ml-1" style="font-size: 0.72rem;">${comp.opProducao}</span>`
        : "";

      $tbody.append(`
        <tr data-op-id="${comp.opId}" 
            data-prod-original="${comp.produtoPaiId}" 
            data-subproduto="${comp.produto_id}" 
            data-qtd-nec="${comp.qtd_necessaria}" 
            data-desc-comp="${comp.descricao}">
          <td>
            <span class="badge badge-light border font-weight-bold">${comp.codigo}</span>
          </td>
          <td>
            <div class="font-weight-600 text-dark text-truncate" style="max-width: 250px;" title="${comp.descricao}">
              ${comp.descricao}
            </div>
            ${opBadgeHtml}
          </td>
          <td class="text-center">
            <span class="badge badge-secondary" style="font-size: 0.75rem;">${comp.unidade || "UN"}</span>
          </td>
          <td class="text-right font-weight-bold text-muted font-italic">
            ${qtdFmt}
          </td>
          <td class="text-center">
            <input type="number" 
                   class="form-control form-control-sm input-perda-qtd text-center" 
                   min="0" 
                   step="any" 
                   placeholder="0" 
                   value="" 
                   data-qtd-max="${comp.qtd_necessaria}">
          </td>
          <td>
            <select class="form-control form-control-sm select-perda-motivo" style="font-size: 0.8rem; height: 30px;">
              ${optionsMotivosHtml}
            </select>
          </td>
        </tr>
      `);
    });
  }

  // Preenche a perda máxima (necessária) para todos os componentes da engenharia
  function perderTudoEngenharia() {
    let motivoGlobal = $("#select-motivo-perda-global").val();
    if (!motivoGlobal && allMotivosPerda && allMotivosPerda.length > 0) {
      motivoGlobal = String(allMotivosPerda[0].codigo || allMotivosPerda[0].CODIGO);
      $("#select-motivo-perda-global").val(motivoGlobal);
    }

    let count = 0;
    $("#modal-perda-engenharia-list tr").each(function () {
      const qtdNec = parseFloat($(this).data("qtd-nec")) || 0;
      $(this).find(".input-perda-qtd").val(qtdNec);
      const $selMot = $(this).find(".select-perda-motivo");
      if ((!$selMot.val() || $selMot.val() === "") && motivoGlobal) {
        $selMot.val(motivoGlobal);
      }
      count++;
    });

    if (count > 0) {
      toastr.info("Quantidade máxima informada como perda para todos os componentes da engenharia.");
    } else {
      toastr.warning("Nenhum componente disponível para preencher perda.");
    }
  }

  // Limpa as perdas preenchidas no modal
  function limparPerdasEngenharia() {
    $("#modal-perda-engenharia-list input.input-perda-qtd").val("");
    $("#modal-perda-engenharia-list select.select-perda-motivo").val("");
    toastr.info("Valores de perda limpos.");
  }

  // Aplica o motivo padrão global para todas as linhas de perda
  function aplicarMotivoPerdaTodos() {
    const motivoGlobal = $("#select-motivo-perda-global").val();
    if (!motivoGlobal) {
      toastr.warning("Selecione um motivo padrão antes de aplicar a todos.");
      return;
    }
    $("#modal-perda-engenharia-list select.select-perda-motivo").val(motivoGlobal);
    toastr.success("Motivo de perda aplicado a todos os componentes.");
  }

  // Adiciona uma linha de retalho referenciando a engenharia
  function addRetalhoRow(preselectedProd = null) {
    const $tbody = $("#modal-retalho-engenharia-list");
    if (!currentBulkComponentes || currentBulkComponentes.length === 0) return;

    let optionsProdHtml = '<option value="">-- Selecione o produto de referência --</option>';
    const showOpBadge = selectedIds.size > 1;

    currentBulkComponentes.forEach((c) => {
      const isSel = preselectedProd && String(preselectedProd) === String(c.produto_id) ? "selected" : "";
      const opText = showOpBadge ? ` [${c.opProducao}]` : "";
      optionsProdHtml += `<option value="${c.produto_id}" data-op-id="${c.opId}" data-unid="${c.unidade || "UN"}" ${isSel}>${c.codigo} - ${c.descricao} (${c.unidade || "UN"})${opText}</option>`;
    });

    const $row = $(`
      <tr class="retalho-row">
        <td>
          <select class="form-control form-control-sm select-retalho-prod" style="font-size: 0.8rem; height: 30px;">
            ${optionsProdHtml}
          </select>
        </td>
        <td>
          <div class="d-flex align-items-center">
            <input type="number" class="form-control form-control-sm input-retalho-qtd text-center" min="0.0001" step="any" placeholder="Qtd">
            <span class="ml-1 badge badge-light border text-muted span-retalho-unid" style="font-size: 0.72rem; min-width: 28px; text-align: center;">UN</span>
          </div>
        </td>
        <td>
          <input type="text" class="form-control form-control-sm input-retalho-dimensoes" placeholder="Ex: 500x300mm">
        </td>
        <td>
          <input type="text" class="form-control form-control-sm input-retalho-concatenacao" placeholder="Padrão: - Retalho">
        </td>
        <td>
          <input type="text" class="form-control form-control-sm input-retalho-obs" placeholder="Ex: Sobra aproveitável, rack B">
        </td>
        <td class="text-center">
          <button type="button" class="btn btn-sm text-danger btn-remove-retalho-row" title="Remover este retalho" style="padding: 2px 6px;">
            <i class="fas fa-trash-alt"></i>
          </button>
        </td>
      </tr>
    `);

    $row.find(".select-retalho-prod").on("change", function () {
      const $opt = $(this).find("option:selected");
      const unid = $opt.data("unid") || "UN";
      $row.find(".span-retalho-unid").text(unid);
    });

    $row.find(".btn-remove-retalho-row").on("click", function () {
      $row.remove();
      if ($("#modal-retalho-engenharia-list tr").length === 0) {
        addRetalhoRow();
      }
    });

    $tbody.append($row);
    if (preselectedProd) {
      $row.find(".select-retalho-prod").trigger("change");
    }
  }

  // Renderiza a seção de retalho
  async function renderEngenhariaRetalho() {
    const $tbody = $("#modal-retalho-engenharia-list");
    $tbody.empty();
    $("#modal-retalho-loading").show();
    $("#modal-retalho-empty").hide();

    const componentes = await carregarEngenhariaBulk();
    $("#modal-retalho-loading").hide();

    if (!componentes || componentes.length === 0) {
      $("#modal-retalho-empty").show();
      return;
    }

    addRetalhoRow();
  }

  // Modal de Apontamento em Lote com seleção individual de máquinas
  function openBulkModal() {
    if (selectedIds.size === 0) return;
    const selectedOps = allOperations.filter((o) =>
      selectedIds.has(String(o.id))
    );
    const $list = $("#modal-ops-list");

    // Limpa o cache de engenharia da sessão anterior do modal
    cachedBulkEngenharia = {};
    currentBulkComponentes = [];
    $("#modal-perda-engenharia-list").empty();
    $("#modal-retalho-engenharia-list").empty();
    $("#chk-informar-perda").prop("checked", false);
    $("#chk-informar-retalho").prop("checked", false);
    $("#container-informar-perda").hide();
    $("#container-informar-retalho").hide();
    $(".modal-bulk-apontamento").removeClass("has-engenharia has-perda");

    // Destrói instâncias anteriores de Select2 para evitar conflito de elementos no DOM
    $("#modal-ops-list select.modal-op-maquina-select").each(function () {
      if ($(this).data("select2")) {
        $(this).select2("destroy");
      }
    });
    $list.empty();

    // Monta o conjunto de opções de máquinas disponíveis
    let optionsMaquinasHtml = '<option value="">-- Nenhuma máquina selecionada --</option>';
    if (allMaquinas && allMaquinas.length > 0) {
      allMaquinas.forEach((m) => {
        const codM = String(m.CODIGO);
        const rawDesc = m.DESCRICAO || `Máquina ${codM}`;
        const descM = rawDesc.startsWith(codM) ? rawDesc : `${codM} - ${rawDesc}`;
        optionsMaquinasHtml += `<option value="${codM}">${descM}</option>`;
      });
    }

    selectedOps.forEach((op) => {
      const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);
      const opIdStr = String(op.id);
      const preselectedMaquina = op.maquinaId ? String(op.maquinaId) : "";

      $list.append(`
        <tr data-op-id="${opIdStr}">
          <td>
            <span class="badge badge-light border font-weight-bold text-dark" title="Cód. Interno: ${codInterno}">${codInterno}</span>
            <div class="text-primary font-weight-bold small mt-1">${op.ordemProducao}</div>
          </td>
          <td>
            <div class="font-weight-600 text-dark text-truncate" title="${op.name}" style="max-width: 250px;">${op.name}</div>
            <div class="text-muted small text-truncate" style="max-width: 250px;">${op.projeto || 'Sem Projeto'}</div>
          </td>
          <td>
            <div class="modal-machine-input-group">
              <span class="modal-machine-addon"><i class="fas fa-cogs"></i></span>
              <select class="form-control form-control-sm modal-op-maquina-select" data-op-id="${opIdStr}">
                ${optionsMaquinasHtml}
              </select>
            </div>
          </td>
        </tr>
      `);

      if (preselectedMaquina) {
        $list.find(`select.modal-op-maquina-select[data-op-id="${opIdStr}"]`).val(preselectedMaquina);
      }
    });

    // Configura opções do tipo de apontamento conforme o status das operações selecionadas
    const temOperacaoIniciada = selectedOps.some((o) => {
      // Pausada pode receber Início (retomar)
      if (o.pausada) return false;
      const sit = String(o.situacaoOriginal || "").toUpperCase().trim();
      return (
        ["EM ANDAMENTO", "EM_ANDAMENTO", "INICIADA", "INICIADO", "FINALIZADA", "FINALIZADO"].includes(sit) ||
        o.status === "EM_ANDAMENTO" ||
        o.status === "FINALIZADO"
      );
    });

    const $modalTipo = $("#modal-tipo");
    $modalTipo.empty();

    if (!temOperacaoIniciada) {
      // Operações não iniciadas podem receber Início
      $modalTipo.append('<option value="INICIO" selected>Início</option>');
      $modalTipo.append('<option value="PAUSA">Pausa</option>');
      $modalTipo.append('<option value="FIM">Fim / Conclusão</option>');
    } else {
      // Operações já em andamento só podem receber Pausa ou Fim
      $modalTipo.append('<option value="PAUSA">Pausa</option>');
      $modalTipo.append('<option value="FIM" selected>Fim / Conclusão</option>');
    }

    $("#modal-obs").val("");
    updateModalPerdaVisibility();
    $("#modal-overlay").addClass("open");

    // Inicializa Select2 com busca e abertura forçada para baixo em cada máquina alocada
    $list.find("select.modal-op-maquina-select").each(function () {
      const $sel = $(this);
      $sel.select2({
        theme: "default",
        dropdownParent: $("#modal-overlay"),
        width: "100%",
        dropdownCssClass: "modal-maquina-dropdown",
        minimumResultsForSearch: 0,
        placeholder: "-- Nenhuma máquina selecionada --",
        language: {
          noResults: function () {
            return "Nenhuma máquina encontrada";
          },
          searching: function () {
            return "Buscando máquina...";
          }
        }
      });

      const s2 = $sel.data("select2");
      if (s2 && s2.dropdown) {
        s2.dropdown._positionDropdown = function () {
          const containerOffset = this.$container.offset();
          const containerHeight = this.$container.outerHeight(false);

          let pos = {
            left: containerOffset.left,
            top: containerOffset.top + containerHeight
          };

          let $parent = this.$dropdownParent;
          if ($parent.css("position") === "static") {
            $parent = $parent.offsetParent();
          }

          let parentOffset = { top: 0, left: 0 };
          if ($.contains(document.body, $parent[0]) || $parent[0].isConnected) {
            parentOffset = $parent.offset();
          }

          pos.top -= parentOffset.top;
          pos.left -= parentOffset.left;

          this.$dropdown
            .removeClass("select2-dropdown--above")
            .addClass("select2-dropdown--below");
          this.$container
            .removeClass("select2-container--above")
            .addClass("select2-container--below");

          this.$dropdownContainer.css(pos);
        };
      }

      $sel.on("select2:open", function () {
        const s2Data = $(this).data("select2");
        if (s2Data && s2Data.dropdown) {
          s2Data.dropdown._positionDropdown();
        }
        setTimeout(() => {
          const searchInput = document.querySelector(".select2-container--open .select2-search__field");
          if (searchInput) {
            searchInput.focus();
          }
        }, 20);
      });
    });
  }

  function closeModal() {
    $("#modal-ops-list select.modal-op-maquina-select").each(function () {
      if ($(this).data("select2")) {
        $(this).select2("close");
      }
    });
    $("#modal-overlay").removeClass("open");
  }

  async function confirmBulkApontamento() {
    const tipo = $("#modal-tipo").val();
    const obs = $("#modal-obs").val();
    const idsArray = Array.from(selectedIds);

    if (idsArray.length === 0) {
      toastr.warning("Nenhuma operação selecionada.");
      return;
    }

    const selectedOps = allOperations.filter((o) => selectedIds.has(String(o.id)));

    const isOpIniciada = (o) => {
      const sit = String(o.situacaoOriginal || "").toUpperCase().trim();
      return (
        ["EM ANDAMENTO", "EM_ANDAMENTO", "INICIADA", "INICIADO", "FINALIZADA", "FINALIZADO"].includes(sit) ||
        o.status === "EM_ANDAMENTO" ||
        o.status === "FINALIZADO"
      );
    };

    if (tipo === "INICIO") {
      const opsJaIniciadas = selectedOps.filter((o) => isOpIniciada(o));
      if (opsJaIniciadas.length > 0) {
        toastr.warning(
          `Não é possível apontar Início para operações que já estão em andamento ou finalizadas (${opsJaIniciadas.length} selecionada(s)).`
        );
        return;
      }
    } else {
      const opsNaoIniciadas = selectedOps.filter((o) => !isOpIniciada(o));
      if (opsNaoIniciadas.length > 0) {
        toastr.warning(
          `Operações com status Programado só podem receber apontamento de Início (${opsNaoIniciadas.length} selecionada(s)).`
        );
        return;
      }
    }

    // Coleta a máquina selecionada individualmente para cada operação no modal
    const maquinasPorOp = {};
    $("#modal-ops-list select.modal-op-maquina-select").each(function () {
      const opId = $(this).data("op-id");
      const val = $(this).val();
      if (opId) {
        maquinasPorOp[opId] = val || "";
      }
    });

    // Coleta perdas dos componentes da engenharia quando ativado
    const perdasEngenharia = [];
    if (tipo === "FIM" && $("#chk-informar-perda").is(":checked")) {
      let motivoPendente = false;
      let nomePendente = "";

      $("#modal-perda-engenharia-list tr").each(function () {
        const opId = $(this).data("op-id");
        const prodOriginal = $(this).data("prod-original");
        const subproduto = $(this).data("subproduto");
        const qtdPerdida = parseFloat($(this).find(".input-perda-qtd").val()) || 0;
        const motivoId = $(this).find(".select-perda-motivo").val();
        const descComp = $(this).data("desc-comp") || subproduto;

        if (qtdPerdida > 0) {
          if (!motivoId || motivoId === "") {
            motivoPendente = true;
            nomePendente = descComp;
            $(this).find(".select-perda-motivo").focus();
            return false;
          }
          perdasEngenharia.push({
            opId: opId,
            produtoOriginal: prodOriginal,
            produtoPerda: subproduto,
            quantidade: qtdPerdida,
            motivoId: parseInt(motivoId)
          });
        }
      });

      if (motivoPendente) {
        toastr.warning(`Selecione o motivo da perda para o insumo/componente: ${nomePendente}`);
        return;
      }
    }

    // Coleta retalhos referenciando produtos da engenharia quando ativado
    const retalhosEngenharia = [];
    if (tipo === "FIM" && $("#chk-informar-retalho").is(":checked")) {
      let retalhoInvalido = false;

      $("#modal-retalho-engenharia-list tr").each(function () {
        const $prodSel = $(this).find(".select-retalho-prod");
        const prodEng = $prodSel.val();
        const opId = $prodSel.find("option:selected").data("op-id") || idsArray[0];
        const qtdRet = parseFloat($(this).find(".input-retalho-qtd").val()) || 0;
        const unidRet = $(this).find(".span-retalho-unid").text() || "UN";
        const dimensoes = $(this).find(".input-retalho-dimensoes").val() || "";
        const concatenacao = $(this).find(".input-retalho-concatenacao").val() || "";
        const observacao = $(this).find(".input-retalho-obs").val() || "";

        if (prodEng || qtdRet > 0 || dimensoes.trim() !== "") {
          if (!prodEng) {
            toastr.warning("Selecione o produto de engenharia para referenciar o retalho.");
            $prodSel.focus();
            retalhoInvalido = true;
            return false;
          }
          if (qtdRet <= 0 && dimensoes.trim() === "") {
            toastr.warning("Informe a quantidade ou as dimensões do retalho.");
            $(this).find(".input-retalho-qtd").focus();
            retalhoInvalido = true;
            return false;
          }
          const sufixoFinal = concatenacao.trim() ? concatenacao.trim() : "- Retalho";
          retalhosEngenharia.push({
            opId: opId,
            produtoEngenharia: parseInt(prodEng),
            quantidade: qtdRet > 0 ? qtdRet : 1,
            unidade: unidRet,
            dimensoes: dimensoes.trim(),
            concatenacao: sufixoFinal,
            observacao: observacao.trim()
          });
        }
      });

      if (retalhoInvalido) return;
    }

    try {
      const response = await callApiPost("/operacoes/apontamento_lote", {
        ids: idsArray,
        tipo: tipo,
        observacao: obs,
        maquinasPorOp: maquinasPorOp,
        informarPerda: $("#chk-informar-perda").is(":checked"),
        perdasEngenharia: perdasEngenharia,
        informarRetalho: $("#chk-informar-retalho").is(":checked"),
        retalhosEngenharia: retalhosEngenharia
      });

      if (response && response.success) {
        toastr.success(response.message || "Apontamento realizado com sucesso!");
        closeModal();
        deselectAll();
        loadData();

        // Se houver retalhos gerados/apontados, pergunta se deseja imprimir a etiqueta
        if (response.retalhos && Array.isArray(response.retalhos) && response.retalhos.length > 0) {
          const totalRet = response.retalhos.length;
          const textoMsg = totalRet === 1
            ? "Foi apontado 1 retalho. Deseja imprimir a etiqueta agora?"
            : `Foram apontados ${totalRet} retalhos. Deseja imprimir as etiquetas agora?`;

          Swal.fire({
            title: "Imprimir Etiqueta de Retalho?",
            text: textoMsg,
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#28a745",
            cancelButtonColor: "#6c757d",
            confirmButtonText: '<i class="fas fa-print mr-1"></i> Sim, imprimir',
            cancelButtonText: "Não agora"
          }).then((result) => {
            if (result.isConfirmed) {
              abrirEtiquetaRetalho(response.retalhos);
            }
          });
        }
      } else {
        toastr.error("Erro ao realizar apontamento em lote.");
      }
    } catch (err) {
      console.error("[APONTAMENTO LOTE] Erro:", err);
      toastr.error(err.message || "Erro de conexão ao apontar operações.");
    }
  }

  // Abre o PDF da etiqueta de retalho em nova aba inspirado no modelo Argox
  function abrirEtiquetaRetalho(retalhos) {
    if (!retalhos || !retalhos.length) return;
    let baseUrl = (typeof appBaseUrl !== "undefined" && appBaseUrl)
      ? appBaseUrl
      : ((typeof base_url !== "undefined" && base_url) ? base_url : "/");

    // Limpa qualquer sufixo indevido de vendas (general/sales)
    baseUrl = baseUrl.replace(/\/general\/sales\/?$/i, "/").replace(/\/+$/, "") + "/";
    const urlDestino = baseUrl + "ppcp/operations_panel/etiqueta_retalho";

    const form = document.createElement("form");
    form.method = "POST";
    form.action = urlDestino;
    form.target = "_blank";

    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "retalhos";
    input.value = JSON.stringify(retalhos);
    form.appendChild(input);

    document.body.appendChild(form);
    form.submit();
    document.body.removeChild(form);
  }

  // Variáveis para armazenar a operação e o setor atualmente visualizados no modal de engenharia
  let currentEngOpId = null;
  let currentEngSetorId = null;
  let currentEngResponse = null;
  let currentSubstOriginal = null;
  let searchSubstTimeout = null;
  let currentTransfEstoquesOrigem = {};

  // Abre o modal de Engenharia do Produto consultando a API para a operação e setor selecionado
  async function openEngenhariaModal(opId, setorId = null) {
    if (!opId) return;
    currentEngOpId = opId;

    // Abre o modal imediatamente e exibe o estado de carregamento
    $("#modal-engenharia-overlay").addClass("open");
    $("#modal-eng-loading").show();
    $("#modal-eng-content-wrap").hide();
    $("#modal-eng-empty").hide();
    $("#modal-eng-status-resumo").empty();

    try {
      const params = setorId ? { setorId: setorId } : {};
      const response = await callApiGet(`/operacoes/engenharia/${opId}`, params, true);

      if (!response || !response.success) {
        throw new Error(response && response.message ? response.message : "Falha ao carregar engenharia.");
      }

      currentEngResponse = response;

      // Preenche os dados do cabeçalho
      const op = response.operacao || {};
      const prod = response.produto || {};
      $("#modal-eng-prod-desc").text(prod.descricao || "Produto sem descrição");
      $("#modal-eng-prod-code").text(prod.num_original ? `(Cód./Ref: ${prod.num_original})` : (prod.codigo_original ? `(Cód: ${prod.codigo_original})` : ""));
      $("#modal-eng-op").text(op.ordemProducao || "OP");
      $("#modal-eng-pedido").text(`Pedido: ${op.pedido || "-"}`);
      $("#modal-eng-qtd-op").text(`Qtd. da OP: ${Number(op.quantidade || 1).toLocaleString('pt-BR')}`);
      if (response.celula && response.celula.nome) {
        const estNome = response.celula.setor_estoque ? ` [Estoque: ${response.celula.setor_estoque.nome}]` : "";
        $("#modal-eng-celula").html(`<i class="fas fa-microchip mr-1"></i>Célula: <b>${$("<div>").text(response.celula.nome).html()}</b>${estNome}`).show();
      } else {
        $("#modal-eng-celula").hide();
      }

      // Monta o seletor de setor de estoque
      const setores = response.setores || [];
      const setorAtivo = response.setorAtivo;
      currentEngSetorId = setorAtivo;
      const $selectSetor = $("#modal-eng-setor-select");
      const $badgeSetor = $("#modal-eng-setor-badge");

      if (setores.length > 1) {
        let optionsHtml = "";
        setores.forEach((s) => {
          const isSel = s.codigo === setorAtivo ? "selected" : "";
          optionsHtml += `<option value="${s.codigo}" ${isSel}>${s.nome}</option>`;
        });

        if ($selectSetor.data("select2")) {
          $selectSetor.select2("destroy");
        }

        $selectSetor.html(optionsHtml).show();
        $badgeSetor.hide();

        // Inicializa o Select2 com campo de pesquisa ativo dentro do modal
        $selectSetor.select2({
          placeholder: "Selecione ou busque um setor...",
          width: "100%",
          dropdownParent: $("#modal-engenharia-overlay"),
          minimumResultsForSearch: 0,
          language: {
            noResults: function () {
              return "Nenhum setor encontrado";
            }
          }
        });
      } else if (setores.length === 1) {
        if ($selectSetor.data("select2")) {
          $selectSetor.select2("destroy");
        }
        $selectSetor.hide();
        $badgeSetor.html(`<i class="fas fa-warehouse mr-1"></i> ${setores[0].nome}`).removeClass("badge-warning").addClass("badge-primary").show();
      } else {
        if ($selectSetor.data("select2")) {
          $selectSetor.select2("destroy");
        }
        $selectSetor.hide();
        $badgeSetor.html('<i class="fas fa-lock mr-1"></i> Sem permissão de acesso a setores de estoque').removeClass("badge-primary").addClass("badge-warning").show();
      }

      // Preenche a tabela de componentes da engenharia
      const componentes = response.componentes || [];
      const $tbody = $("#modal-eng-tbody");
      $tbody.empty();

      if (componentes.length > 0) {
        let rowsHtml = "";
        let itensEmFalta = 0;

        componentes.forEach((comp, idx) => {
          const isSuficiente = comp.status === "SUFICIENTE";
          if (!isSuficiente) itensEmFalta++;

          const badgeClass = isSuficiente ? "badge-success" : "badge-danger";
          const badgeText = isSuficiente ? "Disponível" : "Falta";
          const saldoClass = isSuficiente ? "text-success font-weight-bold" : "text-danger font-weight-bold";

          const qtdEstrFmt = Number(comp.qtd_unitaria || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
          const qtdNecFmt = Number(comp.qtd_necessaria || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
          const estoqueFmt = Number(comp.estoque || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
          const saldoFmt = Number(comp.saldo || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });

          const safeDesc = $("<div>").text(comp.descricao || "").html();
          const safeGrupoNome = $("<div>").text(comp.grupo_nome || "").html();

          rowsHtml += `
            <tr>
              <td class="text-center text-muted font-weight-bold" style="font-size: 0.8rem;">${idx + 1}</td>
              <td><span class="font-weight-bold text-secondary">${comp.codigo}</span></td>
              <td>
                <div class="font-weight-bold text-dark">${safeDesc}</div>
                <div class="d-flex align-items-center flex-wrap mt-1" style="gap: 5px;">
                  ${comp.num_original ? `<small class="text-muted mr-1">Ref: ${comp.num_original}</small>` : ""}
                  ${comp.grupo_nome ? `<span class="badge badge-light border text-muted" style="font-size: 0.72rem;"><i class="fas fa-layer-group mr-1"></i>${safeGrupoNome}</span>` : ""}
                </div>
              </td>
              <td class="text-center font-weight-bold">${comp.unidade || "UN"}</td>
              <td class="text-right">${qtdEstrFmt}</td>
              <td class="text-right font-weight-bold text-primary">${qtdNecFmt}</td>
              <td class="text-right font-weight-bold">${estoqueFmt}</td>
              <td class="text-right ${saldoClass}">${saldoFmt}</td>
              <td class="text-center"><span class="badge ${badgeClass} px-2 py-1">${badgeText}</span></td>
              <td><span class="text-muted small">${comp.localizacao || "-"}</span></td>
              <td class="text-center">
                <button type="button" class="btn btn-xs btn-warning btn-substituir-componente font-weight-bold py-1 px-2"
                  data-id="${comp.codigo}"
                  data-desc="${safeDesc}"
                  data-grupo="${comp.grupo_id || 0}"
                  data-grupo-nome="${safeGrupoNome}"
                  data-unid="${comp.unidade || 'UN'}"
                  data-qtd="${comp.qtd_necessaria || 0}"
                  title="Substituir componente na Ordem de Produção">
                  <i class="fas fa-exchange-alt mr-1"></i> Substituir
                </button>
              </td>
            </tr>
          `;
        });

        $tbody.html(rowsHtml);
        $("#modal-eng-content-wrap").show();
        $("#modal-eng-empty").hide();

        if (itensEmFalta > 0) {
          $("#modal-eng-status-resumo").html(
            `<span class="text-danger font-weight-bold"><i class="fas fa-exclamation-triangle mr-1"></i>${itensEmFalta} item(ns) com estoque insuficiente no setor</span>`
          );
        } else {
          $("#modal-eng-status-resumo").html(
            `<span class="text-success font-weight-bold"><i class="fas fa-check-circle mr-1"></i>Estoque disponível para toda a engenharia</span>`
          );
        }
      } else {
        $("#modal-eng-content-wrap").hide();
        $("#modal-eng-empty").show();
      }
    } catch (err) {
      console.error("[MODAL ENGENHARIA] Erro:", err);
      toastr.error(err.message || "Erro ao consultar engenharia do produto.");
      closeEngenhariaModal();
    } finally {
      $("#modal-eng-loading").hide();
    }
  }

  function closeEngenhariaModal() {
    const $selectSetor = $("#modal-eng-setor-select");
    if ($selectSetor.data("select2")) {
      $selectSetor.select2("close");
    }
    $("#modal-engenharia-overlay").removeClass("open");
    currentEngOpId = null;
    currentEngSetorId = null;
    currentEngResponse = null;
  }

  // ===== GERAR SOLICITAÇÃO DE TRANSFERÊNCIA =====
  // Lotes/séries: produto com "Controla lote/série" leva os lotes escolhidos no setor de origem (modal compartilhado
  // helpers/buscas/lote_serie.js; a API grava em lotes_series_movint e o SAX desktop os aplica ao efetuar)
  const transfLoteSerie = new Set();   // produtos que controlam lote (POST /operacoes/estoque-setor → lote_serie)
  const transfLotes = new Map();       // produto -> lotes escolhidos [{ lote_serie_id, lote, serie, quantidade }]

  function desenharLotesTransf($row) {
    const prodId = Number($row.data("id"));
    const $cel = $row.find(".transf-lotes");
    if (!transfLoteSerie.has(prodId)) { $cel.empty(); return; }
    const qtd = parseFloat($row.find(".input-transf-qtd").val()) || 0;
    const lotes = transfLotes.get(prodId) || [];
    const ok = lotesConferem(lotes, qtd);
    $cel.html(`
      <button type="button" class="btn btn-xs btn-outline-secondary py-0 px-2 mt-1 btn-transf-lotes" data-id="${prodId}" title="Lotes e séries do item (saem do setor de origem)">
        <i class="fas fa-layer-group mr-1"></i>${ok ? "Lotes" : "Escolher lotes"}
      </button>
      <div class="${ok ? "text-muted" : "text-danger"}" style="font-size: 0.72rem; white-space: normal;">${ok ? $("<div>").text(resumoLotes(lotes)).html() : (lotes.length ? "a soma dos lotes não confere" : "obrigatório: controla lote/série")}</div>`);
  }

  async function escolherLotesTransf(prodId) {
    const $row = $(`#modal-transf-tbody tr.transf-row[data-id="${prodId}"]`);
    const origemId = parseInt($("#modal-transf-setor-origem").val());
    const qtd = parseFloat($row.find(".input-transf-qtd").val()) || 0;
    if (!origemId) { toastr.warning("Selecione o setor de origem antes de escolher os lotes."); return; }
    if (!(qtd > 0)) { toastr.warning("Informe a quantidade a transferir antes de escolher os lotes."); return; }
    // O modal de lotes (Bootstrap) fica por baixo deste painel: esconde o painel enquanto escolhe
    const $overlay = $("#modal-solicitacao-transf-overlay").removeClass("open");
    try {
      const lotes = await distribuirLotes({
        produto: { codigo: prodId, descricao: $row.data("desc") || $row.find(".transf-item-desc").text() },
        quantidade: qtd, unidade: $row.find(".input-transf-qtd").data("unid") || "", setor: origemId, entSai: "S",
        lotes: transfLotes.get(prodId) || [],
      });
      if (lotes) transfLotes.set(prodId, lotes);
    } finally {
      $overlay.addClass("open");
      desenharLotesTransf($row);
    }
  }

  // Consulta estoques dos componentes no setor de origem selecionado e recalcula o saldo da origem
  async function atualizarEstoquesOrigemTransf() {
    if (!currentEngResponse || !currentEngResponse.componentes || currentEngResponse.componentes.length === 0) {
      return;
    }

    const origemId = parseInt($("#modal-transf-setor-origem").val());
    if (!origemId) return;

    const prodIds = currentEngResponse.componentes.map(c => c.codigo);

    $(".transf-col-est-origem").html('<span class="spinner-border spinner-border-sm text-muted" role="status"></span>');
    $(".transf-col-saldo-origem").html('<span class="spinner-border spinner-border-sm text-muted" role="status"></span>');

    try {
      const resp = await callApiPost("/operacoes/estoque-setor", { setorId: origemId, produtos: prodIds }, true);
      const estoques = (resp && resp.estoques) ? resp.estoques : {};
      currentTransfEstoquesOrigem = estoques;
      transfLoteSerie.clear();
      ((resp && resp.lote_serie) || []).forEach((id) => transfLoteSerie.add(Number(id)));

      $("#modal-transf-tbody tr.transf-row").each(function () {
        const prodId = $(this).data("id");
        const est = estoques[prodId] !== undefined ? Number(estoques[prodId]) : 0;
        const $input = $(this).find(".input-transf-qtd");
        const qtdTransf = parseFloat($input.val()) || 0;
        const saldoOrigem = est - qtdTransf;

        $(this).attr("data-estoque-origem", est);
        $(this).attr("data-saldo-origem", saldoOrigem);

        const estClass = est <= 0 ? "text-danger font-weight-bold" : "text-success font-weight-bold";
        const saldoClass = saldoOrigem <= 0 ? "text-danger font-weight-bold" : "text-success font-weight-bold";

        $(this).find(".transf-col-est-origem").html(`
          <span class="${estClass}">
            ${est.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
            ${est <= 0 ? (est === 0 ? ' <small class="badge badge-secondary py-0 px-1">Zero</small>' : ' <small class="badge badge-danger py-0 px-1">Neg</small>') : ''}
          </span>
        `);

        $(this).find(".transf-col-saldo-origem").html(`
          <span class="${saldoClass}">
            ${saldoOrigem.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
            ${saldoOrigem <= 0 ? ' <small class="badge badge-danger py-0 px-1">Falta</small>' : ''}
          </span>
        `);
        desenharLotesTransf($(this));
      });
    } catch (err) {
      console.warn("[TRANSF] Falha ao atualizar estoques do setor de origem:", err);
      $(".transf-col-est-origem").text("-");
      $(".transf-col-saldo-origem").text("-");
    }
  }

  function openSolicitacaoTransfModal() {
    if (!currentEngResponse || !currentEngResponse.componentes || currentEngResponse.componentes.length === 0) {
      toastr.warning("Não há componentes na engenharia para transferir.");
      return;
    }

    const op = currentEngResponse.operacao || {};
    const prod = currentEngResponse.produto || {};
    $("#modal-transf-op-badge").text(op.ordemProducao || "OP");
    $("#modal-transf-prod-desc").text(prod.descricao || "Produto");

    // Popula setores de origem e destino
    const setoresOrigemDisponiveis = (currentEngResponse.todosSetores && currentEngResponse.todosSetores.length > 0)
      ? currentEngResponse.todosSetores
      : (currentEngResponse.setores || []);

    // Determina se a célula da operação possui um estoque_id vinculado (tabela celulas_trab)
    const temEstoqueCelula = Boolean(
      currentEngResponse.celula && 
      currentEngResponse.celula.estoque_id && 
      currentEngResponse.celula.setor_estoque
    );

    const setoresDestinoDisponiveis = temEstoqueCelula
      ? [currentEngResponse.celula.setor_estoque]
      : (currentEngResponse.setoresDestino && currentEngResponse.setoresDestino.length > 0
          ? currentEngResponse.setoresDestino
          : setoresOrigemDisponiveis);

    let origemHtml = "";
    let destinoHtml = "";
    const setorAtivoDestino = temEstoqueCelula 
      ? currentEngResponse.celula.estoque_id 
      : (currentEngSetorId || (setoresDestinoDisponiveis[0] ? setoresDestinoDisponiveis[0].codigo : null));

    // Procura se tem setor com código 1 (EST ALMOXARIFADO) como origem padrão
    const temAlmox1 = setoresOrigemDisponiveis.some(s => s.codigo === 1);
    const padraoOrigem = temAlmox1 ? 1 : (setoresOrigemDisponiveis[0] ? setoresOrigemDisponiveis[0].codigo : 1);

    setoresOrigemDisponiveis.forEach(s => {
      const isSelOrig = s.codigo === padraoOrigem ? "selected" : "";
      origemHtml += `<option value="${s.codigo}" ${isSelOrig}>${s.nome}</option>`;
    });

    setoresDestinoDisponiveis.forEach(s => {
      const isSelDest = (s.codigo === setorAtivoDestino || setoresDestinoDisponiveis.length === 1) ? "selected" : "";
      destinoHtml += `<option value="${s.codigo}" ${isSelDest}>${s.nome}</option>`;
    });

    // Se a célula estiver vinculada a um estoque, exibe identificação clara no label
    if (temEstoqueCelula && currentEngResponse.celula.nome) {
      $("#modal-transf-destino-label").html(
        `<i class="fas fa-map-marker-alt text-primary mr-1"></i> Setor Destino (Célula: <b>${$("<div>").text(currentEngResponse.celula.nome).html()}</b>):`
      );
    } else {
      $("#modal-transf-destino-label").html(
        `<i class="fas fa-map-marker-alt text-primary mr-1"></i> Setor Destino (Produção):`
      );
    }

    const $selectOrigem = $("#modal-transf-setor-origem");
    const $selectDestino = $("#modal-transf-setor-destino");

    if ($selectOrigem.data("select2")) {
      $selectOrigem.select2("destroy");
    }
    if ($selectDestino.data("select2")) {
      $selectDestino.select2("destroy");
    }

    $selectOrigem.html(origemHtml);
    $selectDestino.html(destinoHtml);

    // Popula a tabela com os componentes
    const $tbody = $("#modal-transf-tbody");
    $tbody.empty();
    let rowsHtml = "";

    currentEngResponse.componentes.forEach((comp, idx) => {
      const isFalta = comp.status !== "SUFICIENTE";
      const qtdSugerida = isFalta && comp.saldo < 0 ? Math.abs(comp.saldo) : (comp.qtd_necessaria || 1);
      const qtdFormatada = Number(qtdSugerida).toFixed(4);

      rowsHtml += `
        <tr class="transf-row" data-id="${comp.codigo}" data-desc="${$("<div>").text(comp.descricao).html()}" data-estoque-origem="0" data-saldo-origem="0">
          <td class="text-center">
            <input type="checkbox" class="chk-transf-item" data-id="${comp.codigo}" ${isFalta ? "checked" : "checked"}>
          </td>
          <td><span class="font-weight-bold text-secondary">${comp.codigo}</span></td>
          <td>
            <div class="font-weight-bold text-dark transf-item-desc" style="font-size: 0.85rem;">${$("<div>").text(comp.descricao).html()}</div>
            ${comp.num_original ? `<small class="text-muted">Ref: ${comp.num_original}</small>` : ""}
          </td>
          <td class="text-center font-weight-bold">${comp.unidade || "UN"}</td>
          <td class="text-right text-muted">${Number(comp.qtd_necessaria || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}</td>
          <td class="text-right transf-col-est-origem"><span class="spinner-border spinner-border-sm text-muted"></span></td>
          <td class="text-right transf-col-saldo-origem"><span class="spinner-border spinner-border-sm text-muted"></span></td>
          <td class="text-right">
            <input type="number" step="any" min="0.0001" class="form-control form-control-sm text-right font-weight-bold input-transf-qtd"
              value="${qtdFormatada}" data-id="${comp.codigo}" data-unid="${comp.unidade || 'UN'}" style="max-width: 120px; display: inline-block;">
            <div class="transf-lotes"></div>
          </td>
        </tr>
      `;
    });

    $tbody.html(rowsHtml);
    $("#chk-transf-select-all").prop("checked", true);
    atualizarContadorTransf();

    // Inicializa Select2 com width 100% antes de abrir o modal para renderização imediata e estável
    $selectOrigem.select2({
      placeholder: "Selecione ou busque um setor...",
      width: "100%",
      dropdownParent: $("#modal-solicitacao-transf-overlay"),
      minimumResultsForSearch: 0,
      language: {
        noResults: function () {
          return "Nenhum setor encontrado";
        }
      }
    });

    $selectDestino.select2({
      placeholder: "Selecione ou busque um setor...",
      width: "100%",
      dropdownParent: $("#modal-solicitacao-transf-overlay"),
      minimumResultsForSearch: 0,
      language: {
        noResults: function () {
          return "Nenhum setor encontrado";
        }
      }
    });

    // Lotes escolhidos valem para o setor de origem: abrir o painel ou trocar a origem limpa a escolha
    transfLotes.clear();
    $selectOrigem.off("change.transfOrigem").on("change.transfOrigem", function () {
      transfLotes.clear();
      atualizarEstoquesOrigemTransf();
    });

    // Fecha o modal de engenharia e abre o modal de transferencia imediatamente
    $("#modal-engenharia-overlay").removeClass("open");
    $("#modal-solicitacao-transf-overlay").addClass("open");

    // Consulta estoques do setor de origem silenciosamente em background
    atualizarEstoquesOrigemTransf();
  }

  function closeSolicitacaoTransfModal(voltarParaEngenharia = true) {
    const deveVoltar = (voltarParaEngenharia !== false);
    const $selectOrigem = $("#modal-transf-setor-origem");
    const $selectDestino = $("#modal-transf-setor-destino");
    if ($selectOrigem.data("select2")) {
      $selectOrigem.select2("close");
    }
    if ($selectDestino.data("select2")) {
      $selectDestino.select2("close");
    }
    $("#modal-solicitacao-transf-overlay").removeClass("open");

    // Reabre o modal de engenharia ao fechar/cancelar a transferencia
    if (deveVoltar && currentEngOpId) {
      $("#modal-engenharia-overlay").addClass("open");
    }
  }

  function atualizarContadorTransf() {
    const total = $(".chk-transf-item").length;
    const selecionados = $(".chk-transf-item:checked").length;
    $("#modal-transf-selected-count").text(`${selecionados} de ${total} item(ns) selecionado(s)`);
    $("#chk-transf-select-all").prop("checked", total > 0 && selecionados === total);
  }

  async function confirmarSolicitacaoTransf() {
    const origemId = parseInt($("#modal-transf-setor-origem").val());
    const destinoId = parseInt($("#modal-transf-setor-destino").val());

    if (!origemId || !destinoId) {
      toastr.warning("Selecione os setores de origem e destino.");
      return;
    }

    if (origemId === destinoId) {
      toastr.warning("O setor de origem e o de destino não podem ser iguais.");
      return;
    }

    const itens = [];
    const itensCriticos = [];
    const semLotes = [];

    $(".chk-transf-item:checked").each(function () {
      const prodId = $(this).data("id");
      const $row = $(this).closest("tr");
      const desc = $row.find(".transf-item-desc").text() || `Produto ${prodId}`;
      const $input = $row.find(".input-transf-qtd");
      const qtd = parseFloat($input.val());
      const unid = $input.data("unid") || "UN";
      const estOrigem = parseFloat($row.attr("data-estoque-origem")) || 0;
      const saldoOrigemAttr = parseFloat($row.attr("data-saldo-origem"));
      const saldoOrigem = isNaN(saldoOrigemAttr) ? (estOrigem - qtd) : saldoOrigemAttr;

      if (prodId && qtd > 0) {
        const item = {
          produto_id: prodId,
          quantidade: qtd,
          unidade: unid
        };
        if (transfLoteSerie.has(Number(prodId))) {
          const lotes = transfLotes.get(Number(prodId)) || [];
          if (!lotesConferem(lotes, qtd)) semLotes.push(`#${prodId} - ${desc}`);
          item.lotes = lotes.map((l) => ({ lote_serie_id: l.lote_serie_id, quantidade: l.quantidade }));
        }
        itens.push(item);

        // Se o saldo do produto no setor de origem for negativo ou igual a 0
        if (estOrigem <= 0 || saldoOrigem <= 0) {
          itensCriticos.push({
            codigo: prodId,
            descricao: desc,
            estoqueOrigem: estOrigem,
            saldoOrigem: saldoOrigem,
            quantidade: qtd,
            unidade: unid
          });
        }
      }
    });

    if (itens.length === 0) {
      toastr.warning("Selecione ao menos um componente com quantidade válida maior que zero.");
      return;
    }

    // Produto com lote/série: a soma dos lotes escolhidos tem de bater com a quantidade (a API confere de novo)
    if (semLotes.length > 0) {
      Swal.fire({
        icon: "warning",
        title: "Escolha os lotes",
        html: `Os produtos abaixo controlam lote/série: use o botão <b>Escolher lotes</b> de cada item para dizer de quais lotes do setor de origem eles saem.<ul class="text-left mt-2 mb-0">${semLotes.map((t) => `<li>${$("<div>").text(t).html()}</li>`).join("")}</ul>`,
        confirmButtonText: "Entendi",
      });
      return;
    }

    // Se houver produtos com saldo zerado ou negativo no setor de origem, solicita confirmação via Swal.fire
    if (itensCriticos.length > 0) {
      const nomeSetorOrigem = $("#modal-transf-setor-origem option:selected").text() || "setor de origem";
      let itensListHtml = '<div style="max-height: 200px; overflow-y: auto; text-align: left;" class="p-2 border rounded bg-light mb-2">';
      itensCriticos.forEach(it => {
        const motivo = it.estoqueOrigem === 0 
          ? "Estoque zerado no setor de origem" 
          : (it.estoqueOrigem < 0 
            ? "Estoque negativo no setor de origem" 
            : "Saldo ficará negativo com a transferência");
        itensListHtml += `
          <div class="mb-2 pb-2 border-bottom">
            <div class="font-weight-bold text-dark">#${it.codigo} - ${$("<div>").text(it.descricao).html()}</div>
            <div class="d-flex justify-content-between small text-muted mt-1">
              <span>Estoque Origem: <b class="${it.estoqueOrigem <= 0 ? 'text-danger' : 'text-success'}">${it.estoqueOrigem.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} ${it.unidade}</b></span>
              <span>Solicitado: <b>${it.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} ${it.unidade}</b></span>
              <span>Saldo: <b class="text-danger">${it.saldoOrigem.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}</b></span>
            </div>
            <div class="small text-danger font-weight-bold mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>${motivo}</div>
          </div>
        `;
      });
      itensListHtml += '</div>';

      const confirmResult = await Swal.fire({
        icon: "warning",
        title: "Saldo Zerado ou Negativo",
        html: `
          <div class="text-left mb-2 text-dark">
            O(s) seguinte(s) produto(s) possui(em) saldo zerado ou negativo no setor de origem (<b>${nomeSetorOrigem}</b>):
          </div>
          ${itensListHtml}
          <div class="mt-3 font-weight-bold text-dark text-center" style="font-size: 1rem;">
            Deseja realmente solicitar a transferência com o saldo zerado ou negativo?
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-check mr-1"></i> Sim, solicitar transferência',
        cancelButtonText: '<i class="fas fa-times mr-1"></i> Cancelar',
        confirmButtonColor: "#0284c7",
        cancelButtonColor: "#6c757d",
        focusCancel: true
      });

      if (!confirmResult.isConfirmed) {
        return;
      }
    }

    const $btnConfirmar = $("#btn-confirmar-transf");
    $btnConfirmar.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');

    try {
      const opInfo = (currentEngResponse && currentEngResponse.operacao) ? currentEngResponse.operacao : {};
      const response = await callApiPost("/movinterno/transferencia", {
        opId: currentEngOpId,
        origemSetorId: origemId,
        destinoSetorId: destinoId,
        pedido_id: opInfo.pedido_id || opInfo.num_pedido || 0,
        producao_id: opInfo.producao_id || 0,
        itens: itens
      }, true);

      if (!response || !response.success) {
        throw new Error(response && response.message ? response.message : "Falha ao gerar solicitação.");
      }

      closeSolicitacaoTransfModal(false);
      transfLotes.clear();
      // Lote vencido na escolha: a API aceita e devolve o aviso
      (response.avisos || []).forEach((aviso) => toastr.warning(aviso, "Lotes e séries", { timeOut: 10000 }));

      // Sucesso com Swal.fire em vez de toastr
      await Swal.fire({
        icon: "success",
        title: "Transferência Solicitada com Sucesso!",
        html: `<b>${response.message || "Solicitação de transferência gerada com sucesso!"}</b><br><br>
               <span class="text-muted small">A pendência de movimentação interna foi registrada no sistema.</span>`,
        confirmButtonText: "OK",
        confirmButtonColor: "#0284c7"
      });

      // Recarrega engenharia para atualizar estoques e previsões apos o fechamento do Swal
      if (currentEngOpId) {
        openEngenhariaModal(currentEngOpId, currentEngSetorId);
      }
    } catch (err) {
      console.error("[SOLICITACAO TRANSF] Erro:", err);
      // Mantem o modal de transferencia aberto em caso de falha para correcao
      $("#modal-solicitacao-transf-overlay").addClass("open");
      Swal.fire({
        icon: "error",
        title: "Erro ao Gerar Transferência",
        text: err.message || "Erro ao gerar solicitação de transferência.",
        confirmButtonText: "Entendido",
        confirmButtonColor: "#d33"
      });
    } finally {
      $btnConfirmar.prop("disabled", false).html('<i class="fas fa-check mr-1"></i> Gravar Transferência / Pendência');
    }
  }

  function openSubstituirModal(compData) {
    if (!compData || !compData.id) return;
    currentSubstOriginal = compData;

    $("#modal-subst-orig-desc").text(compData.desc || `Produto ${compData.id}`);
    $("#modal-subst-orig-cod").text(`Cód: ${compData.id}`);
    $("#modal-subst-grupo-badge").html(`<i class="fas fa-layer-group mr-1"></i>${compData.grupoNome || `Grupo ${compData.grupo}`}`);
    $("#modal-subst-busca").val("");

    // Fecha o modal de engenharia ao abrir substituicao para evitar sobreposicao
    $("#modal-engenharia-overlay").removeClass("open");
    $("#modal-substituir-overlay").addClass("open");
    carregarProdutosSubstitutos(compData.grupo, compData.id, "");
  }

  function closeSubstituirModal(voltarParaEngenharia = true) {
    const deveVoltar = (voltarParaEngenharia !== false);
    $("#modal-substituir-overlay").removeClass("open");
    currentSubstOriginal = null;

    // Reabre o modal de engenharia ao fechar/cancelar substituicao
    if (deveVoltar && currentEngOpId) {
      $("#modal-engenharia-overlay").addClass("open");
    }
  }

  async function carregarProdutosSubstitutos(grupoId, excludeId, busca = "") {
    if (!grupoId) return;

    $("#modal-subst-loading").show();
    $("#modal-subst-table-wrap").hide();
    $("#modal-subst-empty").hide();

    try {
      const response = await callApiGet("/operacoes/produtos-substitutos", {
        grupo_id: grupoId,
        exclude_id: excludeId,
        setor_id: currentEngSetorId,
        busca: busca
      }, true);

      if (!response || !response.success) {
        throw new Error(response && response.message ? response.message : "Falha ao buscar produtos.");
      }

      const produtos = response.produtos || [];
      const $tbody = $("#modal-subst-tbody");
      $tbody.empty();

      if (produtos.length > 0) {
        let rowsHtml = "";
        produtos.forEach((p) => {
          const safeDesc = $("<div>").text(p.descricao).html();
          const estoqueFmt = Number(p.estoque || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
          const estoqueClass = (p.estoque || 0) > 0 ? "badge-success" : "badge-light border text-muted";

          rowsHtml += `
            <tr>
              <td><span class="font-weight-bold text-secondary">${p.codigo}</span></td>
              <td>
                <div class="font-weight-bold text-dark" style="font-size: 0.85rem;">${safeDesc}</div>
              </td>
              <td><span class="text-muted small">${p.num_original || "-"}</span></td>
              <td class="text-center font-weight-bold">${p.unidade || "UN"}</td>
              <td class="text-right">
                <span class="badge ${estoqueClass} px-2 py-1 font-weight-bold" style="font-size: 0.82rem;">${estoqueFmt}</span>
              </td>
              <td class="text-center">
                <button type="button" class="btn btn-xs btn-primary btn-escolher-substituto font-weight-bold py-1 px-2"
                  data-id="${p.codigo}"
                  data-desc="${safeDesc}">
                  <i class="fas fa-check mr-1"></i> Selecionar
                </button>
              </td>
            </tr>
          `;
        });

        $tbody.html(rowsHtml);
        $("#modal-subst-table-wrap").show();
        $("#modal-subst-empty").hide();
      } else {
        $("#modal-subst-table-wrap").hide();
        $("#modal-subst-empty").show();
      }
    } catch (err) {
      console.error("[SUBSTITUICAO] Erro ao carregar substitutos:", err);
      toastr.error(err.message || "Erro ao consultar produtos do grupo.");
    } finally {
      $("#modal-subst-loading").hide();
    }
  }

  function executarSubstituicao(novoProdId, novoProdDesc) {
    if (!currentSubstOriginal || !currentEngOpId) return;

    const opNum = (currentEngResponse && currentEngResponse.operacao && currentEngResponse.operacao.ordemProducao)
      ? currentEngResponse.operacao.ordemProducao
      : "OP";

    Swal.fire({
      title: "Confirmar Substituição?",
      html: `
        <div class="text-left" style="font-size: 0.92rem;">
          <p class="mb-2">Deseja realmente substituir o produto original na <strong>${opNum}</strong>?</p>
          <div class="p-2 mb-2 bg-light border rounded">
            <div class="text-danger small font-weight-bold mb-1"><i class="fas fa-times mr-1"></i> PRODUTO ORIGINAL (SAI):</div>
            <div><strong>${currentSubstOriginal.desc}</strong> (Cód: ${currentSubstOriginal.id})</div>
          </div>
          <div class="p-2 bg-light border rounded">
            <div class="text-success small font-weight-bold mb-1"><i class="fas fa-check mr-1"></i> NOVO PRODUTO (ENTRA):</div>
            <div><strong>${novoProdDesc}</strong> (Cód: ${novoProdId})</div>
          </div>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#f59e0b",
      cancelButtonColor: "#6c757d",
      confirmButtonText: '<i class="fas fa-exchange-alt mr-1"></i> Sim, Substituir Produto',
      cancelButtonText: "Cancelar",
      customClass: {
        container: "swal-above-modals"
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const response = await callApiPost("/operacoes/substituir-produto", {
            opId: currentEngOpId,
            produtoOriginalId: currentSubstOriginal.id,
            produtoNovoId: novoProdId
          }, false, "Substituindo produto na OP...");

          if (!response || !response.success) {
            throw new Error(response && response.message ? response.message : "Falha ao substituir produto.");
          }

          toastr.success(response.message || "Produto substituído na Ordem de Produção com sucesso!");
          closeSubstituirModal(false);

          // Recarrega o modal de engenharia para atualizar a lista com o novo produto e novos estoques
          await openEngenhariaModal(currentEngOpId, currentEngSetorId);
        } catch (err) {
          console.error("[SUBSTITUICAO] Erro ao substituir:", err);
          toastr.error(err.message || "Erro ao substituir produto na ordem de produção.");
        }
      }
    });
  }

  // Eventos da interface
  function bindEvents() {
    $("#cell-select").on("change", function () {
      currentCell = $(this).val() || "ALL";
      applyFilters();
    });

    $("#btn-filtrar").on("click", applyFilters);
    $("#filter-date, #filter-projeto, #filter-pedido, #filter-op").on(
      "keydown",
      function (e) {
        if (e.key === "Enter" || e.keyCode === 13) {
          e.preventDefault();
          applyFilters();
        }
      }
    );
    $("#btn-clear-filters").on("click", clearFilters);

    $("#btn-board").on("click", () => setView("board"));
    $("#btn-list").on("click", () => setView("list"));
    $("#group-by").on("change", () => renderList(currentFilteredOps));

    // Evento de clique nos cabeçalhos de agrupamento para expandir / recolher (Collapse)
    $(document).off("click", ".group-header-row").on("click", ".group-header-row", function () {
      const groupId = $(this).data("group");
      const $items = $(`.group-item-${groupId}`);
      const $icon = $(this).find(".group-toggle-icon");

      $items.toggle();
      if ($items.is(":visible")) {
        $icon.removeClass("fa-chevron-right").addClass("fa-chevron-down");
      } else {
        $icon.removeClass("fa-chevron-down").addClass("fa-chevron-right");
      }
    });

    $(document).on(
      "change",
      ".card-cb, .list-cb",
      function (e) {
        e.stopPropagation();
        const id = $(this).data("id");
        toggleSelect(id);
      }
    );

    $("#select-all-cb").on("change", function () {
      const checked = $(this).is(":checked");
      if (checked) {
        if (currentFilteredOps.length === 0) return;
        const distinctStatuses = new Set(currentFilteredOps.map((o) => o.status));
        if (distinctStatuses.size > 1) {
          toastr.warning(
            "A lista filtrada contém operações com status diferentes. Filtre por status específico para selecionar em lote."
          );
          $(this).prop("checked", false);
          return;
        }
        currentFilteredOps.forEach((op) => {
          selectedIds.add(String(op.id));
        });
      } else {
        currentFilteredOps.forEach((op) => {
          selectedIds.delete(String(op.id));
        });
      }
      applyFilters();
    });

    $("#btn-open-bulk-modal").on("click", openBulkModal);
    $("#btn-deselect-all").on("click", deselectAll);
    $("#btn-close-modal, #btn-x-modal-bulk").on("click", closeModal);
    $("#btn-confirm-bulk").on("click", confirmBulkApontamento);
    $("#modal-tipo").on("change", updateModalPerdaVisibility);

    // Eventos de perdas e retalhos com base na engenharia do produto
    $("#chk-informar-perda").on("change", updateModalPerdaVisibility);
    $("#chk-informar-retalho").on("change", updateModalPerdaVisibility);
    $("#btn-perder-tudo").on("click", perderTudoEngenharia);
    $("#btn-limpar-perdas").on("click", limparPerdasEngenharia);
    $("#btn-aplicar-motivo-todos").on("click", aplicarMotivoPerdaTodos);
    $("#btn-add-retalho-row").on("click", () => addRetalhoRow());

    // Evento de clique no card Kanban para abrir modal da engenharia do produto
    $(document).on("click", ".board-card", function (e) {
      if ($(e.target).closest(".card-cb, input[type='checkbox']").length) {
        return;
      }
      const opId = $(this).data("id");
      if (opId) {
        openEngenhariaModal(opId);
      }
    });

    // Evento de clique na linha da tabela de operações para abrir modal da engenharia
    $(document).on("click", ".list-table tbody tr", function (e) {
      if ($(e.target).closest(".cb-col, input[type='checkbox'], .group-header-row").length) {
        return;
      }
      const opId = $(this).data("id");
      if (opId) {
        openEngenhariaModal(opId);
      }
    });

    // Evento de troca de setor de estoque no modal de engenharia
    $("#modal-eng-setor-select").on("change", function () {
      const novoSetor = $(this).val();
      if (currentEngOpId && novoSetor && String(novoSetor) !== String(currentEngSetorId)) {
        openEngenhariaModal(currentEngOpId, novoSetor);
      }
    });

    // Eventos de fechamento do modal de engenharia
    $("#btn-close-modal-eng, #btn-x-modal-eng").on("click", closeEngenhariaModal);
    $("#modal-engenharia-overlay").on("click", function (e) {
      if ($(e.target).is("#modal-engenharia-overlay")) {
        closeEngenhariaModal();
      }
    });

    // ===== EVENTOS DA SOLICITAÇÃO DE TRANSFERÊNCIA =====
    $("#btn-abrir-solicitacao-transf").on("click", openSolicitacaoTransfModal);
    $("#btn-close-modal-transf, #btn-x-modal-transf").on("click", closeSolicitacaoTransfModal);
    $("#modal-solicitacao-transf-overlay").on("click", function (e) {
      if ($(e.target).is("#modal-solicitacao-transf-overlay")) {
        closeSolicitacaoTransfModal();
      }
    });

    $("#btn-transf-marcar-todos").on("click", function () {
      $(".chk-transf-item").prop("checked", true);
      atualizarContadorTransf();
    });

    $("#btn-transf-marcar-falta").on("click", function () {
      if (!currentEngResponse || !currentEngResponse.componentes) return;
      const faltantesIds = currentEngResponse.componentes
        .filter(c => c.status !== "SUFICIENTE")
        .map(c => String(c.codigo));

      $(".chk-transf-item").each(function () {
        const prodId = String($(this).data("id"));
        $(this).prop("checked", faltantesIds.includes(prodId));
      });
      atualizarContadorTransf();
    });

    $("#chk-transf-select-all").on("change", function () {
      const isChecked = $(this).is(":checked");
      $(".chk-transf-item").prop("checked", isChecked);
      atualizarContadorTransf();
    });

    $(document).on("click", ".btn-transf-lotes", function () {
      escolherLotesTransf(Number($(this).data("id")));
    });

    $(document).on("input change", ".input-transf-qtd", function () {
      const $row = $(this).closest("tr");
      desenharLotesTransf($row);
      const est = parseFloat($row.attr("data-estoque-origem")) || 0;
      const qtd = parseFloat($(this).val()) || 0;
      const saldo = est - qtd;
      $row.attr("data-saldo-origem", saldo);
      const saldoClass = saldo <= 0 ? "text-danger font-weight-bold" : "text-success font-weight-bold";
      $row.find(".transf-col-saldo-origem").html(`
        <span class="${saldoClass}">
          ${saldo.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
          ${saldo <= 0 ? ' <small class="badge badge-danger py-0 px-1">Falta</small>' : ''}
        </span>
      `);
    });

    $("#btn-confirmar-transf").on("click", confirmarSolicitacaoTransf);

    // ===== EVENTOS DE SUBSTITUIÇÃO DE PRODUTO =====
    $(document).on("click", ".btn-substituir-componente", function (e) {
      e.stopPropagation();
      const compData = {
        id: $(this).data("id"),
        desc: $(this).data("desc"),
        grupo: $(this).data("grupo"),
        grupoNome: $(this).data("grupo-nome"),
        unid: $(this).data("unid"),
        qtd: $(this).data("qtd")
      };
      openSubstituirModal(compData);
    });

    $("#btn-close-modal-subst, #btn-x-modal-subst").on("click", closeSubstituirModal);
    $("#modal-substituir-overlay").on("click", function (e) {
      if ($(e.target).is("#modal-substituir-overlay")) {
        closeSubstituirModal();
      }
    });

    $("#modal-subst-busca").on("input", function () {
      const termo = $(this).val();
      clearTimeout(searchSubstTimeout);
      searchSubstTimeout = setTimeout(() => {
        if (currentSubstOriginal) {
          carregarProdutosSubstitutos(currentSubstOriginal.grupo, currentSubstOriginal.id, termo);
        }
      }, 300);
    });

    $("#modal-subst-btn-limpar-busca").on("click", function () {
      $("#modal-subst-busca").val("");
      if (currentSubstOriginal) {
        carregarProdutosSubstitutos(currentSubstOriginal.grupo, currentSubstOriginal.id, "");
      }
    });

    $(document).on("click", ".btn-escolher-substituto", function () {
      const novoId = $(this).data("id");
      const novoDesc = $(this).data("desc");
      executarSubstituicao(novoId, novoDesc);
    });

    // Fechamento ao clicar fora do modal de lote
    $("#modal-overlay").on("click", function (e) {
      if ($(e.target).is("#modal-overlay")) {
        closeModal();
      }
    });

    // Fecha o dropdown do select2 de máquinas ao rolar o modal ou tabela
    $(".modal-ops-table-wrap, .custom-modal").on("scroll", function () {
      if ($(".select2-container--open").length > 0) {
        $("#modal-ops-list select.modal-op-maquina-select").each(function () {
          if ($(this).data("select2")) {
            $(this).select2("close");
          }
        });
      }
    });

    // Fechar com tecla ESC
    $(document).on("keydown", function (e) {
      if (e.key === "Escape" || e.keyCode === 27) {
        if ($(".select2-container--open").length > 0) {
          $(".select2-hidden-accessible").select2("close");
          return;
        }
        if ($("#modal-substituir-overlay").hasClass("open")) {
          closeSubstituirModal();
          return;
        }
        if ($("#modal-solicitacao-transf-overlay").hasClass("open")) {
          closeSolicitacaoTransfModal();
          return;
        }
        if ($("#modal-engenharia-overlay").hasClass("open")) {
          closeEngenhariaModal();
          return;
        }
        if ($("#modal-overlay").hasClass("open")) {
          closeModal();
          return;
        }
      }
    });
  }

  // Filtro de OP deixado por outra tela (ex.: Tela inicial do PPCP > Precisa de atenção), usado uma vez
  try {
    const opDeOutraTela = sessionStorage.getItem("ppcp_painel_filtro_op");
    if (opDeOutraTela) {
      $("#filter-op").val(opDeOutraTela);
      sessionStorage.removeItem("ppcp_painel_filtro_op");
    }
  } catch (e) { /* armazenamento indisponível */ }

  // Inicialização assíncrona garantindo desbloqueio do painel ao finalizar
  bindEvents();
  Promise.allSettled([loadProjetosFilter(), loadMotivosPerda(), loadData()]).then(() => {
    hideLoading(true);
  });

  // Configura a recarga automática de dados a cada 2 minutos (120.000 ms) em segundo plano
  const AUTO_RELOAD_INTERVAL_MS = 2 * 60 * 1000;
  setInterval(() => {
    loadData(true);
  }, AUTO_RELOAD_INTERVAL_MS);
});
