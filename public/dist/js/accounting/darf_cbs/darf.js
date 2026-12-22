import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, janela, listaPaginada } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * DARF da CBS, usado pelas telas Débitos de CBS (saldo do período: CONTRIBUINTE, 1060.05) e Créditos de CBS/IBS (notas
 * do fornecedor: ADQUIRENTE, 1052.07). Regras na API (/darf_cbs). A .tela de cada página grava os avisos de permissão:
 * data-aviso-gerar_darf (gerar), data-aviso-exportar_darf (relatórios) e data-aviso-titulo_pagar (115.01, abrir o título).
 */

const SELO = {
    SOLICITADO: "badge-info", GERADO: "badge-primary", PAGO: "badge-success", VENCIDO: "badge-danger", ERRO: "badge-danger", SUBSTITUIDO: "badge-secondary",
};
const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" });
    return !!aviso;
};
const numero = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", ".")) || 0;
const decimal = (v) => (Number(v) || 0).toFixed(2).replace(".", ",");
/** Número do DARF na Receita (17 dígitos) e a data do pagamento ligado (Pagamentos de CBS), quando vierem. */
const numeroReceita = (d) => (d.numero_darf ? String(d.numero_darf).replace(/^(\d{2})(\d{2})(\d{5})(\d{7})(\d)$/, "$1.$2.$3.$4-$5") : "");
const pagoEm = (d) => d.pago_em || d.pago_receita_em || "";
const infoReceita = (d) => [numeroReceita(d) ? `Nº ${escapar(numeroReceita(d))}` : "", pagoEm(d) ? `Pago em ${dataBr(pagoEm(d)).slice(0, 10)} (Receita)` : ""].filter(Boolean).join(" · ");
const raiz = (b) => String(b || "").replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3");

/** Selos da situação do DARF (situação, teste, pago segundo a Receita). */
export function selos(d) {
    return [
        `<span class="badge ${SELO[d.situacao] || "badge-light border"}">${escapar(d.situacao_rotulo || d.situacao)}</span>`,
        d.teste ? '<span class="badge badge-warning" title="Ambiente de testes da Receita: não vale para pagamento">Teste</span>' : "",
        d.situacao === "GERADO" && d.pago_receita_em ? '<span class="badge badge-success">Pago segundo a Receita</span>' : "",
    ].join(" ");
}

function copiar(texto, rotulo) {
    if (!texto) return;
    const ok = () => toastr["success"](`${rotulo} copiado.`);
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texto).then(ok, () => prompt(`Copie ${rotulo.toLowerCase()}:`, texto));
    else prompt(`Copie ${rotulo.toLowerCase()}:`, texto);
}

/** Fecha a janela aberta (a de ações) e só então roda abrir(): a janela nova não herda o fundo escuro da anterior. */
function trocarJanela(abrir) {
    const $atual = $("#modal-acao-registro");
    if (!$atual.length || !$atual.hasClass("show")) { abrir(); return; }
    $atual.one("hidden.bs.modal", () => setTimeout(abrir, 0)).modal("hide");
}

/** Baixa o PDF guardado no Maestria ERP (o link da Receita pode vencer). */
export async function baixarPdf(id) {
    // Headers da API sem o Content-Type (download)
    const h = { ...window.headers };
    ["Content-Type", "Access-Control-Allow-Origin", "Access-Control-Allow-Headers"].forEach((k) => delete h[k]);
    const r = await fetch(`${api_url}/darf_cbs/${id}/pdf`, { headers: h }).catch(() => null);
    if (!r || !r.ok) {
        const j = r ? await r.json().catch(() => ({})) : {};
        toastr["warning"](j.message || "Não foi possível baixar o PDF do DARF agora.");
        return;
    }
    const nome = (/filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "") || [])[1] || `DARF-CBS-${id}.pdf`;
    const url = URL.createObjectURL(await r.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: nome });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function abrirTitulo(codigo) {
    if (negado("titulo_pagar")) return;
    window.open(`${base()}/financial/payments/view/${encodeURIComponent(codigo)}`, "_blank", "noopener");
}

/** Cartão do DARF gerado: valores, vencimento, linha digitável, PIX, PDF e título. */
function cartaoDarf(d) {
    const titulo = d.titulo
        ? (d.titulo.existe
            ? `<button type="button" class="btn btn-link p-0 align-baseline" data-darf-titulo="${d.titulo.codigo}">Título ${d.titulo.codigo}</button> ${d.titulo.pago ? '<span class="badge badge-success">Baixado</span>' : '<span class="badge badge-light border">Em aberto</span>'}`
            : `Título ${d.titulo.codigo} <span class="badge badge-secondary">Excluído</span>`)
        : '<span class="text-muted">Sem título a pagar</span>';
    const valores = [["Principal", d.principal], ["Multa", d.multa], ["Juros", d.juros]].filter(([, v], i) => i === 0 || v).map(([r, v]) => `<span class="mr-3 text-nowrap"><span class="text-muted">${r}</span> <strong class="grid-numero">${moeda(v)}</strong></span>`).join("");
    return `<div class="border rounded p-3 mb-2">
        <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
            <div><div class="grid-titulo">DARF nº ${d.id} · ${escapar(d.tipo === "CONTRIBUINTE" ? `Apuração ${d.periodo}` : `${d.notas} nota${d.notas === 1 ? "" : "s"} do fornecedor`)}</div>
            <div class="grid-subtitulo">Pedido em ${dataBr(d.solicitado_em)}${d.usuario ? ` por ${escapar(d.usuario)}` : ""}${d.opcao === "PAGAMENTO_PARCIAL" ? " · pagamento parcial" : ""}</div>
            ${infoReceita(d) ? `<div class="grid-subtitulo text-success">${infoReceita(d)}</div>` : ""}</div>
            <div>${selos(d)}</div>
        </div>
        ${d.situacao === "SOLICITADO" ? '<p class="mt-2 mb-0 text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>A Receita está gerando o DARF.</p>' : ""}
        ${d.total ? `<div class="mt-2 d-flex flex-wrap align-items-center" style="gap:.25rem">
            <span class="mr-3"><span class="text-muted">Pagar até</span> <strong>${dataBr(d.vencimento)}</strong></span>${valores}
            <span class="mr-3 text-nowrap"><span class="text-muted">Total</span> <strong class="grid-numero" style="font-size:1.1rem">${moeda(d.total)}</strong></span></div>` : ""}
        ${["SUBSTITUIDO", "VENCIDO"].includes(d.situacao) ? `<div class="alert alert-warning small mt-2 mb-0"><i class="fas fa-ban mr-1"></i>${d.situacao === "VENCIDO" ? "Passou da data máxima de pagamento: gere de novo para a Receita recalcular a multa e os juros." : `Este DARF foi substituído${d.substituido_por ? ` pelo nº ${d.substituido_por}` : ""}: não pague.`}</div>` : ""}
        ${d.linha_formatada && ["GERADO", "PAGO"].includes(d.situacao) ? `<div class="mt-2"><div class="text-muted small">Linha digitável</div>
            <div class="d-flex flex-wrap align-items-center" style="gap:.5rem"><code class="grid-numero text-body" style="word-break:break-all">${escapar(d.linha_formatada)}</code>
            <button type="button" class="btn btn-sm btn-light border" data-darf-copiar="linha"><i class="far fa-copy mr-1"></i>Copiar</button></div></div>` : ""}
        ${d.pix && ["GERADO", "PAGO"].includes(d.situacao) ? `<div class="mt-2"><div class="text-muted small">PIX copia e cola</div>
            <div class="d-flex align-items-center" style="gap:.5rem"><code class="text-body small text-truncate d-block" style="min-width:0;flex:1">${escapar(d.pix)}</code>
            <button type="button" class="btn btn-sm btn-light border" data-darf-copiar="pix"><i class="far fa-copy mr-1"></i>Copiar</button></div></div>` : ""}
        ${d.total ? `<div class="mt-2 d-flex flex-wrap align-items-center" style="gap:.5rem">${d.tem_pdf ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-darf-pdf="${d.id}"><i class="fas fa-file-pdf mr-1"></i>Baixar o PDF</button>` : ""}<span>${titulo}</span></div>
            <p class="small text-muted mt-2 mb-0"><i class="fas fa-info-circle mr-1"></i>Pague pelo internet banking (código de barras) ou pelo PIX, fora da remessa de pagamentos. A baixa do título é feita no Contas a pagar.</p>` : ""}
        ${d.motivo_substituicao && d.situacao !== "SUBSTITUIDO" ? `<p class="small text-muted mt-2 mb-0">Substituiu o DARF nº ${d.substitui}: ${escapar(d.motivo_substituicao)}</p>` : ""}
        ${d.mensagem ? `<div class="alert ${d.situacao === "ERRO" ? "alert-danger" : "alert-warning"} small mt-2 mb-0">${escapar(d.mensagem)}</div>` : ""}
        ${(d.documentos || []).length ? `<div class="mt-2"><div class="text-muted small mb-1">Notas</div>${d.documentos.map((n) => `<div class="small border-top py-1">
            <strong>${escapar(n.numero || n.chave)}</strong> · ${escapar(n.fornecedor)} · ${moeda(n.valor_informado ?? n.valor_estimado)}${n.valor_abatido ? ` · abatido ${moeda(n.valor_abatido)} do título ${n.abatido_titulo}` : ""}</div>`).join("")}</div>` : ""}
    </div>`;
}

/** Liga os botões do cartão (copiar, PDF, título) num container. */
function ligarCartao($c, obter) {
    $c.on("click", "[data-darf-copiar]", function () {
        const d = obter($(this));
        if ($(this).data("darf-copiar") === "pix") copiar(d.pix, "PIX copia e cola");
        else copiar(String(d.linha_digitavel || ""), "Linha digitável");
    });
    $c.on("click", "[data-darf-pdf]", function () { baixarPdf($(this).data("darf-pdf")); });
    $c.on("click", "[data-darf-titulo]", function () { abrirTitulo($(this).data("darf-titulo")); });
}

/** Detalhe de um DARF em janela ("Ver o DARF"). */
export async function verDarf(id) {
    const $m = janela(`DARF nº ${id}`, "DARF da CBS", "modal-lg");
    const r = await api_requisicao("GET", `/darf_cbs/${id}`);
    if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o DARF.")}</div>`); return; }
    $m.find(".modal-body").html(cartaoDarf(r.dados));
    ligarCartao($m, () => r.dados);
}

/** Acompanha o pedido até a Receita gerar (ou desistir em ~2 minutos: a rotina continua e o sino avisa). */
function acompanhar($m, id, segundos, aoConcluir) {
    let tentativas = 0;
    let atual = null;
    ligarCartao($m, () => atual);
    const passo = async () => {
        if (!document.body.contains($m[0])) return;
        tentativas += 1;
        // fetch direto: a conferência em segundo plano não mostra o carregamento da tela
        const r = await fetch(`${api_url}/darf_cbs/${id}/verificar`, { method: "POST", headers, body: "{}" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
        if (r && r.darf) {
            atual = r.darf;
            $m.find(".modal-body").html(cartaoDarf(atual));
            if (["GERADO", "ERRO"].includes(atual.situacao)) { aoConcluir(atual); return; }
        }
        if (tentativas >= 24) {
            $m.find(".modal-body").append('<p class="small text-muted mb-0">A Receita ainda não respondeu. Pode fechar: o Maestria ERP continua conferindo e avisa no sino quando o DARF ficar pronto.</p>');
            aoConcluir(atual);
            return;
        }
        setTimeout(passo, Math.min(Math.max(Number(segundos) || 3, 3), 15) * 1000);
    };
    setTimeout(passo, Math.min(Math.max(Number(segundos) || 3, 2), 10) * 1000);
}

/** Empresas do título (a matriz sugerida) e o aviso quando o título não pode ser criado. */
function camposTitulo(p) {
    if (p.teste) return '<div class="alert alert-warning small mb-2"><i class="fas fa-flask mr-1"></i>A credencial está no ambiente de testes da Receita: o DARF sai marcado "Teste", não vale para pagamento e não cria título.</div>';
    const empresas = (p.empresas || []).map((e) => `<option value="${e.filial}"${e.filial === p.filial ? " selected" : ""}>${escapar(`${String(e.filial).padStart(2, "0")} - ${e.nome}${e.matriz ? " (matriz)" : ""}`)}</option>`).join("");
    const problemas = (p.problemas_titulo || []).map((x) => `<li>${escapar(x)}</li>`).join("");
    return `<div class="custom-control custom-checkbox mb-1"><input type="checkbox" class="custom-control-input" id="darf_criar_titulo" ${p.titulo_possivel ? "checked" : "disabled"}>
        <label class="custom-control-label" for="darf_criar_titulo">Criar o título a pagar para a Receita Federal</label></div>
        ${p.titulo_possivel ? `<div class="form-group mb-2" id="darf_grupo_filial"><label for="darf_filial" class="small mb-0">Empresa do título</label><select id="darf_filial" class="form-control form-control-sm">${empresas}</select></div>`
            : `<div class="alert alert-light border small mb-2">O DARF será gerado sem título:<ul class="mb-0 pl-3">${problemas}</ul></div>`}`;
}

/** Bloqueios comuns antes da janela: permissão, credencial e filiais da raiz. Devolve true quando pode seguir. */
function podeGerar(p) {
    if (!p.possui_credencial) {
        Swal.fire({ icon: "info", title: "Falta a credencial da Receita", text: "O DARF usa a mesma credencial dos créditos de CBS/IBS (Créditos de CBS/IBS > Credencial).", confirmButtonColor: "#1e1d3f" });
        return false;
    }
    if (!p.todas_filiais) {
        Swal.fire({
            icon: "info", title: "O DARF vale para todas as empresas do CNPJ",
            html: `O DARF da CBS é da raiz ${escapar(raiz(p.base))} inteira. Só gera quem tem todas as empresas dela liberadas.<p class="small mt-2 mb-0">Faltam para você: ${escapar((p.filiais_faltando || []).map((f) => (f.nome ? `${f.filial} - ${f.nome}` : f)).join(", ") || "—")}. A liberação fica em Cadastros > Colaboradores > Liberação de filial.</p>`,
            confirmButtonColor: "#1e1d3f",
        });
        return false;
    }
    return true;
}

/** Pergunta se gera de novo (o DARF em aberto vira "Substituído"). Devolve { id, motivo } ou null. */
async function confirmarSubstituicao(aberto, rotulo) {
    const r = await Swal.fire({
        icon: "warning", title: "Já existe um DARF em aberto",
        html: `${escapar(rotulo)} já tem o DARF nº ${aberto.id}${aberto.vencimento ? `, para pagar até ${dataBr(aberto.vencimento)}` : ""}. Gerar de novo deixa o anterior "Substituído": o título dele é excluído se não foi pago e o abatimento nas notas é desfeito.`,
        input: "text", inputLabel: "Motivo de gerar de novo", inputAttributes: { maxlength: 255 },
        inputValidator: (v) => (String(v || "").trim().length < 5 ? "Informe o motivo (pelo menos 5 letras)." : undefined),
        showCancelButton: true, confirmButtonText: "Gerar de novo", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return r.isConfirmed ? { id: aberto.id, motivo: String(r.value).trim() } : null;
}

/** Envia o pedido e mostra o acompanhamento. Devolve o 409 de DARF em aberto para a janela perguntar. */
async function pedir(corpo, titulo, aoConcluir) {
    const r = await api_requisicao("POST", "/darf_cbs", corpo);
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.abertos && r.dados.abertos.length) return { abertos: r.dados.abertos };
        avisarErroApi(r, "Não foi possível pedir o DARF");
        return null;
    }
    trocarJanela(() => {
        const $m = janela(titulo, "DARF da CBS", "modal-lg");
        $m.find(".modal-body").html('<p class="text-muted mb-0"><span class="spinner-border spinner-border-sm mr-2"></span>Pedido enviado. A Receita está gerando o DARF…</p>');
        acompanhar($m, r.dados.id, r.dados.segundos, aoConcluir);
    });
    return { id: r.dados.id };
}

/** Débitos de CBS: "Gerar DARF" do saldo do período. aoConcluir(darf) depois de gerado. */
export async function gerarDarfPeriodo({ base: cnpjBase, periodo, aoConcluir = () => {} }) {
    if (negado("gerar_darf")) return;
    const r = await api_requisicao("GET", `/darf_cbs/previa?${new URLSearchParams({ base: cnpjBase, periodo })}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar o saldo do período"); return; }
    const p = r.dados;
    if (!podeGerar(p)) return;
    if (!(p.saldo > 0)) {
        Swal.fire({ icon: "info", title: "Sem saldo devedor", text: `Segundo a última busca na Receita, a apuração ${p.periodo} não tem saldo devedor de CBS. Busque os débitos de novo se houver documentos novos.`, confirmButtonColor: "#1e1d3f" });
        return;
    }
    const $m = janela(`Gerar DARF: apuração ${escapar(p.periodo)}`, `${escapar(p.nome)} · CNPJ ${escapar(raiz(p.base))}`, "modal-lg");
    $m.find(".modal-body").html(`
        <div class="d-flex flex-wrap mb-2" style="gap:.25rem">
            <span class="mr-3"><span class="text-muted">Apurado</span> <strong class="grid-numero">${moeda(p.apurado)}</strong></span>
            <span class="mr-3"><span class="text-muted">Extinto</span> <strong class="grid-numero">${moeda(p.extinto)}</strong></span>
            <span class="mr-3"><span class="text-muted">Saldo devedor</span> <strong class="grid-numero" style="font-size:1.1rem">${moeda(p.saldo)}</strong></span>
        </div>
        <p class="small text-muted">Valores segundo a última busca na Receita. A multa e os juros, se houver, são calculados pela Receita.</p>
        ${p.aberto ? `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle mr-1"></i>A apuração já tem o DARF nº ${p.aberto.id} em aberto${p.aberto.vencimento ? `, para pagar até ${dataBr(p.aberto.vencimento)}` : ""}. Gerar de novo pede o motivo e deixa o anterior "Substituído".</div>` : ""}
        ${p.pendencias ? `<div class="alert alert-warning small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>O período tem ${p.pendencias} documento${p.pendencias === 1 ? "" : "s"} pendente${p.pendencias === 1 ? "" : "s"} de conferência na tela (divergência ou sem consulta).
            <div class="custom-control custom-checkbox mt-1"><input type="checkbox" class="custom-control-input" id="darf_conferido"><label class="custom-control-label" for="darf_conferido">Conferi com o contador e quero gerar mesmo assim</label></div></div>` : ""}
        <div class="form-group mb-2"><label class="mb-1">Pagamento</label>
            <select id="darf_opcao" class="form-control" data-segmentos><option value="PAGAMENTO_TOTAL">Total (${moeda(p.saldo)})</option><option value="PAGAMENTO_PARCIAL">Parcial</option></select></div>
        <div class="form-group mb-2 d-none" id="darf_grupo_valor"><label for="darf_valor" class="obrigatorio mb-1">Valor do pagamento parcial (R$)</label>
            <input type="text" id="darf_valor" class="form-control" inputmode="decimal" placeholder="0,00"><small class="ajuda">Até ${moeda(p.saldo)}.</small></div>
        ${camposTitulo(p)}`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="darf_gerar"><i class="fas fa-file-invoice-dollar mr-1"></i>Gerar DARF</button>');
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    $m.on("change", "#darf_opcao", () => $m.find("#darf_grupo_valor").toggleClass("d-none", $m.find("#darf_opcao").val() !== "PAGAMENTO_PARCIAL"));
    $m.on("change", "#darf_criar_titulo", () => $m.find("#darf_grupo_filial").toggleClass("d-none", !$m.find("#darf_criar_titulo").is(":checked")));
    let substituir = p.aberto ? null : undefined;
    $m.on("click", "#darf_gerar", async () => {
        const opcao = $m.find("#darf_opcao").val();
        const valor = numero($m.find("#darf_valor").val());
        const faltam = [];
        if (opcao === "PAGAMENTO_PARCIAL" && !(valor > 0)) faltam.push("o valor do pagamento parcial");
        if (opcao === "PAGAMENTO_PARCIAL" && valor > p.saldo + 0.05) faltam.push(`um valor até ${moeda(p.saldo)}`);
        if (p.pendencias && !$m.find("#darf_conferido").is(":checked")) faltam.push('a confirmação "Conferi com o contador"');
        if (faltam.length) { Swal.fire({ icon: "warning", title: "Confira antes de gerar", html: `Falta ${faltam.join(", ")}.`, confirmButtonColor: "#1e1d3f" }); return; }
        if (p.aberto && !substituir) { substituir = await confirmarSubstituicao(p.aberto, `A apuração ${p.periodo}`); if (!substituir) return; }
        const corpo = {
            tipo: "CONTRIBUINTE", base: p.base, periodo, opcao, valor: opcao === "PAGAMENTO_PARCIAL" ? valor : undefined, conferido: $m.find("#darf_conferido").is(":checked"),
            criar_titulo: $m.find("#darf_criar_titulo").is(":checked"), filial: Number($m.find("#darf_filial").val()) || p.filial,
            ...(substituir ? { substituir_id: substituir.id, motivo: substituir.motivo } : {}),
        };
        $m.find("#darf_gerar").prop("disabled", true);
        const r2 = await pedir(corpo, `DARF da apuração ${p.periodo}`, aoConcluir);
        $m.find("#darf_gerar").prop("disabled", false);
        if (r2 && r2.abertos) { substituir = await confirmarSubstituicao(r2.abertos[0], `A apuração ${p.periodo}`); if (substituir) $m.find("#darf_gerar").trigger("click"); }
    });
}

/** Créditos de CBS/IBS: "Gerar DARF" das notas marcadas em "Aguardando o fornecedor". */
export async function gerarDarfNotas({ ids, aoConcluir = () => {} }) {
    if (negado("gerar_darf")) return;
    if (!ids.length) { toastr["info"]('Marque na grid as notas em "Aguardando o fornecedor".'); return; }
    const r = await api_requisicao("POST", "/darf_cbs/previa_notas", { ids });
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as notas"); return; }
    const p = r.dados;
    if (!podeGerar(p)) return;
    const notas = p.notas.filter((n) => n.aApropriar > 0 && n.chave);
    const fora = p.notas.length - notas.length;
    if (!notas.length) {
        Swal.fire({ icon: "info", title: "Nenhuma nota aguardando o fornecedor", text: 'O DARF das notas do fornecedor só vale para as notas com CBS "a apropriar" na Receita (situação "Aguardando o fornecedor").', confirmButtonColor: "#1e1d3f" });
        return;
    }
    if (notas.length > 99) { Swal.fire({ icon: "info", title: "Muitas notas", text: `A Receita aceita até 99 notas por DARF (foram marcadas ${notas.length}).`, confirmButtonColor: "#1e1d3f" }); return; }
    const abertos = notas.filter((n) => n.darf_aberto);
    const $m = janela("Gerar DARF das notas do fornecedor", `${escapar(p.nome)} · CNPJ ${escapar(raiz(p.base))}`, "modal-xl");
    const linha = (n) => `<tr data-id="${n.id}">
        <td><div class="grid-titulo">${escapar(n.numero)}</div><div class="grid-subtitulo">${escapar(n.fornecedor)} · ${dataBr(n.emissao)}${n.darf_aberto ? ` · <span class="text-warning">DARF nº ${n.darf_aberto.id} em aberto</span>` : ""}</div></td>
        <td class="text-right grid-numero">${moeda(n.aApropriar)}</td>
        <td class="text-right darf-parcial d-none"><input type="text" class="form-control form-control-sm text-right darf-valor-nota" inputmode="decimal" value="${decimal(n.aApropriar)}" aria-label="Valor da nota ${escapar(n.numero)}" style="max-width:8rem;margin-left:auto"></td>
        <td class="small">${n.titulos.length ? n.titulos.map((t) => `Título ${t.codigo} · ${dataBr(t.vencimento)} · saldo ${moeda(t.saldo)}`).join("<br>") : '<span class="text-muted">Sem título aberto</span>'}</td></tr>`;
    const total = () => notas.reduce((s, n) => s + ($m.find("#darf_opcao").val() === "PAGAMENTO_PARCIAL" ? numero($m.find(`tr[data-id="${n.id}"] .darf-valor-nota`).val()) : n.aApropriar), 0);
    $m.find(".modal-body").html(`
        ${fora ? `<div class="alert alert-light border small">${fora} nota${fora === 1 ? "" : "s"} marcada${fora === 1 ? "" : "s"} sem CBS aguardando o fornecedor ficou${fora === 1 ? "" : "aram"} de fora.</div>` : ""}
        <p class="small text-muted">Você paga a CBS que o fornecedor não recolheu, para liberar o crédito destas notas. O valor sai da última busca na Receita.</p>
        <div class="form-group mb-2"><label class="mb-1">Pagamento</label>
            <select id="darf_opcao" class="form-control" data-segmentos><option value="PAGAMENTO_TOTAL">Total de cada nota</option><option value="PAGAMENTO_PARCIAL">Parcial por nota</option></select></div>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Nota</th><th class="text-right">CBS a apropriar</th><th class="text-right darf-parcial d-none">Valor a pagar</th><th>Títulos abertos do fornecedor</th></tr></thead>
            <tbody>${notas.map(linha).join("")}</tbody></table></div>
        <div class="mb-2"><span class="text-muted">Total do DARF</span> <strong class="grid-numero" id="darf_total" style="font-size:1.1rem">${moeda(total())}</strong> <small class="ajuda">A Receita só gera com pelo menos R$ 10,00.</small></div>
        <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="darf_abater" checked>
            <label class="custom-control-label" for="darf_abater">Abater o valor nos títulos abertos do fornecedor (desconto, em ordem de vencimento)</label></div>
        ${camposTitulo(p)}`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="darf_gerar"><i class="fas fa-file-invoice-dollar mr-1"></i>Gerar DARF</button>');
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    const atualizarTotal = () => $m.find("#darf_total").text(moeda(total()));
    $m.on("change", "#darf_opcao", () => { $m.find(".darf-parcial").toggleClass("d-none", $m.find("#darf_opcao").val() !== "PAGAMENTO_PARCIAL"); atualizarTotal(); });
    $m.on("input", ".darf-valor-nota", atualizarTotal);
    $m.on("change", "#darf_criar_titulo", () => $m.find("#darf_grupo_filial").toggleClass("d-none", !$m.find("#darf_criar_titulo").is(":checked")));
    let substituir = null;
    $m.on("click", "#darf_gerar", async () => {
        const opcao = $m.find("#darf_opcao").val();
        const valores = Object.fromEntries(notas.map((n) => [n.id, numero($m.find(`tr[data-id="${n.id}"] .darf-valor-nota`).val())]));
        const faltam = [];
        if (opcao === "PAGAMENTO_PARCIAL") notas.forEach((n) => { if (!(valores[n.id] > 0) || valores[n.id] > n.aApropriar + 0.05) faltam.push(`o valor da nota ${n.numero} (até ${moeda(n.aApropriar)})`); });
        if (total() < 10) faltam.push("um total de pelo menos R$ 10,00");
        if (faltam.length) { Swal.fire({ icon: "warning", title: "Confira antes de gerar", html: `Falta ${faltam.map(escapar).join(", ")}.`, confirmButtonColor: "#1e1d3f" }); return; }
        if (abertos.length && !substituir) {
            substituir = await confirmarSubstituicao(abertos[0].darf_aberto, abertos.length === 1 ? `A nota ${abertos[0].numero}` : `${abertos.length} notas`);
            if (!substituir) return;
        }
        const corpo = {
            tipo: "ADQUIRENTE", ids: notas.map((n) => n.id), opcao, valores: opcao === "PAGAMENTO_PARCIAL" ? valores : undefined, abater: $m.find("#darf_abater").is(":checked"),
            criar_titulo: $m.find("#darf_criar_titulo").is(":checked"), filial: Number($m.find("#darf_filial").val()) || p.filial,
            ...(substituir ? { substituir_id: substituir.id, motivo: substituir.motivo } : {}),
        };
        $m.find("#darf_gerar").prop("disabled", true);
        const r2 = await pedir(corpo, "DARF das notas do fornecedor", aoConcluir);
        $m.find("#darf_gerar").prop("disabled", false);
        if (r2 && r2.abertos) { substituir = await confirmarSubstituicao(r2.abertos[0], "As notas"); if (substituir) $m.find("#darf_gerar").trigger("click"); }
    });
}

const SITUACOES = [["", "Todas"], ["ABERTOS", "Em aberto"], ["VENCIDO", "Vencidos"], ["PAGO", "Pagos segundo a Receita"], ["SUBSTITUIDO", "Substituídos"], ["ERRO", "Com erro"], ["SOLICITADO", "Aguardando a Receita"]];

/** Lista "DARFs" (tipo CONTRIBUINTE ou ADQUIRENTE), com filtros, ações e exportação. periodo "AAAA-MM" e chave opcionais. */
export function abrirDarfs({ tipo, periodo = "", chave = "", gerarDeNovo = null }) {
    const contribuinte = tipo === "CONTRIBUINTE";
    const $m = janela(contribuinte ? "DARFs do saldo do período" : "DARFs das notas do fornecedor", "DARF da CBS gerado pela Apuração Assistida da Receita");
    const filtros = `<div class="tela-filtros mb-2">
        ${contribuinte ? `<div class="form-group"><label for="darf_f_periodo">Período</label><input type="month" id="darf_f_periodo" class="form-control ac-filtro" value="${escapar(periodo)}"></div>` : ""}
        ${chave ? `<div class="form-group filtro-largo"><label>Nota</label><div class="form-control-plaintext small text-truncate">${escapar(chave)}</div></div>` : ""}
        <div class="form-group"><label for="darf_f_situacao">Situação</label><select id="darf_f_situacao" class="form-control ac-filtro">${SITUACOES.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
        <div class="form-group filtro-botoes"><div class="btn-group"><button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-export mr-1"></i> Exportar</button>
            <div class="dropdown-menu dropdown-menu-right">${[["xlsx", "fa-file-excel text-success", "Planilha Excel (XLSX)"], ["csv", "fa-file-csv text-secondary", "CSV"], ["pdf", "fa-file-pdf text-danger", "Relatório em PDF"]].map(([f, i, t]) => `<a class="dropdown-item darf-exportar" href="#" data-formato="${f}"><i class="fas ${i} mr-2"></i>${t}</a>`).join("")}</div></div></div>
    </div>`;
    const registros = new Map();
    const params = () => ({ tipo, ...(contribuinte && $m.find("#darf_f_periodo").val() ? { periodo: $m.find("#darf_f_periodo").val() } : {}), ...(chave ? { chave } : {}), ...($m.find("#darf_f_situacao").val() ? { situacao: $m.find("#darf_f_situacao").val() } : {}) });
    const desenhar = (d) => {
        registros.set(String(d.id), d);
        // Substituído, com erro ou vencido: não oferece copiar para pagar (o vencido se gera de novo)
        const pagavel = ["GERADO", "PAGO"].includes(d.situacao);
        const botao = (acao, icone, titulo) => `<button type="button" class="btn btn-sm btn-light border" data-darf-acao="${acao}" title="${titulo}" aria-label="${titulo}"><i class="fas ${icone}"></i></button>`;
        const menu = [
            botao("ver", "fa-eye", "Ver o DARF"),
            d.tem_pdf ? botao("pdf", "fa-file-pdf", "Baixar o PDF") : "",
            d.linha_digitavel && pagavel ? botao("linha", "fa-barcode", "Copiar a linha digitável") : "",
            d.pix && pagavel ? botao("pix", "fa-qrcode", "Copiar o PIX") : "",
            d.titulo && d.titulo.existe ? botao("titulo", "fa-file-invoice-dollar", "Abrir o título") : "",
            gerarDeNovo && ["GERADO", "VENCIDO", "ERRO"].includes(d.situacao) && !d.teste ? botao("denovo", "fa-redo", "Gerar de novo") : "",
        ].filter(Boolean).join("");
        const tituloPagar = d.titulo ? (d.titulo.existe ? `Título ${d.titulo.codigo}${d.titulo.pago ? ' <span class="badge badge-success">Baixado</span>' : ""}` : `<span class="text-muted">Título ${d.titulo.codigo} excluído</span>`) : '<span class="text-muted">Sem título</span>';
        return `<div class="border rounded p-2 mb-2 darf-item" data-darf="${d.id}" role="button" tabindex="0" style="cursor:pointer">
            <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
                <div><div class="grid-titulo">${contribuinte ? `Apuração ${escapar(d.periodo)}` : `${d.notas} nota${d.notas === 1 ? "" : "s"} do fornecedor`} <span class="text-muted small">nº ${d.id}</span></div>
                <div class="grid-subtitulo">${dataBr(d.solicitado_em)}${d.usuario ? ` · ${escapar(d.usuario)}` : ""}${d.opcao === "PAGAMENTO_PARCIAL" ? " · parcial" : ""}</div>
                ${infoReceita(d) ? `<div class="grid-subtitulo text-success">${infoReceita(d)}</div>` : ""}</div>
                <div>${selos(d)}</div>
            </div>
            <div class="d-flex flex-wrap justify-content-between align-items-center mt-1" style="gap:.5rem">
                <div class="d-flex flex-wrap align-items-center" style="gap:.25rem 1rem">
                    <span><span class="text-muted">Vencimento</span> ${d.vencimento ? dataBr(d.vencimento) : "—"}</span>
                    <span><span class="text-muted">Total</span> <strong class="grid-numero">${d.total ? moeda(d.total) : "—"}</strong></span>
                    <span>${tituloPagar}</span>
                </div>
                <div class="btn-group darf-botoes">${menu}</div>
            </div>
        </div>`;
    };
    let quantos = 0;
    const lista = listaPaginada({
        $m, url: "/darf_cbs", desenhar, filtros, params, vazio: "Nenhum DARF com estes filtros.",
        resumo: (d) => { quantos = Number(d.total) || 0; return `${quantos.toLocaleString("pt-BR")} DARF${quantos === 1 ? "" : "s"}`; },
    });
    const registro = (el) => registros.get(String($(el).closest("[data-darf]").data("darf")));
    $m.on("click", "[data-darf-acao]", function (e) {
        e.preventDefault();
        const d = registro(this);
        if (!d) return;
        const acao = $(this).data("darf-acao");
        if (acao === "ver") trocarJanela(() => verDarf(d.id));
        else if (acao === "pdf") baixarPdf(d.id);
        else if (acao === "linha") copiar(String(d.linha_digitavel), "Linha digitável");
        else if (acao === "pix") copiar(d.pix, "PIX copia e cola");
        else if (acao === "titulo") abrirTitulo(d.titulo.codigo);
        else if (acao === "denovo") trocarJanela(() => gerarDeNovo(d));
    });
    $m.on("click keydown", ".darf-item", function (e) {
        if ($(e.target).closest(".darf-botoes").length || (e.type === "keydown" && e.key !== "Enter")) return;
        const d = registro(this);
        if (d) trocarJanela(() => verDarf(d.id));
    });
    $m.on("click", ".darf-exportar", function (e) {
        e.preventDefault();
        if (negado("exportar_darf")) return;
        const formato = $(this).data("formato");
        const q = new URLSearchParams(params());
        abrirExportacao({ url: `${base()}/accounting/cbs_darf/exportar/${formato}?${q}`, formato, total: quantos, titulo: contribuinte ? "DARFs da CBS: saldo do período" : "DARFs da CBS: notas do fornecedor" });
    });
    return lista;
}
