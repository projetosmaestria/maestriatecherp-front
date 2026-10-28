import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;
let valores = [];
let leitura = false;

function urlBase() {
    return window.base_url || "";
}

// ---------- Valores ----------

function desenhar() {
    $("#resumo_valores").text(valores.length ? `(${valores.length})` : "");
    if (!valores.length) {
        $("#lista_valores").html('<p class="text-muted mb-0">Nenhum valor. Adicione ao menos um.</p>');
        return;
    }
    const dis = leitura ? "disabled" : "";
    $("#lista_valores").html(valores.map((v, i) => `
        <div class="item-editavel" data-indice="${i}">
            <div class="row align-items-end">
                <div class="col-12 col-md-5">
                    <div class="form-group">
                        <label for="valor_${i}" class="obrigatorio">Valor</label>
                        <input type="text" class="form-control vl-campo" data-campo="valor" id="valor_${i}" maxlength="40" value="${escapar(v.valor)}" ${dis}>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="valor_reduzido_${i}">Valor reduzido</label>
                        <input type="text" class="form-control vl-campo" data-campo="valor_reduzido" id="valor_reduzido_${i}" maxlength="100" value="${escapar(v.valor_reduzido || "")}" ${dis}>
                    </div>
                </div>
                <div class="col-12 col-md-3">
                    <div class="form-group d-flex align-items-center justify-content-between">
                        <span class="text-muted small">${Number(v.qtd_produtos) ? `${v.qtd_produtos} variação(ões)` : "Sem uso"}</span>
                        ${leitura ? "" : `<div class="btn-group">
                            <button type="button" class="btn btn-sm btn-light border vl-subir" title="Subir" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                            <button type="button" class="btn btn-sm btn-light border vl-descer" title="Descer" ${i === valores.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                            <button type="button" class="btn btn-sm btn-outline-danger vl-remover" title="Remover" ${Number(v.qtd_produtos) ? 'disabled title="Valor usado em variações de grade"' : ""}><i class="fas fa-trash-alt"></i></button>
                        </div>`}
                    </div>
                </div>
            </div>
        </div>`).join(""));
}

// ---------- Gravação ----------

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendencias = [];
    if (!$("#descricao").val().trim()) pendencias.push({ campo: "#descricao", texto: "Descrição" });
    if (!valores.length) pendencias.push({ campo: "#btn_adicionar_valor", texto: "Ao menos um valor" });
    const vistos = [];
    valores.forEach((v, i) => {
        // Repetição sem diferenciar maiúsculas de minúsculas, como a API confere
        const valor = String(v.valor || "").trim();
        const chave = valor.toUpperCase();
        if (!valor) pendencias.push({ campo: `#valor_${i}`, texto: `Valor ${i + 1}` });
        else if (vistos.includes(chave)) pendencias.push({ campo: `#valor_${i}`, texto: `Valor repetido: ${valor}` });
        vistos.push(chave);
    });
    if (!pendencias.length) return true;
    pendencias.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendencias[0].campo).trigger("focus"));
    return false;
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(),
        descricao_reduzida: $("#descricao_reduzida").val().trim(),
        ordem: $("#ordem").val() === "" ? null : Number($("#ordem").val()),
        valores: valores.map((v) => ({ codigo: v.codigo || 0, valor: String(v.valor || "").trim(), valor_reduzido: String(v.valor_reduzido || "").trim() })),
    };
}

async function salvar(modo) {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/carac_grade/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/carac_grade/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a característica");
        return;
    }
    alterado = false;
    const codigo = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Característica atualizada." : `Característica ${codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/grade_characteristics/view/" + codigo), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/carac_grade/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Característica não encontrada." }, "Característica não disponível");
        location.href = urlBase() + "/general/grade_characteristics";
        return false;
    }
    const c = resultado.dados;
    $("#descricao").val(c.descricao || "");
    $("#descricao_reduzida").val(c.descricao_reduzida || "");
    $("#ordem").val(c.ordem ?? "");
    valores = (c.valores || []).map((v) => ({ ...v }));
    const qtd = Number(c.qtd_grades) || 0;
    $("#uso").text(qtd ? `${qtd} grade(s)` : "Nenhuma grade");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        leitura = modo === "view";
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "carac_grade", registroId: $("#id").val() });
        }
        desenhar();
        if (leitura) return;

        const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
        const mudou = () => { desenhar(); alterado = true; };
        $("#btn_adicionar_valor").on("click", () => {
            valores.push({ codigo: 0, valor: "", valor_reduzido: "", qtd_produtos: 0 });
            mudou();
            $(`#valor_${valores.length - 1}`).trigger("focus");
        });
        $("#lista_valores").on("input", ".vl-campo", function () {
            valores[indice(this)][$(this).data("campo")] = $(this).val();
            alterado = true;
        });
        $("#lista_valores").on("click", ".vl-remover", function () { valores.splice(indice(this), 1); mudou(); });
        $("#lista_valores").on("click", ".vl-subir, .vl-descer", function () {
            const i = indice(this);
            const j = $(this).hasClass("vl-subir") ? i - 1 : i + 1;
            [valores[i], valores[j]] = [valores[j], valores[i]];
            mudou();
        });
        // Enter no último valor adiciona outro; nos demais campos, salva
        $("#form-cadastro").on("keydown", "input", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if ($(this).hasClass("vl-campo") && indice(this) === valores.length - 1 && $(this).val().trim()) $("#btn_adicionar_valor").trigger("click");
            else salvar(modo);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#descricao, #descricao_reduzida, #ordem").on("input", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        if (modo === "create" && !valores.length) {
            valores.push({ codigo: 0, valor: "", valor_reduzido: "", qtd_produtos: 0 });
            desenhar();
        }
        $("#descricao").trigger("focus");
    });
}
