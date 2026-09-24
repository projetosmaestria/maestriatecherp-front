import { datatable_html_sales, datatable_sales } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { BoxShow, BoxStart } from "../../helpers/box.js";
import {
  datatable_html_status,
  datatable_status,
} from "../status/utils/datatable.js";

var dataTable;

function Box(id) {
  BoxShow();

  api_get("/pedido/" + id, {})
    .then((response) => {
      // Dados do pedido
      $("#box_codigo_pedido").text(response.codigo);

      let dataPreEntrega = moment(response.previsao_entrega).format(
        "DD/MM/YYYY"
      );
      $("#box_previsao_entrega").text(dataPreEntrega);

      let dataCadFormatada = moment(response.data_cadastro).format(
        "DD/MM/YYYY"
      );
      $("#box_data_cadastro").text(dataCadFormatada);

      $("#box_cliente").text(
        response.cliente
          ? response.cliente.codigo + " - " + response.cliente.nome
          : ""
      );
      $("#box_cliente_telefone").text(
        response.cliente ? response.cliente.telefone : ""
      );
      $("#box_tipo").text(
        response.cliente
          ? response.cliente.tipo === "J"
            ? "CNPJ: "
            : "CPF: "
          : ""
      );
      $("#box_doc").text(response.cliente ? response.cliente.doc : "");
      $("#box_vendedor").text(
        response.vendedor
          ? response.vendedor.codigo + " - " + response.vendedor.nome
          : ""
      );
      $("#box_tipo_receb").text(
        response.parcelas && response.parcelas.length > 0
          ? response.parcelas[0].tipo_receb.nome
          : ""
      );

      // Produtos
      if (response.produtos.length > 0) {
        let html = "";
        response.produtos.map((p) => {
          html += "<tr>";
          html += "   <td>" + p.codigo + "</td>";
          html += "   <td>" + p.produto.descricao + "</td>";
          html += "   <td>" + p.quantidade + "</td>";
          html += "   <td>" + p.unitario + "</td>";
          html += "   <td>" + p.total_liq + "</td>";
          html += "</tr>";
        });
        $("#box_itens_pedido").html(html);
      }

      // Parcelas
      if (response.parcelas.length > 0) {
        let html = "";
        response.parcelas.map((par) => {
          let vencimentoFormatado = par.vencimento
            .split("-")
            .reverse()
            .join("/");
          let faturadoFormatado = par.faturado === "S" ? "SIM" : "NÃO";
          let valorFormatado = new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(par.valor);

          html += "<tr>";
          html += "   <td>" + par.parcela + "</td>";
          html += "   <td>" + par.codigo + "</td>";
          html += "   <td>" + vencimentoFormatado + "</td>";
          html += "   <td>" + valorFormatado + "</td>";
          html += "   <td>" + faturadoFormatado + "</td>";
          html += "</tr>";
        });
        $("#box_parcelas").html(html);
      }

      $(".overlay").hide();
    })
    .catch((error) => {
      console.error(error);
      $(".overlay").hide();
    });
}

$(document).on("click", "[data-target='#modalStatus']", function () {
  let pedidoId = $(this).data("id");
  $("#modalStatus").data("pedido-id", pedidoId);

  api_get("/pedido/" + pedidoId, {})
    .then((response) => {
      $("#status_pedido").val(response.status ? response.status.codigo + " - " + response.status.descricao : "" );
    })
    .catch(() => {
      Swal.fire({
        title: "Atenção",
        text: "Erro ao buscar status do pedido.",
        icon: "warning",
      });
    });
});

$("#AlterarStatus").click(function () {
  let pedidoId = obterPedidoId();
  let novoStatusCodigo = obterCodigoStatus();

  if (!pedidoId || !novoStatusCodigo) {
    return;
  }

  AlteracaoStatus(pedidoId, novoStatusCodigo);
});

function obterPedidoId() {
  let pedidoId = $("#modalStatus").data("pedido-id");

  if (!pedidoId) {
    Swal.fire({
      title: "Atenção",
      text: "Pedido não encontrado! Atualize a página e verifique se o pedido ainda existe!",
      icon: "warning",
    });
    return null;
  }

  return pedidoId;
}

function obterCodigoStatus() {
  let novoStatusCompleto = $("input[name='status']").val();

  if (!novoStatusCompleto) {
    toastr["warning"]("Erro: Status não selecionado!", "Aviso");
    return null;
  }

  let novoStatusCodigo = novoStatusCompleto.split(" - ")[0];

  if (isNaN(novoStatusCodigo)) {
    toastr["danger"]("Código do status inválido!", "Erro");
    return null;
  }

  return parseInt(novoStatusCodigo);
}

function AlteracaoStatus(pedidoId, novoStatusCodigo) {
  const corpoRequisicao = JSON.stringify({
    codigo: pedidoId,
    status: novoStatusCodigo,
  });

  api_put(`/pedido/`, pedidoId, corpoRequisicao)
    .then(() => {
      toastr["success"](
        "Status do pedido #" + pedidoId + " atualizado.",
        "Sucesso"
      );
      $("#modalStatus").modal("hide");
      location.reload();
    })
    .catch((error) => {
      console.error("Erro ao alterar o status:", error);
      Swal.fire({
        title: "Erro ao alterar o status",
        text: "Entre em contato com o suporte!",
        icon: "warning",
      });
    });
}

$("#buscarStatus").click(function () {
  getStatus();
});

function getStatus() {
  $("#modal-dt-status").modal("show");

  if (!$.fn.DataTable.isDataTable("#datatable-status")) {
    var dt_status = datatable_status(true);
  } else {
    $("#datatable-status").DataTable().clear().destroy();
    var dt_status = datatable_status(true);
  }

  $("#modal-dt-status")
  .find("#datatable-status tbody")
  .on("click", "tr", function () {
    var rowData = dt_status.row(this).data();
    if (rowData && rowData.length > 0) {
      $("input[name='status_id']").val(rowData[0]);
      $("input[name='status']").val(rowData[0] + " - " + rowData[1]);
      $("#modal-dt-status").modal("hide");
    } else {
      console.error("No data available for selected row");
    }
  });
}

// --- Separação de Produtos ---
let produtosSeparacao = [];

$(document).on("click", "[data-target='#modalSepProdutos']", function () {
    let pedidoId = $(this).attr("data-id") || $(this).data("id");
    $("#sep_pedido_id").text("#" + pedidoId);
    $("#modalSepProdutos").data("pedido-id", pedidoId);
    $("#sep_loading").show();
    $("#sep_conteudo").hide();
    $("#btnSalvarSeparacao").prop("disabled", true);

    api_get("/pedido/" + pedidoId, {})
        .then((response) => {
            $("#sep_cliente").text(response.cliente ? response.cliente.codigo + " - " + response.cliente.nome : "N/D");
            $("#sep_data").text(response.data_cadastro ? moment(response.data_cadastro).format("DD/MM/YYYY") : "N/D");

            produtosSeparacao = [];
            if (response.produtos && response.produtos.length > 0) {
                response.produtos.forEach((p, idx) => {
                    let rawQtdTotal = p.quantidade !== undefined && p.quantidade !== null ? p.quantidade : (p.QUANTIDADE || 0);
                    let rawQtdSep = p.qtd_separada !== undefined && p.qtd_separada !== null ? p.qtd_separada : 
                                    (p.QTDE_SEPARADA !== undefined && p.QTDE_SEPARADA !== null ? p.QTDE_SEPARADA : 
                                    (p.qtde_separada !== undefined && p.qtde_separada !== null ? p.qtde_separada : 0));
                    let rawQtdFat = p.qtd_faturada !== undefined && p.qtd_faturada !== null ? p.qtd_faturada : 
                                    (p.QTDE_FATURADA !== undefined && p.QTDE_FATURADA !== null ? p.QTDE_FATURADA : 
                                    (p.qtde_faturada !== undefined && p.qtde_faturada !== null ? p.qtde_faturada : 
                                    (p.quantidade_faturada !== undefined && p.quantidade_faturada !== null ? p.quantidade_faturada : 0)));

                    let qtdTotal = parseFloat(rawQtdTotal) || 0;
                    let qtdSepOrig = parseFloat(rawQtdSep) || 0;
                    let qtdFat = parseFloat(rawQtdFat) || 0;

                    produtosSeparacao.push({
                        index: idx,
                        codigo_item: p.codigo,
                        codigo_produto: (p.produto && p.produto.codigo) ? p.produto.codigo : p.codigo,
                        descricao: (p.produto && p.produto.descricao) ? p.produto.descricao : (p.descricao || "Produto sem descrição"),
                        quantidade: qtdTotal,
                        qtd_separada_orig: qtdSepOrig,
                        qtd_separada: qtdSepOrig,
                        qtd_faturada: qtdFat
                    });
                });
            }

            renderizarTabelaSeparacao();
            $("#sep_loading").hide();
            $("#sep_conteudo").fadeIn(200);
            $("#btnSalvarSeparacao").prop("disabled", false);
        })
        .catch((error) => {
            console.error("Erro ao carregar produtos para separação:", error);
            $("#sep_loading").hide();
            Swal.fire({
                title: "Atenção",
                text: "Erro ao buscar os produtos do pedido para separação.",
                icon: "warning",
            });
            $("#modalSepProdutos").modal("hide");
        });
});

function formatarQuantidade(valor) {
    if (valor === null || valor === undefined || isNaN(valor)) return "0";
    let num = Number(valor);
    return Number.isInteger(num) ? num.toString() : num.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 4 });
}

function renderizarTabelaSeparacao() {
    let tbody = $("#sep_produtos_tbody");
    let cardsContainer = $("#sep_produtos_cards");
    tbody.empty();
    cardsContainer.empty();

    if (produtosSeparacao.length === 0) {
        tbody.append('<tr><td colspan="6" class="text-center text-muted py-4">Nenhum produto encontrado neste pedido/orçamento.</td></tr>');
        cardsContainer.append('<div class="alert alert-light text-center text-muted py-4 my-2 border">Nenhum produto encontrado neste pedido/orçamento.</div>');
        $("#sep_resumo_itens").text("0 produtos");
        return;
    }

    let totalItens = produtosSeparacao.length;
    let totalCompletos = 0;
    let totalParciais = 0;
    let totalPendentes = 0;
    let totalFaturados = 0;

    produtosSeparacao.forEach((item, idx) => {
        let qtdTotal = item.quantidade;
        let qtdSep = item.qtd_separada;
        let qtdFat = item.qtd_faturada;
        let isFaturado = qtdFat > 0;
        let qtdRestante = isFaturado ? 0 : Math.max(0, +(qtdTotal - qtdSep).toFixed(4));
        let percentual = qtdTotal > 0 ? Math.min(100, Math.round((qtdSep / qtdTotal) * 100)) : 0;

        let badgeSep = "";
        let badgeFat = "";
        let rowClass = "";
        let cardClass = "";
        let progressBg = "bg-secondary";

        let acoesDesktopHtml = "";
        let acoesMobileHtml = "";

        if (isFaturado) {
            // PRODUTO COM QUANTIDADE FATURADA: NÃO PERMITE SEPARAÇÃO
            totalFaturados++;
            rowClass = "table-faturado";
            cardClass = "sep-status-faturado";
            progressBg = "bg-info";

            badgeFat = `<span class="badge badge-info px-2 py-1 font-weight-bold" style="font-size: 0.95rem;">
                            <i class="fas fa-file-invoice mr-1"></i>${formatarQuantidade(qtdFat)}
                        </span>`;

            badgeSep = `<span class="badge badge-secondary px-2 py-1">${formatarQuantidade(qtdSep)} de ${formatarQuantidade(qtdTotal)}</span>`;

            acoesDesktopHtml = `
                <div class="d-flex align-items-center justify-content-center">
                    <span class="badge badge-light border border-info text-info px-2 py-1 font-weight-bold" title="Produto com quantidade faturada não permite separação">
                        <i class="fas fa-ban mr-1"></i>Faturado (Bloqueado)
                    </span>
                </div>
            `;

            acoesMobileHtml = `
                <div class="d-flex justify-content-between align-items-center py-2 px-3 bg-light rounded border border-info">
                    <span class="text-info font-weight-bold small">
                        <i class="fas fa-lock mr-1"></i> Item Faturado
                    </span>
                    <span class="badge badge-info px-2 py-1">Qtd Faturada: ${formatarQuantidade(qtdFat)}</span>
                </div>
            `;
        } else {
            // PRODUTO NÃO FATURADO: SEPARAÇÃO PERMITIDA NORMALMENTE
            badgeFat = `<span class="text-muted font-weight-bold">0</span>`;

            if (qtdSep >= qtdTotal) {
                badgeSep = `<span class="badge badge-success px-2 py-1"><i class="fas fa-check-circle mr-1"></i>${formatarQuantidade(qtdSep)} (Total)</span>`;
                totalCompletos++;
                rowClass = "table-success";
                cardClass = "sep-status-complete";
                progressBg = "bg-success";

                acoesDesktopHtml = `
                    <div class="d-flex align-items-center justify-content-center">
                        <span class="text-success font-weight-bold mr-2">
                            <i class="fas fa-check-circle"></i> 100% Separado
                        </span>
                        ${item.qtd_separada !== item.qtd_separada_orig ? `
                            <button type="button" class="btn btn-outline-secondary btn-xs btn-desfazer-item" data-idx="${idx}" title="Desfazer e voltar ao valor original">
                                <i class="fas fa-undo mr-1"></i>Desfazer
                            </button>
                        ` : ''}
                    </div>
                `;

                acoesMobileHtml = `
                    <div class="d-flex justify-content-between align-items-center">
                        <span class="text-success font-weight-bold">
                            <i class="fas fa-check-circle mr-1"></i> 100% Separado
                        </span>
                        ${item.qtd_separada !== item.qtd_separada_orig ? `
                            <button type="button" class="btn btn-outline-secondary btn-xs btn-desfazer-item" data-idx="${idx}">
                                <i class="fas fa-undo mr-1"></i>Desfazer
                            </button>
                        ` : ''}
                    </div>
                `;
            } else if (qtdSep > 0) {
                badgeSep = `<span class="badge badge-warning px-2 py-1"><i class="fas fa-adjust mr-1"></i>${formatarQuantidade(qtdSep)} de ${formatarQuantidade(qtdTotal)}</span>
                            <div class="small text-muted mt-1">Faltam: <strong>${formatarQuantidade(qtdRestante)}</strong></div>`;
                totalParciais++;
                cardClass = "sep-status-partial";
                progressBg = "bg-warning";

                acoesDesktopHtml = `
                    <div class="d-flex align-items-center justify-content-center">
                        <div class="input-group input-group-sm" style="max-width: 220px;">
                            <input type="number" class="form-control text-center input-qtd-separar" 
                                   min="0.0001" max="${qtdRestante}" step="any" inputmode="decimal" value="${qtdRestante}" 
                                   data-idx="${idx}" placeholder="Qtd">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-primary btn-sm btn-separar-parcial" data-idx="${idx}" title="Separar quantidade informada">
                                    <i class="fas fa-plus mr-1"></i>Separar
                                </button>
                                <button type="button" class="btn btn-outline-success btn-sm btn-separar-tudo-item" data-idx="${idx}" title="Separar restante (${formatarQuantidade(qtdRestante)})">
                                    Tudo
                                </button>
                            </div>
                        </div>
                        ${item.qtd_separada !== item.qtd_separada_orig ? `
                            <button type="button" class="btn btn-outline-secondary btn-sm ml-1 btn-desfazer-item" data-idx="${idx}" title="Desfazer e voltar ao valor original">
                                <i class="fas fa-undo"></i>
                            </button>
                        ` : ''}
                    </div>
                `;

                acoesMobileHtml = `
                    <div class="row no-gutters align-items-center">
                        <div class="col-12 mb-2">
                            <div class="input-group input-group-sm">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-light font-weight-bold" style="font-size: 0.8rem;">Separar</span>
                                </div>
                                <input type="number" class="form-control text-center font-weight-bold input-qtd-separar" 
                                       min="0.0001" max="${qtdRestante}" step="any" inputmode="decimal" value="${qtdRestante}" 
                                       data-idx="${idx}" placeholder="0">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-primary btn-separar-parcial px-3" data-idx="${idx}">
                                        <i class="fas fa-plus mr-1"></i>Separar
                                    </button>
                                    <button type="button" class="btn btn-outline-success btn-separar-tudo-item" data-idx="${idx}" title="Separar restante">
                                        Tudo
                                    </button>
                                </div>
                            </div>
                        </div>
                        ${item.qtd_separada !== item.qtd_separada_orig ? `
                            <div class="col-12 text-right">
                                <button type="button" class="btn btn-outline-secondary btn-xs btn-desfazer-item" data-idx="${idx}">
                                    <i class="fas fa-undo mr-1"></i>Restaurar inicial (${formatarQuantidade(item.qtd_separada_orig)})
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
            } else {
                badgeSep = `<span class="badge badge-secondary px-2 py-1">0 de ${formatarQuantidade(qtdTotal)}</span>
                            <div class="small text-muted mt-1">Faltam: <strong>${formatarQuantidade(qtdRestante)}</strong></div>`;
                totalPendentes++;
                cardClass = "sep-status-pending";
                progressBg = "bg-secondary";

                acoesDesktopHtml = `
                    <div class="d-flex align-items-center justify-content-center">
                        <div class="input-group input-group-sm" style="max-width: 220px;">
                            <input type="number" class="form-control text-center input-qtd-separar" 
                                   min="0.0001" max="${qtdRestante}" step="any" inputmode="decimal" value="${qtdRestante}" 
                                   data-idx="${idx}" placeholder="Qtd">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-primary btn-sm btn-separar-parcial" data-idx="${idx}" title="Separar quantidade informada">
                                    <i class="fas fa-plus mr-1"></i>Separar
                                </button>
                                <button type="button" class="btn btn-outline-success btn-sm btn-separar-tudo-item" data-idx="${idx}" title="Separar restante (${formatarQuantidade(qtdRestante)})">
                                    Tudo
                                </button>
                            </div>
                        </div>
                    </div>
                `;

                acoesMobileHtml = `
                    <div class="row no-gutters align-items-center">
                        <div class="col-12 mb-2">
                            <div class="input-group input-group-sm">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-light font-weight-bold" style="font-size: 0.8rem;">Separar</span>
                                </div>
                                <input type="number" class="form-control text-center font-weight-bold input-qtd-separar" 
                                       min="0.0001" max="${qtdRestante}" step="any" inputmode="decimal" value="${qtdRestante}" 
                                       data-idx="${idx}" placeholder="0">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-primary btn-separar-parcial px-3" data-idx="${idx}">
                                        <i class="fas fa-plus mr-1"></i>Separar
                                    </button>
                                    <button type="button" class="btn btn-outline-success btn-separar-tudo-item" data-idx="${idx}" title="Separar restante">
                                        Tudo
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }
        }

        // Linha para a Tabela Desktop
        let tr = `
            <tr class="${rowClass} sep-item-container" data-idx="${idx}">
                <td class="font-weight-bold text-center">${item.codigo_produto}</td>
                <td>
                    <div class="font-weight-bold">${item.descricao}</div>
                </td>
                <td class="text-center font-weight-bold">${formatarQuantidade(qtdTotal)}</td>
                <td class="text-center">${badgeSep}</td>
                <td class="text-center">${badgeFat}</td>
                <td class="text-center">${acoesDesktopHtml}</td>
            </tr>
        `;
        tbody.append(tr);

        // Card para Dispositivos Móveis
        let card = `
            <div class="sep-card-item ${cardClass} sep-item-container" data-idx="${idx}">
                <div class="sep-card-header">
                    <div class="font-weight-bold text-dark text-break" style="font-size: 0.95rem; line-height: 1.3;">
                        ${item.descricao}
                    </div>
                    <span class="badge badge-dark px-2 py-1 flex-shrink-0">Cód: ${item.codigo_produto}</span>
                </div>
                <div class="sep-card-body">
                    <div class="row no-gutters">
                        <div class="col-4 pr-1">
                            <div class="sep-metric-box">
                                <div class="sep-metric-title">Total</div>
                                <div class="sep-metric-value text-dark">${formatarQuantidade(qtdTotal)}</div>
                            </div>
                        </div>
                        <div class="col-4 px-1">
                            <div class="sep-metric-box">
                                <div class="sep-metric-title">Separado</div>
                                <div class="sep-metric-value ${isFaturado ? 'text-secondary' : (qtdSep >= qtdTotal ? 'text-success' : (qtdSep > 0 ? 'text-warning' : 'text-secondary'))}">
                                    ${formatarQuantidade(qtdSep)}
                                </div>
                            </div>
                        </div>
                        <div class="col-4 pl-1">
                            <div class="sep-metric-box ${isFaturado ? 'border-info' : ''}">
                                <div class="sep-metric-title ${isFaturado ? 'text-info font-weight-bold' : ''}">Faturado</div>
                                <div class="sep-metric-value ${isFaturado ? 'text-info font-weight-bold' : 'text-muted'}">${formatarQuantidade(qtdFat)}</div>
                            </div>
                        </div>
                    </div>

                    <div class="sep-progress-wrapper mt-2 mb-1">
                        <div class="sep-progress-bar ${progressBg}" style="width: ${percentual}%;"></div>
                    </div>
                    <div class="d-flex justify-content-between small text-muted">
                        <span>Progresso: <strong>${percentual}%</strong></span>
                        <span>${isFaturado ? '<strong class="text-info"><i class="fas fa-lock mr-1"></i>Faturado</strong>' : (qtdRestante > 0 ? 'Faltam: <strong class="text-danger">' + formatarQuantidade(qtdRestante) + '</strong>' : '<strong class="text-success">Concluído</strong>')}</span>
                    </div>

                    <div class="sep-card-actions">
                        ${acoesMobileHtml}
                    </div>
                </div>
            </div>
        `;
        cardsContainer.append(card);
    });

    let resumoHtml = `Total: <strong>${totalItens}</strong> produto(s)`;
    if (totalFaturados > 0) {
        resumoHtml += ` | <span class="text-info"><i class="fas fa-file-invoice mr-1"></i>Faturados: <strong>${totalFaturados}</strong></span>`;
    }
    resumoHtml += ` | <span class="text-success">Completo: <strong>${totalCompletos}</strong></span>`;
    resumoHtml += ` | <span class="text-warning">Parcial: <strong>${totalParciais}</strong></span>`;
    resumoHtml += ` | <span class="text-secondary">Pendente: <strong>${totalPendentes}</strong></span>`;
    $("#sep_resumo_itens").html(resumoHtml);
}

// Separar quantidade informada no input
$(document).on("click", ".btn-separar-parcial", function () {
    let idx = $(this).data("idx");
    let item = produtosSeparacao[idx];
    if (!item) return;

    if (item.qtd_faturada > 0) {
        toastr["warning"]("Este produto possui quantidade faturada e não pode ser separado.", "Bloqueado");
        return;
    }

    let $container = $(this).closest(".sep-item-container");
    let $input = $container.find(".input-qtd-separar");
    if ($input.length === 0) {
        $input = $(this).closest(".input-group").find(".input-qtd-separar");
    }
    if ($input.length === 0) {
        $input = $(this).closest("tr").find(".input-qtd-separar");
    }

    let valorInformado = parseFloat($input.val());

    if (isNaN(valorInformado) || valorInformado <= 0) {
        toastr["warning"]("Por favor, informe uma quantidade válida maior que zero.", "Aviso");
        $input.focus();
        return;
    }

    let qtdRestante = +(item.quantidade - item.qtd_separada).toFixed(4);

    if (valorInformado > qtdRestante) {
        toastr["warning"](`A quantidade máxima restante para separar é ${formatarQuantidade(qtdRestante)}. Quantidade total do produto: ${formatarQuantidade(item.quantidade)}.`, "Aviso");
        $input.val(qtdRestante).focus();
        return;
    }

    let novaQtd = +(item.qtd_separada + valorInformado).toFixed(4);
    item.qtd_separada = Math.min(item.quantidade, novaQtd);

    renderizarTabelaSeparacao();
    toastr["success"](`Adicionado ${formatarQuantidade(valorInformado)} à separação. Total separado: ${formatarQuantidade(item.qtd_separada)} de ${formatarQuantidade(item.quantidade)}.`, "Separação Atualizada");
});

// Suporte ao Enter no input de separação
$(document).on("keypress", ".input-qtd-separar", function (e) {
    if (e.which === 13) {
        let $container = $(this).closest(".sep-item-container");
        if ($container.length > 0) {
            $container.find(".btn-separar-parcial").click();
        } else {
            $(this).closest(".input-group").find(".btn-separar-parcial").click();
        }
    }
});

// Separar tudo de um item específico
$(document).on("click", ".btn-separar-tudo-item", function () {
    let idx = $(this).data("idx");
    let item = produtosSeparacao[idx];
    if (!item) return;

    if (item.qtd_faturada > 0) {
        toastr["warning"]("Este produto possui quantidade faturada e não pode ser separado.", "Bloqueado");
        return;
    }

    item.qtd_separada = item.quantidade;
    renderizarTabelaSeparacao();
    toastr["success"](`Item "${item.descricao}" marcado como 100% separado.`, "Separação Atualizada");
});

// Desfazer separação de um item específico para o valor original
$(document).on("click", ".btn-desfazer-item", function () {
    let idx = $(this).data("idx");
    let item = produtosSeparacao[idx];
    if (!item) return;

    item.qtd_separada = item.qtd_separada_orig;
    renderizarTabelaSeparacao();
    toastr["info"](`Quantidade separada do item "${item.descricao}" restaurada para ${formatarQuantidade(item.qtd_separada)}.`, "Desfeito");
});

// Separar tudo (Geral) - Ignora produtos com quantidade faturada
$(document).on("click", "#btnSepTudoGeral", function () {
    if (produtosSeparacao.length === 0) return;

    let alterados = 0;
    let ignoradosFaturados = 0;

    produtosSeparacao.forEach((item) => {
        if (item.qtd_faturada > 0) {
            ignoradosFaturados++;
            return;
        }
        if (item.qtd_separada < item.quantidade) {
            item.qtd_separada = item.quantidade;
            alterados++;
        }
    });

    renderizarTabelaSeparacao();

    if (alterados > 0) {
        if (ignoradosFaturados > 0) {
            toastr["success"](`Produtos pendentes marcados como 100% separados (${ignoradosFaturados} faturado(s) mantidos).`, "Separação Total");
        } else {
            toastr["success"]("Todos os produtos foram marcados como 100% separados.", "Separação Total");
        }
    } else {
        if (ignoradosFaturados > 0) {
            toastr["info"]("Todos os produtos pendentes já estão faturados ou separados.", "Aviso");
        } else {
            toastr["info"]("Todos os produtos já estão 100% separados.", "Aviso");
        }
    }
});

// Restaurar todos para o original
$(document).on("click", "#btnRestaurarOriginal", function () {
    if (produtosSeparacao.length === 0) return;

    produtosSeparacao.forEach((item) => {
        item.qtd_separada = item.qtd_separada_orig;
    });

    renderizarTabelaSeparacao();
    toastr["info"]("Todas as quantidades foram restauradas para os valores originais.", "Restaurado");
});

// Confirmar separação (apenas simulação visual conforme solicitado)
$(document).on("click", "#btnSalvarSeparacao", function () {
    let totalFaturados = produtosSeparacao.filter(p => p.qtd_faturada > 0).length;
    let totalCompletos = produtosSeparacao.filter(p => p.qtd_faturada === 0 && p.qtd_separada >= p.quantidade).length;
    let totalParciais = produtosSeparacao.filter(p => p.qtd_faturada === 0 && p.qtd_separada > 0 && p.qtd_separada < p.quantidade).length;
    let totalPendentes = produtosSeparacao.filter(p => p.qtd_faturada === 0 && p.qtd_separada === 0).length;

    Swal.fire({
        title: "Separação Atualizada (Visual)",
        html: `
            <p>Separação visual concluída com sucesso!</p>
            <div class="text-left mt-3 p-2 bg-light rounded">
                <div>• Total de produtos: <strong>${produtosSeparacao.length}</strong></div>
                ${totalFaturados > 0 ? `<div>• Itens Faturados (bloqueados): <strong class="text-info">${totalFaturados}</strong></div>` : ''}
                <div>• Totalmente separados: <strong class="text-success">${totalCompletos}</strong></div>
                <div>• Parcialmente separados: <strong class="text-warning">${totalParciais}</strong></div>
                <div>• Pendentes: <strong class="text-secondary">${totalPendentes}</strong></div>
            </div>
            <small class="text-muted d-block mt-3">* Modo visual: nenhuma alteração foi gravada no banco de dados.</small>
        `,
        icon: "success",
        confirmButtonText: "Entendido"
    });
});

// Função para detectar dispositivos móveis
function isMobileDevice() {
    return (typeof window.orientation !== "undefined") || 
           (navigator.userAgent.indexOf('IEMobile') !== -1) ||
           (window.innerWidth <= 768);
}

// Função para renderizar cards
function renderCards(data, total, currentPage, pageLength) {
    const container = $('#cards-container');
    container.empty();
    
    data.forEach(item => {
        const card = `
            <div class="col-12 mb-3">
                <div class="card">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center" 
                         style="cursor: pointer;" 
                         data-id="${item[1]}">
                        <span>Pedido: ${item[1]}</span>
                        <span class="badge ${getBadgeClass(item[10])}">
                            ${item[10].replace(/<[^>]*>/g, '')}
                        </span>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Data:</strong> ${item[3]}</p>
                                <p class="mb-1"><strong>Cliente:</strong> ${item[4]}</p>
                                <p class="mb-1"><strong>Vendedor:</strong> ${item[5]}</p>
                            </div>
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Total:</strong> ${item[9]}</p>
                                <p class="mb-1"><strong>Status:</strong> ${item[11] ? item[11] : 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                    <div class="card-footer">
                            <div class="col-12 d-flex justify-content-between">
                                <a href="${base_url}/sales/details_view/${item[1]}" class="btn btn-primary btn-sm">
                                    <i class="fas fa-eye"></i> Ver
                                </a>
                                <div class="btn-group">
                                    <button type="button" class="btn btn-default btn-sm dropdown-toggle" data-toggle="dropdown" data-boundary="window">
                                        <i class="fas fa-cog"></i> Opções
                                    </button>
                                    <div class="dropdown-menu dropdown-menu-right">
                                        ${item[13] == 1 ? `<a class="dropdown-item" href="${base_url}/sales/details/${item[1]}"><i class="fas fa-edit"></i> Editar</a>` : ''}
                                        <a class="dropdown-item" href="/sales/tag/${item[1]}" target="_blank">
                                            <i class="fas fa-tag"></i> Etiqueta
                                        </a>
                                        <a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-target="#printModal" data-id="${item[1]}">
                                            <i class="fas fa-print"></i> Imprimir
                                        </a>
                                        <a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-id="${item[1]}" data-target="#modalStatus">
                                            <i class="fas fa-exchange-alt"></i> Status
                                        </a>
                                        <a class="dropdown-item btn-sep-produtos" href="javascript:void(0);" data-toggle="modal" data-id="${item[1]}" data-target="#modalSepProdutos">
                                            <i class="fas fa-boxes"></i> Sep. Produtos
                                        </a>
                                    </div>
                                </div>
                            </div>
                    </div>
                </div>
            </div>
        `;
        container.append(card);
    });
    
    // Adicionar evento de clique para abrir o box
    container.find('.card-header').on('click', function() {
        const pedidoId = $(this).data('id');
        Box(pedidoId);
    });
    
    // Renderizar paginação
    renderCardsPagination(total, currentPage, pageLength);
}

// Função para extrair classes CSS do badge da versão desktop
function getBadgeClass(desktopBadgeHtml) {
    // Extrair classes do HTML do badge desktop
    const classMatch = desktopBadgeHtml.match(/class="([^"]*)"/);
    if (classMatch && classMatch[1]) {
        const classes = classMatch[1].split(' ');
        // Encontrar a classe badge-* (badge-primary, badge-success, etc)
        const badgeClass = classes.find(cls => cls.startsWith('badge-'));
        return badgeClass ? badgeClass : 'badge-light';
    }
    return 'badge-light';
}

// Função para renderizar a paginação dos cards
function renderCardsPagination(total, currentPage, pageLength) {
    const totalPages = Math.ceil(total / pageLength);
    
    // Se não houver páginas, não renderizar paginação
    if (totalPages <= 1) {
        $('#cards-pagination').html('');
        return;
    }
    
    let paginationHtml = `
        <div id="mobile-pagination">
            <a href="#" class="paginate_button previous ${currentPage === 0 ? 'disabled' : ''}" data-page="${currentPage - 1}">
                <i class="fas fa-chevron-left"></i>
            </a>
    `;
    
    // Sempre mostrar a primeira página
    if (totalPages > 0) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === 0 ? 'current' : ''}" data-page="0">1</a>
        `;
    }
    
    // Calcular o range de páginas para mostrar
    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);
    
    // Ajustar para garantir que mostramos 5 páginas quando possível
    if (endPage - startPage < 4 && totalPages > 5) {
        if (currentPage < 3) {
            endPage = Math.min(4, totalPages - 1);
        } else if (currentPage > totalPages - 4) {
            startPage = Math.max(totalPages - 5, 1);
        }
    }
    
    // Mostrar reticências após a primeira página se necessário
    if (startPage > 1) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }
    
    // Mostrar páginas do meio
    for (let i = startPage; i <= endPage; i++) {
        if (i > 0 && i < totalPages - 1) {
            paginationHtml += `
                <a href="#" class="paginate_button ${i === currentPage ? 'current' : ''}" data-page="${i}">${i + 1}</a>
            `;
        }
    }
    
    // Mostrar reticências antes da última página se necessário
    if (endPage < totalPages - 2) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }
    
    // Sempre mostrar a última página se houver mais de uma página
    if (totalPages > 1) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === totalPages - 1 ? 'current' : ''}" data-page="${totalPages - 1}">${totalPages}</a>
        `;
    }
    
    paginationHtml += `
            <a href="#" class="paginate_button next ${currentPage >= totalPages - 1 ? 'disabled' : ''}" data-page="${currentPage + 1}">
                <i class="fas fa-chevron-right"></i>
            </a>
        </div>
    `;
    
    $('#cards-pagination').html(paginationHtml);
}


// Gerenciar eventos de paginação dos cards
$(document).on('click', '#mobile-pagination a.paginate_button:not(.disabled)', function(e) {
    e.preventDefault();
    e.stopPropagation(); // Impedir propagação do evento
    
    const page = parseInt($(this).data('page'));
    if (!isNaN(page) && page >= 0) {
        // Mudar para a página selecionada no DataTable
        dataTable.page(page).draw('page');
        
        // Scroll suave para o topo dos cards
        $('html, body').animate({
            scrollTop: $('#cards-view').offset().top - 20
        }, 300);
    }
    
    return false;
});

$(document).ready(function () {
  // Verificar se é dispositivo móvel
    const mobileView = isMobileDevice();
    
    if (mobileView) {
        // Esconder a visualização de tabela e mostrar cards
        $("#datatable-list-sales").addClass('d-none');
        $("#cards-view").removeClass('d-none');
        
        // Inicializar DataTable mas não mostrar
        $("#datatable-list-sales").html(datatable_html_sales());
        dataTable = datatable_sales();
        
        // Customizar o callback para também renderizar cards
        dataTable.on('draw', function() {
            const data = dataTable.rows({search: 'applied'}).data();
            const info = dataTable.page.info();
            
            renderCards(
                Array.from(data), 
                info.recordsTotal, 
                info.page, 
                info.length
            );
        });
    } else {
        // Visualização normal para desktop
        $("#datatable-list-sales").html(datatable_html_sales());
        dataTable = datatable_sales();
    }
  filters(dataTable, "/pedido/");

  $("#datatable-sales tbody").on("click", "tr td:nth-child(5)", function () {
    let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
    Box(codigo);
  });

  BoxStart();
  $("#box_tabela").on("change", () => {
    BoxTabelas();
  });

  $(".content-wrapper").append(datatable_html_status(true));

});

// Gerenciar eventos de paginação dos cards
$(document).on('click', '#cards-pagination .page-link', function(e) {
    e.preventDefault();
    const page = $(this).data('page');
    dataTable.page(page).draw('page');
});

// Atualizar a visualização quando a janela for redimensionada
$(window).on('resize', function() {
    const isMobileNow = isMobileDevice();
    const currentlyMobile = !$("#cards-view").hasClass('d-none');
    
    if (isMobileNow !== currentlyMobile) {
        location.reload();
    }
});
