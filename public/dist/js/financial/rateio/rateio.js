import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, janela, consultar, falhou } from "../../helpers/acoes_registro.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto,
    configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../helpers/buscas/financeiro.js";

/*
 * Rateio de títulos (contas a pagar e a receber) por plano financeiro, centro de custo, projeto e atividade, como as
 * telas de rateio do SAX desktop (uFrmCadastroRateioPagar/Receber). A API (services/financeiro/rateio.js) confere tudo
 * de novo: soma igual ao valor do título, plano obrigatório, combinação sem repetir, título em aberto.
 *
 *   abrirRateio({ tipo: "P" | "R", codigo, subtitulo, aoGravar })   janela de Pagamentos e Recebimentos
 *       GET/PUT /contas_pagar|contas_receber/:id/rateios; sem a permissão (115.21 / 102.33) a janela fica só leitura e
 *       o "Salvar" mostra o aviso "Acesso Negado"; título baixado, parcial ou agrupado fica só leitura com o motivo.
 *   criarEditorRateio($alvo, { total, linhas, somenteLeitura, projetos })   editor (também no título novo da conciliação bancária)
 *       linhas: [{ plano, plano_nome | plano_texto, centro, centro_nome | centro_texto, projeto…, atividade…, valor, percentual? }]
 *       textos: { valor: "valor do título", vazio, vazioLeitura } troca os textos quando o rateio não é de um título (parcela do pedido de compra)
 *       .linhas() → [{ plano, centro, projeto, atividade, valor }]  .completas() → também os textos e o percentual, para reabrir o editor
 *       .total(v)  .pendencia() → texto do problema ou ""
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
/** "1.234,56", "1234,56" ou "1234.56" → número. */
const lerNumero = (texto) => {
    let t = String(texto ?? "").trim().replace(/\s|R\$|%/g, "");
    if (!t) return 0;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    const v = parseFloat(t);
    return Number.isFinite(v) ? v : 0;
};
const numeroBr = (v, casas) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const textoCodigo = (codigo, nome) => (Number(codigo) > 0 ? `${codigo}${nome ? ` - ${nome}` : ""}` : "");

let sequencia = 0;

/**
 * Editor das linhas do rateio dentro de $alvo. linhas: [{ plano, plano_nome, centro, centro_nome, projeto, projeto_nome,
 * atividade, atividade_nome, valor, percentual }]. projetos: false esconde projeto/atividade (cliente sem o módulo).
 */
export function criarEditorRateio($alvo, { total = 0, linhas = [], somenteLeitura = false, projetos = true, textos = {} } = {}) {
    const nomeValor = textos.valor || "valor do título";
    const semLinhas = somenteLeitura
        ? textos.vazioLeitura || "Este título não tem rateio: vale o plano financeiro e o centro de custo do título."
        : textos.vazio || "Sem rateio: vale o plano financeiro e o centro de custo do título. Adicione linhas para ratear.";
    const id = `rateio${++sequencia}`;
    let valorTotal = r2(total);
    const estado = linhas.map((l) => ({
        plano: Number(l.plano) || 0, plano_texto: l.plano_texto || textoCodigo(l.plano, l.plano_nome), centro: Number(l.centro) || 0, centro_texto: l.centro_texto || textoCodigo(l.centro, l.centro_nome),
        projeto: Number(l.projeto) || 0, projeto_texto: l.projeto_texto || textoCodigo(l.projeto, l.projeto_nome),
        atividade: Number(l.atividade) || 0, atividade_texto: l.atividade_texto || textoCodigo(l.atividade, l.atividade_nome),
        valor: r2(l.valor), percentual: l.percentual !== undefined ? r3(l.percentual) : (valorTotal ? r3((r2(l.valor) * 100) / valorTotal) : 0),
    }));
    const dis = somenteLeitura ? "disabled" : "";

    const campoBusca = (i, qual, rotulo, obrigatorio = false) => {
        const l = estado[i];
        const campo = `${id}_${qual}_${i}`;
        return `<div class="form-group mb-2">
            <label for="${campo}" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
            <div class="input-group">
                <input type="text" id="${campo}" class="form-control" readonly value="${escapar(l[`${qual}_texto`])}" placeholder="${somenteLeitura ? "" : "Clique em buscar"}">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-rateio-buscar="${qual}" data-linha="${i}" ${dis} title="Buscar ${rotulo.toLowerCase()}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div>
            </div>
        </div>`;
    };

    const linhaHtml = (l, i) => `
        <div class="border rounded p-2 mb-2 rateio-linha" data-linha="${i}">
            <div class="d-flex align-items-center justify-content-between mb-1">
                <strong class="small text-muted">Linha ${i + 1}</strong>
                ${somenteLeitura ? "" : `<button type="button" class="btn btn-sm btn-light border" data-rateio-tirar="${i}" title="Tirar a linha ${i + 1}" aria-label="Tirar a linha ${i + 1}"><i class="fas fa-times"></i></button>`}
            </div>
            <div class="form-row">
                <div class="col-12 ${projetos ? "col-md-6 col-xl-3" : "col-md-6"}">${campoBusca(i, "plano", "Plano financeiro", true)}</div>
                <div class="col-12 ${projetos ? "col-md-6 col-xl-3" : "col-md-6"}">${campoBusca(i, "centro", "Centro de custo")}</div>
                ${projetos ? `<div class="col-12 col-md-6 col-xl-3">${campoBusca(i, "projeto", "Projeto")}</div>
                <div class="col-12 col-md-6 col-xl-3">${campoBusca(i, "atividade", "Atividade do projeto")}</div>` : ""}
                <div class="col-6 col-md-3"><div class="form-group mb-1"><label for="${id}_valor_${i}" class="obrigatorio">Valor (R$)</label>
                    <input type="text" inputmode="decimal" id="${id}_valor_${i}" class="form-control text-right" data-rateio-valor="${i}" value="${numeroBr(l.valor, 2)}" ${dis}></div></div>
                <div class="col-6 col-md-3"><div class="form-group mb-1"><label for="${id}_perc_${i}">Percentual (%)</label>
                    <input type="text" inputmode="decimal" id="${id}_perc_${i}" class="form-control text-right" data-rateio-perc="${i}" value="${numeroBr(l.percentual, 3)}" ${dis}></div></div>
            </div>
        </div>`;

    const soma = () => r2(estado.reduce((s, l) => s + l.valor, 0));
    function totais() {
        const s = soma();
        const dif = r2(valorTotal - s);
        const fecha = Math.abs(dif) < 0.005;
        $alvo.find(`#${id}_totais`).html(`
            <div class="pd-indicador"><small>Soma do rateio</small><strong>${moeda(s)}</strong></div>
            <div class="pd-indicador"><small>${nomeValor.charAt(0).toUpperCase()}${nomeValor.slice(1)}</small><strong>${moeda(valorTotal)}</strong></div>
            <div class="pd-indicador"><small>Diferença</small><strong class="${fecha ? "text-success" : "text-danger"}">${fecha ? '<i class="fas fa-check-circle mr-1"></i>R$ 0,00' : `${dif > 0 ? "Faltam" : "Sobram"} ${moeda(Math.abs(dif))}`}</strong></div>`);
        $alvo.find(`#${id}_distribuir`).prop("disabled", somenteLeitura || fecha || !estado.length);
    }
    function desenhar() {
        $alvo.html(`
            <div id="${id}_linhas">${estado.length ? estado.map(linhaHtml).join("") : `<p class="text-muted">${semLinhas}</p>`}</div>
            ${somenteLeitura ? "" : `<div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                <button type="button" class="btn btn-outline-primary btn-sm" id="${id}_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar linha</button>
                <button type="button" class="btn btn-outline-secondary btn-sm" id="${id}_distribuir" title="Lança na última linha o que falta (ou tira o que sobra) para a soma fechar com o ${nomeValor}"><i class="fas fa-balance-scale mr-1"></i> Distribuir a diferença</button>
            </div>`}
            <div class="pd-indicadores" id="${id}_totais" ${somenteLeitura && !estado.length ? "hidden" : ""}></div>`);
        totais();
    }

    const buscas = {
        plano: () => ({ ...configBuscaPlanoFinanceiro(), texto: textoPlanoFinanceiro, valor: (r) => r.codigo }),
        centro: () => ({ ...configBuscaCentroCusto(), texto: textoCentroCusto, valor: (r) => r.codigo }),
        projeto: () => ({ ...configBuscaProjeto(), texto: textoProjeto, valor: (r) => r.id_projeto }),
        atividade: (l) => ({ ...configBuscaAtividade(l.projeto), texto: textoAtividade, valor: (r) => r.id_atividade }),
    };

    $alvo.off(".rateio");
    $alvo.on("click.rateio", "[data-rateio-buscar]", function () {
        const i = Number($(this).data("linha"));
        const qual = $(this).data("rateio-buscar");
        const l = estado[i];
        if (!l) return;
        if (qual === "atividade" && !l.projeto) return Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida dentro do projeto da linha." });
        const b = buscas[qual](l);
        const campo = `#${id}_${qual}_${i}`;
        abrirBusca({
            ...b,
            aoSelecionar: (r) => {
                l[qual] = Number(b.valor(r)) || 0;
                l[`${qual}_texto`] = b.texto(r);
                $alvo.find(campo).val(l[`${qual}_texto`]);
                // Trocar o projeto limpa a atividade (que é do projeto anterior)
                if (qual === "projeto") { l.atividade = 0; l.atividade_texto = ""; $alvo.find(`#${id}_atividade_${i}`).val(""); }
            },
            aoLimpar: () => {
                l[qual] = 0; l[`${qual}_texto`] = ""; $alvo.find(campo).val("");
                if (qual === "projeto") { l.atividade = 0; l.atividade_texto = ""; $alvo.find(`#${id}_atividade_${i}`).val(""); }
            },
            temValor: () => !!l[qual],
        });
        return undefined;
    });
    // Digitar o valor calcula o percentual e vice-versa (sobre o valor do título)
    $alvo.on("input.rateio", "[data-rateio-valor]", function () {
        const i = Number($(this).data("rateio-valor"));
        estado[i].valor = r2(lerNumero(this.value));
        estado[i].percentual = valorTotal ? r3((estado[i].valor * 100) / valorTotal) : 0;
        $alvo.find(`#${id}_perc_${i}`).val(numeroBr(estado[i].percentual, 3));
        totais();
    });
    $alvo.on("input.rateio", "[data-rateio-perc]", function () {
        const i = Number($(this).data("rateio-perc"));
        estado[i].percentual = r3(lerNumero(this.value));
        estado[i].valor = r2((valorTotal * estado[i].percentual) / 100);
        $alvo.find(`#${id}_valor_${i}`).val(numeroBr(estado[i].valor, 2));
        totais();
    });
    $alvo.on("blur.rateio", "[data-rateio-valor]", function () { this.value = numeroBr(estado[Number($(this).data("rateio-valor"))].valor, 2); });
    $alvo.on("blur.rateio", "[data-rateio-perc]", function () { this.value = numeroBr(estado[Number($(this).data("rateio-perc"))].percentual, 3); });
    $alvo.on("click.rateio", "[data-rateio-tirar]", function () {
        estado.splice(Number($(this).data("rateio-tirar")), 1);
        desenhar();
    });
    $alvo.on("click.rateio", `#${id}_adicionar`, () => {
        // A linha nova já vem com o que falta para fechar (quando falta)
        const falta = r2(valorTotal - soma());
        const valor = falta > 0 ? falta : 0;
        estado.push({ plano: 0, plano_texto: "", centro: 0, centro_texto: "", projeto: 0, projeto_texto: "", atividade: 0, atividade_texto: "", valor, percentual: valorTotal ? r3((valor * 100) / valorTotal) : 0 });
        desenhar();
        $alvo.find(`[data-rateio-buscar="plano"][data-linha="${estado.length - 1}"]`).trigger("focus");
    });
    $alvo.on("click.rateio", `#${id}_distribuir`, () => {
        if (!estado.length) return;
        const dif = r2(valorTotal - soma());
        const ultima = estado[estado.length - 1];
        if (r2(ultima.valor + dif) <= 0) {
            Swal.fire({ icon: "warning", title: "Não dá para distribuir", text: `A última linha ficaria com ${moeda(ultima.valor + dif)}. Ajuste os valores das linhas.` });
            return;
        }
        ultima.valor = r2(ultima.valor + dif);
        // A última linha fecha 100% (como o desktop)
        ultima.percentual = r3(100 - estado.slice(0, -1).reduce((s, l) => s + l.percentual, 0));
        desenhar();
    });

    desenhar();
    return {
        linhas: () => estado.map((l) => ({ plano: l.plano, centro: l.centro, projeto: l.projeto, atividade: l.atividade, valor: l.valor })),
        completas: () => estado.map((l) => ({ ...l })),
        quantidade: () => estado.length,
        total(v) { if (v !== undefined) { valorTotal = r2(v); estado.forEach((l) => { l.percentual = valorTotal ? r3((l.valor * 100) / valorTotal) : 0; }); desenhar(); } return valorTotal; },
        /** Texto com tudo o que impede gravar (vazio quando está tudo certo). Lista vazia não tem pendência (remove o rateio). */
        pendencia() {
            const erros = [];
            estado.forEach((l, i) => {
                if (!l.plano) erros.push(`Linha ${i + 1}: escolha o plano financeiro.`);
                if (!(l.valor > 0)) erros.push(`Linha ${i + 1}: informe um valor maior que zero.`);
            });
            const vistos = new Map();
            estado.forEach((l, i) => {
                const chave = [l.plano, l.centro, l.projeto, l.atividade].join("|");
                if (l.plano && vistos.has(chave)) erros.push(`Linhas ${vistos.get(chave) + 1} e ${i + 1} repetem plano, centro, projeto e atividade: junte numa linha só.`);
                else vistos.set(chave, i);
            });
            const dif = r2(valorTotal - soma());
            if (estado.length && Math.abs(dif) >= 0.005) erros.push(`A soma (${moeda(soma())}) tem de ser igual ao ${nomeValor} (${moeda(valorTotal)}): ${dif > 0 ? "faltam" : "sobram"} ${moeda(Math.abs(dif))}. Use "Distribuir a diferença" ou ajuste os valores.`);
            return erros.join("\n");
        },
    };
}

const ROTA = { P: "/contas_pagar", R: "/contas_receber" };

/** Janela "Ratear" de Pagamentos (tipo "P") e Recebimentos (tipo "R"). */
export async function abrirRateio({ tipo, codigo, subtitulo = "", aoGravar } = {}) {
    const url = `${ROTA[tipo]}/${encodeURIComponent(codigo)}/rateios`;
    const $m = janela("Ratear título", subtitulo, "modal-xl");
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }
    const bloqueado = !!d.bloqueio;
    const somenteLeitura = bloqueado || !d.pode_alterar;
    // Sem rateio: já abre com uma linha com o plano, centro, projeto e atividade do título pelo valor todo
    const iniciais = d.data.length ? d.data : (somenteLeitura ? [] : [{ ...d.titulo, valor: d.valor_titulo, percentual: 100 }]);
    $m.find(".modal-body").html(`
        ${bloqueado ? `<div class="alert alert-warning">${escapar(d.bloqueio)}</div>` : ""}
        ${!bloqueado && !d.pode_alterar ? '<div class="alert alert-info">Somente consulta: você não tem a permissão para ratear este título.</div>' : ""}
        <p class="ajuda mt-0">Divida o valor do título (${moeda(d.valor_titulo)}) entre planos financeiros, centros de custo e projetos. Digite o valor ou o percentual de cada linha: um calcula o outro. A soma tem de fechar com o valor do título; na baixa, o lançamento da conta é rateado do mesmo jeito.</p>
        <div class="rateio-editor"></div>`);
    const editor = criarEditorRateio($m.find(".rateio-editor"), { total: d.valor_titulo, linhas: iniciais, somenteLeitura });
    const aviso = !bloqueado && !d.pode_alterar ? d.aviso_permissao || "Você não tem permissão para ratear este título." : "";
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">${somenteLeitura ? "Fechar" : "Cancelar"}</button>
        ${d.data.length ? `<button type="button" class="btn btn-outline-danger rateio-remover" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-trash-alt mr-1"></i> Remover rateio</button>` : ""}
        <button type="button" class="btn btn-primary rateio-salvar" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-save mr-1"></i> Salvar rateio</button>`);

    async function gravar(linhas, mensagemOk) {
        const r = await api_requisicao("PUT", url, { linhas });
        if (!r.ok) { await avisarErroApi(r, "Não foi possível gravar o rateio"); return; }
        toastr.success((r.dados && r.dados.message) || mensagemOk, "Rateio");
        $m.modal("hide");
        if (typeof aoGravar === "function") aoGravar();
    }
    $m.on("click", ".rateio-salvar", async (e) => {
        if (aviso) return; // o aviso "Acesso Negado" é mostrado pelo template (data-sem-permissao)
        e.preventDefault();
        if (bloqueado) { Swal.fire({ icon: "info", title: "Rateio não pode ser alterado", text: d.bloqueio }); return; }
        const pendencia = editor.pendencia();
        if (pendencia) { Swal.fire({ icon: "warning", title: "Confira o rateio", html: escapar(pendencia).replace(/\n/g, "<br>") }); return; }
        await gravar(editor.linhas(), "Rateio gravado.");
    });
    $m.on("click", ".rateio-remover", async () => {
        if (aviso) return;
        if (bloqueado) { Swal.fire({ icon: "info", title: "Rateio não pode ser alterado", text: d.bloqueio }); return; }
        const c = await Swal.fire({ icon: "question", title: "Remover o rateio?", text: "O título volta a valer só pelo plano financeiro e pelo centro de custo dele.", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
        if (c.isConfirmed) await gravar([], "Rateio removido.");
    });
    return $m;
}
