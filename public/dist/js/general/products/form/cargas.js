import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "./numeros.js";

/*
 * Seção "Capacidade por tipo de veículo" do cadastro de produtos (card #produto_cargas do partial
 * general/products/form_secoes_desktop.php; chamado 51693): quantas unidades do produto cabem numa viagem de cada tipo
 * de veículo, base da sugestão de veículos e viagens da previsão de viagem do orçamento.
 *   GET /produto/cargas/disponivel (cadastro novo)   GET/PUT /produto/:id/cargas
 * O card só aparece quando o banco tem a tabela do desktop e o parâmetro do sistema "Previsão de viagens" está ligado.
 * Grava na hora com "Gravar capacidade", também na visualização, como as outras seções vindas do desktop. Sem a
 * permissão Alterar (009.03) os campos ficam só leitura e o clique mostra "Acesso Negado" (data-aviso-cargas do card).
 */

let produto = "";
let itens = [];
let tipos = [];
const aviso = () => document.getElementById("produto_cargas")?.getAttribute("data-aviso-cargas") || "";
const qtd = (v) => formatarNumero(v, 7, 0);
const url = () => `/produto/${encodeURIComponent(produto)}/cargas`;
const negar = (texto) => Swal.fire({ icon: "error", title: "Acesso Negado", html: texto, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });

function opcoesTipos(escolhido) {
    // Tipos ativos + o tipo inativo já gravado na linha (continua aparecendo, marcado)
    const lista = [...tipos];
    const gravado = itens.find((i) => Number(i.tipo_veiculo_id) === Number(escolhido));
    if (gravado && !lista.some((t) => Number(t.codigo) === Number(escolhido))) lista.push({ codigo: gravado.tipo_veiculo_id, descricao: `${gravado.descricao} (inativo)` });
    return `<option value="">Escolha o tipo de veículo</option>${lista.map((t) => `<option value="${t.codigo}"${Number(t.codigo) === Number(escolhido) ? " selected" : ""}>${escapar(t.descricao)}</option>`).join("")}`;
}

function linha(c = { tipo_veiculo_id: "", quantidade: "" }) {
    return `
        <div class="item-editavel item-carga">
            <div class="row">
                <div class="col-12 col-sm-7"><div class="form-group"><label>Tipo de veículo</label><select class="form-control carga-tipo">${opcoesTipos(c.tipo_veiculo_id)}</select></div></div>
                <div class="col-9 col-sm-4"><div class="form-group"><label>Quantidade por viagem</label><input type="text" inputmode="decimal" class="form-control text-right carga-quantidade" autocomplete="off" value="${c.quantidade ? qtd(c.quantidade) : ""}"></div></div>
                <div class="col-3 col-sm-1 d-flex align-items-end"><div class="form-group w-100"><button type="button" class="btn btn-outline-danger w-100 carga-remover" title="Remover tipo de veículo" aria-label="Remover tipo de veículo"><i class="fas fa-trash-alt"></i></button></div></div>
            </div>
        </div>`;
}

function desenhar() {
    $("#cargas_produto_qtd").text(itens.length).toggleClass("d-none", !itens.length);
    const semTipos = !tipos.length ? '<p class="campo-alerta mb-2">Nenhum tipo de veículo ativo cadastrado (Venda e Faturamento &gt; Cadastros &gt; Tipos de veículo).</p>' : "";
    $("#lista_cargas_produto").html(`${semTipos}<div class="lista-editavel">${itens.map(linha).join("")}</div>${itens.length ? "" : '<p class="text-muted mb-0 sem-cargas">Nenhuma capacidade informada.</p>'}`);
    const a = aviso();
    if (a) {
        $("#lista_cargas_produto select").prop("disabled", true);
        $("#lista_cargas_produto input").prop("readonly", true).on("mousedown keydown", (e) => { if (e.key !== "Tab") { e.preventDefault(); negar(a); } });
    }
}

async function gravar() {
    const lista = [];
    const problemas = [];
    const vistos = new Set();
    $("#lista_cargas_produto .item-carga").each(function (i) {
        const tipo = Number($(this).find(".carga-tipo").val()) || 0;
        const quantidade = lerNumero($(this).find(".carga-quantidade").val());
        $(this).find(".is-invalid").removeClass("is-invalid");
        if (!tipo) { problemas.push(`Linha ${i + 1}: escolha o tipo de veículo.`); $(this).find(".carga-tipo").addClass("is-invalid"); return; }
        if (vistos.has(tipo)) { problemas.push(`Linha ${i + 1}: o tipo já está na lista.`); $(this).find(".carga-tipo").addClass("is-invalid"); return; }
        vistos.add(tipo);
        if (Number.isNaN(quantidade) || quantidade <= 0) { problemas.push(`Linha ${i + 1}: informe a quantidade por viagem (maior que zero).`); $(this).find(".carga-quantidade").addClass("is-invalid"); return; }
        lista.push({ tipo_veiculo_id: tipo, quantidade });
    });
    if (problemas.length) {
        await Swal.fire({ icon: "warning", title: "Confira a capacidade", html: problemas.map(escapar).join("<br>"), confirmButtonColor: "#1e1d3f" });
        $("#lista_cargas_produto .is-invalid").first().trigger("focus");
        return;
    }
    const $b = $("#btn_gravar_cargas").prop("disabled", true);
    const r = await api_requisicao("PUT", url(), { cargas: lista });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a capacidade por tipo de veículo");
    toastr["success"](r.dados.message || "Capacidade gravada.", "Sucesso");
    itens = r.dados.itens || itens;
    desenhar();
}

function ligar() {
    // Grava sozinha: os eventos não chegam ao formulário do cadastro (não marcam "alterações não salvas" nem acionam o Salvar)
    $("#produto_cargas").on("input change keydown focusout", (e) => {
        if (e.type === "keydown" && e.key === "Enter" && $(e.target).is("input")) e.preventDefault();
        e.stopPropagation();
    });
    const a = aviso();
    if (a) $("#btn_incluir_carga, #btn_gravar_cargas").attr("data-sem-permissao", a);
    $("#btn_incluir_carga").on("click", () => {
        if (a) return negar(a);
        $("#lista_cargas_produto .sem-cargas").remove();
        $("#lista_cargas_produto .lista-editavel").append(linha());
        $("#lista_cargas_produto .carga-tipo").last().trigger("focus");
    });
    $("#lista_cargas_produto").on("click", ".carga-remover", function () {
        if (a) return negar(a);
        $(this).closest(".item-carga").remove();
    });
    $("#lista_cargas_produto").on("blur", ".carga-quantidade", function () {
        const n = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(n) || n < 0);
        if (!Number.isNaN(n) && String($(this).val()).trim()) $(this).val(qtd(n));
    });
    $("#btn_gravar_cargas").on("click", () => (a ? negar(a) : gravar()));
}

/** modo: create | edit | view; codigo: o código do produto na rota da API. Mostra o card só quando disponível. */
export async function iniciarCargas(modo, codigo) {
    if (!document.getElementById("produto_cargas")) return;
    if (modo === "create" || !codigo) {
        const r = await api_requisicao("GET", "/produto/cargas/disponivel");
        $("#produto_cargas").toggleClass("d-none", !(r.ok && r.dados && r.dados.disponivel));
        return;
    }
    produto = codigo;
    const r = await api_requisicao("GET", url());
    if (!r.ok || !r.dados || !r.dados.disponivel) return;
    itens = r.dados.itens || [];
    tipos = r.dados.tipos || [];
    $("#produto_cargas").removeClass("d-none");
    ligar();
    desenhar();
    if (location.hash === "#cargas") {
        $("#secao_cargas").collapse("show");
        setTimeout(() => $("#produto_cargas")[0]?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    }
}
