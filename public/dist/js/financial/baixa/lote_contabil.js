import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";

/*
 * Lote contábil da baixa de pagamentos, como o desktop (BAIXAR_PAGAR.pas + u_cadastroLoteContabil.pas): com a integração
 * contábil ativa (módulo Contábil e estrutura contábil contabilizando a baixa do contas a pagar), depois da baixa a tela
 * pergunta "Deseja fazer o lançamento na contabilidade neste momento?" e abre o lote já preenchido — competência do mês
 * da baixa, histórico "INTEGRAÇÃO CONTABILIDADE…", total da baixa e, como crédito, a conta contábil da conta movimento.
 * A pessoa informa os débitos (conta, valor e histórico); o total precisa fechar com o da baixa. "Agora não" fica no log,
 * como no desktop. API: GET/POST /baixa_titulos/pagar/contabil e GET /baixa_titulos/pagar/contabil/contas.
 *
 *   perguntarLoteContabil(sugestao)   pergunta e abre a janela; devolve true quando o lote foi gravado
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

const configContas = (titulo) => ({
    titulo,
    endpoint: "/baixa_titulos/pagar/contabil/contas",
    placeholder: "Nome, código contábil ou reduzido",
    item: (c) => ({ codigo: c.codigo, titulo: c.nome, subtitulo: c.cod_contabil, detalhes: [{ icone: "fa-layer-group", texto: { A: "Ativo", P: "Passivo", R: "Resultado", L: "Patrimônio líquido", C: "Compensação" }[c.tipo] || "" }] }),
});

export async function perguntarLoteContabil(sugestao) {
    if (!sugestao || !sugestao.integrar) return false;
    const q = await Swal.fire({
        icon: "question", title: "Integração com a contabilidade",
        html: `Deseja fazer o lançamento na contabilidade neste momento?<br><small class="text-muted">Baixa ${esc(sugestao.cod_baixa)} · ${moeda(sugestao.total)}</small>`,
        showCancelButton: true, confirmButtonText: "Lançar agora", cancelButtonText: "Agora não", confirmButtonColor: "#3d5170",
    });
    if (!q.isConfirmed) {
        await api_requisicao("POST", "/baixa_titulos/pagar/contabil", { cod_baixa: sugestao.cod_baixa, recusar: true });
        return false;
    }
    return abrirLote(sugestao);
}

function abrirLote(s) {
    return new Promise((resolver) => {
        const comp = s.competencia || {};
        const compOk = comp.codigo && comp.aberta;
        const estado = { credito: s.credito || null, linhas: [{ debito: null, valor: s.total, historico: "" }], gravou: false };
        $("#modal-lote-contabil").remove();
        $("body").append(`
        <div class="modal fade" id="modal-lote-contabil" tabindex="-1" role="dialog" aria-labelledby="titulo_lote_contabil" aria-hidden="true">
          <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
            <form class="modal-content" novalidate onsubmit="return false">
              <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_lote_contabil">Lote contábil da baixa</h5>
                  <p class="small text-muted mb-0">Baixa ${esc(s.cod_baixa)} · ${s.titulos.length === 1 ? `título ${esc(s.titulos[0].codigo)}${s.titulos[0].documento ? ` (doc. ${esc(s.titulos[0].documento)})` : ""}` : `${s.titulos.length} títulos (baixa múltipla)`}</p></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
              </div>
              <div class="modal-body">
                ${compOk ? "" : `<div class="campo-alerta mb-3" role="alert">${comp.codigo ? `A competência ${mes(comp)} está encerrada` : `Não há competência contábil de ${mes(comp)} na empresa ${esc(s.filial)}`}: o lote não pode ser gravado. Cadastre ou reabra a competência em Contábil &gt; Competências e faça o lançamento depois.</div>`}
                <div class="form-row">
                  <div class="form-group col-6 col-md-3"><label>Competência</label><input type="text" class="form-control" value="${esc(mes(comp))}" readonly></div>
                  <div class="form-group col-6 col-md-3"><label>Data</label><input type="text" class="form-control" value="${esc(String(s.data || "").split("-").reverse().join("/"))}" readonly></div>
                  <div class="form-group col-12 col-md-6"><label>Total do lote</label><input type="text" class="form-control text-right font-weight-bold" value="${moeda(s.total)}" readonly></div>
                </div>
                <div class="form-group">
                  <label for="lc_historico" class="obrigatorio">Histórico do lote</label>
                  <textarea id="lc_historico" class="form-control" rows="2" maxlength="230">${esc(s.historico)}</textarea>
                </div>
                <div class="form-group">
                  <label class="obrigatorio">Conta de crédito</label>
                  <div class="input-group">
                    <input type="text" id="lc_credito" class="form-control" readonly placeholder="Escolha a conta contábil">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="lc_credito_buscar" aria-label="Buscar conta de crédito"><i class="fas fa-search"></i></button></div>
                  </div>
                  <p class="ajuda mt-1 mb-0">${s.conta ? `Sugerida pela conta movimento ${esc(s.conta.nome)}.` : "A baixa foi no caixa: escolha a conta contábil de crédito."} Vale para todos os lançamentos do lote.</p>
                </div>
                <h6 class="mt-3">Débitos</h6>
                <div id="lc_linhas"></div>
                <button type="button" class="btn btn-outline-secondary btn-sm" id="lc_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar débito</button>
                <div id="lc_resumo" class="small mt-2" role="status"></div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Agora não</button>
                <button type="submit" class="btn btn-primary" id="lc_gravar" ${compOk ? "" : "disabled"}><i class="fas fa-check mr-1"></i>Gravar lote</button>
              </div>
            </form>
          </div>
        </div>`);
        const $m = $("#modal-lote-contabil");

        const desenhar = () => {
            $m.find("#lc_credito").val(textoConta(estado.credito));
            $m.find("#lc_linhas").html(estado.linhas.map((l, i) => `
                <div class="border rounded p-2 mb-2" data-i="${i}">
                  <div class="form-row">
                    <div class="form-group col-12 col-md-6 mb-2">
                      <label class="small obrigatorio mb-1" for="lc_deb_${i}">Conta de débito</label>
                      <div class="input-group input-group-sm">
                        <input type="text" class="form-control" id="lc_deb_${i}" readonly value="${esc(textoConta(l.debito))}" placeholder="Escolha a conta contábil">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary lc-buscar" data-i="${i}" aria-label="Buscar conta de débito ${i + 1}"><i class="fas fa-search"></i></button></div>
                      </div>
                    </div>
                    <div class="form-group col-8 col-md-4 mb-2">
                      <label class="small obrigatorio mb-1" for="lc_valor_${i}">Valor</label>
                      <input type="text" data-moeda class="form-control form-control-sm text-right lc-valor" id="lc_valor_${i}" data-i="${i}" inputmode="decimal" value="${valorCampo(l.valor)}">
                    </div>
                    <div class="form-group col-4 col-md-2 mb-2 d-flex align-items-end">
                      <button type="button" class="btn btn-sm btn-outline-danger btn-block lc-tirar" data-i="${i}" ${estado.linhas.length === 1 ? "disabled" : ""} aria-label="Tirar débito ${i + 1}"><i class="fas fa-times"></i></button>
                    </div>
                    <div class="form-group col-12 mb-0">
                      <input type="text" class="form-control form-control-sm lc-hist" data-i="${i}" maxlength="500" placeholder="Histórico do lançamento (opcional)" value="${esc(l.historico)}" aria-label="Histórico do débito ${i + 1}">
                    </div>
                  </div>
                </div>`).join(""));
            resumir();
        };
        const totalLinhas = () => r2(estado.linhas.reduce((t, l) => t + (Number(l.valor) || 0), 0));
        const resumir = () => {
            const dif = r2(s.total - totalLinhas());
            $m.find("#lc_resumo").html(`Total dos débitos: <b>${moeda(totalLinhas())}</b> de ${moeda(s.total)}${Math.abs(dif) > 0.004 ? ` · <span class="text-danger">${dif > 0 ? "falta" : "sobra"} ${moeda(Math.abs(dif))}</span>` : ' · <span class="text-success">confere</span>'}`);
        };

        $m.on("click", "#lc_credito_buscar", () => abrirBusca({ ...configContas("Conta de crédito"), aoSelecionar: (c) => { estado.credito = c; desenhar(); } }));
        $m.on("click", ".lc-buscar", function () {
            const i = Number($(this).data("i"));
            abrirBusca({ ...configContas("Conta de débito"), aoSelecionar: (c) => { estado.linhas[i].debito = c; desenhar(); } });
        });
        $m.on("input", ".lc-valor", function () { estado.linhas[Number($(this).data("i"))].valor = r2(num($(this).val())); resumir(); });
        $m.on("input", ".lc-hist", function () { estado.linhas[Number($(this).data("i"))].historico = $(this).val(); });
        $m.on("click", ".lc-tirar", function () { estado.linhas.splice(Number($(this).data("i")), 1); desenhar(); });
        $m.on("click", "#lc_adicionar", () => {
            estado.linhas.push({ debito: null, valor: Math.max(0, r2(s.total - totalLinhas())), historico: "" });
            desenhar();
        });
        $m.on("click", "#lc_gravar", async () => {
            const historico = String($m.find("#lc_historico").val() || "").trim();
            const faltam = [];
            if (!historico) faltam.push("histórico do lote");
            if (!estado.credito) faltam.push("conta de crédito");
            estado.linhas.forEach((l, i) => {
                if (!l.debito) faltam.push(`conta do débito ${i + 1}`);
                if (!(Number(l.valor) > 0)) faltam.push(`valor do débito ${i + 1}`);
                else if (l.debito && estado.credito && Number(l.debito.codigo) === Number(estado.credito.codigo)) faltam.push(`débito ${i + 1} diferente da conta de crédito`);
            });
            const problemas = faltam.length ? [`Informe: <b>${faltam.join(", ")}</b>.`] : [];
            if (Math.abs(totalLinhas() - s.total) > 0.004) problemas.push(`O total dos débitos (${moeda(totalLinhas())}) precisa fechar com o total da baixa (${moeda(s.total)}).`);
            if (problemas.length) return Swal.fire({ icon: "warning", title: "Revise o lote", html: problemas.join("<br>"), confirmButtonColor: "#3d5170" });
            const $b = $m.find("#lc_gravar").prop("disabled", true);
            const r = await api_requisicao("POST", "/baixa_titulos/pagar/contabil", {
                cod_baixa: s.cod_baixa, historico,
                lancamentos: estado.linhas.map((l) => ({ debito: Number(l.debito.codigo), credito: Number(estado.credito.codigo), valor: r2(l.valor), historico: String(l.historico || "").trim() })),
            });
            $b.prop("disabled", false);
            if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o lote contábil");
            estado.gravou = true;
            toastr["success"](r.dados.message);
            $m.modal("hide");
        });
        $m.on("hidden.bs.modal", async () => {
            if (!estado.gravou) await api_requisicao("POST", "/baixa_titulos/pagar/contabil", { cod_baixa: s.cod_baixa, recusar: true });
            $m.remove();
            resolver(estado.gravou);
        });
        desenhar();
        $m.modal("show");
    });
}
