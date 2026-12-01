import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";

/*
 * PPCP > Etiquetas: etiqueta da OP/produto (uma por ordem de produção, não por etapa; mesma do app). Abre a OP pelo ID da
 * produção (QR) ou pelo código de barras de uma operação (só para achar a OP) e envia UMA etiqueta para a impressora da
 * célula de trabalho do usuário logado (POST /celula_trabalho/impressora/imprimir; a API monta o ZPL/ESC-POS/PPLA).
 * O código da etiqueta é o ID da produção. ?op=<id> na URL abre a OP direto (usado pela lista de Ordens de produção).
 */
$(document).ready(function () {
  const base = () => window.base_url || "";
  const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CHAVE_LINGUAGEM = "ppcp_etiqueta_linguagem";

  let impressora = null; // { celula_nome, impressora_tipo, impressora_endereco }
  let albunsInfo = null; // { albuns: [{ nome, arquivos: [] }], total_arquivos } da pasta de produção, quando a OP tem
  let ordem = null; // { id, cod, produto, produtoDescricao, cliente }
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
      if (!ehIdProducao(cod)) {
        // Código de barras de uma operação: serve só para achar a produção (a etiqueta é da OP, não da operação)
        const r = await api_requisicao("GET", `/apontamento/barras/${encodeURIComponent(cod)}`);
        if (!r.ok) return avisarErroApi(r, "Operação não encontrada");
        const dado = r.dados && r.dados.data;
        id = dado && dado.producao_id ? String(dado.producao_id) : "";
        if (!id) return Swal.fire({ icon: "warning", title: "Operação não encontrada", text: `Operação ${cod} não encontrada.` });
      }

      const rr = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(id)}/resumo`);
      if (!rr.ok || !rr.dados) return avisarErroApi(rr, "Não foi possível abrir a ordem de produção");
      const resumo = rr.dados;

      // Cliente "código - nome" e número da OS (cad_orca.CODIGO) de cada pedido de origem da OP
      const clientes = [];
      const ordensServico = [];
      (resumo.pedidos || []).forEach((p) => {
        const n = String(p.cliente_nome || "").trim();
        const c = n ? [p.cliente, n].filter((x) => x !== null && x !== undefined && String(x).trim() !== "" && Number(x) !== 0).join(" - ") : "";
        if (c && !clientes.includes(c)) clientes.push(c);
        const os = String(p.pedido || "").trim();
        if (os && os !== "0" && !ordensServico.includes(os)) ordensServico.push(os);
      });
      ordem = {
        id: String(resumo.codigo || id),
        cod: String(resumo.cod_producao || ""),
        produto: String(resumo.produto || ""),
        produtoDescricao: String(resumo.produto_descricao || ""),
        cliente: clientes.join(" / "),
        os: ordensServico.join(" / "),
      };
      // Álbuns da OP na pasta de produção do servidor (se não houver, só a etiqueta da OP)
      albunsInfo = null;
      const ra = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(ordem.id)}/albuns`);
      if (ra.ok && ra.dados && ra.dados.existe && (ra.dados.albuns || []).length) albunsInfo = ra.dados;
      desenhar();
    } finally {
      carregando(false);
    }
  }

  function desenhar() {
    const produtoTexto = [ordem.produto, ordem.produtoDescricao].filter(Boolean).join(" - ");
    $("#op-id").text(ordem.id);
    $("#op-cod").text(ordem.cod || "-");
    $("#op-produto").text(produtoTexto || "-");
    $("#op-cliente").text(ordem.cliente || "-");
    $("#op-os").text(ordem.os || "-");
    $("#link-op").attr("href", `${base()}/ppcp/production_orders/view/${encodeURIComponent(ordem.id)}`);
    $("#card-op, #card-ops").show();
    desenharAlbuns();
    $("#btn-imprimir").prop("disabled", imprimindo);
  }

  // ----- álbuns da pasta de produção -----

  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  function desenharAlbuns() {
    const $bloco = $("#bloco-albuns");
    if (!albunsInfo) {
      $bloco.hide();
      return;
    }
    const lista = albunsInfo.albuns;
    const total = albunsInfo.total_arquivos;
    $("#resumo-albuns").text(`${plural(lista.length, "álbum", "álbuns")} e ${plural(total, "arquivo", "arquivos")} (JPG/PNG) na pasta de produção.`);
    $("#txt-modo-albuns").text(`Uma etiqueta por álbum (${plural(lista.length, "etiqueta", "etiquetas")})`);
    $("#txt-modo-arquivos").text(`Uma etiqueta por arquivo de todos os álbuns (${plural(total, "etiqueta", "etiquetas")})`);
    $("#select-album").html(lista.map((a) => `<option value="${escapar(a.nome)}">${escapar(a.nome)} (${plural(a.arquivos.length, "arquivo", "arquivos")})</option>`).join(""));
    $("#modo-arquivos").prop("disabled", total === 0);
    $("#modo-op").prop("checked", true);
    $("#sub-album").hide();
    atualizarSubAlbum();
    $bloco.show();
  }

  const albumEscolhido = () => (albunsInfo ? albunsInfo.albuns.find((a) => a.nome === $("#select-album").val()) : null);

  function atualizarSubAlbum() {
    const a = albumEscolhido();
    const n = a ? a.arquivos.length : 0;
    $("#txt-sub-arquivos").text(`Uma etiqueta por arquivo do álbum (${plural(n, "etiqueta", "etiquetas")})`);
    $("#sub-arquivos").prop("disabled", n === 0);
    if (n === 0 && $("#sub-arquivos").is(":checked")) $("#sub-so-album").prop("checked", true);
  }

  /** O que o usuário pediu: { modo, album, etiquetas } (etiquetas = quantas serão geradas, sem contar as cópias). */
  function escolha() {
    if (!albunsInfo) return { modo: "op", etiquetas: 1 };
    const modo = $("input[name=modo-impressao]:checked").val() || "op";
    if (modo === "albuns") return { modo, etiquetas: albunsInfo.albuns.length };
    if (modo === "arquivos_todos") return { modo, etiquetas: albunsInfo.total_arquivos };
    if (modo === "album") {
      const album = $("#select-album").val();
      const a = albumEscolhido();
      if ($("input[name=sub-album]:checked").val() === "arquivos_album") return { modo: "arquivos_album", album, etiquetas: a ? a.arquivos.length : 0 };
      return { modo: "album", album, etiquetas: 1 };
    }
    return { modo: "op", etiquetas: 1 };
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

  // Etiqueta da OP/produto (uma, sem etapas) ou, se a OP tem álbuns na pasta de produção, por álbum ou por arquivo.
  // O código de barras é sempre o ID da produção.
  async function imprimir() {
    if (imprimindo || !ordem) return;
    if (!podeEnviar()) {
      return Swal.fire({ icon: "warning", title: "Impressora indisponível", text: $("#texto-impressora").text() });
    }
    const copias = Math.min(Math.max(parseInt($("#input-copias").val(), 10) || 1, 1), 500);
    const linguagem = $("#select-linguagem").val();
    const produtoTexto = [ordem.produto, ordem.produtoDescricao].filter(Boolean).join(" - ");
    const pedido = escolha();
    if (!pedido.etiquetas) return Swal.fire({ icon: "info", title: "Nada para imprimir", text: "A opção escolhida não tem etiquetas." });

    if (pedido.modo !== "op") {
      const total = pedido.etiquetas * copias;
      const alvo = pedido.modo === "albuns" ? "um por álbum" : pedido.modo === "arquivos_todos" ? "um por arquivo de todos os álbuns" : pedido.modo === "album" ? `o álbum ${escapar(pedido.album)}` : `um por arquivo do álbum ${escapar(pedido.album)}`;
      const confirmar = await Swal.fire({
        icon: "question",
        title: `Imprimir ${plural(total, "etiqueta", "etiquetas")}?`,
        html: `Produção <strong>${escapar(ordem.id)}</strong>: ${alvo}${copias > 1 ? `, ${copias} cópias de cada` : ""}.`,
        showCancelButton: true,
        confirmButtonText: "Imprimir",
        cancelButtonText: "Cancelar",
      });
      if (!confirmar.isConfirmed) return;
    }

    imprimindo = true;
    $("#btn-imprimir").prop("disabled", true);
    carregando(true, "Enviando para a impressora...");
    try {
      const r = await api_requisicao("POST", "/celula_trabalho/impressora/imprimir", {
        modo: pedido.modo,
        producao_id: Number(ordem.id),
        album: pedido.album,
        cod_barras: String(ordem.id),
        produto: produtoTexto,
        cliente: ordem.cliente,
        os: ordem.os,
        op: ordem.id,
        copias,
        linguagem,
      });
      const titulo = pedido.modo === "op" ? `Produção ${ordem.id}` : `Produção ${ordem.id} (${plural(pedido.etiquetas, "etiqueta", "etiquetas")})`;
      if (r.ok) {
        const d = r.dados || {};
        const origem = d.origem_codigo === "etapa" ? ` Código de barras: etapa da sua célula (${d.codigo_barras}).` : d.codigo_barras ? ` Código de barras: ID da OP (${d.codigo_barras}).` : "";
        registrar(true, titulo, (d.message || `${copias} etiqueta(s) enviada(s).`) + origem);
        toastr["success"](impressora && impressora.impressora_tipo === "API"
          ? `Produção ${ordem.id}: ${plural(pedido.etiquetas, "etiqueta", "etiquetas")} na fila do serviço de impressão.`
          : `Produção ${ordem.id}: ${plural(pedido.etiquetas, "etiqueta", "etiquetas")} enviada(s) para a impressora da célula.`, "Etiquetas");
      } else {
        registrar(false, titulo, r.mensagem || `Falha ao enviar (HTTP ${r.status}).`);
        carregando(false);
        await avisarErroApi(r, "Não foi possível imprimir");
      }
    } finally {
      imprimindo = false;
      carregando(false);
      $("#btn-imprimir").prop("disabled", false);
    }
  }

  function limpar() {
    ordem = null;
    albunsInfo = null;
    $("#input-codigo").val("").focus();
    $("#card-op, #card-ops").hide();
  }

  // ----- eventos -----

  $("#btn-buscar").on("click", () => abrir($("#input-codigo").val()));
  $("#input-codigo").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); abrir($("#input-codigo").val()); } });
  $("#btn-limpar").on("click", limpar);
  $("#btn-imprimir").on("click", imprimir);
  $("input[name=modo-impressao]").on("change", function () { $("#sub-album").toggle(this.value === "album" && this.checked); });
  $("#select-album").on("change", atualizarSubAlbum);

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
