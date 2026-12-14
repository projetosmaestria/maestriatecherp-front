import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarServico } from "../../../helpers/buscas/servico.js";
import { buscarConcorrente } from "../../../helpers/buscas/concorrente.js";
import { moedaBr } from "../utils/comum.js";

/*
 * Produtos, serviços e concorrentes da oportunidade, editados direto na lista.
 *   Produtos: preço pela tabela do cliente (senão a do colaborador; sem nenhuma, todas) e pela unidade com fator
 *             (POST /crm_oportunidade/precos, o mesmo serviço de preço de Vendas); desconto em % ou em R$.
 *   Serviços: valor do cadastro (o mesmo serviço de preço) e desconto.
 *   Concorrentes: busca compartilhada (com cadastro rápido) e o valor da proposta.
 * A API valida de novo (quantidade, unidade não fracionável, desconto maior que o valor, repetidos).
 */

const arred = (v, casas = 2) => Math.round((Number(v) || 0) * 10 ** casas) / 10 ** casas;
const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const qtdBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 5 });

export function criarItens({ leitura, aoMudar, contexto }) {
    let produtos = [];
    let servicos = [];
    let concorrentes = [];
    let tabelas = [];
    let tabelaPadrao = null;
    const dis = leitura ? "disabled" : "";

    /* ---------- totais ---------- */
    const brutoP = (p) => arred(num(p.quantidade) * num(p.valor_unitario));
    const totalP = (p) => arred(brutoP(p) - num(p.valor_desconto));
    const totalS = (s) => arred(num(s.valor_unitario) - num(s.valor_desconto));
    const totais = () => {
        const prod = arred(produtos.reduce((a, p) => a + totalP(p), 0));
        const serv = arred(servicos.reduce((a, s) => a + totalS(s), 0));
        return { produtos: prod, servicos: serv, total: arred(prod + serv) };
    };
    function desenharTotais() {
        const t = totais();
        $("#totais_form").html(`
            <div><small class="text-muted d-block">Produtos</small><strong class="grid-numero">${moedaBr(t.produtos)}</strong></div>
            <div><small class="text-muted d-block">Serviços</small><strong class="grid-numero">${moedaBr(t.servicos)}</strong></div>
            <div><small class="text-muted d-block">Total da oportunidade</small><strong class="grid-numero h5 mb-0">${moedaBr(t.total)}</strong></div>`);
        $("#tabela_concorrentes tbody tr").each(function (i) {
            $(this).find(".cc-diferenca").html(diferenca(concorrentes[i]));
        });
    }

    /* ---------- produtos ---------- */
    const opcoesTabela = (p) => {
        const lista = [...tabelas];
        if (p.tabela && !lista.some((t) => t.codigo === Number(p.tabela))) lista.push({ codigo: Number(p.tabela), descricao: p.tabela_nome || `Tabela ${p.tabela}` });
        return `<option value="">Sem tabela</option>${lista.map((t) => `<option value="${t.codigo}" ${t.codigo === Number(p.tabela) ? "selected" : ""}>${escapar(t.descricao)}</option>`).join("")}`;
    };
    const opcoesUnidade = (p) => {
        const lista = p.unidades && p.unidades.length ? p.unidades : [{ codigo: p.unidade, sigla: p.unidade_sigla || "", fator: p.fator || 1 }];
        return lista.map((u) => `<option value="${u.codigo}" ${Number(u.codigo) === Number(p.unidade) ? "selected" : ""}>${escapar(u.sigla || u.descricao || u.codigo)}${Number(u.fator) && Number(u.fator) !== 1 ? ` (×${qtdBr(u.fator)})` : ""}</option>`).join("");
    };
    const percentual = (desc, bruto) => (bruto ? arred((num(desc) / bruto) * 100, 2) : 0);

    function linhaProduto(p, i) {
        const pct = percentual(p.valor_desconto, brutoP(p));
        return `<tr data-i="${i}">
            <td class="grid-quebra item-nome"><div class="grid-titulo">${escapar(p.descricao || `Produto ${p.produto}`)}</div><div class="grid-subtitulo">Cód. ${escapar(p.produto)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}${p.sem_preco ? ' · <span class="text-warning">sem preço na tabela</span>' : ""}</div></td>
            <td data-rotulo="Tabela"><select class="form-control form-control-sm p-tabela" ${dis}>${opcoesTabela(p)}</select></td>
            <td data-rotulo="Unidade"><select class="form-control form-control-sm p-unidade" ${dis}>${opcoesUnidade(p)}</select></td>
            <td data-rotulo="Quantidade"><input type="number" class="form-control form-control-sm text-right p-quantidade" min="0" step="${p.fracionavel === "N" ? "1" : "any"}" value="${num(p.quantidade) || ""}" ${dis}></td>
            <td data-rotulo="Valor unit."><input type="number" class="form-control form-control-sm text-right p-valor" min="0" step="0.01" value="${num(p.valor_unitario)}" ${dis}></td>
            <td data-rotulo="Desc. %"><input type="number" class="form-control form-control-sm text-right p-pct" min="0" max="100" step="0.01" value="${pct || ""}" ${dis}></td>
            <td data-rotulo="Desc. R$"><input type="number" class="form-control form-control-sm text-right p-desc" min="0" step="0.01" value="${num(p.valor_desconto) || ""}" ${dis}></td>
            <td data-rotulo="Total" class="text-right text-nowrap grid-numero p-total">${moedaBr(totalP(p))}</td>
            <td class="text-right item-remover">${leitura ? "" : '<button type="button" class="btn btn-sm btn-link text-danger p-remover" title="Retirar o produto"><i class="fas fa-trash-alt"></i></button>'}</td>
        </tr>`;
    }
    function desenharProdutos() {
        $("#tabela_produtos tbody").html(produtos.map(linhaProduto).join(""));
        $("#tabela_produtos").toggleClass("d-none", !produtos.length);
        $("#produtos_vazio").toggleClass("d-none", produtos.length > 0);
        desenharTotais();
    }
    function atualizarLinhaProduto(i) {
        const $tr = $(`#tabela_produtos tbody tr[data-i="${i}"]`);
        $tr.find(".p-total").text(moedaBr(totalP(produtos[i])));
        desenharTotais();
    }

    /** Preço e unidades pelo serviço de preço da API (ao incluir e ao trocar a tabela ou a unidade). */
    async function precificar(lista) {
        const r = await api_requisicao("POST", "/crm_oportunidade/precos", {
            cliente: contexto().cliente || 0,
            produtos: lista.map((p) => ({ produto: p.produto, tabela: Number(p.tabela) || 0, unidade: Number(p.unidade) || 0 })),
        });
        if (!r.ok) {
            avisarErroApi(r, "Não foi possível buscar o preço");
            return false;
        }
        (r.dados.produtos || []).forEach((x, k) => {
            const p = lista[k];
            const u = (x.unidades || []).find((y) => y.codigo === x.unidade) || {};
            Object.assign(p, { unidades: x.unidades, unidade: x.unidade, unidade_sigla: u.sigla, fator: u.fator || 1, fracionavel: u.fracionavel || "S", valor_unitario: x.valor_unitario, sem_preco: x.sem_preco });
            // O desconto em % segue o novo preço
            if (p.pct_pedido) p.valor_desconto = arred(brutoP(p) * p.pct_pedido / 100);
        });
        return true;
    }

    function adicionarProduto() {
        buscarProduto({
            titulo: "Adicionar produto",
            aoSelecionar: async (r) => {
                const existente = produtos.findIndex((p) => Number(p.produto) === Number(r.codigo));
                if (existente >= 0) {
                    toastr["warning"]("Este produto já está na lista: altere a quantidade na linha dele.");
                    $(`#tabela_produtos tbody tr[data-i="${existente}"] .p-quantidade`).trigger("focus").trigger("select");
                    return;
                }
                const p = { produto: Number(r.codigo), descricao: String(r.descricao || "").trim(), referencia: r.num_original || "", tabela: tabelaPadrao, quantidade: 1, valor_unitario: 0, valor_desconto: 0 };
                if (!(await precificar([p]))) return;
                produtos.push(p);
                desenharProdutos();
                aoMudar();
                $(`#tabela_produtos tbody tr[data-i="${produtos.length - 1}"] .p-quantidade`).trigger("focus").trigger("select");
            },
        });
    }

    /* ---------- serviços ---------- */
    function linhaServico(s, i) {
        const pct = percentual(s.valor_desconto, num(s.valor_unitario));
        return `<tr data-i="${i}">
            <td class="grid-quebra item-nome"><div class="grid-titulo">${escapar(s.descricao || `Serviço ${s.servico}`)}</div><div class="grid-subtitulo">Cód. ${escapar(s.servico)}</div></td>
            <td data-rotulo="Valor"><input type="number" class="form-control form-control-sm text-right s-valor" min="0" step="0.01" value="${num(s.valor_unitario)}" ${dis}></td>
            <td data-rotulo="Desc. %"><input type="number" class="form-control form-control-sm text-right s-pct" min="0" max="100" step="0.01" value="${pct || ""}" ${dis}></td>
            <td data-rotulo="Desc. R$"><input type="number" class="form-control form-control-sm text-right s-desc" min="0" step="0.01" value="${num(s.valor_desconto) || ""}" ${dis}></td>
            <td data-rotulo="Total" class="text-right text-nowrap grid-numero s-total">${moedaBr(totalS(s))}</td>
            <td class="text-right item-remover">${leitura ? "" : '<button type="button" class="btn btn-sm btn-link text-danger s-remover" title="Retirar o serviço"><i class="fas fa-trash-alt"></i></button>'}</td>
        </tr>`;
    }
    function desenharServicos() {
        $("#tabela_servicos tbody").html(servicos.map(linhaServico).join(""));
        $("#tabela_servicos").toggleClass("d-none", !servicos.length);
        $("#servicos_vazio").toggleClass("d-none", servicos.length > 0);
        desenharTotais();
    }
    function adicionarServico() {
        buscarServico({
            titulo: "Adicionar serviço",
            aoSelecionar: async (r) => {
                if (servicos.some((s) => Number(s.servico) === Number(r.codigo))) {
                    toastr["warning"]("Este serviço já está na lista.");
                    return;
                }
                const s = { servico: Number(r.codigo), descricao: String(r.descricao || "").trim(), valor_unitario: 0, valor_desconto: 0 };
                const p = await api_requisicao("POST", "/crm_oportunidade/precos", { cliente: contexto().cliente || 0, servicos: [{ servico: s.servico }] });
                if (p.ok && p.dados.servicos && p.dados.servicos[0]) s.valor_unitario = p.dados.servicos[0].valor_unitario;
                servicos.push(s);
                desenharServicos();
                aoMudar();
                $(`#tabela_servicos tbody tr[data-i="${servicos.length - 1}"] .s-valor`).trigger("focus").trigger("select");
            },
        });
    }

    /* ---------- concorrentes ---------- */
    function diferenca(c) {
        if (!c || !num(c.valor_proposta)) return '<span class="grid-subtitulo">—</span>';
        const dif = arred(num(c.valor_proposta) - totais().total);
        return `<span class="grid-numero ${dif < 0 ? "text-danger" : "text-success"}">${dif > 0 ? "+" : ""}${moedaBr(dif)}</span>`;
    }
    function linhaConcorrente(c, i) {
        const local = [c.cidade, c.uf].filter(Boolean).join(" - ");
        return `<tr data-i="${i}">
            <td class="grid-quebra item-nome"><div class="grid-titulo">${escapar(c.descricao || `Concorrente ${c.concorrente}`)}</div><div class="grid-subtitulo">Cód. ${escapar(c.concorrente)}${local ? ` · ${escapar(local)}` : ""}${c.telefone ? ` · ${escapar(c.telefone)}` : ""}</div></td>
            <td data-rotulo="Proposta (R$)"><input type="number" class="form-control form-control-sm text-right c-valor" min="0" step="0.01" value="${num(c.valor_proposta) || ""}" placeholder="Sem proposta" ${dis}></td>
            <td data-rotulo="Diferença" class="text-right text-nowrap cc-diferenca">${diferenca(c)}</td>
            <td class="text-right item-remover">${leitura ? "" : '<button type="button" class="btn btn-sm btn-link text-danger c-remover" title="Retirar o concorrente"><i class="fas fa-trash-alt"></i></button>'}</td>
        </tr>`;
    }
    function desenharConcorrentes() {
        $("#tabela_concorrentes tbody").html(concorrentes.map(linhaConcorrente).join(""));
        $("#tabela_concorrentes").toggleClass("d-none", !concorrentes.length);
        $("#concorrentes_vazio").toggleClass("d-none", concorrentes.length > 0);
    }
    function adicionarConcorrente() {
        buscarConcorrente({
            titulo: "Adicionar concorrente",
            aoSelecionar: (r) => {
                if (concorrentes.some((c) => Number(c.concorrente) === Number(r.codigo))) {
                    toastr["warning"]("Este concorrente já está na lista.");
                    return;
                }
                concorrentes.push({ concorrente: Number(r.codigo), descricao: r.descricao, telefone: r.telefone || r.tel_comercial || "", cidade: r.cidade || "", uf: r.uf || "", valor_proposta: 0 });
                desenharConcorrentes();
                aoMudar();
                $(`#tabela_concorrentes tbody tr[data-i="${concorrentes.length - 1}"] .c-valor`).trigger("focus");
            },
        });
    }

    /* ---------- tabelas de preço ---------- */
    async function atualizarTabelas() {
        const { cliente, colaborador } = contexto();
        const r = await api_get("/crm_oportunidade/tabelas", { cliente: cliente || "", colaborador: colaborador || "" }).catch(() => null);
        if (!r) return;
        tabelas = r.tabelas || [];
        tabelaPadrao = r.padrao;
        const origem = { cliente: "do cliente", colaborador: "do colaborador", todas: "" }[r.origem] || "";
        $("#tabela_padrao").html(`<option value="">Sem tabela</option>${tabelas.map((t) => `<option value="${t.codigo}">${escapar(t.descricao)}</option>`).join("")}`)
            .val(tabelaPadrao ? String(tabelaPadrao) : "").attr("title", origem ? `Tabelas ${origem}` : "Todas as tabelas de preço");
        $("#tabela_produtos tbody tr").each(function () {
            const i = Number($(this).data("i"));
            $(this).find(".p-tabela").html(opcoesTabela(produtos[i]));
        });
    }

    /* ---------- eventos ---------- */
    if (!leitura) {
        $("#btn_add_produto").on("click", adicionarProduto);
        $("#btn_add_servico").on("click", adicionarServico);
        $("#btn_add_concorrente").on("click", adicionarConcorrente);
        $("#tabela_padrao").on("change", function () { tabelaPadrao = Number($(this).val()) || null; });

        const $p = $("#tabela_produtos tbody");
        const idx = (el) => Number($(el).closest("tr").data("i"));
        $p.on("change", ".p-tabela, .p-unidade", async function () {
            const p = produtos[idx(this)];
            p.tabela = Number($(this).closest("tr").find(".p-tabela").val()) || null;
            p.unidade = Number($(this).closest("tr").find(".p-unidade").val()) || p.unidade;
            p.pct_pedido = percentual(p.valor_desconto, brutoP(p));
            if (await precificar([p])) { delete p.pct_pedido; desenharProdutos(); aoMudar(); }
        });
        $p.on("input", ".p-quantidade, .p-valor", function () {
            const i = idx(this);
            const p = produtos[i];
            const pct = num($(this).closest("tr").find(".p-pct").val());
            p.quantidade = num($(this).closest("tr").find(".p-quantidade").val());
            p.valor_unitario = num($(this).closest("tr").find(".p-valor").val());
            // Com desconto em %, o valor do desconto acompanha
            if (pct) { p.valor_desconto = arred(brutoP(p) * pct / 100); $(this).closest("tr").find(".p-desc").val(p.valor_desconto || ""); }
            atualizarLinhaProduto(i);
            aoMudar();
        });
        $p.on("input", ".p-pct", function () {
            const i = idx(this);
            produtos[i].valor_desconto = arred(brutoP(produtos[i]) * num($(this).val()) / 100);
            $(this).closest("tr").find(".p-desc").val(produtos[i].valor_desconto || "");
            atualizarLinhaProduto(i);
            aoMudar();
        });
        $p.on("input", ".p-desc", function () {
            const i = idx(this);
            produtos[i].valor_desconto = num($(this).val());
            $(this).closest("tr").find(".p-pct").val(percentual(produtos[i].valor_desconto, brutoP(produtos[i])) || "");
            atualizarLinhaProduto(i);
            aoMudar();
        });
        $p.on("click", ".p-remover", function () { produtos.splice(idx(this), 1); desenharProdutos(); aoMudar(); });

        const $s = $("#tabela_servicos tbody");
        const atualizarServico = (el) => {
            const i = idx(el);
            $(el).closest("tr").find(".s-total").text(moedaBr(totalS(servicos[i])));
            desenharTotais();
            aoMudar();
        };
        $s.on("input", ".s-valor", function () {
            const s = servicos[idx(this)];
            const pct = num($(this).closest("tr").find(".s-pct").val());
            s.valor_unitario = num($(this).val());
            if (pct) { s.valor_desconto = arred(s.valor_unitario * pct / 100); $(this).closest("tr").find(".s-desc").val(s.valor_desconto || ""); }
            atualizarServico(this);
        });
        $s.on("input", ".s-pct", function () {
            const s = servicos[idx(this)];
            s.valor_desconto = arred(num(s.valor_unitario) * num($(this).val()) / 100);
            $(this).closest("tr").find(".s-desc").val(s.valor_desconto || "");
            atualizarServico(this);
        });
        $s.on("input", ".s-desc", function () {
            const s = servicos[idx(this)];
            s.valor_desconto = num($(this).val());
            $(this).closest("tr").find(".s-pct").val(percentual(s.valor_desconto, num(s.valor_unitario)) || "");
            atualizarServico(this);
        });
        $s.on("click", ".s-remover", function () { servicos.splice(idx(this), 1); desenharServicos(); aoMudar(); });

        const $c = $("#tabela_concorrentes tbody");
        $c.on("input", ".c-valor", function () {
            const c = concorrentes[idx(this)];
            c.valor_proposta = num($(this).val());
            $(this).closest("tr").find(".cc-diferenca").html(diferenca(c));
            aoMudar();
        });
        $c.on("click", ".c-remover", function () { concorrentes.splice(idx(this), 1); desenharConcorrentes(); aoMudar(); });
    }

    return {
        carregar(r) {
            produtos = (r.produtos || []).map((p) => ({ ...p }));
            servicos = (r.servicos || []).map((s) => ({ ...s }));
            concorrentes = (r.concorrentes || []).map((c) => ({ ...c }));
            desenharProdutos();
            desenharServicos();
            desenharConcorrentes();
            // As unidades de cada produto (para trocar na linha) vêm do serviço de preço, sem mudar o valor gravado
            if (!leitura && produtos.length) {
                api_requisicao("POST", "/crm_oportunidade/precos", { cliente: r.cliente || 0, produtos: produtos.map((p) => ({ produto: p.produto, tabela: p.tabela || 0, unidade: p.unidade })) })
                    .then((x) => {
                        if (!x.ok) return;
                        (x.dados.produtos || []).forEach((y, k) => { produtos[k].unidades = y.unidades; });
                        $("#tabela_produtos tbody tr").each(function () { const i = Number($(this).data("i")); $(this).find(".p-unidade").html(opcoesUnidade(produtos[i])); });
                    });
            }
        },
        iniciarVazio() { desenharProdutos(); desenharServicos(); desenharConcorrentes(); },
        atualizarTabelas,
        totais,
        /** Pendências para a mensagem única de validação. */
        pendencias() {
            const lista = [];
            produtos.forEach((p, i) => {
                const nome = `Produto ${p.descricao || p.produto}`;
                const $tr = $(`#tabela_produtos tbody tr[data-i="${i}"]`);
                if (!(num(p.quantidade) > 0)) lista.push({ campo: $tr.find(".p-quantidade"), texto: `${nome}: informe a quantidade` });
                else if (p.fracionavel === "N" && !Number.isInteger(num(p.quantidade))) lista.push({ campo: $tr.find(".p-quantidade"), texto: `${nome}: a unidade ${p.unidade_sigla || ""} não aceita quantidade fracionada` });
                if (num(p.valor_desconto) > brutoP(p)) lista.push({ campo: $tr.find(".p-desc"), texto: `${nome}: o desconto é maior que o valor` });
                else if (!(totalP(p) > 0)) lista.push({ campo: $tr.find(".p-valor"), texto: `${nome}: informe o valor` });
            });
            servicos.forEach((s, i) => {
                const $tr = $(`#tabela_servicos tbody tr[data-i="${i}"]`);
                if (num(s.valor_desconto) > num(s.valor_unitario)) lista.push({ campo: $tr.find(".s-desc"), texto: `Serviço ${s.descricao || s.servico}: o desconto é maior que o valor` });
                else if (!(totalS(s) > 0)) lista.push({ campo: $tr.find(".s-valor"), texto: `Serviço ${s.descricao || s.servico}: informe o valor` });
            });
            return lista;
        },
        coletar() {
            return {
                produtos: produtos.map((p) => ({ produto: p.produto, tabela: Number(p.tabela) || 0, unidade: Number(p.unidade) || 0, quantidade: num(p.quantidade), valor_unitario: num(p.valor_unitario), valor_desconto: arred(num(p.valor_desconto)) })),
                servicos: servicos.map((s) => ({ servico: s.servico, valor_unitario: num(s.valor_unitario), valor_desconto: arred(num(s.valor_desconto)) })),
                concorrentes: concorrentes.map((c) => ({ concorrente: c.concorrente, valor_proposta: num(c.valor_proposta) })),
            };
        },
    };
}
