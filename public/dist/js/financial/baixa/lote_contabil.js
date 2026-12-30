import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";

/*
 * Lote contábil da baixa, como o desktop (BAIXAR_PAGAR.pas, BAIXAR_RECEBER.pas e u_cadastroLoteContabil.pas): com a
 * integração contábil ativa, depois da baixa a tela pergunta "Deseja fazer o lançamento na contabilidade neste momento?"
 * e abre o lote preenchido: competência do mês da baixa, histórico "INTEGRAÇÃO CONTABILIDADE…", total da baixa e a conta
 * contábil da conta movimento. Nos pagamentos ela é o crédito e a pessoa informa os débitos; nos recebimentos é o débito
 * e a pessoa informa os créditos (`lado` da sugestão). O total precisa fechar com o da baixa. "Agora não", na pergunta
 * depois da baixa, fica no log, como no desktop; pelo menu, fechar a janela não registra nada.
 * Cada lançamento pode levar um histórico padrão da contabilidade (Contábil > Históricos), como no desktop: sem texto, o
 * lançamento fica com a descrição dele. O da conta movimento da baixa vem sugerido no primeiro lançamento.
 * Lote na criação do título (CADPAGAR.pas e CADRECEBER.pas): com a estrutura contábil contabilizando a criação, depois de
 * cadastrar o título a tela pergunta "Deseja fazer o lançamento na contabilidade deste pagamento?" e abre o lote com o
 * valor e a competência do título; a conta contábil do plano financeiro vem no débito (pagamentos) ou no crédito
 * (recebimentos) e a pessoa informa o outro lado. `sugestao.lado` diz qual é o lado da conta única do lote.
 * API: GET/POST /baixa_titulos/(pagar|receber)/contabil (com criacao para o lote do título) e GET .../contabil/contas e
 * .../contabil/historicos.
 *
 *   perguntarLoteContabil(sugestao)                       pergunta e abre a janela; true quando o lote foi gravado
 *   perguntarLoteCriacao({ tipo, codigo })                depois de cadastrar o título: pergunta só se a criação é contabilizada
 *   gerarContabilidade({ tipo, codigo, criacao, aoConcluir })  "Mais ações > Gerar contabilidade": da baixa do título
 *                                                         baixado ou, com criacao (título em aberto), do próprio título
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const num = (v) => {
    if (typeof v === "number") return v;
    const t = String(v ?? "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
};
// Campos de valor em texto no formato brasileiro (1.441.883,52): o type="number" do navegador não mostra o separador de milhar.
const valorCampo = (v) => r2(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
$(document).off("blur.bxMoeda").on("blur.bxMoeda", "input[data-moeda]", function () {
    const t = String($(this).val()).trim();
    if (!t) return;
    const f = valorCampo(num(t));
    if (f !== t) $(this).val(f).trigger("input");
});
const mes = (c) => (c ? `${String(c.competencia).padStart(2, "0")}/${c.exercicio}` : "");
const textoConta = (c) => (c ? `${c.cod_contabil} · ${c.nome}` : "");

const rota = (tipo) => `/baixa_titulos/${tipo === "R" ? "receber" : "pagar"}/contabil`;
// A API acha a baixa pelo código dela ou, em baixa antiga sem código, pelo título; o lote da criação é sempre pelo título
const referencia = (s) => (s.criacao ? { titulo: s.titulo, criacao: true } : s.cod_baixa ? { cod_baixa: s.cod_baixa } : { titulo: s.titulo });
const nomeBaixa = (s) => (s.cod_baixa ? `Baixa ${esc(s.cod_baixa)}` : `Título ${esc(s.titulo)}`);
// A busca de contas e de históricos pede a mesma permissão do lote (a de baixar ou, na criação, a de incluir/alterar)
const paramsBusca = (s) => (s.criacao ? { criacao: 1 } : {});

const configHistoricos = (s) => ({
    titulo: "Histórico padrão",
    endpoint: `${rota(s.tipo)}/historicos`,
    params: paramsBusca(s),
    placeholder: "Descrição ou código",
    item: (h) => ({ codigo: h.id, titulo: h.descricao, subtitulo: h.cod_relacional ? `Código relacional ${h.cod_relacional}` : "", detalhes: h.imprimir_descricao === "S" ? [{ icone: "fa-print", texto: "A descrição vem antes do texto do lançamento" }] : [] }),
});

const configContas = (titulo, s) => ({
    titulo,
    endpoint: `${rota(s.tipo)}/contas`,
    params: paramsBusca(s),
    placeholder: "Nome, código contábil ou reduzido",
    item: (c) => ({ codigo: c.codigo, titulo: c.nome, subtitulo: c.cod_contabil, detalhes: [{ icone: "fa-layer-group", texto: { A: "Ativo", P: "Passivo", R: "Resultado", L: "Patrimônio líquido", C: "Compensação" }[c.tipo] || "" }] }),
});

export async function perguntarLoteContabil(sugestao) {
    if (!sugestao || !sugestao.integrar) return false;
    const pergunta = sugestao.criacao ? `Deseja fazer o lançamento na contabilidade deste ${sugestao.tipo === "R" ? "recebimento" : "pagamento"}?` : "Deseja fazer o lançamento na contabilidade neste momento?";
    const q = await Swal.fire({
        icon: "question", title: "Integração com a contabilidade",
        html: `${pergunta}<br><small class="text-muted">${nomeBaixa(sugestao)} · ${moeda(sugestao.total)}</small>`,
        showCancelButton: true, confirmButtonText: "Lançar agora", cancelButtonText: "Agora não", confirmButtonColor: "#3d5170",
    });
    if (!q.isConfirmed) {
        await api_requisicao("POST", rota(sugestao.tipo), { ...referencia(sugestao), recusar: true });
        return false;
    }
    return abrirLote(sugestao);
}

/**
 * Depois de cadastrar o título: com a criação contabilizada na estrutura contábil (e sem lote ainda), pergunta e abre o
 * lote. Sem a integração, sem permissão ou com erro, não mostra nada: o cadastro do título já foi concluído.
 */
export async function perguntarLoteCriacao({ tipo, codigo }) {
    if (!codigo) return false;
    const r = await api_requisicao("GET", `${rota(tipo)}?titulo=${encodeURIComponent(codigo)}&criacao=1`);
    if (!r.ok || !r.dados || !r.dados.integrar || (r.dados.lotes || []).length) return false;
    return perguntarLoteContabil(r.dados);
}

/**
 * Gera o lote da baixa de um título já baixado ou, com `criacao` (título em aberto), o lote do próprio título. A
 * integração desligada, o lote que já existe e a locação explicam o motivo.
 */
export async function gerarContabilidade({ tipo, codigo, criacao = false, aoConcluir = () => {} }) {
    const r = await api_requisicao("GET", `${rota(tipo)}?titulo=${encodeURIComponent(codigo)}${criacao ? "&criacao=1" : ""}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gerar a contabilidade");
    const s = r.dados;
    if (!s.integrar) return Swal.fire({ icon: "info", title: "Contabilidade não gerada", text: `${String(s.motivo || "A integração contábil não está ativa").replace(/^./, (c) => c.toUpperCase())}.`, confirmButtonColor: "#3d5170" });
    const lotes = s.lotes || [];
    if (lotes.length) {
        return Swal.fire({
            icon: "info", title: s.criacao ? "O título já foi contabilizado" : "A baixa já foi contabilizada",
            text: `${s.cod_baixa ? `A baixa ${s.cod_baixa}` : `O título ${s.titulo}`} já tem ${lotes.length === 1 ? "o lote contábil" : "os lotes contábeis"} ${lotes.map((l) => l.id).join(", ")}.`,
            confirmButtonColor: "#3d5170",
        });
    }
    if (await abrirLote(s, { peloMenu: true })) aoConcluir();
    return undefined;
}

function abrirLote(s, { peloMenu = false } = {}) {
    return new Promise((resolver) => {
        // Lado da conta única do lote (a da conta movimento na baixa; a do plano financeiro na criação do título) e o
        // lado que a pessoa informa em linhas. Sem `lado` (API antiga), vale o da baixa: débito no receber, crédito no pagar.
        const receber = s.tipo === "R";
        const fixoNoDebito = (s.lado || (receber ? "debito" : "credito")) === "debito";
        const [fixo, livre] = fixoNoDebito ? ["débito", "crédito"] : ["crédito", "débito"];
        const varios = s.titulos.length > 1;
        const comp = s.competencia || {};
        const compOk = comp.codigo && comp.aberta;
        const estado = { fixa: (fixoNoDebito ? s.debito : s.credito) || null, linhas: [{ conta: null, valor: s.total, historico: "", padrao: s.historico_padrao || null }], gravou: false };
        $("#modal-lote-contabil").remove();
        $("body").append(`
        <div class="modal fade" id="modal-lote-contabil" tabindex="-1" role="dialog" aria-labelledby="titulo_lote_contabil" aria-hidden="true">
          <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
            <form class="modal-content" novalidate onsubmit="return false">
              <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_lote_contabil">${s.criacao ? `Lote contábil do ${receber ? "recebimento" : "pagamento"}` : "Lote contábil da baixa"}</h5>
                  <p class="small text-muted mb-0">${s.cod_baixa ? `Baixa ${esc(s.cod_baixa)} · ` : ""}${!varios ? `título ${esc(s.titulos[0].codigo)}${s.titulos[0].documento ? ` (doc. ${esc(s.titulos[0].documento)})` : ""}` : `${s.titulos.length} títulos (baixa múltipla)`}</p></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
              </div>
              <div class="modal-body">
                ${compOk ? "" : `<div class="campo-alerta mb-3" role="alert">${comp.codigo ? `A competência ${mes(comp)} está encerrada` : `Não há competência contábil de ${mes(comp)} na empresa ${esc(s.filial)}`}: o lote não pode ser gravado. Cadastre ou reabra a competência em Contábil &gt; Competências e faça o lançamento depois.</div>`}
                <div class="form-row">
                  <div class="form-group col-6 col-md-3"><label>Competência</label><input type="text" class="form-control" value="${esc(mes(comp))}" readonly></div>
                  <div class="form-group col-6 col-md-3"><label>Data</label><input type="text" class="form-control" value="${esc(String(s.data || "").split("-").reverse().join("/"))}" readonly></div>
                  <div class="form-group col-12 col-md-6"><label>Total do lote</label><input type="text" class="form-control text-right font-weight-bold" value="${moeda(s.total)}" readonly></div>
                </div>
                ${varios ? `<details class="mb-3" id="lc_titulos"><summary>Títulos incluídos no lote (${s.titulos.length})</summary>
                  <ul class="small mb-0 mt-1">${s.titulos.map((t) => `<li>Título ${esc(t.codigo)}${t.documento ? ` (doc. ${esc(t.documento)})` : ""}: ${moeda(t.valor_pago)}</li>`).join("")}</ul></details>` : ""}
                <div class="form-group">
                  <label for="lc_historico" class="obrigatorio">Histórico do lote</label>
                  <textarea id="lc_historico" class="form-control" rows="2" maxlength="230">${esc(s.historico)}</textarea>
                </div>
                <div class="form-group">
                  <label class="obrigatorio" for="lc_fixa">Conta de ${fixo}</label>
                  <div class="input-group">
                    <input type="text" id="lc_fixa" class="form-control" readonly placeholder="Escolha a conta contábil">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="lc_fixa_buscar" aria-label="Buscar conta de ${fixo}"><i class="fas fa-search"></i></button></div>
                  </div>
                  <p class="ajuda mt-1 mb-0">${s.criacao
                    ? (s.plano && estado.fixa ? `Sugerida pelo plano financeiro ${esc(s.plano.nome)}.` : `O plano financeiro do título não tem conta contábil: escolha a conta de ${fixo}.`)
                    : (s.conta && estado.fixa ? `Sugerida pela conta movimento ${esc(s.conta.nome)}.` : `A baixa não tem conta movimento ligada a uma conta contábil: escolha a conta de ${fixo}.`)} Vale para todos os lançamentos do lote.</p>
                </div>
                <h6 class="mt-3">${fixoNoDebito ? "Créditos" : "Débitos"}</h6>
                <div id="lc_linhas"></div>
                <button type="button" class="btn btn-outline-secondary btn-sm" id="lc_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar ${livre}</button>
                <div id="lc_resumo" class="small mt-2" role="status"></div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">${peloMenu ? "Cancelar" : "Agora não"}</button>
                <button type="submit" class="btn btn-primary" id="lc_gravar" ${compOk ? "" : "disabled"}><i class="fas fa-check mr-1"></i>Gravar lote</button>
              </div>
            </form>
          </div>
        </div>`);
        const $m = $("#modal-lote-contabil");

        const desenhar = () => {
            $m.find("#lc_fixa").val(textoConta(estado.fixa));
            $m.find("#lc_linhas").html(estado.linhas.map((l, i) => `
                <div class="border rounded p-2 mb-2" data-i="${i}">
                  <div class="form-row">
                    <div class="form-group col-12 col-md-6 mb-2">
                      <label class="small obrigatorio mb-1" for="lc_conta_${i}">Conta de ${livre}</label>
                      <div class="input-group input-group-sm">
                        <input type="text" class="form-control" id="lc_conta_${i}" readonly value="${esc(textoConta(l.conta))}" placeholder="Escolha a conta contábil">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary lc-buscar" data-i="${i}" aria-label="Buscar conta de ${livre} ${i + 1}"><i class="fas fa-search"></i></button></div>
                      </div>
                    </div>
                    <div class="form-group col-8 col-md-4 mb-2">
                      <label class="small obrigatorio mb-1" for="lc_valor_${i}">Valor</label>
                      <input type="text" data-moeda class="form-control form-control-sm text-right lc-valor" id="lc_valor_${i}" data-i="${i}" inputmode="decimal" value="${valorCampo(l.valor)}">
                    </div>
                    <div class="form-group col-4 col-md-2 mb-2 d-flex align-items-end">
                      <button type="button" class="btn btn-sm btn-outline-danger btn-block lc-tirar" data-i="${i}" ${estado.linhas.length === 1 ? "disabled" : ""} aria-label="Tirar ${livre} ${i + 1}"><i class="fas fa-times"></i></button>
                    </div>
                    <div class="form-group col-12 col-md-5 mb-2 mb-md-0">
                      <label class="small mb-1" for="lc_padrao_${i}">Histórico padrão</label>
                      <div class="input-group input-group-sm">
                        <input type="text" class="form-control" id="lc_padrao_${i}" readonly value="${esc(l.padrao ? l.padrao.descricao : "")}" placeholder="Nenhum">
                        <div class="input-group-append">
                          ${l.padrao ? `<button type="button" class="btn btn-outline-secondary lc-padrao-tirar" data-i="${i}" aria-label="Tirar o histórico padrão do ${livre} ${i + 1}"><i class="fas fa-times"></i></button>` : ""}
                          <button type="button" class="btn btn-outline-secondary lc-padrao-buscar" data-i="${i}" aria-label="Buscar histórico padrão do ${livre} ${i + 1}"><i class="fas fa-search"></i></button>
                        </div>
                      </div>
                    </div>
                    <div class="form-group col-12 col-md-7 mb-0">
                      <label class="small mb-1" for="lc_hist_${i}">Histórico do lançamento</label>
                      <input type="text" class="form-control form-control-sm lc-hist" id="lc_hist_${i}" data-i="${i}" maxlength="500" placeholder="${l.padrao ? "Opcional: sem texto, vale o histórico padrão" : "Opcional"}" value="${esc(l.historico)}">
                    </div>
                  </div>
                </div>`).join(""));
            resumir();
        };
        const totalLinhas = () => r2(estado.linhas.reduce((t, l) => t + (Number(l.valor) || 0), 0));
        const resumir = () => {
            const dif = r2(s.total - totalLinhas());
            $m.find("#lc_resumo").html(`Total dos ${livre}s: <b>${moeda(totalLinhas())}</b> de ${moeda(s.total)}${Math.abs(dif) > 0.004 ? ` · <span class="text-danger">${dif > 0 ? "falta" : "sobra"} ${moeda(Math.abs(dif))}</span>` : ' · <span class="text-success">confere</span>'}`);
        };

        $m.on("click", "#lc_fixa_buscar", () => abrirBusca({ ...configContas(`Conta de ${fixo}`, s), aoSelecionar: (c) => { estado.fixa = c; desenhar(); } }));
        $m.on("click", ".lc-buscar", function () {
            const i = Number($(this).data("i"));
            abrirBusca({ ...configContas(`Conta de ${livre}`, s), aoSelecionar: (c) => { estado.linhas[i].conta = c; desenhar(); } });
        });
        $m.on("click", ".lc-padrao-buscar", function () {
            const i = Number($(this).data("i"));
            abrirBusca({ ...configHistoricos(s), aoSelecionar: (h) => { estado.linhas[i].padrao = h; desenhar(); } });
        });
        $m.on("click", ".lc-padrao-tirar", function () { estado.linhas[Number($(this).data("i"))].padrao = null; desenhar(); });
        $m.on("input", ".lc-valor", function () { estado.linhas[Number($(this).data("i"))].valor = r2(num($(this).val())); resumir(); });
        $m.on("input", ".lc-hist", function () { estado.linhas[Number($(this).data("i"))].historico = $(this).val(); });
        $m.on("click", ".lc-tirar", function () { estado.linhas.splice(Number($(this).data("i")), 1); desenhar(); });
        $m.on("click", "#lc_adicionar", () => {
            estado.linhas.push({ conta: null, valor: Math.max(0, r2(s.total - totalLinhas())), historico: "", padrao: null });
            desenhar();
        });
        $m.on("click", "#lc_gravar", async () => {
            const historico = String($m.find("#lc_historico").val() || "").trim();
            const faltam = [];
            if (!historico) faltam.push("histórico do lote");
            if (!estado.fixa) faltam.push(`conta de ${fixo}`);
            estado.linhas.forEach((l, i) => {
                if (!l.conta) faltam.push(`conta do ${livre} ${i + 1}`);
                if (!(Number(l.valor) > 0)) faltam.push(`valor do ${livre} ${i + 1}`);
                else if (l.conta && estado.fixa && Number(l.conta.codigo) === Number(estado.fixa.codigo)) faltam.push(`${livre} ${i + 1} diferente da conta de ${fixo}`);
            });
            const problemas = faltam.length ? [`Informe: <b>${faltam.join(", ")}</b>.`] : [];
            if (Math.abs(totalLinhas() - s.total) > 0.004) problemas.push(`O total dos ${livre}s (${moeda(totalLinhas())}) precisa fechar com o ${s.criacao ? "valor do título" : "total da baixa"} (${moeda(s.total)}).`);
            if (problemas.length) return Swal.fire({ icon: "warning", title: "Revise o lote", html: problemas.join("<br>"), confirmButtonColor: "#3d5170" });
            const $b = $m.find("#lc_gravar").prop("disabled", true);
            const r = await api_requisicao("POST", rota(s.tipo), {
                ...referencia(s), historico,
                lancamentos: estado.linhas.map((l) => ({
                    debito: Number((fixoNoDebito ? estado.fixa : l.conta).codigo), credito: Number((fixoNoDebito ? l.conta : estado.fixa).codigo),
                    valor: r2(l.valor), historico: String(l.historico || "").trim(), historico_id: l.padrao ? Number(l.padrao.id) : 0,
                })),
            });
            $b.prop("disabled", false);
            if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o lote contábil");
            estado.gravou = true;
            toastr["success"](r.dados.message);
            $m.modal("hide");
        });
        $m.on("hidden.bs.modal", async () => {
            if (!estado.gravou && !peloMenu) await api_requisicao("POST", rota(s.tipo), { ...referencia(s), recusar: true });
            $m.remove();
            resolver(estado.gravou);
        });
        desenhar();
        $m.modal("show");
    });
}
