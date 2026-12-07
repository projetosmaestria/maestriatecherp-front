import { api_get } from "../../../helpers/api/get.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { ETAPAS, escapar, textoPrazo } from "./entregas.js";

/*
 * Quadro (kanban) do Controle de pedidos: uma coluna por etapa da entrega, com a quantidade e o valor de cada uma
 * (GET /controle_pedidos/totais) e os pedidos mais recentes primeiro (GET /controle_pedidos?etapa=), 30 por vez com
 * "Carregar mais". As colunas são calculadas pelas notas e pelo rastreamento: não se arrasta cartão de uma para outra.
 */

const POR_VEZ = 30;
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function cartao(r, menu) {
    const nome = textoValido(r.cliente_nome) || `Cliente ${r.cliente_codigo}`;
    const local = [r.cliente_cidade, r.cliente_uf].filter(Boolean).join("/");
    const prazo = textoPrazo(r);
    const origem = String(r.tipo) === "3" ? ' <span class="badge badge-light border">OS</span>' : "";
    const destaque = r.destacar === "S" ? ' <i class="fas fa-star text-warning" title="Destacado" aria-label="Destacado"></i>' : "";
    const entrega = r.etapa === "entregue"
        ? `<div class="cp-cartao-meta text-success"><i class="fas fa-check-circle fa-fw mr-1" aria-hidden="true"></i>Entregue em ${dataBr(r.data_entrega_rastreio)}</div>`
        : r.etapa === "transito"
            ? `<div class="cp-cartao-meta"><i class="fas fa-truck fa-fw mr-1" aria-hidden="true"></i>Coletado em ${dataBr(r.data_coleta)}${r.cod_rastreio ? ` · ${escapar(r.cod_rastreio)}` : ""}</div>`
            : "";
    const previsao = r.previsao && r.etapa !== "entregue"
        ? `<div class="cp-cartao-meta"><i class="far fa-calendar fa-fw mr-1" aria-hidden="true"></i>Previsão ${dataBr(r.previsao)}${prazo.texto ? ` · <span class="cp-prazo ${prazo.classe}">${prazo.texto}</span>` : ""}</div>`
        : "";
    const linhas = [
        r.notas ? `<div class="cp-cartao-meta"><i class="fas fa-file-invoice fa-fw mr-1" aria-hidden="true"></i>NF ${escapar(r.notas)}</div>` : "",
        entrega,
        previsao,
        r.transportadora_nome && r.etapa !== "pedido" ? `<div class="cp-cartao-meta"><i class="fas fa-shipping-fast fa-fw mr-1" aria-hidden="true"></i>${escapar(r.transportadora_nome)}</div>` : "",
        r.projeto_nome ? `<div class="cp-cartao-meta"><i class="fas fa-project-diagram fa-fw mr-1" aria-hidden="true"></i>${escapar(r.projeto_nome)}</div>` : "",
    ].join("");
    const situacao = r.situacao === "FP" ? '<span class="badge badge-info">Faturado parcial</span>' : r.situacao === "BM" ? '<span class="badge badge-secondary">Baixado</span>' : "";
    return `
        <article class="cp-cartao" tabindex="0" data-codigo="${escapar(r.codigo)}" aria-label="Pedido ${escapar(r.codigo)} de ${escapar(nome)}">
            <div class="cp-cartao-topo"><span class="grid-numero">${escapar(r.codigo)}</span>${destaque}${origem}${situacao}<span class="cp-total grid-numero">${moeda(r.total_geral)}</span></div>
            <div class="cp-cartao-cliente">${escapar(nome)}</div>
            <div class="cp-cartao-meta">${escapar([local, textoValido(r.vendedor_nome)].filter(Boolean).join(" · "))}</div>
            ${linhas}
            <div class="cp-cartao-rodape">
                <span class="cp-cartao-meta">Pedido ${dataBr(r.data_pedido || r.data_cadastro)}</span>
                <div class="btn-group cp-cartao-acoes">
                    <a href="${window.base_url || ""}/sales/details_view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
                    ${botaoMaisAcoes(menu(r))}
                </div>
            </div>
        </article>`;
}

/**
 * criarQuadro({ container, parametros: () => params da API, menu: (r) => HTML do Mais ações, registros: Map,
 *              aoCarregar: (totais) => {} })
 * Devolve { recarregar() }.
 */
export function criarQuadro({ container, parametros, menu, registros, aoCarregar }) {
    const $q = $(container);
    $q.html(Object.entries(ETAPAS).map(([chave, e]) => `
        <section class="cp-coluna" data-etapa="${chave}" aria-label="${e.nome}">
            <header>
                <div class="cp-coluna-titulo"><span><i class="fas ${e.icone} mr-1" aria-hidden="true"></i>${e.nome}</span><span class="badge badge-light border cp-qtd">0</span></div>
                <div class="cp-coluna-valor">${moeda(0)}</div>
            </header>
            <div class="cp-coluna-corpo"><div class="cp-vazio">Carregando…</div></div>
        </section>`).join(""));
    const offsets = {};
    let geracao = 0;

    async function carregarColuna(etapa, reiniciar, totalEtapa) {
        const $col = $q.find(`.cp-coluna[data-etapa="${etapa}"]`);
        const $corpo = $col.find(".cp-coluna-corpo");
        if (reiniciar) offsets[etapa] = 0;
        const minha = geracao;
        const resposta = await api_get("/controle_pedidos/", {
            ...parametros(), etapa, offset: offsets[etapa], limit: POR_VEZ,
            ordem: JSON.stringify([{ campo: "codigo", ordem: "desc" }]),
        }).catch(() => null);
        if (minha !== geracao) return;
        const lista = resposta && Array.isArray(resposta.data) ? resposta.data : null;
        if (!lista) {
            $corpo.html('<div class="cp-vazio text-danger">Não foi possível carregar. Tente de novo.</div>');
            return;
        }
        lista.forEach((r) => registros.set(String(r.codigo), r));
        const html = lista.map((r) => cartao(r, menu)).join("");
        if (reiniciar) $corpo.html(html || '<div class="cp-vazio">Nenhum pedido nesta etapa.</div>');
        else $corpo.find(".cp-mais").remove().end().append(html);
        offsets[etapa] += lista.length;
        const total = totalEtapa ?? Number(resposta.total) ?? 0;
        if (offsets[etapa] < total) {
            $corpo.append(`<button type="button" class="btn btn-light border btn-sm cp-mais" data-etapa="${etapa}">Carregar mais (${(total - offsets[etapa]).toLocaleString("pt-BR")})</button>`);
        }
    }

    async function recarregar() {
        geracao += 1;
        const minha = geracao;
        const totais = await api_get("/controle_pedidos/totais", parametros()).catch(() => null);
        if (minha !== geracao) return;
        if (!totais || !totais.etapas) {
            $q.find(".cp-coluna-corpo").html('<div class="cp-vazio text-danger">Não foi possível carregar o quadro. Tente de novo.</div>');
            if (aoCarregar) aoCarregar(null);
            return;
        }
        Object.entries(totais.etapas).forEach(([etapa, t]) => {
            const $col = $q.find(`.cp-coluna[data-etapa="${etapa}"]`);
            $col.find(".cp-qtd").text(t.total.toLocaleString("pt-BR"));
            $col.find(".cp-coluna-valor").text(moeda(t.valor_total));
        });
        if (aoCarregar) aoCarregar(totais);
        await Promise.all(Object.keys(ETAPAS).map((etapa) => (totais.etapas[etapa].total
            ? carregarColuna(etapa, true, totais.etapas[etapa].total)
            : Promise.resolve($q.find(`.cp-coluna[data-etapa="${etapa}"] .cp-coluna-corpo`).html('<div class="cp-vazio">Nenhum pedido nesta etapa.</div>')))));
    }

    $q.on("click", ".cp-mais", function () {
        const etapa = $(this).data("etapa");
        $(this).prop("disabled", true).text("Carregando…");
        carregarColuna(etapa, false, null);
    });
    // O menu "Mais ações" do cartão abre por cima do quadro (a coluna rola e cortaria o menu)
    $q.on("show.bs.dropdown", ".cp-cartao-acoes", function () {
        const $menu = $(this).children(".dropdown-menu");
        if ($menu.length) $menu.addClass("cp-menu-flutuante").data("origem", this).appendTo("body");
    });
    $(document).on("hidden.bs.dropdown", (e) => {
        const $menu = $("body > .cp-menu-flutuante").filter((i, m) => $(m).data("origem") === e.target);
        if ($menu.length && document.body.contains(e.target)) $menu.appendTo(e.target); else $menu.remove();
    });

    return { recarregar };
}
