import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, escapar, moeda, dataBr, tabela, cartao } from "../../../helpers/acoes_registro.js";
import { API, periodo, lancamentos, listaPendencias, mostrarErro, baixar, resumoLotes } from "./acoes.js";

/*
 * Janela "Gerar arquivo": empresas e período, a conferência (que não grava nada) e a geração. Mudar qualquer campo
 * descarta a conferência, para o usuário nunca gerar algo diferente do que viu.
 */

const COR = "#1e1d3f";
const MAX_LINHAS = 100;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const formulario = (empresas, marcadas) => {
    const hoje = new Date();
    return `
        <div class="form-group"><label class="obrigatorio" id="gerar_empresas_rotulo">Empresas</label>
            <div class="border rounded px-3 py-2" id="gerar_empresas" role="group" aria-labelledby="gerar_empresas_rotulo" style="max-height:180px;overflow-y:auto">
                ${empresas.length > 1 ? '<div class="custom-control custom-checkbox border-bottom pb-1 mb-1"><input type="checkbox" class="custom-control-input" id="gerar_todas"><label class="custom-control-label" for="gerar_todas">Todas</label></div>' : ""}
                ${empresas.map((e) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input gerar-empresa" id="gerar_empresa_${escapar(e.valor)}" value="${escapar(e.valor)}"${marcadas.includes(String(e.valor)) ? " checked" : ""}><label class="custom-control-label" for="gerar_empresa_${escapar(e.valor)}">${escapar(e.texto)}</label></div>`).join("")}
            </div></div>
        <div class="form-row">
            <div class="form-group col-6"><label for="gerar_de" class="obrigatorio">Lançamentos de</label><input type="date" id="gerar_de" class="form-control" value="${iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1))}"></div>
            <div class="form-group col-6"><label for="gerar_ate" class="obrigatorio">Até</label><input type="date" id="gerar_ate" class="form-control" value="${iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0))}"></div>
        </div>
        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="gerar_por_dia"><label class="custom-control-label" for="gerar_por_dia">Um arquivo por dia</label></div>
        <div class="ajuda">Sem marcar, sai um arquivo por empresa com o período inteiro. Só entram lançamentos que ainda não foram exportados.</div>
        <div id="gerar_conferencia" class="mt-3" aria-live="polite"></div>`;
};

// Caixa neutra com o título na cor: o fundo forte do .alert esconde os links dos cadastros
const quadro = (cor, icone, titulo, html) => `<div class="border border-${cor} rounded p-2 mb-2"><div class="mb-1"><i class="fas ${icone} text-${cor} mr-1"></i><b>${titulo}</b></div><div class="small">${html}</div></div>`;

function blocoArquivo(a) {
    return `${cartao(`<div><div class="grid-titulo">${escapar(a.empresa_nome)}</div><div class="grid-subtitulo">${periodo(a)} · ${lancamentos(a.qtd_lancamentos)}</div></div><div class="grid-numero"><b>${moeda(a.total)}</b></div>`, "")}
        ${a.erros.length ? quadro("danger", "fa-times-circle", "Impede a geração", listaPendencias(a.erros)) : ""}
        ${a.avisos.length ? quadro("warning", "fa-exclamation-triangle", "Confira antes de gerar", listaPendencias(a.avisos)) : ""}`;
}

const conta = (c) => `<div>${escapar([c.cod_contabil, c.nome].filter(Boolean).join(" "))}</div><div class="grid-subtitulo">Cordilheira: ${c.codigo && !/^0+$/.test(c.codigo) ? escapar(c.codigo) : '<span class="text-danger">sem código</span>'}</div>`;
function blocoLancamentos(d) {
    const lista = d.lancamentos.slice(0, MAX_LINHAS);
    const linhas = lista.map((l) => `<tr><td class="grid-numero">${l.id}<div class="grid-subtitulo">${dataBr(l.data)}</div></td><td class="grid-quebra">${conta(l.conta_debito)}</td><td class="grid-quebra">${conta(l.conta_credito)}</td><td class="grid-quebra">${escapar(l.historico)}</td><td class="text-right text-nowrap grid-numero">${moeda(l.valor)}</td></tr>`);
    const cartoes = lista.map((l) => cartao(`<div><div class="grid-subtitulo">${l.id} · ${dataBr(l.data)}</div>${escapar(l.historico)}</div><div class="grid-numero"><b>${moeda(l.valor)}</b></div>`, `<div class="small"><b>D</b> ${conta(l.conta_debito)}<b>C</b> ${conta(l.conta_credito)}</div>`));
    return `<details class="mt-2"><summary>Ver os lançamentos${d.qtd_lancamentos > lista.length ? ` (os ${lista.length} primeiros de ${d.qtd_lancamentos.toLocaleString("pt-BR")})` : ""}</summary>
        <div class="d-none d-md-block mt-2">${tabela([["Número"], ["Conta a débito"], ["Conta a crédito"], ["Histórico"], ["Valor", true]], linhas, "")}</div><div class="d-md-none mt-2">${cartoes.join("")}</div></details>`;
}

function desenharConferencia(d) {
    const qtd = d.arquivos.length;
    const semMovimento = d.sem_movimento.length ? `<p class="small text-muted">Sem lançamentos pendentes: ${d.sem_movimento.map((e) => escapar(e.nome)).join(", ")}.</p>` : "";
    return `<h6 class="border-top pt-3">${qtd} ${qtd === 1 ? "arquivo" : "arquivos"}, ${lancamentos(d.qtd_lancamentos)}, ${moeda(d.total)}</h6>${semMovimento}${d.arquivos.map(blocoArquivo).join("")}${blocoLancamentos(d)}`;
}

/** Mostra o que foi gerado e oferece o arquivo. */
async function mostrarGerados(r) {
    const avisos = r.lotes.flatMap((l) => l.avisos || []);
    const d = await Swal.fire({
        icon: "success", title: r.lotes.length === 1 ? "Arquivo gerado" : "Arquivos gerados", width: 640, showCancelButton: true, confirmButtonColor: COR,
        confirmButtonText: r.lotes.length === 1 ? "Baixar arquivo" : "Baixar em ZIP", cancelButtonText: "Fechar",
        html: `<p>${escapar(r.message)}</p>${resumoLotes(r.lotes)}${avisos.length ? `<p class="small text-muted mt-2 mb-0">Os avisos da conferência continuam valendo.</p>` : ""}`,
    });
    if (d.isConfirmed) baixar(r.lotes.map((l) => l.lote));
}

export function abrirGerar({ empresas, filial, aoConcluir }) {
    const marcadas = filial ? [String(filial)] : empresas.length === 1 ? [String(empresas[0].valor)] : [];
    const $m = janela("Gerar arquivo", "Lançamentos contábeis para importar no Cordilheira", "modal-lg");
    $m.find(".modal-body").html(formulario(empresas, marcadas));
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-outline-primary" id="gerar_conferir">Conferir</button><button type="button" class="btn btn-primary" id="gerar_gravar" disabled title="Confira antes de gerar">Gerar</button>`);
    const $conferencia = $m.find("#gerar_conferencia");
    let conferido = null;
    let pedido = 0;

    const lerPedido = () => ({
        empresas: $m.find(".gerar-empresa:checked").toArray().map((e) => Number(e.value)),
        data_inicial: $m.find("#gerar_de").val(), data_final: $m.find("#gerar_ate").val(), um_por_dia: $m.find("#gerar_por_dia").is(":checked") ? "S" : "N",
    });
    const descartar = () => {
        pedido += 1;
        conferido = null;
        $conferencia.empty();
        $m.find("#gerar_gravar").prop("disabled", true).text("Gerar");
        $m.find("#gerar_conferir").prop("disabled", false);
    };
    const invalido = (corpo) => {
        const erros = { "#gerar_empresas": !corpo.empresas.length, "#gerar_de": !corpo.data_inicial, "#gerar_ate": !corpo.data_final || corpo.data_final < corpo.data_inicial };
        Object.entries(erros).forEach(([sel, ruim]) => $m.find(sel).toggleClass(sel === "#gerar_empresas" ? "border-danger" : "is-invalid", ruim));
        const textos = { "#gerar_empresas": "Escolha a empresa.", "#gerar_de": "Informe a data inicial.", "#gerar_ate": corpo.data_final ? "A data final é anterior à inicial." : "Informe a data final." };
        const faltam = Object.keys(erros).filter((sel) => erros[sel]);
        if (faltam.length) {
            $conferencia.html(`<div class="alert alert-danger mb-0">${faltam.map((sel) => textos[sel]).join("<br>")}</div>`);
            (faltam[0] === "#gerar_empresas" ? $m.find("#gerar_empresas input").first() : $m.find(faltam[0])).trigger("focus");
        }
        return faltam.length > 0;
    };

    $m.on("change", "#gerar_todas", function () { $m.find(".gerar-empresa").prop("checked", this.checked); });
    $m.on("change", ".gerar-empresa", () => $m.find("#gerar_todas").prop("checked", !$m.find(".gerar-empresa:not(:checked)").length));
    $m.on("input change", ".modal-body input", () => { $m.find(".is-invalid, .border-danger").removeClass("is-invalid border-danger"); descartar(); });

    $m.on("click", "#gerar_conferir", async function () {
        descartar();
        const corpo = lerPedido();
        if (invalido(corpo)) return;
        const meu = pedido;
        $(this).prop("disabled", true);
        $conferencia.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo os lançamentos…</div>');
        const r = await api_requisicao("POST", `${API}/previa`, corpo);
        if (meu !== pedido) return; // o usuário mudou o pedido enquanto a conferência rodava
        $(this).prop("disabled", false);
        if (!r.ok) {
            if (r.status === 422) { $conferencia.html(`<div class="alert alert-info mb-0">${escapar(r.mensagem)}</div>`); return; }
            $conferencia.empty();
            avisarErroApi(r, "Não foi possível conferir");
            return;
        }
        $conferencia.html(desenharConferencia(r.dados));
        conferido = r.dados.pode_gerar ? corpo : null;
        const qtd = r.dados.arquivos.length;
        $m.find("#gerar_gravar").prop("disabled", !conferido).attr("title", conferido ? "" : "Corrija o que impede a geração e confira de novo").text(qtd === 1 ? "Gerar arquivo" : `Gerar ${qtd} arquivos`);
        $conferencia.get(0).scrollIntoView({ block: "start", behavior: "smooth" });
    });

    $m.on("click", "#gerar_gravar", async function () {
        if (!conferido) return;
        const corpo = conferido;
        const $campos = $m.find("input, button").prop("disabled", true);
        const r = await api_requisicao("POST", `${API}/`, corpo);
        $campos.prop("disabled", false);
        if (!r.ok) { descartar(); await mostrarErro(r, "Nada foi gerado"); return; }
        $m.modal("hide");
        aoConcluir();
        mostrarGerados(r.dados);
    });
}
