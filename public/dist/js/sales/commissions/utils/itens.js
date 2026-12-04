import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Comissões por item (desktop: Gerenciador de comissão > "Comissões dos produtos/serviços" e "... s/Pedido"), um modal
 * com as abas Produtos e Serviços. GET /comissao_gerenciador/:id/itens traz os itens, a origem (faturamento ou pedido,
 * pela própria comissão), os limites, as comissões a pagar que mudam e a diferença de hoje; PUT grava (072.03 + 072.04).
 * Edição manual do % ou do valor de cada item, ou "Recalcular pela regra" (GET .../itens/regra: a regra de hoje, a base, o %
 * e a comissão antes e depois, calculados pela API como o Gerador de comissões; confirmar grava pelo mesmo PUT com
 * regra = true, e a API calcula de novo e confere com o que foi mostrado). A API confere tudo de novo (limites, pagamento
 * gerado, comissões afetadas). Comissão por parcela com os itens só da nota inteira: o novo total vai para as parcelas sem
 * pagamento gerado, na proporção da base (a janela mostra cada parcela, hoje e depois; as pagas ficam como estão).
 * Sem a 072.03 o botão "Gravar itens" aparece e o clique mostra o "Acesso Negado" (regra das telas: nunca ocultar).
 *
 *   abrirItens(codigo, { aoConcluir, subtitulo })
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const lerNumero = (texto) => {
    let t = String(texto ?? "").trim().replace(/\s|R\$|%/g, "");
    if (!t) return NaN;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return Number(t);
};
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function janela(subtitulo) {
    $("#modal-comissao-itens").remove();
    $("body").append(`
        <div class="modal fade" id="modal-comissao-itens" tabindex="-1" role="dialog" aria-labelledby="titulo_comissao_itens" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_comissao_itens">Comissões por item</h5><div class="grid-subtitulo">${subtitulo || ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <style>#modal-comissao-itens .it-col-pct{width:7.5rem}#modal-comissao-itens .it-col-valor{width:9rem}
                        @media (max-width:575.98px){#modal-comissao-itens .it-col-pct{width:5rem}#modal-comissao-itens .it-col-valor{width:6.5rem}#modal-comissao-itens td,#modal-comissao-itens th{padding-left:.3rem;padding-right:.3rem}}</style>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                        <button type="button" class="btn btn-outline-secondary btn-recalcular-regra d-none"><i class="fas fa-calculator mr-1"></i>Recalcular pela regra</button>
                        <button type="button" class="btn btn-primary btn-gravar-itens d-none"><i class="fas fa-check mr-1"></i>Gravar itens</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-comissao-itens");
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
    return $m;
}

/** Linha do item: descrição (com tipo, código, pedido, quantidade e total), base, % e comissão (editáveis). */
function linhaItem(i, d, editar) {
    const detalhe = [
        i.codigo ? `código ${escapar(i.codigo)}` : "", `item ${escapar(i.sequencia)}`, i.pedido ? `pedido ${escapar(i.pedido)}` : "",
        i.quantidade !== null && i.quantidade !== undefined ? `qtd. ${qtd(i.quantidade)}` : "",
        d.total_visivel && i.total !== null ? `total ${moeda(i.total)}` : "",
        i.linhas > 1 ? `${i.linhas} lançamentos` : "",
    ].filter(Boolean).join(" · ");
    const campo = (classe, valor, rotulo) => (editar
        ? `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right ${classe}" value="${numeroBr(valor)}" aria-label="${rotulo}">`
        : `<span class="grid-numero">${numeroBr(valor)}</span>`);
    return `<tr data-chave="${escapar(i.chave)}" data-base="${i.base}">
        <td><span class="grid-titulo">${escapar(i.descricao || `${i.tipo_texto} ${i.sequencia}`)}</span><div class="grid-subtitulo">${detalhe}<span class="d-sm-none"> · base ${moeda(i.base)}</span></div></td>
        <td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${moeda(i.base)}</td>
        <td class="it-col-pct text-right">${campo("it-pct", i.percentual, `% de ${escapar(i.descricao || i.chave)}`)}</td>
        <td class="it-col-valor text-right">${campo("it-valor", i.comissao, `Comissão de ${escapar(i.descricao || i.chave)}`)}</td>
    </tr>`;
}

function painelAba(id, itens, limite, d, editar, ativo) {
    const vazio = `<p class="text-muted mb-0">Nenhum ${id === "produtos" ? "produto" : "serviço"} nesta comissão.</p>`;
    const teto = d.limitar && limite.outros
        ? `Máximo disponível: <b>${moeda(limite.teto)}</b> (base ${moeda(limite.base)} menos ${moeda(limite.outros)} dos outros vendedores)`
        : `Máximo: <b>${moeda(limite.teto)}</b> (base dos itens)`;
    return `<div class="tab-pane fade ${ativo ? "show active" : ""}" id="it_aba_${id}" role="tabpanel" aria-labelledby="it_tab_${id}" data-tipo="${id}" data-teto="${limite.teto}">
        ${itens.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-2">
            <thead><tr><th>Item</th><th class="text-right d-none d-sm-table-cell">Base</th><th class="text-right">%</th><th class="text-right">Comissão (R$)</th></tr></thead>
            <tbody>${itens.map((i) => linhaItem(i, d, editar)).join("")}</tbody>
            <tfoot><tr><th>Total<span class="d-sm-none font-weight-normal small"> · base ${moeda(limite.base)}</span></th><th class="text-right grid-numero d-none d-sm-table-cell">${moeda(limite.base)}</th><th class="text-right grid-numero it-tot-pct"></th><th class="text-right grid-numero it-tot-valor"></th></tr></tfoot>
        </table></div>
        <p class="ajuda mt-0 mb-0">${teto}.</p>
        <div class="campo-alerta text-danger small d-none it-alerta" role="alert"></div>` : vazio}
    </div>`;
}

/** Divide `total` pela base de cada parcela (o resto do arredondamento na última), como a API. */
function proporcional(total, bases) {
    const abs = bases.map((b) => Math.abs(Number(b) || 0));
    const soma = abs.reduce((s, b) => s + b, 0);
    const partes = abs.map((b) => r2(soma > 0 ? total * b / soma : total / (abs.length || 1)));
    if (partes.length) partes[partes.length - 1] = r2(total - partes.slice(0, -1).reduce((s, p) => s + p, 0));
    return partes;
}

/*
 * Parcelas da nota (comissão por parcela com os itens só da nota inteira): a comissão de hoje e a de depois de cada
 * parcela sem pagamento gerado (o novo total da nota menos o já pago, na proporção da base) e as pagas, que ficam como
 * estão. Sobre pedido (várias notas) mostra só a lista, sem o "depois".
 */
function quadroParcelas(d) {
    const parcelas = [...d.alvos.filter((c) => c.redistribui), ...(d.mantidas || [])]
        .sort((a, b) => (Number(a.nota) - Number(b.nota)) || ((Number(a.parcela) || 0) - (Number(b.parcela) || 0)) || (a.codigo - b.codigo));
    if (!parcelas.length) return "";
    const previa = d.origem !== "pedido";
    const linhas = parcelas.map((c) => `<tr data-parcela="${escapar(c.codigo)}">
        <td><span class="grid-titulo">${c.parcela ? `Parcela ${escapar(c.parcela)}` : `Comissão ${escapar(c.codigo)}`}</span>
            <div class="grid-subtitulo">${escapar(c.faturamento)} · base ${moeda(c.base)}${Number(c.codigo) === Number(d.codigo) ? " · esta comissão" : ""}</div></td>
        <td class="text-right grid-numero text-nowrap">${moeda(c.comissao)}</td>
        <td class="text-right grid-numero text-nowrap it-depois">${c.paga ? '<span class="badge badge-success">Paga · fica como está</span>' : (previa ? "" : "refeita")}</td>
    </tr>`).join("");
    const pagas = (d.mantidas || []).length;
    return `<div class="card mb-2 it-parcelas"><div class="card-body p-2">
        <p class="small mb-1"><b>Parcelas desta nota.</b> O novo total da nota ${pagas ? `menos o que já foi pago ${pagas === 1 ? "na parcela paga" : `nas ${pagas} parcelas pagas`} ` : ""}é dividido entre as parcelas sem pagamento gerado, na proporção da base de cada uma.</p>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Parcela</th><th class="text-right">Hoje</th><th class="text-right">${previa ? "Depois" : "Situação"}</th></tr></thead>
            <tbody>${linhas}</tbody>
        </table></div>
        <div class="campo-alerta text-danger small d-none it-alerta-parcelas" role="alert"></div>
    </div></div>`;
}

/** Atualiza o "Depois" de cada parcela com os valores digitados (mesma conta da API) e avisa quando fica abaixo do já pago. */
function atualizarParcelas($m, d) {
    const $q = $m.find(".it-parcelas");
    if (!$q.length || d.origem === "pedido") return true;
    let soma = 0;
    $m.find("tbody tr[data-chave]").each(function () {
        const $v = $(this).find(".it-valor");
        soma += $v.length ? (lerNumero($v.val()) || 0) : lerNumero($(this).find("td:last").text());
    });
    const sinal = d.devolucao ? -1 : 1;
    const total = r2(sinal * soma);
    const pago = r2((d.mantidas || []).reduce((s, c) => s + Number(c.comissao), 0));
    const resto = r2(total - pago);
    const abertas = d.alvos.filter((c) => c.redistribui);
    const partes = proporcional(resto, abertas.map((c) => c.base));
    abertas.forEach((c, i) => $q.find(`tr[data-parcela="${c.codigo}"] .it-depois`).text(moeda(partes[i])));
    const ruim = resto * sinal < -0.005;
    $q.find(".it-alerta-parcelas").toggleClass("d-none", !ruim)
        .text(ruim ? `A nova comissão da nota (${moeda(Math.abs(total))}) fica menor que a já paga (${moeda(Math.abs(pago))}).` : "");
    return !ruim;
}

/** Totais de cada aba e o alerta do limite (o mesmo cálculo que a API confere). */
function atualizarTotais($m) {
    let ok = true;
    $m.find(".tab-pane[data-tipo]").each(function () {
        const $aba = $(this);
        let base = 0;
        let valor = 0;
        $aba.find("tbody tr").each(function () {
            base += Number($(this).data("base")) || 0;
            const $v = $(this).find(".it-valor");
            valor += $v.length ? (lerNumero($v.val()) || 0) : lerNumero($(this).find("td:last").text());
        });
        const teto = Number($aba.data("teto")) || 0;
        $aba.find(".it-tot-valor").text(moeda(r2(valor)));
        $aba.find(".it-tot-pct").text(base ? `${numeroBr(valor * 100 / base)}%` : "");
        const passou = $aba.find("tbody tr").length && r2(valor) > r2(teto) + 0.005;
        $aba.find(".it-alerta").toggleClass("d-none", !passou).text(passou ? `O total (${moeda(r2(valor))}) passa do máximo disponível (${moeda(teto)}).` : "");
        if (passou) ok = false;
    });
    return ok;
}

const setaValor = (antes, depois, fmt) => (Math.abs(Number(antes) - Number(depois)) < 0.005
    ? `<span class="grid-numero">${fmt(depois)}</span>`
    : `<span class="text-muted grid-numero"><s>${fmt(antes)}</s></span><br><b class="grid-numero">${fmt(depois)}</b>`);
const pct = (v) => `${numeroBr(v)}%`;

/** Tabela do antes e depois de uma aba (produtos ou serviços) do recálculo pela regra. */
function tabelaRecalculo(titulo, itens, tot) {
    if (!itens.length) return "";
    const linhas = itens.map((i) => {
        const regra = i.sem_calculo ? '<span class="text-muted">sem cálculo (fica como está)</span>'
            : i.regra ? `<span class="badge badge-light border">${escapar(i.regra.codigo)}</span> ${escapar(i.regra.descricao || "")}`
                : `<span class="text-muted">${i.bloqueio ? "item sem comissão na transação" : "nenhuma regra"}</span>`;
        const selos = [i.empate ? '<span class="badge badge-warning">empate de regras</span>' : "", i.faixa ? '<span class="badge badge-info">faixa de valores</span>' : "", i.credito ? '<span class="badge badge-secondary">crédito ao cliente</span>' : ""].filter(Boolean).join(" ");
        return `<tr class="${i.mudou ? "" : "text-muted"}">
            <td><span class="grid-titulo">${escapar(i.descricao || `${i.tipo_texto} ${i.sequencia}`)}</span><div class="grid-subtitulo">item ${escapar(i.sequencia)}${i.pedido ? ` · pedido ${escapar(i.pedido)}` : ""} · ${regra} ${selos}<span class="d-sm-none"> · ${pct(i.antes.percentual)} → <b>${pct(i.depois.percentual)}</b></span></div></td>
            <td class="text-right text-nowrap">${setaValor(i.antes.base, i.depois.base, moeda)}</td>
            <td class="text-right text-nowrap d-none d-sm-table-cell">${setaValor(i.antes.percentual, i.depois.percentual, pct)}</td>
            <td class="text-right text-nowrap">${setaValor(i.antes.comissao, i.depois.comissao, moeda)}</td>
        </tr>`;
    }).join("");
    return `<h6 class="mt-2 mb-1 text-left">${titulo}</h6><div class="table-responsive"><table class="table table-sm grid-padrao mb-1 text-left">
        <thead><tr><th>Item e regra de hoje</th><th class="text-right">Base</th><th class="text-right d-none d-sm-table-cell">%</th><th class="text-right">Comissão</th></tr></thead>
        <tbody>${linhas}</tbody>
        <tfoot><tr><th>Total</th><th class="text-right text-nowrap">${setaValor(tot.base_antes, tot.base_depois, moeda)}</th><th class="d-none d-sm-table-cell"></th><th class="text-right text-nowrap">${setaValor(tot.comissao_antes, tot.comissao_depois, moeda)}</th></tr></tfoot>
    </table></div>`;
}

/*
 * "Recalcular pela regra": mostra o antes e o depois de cada item (regra de hoje, base, % e comissão), os avisos (faixa
 * de valores, empate de regras, crédito) e grava pelo PUT com regra = true. A API calcula de novo na gravação e, se o
 * resultado mudou desde a tela (regra ou cadastro alterados), responde 409.
 */
async function recalcularPelaRegra($m, codigo, d, aoConcluir) {
    const $b = $m.find(".btn-recalcular-regra").prop("disabled", true);
    const r = await api_requisicao("GET", `/comissao_gerenciador/${encodeURIComponent(codigo)}/itens/regra`);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) return avisarErroApi(r, "Não foi possível recalcular pela regra");
        return Swal.fire({ icon: "warning", title: "Não foi possível recalcular pela regra", html: escapar(r.mensagem || "Tente novamente.") });
    }
    const rc = r.dados.recalculo;
    if (!rc.aplicavel) return Swal.fire({ icon: "info", title: "Recalcular pela regra", html: escapar(rc.motivo || "O cálculo pela regra não se aplica a esta comissão.") });
    const produtos = rc.itens.filter((i) => i.tipo === "P");
    const servicos = rc.itens.filter((i) => i.tipo === "S");
    const avisos = rc.avisos.map((a) => `<div class="alert alert-warning small text-left mb-2">${escapar(a.texto)}</div>`).join("");
    const erros = rc.erros && rc.erros.length ? `<div class="alert alert-danger small text-left mb-2"><b>A gravação seria recusada:</b><ul class="mb-0 pl-3">${rc.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul></div>` : "";
    // Só as outras comissões que a gravação pela regra de fato muda (a API devolve vazia quando nenhum item muda)
    const afetadas = new Set((rc.outras_afetadas || []).map(Number));
    const outras = rc.muda ? (r.dados.alvos || []).filter((c) => afetadas.has(Number(c.codigo))) : [];
    const listaOutras = outras.length ? `<div class="small text-left mb-1">
            <b>Também ${outras.length === 1 ? "muda a comissão de outra nota ou parcela" : `mudam ${outras.length} comissões de outras notas ou parcelas`}:</b>
            <ul class="mb-0 pl-3">${outras.map((c) => `<li>Comissão ${escapar(c.codigo)} · ${escapar(c.faturamento)}${c.parcela ? ` · parcela ${escapar(c.parcela)}` : ""} · hoje ${moeda(c.comissao)}</li>`).join("")}</ul>
        </div>` : "";
    const diferenca = rc.muda && r.dados.diferenca
        ? `<p class="small text-left mb-1">${escapar(`A comissão de hoje (${moeda(r.dados.diferenca.comissao_atual)}) passa a ser a soma dos itens recalculados.`)}</p>` : "";
    const podeGravar = rc.muda && !(rc.erros && rc.erros.length) && r.dados.editavel;
    const c = await Swal.fire({
        title: "Recalcular pela regra", width: "64rem",
        html: `<p class="small text-left mb-2">Calculado como o Gerador de comissões do SAX desktop, com as regras de comissão, os parâmetros e os cadastros de hoje. Os itens em cinza não mudam.</p>
            ${avisos}${erros}${tabelaRecalculo("Produtos", produtos, rc.totais.produtos)}${tabelaRecalculo("Serviços", servicos, rc.totais.servicos)}${listaOutras}${diferenca}
            ${rc.muda ? "" : '<p class="small text-left mb-0"><b>Nada muda pela regra de hoje:</b> os itens já estão com a base, o % e a comissão que a regra calcula.</p>'}`,
        showCancelButton: true, showConfirmButton: podeGravar, confirmButtonText: "Gravar pela regra", cancelButtonText: podeGravar ? "Voltar" : "Fechar",
        confirmButtonColor: "#1e1d3f", focusCancel: true,
    });
    if (!c.isConfirmed) return undefined;
    const esperado = rc.itens.filter((i) => !i.sem_calculo).map((i) => ({ chave: i.chave, base: i.depois.base, comissao: i.depois.comissao }));
    const g = await api_requisicao("PUT", `/comissao_gerenciador/${encodeURIComponent(codigo)}/itens`, {
        regra: true, esperado, confirmar: (r.dados.alvos || []).map((x) => x.codigo), confirmar_diferenca: !!r.dados.diferenca,
    });
    if (!g.ok) {
        if (g.status === 403) return avisarErroApi(g, "Não foi possível gravar pela regra");
        const lista = g.dados && Array.isArray(g.dados.erros) ? g.dados.erros : [];
        return Swal.fire({
            icon: "warning", title: "Não foi possível gravar pela regra",
            html: lista.length > 1 ? `<ul class="text-left small mb-0">${lista.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` : String(g.mensagem || "Tente novamente.").split("<br>").map(escapar).join("<br>"),
        });
    }
    $m.modal("hide");
    toastr["success"](g.dados.message || "Itens recalculados pela regra.");
    if (aoConcluir) aoConcluir();
    return undefined;
}

export async function abrirItens(codigo, { aoConcluir, subtitulo } = {}) {
    const aviso = avisoPermissao("itens");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    const $m = janela(subtitulo || `Comissão ${escapar(codigo)}`);
    const r = await api_requisicao("GET", `/comissao_gerenciador/${encodeURIComponent(codigo)}/itens`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.mensagem || "Não foi possível carregar os itens agora. Tente novamente; se continuar, avise o suporte."}</div>`);
        return undefined;
    }
    const d = r.dados;
    // Sem a 072.03 (ou sem a 072.04) o botão aparece e o clique mostra o aviso; a API confere de novo
    const avisoGravar = avisoPermissao("itens_gravar") || (d.pode_alterar === false
        ? "Você não tem permissão para alterar comissões.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 072 - Gerenciador de comissão &gt; Marcar Alterar valores (072.03)</small>"
        : "");
    const editar = d.editavel;
    const temItens = d.produtos.length || d.servicos.length;
    const parcelas = editar ? quadroParcelas(d) : "";
    // Parcelas redistribuídas aparecem no quadro próprio; aqui só as outras comissões que mudam (outras notas do pedido)
    const outras = d.alvos.filter((c) => Number(c.codigo) !== Number(d.codigo) && !(parcelas && c.redistribui));
    const origem = d.origem === "pedido"
        ? `<span class="badge badge-info">Sobre o pedido ${d.pedidos.map(escapar).join(", ")}</span> A alteração vale para o item do pedido em todas as notas dele.`
        : '<span class="badge badge-light border">Sobre o faturamento</span>';
    const afetadas = outras.length ? `<div class="alert alert-info small">
            <b>Também ${outras.length === 1 ? "muda a comissão" : `mudam ${outras.length} comissões`}:</b>
            <ul class="mb-0 pl-3">${outras.map((c) => `<li>Comissão ${escapar(c.codigo)} · ${escapar(c.faturamento)}${c.parcela ? ` · parcela ${escapar(c.parcela)}` : ""} · hoje ${moeda(c.comissao)}</li>`).join("")}</ul>
        </div>` : "";
    const diferenca = d.diferenca && editar ? `<div class="alert alert-warning small">
            A comissão de hoje (${moeda(d.diferenca.comissao_atual)}) é diferente da soma dos itens (${moeda(d.diferenca.soma_itens)}).
            <div class="custom-control custom-checkbox mt-1">
                <input type="checkbox" class="custom-control-input" id="it_confirmar_diferenca">
                <label class="custom-control-label" for="it_confirmar_diferenca">Confirmo que a comissão passa a ser a soma dos itens</label>
            </div>
        </div>` : "";
    const motivo = !d.editavel && d.motivo ? `<div class="alert alert-secondary small"><i class="fas fa-info-circle mr-1"></i>${escapar(d.motivo)}</div>` : "";
    $m.find(".modal-body").html(`
        <p class="mb-2 small">${origem}${d.devolucao ? ' <span class="badge badge-danger">Devolução</span> Os itens ficam positivos; a comissão a pagar fica negativa.' : ""}</p>
        ${motivo}${parcelas}${afetadas}${diferenca}
        ${temItens ? `<ul class="nav nav-tabs mb-2" role="tablist">
            <li class="nav-item"><a class="nav-link ${d.produtos.length || !d.servicos.length ? "active" : ""}" id="it_tab_produtos" data-toggle="tab" href="#it_aba_produtos" role="tab" aria-controls="it_aba_produtos">Produtos <span class="badge badge-light border">${d.produtos.length}</span></a></li>
            <li class="nav-item"><a class="nav-link ${!d.produtos.length && d.servicos.length ? "active" : ""}" id="it_tab_servicos" data-toggle="tab" href="#it_aba_servicos" role="tab" aria-controls="it_aba_servicos">Serviços <span class="badge badge-light border">${d.servicos.length}</span></a></li>
        </ul>
        <div class="tab-content">
            ${painelAba("produtos", d.produtos, d.limites.produtos, d, editar, d.produtos.length || !d.servicos.length)}
            ${painelAba("servicos", d.servicos, d.limites.servicos, d, editar, !d.produtos.length && d.servicos.length)}
        </div>
        ${editar ? '<p class="ajuda mb-0">Informe o % ou o valor de cada item (um recalcula o outro). O % vai até 100 e o valor até a base do item. "Recalcular pela regra" mostra a base, o % e a comissão que a regra de comissão de hoje dá para cada item, antes de gravar.</p>' : ""}` : ""}`);
    atualizarTotais($m);
    atualizarParcelas($m, d);
    if (editar) {
        $m.find(".btn-gravar-itens, .btn-recalcular-regra").removeClass("d-none");
        if (avisoGravar) $m.find(".btn-gravar-itens, .btn-recalcular-regra").attr("data-sem-permissao", avisoGravar);
    }
    $m.on("click", ".btn-recalcular-regra:not([data-sem-permissao])", () => recalcularPelaRegra($m, codigo, d, aoConcluir));

    // % ↔ valor
    $m.on("input", ".it-pct", function () {
        const $tr = $(this).closest("tr");
        const pct = lerNumero(this.value);
        if (Number.isFinite(pct)) $tr.find(".it-valor").val(numeroBr(r2(Number($tr.data("base")) * pct / 100)));
        atualizarTotais($m);
        atualizarParcelas($m, d);
    });
    $m.on("input", ".it-valor", function () {
        const $tr = $(this).closest("tr");
        const v = lerNumero(this.value);
        const b = Number($tr.data("base"));
        if (Number.isFinite(v) && b) $tr.find(".it-pct").val(numeroBr(v * 100 / b));
        atualizarTotais($m);
        atualizarParcelas($m, d);
    });
    $m.on("blur", ".it-pct, .it-valor", function () {
        const v = lerNumero(this.value);
        if (Number.isFinite(v)) this.value = numeroBr(v);
    });

    $m.on("click", ".btn-gravar-itens:not([data-sem-permissao])", async function () {
        const pendentes = [];
        const itens = [];
        $m.find("tbody tr[data-chave]").each(function () {
            const $tr = $(this);
            const v = lerNumero($tr.find(".it-valor").val());
            const pct = lerNumero($tr.find(".it-pct").val());
            const nome = $tr.find(".grid-titulo").text();
            if (!Number.isFinite(v) || v < 0) pendentes.push([`${nome}: informe o valor da comissão.`, $tr.find(".it-valor")]);
            else if (v > Number($tr.data("base")) + 0.005) pendentes.push([`${nome}: a comissão não pode passar da base do item.`, $tr.find(".it-valor")]);
            else if (Number.isFinite(pct) && pct > 100.005) pendentes.push([`${nome}: o % deve ficar entre 0 e 100.`, $tr.find(".it-pct")]);
            else itens.push({ chave: String($tr.data("chave")), comissao: r2(v) });
        });
        if (!atualizarTotais($m)) pendentes.push(["O total de comissão de alguma aba passa do máximo disponível.", null]);
        if (!atualizarParcelas($m, d)) pendentes.push(["A nova comissão da nota fica menor que a já paga nas parcelas com pagamento gerado.", null]);
        if (d.diferenca && !$m.find("#it_confirmar_diferenca").is(":checked")) pendentes.push(["Confirme que a comissão passa a ser a soma dos itens.", $m.find("#it_confirmar_diferenca")]);
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Revise os itens", html: `<ul class="text-left small mb-0">${pendentes.map(([t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
            const foco = pendentes.find(([, $c]) => $c && $c.length);
            if (foco) {
                const aba = foco[1].closest(".tab-pane").attr("id");
                if (aba) $m.find(`a[href="#${aba}"]`).tab("show");
                foco[1].trigger("focus");
            }
            return undefined;
        }
        const mudam = d.alvos.filter((c) => Number(c.codigo) !== Number(d.codigo));
        if (mudam.length) {
            const c = await Swal.fire({
                icon: "question", title: "Gravar os itens?",
                html: `A alteração também muda ${mudam.length === 1 ? "a comissão" : `${mudam.length} comissões`} de ${mudam.length === 1 ? "outra nota ou parcela" : "outras notas ou parcelas"} (listadas na janela).${(d.mantidas || []).length ? " As parcelas com o pagamento gerado ficam como estão." : ""}`,
                showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            });
            if (!c.isConfirmed) return undefined;
        }
        const $b = $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", `/comissao_gerenciador/${encodeURIComponent(codigo)}/itens`, {
            itens, confirmar: d.alvos.map((c) => c.codigo), confirmar_diferenca: $m.find("#it_confirmar_diferenca").is(":checked"),
        });
        $b.prop("disabled", false);
        if (!g.ok) {
            if (g.status === 403) return avisarErroApi(g, "Não foi possível gravar os itens");
            const erros = g.dados && Array.isArray(g.dados.erros) ? g.dados.erros : [];
            return Swal.fire({
                icon: "warning", title: "Não foi possível gravar os itens",
                html: erros.length > 1 ? `<ul class="text-left small mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` : String(g.mensagem || "Tente novamente.").split("<br>").map(escapar).join("<br>"),
            });
        }
        $m.modal("hide");
        toastr["success"](g.dados.message || "Itens gravados.");
        if (aoConcluir) aoConcluir();
        return undefined;
    });
    $m.find(".it-valor:first").trigger("focus");
    return undefined;
}
