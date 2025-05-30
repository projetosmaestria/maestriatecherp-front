import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

function getCurrentDateTime() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return {
    start: `${year}-${month}-${day}T00:00:00`,
    end: `${year}-${month}-${day}T23:59:59`,
  };
}

function showVehicleHistory(deviceId) {
  // Auxiliar para formatar a data
  const formatDateTime = (dateTimeString) => {
    if (!dateTimeString) return "N/A";

    const date = new Date(dateTimeString);
    if (isNaN(date.getTime())) return "N/A";

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");

    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
  };

  // Tradução
  const translateStatus = (key, value) => {
    const translations = {
      ACC: {
        key: "Ignição",
        values: {
          "ACC Off": "Desligada",
          "ACC On": "Ligada",
          Off: "Desligada",
          On: "Ligada",
        },
      },
      "Operation Status": {
        key: "Status da Operação",
        values: {
          Operating: "Em Funcionamento",
          "Not Operating": "Não Funcionando",
        },
      },
      "Vehicle Circuit": {
        key: "Circuito do Veículo",
        values: {
          Normal: "Normal",
          Abnormal: "Anormal",
        },
      },
      "Door Lock": {
        key: "Travas",
        values: {
          Unlocked: "Destravadas",
          Locked: "Travadas",
        },
      },
      "Front Door": {
        key: "Porta Dianteira",
        values: {
          Closed: "Fechada",
          Open: "Aberta",
        },
      },
      "Middle Door": {
        key: "Porta do Meio",
        values: {
          Closed: "Fechada",
          Open: "Aberta",
        },
      },
      "Back Door": {
        key: "Porta Traseira",
        values: {
          Closed: "Fechada",
          Open: "Aberta",
        },
      },
      "Driver Door": {
        key: "Porta do Motorista",
        values: {
          Closed: "Fechada",
          Open: "Aberta",
        },
      },
      "Custom Door": {
        key: "Porta Personalizada",
        values: {
          Closed: "Fechada",
          Open: "Aberta",
        },
      },
    };

    if (translations[key]) {
      const translatedKey = translations[key].key;
      let translatedValue = value;

      if (translations[key].values[value]) {
        translatedValue = translations[key].values[value];
      }

      return `<strong>${translatedKey}:</strong> ${translatedValue}<br>`;
    }

    return "";
  };

  // Modal
  const modalHtml = `
    <div class="modal fade" id="historyModal" tabindex="-1" role="dialog" aria-labelledby="historyModalLabel">
        <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
            <div class="modal-content">
                <div class="modal-header bg-primary text-white">
                    <h5 class="modal-title" id="historyModalLabel">
                        <i class="fas fa-history mr-2"></i>Histórico do Veículo - ID: ${deviceId}
                    </h5>
                    <button type="button" class="close text-white" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="card mb-4 shadow-sm">
                        <div class="card-header bg-light">
                            <h6 class="mb-0">
                                <i class="fas fa-filter mr-2"></i>Filtrar por Período
                            </h6>
                        </div>
                        <div class="card-body">
                            <form id="filterForm">
                                <div class="form-row">
                                    <div class="form-group col-md-5">
                                        <label for="startDate">Data Início</label>
                                        <input type="datetime-local" class="form-control" id="startDate">
                                    </div>
                                    <div class="form-group col-md-5">
                                        <label for="endDate">Data Fim</label>
                                        <input type="datetime-local" class="form-control" id="endDate">
                                    </div>
                                    <div class="form-group col-md-2 d-flex align-items-end">
                                        <button type="button" id="applyFilter" class="btn btn-primary btn-block">
                                            <i class="fas fa-search mr-1"></i> Filtrar
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                    
                    <div class="table-responsive">
                        <table class="table table-striped table-bordered table-hover" id="historyTable">
                            <thead class="thead-dark">
                                <tr>
                                    <th class="text-nowrap">Data/Hora</th>
                                    <th class="text-nowrap">Latitude</th>
                                    <th class="text-nowrap">Longitude</th>
                                    <th class="text-nowrap">Velocidade (km/h)</th>
                                    <th class="text-nowrap">Direção</th>
                                    <th class="text-nowrap">Elevação</th>
                                    <th class="text-nowrap">Status</th>
                                    <th class="text-nowrap">Mapa</th>
                                </tr>
                            </thead>
                            <tbody id="historyTableBody">
                                <tr>
                                    <td colspan="8" class="text-center py-4">
                                        <div class="spinner-border text-primary" role="status">
                                            <span class="sr-only">Carregando...</span>
                                        </div>
                                        <p class="mt-2 mb-0">Carregando dados...</p>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-dismiss="modal">
                        <i class="fas fa-times mr-1"></i> Fechar
                    </button>
                </div>
            </div>
        </div>
    </div>`;

  $("body").append(modalHtml);
  $("#historyModal").modal("show");

  // Função para carregar os dados
  const loadData = (startDate, endDate) => {
    // Converter para o formato ISO sem timezone (YYYY-MM-DDTHH:mm:ss)
    const formatForAPI = (dateString) => {
      const date = new Date(dateString);
      return date.toISOString().replace("Z", "");
    };

    const start = formatForAPI(startDate);
    const end = formatForAPI(endDate);

    // console.log("Enviando datas para API:", { start, end }); // Descomentar para log

    const url = `http://192.168.100.61:5090/eventos?veiculo_id=${deviceId}&data_inicio=${encodeURIComponent(
      start
    )}&data_fim=${encodeURIComponent(end)}`;

    $.ajax({
      url: url,
      type: "GET",
      beforeSend: function () {
        $("#historyTableBody").html(`
                <tr>
                    <td colspan="8" class="text-center py-4">
                        <div class="spinner-border text-primary" role="status">
                            <span class="sr-only">Carregando...</span>
                        </div>
                        <p class="mt-2 mb-0">Carregando dados...</p>
                    </td>
                </tr>
            `);
      },
      success: function (data) {
        //console.log("Dados recebidos:", data); // Descomentar para log
        const tableBody = $("#historyTableBody");
        tableBody.empty();

        if (!data || data.length === 0) {
          tableBody.html(`
                    <tr>
                        <td colspan="8" class="text-center py-4 text-muted">
                            <i class="fas fa-info-circle fa-2x mb-3"></i>
                            <h5>Nenhum registro encontrado para o período selecionado</h5>
                            <p>Período: ${formatDateTime(
                              start
                            )} até ${formatDateTime(end)}</p>
                        </td>
                    </tr>
                `);
          return;
        }

        data.forEach((event) => {
          if (event.eventos && event.eventos.records) {
            event.eventos.records.forEach((record) => {
              let statusFlags = "";

              const desiredStatuses = [
                "ACC",
                "Operation Status",
                "Vehicle Circuit",
                "Door Lock",
                "Front Door",
                "Middle Door",
                "Back Door",
                "Driver Door",
                "Custom Door",
              ];

              if (record.status_flags) {
                desiredStatuses.forEach((statusKey) => {
                  if (record.status_flags[statusKey]) {
                    statusFlags += translateStatus(
                      statusKey,
                      record.status_flags[statusKey]
                    );
                  }
                });
              }

              const row = `
                            <tr>
                                <td>${formatDateTime(record.card_time)}</td>
                                <td>${record.latitude || "N/A"}</td>
                                <td>${record.longitude || "N/A"}</td>
                                <td class="text-center">${
                                  record.speed_kmh || "0"
                                }</td>
                                <td class="text-center">${
                                  record.direction_deg || "0"
                                }°</td>
                                <td class="text-center">${
                                  record.elevation_m || "0"
                                } m</td>
                                <td><small>${
                                  statusFlags || "Nenhum status disponível"
                                }</small></td>
                                <td class="text-center">
                                    <a href="${
                                      record.url_maps_google || "#"
                                    }" target="_blank" class="btn btn-sm btn-info">
                                        <i class="fas fa-map-marked-alt"></i> Ver Mapa
                                    </a>
                                </td>
                            </tr>`;

              tableBody.append(row);
            });
          }
        });
      },
      error: function (xhr, status, error) {
        //console.error("Erro na requisição:", status, error);
        //console.error("Detalhes:", xhr.responseText); // Descomentar para log
        let errorMsg = "Erro ao carregar dados do histórico.";

        if (xhr.status === 0) {
          errorMsg =
            "Erro de conexão: Verifique sua rede ou o servidor pode estar offline.";
        } else if (xhr.status === 403) {
          errorMsg = "Acesso não autorizado: Tokens podem ser inválidos.";
        } else if (xhr.status === 404) {
          errorMsg = "Endpoint não encontrado.";
        }

        $("#historyTableBody").html(`
                <tr>
                    <td colspan="8" class="text-center py-4 text-danger">
                        <i class="fas fa-exclamation-triangle fa-2x mb-3"></i>
                        <h5>${errorMsg}</h5>
                        <p class="mb-0">Detalhes: ${error}</p>
                    </td>
                </tr>
            `);
      },
    });
  };

  // Configurar datas iniciais (hoje)
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));

  // Formatando para o input datetime-local (YYYY-MM-DDTHH:mm)
  $("#startDate").val(startOfDay.toISOString().slice(0, 16));
  $("#endDate").val(endOfDay.toISOString().slice(0, 16));

  loadData(startOfDay, endOfDay);

  $("#applyFilter").click(function () {
    const startDate = $("#startDate").val();
    const endDate = $("#endDate").val();

    if (!startDate || !endDate) {
      alert("Por favor, selecione ambas as datas (início e fim)");
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      alert("A data de início não pode ser maior que a data de fim");
      return;
    }

    loadData(startDate, endDate);
  });

  $("#historyModal").on("hidden.bs.modal", function () {
    $(this).remove();
  });
}

window.showVehicleHistory = showVehicleHistory;

$(document).ready(function () {
  $("#datatable-list-vehicles").html(datatable_html());
  dataTable = datatable();
  filters(dataTable, "/veiculos/");
});
