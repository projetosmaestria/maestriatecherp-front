import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, moeda, base } from "../../../helpers/acoes_registro.js";
import { numeroInventario } from "../utils/acoes.js";

/*
 * Novo inventário: a geração (_Shared/CadInventario.pas do desktop, com as correções do commit eb2b31c2e):
 *   - empresa (só as liberadas), data de cadastro (hoje), data final; a data inicial é o dia seguinte ao inventário
 *     anterior da empresa e só é pedida no primeiro inventário dela (o padrão é um ano antes da data final);
 *   - tipos de produto (padrão: os do desktop), custo base (médio ou último custo) e o multiplicador do custo;
 *   - não gera com outro inventário aberto ou com erro na empresa, nem com data final igual ou anterior à do último
 *     (GET /contabil_inventario/preparar mostra esses bloqueios antes de gerar).
 * A API calcula os estoques e os custos numa transação e confere tudo de novo (422 com a lista, 409 nos bloqueios).
 */

let alterado = false;
let opcoes = { empresas: [], tipos_produto: [], tipos_padrao: [] };
let preparo = null; // resposta do /preparar para a empresa e a data final escolhidas
let consulta = 0; // descarta respostas do /preparar que chegarem fora de ordem

const LISTAGEM = () => base() + "/accounting/inventories";
const hojeIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Número digitado ("1,05", "1.05" ou "1.234,5") em número; NaN se não for número. */
function lerNumero(texto) {
    const t = String(texto ?? "").trim();
    if (!t) return NaN;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
}

function desenharTipos(marcados) {
    const lista = Array.isArray(opcoes.tipos_produto) ? opcoes.tipos_produto : [];
    const ativos = new Set((marcados || []).map(String));
    $("#tipos_produto").html(lista.map((t) => `
        <div class="col-12 col-sm-6 col-lg-4">
            <div class="custom-control custom-checkbox mb-1">
                <input type="checkbox" class="custom-control-input tipo-produto" id="tipo_${escapar(t.codigo)}" value="${escapar(t.codigo)}" ${ativos.has(String(t.codigo)) ? "checked" : ""}>
                <label class="custom-control-label" for="tipo_${escapar(t.codigo)}">${escapar(`${t.codigo} - ${t.nome}`)}</label>
            </div>
        </div>`).join(""));
}

const tiposMarcados = () => $(".tipo-produto:checked").map((_, el) => Number(el.value)).get();

/** Data inicial: só leitura (dia seguinte ao anterior) ou editável no primeiro inventário da empresa. */
function mostrarPreparo() {
    const p = preparo;
    const bloqueios = p && Array.isArray(p.bloqueios) ? p.bloqueios : [];
    $("#alerta_bloqueios").toggleClass("d-none", !bloqueios.length)
        .html(bloqueios.length ? `<div class="font-weight-bold mb-1"><i class="fas fa-ban mr-1"></i>O inventário não pode ser gerado:</div><ul class="mb-0 pl-3">${bloqueios.map((b) => `<li>${escapar(b)}</li>`).join("")}</ul>` : "");

    const pede = !!(p && p.pede_data_inicial);
    const $data = $("#data_inicial").prop("readonly", !pede);
    $("#rotulo_data_inicial").toggleClass("obrigatorio", pede);
    if (!p) {
        $data.val("");
        $("#ajuda_periodo").text("Escolha a empresa e a data final: o estoque de cada produto é calculado nessa data, a partir do inventário anterior da empresa e dos movimentos do período.");
        $("#card_anterior").addClass("d-none");
        return;
    }
    // No primeiro inventário a data digitada pelo usuário é mantida ao trocar a data final
    if (!pede || !$data.val() || !$data.data("digitada")) $data.val(p.data_inicial || "");
    $("#ajuda_periodo").html(pede
        ? "Primeiro inventário da empresa: informe a data inicial do período (o padrão é um ano antes da data final). Os movimentos entre a data inicial e a final formam o estoque."
        : `A data inicial é o dia seguinte à data final do inventário anterior da empresa (${escapar(dataBr(p.anterior && p.anterior.data_final))}). Os movimentos do período somam ao estoque dele.`);

    const a = p.anterior;
    $("#card_anterior").toggleClass("d-none", !a);
    if (a) {
        $("#info_anterior").html(`
            <div class="d-flex flex-wrap align-items-center" style="gap:1rem">
                <div><div class="grid-titulo">Inventário ${escapar(numeroInventario(a))}</div><div class="grid-subtitulo">Estoques em ${escapar(dataBr(a.data_final))}</div></div>
                ${a.valor_total !== undefined ? `<div><div class="grid-subtitulo">Valor</div><div>${moeda(a.valor_total)}</div></div>` : ""}
                ${a.id ? `<a href="${LISTAGEM()}/view/${encodeURIComponent(a.id)}" target="_blank" rel="noopener" class="btn btn-sm btn-light border ml-auto"><i class="fas fa-external-link-alt mr-1"></i>Abrir o anterior</a>` : ""}
            </div>`);
    }
}

/** Consulta o anterior, a data inicial e os bloqueios da empresa para a data final escolhida. */
async function preparar() {
    const filial = $("#filial").val();
    const dataFinal = $("#data_final").val();
    const minha = ++consulta;
    if (!filial) {
        preparo = null;
        mostrarPreparo();
        return;
    }
    // Só com a empresa já mostra o anterior e os bloqueios (inventário aberto ou com erro); a data final completa o período
    const parametros = { filial };
    if (/^\d{4}-\d{2}-\d{2}$/.test(dataFinal)) parametros.data_final = dataFinal;
    const r = await api_requisicao("GET", `/contabil_inventario/preparar?${new URLSearchParams(parametros)}`);
    if (minha !== consulta) return;
    if (!r.ok) {
        preparo = null;
        mostrarPreparo();
        avisarErroApi(r, "Não foi possível conferir o inventário anterior");
        return;
    }
    preparo = r.dados || null;
    mostrarPreparo();
}

function lerDados() {
    const dados = {
        filial: Number($("#filial").val()) || 0,
        data_cadastro: $("#data_cadastro").val(),
        data_final: $("#data_final").val(),
        tipos: tiposMarcados(),
        tipo_custo: $("input[name=tipo_custo]:checked").val() || "M",
        multiplicador: lerNumero($("#multiplicador").val()),
    };
    if (preparo && preparo.pede_data_inicial) dados.data_inicial = $("#data_inicial").val();
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = lerDados();
    const pendentes = [];
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!d.data_final) pendentes.push({ campo: "#data_final", texto: "Data final" });
    if (preparo && preparo.pede_data_inicial) {
        if (!d.data_inicial) pendentes.push({ campo: "#data_inicial", texto: "Data inicial" });
        else if (d.data_final && d.data_inicial > d.data_final) pendentes.push({ campo: "#data_inicial", texto: "A data inicial não pode ser depois da data final" });
    }
    if (!d.tipos.length) pendentes.push({ campo: ".tipo-produto:first", texto: "Ao menos um tipo de produto" });
    if (!Number.isFinite(d.multiplicador) || d.multiplicador <= 0) pendentes.push({ campo: "#multiplicador", texto: "Multiplicador do custo maior que zero" });
    else if (d.multiplicador > 1000) pendentes.push({ campo: "#multiplicador", texto: "Multiplicador do custo até 1.000" });
    (preparo && Array.isArray(preparo.bloqueios) ? preparo.bloqueios : []).forEach((b) => pendentes.push({ campo: "#data_final", texto: b }));
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise o inventário",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function gerar() {
    // A data final pode ter mudado sem o "change" (digitação sem sair do campo): confere o anterior e os bloqueios de novo
    await preparar();
    if (!validar()) return;
    const dados = lerDados();
    const empresa = $("#filial option:selected").text();
    const confirmacao = await Swal.fire({
        icon: "question",
        title: "Gerar o inventário?",
        html: `<p class="mb-1">${escapar(empresa)}</p>
            <p class="mb-2">Estoques de ${escapar(dataBr(dados.data_inicial || (preparo && preparo.data_inicial) || ""))} a <b>${escapar(dataBr(dados.data_final))}</b>, ${dados.tipos.length} tipo(s) de produto, ${dados.tipo_custo === "U" ? "último custo" : "custo médio"}${dados.multiplicador !== 1 ? ` × ${dados.multiplicador.toLocaleString("pt-BR", { maximumFractionDigits: 6 })}` : ""}.</p>
            <p class="small text-muted mb-0">A geração calcula o estoque e o custo de cada produto e pode levar alguns minutos em bases grandes.</p>`,
        showCancelButton: true,
        confirmButtonText: "Gerar",
        cancelButtonText: "Cancelar",
    });
    if (!confirmacao.isConfirmed) return;

    const $botao = $("#btn_gerar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gerando...');
    Swal.fire({
        title: "Gerando o inventário…",
        html: "Calculando o estoque e o custo de cada produto na data final. Não feche esta página: em bases grandes isso pode levar alguns minutos.",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
    });
    // A API devolve o motivo (403 com o caminho da permissão, 422 com a lista, 409 nos bloqueios); os dados ficam na tela
    const resultado = await api_requisicao("POST", "/contabil_inventario/", dados);
    Swal.close();
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-cogs mr-1"></i> Gerar inventário');
        avisarErroApi(resultado, "Não foi possível gerar o inventário");
        if (resultado.status === 409) preparar();
        return;
    }

    alterado = false;
    const r = resultado.dados || {};
    const itens = Number(r.itens) || 0;
    // Abre os itens do inventário criado: a digitação (com a permissão de alterar) ou a consulta
    const destino = `${LISTAGEM()}/${avisoPermissao("alterar") ? "view" : "edit"}/${encodeURIComponent(r.id)}`;
    await Swal.fire({
        icon: "success",
        title: `Inventário ${escapar(numeroInventario(r))} gerado`,
        html: itens
            ? `${itens.toLocaleString("pt-BR")} item(ns), valor total de <b>${moeda(r.valor_total)}</b>.`
            : "Nenhum produto dos tipos marcados tinha estoque na data final: o inventário foi gerado sem itens.",
        confirmButtonText: "Abrir os itens",
    });
    location.href = destino;
}

export function iniciarFormulario() {
    $(async function () {
        const r = await api_get("/contabil_inventario/opcoes").catch(() => null);
        if (r && typeof r === "object") opcoes = r;
        const empresas = Array.isArray(opcoes.empresas) ? opcoes.empresas : [];
        $("#filial").append(empresas.map((e) => {
            const filial = e.filial ?? e.valor;
            const nome = e.nome ?? e.texto ?? "";
            return $("<option>").val(filial).text(String(nome).startsWith(String(filial)) ? nome : `${filial} - ${nome}`);
        }));
        if (!empresas.length) {
            Swal.fire({ icon: "warning", title: "Nenhuma empresa liberada", text: "Peça a liberação da empresa em Colaboradores > Liberação de filial para gerar o inventário." });
        }
        desenharTipos(opcoes.tipos_padrao);
        $("#data_cadastro").val(hojeIso());
        if (empresas.length === 1) {
            $("#filial").val(String(empresas[0].filial ?? empresas[0].valor));
            preparar();
        }

        $("#filial, #data_final").on("change", preparar);
        $("#data_inicial").on("input change", function () { $(this).data("digitada", true); });
        $("#multiplicador").on("blur", function () {
            const v = lerNumero($(this).val());
            if (Number.isFinite(v)) $(this).val(v.toLocaleString("pt-BR", { useGrouping: false, maximumFractionDigits: 6 }));
        });
        $("#btn_tipos_padrao").on("click", (e) => { e.preventDefault(); desenharTipos(opcoes.tipos_padrao); alterado = true; });
        $("#btn_tipos_todos").on("click", (e) => { e.preventDefault(); $(".tipo-produto").prop("checked", true); alterado = true; });
        $("#btn_tipos_nenhum").on("click", (e) => { e.preventDefault(); $(".tipo-produto").prop("checked", false); alterado = true; });
        $("#btn_gerar").on("click", gerar);

        // Aviso de alterações não salvas ao sair
        $("#form-inventario").on("input change", "input, select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#data_final").trigger("focus");
    });
}
