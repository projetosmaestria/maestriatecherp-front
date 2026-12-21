import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";

/*
 * Tipo de veículo (Novo, Alterar e Ver), como o TfrmCadTipoVeiculos do desktop: descrição (em maiúsculas) e valor por
 * km, mais o "Ativo" do Maestria ERP (tipo inativo fica fora da sugestão de veículos da previsão de viagem do orçamento). Na
 * visualização mostra onde o tipo é usado. Bancos sem o valor por km ou sem o campo Ativo não mostram o campo.
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};

function preencher(d) {
    $("#descricao").val(d.descricao || "");
    $("#valor_km").val(d.tem_valor_km ? moeda(d.valor_km) : "");
    $("#ativo").prop("checked", d.ativo !== "N");
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_tipo").html([
        d.tem_ativo && d.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : "",
        d.tem_valor_km ? `<span class="badge badge-light border">R$ ${escapar(moeda(d.valor_km))} por km</span>` : "",
    ].join(" "));
    mostrarUso(d);
}

function mostrarUso(d) {
    const u = d.uso;
    $("#texto_uso").text(u.texto === "Sem uso" ? "Este tipo ainda não é usado em veículos, previsões de viagem ou cargas de produto." : `Usado em ${u.texto}.`);
    $("#grupo_veiculos").toggle(d.veiculos.length > 0);
    $("#lista_veiculos").html(d.veiculos.map((v) => `<tr><td class="grid-numero">${escapar(v.codigo)}</td><td>${escapar(v.placa)}</td><td class="small text-muted">${escapar(v.detalhe)}</td></tr>`).join(""));
    $("#mais_veiculos").text(u.veiculos > d.veiculos.length ? `E mais ${u.veiculos - d.veiculos.length} veículo(s).` : "");
}

const coletar = () => ({
    descricao: $("#descricao").val().trim().toUpperCase(), valor_km: $("#valor_km").val(),
    ...($("#grupo_ativo").is(":visible") ? { ativo: $("#ativo").is(":checked") ? "S" : "N" } : {}),
});

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição do tipo de veículo."]);
    const v = lerNumero(d.valor_km);
    if ($("#grupo_valor_km").is(":visible") && (!Number.isFinite(v) || v < 0)) p.push(["#valor_km", "Informe um valor por km válido (zero ou mais)."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise o tipo", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/tipo_veiculos/${tela().data("id")}`, d) : await api_requisicao("POST", "/tipo_veiculos/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Descrição repetida: mostra qual tipo já tem o nome e oferece abri-lo
        if (r.status === 409 && r.dados && r.dados.conflito) {
            $("#descricao").addClass("is-invalid");
            const ok = await Swal.fire({
                icon: "warning", title: "Tipo já cadastrado", text: r.mensagem || r.dados.message,
                showCancelButton: true, confirmButtonText: "Ver o tipo", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/vehicle_types/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar o tipo de veículo");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/vehicle_types/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/tipo_veiculos/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Tipo de veículo não encontrado." }, "Tipo não disponível");
                location.href = `${base()}/general/vehicle_types`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            $("#grupo_valor_km").toggle(!!registro.tem_valor_km);
            $("#grupo_ativo").toggle(!!registro.tem_ativo);
            iniciarHistorico({ tabela: "cad_tipoveiculo", registroId: registro.historico_id });
        } else {
            const filtros = await api_get("/tipo_veiculos/filtros").catch(() => null);
            $("#grupo_valor_km").toggle(!filtros || filtros.valor_km !== false);
            $("#grupo_ativo").toggle(!filtros || filtros.ativo !== false);
        }
        if (modo === "view") {
            $("#menu_tipo").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/vehicle_types`; } });
            return;
        }
        $("#valor_km").on("blur", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(moeda(v));
        });
        $("#descricao").on("input", function () {
            const pos = this.selectionStart;
            this.value = this.value.toUpperCase();
            this.setSelectionRange(pos, pos);
        });
        $("#descricao, #valor_km").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $("#descricao").trigger("focus");
    });
}
