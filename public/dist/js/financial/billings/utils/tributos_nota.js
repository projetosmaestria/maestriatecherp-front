/*
 * Impostos da nota de entrada (etapa 0 do faturamento, 05/12/2026): a tela mostra o cálculo da API (POST /fiscal/impostos,
 * o mesmo serviço que grava os tributos ao salvar) e o total da nota com os impostos, que vira a base das parcelas.
 * Os impostos podem ser digitados por item (CST e alíquotas) com a permissão 033.19 ou em transação de impostos digitados
 * (TRANSF_IMPOSTOS = 'S'); a API confere de novo ao salvar. Os valores mandados nunca são gravados direto: a API recalcula.
 */

// Modalidade do frete gravada (letra) → código da NF-e usado pelo cálculo
const FRETE_NFE = { C: 0, F: 1, T: 2, R: 3, D: 4, S: 9 };

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Corpo do POST /fiscal/impostos a partir dos dados da tela. Devolve null quando ainda falta algo para calcular. */
function montarEntrada({ filial, fornecedor, cliente, nota_origem, transacao, presenca, frete, outras, valor_frete, valor_seguro, itens, servicos = {}, emissao }) {
  if (!filial || !fornecedor || !transacao || !((itens && itens.length) || (servicos.servicos && servicos.servicos.length))) return null;
  const entrada = {
    empresa_id: Number(filial),
    [cliente ? "cliente_id" : "fornecedor_id"]: Number(fornecedor),
    // Devolução ou retorno de cliente: os impostos são os da nota de origem
    ...(nota_origem ? { devolucao: { nota_origem: Number(nota_origem) } } : {}),
    transacao: Number(transacao),
    cabecalho: { outras: Number(outras) || 0, ...(Number(valor_frete) ? { frete: Number(valor_frete) } : {}), ...(Number(valor_seguro) ? { seguro: Number(valor_seguro) } : {}) },
    produtos: itens.map((it, i) => ({
      sequencia: i + 1,
      produto: Number(it.produto_id),
      quantidade: Number(it.quantidade) || 0,
      valor_unitario: Number(it.valor_unitario) || 0,
      desconto: Number(it.valor_desconto) || 0,
      ...(it.tributos ? { tributos: it.tributos } : {}),
      ...(it.ibscbs ? { ibscbs: it.ibscbs } : {}),
      ...(nota_origem && it.item_origem ? { origem: { nota: Number(nota_origem), item: Number(it.item_origem) } } : {}),
    })),
    ...servicos,
  };
  if (presenca !== undefined && presenca !== null && presenca !== "") entrada.presenca = Number(presenca);
  if (emissao) entrada.data_emissao = emissao;
  if (FRETE_NFE[frete] !== undefined) entrada.frete = FRETE_NFE[frete];
  return entrada;
}

/** Chama o cálculo (sem o spinner da tela: roda a cada alteração). Devolve { ok, status, dados, mensagem }. */
async function calcular(entrada) {
  try {
    const resposta = await fetch(api_url + "/fiscal/impostos", { method: "POST", headers, body: JSON.stringify(entrada) });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
  } catch (e) {
    console.error(e);
    return { ok: false, status: 0, dados: null, mensagem: "" };
  }
}

/** Linhas do quadro "Impostos" do resumo (só os impostos com valor; sem nenhum, uma linha dizendo isso). */
function desenharResumo(alvo, resultado) {
  const $alvo = $(alvo);
  if (!resultado) { $alvo.html('<div class="ajuda">Escolha a empresa, a transação, o fornecedor ou cliente e os itens para calcular.</div>'); return; }
  if (resultado.carregando) { $alvo.html('<div class="ajuda"><span class="spinner-border spinner-border-sm mr-1"></span>Calculando os impostos...</div>'); return; }
  if (resultado.erro) { $alvo.html(`<div class="campo-alerta">${resultado.erro}</div>`); return; }
  const t = (resultado.produtos && resultado.produtos.totais) || {};
  const s = (resultado.servicos && resultado.servicos.totais) || {};
  const valor = (x) => Number(x) || 0;
  const ibsCbs = (resultado.total && resultado.total.ibscbs) || {};
  const retido = valor(resultado.total && resultado.total.retencoes && resultado.total.retencoes.total);
  const linhas = [
    ["ICMS", t.icms], ["ICMS-ST", t.icmsSt], ["IPI", t.ipi], ["FCP", t.fcp], ["FCP-ST", t.fcpSt], ["DIFAL", t.difal],
    ["II", t.ii], ["PIS", valor(t.pis) + valor(s.pis)], ["COFINS", valor(t.cofins) + valor(s.cofins)],
    ["CSLL", s.csll], ["ISS", s.iss], ["INSS", s.inss && s.inss.valor], ["IRRF", s.irrf && s.irrf.valor], ["IBS", ibsCbs.ibs], ["CBS", ibsCbs.cbs],
  ].filter(([, v]) => Number(v) > 0);
  const avisos = (resultado.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
  $alvo.html(
    (linhas.length
      ? `<dl class="mb-1">${linhas.map(([r, v]) => `<dt>${r}</dt><dd>R$ ${moeda(v)}</dd>`).join("")}</dl>`
      : '<div class="ajuda mb-1">Sem impostos destacados nesta nota.</div>')
    + (retido > 0 ? `<dl class="mb-1"><dt>Retenções descontadas</dt><dd>- R$ ${moeda(retido)}</dd></dl>` : "")
    + '<div class="ajuda">PIS, COFINS, IBS e CBS não somam no total. ' + (resultado.doXml ? "Impostos do XML do fornecedor; ao salvar, são conferidos de novo." : "Calculado pelas regras fiscais; ao salvar, a API calcula de novo.") + '</div>'
    + (avisos ? `<ul class="ajuda pl-3 mb-0 mt-1">${avisos}</ul>` : ""),
  );
}

/** Texto curto dos impostos digitados do item (para a grade). */
function resumoDigitado(t) {
  if (!t) return "";
  const partes = [`CST ${t.cst}`];
  if (Number(t.aliquota_icms) > 0) partes.push(`ICMS ${String(t.aliquota_icms).replace(".", ",")}%`);
  if (Number(t.aliquota_ipi) > 0) partes.push(`IPI ${String(t.aliquota_ipi).replace(".", ",")}${t.tipo_ipi === "V" ? " R$/un" : "%"}`);
  return partes.join(" · ");
}

const numeroCampo = (id) => {
  const v = String($(id).val() || "").trim().replace(/\./g, "").replace(",", ".");
  return v === "" ? "" : Number(v);
};

/**
 * Modal dos impostos digitados do item. aoSalvar(tributos | null): null = voltar a calcular pela regra.
 * Nas ações em lote (acoes_lote_nota.js): titulo, descricao, ajuda e permiteRegra trocam os textos do item.
 * Valida os campos obrigatórios e lista todos os pendentes numa mensagem só (a API valida de novo).
 */
async function abrirTributosItem({ produto, aoSalvar, titulo = "Impostos digitados do item", descricao, ajuda, permiteRegra }) {
  const t = produto.tributos || {};
  const campo = (id, rotulo, valor, ajuda = "", obrigatorio = false) => `
    <div class="col-6 col-md-4 form-group text-left">
      <label for="${id}" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
      <input type="text" id="${id}" class="form-control" inputmode="decimal" autocomplete="off" value="${escapar(valor ?? "")}">
      ${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
    </div>`;
  const r = await Swal.fire({
    title: titulo,
    width: 760,
    html: `
      <p class="text-left mb-2"><b>${escapar(descricao || `${produto.codigo} - ${produto.descricao}`)}</b></p>
      <p class="text-left ajuda mb-3">${escapar(ajuda || "Os valores digitados substituem as regras fiscais neste item (o IBS/CBS tem uma janela própria).")} Deixe em branco o que não se aplica.</p>
      <div class="row">
        ${campo("trib_cst", "CST do ICMS (com a origem)", t.cst, "Ex.: 000, 010, 090 ou 0102 no Simples", true)}
        ${campo("trib_aliq_icms", "Alíquota do ICMS (%)", t.aliquota_icms)}
        ${campo("trib_inci_icms", "Base do ICMS (% do valor)", t.incidencia_icms ?? 100, "100 = sem redução")}
        ${campo("trib_aliq_st", "Alíquota do ICMS-ST (%)", t.aliquota_st)}
        ${campo("trib_marg_st", "Margem do ICMS-ST (%)", t.margem_st)}
        ${campo("trib_aliq_fcp", "Alíquota do FCP (%)", t.aliquota_fcp)}
        ${campo("trib_cst_ipi", "CST do IPI", t.cst_ipi)}
        ${campo("trib_aliq_ipi", "IPI", t.aliquota_ipi)}
        <div class="col-6 col-md-4 form-group text-left">
          <label for="trib_tipo_ipi">IPI em</label>
          <select id="trib_tipo_ipi" class="form-control">
            <option value="A" ${t.tipo_ipi !== "V" ? "selected" : ""}>Alíquota (%)</option>
            <option value="V" ${t.tipo_ipi === "V" ? "selected" : ""}>Valor por unidade (R$)</option>
          </select>
        </div>
        ${campo("trib_cst_pis", "CST do PIS", t.cst_pis)}
        ${campo("trib_aliq_pis", "Alíquota do PIS (%)", t.aliquota_pis)}
        ${campo("trib_cst_cofins", "CST da COFINS", t.cst_cofins)}
        ${campo("trib_aliq_cofins", "Alíquota da COFINS (%)", t.aliquota_cofins)}
      </div>`,
    showCancelButton: true,
    showDenyButton: permiteRegra ?? !!produto.tributos,
    confirmButtonText: "Aplicar",
    denyButtonText: "Calcular pela regra",
    cancelButtonText: "Cancelar",
    focusConfirm: false,
    didOpen: () => document.getElementById("trib_cst").focus(),
    preConfirm: () => {
      const pendentes = [];
      const cst = String($("#trib_cst").val() || "").replace(/\D/g, "");
      if (!/^\d{3,4}$/.test(cst)) pendentes.push("CST do ICMS com a origem (3 ou 4 dígitos)");
      const cstIpi = String($("#trib_cst_ipi").val() || "").replace(/\D/g, "");
      if (cstIpi && !/^\d{2}$/.test(cstIpi)) pendentes.push("CST do IPI (2 dígitos)");
      for (const [id, rot] of [["#trib_cst_pis", "CST do PIS"], ["#trib_cst_cofins", "CST da COFINS"]]) {
        const v = String($(id).val() || "").replace(/\D/g, "");
        if (v && !/^\d{2}$/.test(v)) pendentes.push(`${rot} (2 dígitos)`);
      }
      const valores = {
        aliquota_icms: numeroCampo("#trib_aliq_icms"), incidencia_icms: numeroCampo("#trib_inci_icms"),
        aliquota_st: numeroCampo("#trib_aliq_st"), margem_st: numeroCampo("#trib_marg_st"), aliquota_fcp: numeroCampo("#trib_aliq_fcp"),
        aliquota_ipi: numeroCampo("#trib_aliq_ipi"), aliquota_pis: numeroCampo("#trib_aliq_pis"), aliquota_cofins: numeroCampo("#trib_aliq_cofins"),
      };
      for (const [k, v] of Object.entries(valores)) {
        if (v !== "" && (!Number.isFinite(v) || v < 0)) pendentes.push(`${k.replace(/_/g, " ")} inválido`);
      }
      if (pendentes.length) {
        Swal.showValidationMessage(`Corrija: ${pendentes.join("; ")}`);
        return false;
      }
      const tributos = { cst, cst_ipi: cstIpi, tipo_ipi: $("#trib_tipo_ipi").val(),
        cst_pis: String($("#trib_cst_pis").val() || "").replace(/\D/g, ""), cst_cofins: String($("#trib_cst_cofins").val() || "").replace(/\D/g, "") };
      for (const [k, v] of Object.entries(valores)) if (v !== "") tributos[k] = v;
      return tributos;
    },
  });
  if (r.isConfirmed) aoSalvar(r.value);
  else if (r.isDenied) aoSalvar(null);
}

export { montarEntrada, calcular, desenharResumo, resumoDigitado, abrirTributosItem };
