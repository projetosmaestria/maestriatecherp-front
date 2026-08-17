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

  // Formata tempo decorrido em hh:mm:ss
  function formatDuration(ms) {
    const total = Math.floor(Math.abs(ms) / 1000);
    const h = String(Math.floor(total / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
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
    if (op.status === "PROGRAMADO" || !op.startTime) {
      return 0;
    }
    return Date.now() - new Date(op.startTime).getTime();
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
        width: "100%"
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
      if (pedido && !(op.pedido || "").toLowerCase().includes(pedido))
        return false;
      if (
        opf &&
        !(
          (op.ordemProducao || "").toLowerCase().includes(opf) ||
          (op.code || "").toLowerCase().includes(opf)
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
          const elapsedMs = getElapsedMs(op);
          const timeStr = formatDuration(elapsedMs);
          const isRunning = op.status === "EM_ANDAMENTO";

          html += `
            <div class="board-card ${isSel ? "selected" : ""}" data-id="${op.id}">
              <div class="card-header-row">
                <input type="checkbox" class="card-cb" data-id="${op.id}" ${isSel ? "checked" : ""}>
                <span class="op-code-badge">${op.code}</span>
                <div class="priority-badge" title="Sequência / Prioridade">${op.priority}</div>
              </div>
              <div class="op-name">${op.name}</div>
              <div class="op-meta">
                <div>📁 <strong>Projetos:</strong> ${op.projeto}</div>
                <div>🛒 <strong>Pedido:</strong> <strong>${op.pedido}</strong> | <strong>OP:</strong> ${op.ordemProducao}</div>
              </div>
              <div class="elapsed ${isRunning ? "timer-running" : ""}" data-start="${op.startTime || ""}">${timeStr}</div>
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
          const timeStr = formatDuration(getElapsedMs(op));
          const isRunning = op.status === "EM_ANDAMENTO";

          fullListHtml += `
            <tr class="group-item-${groupId} row-${sCls} ${isSel ? "row-selected" : ""}" data-id="${op.id}">
              <td class="cb-col">
                <input type="checkbox" class="list-cb" data-id="${op.id}" ${isSel ? "checked" : ""}>
              </td>
              <td style="color:#8b949e; font-size:0.8rem;">${index + 1}</td>
              <td class="op-code-cell">${op.code}</td>
              <td class="op-name-cell">${op.name}</td>
              <td class="meta-cell">${op.projeto}</td>
              <td class="meta-cell"><strong>${op.pedido}</strong></td>
              <td class="meta-cell">${op.ordemProducao}</td>
              <td class="meta-cell">${op.cellName}</td>
              <td><span class="status-pill ${sCls}"><span class="dot"></span> ${sLbl}</span></td>
              <td class="elapsed-cell ${sCls} ${isRunning ? "timer-running" : ""}" data-start="${op.startTime || ""}">${timeStr}</td>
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
      const timeStr = formatDuration(getElapsedMs(op));
      const isRunning = op.status === "EM_ANDAMENTO";

      rowsHtml += `
        <tr class="row-${sCls} ${isSel ? "row-selected" : ""}" data-id="${op.id}">
          <td class="cb-col">
            <input type="checkbox" class="list-cb" data-id="${op.id}" ${isSel ? "checked" : ""}>
          </td>
          <td style="color:#8b949e; font-size:0.8rem;">${index + 1}</td>
          <td class="op-code-cell">${op.code}</td>
          <td class="op-name-cell">${op.name}</td>
          <td class="meta-cell">${op.projeto}</td>
          <td class="meta-cell"><strong>${op.pedido}</strong></td>
          <td class="meta-cell">${op.ordemProducao}</td>
          <td class="meta-cell">${op.cellName}</td>
          <td><span class="status-pill ${sCls}"><span class="dot"></span> ${sLbl}</span></td>
          <td class="elapsed-cell ${sCls} ${isRunning ? "timer-running" : ""}" data-start="${op.startTime || ""}">${timeStr}</td>
          <td class="worker-cell">${op.worker}</td>
        </tr>
      `;
    });
    $tbody.append(rowsHtml);
  }

  // Atualiza temporizadores apenas das operações em andamento ativas (alta performance 0% lag)
  function updateTimers() {
    const runningEls = document.getElementsByClassName("timer-running");
    if (!runningEls || runningEls.length === 0) return;
    const now = Date.now();
    for (let i = 0; i < runningEls.length; i++) {
      const el = runningEls[i];
      const startAttr = el.getAttribute("data-start");
      if (startAttr) {
        const startMs = new Date(startAttr).getTime();
        if (!isNaN(startMs)) {
          const ms = now - startMs;
          el.textContent = formatDuration(ms);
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

  // Modal de Apontamento em Lote
  function openBulkModal() {
    if (selectedIds.size === 0) return;
    const selectedOps = allOperations.filter((o) =>
      selectedIds.has(String(o.id))
    );
    const $list = $("#modal-ops-list");
    $list.empty();

    selectedOps.forEach((op) => {
      $list.append(`
        <li>
          <span class="li-code">${op.code}</span>
          <span class="li-name">${op.name}</span>
          <span class="li-op">${op.ordemProducao}</span>
        </li>
      `);
    });

    $("#modal-obs").val("");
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

    try {
      const response = await callApiPost("/operacoes/apontamento_lote", {
        ids: idsArray,
        tipo: tipo,
        observacao: obs,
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
    $("#btn-close-modal").on("click", closeModal);
    $("#btn-confirm-bulk").on("click", confirmBulkApontamento);
  }

  // Inicialização assíncrona garantindo desbloqueio do painel ao finalizar
  bindEvents();
  Promise.allSettled([loadProjetosFilter(), loadData()]).then(() => {
    hideLoading(true);
  });

  // Configura a recarga automática de dados a cada 2 minutos (120.000 ms) em segundo plano
  const AUTO_RELOAD_INTERVAL_MS = 2 * 60 * 1000;
  setInterval(() => {
    loadData(true);
  }, AUTO_RELOAD_INTERVAL_MS);
});
