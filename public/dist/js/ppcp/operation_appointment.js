import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_delete } from "../helpers/api/delete.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";

// Controle da tela de Apontamento de Produção (bipagem, entradas, apontamentos e paradas) do PPCP
$(document).ready(function () {
  let codBarrasAtual = null;
  let contextoAtual = null;
  let fornecedoresCache = [];
  let apontamentosCache = [];

  // ===== Overlay de carregamento (mesmo padrão do Painel de Operações) =====
  let activeRequests = 0;
  function showLoading(msg = "Carregando...") {
    activeRequests++;
    const loading = document.getElementById("loading");
    if (loading) {
      $(loading).find(".loading-text").text(msg);
      $(loading).stop(true, true).fadeIn(200);
    }
  }
  function hideLoading(force = false) {
    activeRequests = force ? 0 : activeRequests - 1;
    if (activeRequests <= 0) {
      activeRequests = 0;
      const loading = document.getElementById("loading");
      if (loading) {
        $(loading).stop(true, true).fadeOut(200, function () { $(this).css("display", "none"); });
      }
    }
  }

  async function callApiGet(endpoint, params = {}, isSilent = false) {
    if (!isSilent) showLoading();
    try {
      headers["x-access-token"] = localStorage.getItem("x-access-token");
      const res = await api_get(endpoint, params);
      if (typeof res === "string" && res.startsWith("HTTP error:")) throw new Error(res);
      return res;
    } finally {
      if (!isSilent) hideLoading();
    }
  }

  async function callApiPost(endpoint, body = {}, loadingMsg = "Processando...") {
    showLoading(loadingMsg);
    try {
      headers["x-access-token"] = localStorage.getItem("x-access-token");
      // 403 (caminho da permissão), 409 e 422 mostram o aviso da API antes de seguir com o erro
      const r = await api_requisicao("POST", endpoint, body);
      if (!r.ok) {
          if ([403, 409, 422].includes(r.status)) await avisarErroApi(r, "Não foi possível concluir");
          throw new Error(r.status === 403 ? "Sem permissão para esta operação." : (r.mensagem || `HTTP error: ${r.status}`));
      }
      return r.dados;
    } finally {
      hideLoading();
    }
  }

  async function callApiDelete(endpointBase, id, loadingMsg = "Excluindo...") {
    showLoading(loadingMsg);
    try {
      headers["x-access-token"] = localStorage.getItem("x-access-token");
      const res = await api_delete(endpointBase, id);
      if (typeof res === "string" && res.startsWith("HTTP error:")) throw new Error(res);
      return res;
    } finally {
      hideLoading();
    }
  }

  // ===== Carrega listas auxiliares (fornecedores e motivos de parada) =====
  async function carregarFornecedores() {
    try {
      const res = await callApiGet("/fornecedor", { limit: 50 }, true);
      fornecedoresCache = (res && res.data) || [];
      const options = '<option value="">-- Selecione --</option>' +
        fornecedoresCache.map(f => `<option value="${f.codigo}">${f.codigo} - ${f.razao_social}</option>`).join("");
      $("#select-entrada-fornecedor, #select-finalizar-fornecedor").html(options);
    } catch (err) {
      console.error(err);
    }
  }

  async function carregarMotivosParada() {
    try {
      const res = await callApiGet("/apontamento/motivos-parada", {}, true);
      const motivos = (res && res.data) || [];
      const options = '<option value="">-- Selecione um motivo --</option>' +
        motivos.map(m => `<option value="${m.id}">${m.descricao}</option>`).join("");
      $("#select-parada-motivo").html(options);
    } catch (err) {
      console.error(err);
    }
  }

  function initSelect2() {
    $(".select2-fornecedor, .select2-motivo").select2({ theme: "bootstrap4" });
  }

  // ===== Formatação / helpers de UI =====
  function formatarSituacao(situacao) {
    const sit = String(situacao || "NAO INICIADA").toUpperCase().trim();
    const classe = "situacao-" + sit.replace(/\s+/g, ".");
    $("#op-situacao-badge").attr("class", "situacao-badge " + classe).text(sit);
    return sit;
  }

  function atualizarBotoesAcao(sit) {
    const emAndamento = sit === "EM ANDAMENTO";
    const pausada = sit === "PAUSADA";
    const finalizado = sit === "FINALIZADO";

    $("#btn-iniciar-apontamento").prop("disabled", finalizado || emAndamento || pausada);
    $("#btn-finalizar-apontamento").prop("disabled", finalizado || !emAndamento);
    $("#btn-iniciar-pausa").prop("disabled", finalizado || !emAndamento);
    $("#btn-finalizar-pausa").prop("disabled", finalizado || !pausada);
    $("#btn-concluir-operacao").prop("disabled", finalizado);

    $("#form-nova-entrada input, #form-nova-entrada button, #form-nova-entrada select").prop("disabled", finalizado);
    $("#btn-add-parada, #select-parada-motivo").prop("disabled", finalizado);
  }

  function atualizarVisibilidadeFornecedor(contexto) {
    const terceirizada = !!(contexto && contexto.celula && contexto.celula.terceirizada);
    $("#wrap-entrada-fornecedor, #wrap-finalizar-fornecedor").toggle(terceirizada);
    $("#label-entrada-fornecedor-obrig, #label-finalizar-fornecedor-obrig").toggle(terceirizada);
  }

  // ===== Busca da operação pelo código de barras =====
  async function buscarOperacao(codBarras) {
    if (!codBarras) return;

    try {
      const res = await callApiGet("/apontamento/barras/" + encodeURIComponent(codBarras));
      if (!res || !res.success) {
        toastr.error((res && res.message) || "Operação não encontrada.");
        return;
      }

      contextoAtual = res.data;
      codBarrasAtual = codBarras;

      $("#op-produto").text(contextoAtual.produto_descricao || "-");
      $("#op-producao").text(contextoAtual.producao_id || "-");
      $("#op-quantidade").text(contextoAtual.producao_quantidade || 0);
      $("#op-celula").text(
        (contextoAtual.celula && contextoAtual.celula.nome ? contextoAtual.celula.nome : "-") +
        " / " +
        (contextoAtual.recurso && contextoAtual.recurso.nome ? contextoAtual.recurso.nome : "-")
      );

      const sit = formatarSituacao(contextoAtual.situacao);
      atualizarBotoesAcao(sit);
      atualizarVisibilidadeFornecedor(contextoAtual);

      $("#card-op-info, #card-op-tabs").show();

      await Promise.all([carregarEntradas(), carregarApontamentos(), carregarParadas()]);
    } catch (err) {
      toastr.error(err.message || "Erro ao consultar a operação.");
    }
  }

  // ===== Entradas =====
  async function carregarEntradas() {
    try {
      const res = await callApiGet("/apontamento/" + encodeURIComponent(codBarrasAtual) + "/entradas", {}, true);
      const itens = (res && res.data) || [];
      const tbody = $("#tbody-entradas");

      if (itens.length === 0) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted py-3">Nenhuma entrada registrada.</td></tr>');
        return;
      }

      tbody.html(itens.map(it => `
        <tr>
          <td>${it.data_entrada || "-"}</td>
          <td>${it.hora_entrada || "-"}</td>
          <td class="text-right">${Number(it.quantidade).toFixed(4)}</td>
          <td>${it.fornecedor_nome || "-"}</td>
          <td><small class="text-muted">${it.cod_barras_entrada || "-"}</small></td>
          <td class="text-center">
            <button class="btn btn-sm btn-outline-danger btn-excluir-entrada" data-id="${it.id}" title="Excluir">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `).join(""));
    } catch (err) {
      toastr.error(err.message || "Erro ao carregar entradas.");
    }
  }

  $("#btn-add-entrada").on("click", async function () {
    const quantidade = parseFloat($("#input-entrada-quantidade").val());
    const fornecedorId = $("#select-entrada-fornecedor").val() || null;

    if (!quantidade || quantidade <= 0) {
      toastr.warning("Informe uma quantidade válida.");
      return;
    }

    try {
      const res = await callApiPost(
        "/apontamento/" + encodeURIComponent(codBarrasAtual) + "/entradas",
        { quantidade, fornecedor_id: fornecedorId },
        "Registrando entrada..."
      );
      toastr.success(res.message || "Entrada registrada com sucesso!");
      $("#input-entrada-quantidade").val("");
      $("#select-entrada-fornecedor").val("").trigger("change");
      await carregarEntradas();
      await buscarOperacao(codBarrasAtual);
    } catch (err) {
      toastr.error(err.message || "Erro ao registrar entrada.");
    }
  });

  $("#tbody-entradas").on("click", ".btn-excluir-entrada", async function () {
    const id = $(this).data("id");
    const confirmado = await Swal.fire({
      title: "Excluir entrada?",
      text: "Esta ação não pode ser desfeita.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Excluir",
      cancelButtonText: "Cancelar"
    });
    if (!confirmado.isConfirmed) return;

    try {
      const res = await callApiDelete("/apontamento/entradas/", id);
      toastr.success(res.message || "Entrada removida com sucesso!");
      await carregarEntradas();
    } catch (err) {
      toastr.error(err.message || "Erro ao excluir entrada.");
    }
  });

  // ===== Apontamentos =====
  async function carregarApontamentos() {
    try {
      const res = await callApiGet("/apontamento/" + encodeURIComponent(codBarrasAtual) + "/apontamentos", {}, true);
      const itens = (res && res.data) || [];
      apontamentosCache = itens;
      const tbody = $("#tbody-apontamentos");

      if (itens.length === 0) {
        tbody.html('<tr><td colspan="7" class="text-center text-muted py-3">Nenhum apontamento registrado.</td></tr>');
        return;
      }

      tbody.html(itens.map(it => `
        <tr>
          <td>${it.data_inicio || "-"} ${it.hora_inicio || ""}</td>
          <td>${it.data_fim ? (it.data_fim + " " + (it.hora_fim || "")) : "-"}</td>
          <td class="text-right">${Number(it.produzido).toFixed(4)}</td>
          <td class="text-right">${Number(it.perdido).toFixed(4)}</td>
          <td>${it.fornecedor_nome || "-"}</td>
          <td>${it.em_andamento ? '<span class="badge badge-primary">Em andamento</span>' : '<span class="badge badge-success">Finalizado</span>'}</td>
          <td class="text-center">
            ${it.em_andamento ? `
              <button class="btn btn-sm btn-outline-primary btn-finalizar-apontamento-item" data-id="${it.id}" title="Finalizar">
                <i class="fas fa-flag-checkered"></i>
              </button>
            ` : ""}
            <button class="btn btn-sm btn-outline-danger btn-excluir-apontamento" data-id="${it.id}" title="Excluir">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `).join(""));
    } catch (err) {
      toastr.error(err.message || "Erro ao carregar apontamentos.");
    }
  }

  $("#btn-iniciar-apontamento").on("click", async function () {
    try {
      const res = await callApiPost(
        "/apontamento/" + encodeURIComponent(codBarrasAtual) + "/apontamentos",
        {},
        "Iniciando apontamento..."
      );
      toastr.success(res.message || "Apontamento iniciado com sucesso!");
      await buscarOperacao(codBarrasAtual);
    } catch (err) {
      toastr.error(err.message || "Erro ao iniciar apontamento.");
    }
  });

  let idApontamentoParaFinalizar = null;

  function abrirModalFinalizar(idApontamento) {
    idApontamentoParaFinalizar = idApontamento;

    // Pré-preenche com a quantidade restante a produzir (qtde da OP menos o que já foi
    // produzido em outros apontamentos), igual ao comportamento do SAX desktop.
    const qtdeOp = (contextoAtual && parseFloat(contextoAtual.producao_quantidade)) || 0;
    const jaProduzido = apontamentosCache
      .filter(a => a.id !== idApontamento)
      .reduce((soma, a) => soma + (parseFloat(a.produzido) || 0), 0);
    const restante = Math.max(0, qtdeOp - jaProduzido);

    $("#input-finalizar-produzido").val(restante > 0 ? restante : "");
    $("#input-finalizar-perdido").val(0);
    $("#select-finalizar-fornecedor").val("").trigger("change");
    // Marcada por padrão: finalizar a quantidade produzida normalmente também encerra a etapa.
    $("#chk-finalizar-operacao").prop("checked", true);
    atualizarVisibilidadeFornecedor(contextoAtual);
    $("#modal-finalizar-overlay").addClass("open");
  }

  $("#btn-finalizar-apontamento").on("click", async function () {
    // Busca o apontamento em andamento para finalizar (deve existir exatamente um)
    const res = await callApiGet("/apontamento/" + encodeURIComponent(codBarrasAtual) + "/apontamentos", {}, true);
    apontamentosCache = (res && res.data) || [];
    const emAndamento = apontamentosCache.find(a => a.em_andamento);
    if (!emAndamento) {
      toastr.warning("Não há apontamento em andamento para finalizar.");
      return;
    }
    abrirModalFinalizar(emAndamento.id);
  });

  $("#tbody-apontamentos").on("click", ".btn-finalizar-apontamento-item", function () {
    abrirModalFinalizar($(this).data("id"));
  });

  $("#btn-x-modal-finalizar, #btn-cancelar-modal-finalizar").on("click", function () {
    $("#modal-finalizar-overlay").removeClass("open");
  });

  $("#btn-confirmar-finalizar").on("click", async function () {
    const produzido = parseFloat($("#input-finalizar-produzido").val()) || 0;
    const perdido = parseFloat($("#input-finalizar-perdido").val()) || 0;
    const fornecedorId = $("#select-finalizar-fornecedor").val() || null;
    const finalizarOperacao = $("#chk-finalizar-operacao").is(":checked");

    if (produzido <= 0 && perdido <= 0) {
      toastr.warning("Informe a quantidade produzida ou perdida.");
      return;
    }

    try {
      const res = await callApiPost(
        "/apontamento/apontamentos/" + idApontamentoParaFinalizar + "/finalizar",
        { produzido, perdido, fornecedor_id: fornecedorId, finalizar_operacao: finalizarOperacao },
        "Finalizando apontamento..."
      );
      toastr.success(res.message || "Apontamento finalizado com sucesso!");

      if (res.conta_pagar && res.conta_pagar.pendenteLancamentoManual) {
        toastr.info("Conta a pagar pendente de lançamento manual para o fornecedor. Consulte o módulo Financeiro.");
      }

      $("#modal-finalizar-overlay").removeClass("open");
      await carregarApontamentos();
      await buscarOperacao(codBarrasAtual);
    } catch (err) {
      toastr.error(err.message || "Erro ao finalizar apontamento.");
    }
  });

  $("#tbody-apontamentos").on("click", ".btn-excluir-apontamento", async function () {
    const id = $(this).data("id");
    const confirmado = await Swal.fire({
      title: "Excluir apontamento?",
      text: "Esta ação não pode ser desfeita.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Excluir",
      cancelButtonText: "Cancelar"
    });
    if (!confirmado.isConfirmed) return;

    // A API responde 409 com requerConfirmacao quando o apontamento gerou conta a pagar ao fornecedor:
    // pergunta e reenvia o DELETE com a confirmação (403 e a conta já paga mostram o aviso da API)
    headers["x-access-token"] = localStorage.getItem("x-access-token");
    let r = await api_requisicao("DELETE", "/apontamento/apontamentos/" + encodeURIComponent(id));
    if (!r.ok && r.status === 409 && r.dados && r.dados.requerConfirmacao) {
      const confirmaConta = await Swal.fire({
        title: "Conta a pagar vinculada",
        text: r.mensagem,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Excluir apontamento e conta",
        cancelButtonText: "Cancelar"
      });
      if (!confirmaConta.isConfirmed) return;
      r = await api_requisicao("DELETE", "/apontamento/apontamentos/" + encodeURIComponent(id), { confirmarExclusaoContaPagar: true });
    }
    if (!r.ok) {
      await avisarErroApi(r, "Não foi possível excluir o apontamento");
      return;
    }
    toastr.success(r.mensagem || "Apontamento removido com sucesso!");
    await carregarApontamentos();
  });

  // ===== Paradas =====
  async function carregarParadas() {
    try {
      const res = await callApiGet("/apontamento/" + encodeURIComponent(codBarrasAtual) + "/paradas", {}, true);
      const itens = (res && res.data) || [];
      const tbody = $("#tbody-paradas");

      if (itens.length === 0) {
        tbody.html('<tr><td colspan="5" class="text-center text-muted py-3">Nenhuma parada registrada.</td></tr>');
        return;
      }

      tbody.html(itens.map(it => `
        <tr>
          <td>${it.motivo_descricao || "-"}</td>
          <td>${it.data_inicio || "-"} ${it.hora_inicio || ""}</td>
          <td>${it.hora_fim || "-"}</td>
          <td>${it.em_andamento ? '<span class="badge badge-warning">Em andamento</span>' : '<span class="badge badge-secondary">Finalizada</span>'}</td>
          <td class="text-center">
            ${it.em_andamento ? `
              <button class="btn btn-sm btn-outline-info btn-finalizar-parada" data-id="${it.id}" title="Finalizar pausa">
                <i class="fas fa-play"></i>
              </button>
            ` : ""}
          </td>
        </tr>
      `).join(""));
    } catch (err) {
      toastr.error(err.message || "Erro ao carregar paradas.");
    }
  }

  $("#btn-iniciar-pausa, #btn-add-parada").on("click", async function () {
    const motivoId = $("#select-parada-motivo").val();
    if (!motivoId) {
      toastr.warning("Selecione o motivo da parada.");
      return;
    }

    try {
      const res = await callApiPost(
        "/apontamento/" + encodeURIComponent(codBarrasAtual) + "/paradas",
        { motivo_id: motivoId },
        "Registrando parada..."
      );
      toastr.success(res.message || "Parada registrada com sucesso!");
      $("#select-parada-motivo").val("").trigger("change");
      await carregarParadas();
      await buscarOperacao(codBarrasAtual);
    } catch (err) {
      toastr.error(err.message || "Erro ao registrar parada.");
    }
  });

  $("#btn-finalizar-pausa").on("click", async function () {
    const res = await callApiGet("/apontamento/" + encodeURIComponent(codBarrasAtual) + "/paradas", {}, true);
    const emAndamento = ((res && res.data) || []).find(p => p.em_andamento);
    if (!emAndamento) {
      toastr.warning("Não há parada em andamento.");
      return;
    }
    await finalizarParada(emAndamento.id);
  });

  $("#tbody-paradas").on("click", ".btn-finalizar-parada", async function () {
    await finalizarParada($(this).data("id"));
  });

  async function finalizarParada(id) {
    try {
      const res = await callApiPost("/apontamento/paradas/" + id + "/finalizar", {}, "Retomando operação...");
      toastr.success(res.message || "Parada finalizada com sucesso!");
      await carregarParadas();
      await buscarOperacao(codBarrasAtual);
    } catch (err) {
      toastr.error(err.message || "Erro ao finalizar parada.");
    }
  }

  // ===== Concluir operação (equivalente ao botão "Gravar" do SAX desktop) =====
  $("#btn-concluir-operacao").on("click", async function () {
    const confirmado = await Swal.fire({
      title: "Concluir operação?",
      text: "A operação será marcada como Finalizada.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Concluir",
      cancelButtonText: "Cancelar"
    });
    if (!confirmado.isConfirmed) return;

    const res = await callApiGet("/apontamento/" + encodeURIComponent(codBarrasAtual) + "/apontamentos", {}, true);
    apontamentosCache = (res && res.data) || [];
    const emAndamento = apontamentosCache.find(a => a.em_andamento);

    if (emAndamento) {
      abrirModalFinalizar(emAndamento.id);
      $("#chk-finalizar-operacao").prop("checked", true);
      toastr.info("Finalize o apontamento em andamento para concluir a operação.");
      return;
    }

    toastr.info("Nenhum apontamento em andamento. Marque a conclusão a partir do próximo apontamento.");
  });

  // ===== Busca / limpeza =====
  $("#btn-buscar-operacao").on("click", function () {
    buscarOperacao($("#input-cod-barras").val().trim());
  });

  $("#input-cod-barras").on("keypress", function (e) {
    if (e.which === 13) {
      e.preventDefault();
      buscarOperacao($(this).val().trim());
    }
  });

  $("#btn-limpar-operacao").on("click", function () {
    codBarrasAtual = null;
    contextoAtual = null;
    $("#input-cod-barras").val("").focus();
    $("#card-op-info, #card-op-tabs").hide();
  });

  // ===== Inicialização =====
  initSelect2();
  carregarFornecedores();
  carregarMotivosParada();
  $("#input-cod-barras").focus();
});
