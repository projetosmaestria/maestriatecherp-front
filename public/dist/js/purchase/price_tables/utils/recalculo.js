import { escapar, moeda, janela } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarTabelaPreco } from "../../../helpers/buscas/tabela_preco.js";

/*
 * Janela com a prévia (preço atual → novo) das três ações que gravam preços da tabela, como no menu do desktop
 * (TabPrecos.pas): copiar para outra tabela, atualizar pela tabela base e atualizar as dependentes. A conta e a gravação são da API
 * (POST /tabela_preco_cadastro/:id/recalculo/previa e /recalculo); nada é gravado antes do "Gravar preços".
 */

const LIMITE = 50;
const inteiro = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const pct = (v, casas = 2) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas })}%`;
const dataBr = (d) => (d ? String(d).split("-").reverse().join("/") : "");
const preco = (v) => (Number(v) ? (Number(v)).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 4 }) : '<span class="text-muted">sem preço</span>');

const TITULOS = {
    copiar: (t, d) => ["Copiar preços para outra tabela", `De <b>${escapar(t.descricao)}</b> para <b>${escapar(d.descricao)}</b>`],
    base: (t) => ["Atualizar os preços pela tabela base", `<b>${escapar(t.descricao)}</b>${t.tabela_base ? ` recebe os preços de <b>${escapar(t.tabela_base)}</b> com o reajuste do cadastro` : ""}`],
    dependentes: (t) => ["Atualizar as tabelas dependentes", `As tabelas que têm <b>${escapar(t.descricao)}</b> como base recebem os preços dela com o reajuste de cada uma`],
};

const FILTROS = [["", "Todos os que mudam"], ["aumentam", "Preço aumenta"], ["diminuem", "Preço diminui"], ["novos", "Entram na tabela"], ["mesmo_preco", "Mesmo preço, muda o resto"], ["impedidos", "Preço ficaria zerado"]];

function cartaoTabela(t) {
    const selos = [
        [t.mudam, "muda", "mudam", "primary"], [t.aumentam, "aumenta", "aumentam"], [t.diminuem, "diminui", "diminuem"],
        [t.novos, "entra na tabela", "entram na tabela"], [t.mesmo_preco, "mantém o preço", "mantêm o preço"],
        [t.iguais, "já está igual", "já estão iguais"], [t.sem_preco, "sem preço na origem (não muda)", "sem preço na origem (não mudam)"],
    ].filter(([n], i) => n || !i).map(([n, um, varios, cor = "light border"]) => `<span class="badge badge-${cor} mr-1 mb-1">${inteiro(n)} ${n === 1 ? um : varios}</span>`).join("");
    return `<div class="border rounded p-2 mb-2">
        <div class="mb-1"><b>${escapar(t.descricao)}</b>${t.reajuste ? ` <span class="grid-subtitulo">base ${escapar(t.reajuste)}</span>` : ""}${t.ativo === "N" ? ' <span class="badge badge-secondary">Inativa</span>' : ""}</div>${selos}
        ${t.ajusta_lucro ? '<div class="ajuda">Esta tabela ajusta pelo lucro bruto: a atualização muda só a margem. O preço só muda nos produtos que estão sem preço.</div>' : ""}
    </div>`;
}

function linhaPrevia(l, comTabela) {
    const notas = [];
    if (l.situacao === "novo") notas.push("entra na tabela");
    if (l.situacao === "impedido") notas.push('<span class="text-danger">o preço ficaria zerado ou negativo</span>');
    if (Math.abs(l.antes.lbv - l.depois.lbv) > 0.005) notas.push(l.situacao === "novo" ? `LBV ${pct(l.depois.lbv)}` : `LBV ${pct(l.antes.lbv)} → ${pct(l.depois.lbv)}`);
    if (Math.abs(l.antes.promocao - l.depois.promocao) > 1e-7 || (l.antes.validade || "") !== (l.depois.validade || "")) {
        const promocao = (x) => (x.promocao ? `${moeda(x.promocao)}${x.validade ? ` até ${dataBr(x.validade)}` : ""}` : "sem promoção");
        notas.push(`Promoção: ${promocao(l.antes)} → ${promocao(l.depois)}`);
    }
    if ((l.muda || []).includes("desconto")) notas.push("muda o desconto máximo");
    if (!notas.length && l.so_margem) notas.push("mudam outros dados da linha (margem, nível ou preço mínimo)");
    const cor = l.diferenca > 0 ? "text-success" : l.diferenca < 0 ? "text-danger" : "text-muted";
    const valor = l.so_margem ? "" : `${l.diferenca > 0 ? "+" : ""}${moeda(l.diferenca)}`;
    const variacao = !valor || l.variacao === null ? "" : `${l.variacao > 0 ? "+" : ""}${pct(l.variacao)}`;
    // Até o tablet a diferença vai abaixo do preço novo, sem a quarta coluna
    return `<tr>
        <td><div class="grid-titulo">${escapar(l.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(l.produto)}${l.referencia ? ` · Ref. ${escapar(l.referencia)}` : ""}${comTabela ? ` · ${escapar(l.tabela_nome)}` : ""}</div>${notas.length ? `<div class="grid-subtitulo">${notas.join(" · ")}</div>` : ""}</td>
        <td class="text-right grid-numero">${preco(l.antes.preco)}</td>
        <td class="text-right grid-numero"><b>${preco(l.depois.preco)}</b>${valor ? `<div class="grid-subtitulo d-lg-none ${cor}">${valor}</div>` : ""}</td>
        <td class="text-right grid-numero d-none d-lg-table-cell ${cor}">${valor || "—"}${variacao ? `<div class="grid-subtitulo">${variacao}</div>` : ""}</td>
    </tr>`;
}

const avisarAlteracao = (codigo) => document.dispatchEvent(new CustomEvent("tabela-preco-alterada", { detail: { codigo } }));

/**
 * Abre a prévia. t: tabela da ação; acao: "copiar" | "base" | "dependentes"; destino: tabela escolhida (copiar);
 * aoFechar: chamado quando a janela fecha (o cadastro volta para a listagem depois de salvar).
 */
export function abrirRecalculo(t, acao, { destino = null, aoFechar = null } = {}) {
    const [titulo, subtitulo] = TITULOS[acao](t, destino);
    const $m = janela(titulo, subtitulo);
    const url = `/tabela_preco_cadastro/${encodeURIComponent(t.codigo)}/recalculo`;
    let offset = 0;
    let pedidoAtual = 0;
    let dependentes = null;
    let seguinte = null;

    $m.find(".modal-body").html(`
        ${acao === "copiar" ? `<div class="mb-2">
            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input rc-opcao" id="rc_descontos" checked><label class="custom-control-label" for="rc_descontos">Copiar também os descontos máximos</label></div>
            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input rc-opcao" id="rc_niveis" checked><label class="custom-control-label" for="rc_niveis">Copiar também os níveis (LBV padrão)</label></div>
            <div class="ajuda">Preços, promoções e margens são sempre copiados. Nome, situação, códigos de integração e regras da tabela de destino não mudam.</div>
        </div>` : ""}
        <div class="rc-tabelas mb-2"></div>
        <div class="rc-avisos"></div>
        <div class="rc-resumo"></div>
        <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
            <input type="search" class="form-control rc-texto" style="flex:1 1 220px;max-width:340px" placeholder="Produto, referência ou código" autocomplete="off" aria-label="Buscar produto na prévia">
            <select class="form-control rc-filtro" style="flex:1 1 180px;max-width:240px" aria-label="Mostrar na prévia">${FILTROS.map(([v, x]) => `<option value="${v}">${x}</option>`).join("")}</select>
        </div>
        <div class="tela-resumo mb-2 rc-contagem" aria-live="polite"></div>
        <div class="rc-lista"></div>
        <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none rc-mais">Carregar mais</button></div>`);
    $m.find(".modal-footer").html(`${acao === "copiar" ? '<button type="button" class="btn btn-light border mr-auto rc-trocar">Trocar o destino</button>' : ""}
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary rc-gravar" disabled><i class="fas fa-save mr-1"></i>Gravar preços</button>`);

    const corpo = () => ({
        acao,
        ...(acao === "copiar" ? { destino: destino.codigo, descontos: $m.find("#rc_descontos").is(":checked"), niveis: $m.find("#rc_niveis").is(":checked") } : {}),
        ...(acao === "dependentes" && dependentes ? { tabelas: $m.find(".rc-dependente:checked").map((_, x) => $(x).val()).get() } : {}),
    });

    function desenharResumo(r) {
        if (acao === "dependentes" && !dependentes) {
            dependentes = r.tabelas;
            if (dependentes.length > 1) {
                $m.find(".rc-tabelas").html(`<div class="mb-1"><b>Tabelas a atualizar</b></div>${dependentes.map((d, i) => `<div class="custom-control custom-checkbox custom-control-inline">
                    <input type="checkbox" class="custom-control-input rc-opcao rc-dependente" id="rc_dep_${i}" value="${escapar(d.codigo)}" checked><label class="custom-control-label" for="rc_dep_${i}">${escapar(d.descricao)}</label></div>`).join("")}`);
            } else dependentes = null;
        }
        if (r.niveis && !r.niveis.origem) $m.find("#rc_niveis").prop({ checked: false, disabled: true }).next().text("Copiar também os níveis (a tabela de origem não tem níveis)");
        const avisos = [...r.avisos];
        if (r.impedidos) avisos.push(`${inteiro(r.impedidos)} produto(s) ficaria(m) com o preço zerado ou negativo. Corrija o reajuste sobre a base no cadastro da tabela para poder gravar.`);
        if (r.segundo_plano) avisos.push(`São mais de ${inteiro(r.limite_na_hora)} produtos: a gravação roda em segundo plano e o sino avisa quando terminar.`);
        if (r.dependentes_destino && r.dependentes_destino.length) avisos.push(`Dependem da tabela de destino: ${r.dependentes_destino.join(", ")}. Depois da cópia, atualize também essas tabelas.`);
        if (r.niveis && r.niveis.mudam) avisos.push("Os níveis da tabela de destino serão trocados pelos da origem.");
        $m.find(".rc-avisos").html(avisos.map((a) => `<div class="alert alert-warning py-2 mb-2">${escapar(a)}</div>`).join(""));
        $m.find(".rc-resumo").html(r.tabelas.map(cartaoTabela).join(""));
        const nada = !r.produtos && !(r.niveis && r.niveis.mudam);
        $m.find(".rc-gravar").prop("disabled", nada || r.impedidos > 0).html(`<i class="fas fa-save mr-1"></i>${r.produtos ? `Gravar preços (${inteiro(r.produtos)})` : r.niveis && r.niveis.mudam ? "Gravar níveis" : "Gravar preços"}`);
    }

    async function carregar(reiniciar) {
        const pedido = ++pedidoAtual;
        if (reiniciar) { offset = 0; $m.find(".rc-gravar").prop("disabled", true); $m.find(".rc-contagem").html('<span class="spinner-border spinner-border-sm mr-2"></span>Calculando…'); }
        const r = await api_requisicao("POST", `${url}/previa`, { ...corpo(), filtro: $m.find(".rc-filtro").val(), localizar: $m.find(".rc-texto").val(), offset, limit: LIMITE }, { silencioso: true });
        if (pedido !== pedidoAtual) return;
        if (!r.ok) {
            $m.find(".rc-contagem, .rc-lista, .rc-resumo").empty();
            $m.find(".rc-mais").addClass("d-none");
            $m.find(".rc-avisos").html(`<div class="alert alert-warning mb-2">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível montar a prévia agora. Tente novamente.")}</div>`);
            return;
        }
        const d = r.dados;
        desenharResumo(d.resumo);
        const linhas = d.data.map((l) => linhaPrevia(l, d.resumo.tabelas.length > 1));
        if (!offset) {
            const vazio = d.resumo.linhas ? "Nenhum produto com esse filtro." : "Os preços já estão iguais: nada a gravar.";
            $m.find(".rc-lista").html(linhas.length
                ? `<table class="table table-sm grid-padrao mb-0"><thead><tr><th>Produto</th><th class="text-right">Atual</th><th class="text-right">Novo</th><th class="text-right d-none d-lg-table-cell">Diferença</th></tr></thead><tbody>${linhas.join("")}</tbody></table>`
                : `<p class="text-muted mb-0">${vazio}</p>`);
        } else $m.find(".rc-lista tbody").append(linhas.join(""));
        offset += d.data.length;
        $m.find(".rc-contagem").text(d.total ? `Mostrando ${inteiro(offset)} de ${inteiro(d.total)} ${d.total === 1 ? "alteração" : "alterações"}` : "");
        $m.find(".rc-mais").toggleClass("d-none", offset >= d.total);
    }

    async function gravar() {
        const $b = $m.find(".rc-gravar");
        const texto = $b.html();
        $m.find("button, input, select").prop("disabled", true);
        $b.html('<span class="spinner-border spinner-border-sm mr-1"></span>Gravando…');
        const r = await api_requisicao("POST", url, corpo(), { silencioso: true });
        $m.find("button, input, select").prop("disabled", false);
        $b.html(texto);
        if (!r.ok) return avisarErroApi(r, "Não foi possível gravar os preços");
        const alvo = destino || t;
        const comDependentes = !r.dados.segundo_plano && acao === "copiar" && (r.dados.dependentes_destino || []).length;
        seguinte = async () => {
            avisarAlteracao(alvo.codigo);
            const resposta = await Swal.fire({
                icon: r.dados.segundo_plano ? "info" : "success", title: r.dados.segundo_plano ? "Gravando em segundo plano" : "Preços gravados",
                text: `${r.dados.message}${comDependentes ? ` Atualizar agora as tabelas que dependem de ${alvo.descricao}?` : ""}`,
                showCancelButton: !!comDependentes, confirmButtonText: comDependentes ? "Ver a prévia" : "Entendi", cancelButtonText: "Agora não",
            });
            if (comDependentes && resposta.isConfirmed) abrirRecalculo(alvo, "dependentes", { aoFechar });
            else if (aoFechar) aoFechar();
        };
        $m.modal("hide");
        return undefined;
    }

    let temporizador = null;
    $m.on("input", ".rc-texto", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregar(true), 350); });
    $m.on("change", ".rc-filtro, .rc-opcao", () => carregar(true));
    $m.on("click", ".rc-mais", () => carregar(false));
    $m.on("click", ".rc-gravar", gravar);
    $m.on("click", ".rc-trocar", () => { seguinte = () => copiarPara(t); $m.modal("hide"); });
    $m.on("hidden.bs.modal", () => { if (seguinte) seguinte(); else if (aoFechar) aoFechar(); });
    carregar(true);
}

/** "Copiar para": escolhe a tabela de destino (só as que não dependem de outra) e abre a prévia. */
export function copiarPara(t) {
    buscarTabelaPreco({
        titulo: `Copiar os preços de ${t.descricao || "esta tabela"} para…`,
        params: { sem_base: 1, excluir: t.codigo },
        aoSelecionar: (destino) => abrirRecalculo(t, "copiar", { destino }),
    });
}
