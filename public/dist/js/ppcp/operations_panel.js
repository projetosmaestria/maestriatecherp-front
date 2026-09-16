import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";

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

  // Chamada de API POST com token JWT
  async function callApiPost(endpoint, body = {}) {
    showLoading("Processando apontamento...");
    try {
      if (typeof headers !== "undefined") {
        headers["x-access-token"] = localStorage.getItem("x-access-token");
      }
      const res = await api_post(endpoint, JSON.stringify(body));
      if (typeof res === "string" && res.startsWith("HTTP error:")) {
        throw new Error(res);
      }
      return res;
    } finally {
      hideLoading();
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
    if (op.status === "FINALIZADO" && op.endTime) {
      return new Date(op.endTime) - new Date(op.startTime);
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

  // Preenche o dropdown de células de trabalho
  function populateCellSelect() {
    const $select = $("#cell-select");
    const currentVal = $select.val() || "ALL";
    $select.html('<option value="ALL">Todas as Células</option>');

    if (availableCells && availableCells.length > 0) {
      availableCells.forEach((c) => {
        const valStr = "CEL" + String(c.CODIGO).padStart(2, "0");
        $select.append(
          `<option value="${valStr}">${c.NOME || "Célula " + c.CODIGO}</option>`
        );
      });
    } else {
      // Fallback para células padrão caso não haja células cadastradas
      const defaultCells = [
        { val: "CEL01", name: "Célula 01 - Usinagem" },
        { val: "CEL02", name: "Célula 02 - Montagem" },
        { val: "CEL03", name: "Célula 03 - Pintura" },
      ];
      defaultCells.forEach((c) => {
        $select.append(`<option value="${c.val}">${c.name}</option>`);
      });
    }

    $select.val(currentVal);
  }

  // Aplica os filtros configurados pelo usuário
  function getFilteredOps() {
    const cell = $("#cell-select").val();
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
    const and = ops.filter((o) => o.status === "EM_ANDAMENTO").length;
    const fin = ops.filter((o) => o.status === "FINALIZADO").length;
    const atras = ops.filter((o) => o.status === "ATRASADO").length;

    $("#summary").html(`
      <div class="summary-card sc-total"><div class="label">Total Operações</div><div class="value">${total}</div></div>
      <div class="summary-card sc-prog"><div class="label">Programado</div><div class="value">${prog}</div></div>
      <div class="summary-card sc-and"><div class="label">Em Andamento</div><div class="value">${and}</div></div>
      <div class="summary-card sc-atras"><div class="label">Em Atraso</div><div class="value">${atras}</div></div>
      <div class="summary-card sc-fin"><div class="label">Finalizadas</div><div class="value">${fin}</div></div>
    `);
  }

  // Renderiza quadro Kanban estilo colunas com limite para alta performance
  function renderBoard(ops) {
    const cols = [
      { key: "PROGRAMADO", id: "col-prog", title: "Programado", class: "col-prog" },
      { key: "EM_ANDAMENTO", id: "col-and", title: "Em Andamento", class: "col-and" },
      { key: "ATRASADO", id: "col-atras", title: "Em Atraso", class: "col-atras" },
      { key: "FINALIZADO", id: "col-fin", title: "Finalizada", class: "col-fin" },
    ];

    let html = "";
    cols.forEach((col) => {
      const colOps = ops.filter((o) => o.status === col.key);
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
          const sCls = statusClass(op.status);
          const sLbl = statusLabel(op.status);
          const isAtrasado = op.status === "ATRASADO" || op.atrasado;
          const isRunning = op.status === "EM_ANDAMENTO" || isAtrasado;
          const elapsedMs = getElapsedMs(op);
          const timeStr = isAtrasado ? formatDelay(elapsedMs) : formatDuration(elapsedMs);
          const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);

          const dataInicioTexto = op.dataInicio ? formatDateTime(op.dataInicio) : null;
          const dataFimTexto = op.dataFim ? formatDateTime(op.dataFim) : null;
          const atrasadoDesdeVal = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime || "";

          html += `
            <div class="board-card ${isSel ? "selected" : ""} ${isAtrasado ? "card-atrasado" : ""}" data-id="${op.id}">
              <div class="card-header-row">
                <input type="checkbox" class="card-cb" data-id="${op.id}" ${isSel ? "checked" : ""}>
                <span class="op-code-badge" title="Cód. Interno do Pedido: ${codInterno}">${codInterno}</span>
                <div class="priority-badge" title="Sequência / Prioridade">${op.priority}</div>
              </div>
              <div class="op-name">${op.name}</div>
              <div class="op-meta">
                <div>📁 <strong>Projetos:</strong> ${op.projeto}</div>
                <div>🛒 <strong>Pedido:</strong> <strong>${op.pedido}</strong> | <strong>OP:</strong> ${op.ordemProducao}</div>
                ${op.maquinaNome ? `<div>⚙️ <strong>Máquina:</strong> ${op.maquinaNome}</div>` : ""}
                ${dataInicioTexto ? `<div class="${isAtrasado && op.tipoAtraso === 'INICIO' ? 'text-danger font-weight-bold' : ''}">⏱️ <strong>${isAtrasado && op.tipoAtraso === 'INICIO' ? 'Atrasado desde' : 'Início'}:</strong> ${dataInicioTexto}</div>` : ""}
                ${dataFimTexto ? `<div class="${isAtrasado && op.tipoAtraso === 'FIM' ? 'text-danger font-weight-bold' : ''}">🏁 <strong>${isAtrasado && op.tipoAtraso === 'FIM' ? 'Atrasado desde' : 'Fim previsto'}:</strong> ${dataFimTexto}</div>` : ""}
              </div>

              <div class="elapsed-wrapper my-1">
                ${isAtrasado ? `<span class="elapsed-label text-danger"><i class="fas fa-exclamation-triangle mr-1"></i>Tempo de atraso:</span>` : ""}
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
          const sCls = statusClass(op.status);
          const sLbl = statusLabel(op.status);
          const isAtrasado = op.status === "ATRASADO" || op.atrasado;
          const isRunning = op.status === "EM_ANDAMENTO" || isAtrasado;
          const elapsedMs = getElapsedMs(op);
          const timeStr = isAtrasado ? formatDelay(elapsedMs) : formatDuration(elapsedMs);
          const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);
          const atrasadoDesdeVal = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime || "";
          const atrasadoDesdeTexto = atrasadoDesdeVal ? formatDateTime(atrasadoDesdeVal) : "";

          fullListHtml += `
            <tr class="group-item-${groupId} row-${sCls} ${isSel ? "row-selected" : ""}" data-id="${op.id}">
              <td class="cb-col">
                <input type="checkbox" class="list-cb" data-id="${op.id}" ${isSel ? "checked" : ""}>
              </td>
              <td style="color:#8b949e; font-size:0.8rem;">${index + 1}</td>
              <td class="op-code-cell" title="Cód. Interno do Pedido: ${codInterno}">${codInterno}</td>
              <td class="op-name-cell">${op.name}</td>
              <td class="meta-cell">${op.projeto}</td>
              <td class="meta-cell"><strong>${op.pedido}</strong></td>
              <td class="meta-cell">${op.ordemProducao}</td>
              <td class="meta-cell">${op.cellName}${op.maquinaNome ? `<div class="text-muted" style="font-size:0.75rem;"><i class="fas fa-cogs mr-1"></i>${op.maquinaNome}</div>` : ""}</td>
              <td><span class="status-pill ${sCls}"><span class="dot"></span> ${sLbl}</span></td>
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
    let rowsHtml = "";
    ops.forEach((op, index) => {
      const isSel = selectedIds.has(String(op.id));
      const sCls = statusClass(op.status);
      const sLbl = statusLabel(op.status);
      const isAtrasado = op.status === "ATRASADO" || op.atrasado;
      const isRunning = op.status === "EM_ANDAMENTO" || isAtrasado;
      const elapsedMs = getElapsedMs(op);
      const timeStr = isAtrasado ? formatDelay(elapsedMs) : formatDuration(elapsedMs);
      const codInterno = op.cod_interno || op.id_interna || (op.pedido && op.pedido !== '-' ? op.pedido : op.code);
      const atrasadoDesdeVal = op.atrasadoDesde || op.dataFim || op.dataInicio || op.startTime || "";
      const atrasadoDesdeTexto = atrasadoDesdeVal ? formatDateTime(atrasadoDesdeVal) : "";

      rowsHtml += `
        <tr class="row-${sCls} ${isSel ? "row-selected" : ""}" data-id="${op.id}">
          <td class="cb-col">
            <input type="checkbox" class="list-cb" data-id="${op.id}" ${isSel ? "checked" : ""}>
          </td>
          <td style="color:#8b949e; font-size:0.8rem;">${index + 1}</td>
          <td class="op-code-cell" title="Cód. Interno do Pedido: ${codInterno}">${codInterno}</td>
          <td class="op-name-cell">${op.name}</td>
          <td class="meta-cell">${op.projeto}</td>
          <td class="meta-cell"><strong>${op.pedido}</strong></td>
          <td class="meta-cell">${op.ordemProducao}</td>
          <td class="meta-cell">${op.cellName}${op.maquinaNome ? `<div class="text-muted" style="font-size:0.75rem;"><i class="fas fa-cogs mr-1"></i>${op.maquinaNome}</div>` : ""}</td>
          <td><span class="status-pill ${sCls}"><span class="dot"></span> ${sLbl}</span></td>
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
      const response = await callApiGet("/motivo_perda", { limit: -1 }, true);
      if (response && response.data && Array.isArray(response.data)) {
        allMotivosPerda = response.data;
      }
    } catch (e) {
      console.error("[PAINEL OPERACOES] Erro ao carregar motivos de perda:", e);
    }
  }

  // Alterna a exibição das colunas de perda dependendo do tipo de apontamento selecionado
  function updateModalPerdaVisibility() {
    const tipo = $("#modal-tipo").val();
    if (tipo === "FIM") {
      $(".th-perda-col, .td-perda-col").show();
      $(".modal-bulk-apontamento").addClass("has-perda");
    } else {
      $(".th-perda-col, .td-perda-col").hide();
      $(".modal-bulk-apontamento").removeClass("has-perda");
    }
  }

  // Modal de Apontamento em Lote com seleção individual de máquinas e motivos de perda por operação
  function openBulkModal() {
    if (selectedIds.size === 0) return;
    const selectedOps = allOperations.filter((o) =>
      selectedIds.has(String(o.id))
    );
    const $list = $("#modal-ops-list");
    $list.empty();

    // Monta o conjunto de opções de máquinas disponíveis
    let optionsMaquinasHtml = '<option value="">-- Nenhuma máquina selecionada --</option>';
    if (allMaquinas && allMaquinas.length > 0) {
      allMaquinas.forEach((m) => {
        const codM = String(m.CODIGO);
        const descM = m.DESCRICAO || `Máquina ${codM}`;
        optionsMaquinasHtml += `<option value="${codM}">${descM}</option>`;
      });
    }

    // Monta o conjunto de opções de motivos de perda disponíveis
    let optionsPerdaHtml = '<option value="">-- Sem perda --</option>';
    if (allMotivosPerda && allMotivosPerda.length > 0) {
      allMotivosPerda.forEach((m) => {
        const codP = String(m.codigo || m.CODIGO);
        const descP = m.descricao || m.DESCRICAO || `Motivo ${codP}`;
        optionsPerdaHtml += `<option value="${codP}">${descP}</option>`;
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
          <td class="td-perda-col" style="display: none;">
            <div class="d-flex align-items-center" style="gap: 6px;">
              <div class="modal-loss-input-group flex-grow-1" style="min-width: 170px;">
                <span class="modal-loss-addon"><i class="fas fa-exclamation-triangle"></i></span>
                <select class="form-control form-control-sm modal-op-perda-select" data-op-id="${opIdStr}">
                  ${optionsPerdaHtml}
                </select>
              </div>
              <div class="modal-loss-qtd-wrap" style="display: none; width: 85px; flex-shrink: 0;">
                <input type="number" 
                       class="form-control form-control-sm modal-op-perda-qtd text-center" 
                       data-op-id="${opIdStr}" 
                       placeholder="Qtd" 
                       value="1" 
                       min="0.0001" 
                       step="any" 
                       title="Quantidade perdida">
              </div>
            </div>
          </td>
        </tr>
      `);

      // Define a máquina previamente associada na OP gerada anteriormente
      if (preselectedMaquina) {
        $list.find(`select.modal-op-maquina-select[data-op-id="${opIdStr}"]`).val(preselectedMaquina);
      }
    });

    $("#modal-obs").val("");
    updateModalPerdaVisibility();
    $("#modal-overlay").addClass("open");
  }

  function closeModal() {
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

    if (tipo === "INICIO") {
      const selectedOps = allOperations.filter((o) => selectedIds.has(String(o.id)));
      const opsEmAndamento = selectedOps.filter(
        (o) => o.status === "EM_ANDAMENTO" || o.startTime
      );
      if (opsEmAndamento.length > 0) {
        toastr.warning(
          `Não é possível apontar Início para operações que já estão em andamento (${opsEmAndamento.length} selecionada(s)).`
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

    // Coleta motivos e quantidades de perda por operação quando o tipo de apontamento for FIM
    const perdasPorOp = {};
    if (tipo === "FIM") {
      $("#modal-ops-list tr").each(function () {
        const opId = $(this).data("op-id");
        const valMotivo = $(this).find("select.modal-op-perda-select").val();
        if (opId && valMotivo && valMotivo !== "") {
          const qtdVal = parseFloat($(this).find("input.modal-op-perda-qtd").val()) || 1;
          perdasPorOp[opId] = {
            motivoId: valMotivo,
            quantidade: qtdVal,
          };
        }
      });
    }

    try {
      const response = await callApiPost("/operacoes/apontamento_lote", {
        ids: idsArray,
        tipo: tipo,
        observacao: obs,
        maquinasPorOp: maquinasPorOp,
        perdasPorOp: perdasPorOp,
      });

      if (response && response.success) {
        toastr.success(response.message || "Apontamento realizado com sucesso!");
        closeModal();
        deselectAll();
        loadData(); // Recarrega os dados atualizados da API
      } else {
        toastr.error("Erro ao realizar apontamento em lote.");
      }
    } catch (err) {
      console.error("[APONTAMENTO LOTE] Erro:", err);
      toastr.error(err.message || "Erro de conexão ao apontar operações.");
    }
  }

  // Variáveis para armazenar a operação e o setor atualmente visualizados no modal de engenharia
  let currentEngOpId = null;
  let currentEngSetorId = null;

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

      // Preenche os dados do cabeçalho
      const op = response.operacao || {};
      const prod = response.produto || {};
      $("#modal-eng-prod-desc").text(prod.descricao || "Produto sem descrição");
      $("#modal-eng-prod-code").text(prod.num_original ? `(Cód./Ref: ${prod.num_original})` : (prod.codigo_original ? `(Cód: ${prod.codigo_original})` : ""));
      $("#modal-eng-op").text(op.ordemProducao || "OP");
      $("#modal-eng-pedido").text(`Pedido: ${op.pedido || "-"}`);
      $("#modal-eng-qtd-op").text(`Qtd. da OP: ${Number(op.quantidade || 1).toLocaleString('pt-BR')}`);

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
        $badgeSetor.text(setores[0].nome).show();
      } else {
        if ($selectSetor.data("select2")) {
          $selectSetor.select2("destroy");
        }
        $selectSetor.hide();
        $badgeSetor.text(response.setorAtivoNome || "Setor Padrão").show();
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

          rowsHtml += `
            <tr>
              <td class="text-center text-muted font-weight-bold" style="font-size: 0.8rem;">${idx + 1}</td>
              <td><span class="font-weight-bold text-secondary">${comp.codigo}</span></td>
              <td>
                <div class="font-weight-bold text-dark">${comp.descricao}</div>
                ${comp.num_original ? `<small class="text-muted">Ref: ${comp.num_original}</small>` : ""}
              </td>
              <td class="text-center font-weight-bold">${comp.unidade || "UN"}</td>
              <td class="text-right">${qtdEstrFmt}</td>
              <td class="text-right font-weight-bold text-primary">${qtdNecFmt}</td>
              <td class="text-right font-weight-bold">${estoqueFmt}</td>
              <td class="text-right ${saldoClass}">${saldoFmt}</td>
              <td class="text-center"><span class="badge ${badgeClass} px-2 py-1">${badgeText}</span></td>
              <td><span class="text-muted small">${comp.localizacao || "-"}</span></td>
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
  }

  // Eventos da interface
  function bindEvents() {
    $("#cell-select").on("change", function () {
      currentCell = $(this).val();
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
      currentFilteredOps.forEach((op) => {
        if (checked) {
          selectedIds.add(String(op.id));
        } else {
          selectedIds.delete(String(op.id));
        }
      });
      applyFilters();
    });

    $("#btn-open-bulk-modal").on("click", openBulkModal);
    $("#btn-deselect-all").on("click", deselectAll);
    $("#btn-close-modal, #btn-x-modal-bulk").on("click", closeModal);
    $("#btn-confirm-bulk").on("click", confirmBulkApontamento);
    $("#modal-tipo").on("change", updateModalPerdaVisibility);

    // Exibe ou oculta o campo de quantidade de acordo com o motivo de perda selecionado
    $(document).on("change", ".modal-op-perda-select", function () {
      const val = $(this).val();
      const $qtdWrap = $(this).closest("td").find(".modal-loss-qtd-wrap");
      if (val && val !== "") {
        $qtdWrap.stop(true, true).fadeIn(150);
        const $qtdInput = $qtdWrap.find(".modal-op-perda-qtd");
        if (!$qtdInput.val() || parseFloat($qtdInput.val()) <= 0) {
          $qtdInput.val(1);
        }
      } else {
        $qtdWrap.stop(true, true).fadeOut(150);
      }
    });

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

    // Fechamento ao clicar fora do modal de lote
    $("#modal-overlay").on("click", function (e) {
      if ($(e.target).is("#modal-overlay")) {
        closeModal();
      }
    });

    // Fechar com tecla ESC
    $(document).on("keydown", function (e) {
      if (e.key === "Escape" || e.keyCode === 27) {
        if ($("#modal-engenharia-overlay").hasClass("open")) {
          closeEngenhariaModal();
        }
        if ($("#modal-overlay").hasClass("open")) {
          closeModal();
        }
      }
    });
  }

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
