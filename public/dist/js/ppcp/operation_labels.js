import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";

/*
 * PPCP > Etiquetas: etiqueta da operação (mesma do app). Abre a OP pelo ID da produção (QR) ou pelo código de barras de
 * uma operação, lista as operações para marcar e envia a etiqueta de cada uma para a impressora de rede da célula de
 * trabalho do usuário logado (POST /celula_trabalho/impressora/imprimir; a API monta o ZPL/ESC-POS e abre a conexão).
 * ?op=<id> na URL abre a OP direto (usado pela lista de Ordens de produção).
 */
$(document).ready(function () {
  const base = () => window.base_url || "";
  const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CHAVE_LINGUAGEM = "ppcp_etiqueta_linguagem";

  let impressora = null; // { celula_nome, impressora_tipo, impressora_endereco }
  let ordem = null; // { id, cod, produto, produtoDescricao, cliente }
  let operacoes = [];
  let imprimindo = false;

  function carregando(on, msg = "Carregando...") {
    const el = document.getElementById("loading");
    if (!el) return;
    $(el).find(".loading-text").text(msg);
    $(el).stop(true, true).css("display", on ? "flex" : "none");
  }

  // ----- impressora da célula do usuário -----

  const podeEnviar = () => !!impressora && ["IP", "API"].includes(impressora.impressora_tipo) && !!impressora.impressora_endereco;

  async function carregarImpressora() {
    const r = await api_requisicao("GET", "/celula_trabalho/impressora/usuario");
    const $aviso = $("#aviso-impressora");
    const $texto = $("#texto-impressora");
    $aviso.removeClass("alert-light alert-success alert-danger alert-warning");
    if (!r.ok || !r.dados) {
      impressora = null;
      $aviso.addClass("alert-warning");
      $texto.text("Não foi possível consultar a impressora da sua célula agora.");
      return;
    }
    impressora = r.dados;
    // Linguagem padrão da célula (Células de trabalho > Impressora): o usuário não precisa escolher
    const $grupoLinguagem = $("#select-linguagem").closest(".form-group");
    if (impressora.impressora_linguagem) {
      $("#select-linguagem").val(impressora.impressora_linguagem);
      $grupoLinguagem.hide();
    } else {
      $grupoLinguagem.show();
    }
    if (!impressora.celula) {
      $aviso.addClass("alert-danger");
      $texto.text("O seu usuário não tem célula de trabalho cadastrada (Cadastros > Colaboradores). Sem ela não é possível imprimir.");
    } else if (!impressora.impressora_endereco) {
      $aviso.addClass("alert-danger");
      $texto.text(`A célula "${impressora.celula_nome}" não tem impressora cadastrada (PPCP > Cadastros > Células de trabalho).`);
    } else if (impressora.impressora_tipo === "API") {
      $aviso.addClass("alert-success");
      $texto.html(`Impressão por fila: célula <strong>${escapar(impressora.celula_nome)}</strong>, serviço <strong>${escapar(impressora.impressora_endereco)}</strong>. As etiquetas saem em até 1 minuto, quando o agente de impressão buscar a fila.`);
    } else if (impressora.impressora_tipo !== "IP") {
      $aviso.addClass("alert-danger");
      $texto.text(`A impressora da célula "${impressora.celula_nome}" é local (ligada a um computador): o envio só funciona para impressora de rede (IP) ou serviço de impressão (API).`);
    } else {
      $aviso.addClass("alert-success");
      $texto.html(`Impressão para a célula <strong>${escapar(impressora.celula_nome)}</strong> — impressora <strong>${escapar(impressora.impressora_endereco)}</strong>.`);
    }
  }

  // ----- abrir a OP -----

  const ehIdProducao = (cod) => /^\d{1,10}$/.test(cod);

  async function abrir(texto) {
    const cod = String(texto || "").trim();
    if (!cod) return;
    carregando(true, "Abrindo a ordem de produção...");
    try {
      let id = cod;
      let barrasSelecionado = null;
      if (!ehIdProducao(cod)) {
        // Código de barras da operação: a produção vem do apontamento e só essa operação já vem marcada
        const r = await api_requisicao("GET", `/apontamento/barras/${encodeURIComponent(cod)}`);
        if (!r.ok) return avisarErroApi(r, "Operação não encontrada");
        const dado = r.dados && r.dados.data;
        id = dado && dado.producao_id ? String(dado.producao_id) : "";
        if (!id) return Swal.fire({ icon: "warning", title: "Operação não encontrada", text: `Operação ${cod} não encontrada.` });
        barrasSelecionado = dado.cod_barras || cod;
      }

      const [ro, rr] = await Promise.all([
        api_requisicao("GET", `/ordens_producao/${encodeURIComponent(id)}/operacoes`),
        api_requisicao("GET", `/ordens_producao/${encodeURIComponent(id)}/resumo`),
      ]);
      if (!ro.ok) return avisarErroApi(ro, "Não foi possível abrir a ordem de produção");
      operacoes = ((ro.dados && ro.dados.data) || []).filter((o) => String(o.cod_barras || "").trim() !== "");
      if (!operacoes.length) return Swal.fire({ icon: "info", title: "Sem operações", text: `A produção ${id} não tem operações para etiquetar.` });

      const resumo = rr.ok && rr.dados ? rr.dados : null;
      // Cliente "código - nome" e número da OS (cad_orca.CODIGO) de cada pedido de origem da OP
      const clientes = [];
      const ordensServico = [];
      ((resumo && resumo.pedidos) || []).forEach((p) => {
        const n = String(p.cliente_nome || "").trim();
        const c = n ? [p.cliente, n].filter((x) => x !== null && x !== undefined && String(x).trim() !== "" && Number(x) !== 0).join(" - ") : "";
        if (c && !clientes.includes(c)) clientes.push(c);
        const os = String(p.pedido || "").trim();
        if (os && os !== "0" && !ordensServico.includes(os)) ordensServico.push(os);
      });
      ordem = {
        id: String((resumo && resumo.codigo) || id),
        cod: resumo ? String(resumo.cod_producao || "") : "",
        produto: resumo ? String(resumo.produto || "") : "",
        produtoDescricao: resumo ? String(resumo.produto_descricao || "") : "",
        cliente: clientes.join(" / "),
        os: ordensServico.join(" / "),
      };
      desenhar(barrasSelecionado);
      if (!resumo) toastr["warning"]("Não foi possível consultar os dados da ordem (produto e cliente). As etiquetas saem só com o que se sabe da operação.", "Etiquetas");
    } finally {
      carregando(false);
    }
  }

  function desenhar(barrasSelecionado) {
    const produtoTexto = [ordem.produto, ordem.produtoDescricao].filter(Boolean).join(" - ");
    $("#op-id").text(ordem.id);
    $("#op-cod").text(ordem.cod || "-");
    $("#op-produto").text(produtoTexto || "-");
    $("#op-cliente").text(ordem.cliente || "-");
    $("#link-op").attr("href", `${base()}/ppcp/production_orders/view/${encodeURIComponent(ordem.id)}`);
    $("#card-op, #card-ops").show();

    // Já vêm marcadas as operações que ainda não terminaram (ou só a bipada, quando se leu o código da operação)
    const linhas = operacoes.map((o, i) => {
      const situacao = String(o.situacao || "").toUpperCase();
      const marcada = barrasSelecionado ? String(o.cod_barras) === String(barrasSelecionado) : situacao !== "FINALIZADO";
      const classe = situacao.replace(/\s+/g, "-");
      return `<tr>
        <td class="col-check"><input type="checkbox" class="marca-op" data-i="${i}" ${marcada ? "checked" : ""}></td>
        <td>${escapar(o.sequencia)}</td>
        <td>${escapar(o.descricao)}</td>
        <td><code>${escapar(o.cod_barras)}</code></td>
        <td><span class="situacao-tag ${escapar(classe)}">${escapar(situacao || "-")}</span></td>
      </tr>`;
    });
    $("#corpo-ops").html(linhas.join(""));
    $("#marcar-todas").prop("checked", false);
    atualizarSelecao();
  }

  function selecionadas() {
    return $(".marca-op:checked").map(function () { return operacoes[Number($(this).data("i"))]; }).get();
  }

  function atualizarSelecao() {
    const n = selecionadas().length;
    $("#resumo-selecao").text(n ? `${n} operação(ões) marcada(s).` : "Marque as operações que deseja imprimir.");
    $("#btn-imprimir").prop("disabled", !n || imprimindo);
  }

  // ----- imprimir -----

  function registrar(ok, titulo, detalhe) {
    $("#card-historico").show();
    const hora = new Date().toLocaleTimeString("pt-BR");
    $("#lista-historico").prepend(
      `<li class="list-group-item py-2"><i class="fas ${ok ? "fa-check-circle text-success" : "fa-times-circle text-danger"} mr-2"></i><strong>${escapar(titulo)}</strong>
       <span class="text-muted small ml-1">${escapar(hora)}</span><div class="small ${ok ? "text-muted" : "text-danger"}">${escapar(detalhe)}</div></li>`
    );
  }

  async function imprimir() {
    if (imprimindo) return;
    const marcadas = selecionadas();
    if (!marcadas.length) return;
    if (!podeEnviar()) {
      return Swal.fire({ icon: "warning", title: "Impressora indisponível", text: $("#texto-impressora").text() });
    }
    const copias = Math.min(Math.max(parseInt($("#input-copias").val(), 10) || 1, 1), 500);
    const linguagem = $("#select-linguagem").val();
    const produtoTexto = [ordem.produto, ordem.produtoDescricao].filter(Boolean).join(" - ");
    const producaoTexto = [ordem.cod ? `Prod.: ${ordem.cod}` : "", ordem.id ? `ID: ${ordem.id}` : ""].filter(Boolean).join("   ");

    imprimindo = true;
    atualizarSelecao();
    carregando(true, "Enviando para a impressora...");
    let enviadas = 0;
    try {
      for (const o of marcadas) {
        const rotulo = `${o.sequencia} - ${o.descricao}`;
        const r = await api_requisicao("POST", "/celula_trabalho/impressora/imprimir", {
          cod_barras: String(o.cod_barras),
          produto: produtoTexto,
          producao: producaoTexto,
          cliente: ordem.cliente,
          os: ordem.os,
          operacao: rotulo,
          copias,
          linguagem,
        });
        if (r.ok) {
          enviadas++;
          registrar(true, `Produção ${ordem.id} (${rotulo})`, (r.dados && r.dados.message) || `${copias} etiqueta(s) enviada(s).`);
        } else {
          registrar(false, `Produção ${ordem.id} (${rotulo})`, r.mensagem || `Falha ao enviar (HTTP ${r.status}).`);
          carregando(false);
          await avisarErroApi(r, "Não foi possível imprimir");
          break; // a impressora não está acessível: não adianta tentar as demais
        }
      }
    } finally {
      imprimindo = false;
      carregando(false);
      atualizarSelecao();
    }
    if (enviadas) toastr["success"](impressora && impressora.impressora_tipo === "API"
      ? `${enviadas} operação(ões) da produção ${ordem.id} na fila do serviço de impressão.`
      : `${enviadas} operação(ões) da produção ${ordem.id} enviada(s) para a impressora da célula.`, "Etiquetas");
  }

  function limpar() {
    ordem = null;
    operacoes = [];
    $("#input-codigo").val("").focus();
    $("#card-op, #card-ops").hide();
  }

  // ----- eventos -----

  $("#btn-buscar").on("click", () => abrir($("#input-codigo").val()));
  $("#input-codigo").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); abrir($("#input-codigo").val()); } });
  $("#btn-limpar").on("click", limpar);
  $("#marcar-todas").on("change", function () { $(".marca-op").prop("checked", this.checked); atualizarSelecao(); });
  $(document).on("change", ".marca-op", atualizarSelecao);
  $("#btn-imprimir").on("click", imprimir);

  try {
    const salva = localStorage.getItem(CHAVE_LINGUAGEM);
    if (salva === "ZPL" || salva === "ESCPOS" || salva === "PPLA") $("#select-linguagem").val(salva);
  } catch (e) { /* sem armazenamento local */ }
  $("#select-linguagem").on("change", function () {
    try { localStorage.setItem(CHAVE_LINGUAGEM, this.value); } catch (e) { /* ignora */ }
  });

  carregarImpressora();
  const inicial = new URLSearchParams(location.search).get("op");
  if (inicial) { $("#input-codigo").val(inicial); abrir(inicial); } else { $("#input-codigo").focus(); }
});
