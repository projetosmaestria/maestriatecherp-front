import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { criarEditorRateio } from "../../../financial/rateio/rateio.js";

/*
 * Janela "Ratear" do orçamento/pedido de compra (Mais ações da listagem, da prévia e do registro), como o Ratear da
 * consulta do SAX desktop: cada parcela é dividida entre planos financeiros, centros de custo e projetos, e todas têm
 * de fechar 100%. "Repetir em todas as parcelas" copia os percentuais da parcela aberta para as outras.
 * GET/PUT /orcamentos_compra/:id/rateios; sem a permissão 115.21, ou depois de faturado, a janela fica só leitura.
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

export async function abrirRateioCompra({ url, subtitulo = "", aoGravar = () => {} }) {
    const $m = janela("Ratear", subtitulo, "modal-xl");
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }

    const nome = d.tipo === "pedido" ? "pedido" : "orçamento";
    if (!d.parcelas.length) {
        $m.find(".modal-body").html(`<p class="text-muted mb-0">Este ${nome} não tem parcelas com valor. O rateio é feito por parcela.</p>`);
        return $m;
    }
    const bloqueado = !!d.bloqueio;
    const somenteLeitura = bloqueado || !d.pode_alterar;
    const aviso = !bloqueado && !d.pode_alterar ? d.aviso_permissao || "Você não tem permissão para ratear." : "";
    const varias = d.parcelas.length > 1;
    const parcelas = d.parcelas.map((p) => ({ ...p }));
    // Sem rateio: a primeira parcela já abre com o plano, o centro, o projeto e a atividade do cadastro pelo valor todo
    if (!d.rateado && !somenteLeitura) parcelas[0].linhas = [{ ...d.sugestao, valor: parcelas[0].valor, percentual: 100 }];

    $m.find(".modal-body").html(`
        ${bloqueado ? `<div class="alert alert-warning">${escapar(d.bloqueio)}</div>` : ""}
        ${aviso ? '<div class="alert alert-info">Somente consulta: você não tem a permissão para ratear.</div>' : ""}
        ${somenteLeitura ? "" : `<p class="ajuda mt-0">Divida o valor de cada parcela entre planos financeiros, centros de custo e projetos. Digite o valor ou o percentual: um calcula o outro.${varias ? " Todas as parcelas precisam fechar com o valor delas." : ""}</p>`}
        ${varias ? `<div class="form-row align-items-end mb-2">
            <div class="col-12 col-md-6"><div class="form-group mb-2"><label for="rateio_compra_parcela">Parcela</label><select id="rateio_compra_parcela" class="form-control"></select></div></div>
            ${somenteLeitura ? "" : '<div class="col-12 col-md-6"><div class="form-group mb-2"><button type="button" class="btn btn-outline-primary btn-block" id="rateio_compra_repetir"><i class="fas fa-clone mr-1"></i> Repetir em todas as parcelas</button></div></div>'}
        </div>` : ""}
        <div class="rateio-editor"></div>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">${somenteLeitura ? "Fechar" : "Cancelar"}</button>
        ${d.rateado && !bloqueado ? `<button type="button" class="btn btn-outline-danger rateio-remover" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-trash-alt mr-1"></i> Remover rateio</button>` : ""}
        ${bloqueado ? "" : `<button type="button" class="btn btn-primary rateio-salvar" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-save mr-1"></i> Salvar rateio</button>`}`);

    let atual = 0;
    let editor = null;
    const $parcela = $m.find("#rateio_compra_parcela");
    const soma = (p) => r2(p.linhas.reduce((s, l) => s + l.valor, 0));
    const situacao = (p) => (!p.linhas.length ? "sem rateio" : Math.abs(soma(p) - p.valor) < 0.005 ? "rateada" : "não fecha");
    function desenharLista() {
        $parcela.html(parcelas.map((p, i) => `<option value="${i}" ${i === atual ? "selected" : ""}>${p.parcela}ª · ${dataBr(p.vencimento)} · ${moeda(p.valor)} · ${situacao(p)}</option>`).join(""));
    }
    function abrir(i) {
        atual = i;
        editor = criarEditorRateio($m.find(".rateio-editor"), {
            total: parcelas[i].valor, linhas: parcelas[i].linhas, somenteLeitura,
            textos: { valor: varias ? "valor da parcela" : `valor do ${nome}`, vazio: "Sem rateio. Adicione linhas para ratear.", vazioLeitura: `Este ${nome} não foi rateado.` },
        });
        desenharLista();
    }
    const guardar = () => { parcelas[atual].linhas = editor.completas(); };
    const avisar = (html) => Swal.fire({ icon: "warning", title: "Confira o rateio", html });

    $m.on("change", "#rateio_compra_parcela", function () {
        const destino = Number(this.value);
        guardar();
        abrir(destino);
    });
    $m.on("click", "#rateio_compra_repetir", async () => {
        const pendencia = editor.quantidade() ? editor.pendencia() : "Adicione as linhas do rateio desta parcela antes de repetir.";
        if (pendencia) { avisar(escapar(pendencia).replace(/\n/g, "<br>")); return; }
        guardar();
        const modelo = parcelas[atual];
        const outras = parcelas.filter((p) => p !== modelo);
        if (outras.some((p) => p.linhas.length)) {
            const c = await Swal.fire({ icon: "question", title: "Substituir o rateio das outras parcelas?", text: `Todas ficam com os percentuais da ${modelo.parcela}ª parcela.`, showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Cancelar" });
            if (!c.isConfirmed) return;
        }
        // A última linha fecha 100% e leva a diferença dos centavos de cada parcela
        const ultima = modelo.linhas.length - 1;
        const outrasLinhas = r3(modelo.linhas.slice(0, -1).reduce((s, l) => s + l.percentual, 0));
        modelo.linhas[ultima].percentual = r3(100 - outrasLinhas);
        // Percentual digitado (60%) vale como está; valor digitado usa a proporção exata, sem o arredondamento do percentual
        const porPercentual = modelo.linhas.slice(0, -1).every((l) => r2((modelo.valor * l.percentual) / 100) === l.valor);
        outras.forEach((p) => {
            let acumulado = 0;
            p.linhas = modelo.linhas.map((l, i) => {
                const parte = porPercentual ? l.percentual / 100 : l.valor / modelo.valor;
                const valor = i === ultima ? r2(p.valor - acumulado) : r2(p.valor * parte);
                acumulado = r2(acumulado + valor);
                return { ...l, valor };
            });
        });
        desenharLista();
        toastr.success("Rateio repetido em todas as parcelas. Salve para gravar.", "Rateio");
    });

    async function gravar(corpo) {
        const $botoes = $m.find(".modal-footer button").prop("disabled", true);
        const r = await api_requisicao("PUT", url, { parcelas: corpo });
        $botoes.prop("disabled", false);
        if (!r.ok) { await avisarErroApi(r, "Não foi possível gravar o rateio"); return; }
        toastr.success((r.dados && r.dados.message) || "Rateio gravado.", "Rateio");
        $m.modal("hide");
        aoGravar();
    }
    $m.on("click", ".rateio-salvar", async (e) => {
        if (aviso) return; // o aviso "Acesso Negado" é mostrado pelo template (data-sem-permissao)
        e.preventDefault();
        guardar();
        desenharLista();
        const pendencia = editor.pendencia();
        if (pendencia) { avisar(`${varias ? `<b>${parcelas[atual].parcela}ª parcela</b><br>` : ""}${escapar(pendencia).replace(/\n/g, "<br>")}`); return; }
        const faltam = parcelas.filter((p) => situacao(p) !== "rateada");
        if (faltam.length) {
            avisar(varias
                ? `Falta ratear por inteiro: ${faltam.map((p) => `${p.parcela}ª`).join(", ")} parcela${faltam.length === 1 ? "" : "s"}.<br>Para usar os mesmos percentuais, abra uma parcela já rateada e clique em <b>Repetir em todas as parcelas</b>.`
                : "Adicione as linhas do rateio.");
            return;
        }
        await gravar(parcelas.map((p) => ({ parcela: p.parcela, linhas: p.linhas.map(({ plano, centro, projeto, atividade, valor, percentual }) => ({ plano, centro, projeto, atividade, valor, percentual })) })));
    });
    $m.on("click", ".rateio-remover", async () => {
        if (aviso) return;
        const c = await Swal.fire({ icon: "question", title: "Remover o rateio?", text: `O rateio de todas as parcelas deste ${nome} será apagado.`, showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
        if (c.isConfirmed) await gravar([]);
    });

    abrir(0);
    return $m;
}
