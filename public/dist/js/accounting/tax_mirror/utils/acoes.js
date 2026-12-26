import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { seloEntSai, seloSituacao } from "./listagem.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Ações do Espelho fiscal (API /contabil_espelho_fiscal): faixa de situação do mês, notas pendentes (fora do espelho),
 * diferenças com o faturamento, a nota com a comparação e os tributos, sincronizar, atualizar do faturamento e excluir.
 * Quando o mês já tem SPED Fiscal gerado, a API responde 409 (sped_gerado) e a tela pede confirmação antes de repetir.
 */

const mesBr = (mes) => (mes ? `${mes.slice(5, 7)}/${mes.slice(0, 4)}` : "");
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/** Aviso "Acesso Negado" da ação (data-aviso-* da .tela); true quando o usuário não pode. */
export function semPermissao(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/** Requisição que, se o mês já tem SPED gerado, pergunta e repete com confirmar_sped. Devolve o resultado ou null. */
export async function comConfirmacaoSped(metodo, url, corpo, tituloErro) {
    let r = await api_requisicao(metodo, url, corpo);
    if (!r.ok && r.status === 409 && r.dados && r.dados.tipo === "sped_gerado") {
        const ok = await Swal.fire({
            icon: "warning", title: "SPED Fiscal já gerado", text: r.mensagem, showCancelButton: true,
            confirmButtonText: "Sim, continuar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return null;
        r = await api_requisicao(metodo, url, { ...corpo, confirmar_sped: true });
    }
    if (!r.ok) {
        avisarErroApi(r, tituloErro);
        return null;
    }
    return r.dados;
}

/* ------------------------------------------------------------------ faixa do mês */

const ESTADOS = {
    sincronizado: ["success", "fa-check-circle", "Mês sincronizado"],
    pendente: ["warning", "fa-exclamation-triangle", "Há notas do faturamento fora do espelho"],
    diferente: ["warning", "fa-not-equal", "Há notas diferentes do faturamento"],
    nao_sincronizado: ["danger", "fa-times-circle", "Mês ainda não sincronizado"],
    sem_notas: ["secondary", "fa-info-circle", "Sem notas no mês"],
};

/** Desenha a faixa com a situação do mês; os botões chamam acoes.{pendentes, diferencas, sincronizar}. */
export async function desenharFaixa({ filiais, mes, acoes }) {
    const $f = $("#faixa_situacao");
    if (!mes || !filiais.length) {
        $f.html('<div class="card-body py-2 text-muted">Escolha o mês para ver a situação do espelho.</div>');
        return;
    }
    const r = await api_requisicao("GET", `/contabil_espelho_fiscal/situacao?${new URLSearchParams({ filiais: filiais.join(","), mes })}`);
    if (!r.ok) {
        $f.html(`<div class="card-body py-2 text-muted">${r.status === 403 ? r.mensagem : "Não foi possível conferir a situação do mês agora."}</div>`);
        return;
    }
    const s = r.dados;
    const [cor, icone, titulo] = ESTADOS[s.estado] || ESTADOS.sem_notas;
    const botoes = [];
    if (s.pendentes || s.ctes_pendentes) botoes.push(`<button type="button" class="btn btn-sm btn-outline-${cor === "danger" ? "danger" : "warning"}" data-faixa="pendentes">Ver ${plural(s.pendentes, "nota pendente", "notas pendentes")}${s.ctes_pendentes ? ` e ${plural(s.ctes_pendentes, "CT-e", "CT-e")}` : ""}</button>`);
    if (s.diferencas) botoes.push(`<button type="button" class="btn btn-sm btn-outline-warning" data-faixa="diferencas">Ver ${plural(s.diferencas, "nota diferente", "notas diferentes")}</button>`);
    if (s.no_espelho) botoes.push('<button type="button" class="btn btn-sm btn-outline-secondary" data-faixa="auditoria"><i class="fas fa-clipboard-check mr-1"></i>Auditoria</button>');
    if (s.pendentes || s.ctes_pendentes) botoes.push('<button type="button" class="btn btn-sm btn-primary" data-faixa="sincronizar"><i class="fas fa-sync-alt mr-1"></i>Sincronizar</button>');
    const sped = (s.sped_gerado || []).map((g) => `empresa ${g.filial} em ${dataBr(g.data)}`);
    $f.html(`
        <div class="card-body py-2 d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
            <div>
                <div class="font-weight-bold text-${cor}"><i class="fas ${icone} mr-1"></i>${titulo} · ${mesBr(mes)}</div>
                <div class="grid-subtitulo">${plural(s.no_espelho, "nota", "notas")} no espelho (${moeda(s.total_espelho)})${s.diferencas ? ` · ${plural(s.diferencas, "diferente", "diferentes")} do faturamento${s.excluidas_faturamento ? `, ${plural(s.excluidas_faturamento, "excluída", "excluídas")} dele` : ""}` : ""}${sped.length ? ` · SPED Fiscal gerado: ${escapar(sped.join(", "))}` : " · SPED Fiscal ainda não gerado"}</div>
            </div>
            <div class="d-flex flex-wrap" style="gap:.5rem">${botoes.join("")}</div>
        </div>`);
    $f.find("[data-faixa]").on("click", function () { acoes[$(this).data("faixa")](); });
}

/* ------------------------------------------------------------------ sincronizar */

/** Sincroniza o mês (ou só as notas escolhidas). Devolve true quando gravou. */
export async function sincronizar({ filiais, mes, codigos = null }) {
    if (semPermissao("sincronizar")) return false;
    if (!codigos) {
        const ok = await Swal.fire({
            icon: "question", title: `Sincronizar ${mesBr(mes)}?`,
            html: "As notas do faturamento do mês que ainda não estão no espelho serão copiadas para ele, com os itens e os CT-e. As que já estão no espelho não mudam.",
            showCancelButton: true, confirmButtonText: "Sincronizar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return false;
    }
    const r = await api_requisicao("POST", "/contabil_espelho_fiscal/sincronizar", { filiais, mes, ...(codigos ? { codigos } : {}) });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível sincronizar");
        return false;
    }
    Swal.fire({ icon: "success", title: "Espelho fiscal", text: r.dados.message, confirmButtonColor: "#1e1d3f" });
    return true;
}

/* ------------------------------------------------------------------ pendentes */

export async function verPendentes({ filiais, mes, aoGravar }) {
    const $m = janela("Notas fora do espelho", `${mesBr(mes)} · notas do faturamento que entram no SPED e ainda não foram sincronizadas`);
    try {
        const d = await consultar(`/contabil_espelho_fiscal/pendentes?${new URLSearchParams({ filiais: filiais.join(","), mes })}`);
        const linhas = d.notas.map((n) => `<tr>
            <td><input type="checkbox" class="sel-pendente" value="${n.codigo}" aria-label="Escolher a nota ${n.numero}"></td>
            <td><div class="grid-titulo">Nota <span class="grid-numero">${escapar(n.numero)}</span></div><div class="grid-subtitulo">Série ${escapar(n.serie)} · mod. ${escapar(n.modelo)} · empresa ${n.filial}</div></td>
            <td>${escapar(n.participante || "—")}</td><td class="text-nowrap">${dataBr(n.data_saida_entrada)}</td>
            <td>${seloEntSai(n)} ${n.situacao === "C" ? seloSituacao(n) : ""}</td><td class="text-right text-nowrap">${moeda(n.total_nf)}</td></tr>`);
        $m.find(".modal-body").html(
            (d.ctes ? `<p class="small text-muted">Também há ${plural(d.ctes, "CT-e", "CT-e")} fora do espelho: entram ao sincronizar o mês.</p>` : "")
            + tabela([['<input type="checkbox" class="sel-todas" aria-label="Marcar todas">'], ["Nota"], ["Cliente/fornecedor"], ["Entrada/saída"], ["Tipo"], ["Total", true]], linhas, "Nenhuma nota do faturamento fora do espelho neste mês."));
        if (d.notas.length) {
            $m.find(".modal-footer").prepend('<button type="button" class="btn btn-outline-primary" id="btnIncluirPendentes" disabled>Incluir as escolhidas</button><button type="button" class="btn btn-primary" id="btnSincronizarTudo"><i class="fas fa-sync-alt mr-1"></i>Sincronizar o mês</button>');
            const escolhidas = () => $m.find(".sel-pendente:checked").map((i, e) => Number(e.value)).get();
            const contar = () => $m.find("#btnIncluirPendentes").prop("disabled", !escolhidas().length).text(`Incluir as escolhidas${escolhidas().length ? ` (${escolhidas().length})` : ""}`);
            $m.on("change", ".sel-todas", (e) => { $m.find(".sel-pendente").prop("checked", e.target.checked); contar(); });
            $m.on("change", ".sel-pendente", contar);
            $m.find("#btnIncluirPendentes").on("click", async () => {
                if (await sincronizar({ filiais, mes, codigos: escolhidas() })) { $m.modal("hide"); aoGravar(); }
            });
            $m.find("#btnSincronizarTudo").on("click", async () => {
                if (await sincronizar({ filiais, mes })) { $m.modal("hide"); aoGravar(); }
            });
        }
    } catch (r) {
        falhou($m, r);
    }
}

/* ------------------------------------------------------------------ diferenças */

const listaDiferencas = (difs) => `<ul class="small mb-0 pl-3">${difs.map((x) => `<li><b>${escapar(x.rotulo)}</b>: espelho ${escapar(x.espelho)} · faturamento ${escapar(x.faturamento)}</li>`).join("")}</ul>`;

/** Atualiza do faturamento as notas escolhidas (com a confirmação do SPED gerado). */
export async function atualizar(codigos) {
    if (semPermissao("atualizar")) return false;
    const ok = await Swal.fire({
        icon: "question", title: `Atualizar ${plural(codigos.length, "nota", "notas")} pelo faturamento?`,
        html: "A nota do espelho é copiada de novo do faturamento, com os itens e os tributos (correções feitas no espelho se perdem). A nota que não existe mais no faturamento sai do espelho.",
        showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return false;
    const d = await comConfirmacaoSped("POST", "/contabil_espelho_fiscal/atualizar", { codigos }, "Não foi possível atualizar");
    if (!d) return false;
    toastr["success"](d.message, "Espelho fiscal");
    return true;
}

export async function verDiferencas({ filiais, mes, aoGravar }) {
    const $m = janela("Notas diferentes do faturamento", `${mesBr(mes)} · notas que mudaram ou foram excluídas no faturamento depois da sincronização`);
    try {
        const d = await consultar(`/contabil_espelho_fiscal/diferencas?${new URLSearchParams({ filiais: filiais.join(","), mes })}`);
        const linhas = d.notas.map((n) => `<tr>
            <td><input type="checkbox" class="sel-dif" value="${n.codigo}" aria-label="Escolher a nota ${n.numero}"></td>
            <td><div class="grid-titulo">Nota <span class="grid-numero">${escapar(n.numero)}</span></div><div class="grid-subtitulo">${escapar(n.participante || "")} · ${dataBr(n.data_saida_entrada)}</div>
                ${n.excluida ? '<span class="badge badge-danger">Excluída do faturamento</span>' : ""}</td>
            <td>${listaDiferencas(n.diferencas)}</td></tr>`);
        $m.find(".modal-body").html(tabela([['<input type="checkbox" class="sel-todas" aria-label="Marcar todas">'], ["Nota"], ["O que mudou"]], linhas, "Nenhuma nota do espelho diferente do faturamento neste mês."));
        if (d.notas.length) {
            $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btnAtualizarDif" disabled>Atualizar do faturamento</button>');
            const escolhidas = () => $m.find(".sel-dif:checked").map((i, e) => Number(e.value)).get();
            const contar = () => $m.find("#btnAtualizarDif").prop("disabled", !escolhidas().length).text(`Atualizar do faturamento${escolhidas().length ? ` (${escolhidas().length})` : ""}`);
            $m.on("change", ".sel-todas", (e) => { $m.find(".sel-dif").prop("checked", e.target.checked); contar(); });
            $m.on("change", ".sel-dif", contar);
            $m.find("#btnAtualizarDif").on("click", async () => {
                if (await atualizar(escolhidas())) { $m.modal("hide"); aoGravar(); }
            });
        }
    } catch (r) {
        falhou($m, r);
    }
}

/* ------------------------------------------------------------------ nota */

/** Seção recolhível "Histórico de alterações" da nota (só com a permissão 065.01, marcada na .tela pela view). */
function secaoHistorico() {
    if ($(".tela").data("historico") !== "S") return "";
    return `
        <div class="secoes-recolhiveis mt-3"><div class="card">
            <div class="card-header">
                <a data-toggle="collapse" href="#secao_historico_nota" role="button" aria-expanded="false" aria-controls="secao_historico_nota">
                    <span>Histórico de alterações <small class="d-none d-md-inline">· quem alterou, quando e o que mudou <span class="historico-total"></span></small></span>
                    <i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="secao_historico_nota" class="collapse"><div class="card-body">
                <p class="historico-status text-muted mb-0">Carregando...</p>
                <ul class="historico-lista"></ul>
                <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
            </div></div>
        </div></div>`;
}

export async function verNota(codigo, { aoGravar, aoCorrigir }) {
    const $m = janela("Nota do espelho fiscal", "");
    try {
        const n = await consultar(`/contabil_espelho_fiscal/${encodeURIComponent(codigo)}`);
        $m.find(".modal-title").text(`Nota ${n.numero} · série ${n.serie || "—"} · mod. ${n.modelo || "—"}`);
        $m.find(".grid-subtitulo").first().text(`${n.empresa_texto} · ${n.participante || ""}`);
        const t = n.tributos || { itens: [], servicos: [], totais: {} };
        const dado = (rotulo, valor) => `<div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">${rotulo}</div><div>${valor}</div></div>`;
        const itens = (t.itens || []).map((i) => `<tr><td>${i.item}</td><td>${escapar(i.descricao)}</td><td>${escapar(i.cfop)}</td><td>${escapar(i.cst)}</td>
            <td class="text-right">${moeda(i.total)}</td><td class="text-right">${moeda(i.base_icms)}</td><td class="text-right">${Number(i.aliq_icms || 0).toLocaleString("pt-BR")}%</td>
            <td class="text-right">${moeda(i.valor_icms)}</td><td class="text-right">${moeda(i.valor_st)}</td><td class="text-right">${moeda(i.valor_ipi)}</td></tr>`);
        const servicos = (t.servicos || []).map((s) => `<tr><td>${s.item}</td><td>${escapar(s.descricao)}</td><td>${escapar(s.cfop)}</td>
            <td class="text-right">${moeda(s.total)}</td><td class="text-right">${moeda(s.valor_iss)}</td><td class="text-right">${moeda(s.valor_pis)}</td><td class="text-right">${moeda(s.valor_cofins)}</td></tr>`);
        $m.find(".modal-body").html(`
            <div class="row">
                ${dado("Entrada/saída", dataBr(n.data_saida_entrada))}${dado("Emissão", dataBr(n.data_emissao))}${dado("Tipo", seloEntSai(n))}${dado("Situação", seloSituacao(n))}
                ${dado("Natureza", escapar(n.natureza || "—"))}${dado("Total", moeda(n.total_nf))}${dado("ICMS", moeda(n.valor_icms))}${dado("ICMS ST", moeda(n.valor_icms_st))}
                <div class="col-12 mb-2"><div class="grid-subtitulo">Chave de acesso</div><div class="grid-numero text-break">${escapar(n.chave || "—")}</div></div>
            </div>
            ${n.diferencas.length
        ? `<div class="alert alert-warning"><b>Diferente do faturamento</b>${listaDiferencas(n.diferencas)}</div>`
        : '<div class="alert alert-light border py-2 small mb-3"><i class="fas fa-check text-success mr-1"></i>Igual ao faturamento.</div>'}
            <h6 class="mt-2">Produtos</h6>
            ${tabela([["Item"], ["Produto"], ["CFOP"], ["CST"], ["Total", true], ["Base ICMS", true], ["Alíq.", true], ["ICMS", true], ["ICMS ST", true], ["IPI", true]], itens, "Sem produtos.")}
            ${servicos.length ? `<h6 class="mt-3">Serviços</h6>${tabela([["Item"], ["Serviço"], ["CFOP"], ["Total", true], ["ISS", true], ["PIS", true], ["COFINS", true]], servicos, "")}` : ""}
            ${secaoHistorico()}`);
        // Correções, recálculos e atualizações feitos pelo Maestria ERP (auditoria da API); segue a permissão do Log de usuário (065.01)
        iniciarHistorico({ tabela: "cad_nf_espelho", registroId: n.codigo, secao: "#secao_historico_nota" });
        const ed = n.editavel || {};
        if (ed.pode && aoCorrigir) {
            $m.find(".modal-footer").prepend('<button type="button" class="btn btn-outline-primary" id="btnCorrigirNota"><i class="fas fa-edit mr-1"></i>Corrigir</button>');
            $m.find(".modal-footer").prepend('<button type="button" class="btn btn-outline-primary" id="btnTributosNota"><i class="fas fa-percent mr-1"></i>Alterar tributos</button>');
            $m.find("#btnTributosNota").on("click", () => {
                if (!semPermissao("corrigir")) window.location.href = `${window.base_url}/financial/billings/mirror_taxes/${encodeURIComponent(n.codigo)}?origem=contabil`;
            });
            $m.find("#btnCorrigirNota").on("click", () => {
                $m.one("hidden.bs.modal", () => aoCorrigir(n));
                $m.modal("hide");
            });
        } else if (ed.motivo) {
            $m.find(".modal-body").prepend(`<div class="alert alert-light border py-2 small">${escapar(ed.motivo)}</div>`);
        }
        if (n.diferencas.length) {
            $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btnAtualizarNota"><i class="fas fa-redo mr-1"></i>Atualizar do faturamento</button>');
            $m.find("#btnAtualizarNota").on("click", async () => {
                if (await atualizar([n.codigo])) { $m.modal("hide"); aoGravar(); }
            });
        }
    } catch (r) {
        falhou($m, r);
    }
}

/* ------------------------------------------------------------------ excluir */

export async function excluirNotas(codigos) {
    if (semPermissao("excluir")) return false;
    const ok = await Swal.fire({
        icon: "warning", title: `Remover ${plural(codigos.length, "nota", "notas")} do espelho?`,
        html: "As notas saem do espelho (o faturamento não muda) e deixam de ir para o SPED. Para trazê-las de volta, sincronize o mês de novo.",
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return false;
    const d = await comConfirmacaoSped("DELETE", "/contabil_espelho_fiscal/notas", { codigos }, "Não foi possível remover");
    if (!d) return false;
    toastr["success"](d.message, "Espelho fiscal");
    return true;
}

export async function excluirPeriodo({ filiais, mes, empresas }) {
    const ok = await Swal.fire({
        icon: "warning", title: `Excluir ${mesBr(mes)} do espelho?`,
        html: `Todas as notas e CT-e do mês ${empresas ? `(${escapar(empresas)})` : ""} saem do espelho; o faturamento não muda. Depois, sincronize o mês de novo para copiar as notas como estão hoje no faturamento.`,
        showCancelButton: true, confirmButtonText: "Excluir o mês", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return false;
    const d = await comConfirmacaoSped("DELETE", "/contabil_espelho_fiscal/periodo", { filiais, mes }, "Não foi possível excluir o mês");
    if (!d) return false;
    toastr["success"](d.message, "Espelho fiscal");
    return true;
}
