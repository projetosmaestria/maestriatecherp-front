import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, escapar } from "../../../helpers/acoes_registro.js";
import { campoBusca, ligarBuscas, valorCampo } from "../../../financial/issued_checks/utils/campos.js";

/*
 * Faturamento de pedido de compra (aba do desktop): uma linha por empresa com transação, série, plano e setor da compra
 * e, se marcado, os do pedido de venda. A janela carrega as transações/séries/setores da empresa
 * (GET /parametros_api/faturamento/:empresa); ao trocar a transação, plano e setor vêm os dela, como no desktop.
 * A API confere tudo de novo ao salvar.
 */

const codigoNome = (codigo, nome) => (codigo ? `${codigo} - ${nome || ""}` : "");
const opcoes = (lista, atual, vazio = "Escolha") => `<option value="">${vazio}</option>`
    + lista.map((i) => `<option value="${i.codigo}" ${Number(atual) === Number(i.codigo) ? "selected" : ""}>${escapar(codigoNome(i.codigo, i.nome))}</option>`).join("");

/** Garante a opção gravada mesmo que não esteja mais na lista (ex.: setor de outra empresa). */
const comAtual = (lista, codigo, nome) => (codigo && !lista.some((i) => Number(i.codigo) === Number(codigo)) ? [...lista, { codigo, nome: `${nome || ""} (gravado)` }] : lista);

const cacheEmpresa = new Map();
async function opcoesEmpresa(empresa) {
    if (!cacheEmpresa.has(empresa)) {
        const r = await api_requisicao("GET", `/parametros_api/faturamento/${empresa}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as transações da empresa"); return null; }
        cacheEmpresa.set(empresa, r.dados);
    }
    return cacheEmpresa.get(empresa);
}

function lado(rotulo, sufixo) {
    return `<fieldset class="border rounded p-3 mb-3" data-lado="${sufixo}">
        <legend class="w-auto px-2 h6 mb-0">${rotulo}</legend>
        <div class="form-row">
            <div class="form-group col-md-6"><label class="obrigatorio" for="ft_transacao${sufixo}">Transação</label><select id="ft_transacao${sufixo}" class="form-control"></select></div>
            <div class="form-group col-md-6"><label class="obrigatorio" for="ft_serie${sufixo}">Série</label><select id="ft_serie${sufixo}" class="form-control"></select></div>
        </div>
        <div class="form-row">
            <div class="col-md-6">${campoBusca(`ft_plano${sufixo}`, "Plano financeiro", { tipo: "plano", obrigatorio: true })}</div>
            <div class="form-group col-md-6"><label class="obrigatorio" for="ft_setor${sufixo}">Setor</label><select id="ft_setor${sufixo}" class="form-control"></select></div>
        </div>
    </fieldset>`;
}

/** Janela de uma linha. linha: a existente (editar) ou null (nova). usadas: empresas de outras linhas. */
function abrirJanela({ empresas, linha, usadas, aoConfirmar }) {
    const $m = janela(linha ? "Alterar faturamento da empresa" : "Adicionar empresa ao faturamento", "Pedidos de compra recebidos pela API", "modal-lg");
    const livres = empresas.filter((e) => !usadas.includes(Number(e.codigo)) || (linha && Number(e.codigo) === Number(linha.empresa)));
    $m.find(".modal-body").html(`
        <div class="form-group"><label class="obrigatorio" for="ft_empresa">Empresa</label>
            <select id="ft_empresa" class="form-control" ${linha ? "disabled" : ""}>${opcoes(livres, linha?.empresa)}</select></div>
        <div id="ft_campos" class="${linha ? "" : "d-none"}">
            ${lado("Pedido de compra", "")}
            <div class="custom-control custom-switch mb-3">
                <input type="checkbox" class="custom-control-input" id="ft_faturar_venda" ${linha?.faturar_venda ? "checked" : ""}>
                <label class="custom-control-label" for="ft_faturar_venda">Faturar também o pedido de venda</label>
            </div>
            <div id="ft_venda" class="${linha?.faturar_venda ? "" : "d-none"}">${lado("Pedido de venda", "_venda")}</div>
        </div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ft_confirmar"><i class="fas fa-check mr-1"></i> Confirmar</button>`);
    ligarBuscas($m);

    let ops = null;
    const definirPlano = (sufixo, codigo, nome) => {
        $m.find(`#ft_plano${sufixo}`).val(codigo || "");
        $m.find(`#ft_plano${sufixo}_texto`).val(codigoNome(codigo, nome));
    };
    const preencherSeries = (sufixo, serieAtual) => {
        const lista = sufixo ? ops.venda : ops.compra;
        const tr = lista.find((t) => Number(t.codigo) === Number($m.find(`#ft_transacao${sufixo}`).val()));
        const series = tr ? tr.series : [];
        $m.find(`#ft_serie${sufixo}`).html(opcoes(series, serieAtual ?? (series.length === 1 ? series[0].codigo : ""), series.length ? "Escolha" : "A transação não tem série liberada"));
        return tr;
    };
    const montarLado = (sufixo, atual) => {
        const lista = sufixo ? ops.venda : ops.compra;
        $m.find(`#ft_transacao${sufixo}`).html(opcoes(comAtual(lista, atual.transacao, atual.transacao_nome), atual.transacao,
            lista.length ? "Escolha" : `Nenhuma transação de ${sufixo ? "venda" : "compra"} ativa`));
        preencherSeries(sufixo, atual.serie);
        $m.find(`#ft_setor${sufixo}`).html(opcoes(comAtual(ops.setores, atual.setor, atual.setor_nome), atual.setor));
        definirPlano(sufixo, atual.plano, atual.plano_nome);
    };
    const carregar = async (empresa) => {
        $m.find("#ft_campos").addClass("d-none");
        if (!empresa) return;
        ops = await opcoesEmpresa(empresa);
        if (!ops) return;
        const l = linha || {};
        montarLado("", { transacao: l.transacao, transacao_nome: l.transacao_nome, serie: l.serie, setor: l.setor, setor_nome: l.setor_nome, plano: l.plano, plano_nome: l.plano_nome });
        montarLado("_venda", { transacao: l.transacao_venda, transacao_nome: l.transacao_venda_nome, serie: l.serie_venda, setor: l.setor_venda, setor_nome: l.setor_venda_nome, plano: l.plano_venda, plano_nome: l.plano_venda_nome });
        $m.find("#ft_campos").removeClass("d-none");
    };

    $m.on("change", "#ft_empresa", function () { carregar(Number($(this).val()) || 0); });
    for (const sufixo of ["", "_venda"]) {
        $m.on("change", `#ft_transacao${sufixo}`, () => {
            const tr = preencherSeries(sufixo);
            if (!tr) return;
            if (tr.plano) definirPlano(sufixo, tr.plano, tr.plano_nome);
            if (tr.setor && $m.find(`#ft_setor${sufixo} option[value="${tr.setor}"]`).length) $m.find(`#ft_setor${sufixo}`).val(String(tr.setor));
        });
    }
    $m.on("change", "#ft_faturar_venda", function () { $m.find("#ft_venda").toggleClass("d-none", !this.checked); });
    $m.on("change input", "select, input", function () { $(this).removeClass("is-invalid"); });

    $m.on("click", "#ft_confirmar", () => {
        const faltam = [];
        const ler = (sel, rotulo) => {
            const v = Number($m.find(sel).val()) || 0;
            $m.find(sel).toggleClass("is-invalid", !v);
            if (!v) faltam.push(rotulo);
            return v;
        };
        const lerPlano = (sufixo, rotulo) => {
            const v = valorCampo($m, `ft_plano${sufixo}`);
            $m.find(`#ft_plano${sufixo}_texto`).toggleClass("is-invalid", !v);
            if (!v) faltam.push(rotulo);
            return v;
        };
        const texto = (sel) => $m.find(`${sel} option:selected`).text().replace(/^\d+ - /, "");
        const empresa = ler("#ft_empresa", "empresa");
        if (!empresa || !ops) { toastr["warning"]("Escolha a empresa."); return; }
        const r = {
            empresa, empresa_nome: texto("#ft_empresa"),
            transacao: ler("#ft_transacao", "transação de compra"), transacao_nome: texto("#ft_transacao"),
            serie: ler("#ft_serie", "série de compra"), serie_nome: texto("#ft_serie"),
            plano: lerPlano("", "plano de compra"), plano_nome: $m.find("#ft_plano_texto").val().replace(/^\d+ - /, ""),
            setor: ler("#ft_setor", "setor de compra"), setor_nome: texto("#ft_setor"),
            faturar_venda: $m.find("#ft_faturar_venda").prop("checked"),
        };
        if (r.faturar_venda) {
            Object.assign(r, {
                transacao_venda: ler("#ft_transacao_venda", "transação de venda"), transacao_venda_nome: texto("#ft_transacao_venda"),
                serie_venda: ler("#ft_serie_venda", "série de venda"), serie_venda_nome: texto("#ft_serie_venda"),
                plano_venda: lerPlano("_venda", "plano de venda"), plano_venda_nome: $m.find("#ft_plano_venda_texto").val().replace(/^\d+ - /, ""),
                setor_venda: ler("#ft_setor_venda", "setor de venda"), setor_venda_nome: texto("#ft_setor_venda"),
            });
        }
        if (faltam.length) { toastr["warning"](`Preencha: ${faltam.join(", ")}.`); return; }
        $m.modal("hide");
        aoConfirmar(r);
    });
    if (linha) carregar(Number(linha.empresa));
}

export function criarFaturamento($alvo, { empresas, linhas: iniciais = [], editavel, aoMudar }) {
    let linhas = iniciais.map((l) => ({ ...l, empresa_nome: l.empresa_nome || (empresas.find((e) => Number(e.codigo) === Number(l.empresa)) || {}).nome || "" }));
    const desenhar = () => {
        const parte = (cod, nome) => (cod ? `<div>${escapar(codigoNome(cod, nome))}</div>` : "");
        const coluna = (l, s) => `${parte(l[`transacao${s}`], l[`transacao${s}_nome`])}<div class="grid-subtitulo">Série ${escapar(codigoNome(l[`serie${s}`], l[`serie${s}_nome`]))}</div>`
            + `<div class="grid-subtitulo">Plano ${escapar(codigoNome(l[`plano${s}`], l[`plano${s}_nome`]))} · Setor ${escapar(codigoNome(l[`setor${s}`], l[`setor${s}_nome`]))}</div>`;
        $alvo.html(linhas.length ? `<div class="table-responsive"><table class="table table-sm table-hover">
            <thead class="thead-light"><tr><th>Empresa</th><th>Pedido de compra</th><th>Pedido de venda</th><th></th></tr></thead>
            <tbody>${linhas.map((l, i) => `<tr>
                <td class="text-nowrap"><span class="grid-numero">${escapar(l.empresa)}</span> ${escapar(l.empresa_nome)}</td>
                <td>${coluna(l, "")}</td>
                <td>${l.faturar_venda ? coluna(l, "_venda") : '<span class="grid-subtitulo">Não fatura o pedido de venda</span>'}</td>
                <td class="text-right text-nowrap">${editavel ? `<button type="button" class="btn btn-sm btn-light border ft-editar" data-i="${i}" title="Alterar"><i class="fas fa-pen"></i></button>
                    <button type="button" class="btn btn-sm btn-light border text-danger ft-remover" data-i="${i}" title="Remover"><i class="fas fa-trash-alt"></i></button>` : ""}</td>
            </tr>`).join("")}</tbody></table></div>`
            : '<div class="text-muted border rounded p-3 text-center">Nenhuma empresa configurada: os pedidos de compra da API não são faturados automaticamente.</div>');
        aoMudar?.(linhas.length);
    };
    const usadas = (exceto) => linhas.filter((_, i) => i !== exceto).map((l) => Number(l.empresa));
    $alvo.on("click", ".ft-editar", function () {
        const i = Number($(this).data("i"));
        abrirJanela({ empresas, linha: linhas[i], usadas: usadas(i), aoConfirmar: (r) => { linhas[i] = r; desenhar(); } });
    });
    $alvo.on("click", ".ft-remover", async function () {
        const i = Number($(this).data("i"));
        const ok = await Swal.fire({ icon: "question", title: "Remover a empresa do faturamento?", text: `${linhas[i].empresa} - ${linhas[i].empresa_nome}`, showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Voltar" });
        if (ok.isConfirmed) { linhas.splice(i, 1); desenhar(); }
    });
    desenhar();
    return {
        adicionar: () => {
            if (usadas(-1).length >= empresas.length) { toastr["info"]("Todas as empresas já estão no faturamento."); return; }
            abrirJanela({ empresas, linha: null, usadas: usadas(-1), aoConfirmar: (r) => { linhas.push(r); desenhar(); } });
        },
        ler: () => linhas.map((l) => ({
            empresa: l.empresa, transacao: l.transacao, serie: l.serie, plano: l.plano, setor: l.setor, faturar_venda: !!l.faturar_venda,
            transacao_venda: l.transacao_venda, serie_venda: l.serie_venda, plano_venda: l.plano_venda, setor_venda: l.setor_venda,
        })),
    };
}
