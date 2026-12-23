import { gravarComConfirmacoes } from "../../../general/sales/utils/travas_orcamento.js";
import { escapar, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, cartao } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { seloCor, nomeCliente, resumoTexto, rota } from "./comum.js";

/*
 * Menu "Mais ações" da oportunidade (linha da listagem, prévia e formulário), com as ações do desktop que fazem sentido
 * na web (TFRM_ListaOportunidades / TFRM_DetalhesOportunidade):
 *   Notas                  todas as notas e registros automáticos (GET /crm_oportunidade/:id/notas)
 *   Incluir nota           ligação, visita, e-mail... (POST /crm_oportunidade/:id/notas, 190.05 — aviso "nota")
 *   Mudar a fase           fases da estratégia (PUT /crm_oportunidade/:id/fase, 190.03 — aviso "alterar")
 *   Abrir o cliente        cadastro do cliente
 *   Oportunidades do cliente   esta listagem com o filtro avançado do cliente
 *   Gerar orçamento / contrato / O.S.   cria o pedido em aberto pela gravação única de Vendas com os itens da oportunidade
 *                          (POST /crm_oportunidade/:id/gerar, 017.05 — aviso "gerar") e abre o formulário do pedido
 * A API confere as permissões de novo.
 */

const registros = new Map();
let aoMudar = () => {};

export function lembrar(o) {
    if (!o || o.codigo === undefined) return;
    registros.set(String(o.codigo), { ...(registros.get(String(o.codigo)) || {}), ...o });
}

const GRUPOS = [
    ["Registrar", [
        ["incluir-nota", "fa-comment-medical", "Incluir nota", { permissao: "nota" }],
        ["mudar-fase", "fa-forward", "Mudar a fase", { permissao: "alterar" }],
    ]],
    ["Gerar", [
        ["gerar-orcamento", "fa-file-invoice-dollar", "Gerar orçamento", { permissao: "gerar" }],
        ["gerar-contrato", "fa-file-signature", "Gerar contrato", { permissao: "gerar" }],
        ["gerar-os", "fa-tools", "Gerar O.S.", { permissao: "gerar" }],
    ]],
    ["Consultar", [
        ["notas", "fa-sticky-note", "Notas e registros"],
        ["cliente", "fa-user", "Abrir o cliente"],
        ["oportunidades-cliente", "fa-handshake", "Oportunidades do cliente"],
    ]],
];

export function itensMenu(o) {
    lembrar(o);
    return montarItens(GRUPOS, { atributo: "acao-oportunidade", codigo: o.codigo });
}

const subtitulo = (o) => [`Nº ${escapar(o.codigo)}`, escapar(resumoTexto(o.descricao, 80)), escapar(nomeCliente(o))].filter(Boolean).join(" · ");

/* ------------------------------------------------------------------ Notas */

/** Cartão de uma nota (manual) ou registro automático, no formato do desktop. */
export function cartaoNota(n) {
    const tipo = n.automatico === "S"
        ? '<span class="badge badge-light border">Registro automático</span>'
        : `<span class="badge badge-info">${escapar(n.tipo || "Nota")}</span>`;
    const contato = n.contato_telefonico === "S" ? ' <span class="badge badge-success"><i class="fas fa-phone mr-1"></i>Contato telefônico</span>' : "";
    return cartao(
        `<span>${tipo}${contato}</span><span class="grid-subtitulo">${dataBr(n.data)} ${escapar(n.hora || "")}${n.usuario_nome ? ` · ${escapar(n.usuario_nome)}` : ""}</span>`,
        `<div style="white-space:pre-line">${escapar(n.mensagem)}</div>`,
    );
}

async function notas(o) {
    const $m = janela("Notas e registros", subtitulo(o), "modal-lg");
    try {
        const d = await consultar(`/crm_oportunidade/${encodeURIComponent(o.codigo)}/notas?limite=0`);
        const lista = d.data || [];
        const manuais = lista.filter((n) => n.automatico !== "S").length;
        $m.find(".modal-body").html(`
            <div class="tela-resumo mb-2">${lista.length} registro${lista.length === 1 ? "" : "s"} · ${manuais} nota${manuais === 1 ? "" : "s"}</div>
            ${lista.map(cartaoNota).join("") || '<p class="text-muted mb-0">Nenhuma nota registrada.</p>'}`);
    } catch (r) {
        falhou($m, r);
    }
}

let tiposNota = null;
async function carregarTipos() {
    if (!tiposNota) tiposNota = consultar("/crm_oportunidade/opcoes").then((d) => d.tipos_nota || []).catch((r) => { tiposNota = null; throw r; });
    return tiposNota;
}

/** Janela "Incluir nota": tipo (Status marcados como tipo de nota), texto e contato telefônico. */
export async function incluirNota(o, depois = null) {
    const $m = janela("Incluir nota", subtitulo(o), "modal-lg");
    let tipos;
    try { tipos = await carregarTipos(); } catch (r) { return falhou($m, r); }
    if (!tipos.length) {
        $m.find(".modal-body").html(`<div class="alert alert-info mb-0">Nenhum tipo de nota cadastrado. Marque "CRM: tipo de nota" nos status usados para as notas (ligação, visita, e-mail...) em Vendas > Cadastros > Status.</div>`);
        return;
    }
    $m.find(".modal-body").html(`
        <form id="nota_form" novalidate onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-12 col-md-6">
                    <label for="nota_tipo" class="obrigatorio">Tipo</label>
                    <select class="form-control" id="nota_tipo"><option value="">Selecione</option>${tipos.map((t) => `<option value="${escapar(t.valor)}">${escapar(t.texto)}</option>`).join("")}</select>
                </div>
                <div class="form-group col-12 col-md-6 d-flex align-items-end">
                    <div class="custom-control custom-checkbox mb-2">
                        <input type="checkbox" class="custom-control-input" id="nota_contato">
                        <label class="custom-control-label" for="nota_contato">Contato telefônico efetuado</label>
                    </div>
                </div>
                <div class="form-group col-12">
                    <label for="nota_texto" class="obrigatorio">Nota</label>
                    <textarea class="form-control" id="nota_texto" rows="5" maxlength="20000" placeholder="O que foi conversado, combinado ou observado"></textarea>
                </div>
            </div>
        </form>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="nota_gravar"><i class="fas fa-check mr-1"></i>Incluir nota</button>`);
    setTimeout(() => $m.find("#nota_tipo").trigger("focus"), 400);

    $m.on("click", "#nota_gravar", async () => {
        const tipo = $m.find("#nota_tipo").val();
        const texto = $m.find("#nota_texto").val().trim();
        const pendentes = [];
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!tipo) pendentes.push(["#nota_tipo", "Tipo"]);
        if (!texto) pendentes.push(["#nota_texto", "Nota"]);
        if (pendentes.length) {
            pendentes.forEach(([c]) => $m.find(c).addClass("is-invalid"));
            toastr["warning"](`Preencha: ${pendentes.map(([, t]) => t).join(", ")}.`);
            $m.find(pendentes[0][0]).trigger("focus");
            return;
        }
        const $b = $m.find("#nota_gravar").prop("disabled", true);
        const r = await api_requisicao("POST", `/crm_oportunidade/${encodeURIComponent(o.codigo)}/notas`, {
            tipo: Number(tipo), texto, contato_telefonico: $m.find("#nota_contato").is(":checked") ? "S" : "N",
        });
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível incluir a nota");
        $m.modal("hide");
        toastr["success"]("Nota incluída.");
        // Quem abriu a janela atualiza a própria lista (formulário); senão, a tela (grid e prévia)
        if (depois) depois(r.dados);
        else aoMudar(o.codigo);
    });
}

/* ------------------------------------------------------------------ Fase */

/** Grava a nova fase (PUT /:id/fase). Entrar numa fase que encerra a estratégia encerra a oportunidade. */
export async function gravarFase(o, fase) {
    const r = await api_requisicao("PUT", `/crm_oportunidade/${encodeURIComponent(o.codigo)}/fase`, { fase: Number(fase) });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível mudar a fase");
        return null;
    }
    const d = r.dados || {};
    toastr["success"](d.encerrada === "S" ? `Fase "${d.fase_nome}": oportunidade encerrada.` : `Fase alterada para "${d.fase_nome}".`);
    aoMudar(o.codigo);
    return d;
}

async function mudarFase(o) {
    const $m = janela("Mudar a fase", subtitulo(o), "modal-md");
    let r;
    try { r = await consultar(`/crm_oportunidade/${encodeURIComponent(o.codigo)}`); } catch (e) { return falhou($m, e); }
    if (!r.fases || !r.fases.length) {
        $m.find(".modal-body").html('<div class="alert alert-info mb-0">A estratégia desta oportunidade não tem fases.</div>');
        return;
    }
    $m.find(".modal-body").html(`
        <p class="grid-subtitulo">Estratégia ${escapar(r.estrategia_nome || "")}. Uma fase que encerra a estratégia encerra a oportunidade (com o término efetivo e o status de encerramento dos parâmetros do CRM).</p>
        <div class="list-group">${r.fases.map((f, i) => `
            <button type="button" class="list-group-item list-group-item-action d-flex align-items-center justify-content-between ${f.fase === Number(r.fase) ? "active" : ""}" data-fase="${f.fase}">
                <span><span class="text-muted mr-2">${i + 1}.</span>${seloCor(f.descricao, f.cor)}</span>
                <span>${f.encerra === "S" ? '<small><i class="fas fa-flag-checkered mr-1"></i>encerra</small>' : ""}${f.fase === Number(r.fase) ? '<small class="ml-2">atual</small>' : ""}</span>
            </button>`).join("")}</div>`);
    $m.on("click", "[data-fase]", async function () {
        const fase = Number($(this).data("fase"));
        if (fase === Number(r.fase)) return;
        $m.find("[data-fase]").prop("disabled", true);
        const d = await gravarFase(o, fase);
        if (d) $m.modal("hide");
        else $m.find("[data-fase]").prop("disabled", false);
    });
}

/* ------------------------------------------------------------------ Gerar orçamento, contrato e O.S. */

const TIPOS_PEDIDO = {
    1: { nome: "orçamento", artigo: "um", icone: "fa-file-invoice-dollar" },
    4: { nome: "contrato", artigo: "um", icone: "fa-file-signature" },
    3: { nome: "ordem de serviço", artigo: "uma", icone: "fa-tools" },
};

/** Cria o pedido em aberto a partir da oportunidade e abre o formulário dele para completar e finalizar. */
async function gerarPedido(o, tipo) {
    const t = TIPOS_PEDIDO[tipo];
    const pedidos = Array.isArray(o.pedidos) && o.pedidos.length ? `<p class="text-warning mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>Esta oportunidade já gerou ${o.pedidos.length} orçamento(s)/pedido(s).</p>` : "";
    const confirma = await Swal.fire({
        icon: "question",
        title: `Gerar ${t.artigo} ${t.nome}?`,
        html: `${pedidos}<p class="mb-0">${subtitulo(o)}</p><p class="mt-2 mb-0">O ${t.nome === "ordem de serviço" ? "pedido" : t.nome} é criado <b>em aberto</b> com o cliente, o colaborador como vendedor, os produtos e os serviços da oportunidade, e abre para você completar (pagamento, transação, frete...) e finalizar. A fase da oportunidade não muda.</p>`,
        showCancelButton: true,
        confirmButtonText: `<i class="fas ${t.icone} mr-1"></i> Gerar`,
        cancelButtonText: "Cancelar",
        reverseButtons: true,
    });
    if (!confirma.isConfirmed) return;
    Swal.fire({ title: `Gerando ${t.artigo} ${t.nome}...`, allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    // Itens sem estoque: o supervisor confirma e a API gera (travas do orçamento)
    const r = await gravarComConfirmacoes((extras) => api_requisicao("POST", `/crm_oportunidade/${encodeURIComponent(o.codigo)}/gerar`, { tipo: Number(tipo), ...extras }));
    if (!r) return;
    if (!r.ok) {
        Swal.close();
        avisarErroApi(r, `Não foi possível gerar ${t.artigo} ${t.nome}`);
        return;
    }
    const d = r.dados || {};
    await Swal.fire({ icon: "success", title: `${t.nome.charAt(0).toUpperCase()}${t.nome.slice(1)} nº ${escapar(d.codigo)} gerado`, text: "Abrindo para você completar e finalizar.", timer: 1600, showConfirmButton: false });
    location.href = `${base()}/${String(d.url || `sales/details/${d.codigo}`).replace(/^\//, "")}`;
}

/* ------------------------------------------------------------------ Ligação com os cliques */

const ACOES = {
    notas,
    "incluir-nota": (o) => incluirNota(o),
    "mudar-fase": mudarFase,
    "gerar-orcamento": (o) => gerarPedido(o, 1),
    "gerar-contrato": (o) => gerarPedido(o, 4),
    "gerar-os": (o) => gerarPedido(o, 3),
    cliente: (o) => { location.href = `${base()}/general/clients/view/${encodeURIComponent(o.cliente)}`; },
    "oportunidades-cliente": (o) => {
        try {
            sessionStorage.setItem("crm_oportunidades_filtro_avancado", JSON.stringify({
                aplicado: { op: "E", itens: [{ campo: "cliente", operador: "igual", valor: String(o.cliente) }] }, carregado: null,
            }));
            sessionStorage.setItem("crm_oportunidades_filtros", JSON.stringify({ situacao: "" }));
        } catch (e) { /* armazenamento indisponível: abre a listagem sem o filtro */ }
        if (location.pathname.replace(/\/$/, "").endsWith("/crm/oportunidades")) location.reload();
        else location.href = rota();
    },
};

/** Liga os cliques do menu. aoAtualizar(codigo): chamado depois de uma ação que muda o registro (recarregar a grid). */
export function ligarAcoesOportunidade({ aoAtualizar } = {}) {
    if (aoAtualizar) aoMudar = aoAtualizar;
    if (window.__acoesOportunidade) return;
    window.__acoesOportunidade = true;
    $(document).on("click", "[data-acao-oportunidade]", function (e) {
        e.preventDefault();
        const o = registros.get(String($(this).data("codigo")));
        const acao = ACOES[$(this).data("acao-oportunidade")];
        if (o && acao) acao(o);
    });
}
