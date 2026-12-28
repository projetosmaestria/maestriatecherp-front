import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Janela "Lançar o frete" de Documentos fiscais recebidos e de Conhecimentos de Transporte Qive: um ou vários CT-e da mesma empresa viram notas de frete
 * (api/docs/nota_entrada/04_documentos_recebidos.md). A API confere cada CT-e sem gravar (POST /dfe/documentos/cte/conferir)
 * e confere tudo de novo ao lançar (POST /dfe/documentos/cte/lancar). Os dados do lançamento valem para todos; o CT-e
 * com problema fica de fora e não impede os outros.
 */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const opcao = (v, t, sel) => `<option value="${escapar(v)}"${String(v) === String(sel) ? " selected" : ""}>${escapar(t)}</option>`;
const opcoesDe = (lista, sel, vazio) => opcao("", vazio, sel) + lista.map((x) => opcao(x.codigo, x.nome, sel)).join("");

const campo = (id, rotulo, controle, { obrigatorio = false, ajuda = "", classe = "col-12 col-md-6 col-xl-4" } = {}) => `
    <div class="${classe}"><div class="form-group mb-2">
        <label for="${id}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>${controle}
        ${ajuda ? `<small class="ajuda text-muted">${ajuda}</small>` : ""}
    </div></div>`;
const seletor = (id, html) => `<select class="form-control" id="${id}">${html}</select>`;

function formulario(o, dados) {
    return `<div class="row">
        ${campo("lc_transacao", "Transação", seletor("lc_transacao", opcoesDe(o.transacoes, dados.transacao, "Selecione")), { obrigatorio: true })}
        ${campo("lc_serie", "Série", seletor("lc_serie", ""), { obrigatorio: true, ajuda: "Série de terceiros, modelo 57" })}
        ${campo("lc_entrada", "Data de entrada", `<input type="date" class="form-control" id="lc_entrada" max="${escapar(o.hoje)}" value="${escapar(o.hoje)}">`, { obrigatorio: true })}
        ${campo("lc_plano", "Plano financeiro", seletor("lc_plano", opcoesDe(o.planos, dados.plano, "Selecione")))}
        ${campo("lc_tipo_pagamento", "Tipo de pagamento", seletor("lc_tipo_pagamento", opcoesDe(o.tipos_pagamento, "", "Selecione")))}
        ${campo("lc_vencimento", "Vencimento", `<input type="date" class="form-control" id="lc_vencimento" min="${escapar(o.hoje)}">`)}
        ${campo("lc_centro_custo", "Centro de custo", seletor("lc_centro_custo", opcoesDe(o.centros_custo, "", "Nenhum")))}
        ${campo("lc_cfop", "CFOP de entrada", `<input type="text" class="form-control" id="lc_cfop" inputmode="numeric" maxlength="5" list="lc_cfops" autocomplete="off" value="${escapar(o.cfop_padrao ? `1.${o.cfop_padrao}` : "")}" placeholder="Ex.: 1.353"><datalist id="lc_cfops"></datalist>`,
        { ajuda: "O primeiro dígito segue o CFOP de cada CT-e (dentro ou fora do estado)", classe: "col-12 col-md-6 col-xl-8" })}
    </div>
    <p class="small text-muted mb-2" id="lc_financeiro"></p>`;
}

const avisos = (classe, icone, textos) => textos.map((t) => `<div class="small ${classe} mt-1"><i class="fas ${icone} mr-1" aria-hidden="true"></i>${escapar(t)}</div>`).join("");

function cartao(d, confirmados) {
    const pronto = !d.erros.length;
    const falta = pronto && d.confirmar && !confirmados.has(d.id);
    const [cor, situacao] = !pronto ? ["secondary", "Fica de fora"] : falta ? ["warning", "A confirmar"] : ["success", "Será lançado"];
    const confirmar = pronto && d.confirmar ? `<div class="small mt-1"><i class="fas fa-exclamation-triangle text-warning mr-1" aria-hidden="true"></i>${escapar(d.confirmar)}
        <div class="custom-control custom-checkbox mt-1"><input type="checkbox" class="custom-control-input lc-confirmar" id="lc_conf_${d.id}" data-id="${d.id}" ${confirmados.has(d.id) ? "checked" : ""}>
        <label class="custom-control-label" for="lc_conf_${d.id}">Conferi e quero lançar este frete</label></div></div>` : "";
    return `<div class="border rounded p-2 mb-2">
        <div class="d-flex justify-content-between" style="gap:.5rem">
            <div style="min-width:0"><b>CT-e nº ${escapar(d.numero)}</b> · ${escapar(d.fornecedor ? `${d.fornecedor.codigo} - ${d.fornecedor.nome}` : d.emitente)}
                <div class="grid-subtitulo">${[d.emissao ? `Emitido em ${dataBr(d.emissao)}` : "", d.trajeto, d.cfop ? `CFOP ${d.cfop}` : "", Number(d.icms) ? `ICMS ${moeda(d.icms)}` : ""].filter(Boolean).map(escapar).join(" · ")}</div></div>
            <div class="text-right text-nowrap"><b>${moeda(d.valor)}</b><br><span class="badge badge-${cor}">${situacao}</span></div>
        </div>
        ${avisos("text-danger", "fa-times-circle", d.erros)}${avisos("text-muted", "fa-info-circle", d.avisos)}${confirmar}
        ${d.nota ? `<a class="small" href="${base()}/financial/billings/view/${d.nota}">Abrir a nota lançada</a>` : ""}
    </div>`;
}

function resultado($m, r) {
    const linhas = r.resultados.map((x) => `<div class="border rounded p-2 mb-2">
        <div class="d-flex justify-content-between" style="gap:.5rem">
            <div style="min-width:0"><i class="fas ${x.ok ? "fa-check text-success" : "fa-times text-danger"} mr-1" aria-hidden="true"></i><b>CT-e nº ${escapar(x.numero)}</b> · ${escapar(x.emitente)}
                <div class="grid-subtitulo">${escapar(x.mensagem)}</div>
                ${x.titulo ? `<div class="grid-subtitulo">Conta a pagar ${escapar(x.titulo.documento)}, vence em ${escapar(dataBr(x.titulo.vencimento))}</div>` : ""}
                ${x.referenciadas ? `<div class="grid-subtitulo">Ligado a ${plural(x.referenciadas, "nota transportada", "notas transportadas")}</div>` : ""}</div>
            ${x.ok ? `<div class="text-right text-nowrap"><b>${moeda(x.valor)}</b><br><a class="small" href="${base()}/financial/billings/view/${x.nota}">Abrir a nota</a></div>` : ""}
        </div></div>`).join("");
    const total = r.resultados.length;
    $m.find("#titulo_acao_registro").text(r.lancados === total ? (total === 1 ? "Frete lançado" : "Fretes lançados") : `${r.lancados} de ${total} CT-e lançados`);
    $m.find(".modal-body").html(linhas).scrollTop(0);
    $m.find("#lc_lancar, #lc_resumo").remove();
}

/**
 * Abre a janela para os CT-e (linhas da grid). aoConcluir() depois de fechar, quando algum foi lançado.
 * origem: de onde vêm os CT-e. Conhecimentos Qive usa { rota: "/cte_qive/lancar", corpo: { consulta } } e a chave como id
 * (44 dígitos: os ids são sempre texto aqui).
 */
export async function lancarCte(docs, aoConcluir = () => {}, origem = {}) {
    const rotaConferir = origem.rota ? `${origem.rota}/conferir` : "/dfe/documentos/cte/conferir";
    const rotaLancar = origem.rota || "/dfe/documentos/cte/lancar";
    const extra = origem.corpo || {};
    const ids = docs.map((d) => String(d.id));
    const primeira = await api_requisicao("POST", rotaConferir, { ...extra, ids, dados: {} });
    if (!primeira.ok) { avisarErroApi(primeira, "Não foi possível conferir o CT-e"); return; }

    let r = primeira.dados;
    let versao = 0;
    let enviando = false;
    let gravou = false;
    const o = r.opcoes;
    const confirmados = new Set();
    const acha = (codigo) => o.transacoes.find((t) => t.codigo === Number(codigo)) || null;
    const inicial = acha(r.transacao);

    const $m = janela(ids.length === 1 ? "Lançar o frete" : `Lançar o frete de ${ids.length} CT-e`, escapar(r.empresa_nome || ""));
    $m.find(".modal-footer").prepend('<span class="mr-auto small" id="lc_resumo" aria-live="polite"></span>')
        .append('<button type="button" class="btn btn-primary" id="lc_lancar"><i class="fas fa-check mr-1" aria-hidden="true"></i><span>Lançar</span></button>');
    $m.find(".modal-body").html(`${o.transacoes.length ? "" : '<div class="alert alert-warning small">A empresa não tem transação ativa de entrada de conhecimento de transporte (tipo H). Cadastre uma em Transações para lançar o frete.</div>'}
        ${formulario(o, { transacao: inicial ? inicial.codigo : "", plano: inicial ? inicial.plano || "" : "" })}<h6 class="mt-2 mb-2">Conhecimentos</h6><div id="lc_lista"></div>`);
    $m.on("hidden.bs.modal", () => { if (gravou) aoConcluir(); });

    const valor = (id) => $m.find(id).val() || "";
    const transacao = () => acha(valor("#lc_transacao"));
    const dados = () => ({
        transacao: valor("#lc_transacao"), serie: valor("#lc_serie"), plano: valor("#lc_plano"), centro_custo: valor("#lc_centro_custo"), tipo_pagamento: valor("#lc_tipo_pagamento"),
        entrada: valor("#lc_entrada"), vencimento: valor("#lc_vencimento"), cfop: valor("#lc_cfop"),
    });
    const prontos = () => r.documentos.filter((d) => !d.erros.length && (!d.confirmar || confirmados.has(String(d.id))));

    function rodape() {
        const lista = prontos();
        const faltaConfirmar = r.documentos.filter((d) => !d.erros.length && d.confirmar && !confirmados.has(String(d.id))).length;
        const fora = r.documentos.filter((d) => d.erros.length).length;
        $m.find("#lc_resumo").text([
            lista.length ? moeda(lista.reduce((s, d) => s + Number(d.valor), 0)) : "", fora ? `${fora} fica${fora > 1 ? "m" : ""} de fora` : "", faltaConfirmar ? `${faltaConfirmar} a confirmar` : "",
        ].filter(Boolean).join(" · "));
        $m.find("#lc_lancar").prop("disabled", enviando || !lista.length).find("span").text(lista.length > 1 ? `Lançar ${lista.length} CT-e` : "Lançar");
    }
    function desenharTransacao() {
        const t = transacao();
        const series = t ? t.series : [];
        $m.find("#lc_serie").html(opcoesDe(series.map((s) => ({ codigo: s.codigo, nome: s.nome || s.serie })), series.length === 1 ? series[0].codigo : "", t && !series.length ? "Transação sem série modelo 57 de terceiros" : "Selecione"));
        $m.find("#lc_cfops").html((t ? t.cfops : []).map((c) => `<option value="1.${escapar(c.cfop)}">${escapar(c.descricao)}</option>`).join(""));
        const gera = !!t && t.gera_financeiro;
        $m.find("label[for=lc_plano], label[for=lc_tipo_pagamento], label[for=lc_vencimento]").toggleClass("obrigatorio", gera);
        $m.find("#lc_tipo_pagamento, #lc_vencimento").prop("disabled", !!t && !gera);
        $m.find("#lc_financeiro").text(!t ? "" : gera ? "Cada CT-e gera uma conta a pagar de uma parcela para a transportadora." : "Esta transação não gera contas a pagar.");
    }
    const desenharLista = () => { $m.find("#lc_lista").html(r.documentos.map((d) => cartao({ ...d, id: String(d.id) }, confirmados)).join("")); rodape(); };

    async function conferir() {
        const pedido = ++versao;
        const nova = await api_requisicao("POST", rotaConferir, { ...extra, ids, dados: dados() });
        if (pedido !== versao || enviando || gravou) return;
        if (!nova.ok) { avisarErroApi(nova, "Não foi possível conferir o CT-e"); return; }
        r = nova.dados;
        desenharLista();
    }

    function pendencias() {
        const t = transacao();
        const falta = [];
        const exige = (id, nome) => { if (!valor(id)) falta.push([id, nome]); };
        exige("#lc_transacao", "Transação");
        exige("#lc_serie", "Série");
        exige("#lc_entrada", "Data de entrada");
        if (t && t.gera_financeiro) {
            exige("#lc_plano", "Plano financeiro");
            exige("#lc_tipo_pagamento", "Tipo de pagamento");
            exige("#lc_vencimento", "Vencimento");
        }
        return falta;
    }

    async function lancar() {
        if (enviando) return;
        const falta = pendencias();
        if (falta.length) {
            toastr.error(`Preencha: ${falta.map(([, nome]) => nome).join(", ")}`);
            $m.find(falta[0][0]).trigger("focus");
            return;
        }
        enviando = true;
        rodape();
        const envio = await api_requisicao("POST", rotaLancar, { ...extra, ids: prontos().map((d) => String(d.id)), dados: dados(), confirmados: [...confirmados] });
        enviando = false;
        if (!envio.ok) {
            rodape();
            const erros = (envio.dados && envio.dados.erros) || [];
            if (envio.status === 422 && erros.length) {
                Swal.fire({ icon: "warning", title: "Revise os dados do lançamento", html: `<ul class="text-left small mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
            } else avisarErroApi(envio, "Não foi possível lançar o frete");
            return;
        }
        gravou = envio.dados.lancados > 0;
        // Nada gravado: a janela continua aberta com os dados, mostrando o motivo de cada CT-e
        if (!gravou) {
            Swal.fire({ icon: "error", title: "Nenhum CT-e foi lançado", html: `<ul class="text-left small mb-0">${envio.dados.resultados.map((x) => `<li>CT-e nº ${escapar(x.numero)}: ${escapar(x.mensagem)}</li>`).join("")}</ul>`, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
            conferir();
            return;
        }
        resultado($m, envio.dados);
    }

    $m.on("change", "#lc_transacao", () => {
        const t = transacao();
        if (t && t.plano) $m.find("#lc_plano").val(String(t.plano));
        desenharTransacao();
        conferir();
    });
    $m.on("change", "#lc_cfop", conferir);
    $m.on("change", ".lc-confirmar", function () {
        const id = String($(this).attr("data-id"));
        if (this.checked) confirmados.add(id); else confirmados.delete(id);
        desenharLista();
        $m.find(`#lc_conf_${id}`).trigger("focus");
    });
    $m.on("click", "#lc_lancar", lancar);
    desenharTransacao();
    desenharLista();
}
