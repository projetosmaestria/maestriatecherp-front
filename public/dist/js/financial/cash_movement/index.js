import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, base } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { seloSituacao, dataHora, htmlSaldos, htmlSecoes } from "../cash_summary/utils/comum.js";
import { transferir, abrirRelatorio } from "../cash_summary/utils/acoes.js";

/*
 * Financeiro > Movimentação > Movimento de caixa/balcão ("Meu caixa", permissão 156). Sem caixa aberto: escolha do
 * caixa disponível e Abrir, e os caixas fechados que o usuário pode reabrir. Com o caixa aberto: cabeçalho (caixa,
 * operador, abertura), saldos por espécie (156.03, senão cadeado), as seções do movimento e as ações Fechar,
 * Transferir para outro caixa, Relatório e Recibo de 80 colunas (156.02). A baixa de títulos feita em Recebimentos e
 * Pagamentos entra neste caixa enquanto ele estiver aberto.
 */

const $conteudo = () => $("#mov_conteudo");
let atual = null;

const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Botão que, sem a permissão (data-aviso-<acao> da .tela), mostra o aviso no clique. */
function botao(acao, id, classe, html) {
    const aviso = avisoPermissao(acao);
    return aviso
        ? `<button type="button" class="btn ${classe}" data-sem-permissao="${escapar(aviso)}">${html}</button>`
        : `<button type="button" class="btn ${classe}" id="${id}">${html}</button>`;
}

async function carregar() {
    const r = await api_requisicao("GET", "/caixa_balcao/meu");
    if (!r.ok) {
        $conteudo().html(`<div class="alert alert-warning">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o seu caixa agora. Tente novamente.")}</div>`);
        return;
    }
    atual = r.dados;
    if (atual.sessao) desenharAberto(atual);
    else desenharSemCaixa(atual);
}

// ------------------------------------------------------------------ sem caixa aberto

async function desenharSemCaixa(d) {
    const caixas = d.caixas_disponiveis || [];
    $conteudo().html(`
        <div class="row">
            <div class="col-lg-6">
                <section class="card">
                    <div class="card-header"><h2 class="card-title"><i class="fas fa-cash-register mr-2 text-muted"></i>Abrir caixa</h2></div>
                    <div class="card-body">
                        <p class="ajuda mt-0">Você não está com nenhum caixa aberto. Abra um caixa para receber e pagar no balcão: as baixas em dinheiro e Pix feitas em Recebimentos e Pagamentos entram nele enquanto estiver aberto.</p>
                        ${caixas.length ? `
                        <form id="form-abrir" novalidate onsubmit="return false">
                            <div class="form-row">
                                <div class="form-group col-sm-7">
                                    <label for="abrir_caixa" class="obrigatorio">Caixa</label>
                                    <select id="abrir_caixa" class="form-control">${caixas.map((c) => `<option value="${escapar(c.codigo)}">${escapar(c.nome)}${c.empresa ? ` · ${escapar(c.empresa)}` : ""}${c.padrao === "S" ? " (padrão)" : ""}</option>`).join("")}</select>
                                </div>
                                <div class="form-group col-sm-5">
                                    <label for="abrir_data" class="obrigatorio">Data</label>
                                    <input type="date" id="abrir_data" class="form-control" value="${hoje()}">
                                </div>
                            </div>
                            <button type="submit" class="btn btn-primary btn-block"><i class="fas fa-door-open mr-1"></i> Abrir caixa</button>
                        </form>` : `<div class="alert alert-light border mb-0">Nenhum caixa disponível para você agora: todos estão abertos por outros operadores ou nenhum foi liberado. Peça a liberação em Cadastros &gt; Colaboradores &gt; Contas do colaborador.</div>`}
                    </div>
                </section>
            </div>
            <div class="col-lg-6">
                <section class="card">
                    <div class="card-header"><h2 class="card-title"><i class="fas fa-history mr-2 text-muted"></i>Caixas fechados</h2></div>
                    <div class="card-body" id="lista_fechados"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                </section>
            </div>
        </div>`);
    $("#abrir_caixa").trigger("focus");
    const f = await api_requisicao("GET", "/caixa_balcao/fechados?limit=20");
    if (!f.ok) { $("#lista_fechados").html(`<p class="text-muted mb-0">${escapar(f.mensagem || "Não foi possível carregar os caixas fechados.")}</p>`); return; }
    const lista = Array.isArray(f.dados) ? f.dados : [];
    $("#lista_fechados").html(lista.length
        ? `<p class="ajuda mt-0">Reabra um caixa fechado para continuar o movimento dele (só o mesmo operador; o supervisor reabre qualquer um). Caixas encerrados precisam ter o encerramento estornado no Resumo de caixa.</p>
           ${lista.map((s) => `<div class="mov-fechado border rounded p-2 mb-2 d-flex flex-wrap align-items-center" style="gap:.5rem">
                <div class="flex-grow-1"><div class="grid-titulo">${escapar(s.caixa_nome)} <small class="text-muted">sessão ${escapar(s.id)}</small></div>
                <div class="grid-subtitulo">${escapar(s.operador_nome || "")} · aberto ${dataHora(s.data_abertura, s.hora_abertura)} · fechado ${dataHora(s.data_fechamento, s.hora_fechamento)}</div></div>
                <button type="button" class="btn btn-sm btn-outline-primary btn-reabrir" data-codigo="${escapar(s.codigo)}" data-nome="${escapar(s.caixa_nome)}"><i class="fas fa-redo mr-1"></i>Reabrir</button>
            </div>`).join("")}`
        : '<p class="text-muted mb-0">Nenhum caixa fechado que você possa reabrir.</p>');
}

async function abrir() {
    const caixa = $("#abrir_caixa").val();
    const data = $("#abrir_data").val();
    if (!caixa || !data) return Swal.fire({ icon: "warning", title: "Preencha os campos", text: "Escolha o caixa e a data da abertura.", confirmButtonColor: "#3d5170" });
    const r = await api_requisicao("POST", "/caixa_balcao/abrir", { caixa: Number(caixa), data });
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir o caixa");
    toastr["success"](r.dados.message);
    carregar();
}

async function reabrir(codigo, nome) {
    const c = await Swal.fire({
        icon: "question", title: `Reabrir o caixa ${escapar(nome)}?`, text: "O caixa volta a ficar aberto em seu nome e recebe as próximas baixas.",
        showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/caixa_balcao/${encodeURIComponent(codigo)}/reabrir`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível reabrir o caixa");
    toastr["success"](r.dados.message);
    carregar();
}

// ------------------------------------------------------------------ caixa aberto

function desenharAberto(d) {
    const s = d.sessao;
    const a = d.acoes || {};
    const c = d.contagens || {};
    const estado = {};
    $("#mov_secoes .collapse.show").each(function () { estado[this.id] = true; });
    $conteudo().html(`
        <section class="card">
            <div class="card-body d-flex flex-wrap align-items-center" style="gap:1rem">
                <div class="flex-grow-1">
                    <div class="d-flex flex-wrap align-items-center" style="gap:.5rem"><h2 class="h4 mb-0">${escapar(s.caixa_nome)}</h2>${seloSituacao(s.situacao)}</div>
                    <div class="grid-subtitulo mt-1">Sessão <span class="grid-numero">${escapar(s.id)}</span> · operador ${escapar(s.operador_nome || "")} · aberto em ${dataHora(s.data_abertura, s.hora_abertura)}</div>
                </div>
                <div class="d-flex flex-wrap mov-acoes" style="gap:.5rem">
                    ${botao("relatorio", "btnRelatorio", "btn-outline-secondary", '<i class="fas fa-file-pdf mr-1"></i>Relatório')}
                    ${botao("relatorio", "btnRecibo", "btn-outline-secondary", '<i class="fas fa-receipt mr-1"></i>Recibo 80 colunas')}
                    ${botao("relatorio", "btnCartoes", "btn-outline-secondary", '<i class="fas fa-credit-card mr-1"></i>Cartões 80 colunas')}
                    ${a.transferir_caixa_para_caixa ? '<button type="button" class="btn btn-outline-primary" id="btnTransferir"><i class="fas fa-exchange-alt mr-1"></i>Transferir para outro caixa</button>' : ""}
                    ${a.fechar ? '<button type="button" class="btn btn-primary" id="btnFechar"><i class="fas fa-door-closed mr-1"></i>Fechar caixa</button>' : ""}
                </div>
            </div>
        </section>

        <section class="card">
            <div class="card-header"><h2 class="card-title">Saldos do caixa</h2></div>
            <div class="card-body">${htmlSaldos(d.saldos, d.saldo_total, { kpis: true })}
                <div class="d-flex flex-wrap mt-3" style="gap:1.5rem">
                    <span class="grid-subtitulo"><b>${Number(c.recebimentos || 0)}</b> recebimento(s) · ${moeda(c.recebimentos_valor)}</span>
                    <span class="grid-subtitulo"><b>${Number(c.pagamentos || 0)}</b> pagamento(s) · ${moeda(c.pagamentos_valor)}</span>
                    <span class="grid-subtitulo"><b>${Number(c.faturamentos || 0)}</b> faturamento(s) · ${moeda(c.faturamentos_valor)}</span>
                </div>
                <div class="d-flex flex-wrap mt-3" style="gap:.5rem">
                    <a href="${base()}/financial/receipts" class="btn btn-sm btn-light border"><i class="fas fa-download mr-1"></i>Receber títulos</a>
                    <a href="${base()}/financial/payments" class="btn btn-sm btn-light border"><i class="fas fa-upload mr-1"></i>Pagar títulos</a>
                </div>
            </div>
        </section>

        <div class="secoes-recolhiveis" id="mov_secoes">${htmlSecoes(d, { prefixo: "mov", abrirRecebimentos: true })}</div>`);
    Object.keys(estado).forEach((id) => $(`#${id}`).addClass("show").prev().find("a").attr("aria-expanded", "true"));
}

async function fechar() {
    const s = atual.sessao;
    const saldos = atual.saldos && !atual.saldos.bloqueado ? `<p class="mb-1">Dinheiro no caixa: <b>${moeda(atual.saldos.dinheiro)}</b> · total ${moeda(atual.saldo_total)}</p>` : "";
    const c = await Swal.fire({
        icon: "question", title: `Fechar o caixa ${escapar(s.caixa_nome)}?`,
        html: `${saldos}<p class="small text-muted mb-0">Os saldos são gravados no fechamento. Depois de fechado, o caixa não recebe baixas; ele pode ser reaberto por você e é encerrado (com o dinheiro transferido para uma conta) no Resumo de caixa.</p>`,
        showCancelButton: true, confirmButtonText: "Fechar caixa", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/caixa_balcao/${encodeURIComponent(s.codigo)}/fechar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível fechar o caixa");
    const podeImprimir = !avisoPermissao("relatorio");
    const fim = await Swal.fire({
        icon: "success", title: "Caixa fechado", text: podeImprimir ? "Deseja imprimir o recibo de resumo (80 colunas)?" : "",
        showCancelButton: podeImprimir, showConfirmButton: true,
        confirmButtonText: podeImprimir ? "Imprimir recibo" : "OK", cancelButtonText: "Agora não", confirmButtonColor: "#3d5170",
    });
    if (podeImprimir && fim.isConfirmed) abrirRelatorio(s.codigo, "recibo");
    carregar();
}

$(function () {
    $conteudo()
        .on("submit", "#form-abrir", (e) => { e.preventDefault(); abrir(); })
        .on("click", ".btn-reabrir", function () { reabrir($(this).data("codigo"), $(this).data("nome")); })
        .on("click", "#btnFechar", fechar)
        .on("click", "#btnTransferir", () => transferir({ ...atual.sessao, saldos: atual.saldos }, "caixa_para_caixa", carregar))
        .on("click", "#btnRelatorio", () => abrirRelatorio(atual.sessao.codigo, "detalhado"))
        .on("click", "#btnRecibo", () => abrirRelatorio(atual.sessao.codigo, "recibo"))
        .on("click", "#btnCartoes", () => abrirRelatorio(atual.sessao.codigo, "cartoes"));
    carregar();
});
