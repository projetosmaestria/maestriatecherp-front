import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { base, escapar, moeda, qtd } from "../../../helpers/acoes_registro.js";
import { arred, lerNumero, numeroBr } from "../form/numeros.js";

/*
 * Conferência e geração dos CT-e do lote. Cada CT-e é uma linha, com o frete e o CFOP editáveis e o que impede a geração. A
 * geração grava um por vez (POST /consulta_cte/cadastro/lote/gerar), com o resultado na própria linha; dá para parar entre um e
 * outro. Repetir depois de uma falha é seguro: a API recusa a nota que já está num CT-e.
 */
const FALHAS_SEGUIDAS = 3;

export function criarConferencia({ aoMudar }) {
    let itens = [];
    let recusadas = [];
    let config = null;
    let vencida = false;
    let rodando = false;
    let parar = false;
    window.addEventListener("beforeunload", (e) => { if (rodando) { e.preventDefault(); e.returnValue = ""; } });

    const pronto = (x) => x.incluir && !x.feito && !x.pendencias.length && x.frete > 0 && Boolean(x.cfop);
    const prontos = () => (vencida ? [] : itens.filter(pronto));
    const gerados = () => itens.filter((x) => x.feito);
    const linhaDe = (id) => $(`#lista_conferencia .cte-lote-item[data-id="${id}"]`);
    const nomeParte = (p) => (p ? `${p.nome}${p.cidade ? ` (${p.cidade}/${p.uf})` : ""}` : "sem cadastro");
    const quantidades = (c) => c.itens.map((i) => `${qtd(i.quantidade, 4)} ${i.unidade || i.unidade_original || ""}`).join(", ");
    const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

    /** Avisos iguais em todos os CT-e aparecem uma vez só, no alto. */
    const comuns = () => (itens.length > 1 ? itens.filter((x) => !x.pendencias.length).map((x) => x.avisos).reduce((a, b) => a.filter((t) => b.includes(t))) : []);

    function situacao(x) {
        if (x.feito) {
            return `<span class="badge badge-success">CT-e ${x.feito.numero} gerado</span> <a href="${base()}/general/cte_consultation/view/${x.feito.codigo}" target="_blank" rel="noopener" class="small ml-1">Abrir</a>`;
        }
        if (x.gerando) return '<span class="text-muted small"><i class="fas fa-spinner fa-spin mr-1"></i>Gerando…</span>';
        const lista = (textos, cor) => (textos.length ? `<ul class="small text-${cor}">${textos.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : "");
        if (x.erro) return lista(x.erro, "danger");
        const falta = [x.frete > 0 ? "" : "Digite o frete.", x.cfop || !x.cfops.length ? "" : "Escolha o CFOP."].filter(Boolean);
        const impede = [...x.pendencias, ...(x.pendencias.length ? [] : falta)];
        const repetidos = comuns();
        return `${impede.length ? "" : `<span class="badge badge-${x.incluir ? "success" : "secondary"}">${x.incluir ? "Pronto" : "Não gerar"}</span>`}${lista(impede, "danger")}${lista(x.avisos.filter((t) => !repetidos.includes(t)), "muted")}`;
    }

    function linha(x) {
        const travado = Boolean(x.feito) || rodando || vencida;
        const notas = x.notas.map((n) => n.numero).join(", ");
        return `<div class="cte-lote-item ${x.incluir ? "" : "fora"}" data-id="${x.id}"><div class="row">
            <div class="col-12 col-xl-5 mb-2 mb-xl-0 d-flex">
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input item-incluir" id="incluir_${x.id}" ${x.incluir ? "checked" : ""} ${travado || x.pendencias.length ? "disabled" : ""}>
                    <label class="custom-control-label" for="incluir_${x.id}"><span class="sr-only">Gerar o CT-e da nota ${escapar(notas)}</span></label></div>
                <div style="min-width:0"><div class="grid-titulo">${x.notas.length > 1 ? "Notas" : "Nota"} ${escapar(notas)} · ${escapar(x.destinatario ? x.destinatario.nome : "sem destinatário no cadastro")}</div>
                    <div class="grid-subtitulo">${escapar(`${nomeParte(x.remetente)} → ${x.destinatario ? `${x.destinatario.cidade}/${x.destinatario.uf}` : "?"}`)}</div>
                    <div class="grid-subtitulo">Carga ${moeda(x.carga.valor)} · ${escapar(quantidades(x.carga))} · ${escapar(x.carga.produto)}</div>
                    <div class="grid-subtitulo">Paga: ${escapar(x.tomador.nome ? `${x.tomador.papel_nome} (${x.tomador.nome})` : "a definir")}${x.parcelas ? ` · ${plural(x.parcelas, "parcela", "parcelas")}` : ""}</div></div>
            </div>
            <div class="col-6 col-md-3 col-xl-2"><label class="small mb-1" for="cfop_${x.id}">CFOP</label>
                <select class="custom-select custom-select-sm item-cfop" id="cfop_${x.id}" ${travado || !x.cfops.length ? "disabled" : ""}>${x.cfop ? "" : `<option value="">${x.cfops.length ? "Escolha" : "Nenhum"}</option>`}
                ${x.cfops.map((c) => `<option value="${escapar(c.codigo)}" ${c.codigo === x.cfop ? "selected" : ""}>${escapar(`${c.codigo} - ${c.descricao}`)}</option>`).join("")}</select></div>
            <div class="col-6 col-md-3 col-xl-2"><label class="small mb-1" for="frete_${x.id}">Frete (R$)</label>
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-right item-frete" id="frete_${x.id}" value="${x.frete ? numeroBr(x.frete) : ""}" ${travado ? "disabled" : ""}></div>
            <div class="col-12 col-md-6 col-xl-3 mt-2 mt-md-0 item-situacao">${situacao(x)}</div>
        </div></div>`;
    }

    function resumo() {
        const lista = prontos();
        const feitos = gerados();
        const soma = arred((feitos.length && !lista.length ? feitos : lista).reduce((s, x) => s + x.frete, 0));
        const fora = itens.length - lista.length - feitos.length;
        $("#resumo_conferencia").html([
            feitos.length ? `<b>${plural(feitos.length, "CT-e gerado", "CT-e gerados")}</b>` : "",
            !vencida && (lista.length || !feitos.length) ? `<b>${plural(lista.length, "CT-e pronto", "CT-e prontos")}</b> para gerar` : "",
            fora && !vencida ? `${fora} de fora` : "", soma ? `frete ${moeda(soma)}` : "",
        ].filter(Boolean).join(" · "));
        aoMudar();
    }

    function avisos(extra = "") {
        const partes = [];
        if (extra) partes.push(`<div class="alert alert-warning py-2">${escapar(extra)}</div>`);
        if (vencida) partes.push('<div class="alert alert-warning py-2">A configuração ou as notas mudaram: confira de novo antes de gerar.</div>');
        if (recusadas.length) partes.push(`<div class="alert alert-light border py-2 small">Ficaram de fora:<ul class="mb-0 pl-3">${recusadas.map((r) => `<li>${escapar(r.numero ? `Nota ${r.numero}: ${r.motivo}` : r.motivo)}</li>`).join("")}</ul></div>`);
        const iguais = comuns();
        if (iguais.length) partes.push(`<div class="alert alert-light border py-2 small">Em todos os CT-e:<ul class="mb-0 pl-3">${iguais.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul></div>`);
        $("#aviso_conferencia").html(partes.join(""));
    }

    function desenhar(extra) {
        avisos(extra);
        $("#lista_conferencia").html(itens.map(linha).join(""));
        resumo();
    }

    function mostrar(dados, configuracao) {
        itens = dados.itens.map((x) => ({ ...x, incluir: !x.pendencias.length }));
        recusadas = dados.recusadas;
        config = configuracao;
        vencida = false;
        $("#card_conferencia").removeClass("d-none");
        $("#progresso_lote").addClass("d-none");
        desenhar();
    }

    /** A configuração ou as notas mudaram depois da conferência. */
    function vencer() {
        if (rodando || vencida || !itens.length || itens.every((x) => x.feito)) return;
        vencida = true;
        desenhar();
    }

    const item = (el) => itens.find((x) => x.id === $(el).closest(".cte-lote-item").attr("data-id"));
    function atualizar(x) {
        x.erro = null;
        linhaDe(x.id).toggleClass("fora", !x.incluir).find(".item-situacao").html(situacao(x));
        resumo();
    }
    $("#lista_conferencia").on("change", ".item-incluir", function () { const x = item(this); x.incluir = this.checked; atualizar(x); })
        .on("change", ".item-cfop", function () { const x = item(this); x.cfop = this.value; atualizar(x); })
        .on("input", ".item-frete", function () { const x = item(this); const v = lerNumero(this.value); x.frete = Number.isFinite(v) && v > 0 ? arred(v) : 0; atualizar(x); })
        .on("blur", ".item-frete", function () { const x = item(this); this.value = x.frete ? numeroBr(x.frete) : ""; });

    function errosDe(r) {
        const d = r.dados || {};
        if (Array.isArray(d.erros) && d.erros.length) return d.erros;
        return [r.mensagem || "Sem resposta do servidor. Pode gerar de novo: a nota que já entrou num CT-e é recusada."];
    }

    async function gerar() {
        const lista = prontos();
        let seguidas = 0;
        let motivo = "";
        rodando = true;
        parar = false;
        desenhar();
        const $barra = $("#progresso_lote").removeClass("d-none").find(".progress-bar").attr("aria-valuemax", lista.length);
        const progresso = (n) => $barra.css("width", `${(n / lista.length) * 100}%`).attr("aria-valuenow", n);
        progresso(0);
        let feitos = 0;
        try {
            for (const x of lista) {
                if (parar) { motivo = "Você parou a geração. Os CT-e que faltam continuam prontos."; break; }
                x.gerando = true;
                const $linha = linhaDe(x.id);
                $linha.find(".item-situacao").html(situacao(x));
                if ($linha.length) $linha[0].scrollIntoView({ block: "nearest" });
                const r = await api_requisicao("POST", "/consulta_cte/cadastro/lote/gerar", { config, notas: x.notas.map((n) => n.codigo), frete: x.frete, cfop: x.cfop }, { silencioso: true });
                x.gerando = false;
                if (r.ok) x.feito = { codigo: r.dados.codigo, numero: r.dados.numero };
                else x.erro = errosDe(r);
                $linha.find(".item-situacao").html(situacao(x));
                progresso(++feitos);
                resumo();
                if (r.status === 401) { motivo = "Sua sessão expirou: entre de novo para continuar."; break; }
                if (r.status === 403) { motivo = "A permissão para incluir CT-e foi retirada."; break; }
                seguidas = r.status === 0 || r.status >= 500 ? seguidas + 1 : 0;
                if (seguidas >= FALHAS_SEGUIDAS) { motivo = `A geração parou depois de ${FALHAS_SEGUIDAS} falhas seguidas do servidor. Aguarde alguns minutos.`; break; }
            }
        } finally {
            rodando = false;
            $("#progresso_lote").addClass("d-none");
            desenhar(motivo);
        }
        return gerados();
    }

    return {
        mostrar, vencer, gerar, prontos, gerados, rodando: () => rodando, vencida: () => vencida, temItens: () => itens.length > 0, parar: () => { parar = true; },
    };
}
