import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { iniciarFormularioEditora, escapar } from "../../editora/formulario.js";

/*
 * Editora > Cadastro > Periódicos: criar, editar e visualizar (GET/POST/PUT /editora/periodico), com os planos de
 * assinatura (tabela de preço + periodicidade + mídia + quantidade de edições, com valor, promoção e validade).
 * Regras do desktop: tipo e periodicidade obrigatórios; com "Permitir assinaturas", ao menos um plano; cada plano
 * com tabela, periodicidade e quantidade de edições. A API confere tudo de novo (422).
 */

const base = () => window.base_url || "";
let modoAtual = "create";
let planos = [];
let periodicidades = [];
let midias = [];

// Valor digitado ("1.234,56") ou vindo da API (1234.56) -> número
const moedaNumero = (v) => (typeof v === "number" ? v : Number(String(v ?? "").includes(",") ? String(v).replace(/\./g, "").replace(",", ".") : v) || 0);
const moedaTexto = (v) => (v === null || v === undefined || v === "" ? "" : moedaNumero(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const opcoes = (lista, selecionado, vazio) => `${vazio !== undefined ? `<option value="">${vazio}</option>` : ""}${lista.map((o) => `<option value="${o.codigo}"${Number(selecionado) === Number(o.codigo) ? " selected" : ""}>${escapar(o.texto)}</option>`).join("")}`;

// ---------- campos com busca (editor e serviço) ----------
function preencherBusca(campo, codigo, texto) {
    $(`#${campo}`).val(codigo || 0);
    $(`#${campo}_texto`).val(codigo ? texto : "");
    $(document).trigger("editora:alterado");
}
const BUSCAS = {
    editor_id: () => buscarColaborador({
        titulo: "Editor responsável",
        aoSelecionar: (r) => preencherBusca("editor_id", r.codigo, textoColaborador(r)),
        aoLimpar: () => preencherBusca("editor_id", 0, ""), temValor: () => Number($("#editor_id").val()) > 0,
    }),
    servico_id: () => buscarServico({
        titulo: "Serviço do periódico",
        aoSelecionar: (s) => preencherBusca("servico_id", s.codigo, textoServico(s)),
        aoLimpar: () => preencherBusca("servico_id", 0, ""), temValor: () => Number($("#servico_id").val()) > 0,
    }),
};

// ---------- planos de assinatura ----------
function desenharPlanos() {
    const leitura = modoAtual === "view";
    const dis = leitura ? "disabled" : "";
    $("#planos_qtd").text(planos.length ? `(${planos.length})` : "");
    $("#planos_vazio").toggleClass("d-none", planos.length > 0);
    $("#lista_planos").html(planos.map((p, i) => `
        <div class="border rounded p-2 mb-2 plano" data-indice="${i}">
            <div class="d-flex justify-content-between align-items-center mb-1">
                <strong>Plano ${i + 1}</strong>
                ${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger btn-remover-plano" title="Remover plano"><i class="fas fa-trash-alt"></i> Remover</button>`}
            </div>
            <div class="row">
                <div class="col-12 col-md-6 col-xl-4">
                    <div class="form-group">
                        <label class="obrigatorio" for="plano_tabela_${i}">Tabela de preço</label>
                        <div class="input-group">
                            <input type="text" class="form-control" id="plano_tabela_${i}" readonly placeholder="Buscar tabela de preço" value="${p.tabela_id ? escapar(`${p.tabela_id} - ${p.tabela_nome}`) : ""}" ${dis}>
                            ${leitura ? "" : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-plano-tabela" title="Buscar"><i class="fas fa-search"></i></button></div>'}
                        </div>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-xl-2">
                    <div class="form-group">
                        <label class="obrigatorio" for="plano_periodicidade_${i}">Periodicidade</label>
                        <select class="form-control plano-campo" data-campo="periodicidade_id" id="plano_periodicidade_${i}" ${dis}>${opcoes(periodicidades, p.periodicidade_id, "Escolha")}</select>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-xl-2">
                    <div class="form-group">
                        <label for="plano_midia_${i}">Mídia</label>
                        <select class="form-control plano-campo" data-campo="midia_id" id="plano_midia_${i}" ${dis}>${opcoes(midias, p.midia_id, "Sem mídia")}</select>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-xl-2">
                    <div class="form-group">
                        <label class="obrigatorio" for="plano_edicoes_${i}">Qtde. de edições</label>
                        <input type="number" class="form-control plano-campo" data-campo="quantidade_edicoes" id="plano_edicoes_${i}" min="1" max="9999" step="1" inputmode="numeric" value="${p.quantidade_edicoes || ""}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-xl-2">
                    <div class="form-group">
                        <label for="plano_valor_${i}">Valor</label>
                        <input type="text" class="form-control text-right plano-campo" data-campo="valor" id="plano_valor_${i}" inputmode="decimal" placeholder="0,00" value="${moedaTexto(p.valor)}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-xl-2">
                    <div class="form-group">
                        <label for="plano_promocao_${i}">Promoção</label>
                        <input type="text" class="form-control text-right plano-campo" data-campo="valor_promocao" id="plano_promocao_${i}" inputmode="decimal" placeholder="0,00" value="${p.valor_promocao ? moedaTexto(p.valor_promocao) : ""}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-xl-2">
                    <div class="form-group">
                        <label for="plano_validade_${i}">Validade da promoção</label>
                        <input type="date" class="form-control plano-campo" data-campo="validade" id="plano_validade_${i}" value="${p.validade || ""}" ${dis}>
                    </div>
                </div>
            </div>
        </div>`).join(""));
}

function alternarAssinaturas() {
    const ligado = $("#permitir_assinaturas").is(":checked");
    $("#area_planos").toggleClass("d-none", !ligado);
    $("#assinaturas_desligadas").toggleClass("d-none", ligado);
    if (ligado && !planos.length && modoAtual !== "view") {
        planos.push({ periodicidade_id: Number($("#periodicidade_id").val()) || 0 });
        desenharPlanos();
    }
}

function alternarServico() {
    $("#campos_servico").toggleClass("d-none", !$("#definir_como_servico").is(":checked"));
}

function ligarPlanos() {
    $("#btn_add_plano").on("click", () => {
        planos.push({ periodicidade_id: Number($("#periodicidade_id").val()) || 0 });
        desenharPlanos();
        $(document).trigger("editora:alterado");
        $(`#plano_tabela_${planos.length - 1}`).closest(".plano")[0].scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("#lista_planos").on("click", ".btn-remover-plano", function () {
        planos.splice(Number($(this).closest(".plano").data("indice")), 1);
        desenharPlanos();
        $(document).trigger("editora:alterado");
    });
    $("#lista_planos").on("input change", ".plano-campo", function () {
        const p = planos[Number($(this).closest(".plano").data("indice"))];
        const campo = $(this).data("campo");
        p[campo] = ["periodicidade_id", "midia_id"].includes(campo) ? Number($(this).val()) || 0 : $(this).val();
    });
    $("#lista_planos").on("click", ".btn-plano-tabela, input[id^=plano_tabela_]", function () {
        if (modoAtual === "view") return;
        const indice = Number($(this).closest(".plano").data("indice"));
        abrirBusca({
            titulo: "Tabela de preço do plano",
            endpoint: "/tabela_precos/",
            params: { ativo: "S" },
            placeholder: "Descrição ou código",
            ordem: { campo: "descricao", ordem: "asc" },
            item: (t) => ({ codigo: t.codigo, titulo: t.descricao, selo: t.padrao === "S" ? { texto: "Padrão", cor: "info" } : null }),
            aoSelecionar: (t) => {
                Object.assign(planos[indice], { tabela_id: t.codigo, tabela_nome: t.descricao });
                $(`#plano_tabela_${indice}`).val(`${t.codigo} - ${t.descricao}`).removeClass("is-invalid");
                $(document).trigger("editora:alterado");
            },
        });
    });
}

// ---------- validação além dos obrigatórios ----------
function validarExtras() {
    const m = [];
    const dia = $("#dia_publicacao").val();
    if (dia && !(Number.isInteger(Number(dia)) && Number(dia) >= 1 && Number(dia) <= 31)) {
        $("#dia_publicacao").addClass("is-invalid");
        m.push("O dia de publicação vai de 1 a 31");
    }
    const inicio = $("#data_inicio").val();
    const fim = $("#data_fim").val();
    if (inicio && fim && fim < inicio) {
        $("#data_fim").addClass("is-invalid");
        m.push("A data final não pode ser anterior à de início");
    }
    if ($("#definir_como_servico").is(":checked") && !(Number($("#servico_id").val()) > 0)) {
        $("#servico_id_texto").addClass("is-invalid");
        $("#secao_servico").collapse("show");
        m.push("Serviço (o periódico está definido como serviço)");
    }
    if ($("#permitir_assinaturas").is(":checked")) {
        if (!planos.length) m.push('Ao menos um plano de assinatura (ou desmarque "Permitir assinaturas")');
        planos.forEach((p, i) => {
            const falta = [];
            if (!p.tabela_id) { falta.push("tabela de preço"); $(`#plano_tabela_${i}`).addClass("is-invalid"); }
            if (!p.periodicidade_id) { falta.push("periodicidade"); $(`#plano_periodicidade_${i}`).addClass("is-invalid"); }
            if (!(Number(p.quantidade_edicoes) >= 1)) { falta.push("quantidade de edições"); $(`#plano_edicoes_${i}`).addClass("is-invalid"); }
            if (falta.length) m.push(`Plano ${i + 1}: ${falta.join(", ")}`);
        });
    }
    return m;
}

function preencher(d) {
    $("#nome").val(d.nome || "");
    $("#tipo_id").val(d.tipo_id || "");
    $("#periodicidade_id").val(d.periodicidade_id || "");
    $("#ativo").prop("checked", d.ativo !== "N");
    preencherBusca("editor_id", d.editor_id, d.editor_id ? `${d.editor_id} - ${d.editor_nome}` : "");
    $("#dia_publicacao").val(d.dia_publicacao || "");
    $("#valor_exemplar").val(d.valor_exemplar ? moedaTexto(d.valor_exemplar) : "");
    $("#data_inicio").val(d.data_inicio || "");
    $("#data_fim").val(d.data_fim || "");
    $("#permitir_assinaturas").prop("checked", d.permitir_assinaturas === "S");
    planos = (d.planos || []).map((p) => ({ ...p }));
    desenharPlanos();
    alternarAssinaturas();
    $("#definir_como_servico").prop("checked", d.definir_como_servico === "S");
    preencherBusca("servico_id", d.servico_id, d.servico_id ? `${d.servico_id} - ${d.servico_nome}` : "");
    $("#valor_servico").val(d.valor_servico ? moedaTexto(d.valor_servico) : "");
    alternarServico();
    if (d.definir_como_servico === "S") $("#secao_servico").addClass("show");
}

function coletar() {
    return {
        nome: $("#nome").val().trim(),
        tipo_id: $("#tipo_id").val(),
        periodicidade_id: $("#periodicidade_id").val(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        editor_id: $("#editor_id").val(),
        dia_publicacao: $("#dia_publicacao").val(),
        valor_exemplar: $("#valor_exemplar").val(),
        data_inicio: $("#data_inicio").val(),
        data_fim: $("#data_fim").val(),
        permitir_assinaturas: $("#permitir_assinaturas").is(":checked") ? "S" : "N",
        planos: planos.map((p) => ({
            id: p.id || 0, tabela_id: p.tabela_id || 0, periodicidade_id: p.periodicidade_id || 0, midia_id: p.midia_id || 0,
            quantidade_edicoes: p.quantidade_edicoes, valor: p.valor, valor_promocao: p.valor_promocao, validade: p.validade || "",
        })),
        definir_como_servico: $("#definir_como_servico").is(":checked") ? "S" : "N",
        servico_id: $("#servico_id").val(),
        valor_servico: $("#valor_servico").val(),
    };
}

// Últimas edições e onde o periódico é usado (o que impede a exclusão)
function mostrarUso(d) {
    const uso = d.uso || [];
    $("#uso_texto").html(uso.length
        ? `Usado em ${uso.map((u) => `${u.qtd} ${escapar(u.rotulo)}`).join(", ")}: não pode ser excluído (inative o periódico).`
        : "Sem edições nem uso em orçamentos e contratos: pode ser excluído.");
    if (!d.edicoes || !d.edicoes.length) return;
    $("#lista_edicoes").html(`
        <table class="table grid-padrao mb-0">
            <thead><tr><th>Cód.</th><th>Edição</th><th>Lançamento</th></tr></thead>
            <tbody>${d.edicoes.map((e) => `<tr><td class="grid-numero">${e.codigo}</td><td>${escapar(e.nome)}</td>
                <td class="text-nowrap">${e.lancamento ? e.lancamento.split("-").reverse().join("/") : "—"}</td></tr>`).join("")}</tbody>
        </table>`);
}

async function carregarListas() {
    const ordem = (campo) => JSON.stringify([{ campo, ordem: "asc" }]);
    const [tipos, pers, mids] = await Promise.all([
        api_get("/editora/tipo_periodico/", { limit: 500, ordem: ordem("nome") }).catch(() => null),
        api_get("/editora/periodicidade/", { limit: 500, ordem: ordem("periodo_dias") }).catch(() => null),
        api_get("/editora/periodico/midias", { limit: 100 }).catch(() => null),
    ]);
    const lista = (r, texto) => (r && Array.isArray(r.data) ? r.data.map((x) => ({ codigo: x.codigo, texto: texto(x) })) : []);
    periodicidades = lista(pers, (p) => `${p.nome} (${p.periodo_dias} dias)`);
    midias = lista(mids, (m) => m.descricao);
    $("#tipo_id").html(opcoes(lista(tipos, (t) => t.nome), 0, "Escolha o tipo"));
    $("#periodicidade_id").html(opcoes(periodicidades, 0, "Escolha a periodicidade"));
    if (!tipos || !pers) toastr["warning"]("Não foi possível carregar os tipos ou as periodicidades. Recarregue a página.");
}

export function iniciarFormulario(modo) {
    modoAtual = modo;
    iniciarFormularioEditora(modo, {
        rota: "periodicals", endpoint: "/editora/periodico", tabela: "editora_periodico", nome: "periódico",
        obrigatorios: [["#nome", "Periódico"], ["#tipo_id", "Tipo de periódico"], ["#periodicidade_id", "Periodicidade"]],
        validar: validarExtras,
        preencher,
        coletar,
        aoCarregar: mostrarUso,
        aoIniciar: async () => {
            await carregarListas();
            desenharPlanos();
            alternarAssinaturas();
            alternarServico();
            if (modo === "view") return;
            $(".btn-buscar, .campo-busca").on("click", function () { BUSCAS[$(this).data("campo")](); });
            $(".btn-limpar").on("click", function () { preencherBusca($(this).data("campo"), 0, ""); });
            $("#permitir_assinaturas").on("change", alternarAssinaturas);
            $("#definir_como_servico").on("change", alternarServico);
            // Plano ainda sem periodicidade assume a do periódico
            $("#periodicidade_id").on("change", () => {
                const escolhida = Number($("#periodicidade_id").val()) || 0;
                if (!escolhida || !planos.some((p) => !p.periodicidade_id)) return;
                planos.forEach((p) => { if (!p.periodicidade_id) p.periodicidade_id = escolhida; });
                desenharPlanos();
            });
            $("#data_inicio, #data_fim").on("change", () => {
                const i = $("#data_inicio").val();
                const f = $("#data_fim").val();
                $("#alerta_data_fim").toggleClass("d-none", !(i && f && f < i));
            });
            ligarPlanos();
        },
    });
}


