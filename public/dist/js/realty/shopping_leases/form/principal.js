import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { buscarImovel } from "../../../helpers/buscas/imovel.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Cadastro da locação do Shopping (criar, editar e visualizar), como u_cadastroLocacaoCondominio.pas do desktop, com as
 * datas (que o desktop grava com o dia do cadastro). A empresa não muda depois que a locação entrou em ordem de
 * faturamento. A situação é alterada em Mais ações, na listagem. ?copiar=<número> abre a inclusão com os dados de outra
 * locação, sem a empresa. A API confere tudo de novo (422 com a lista dos problemas).
 */

let modo = "create";
let alterado = false;
let registro = null;
let boxes = [];

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const decimal = (v, casas) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

function desenharBoxes() {
    $("#lista_boxes").removeClass("is-invalid");
    if (!boxes.length) {
        $("#lista_boxes").html(`<p class="text-muted mb-0">${leitura() ? "Locação sem box." : "Nenhum box ainda. Use “Adicionar box” para escolher."}</p>`);
        return;
    }
    $("#lista_boxes").html(`<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
        <thead><tr><th>Box</th><th>Proprietário</th><th class="text-right d-none d-md-table-cell">Área (m²)</th>${leitura() ? "" : "<th></th>"}</tr></thead>
        <tbody>${boxes.map((b) => `<tr>
            <td><div class="grid-titulo">${escapar(b.nome)}</div>${b.excluido !== "S" && b.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : ""}</td>
            <td>${b.proprietario_nome ? escapar(b.proprietario_nome) : '<span class="text-muted">Sem proprietário principal</span>'}</td>
            <td class="text-right grid-numero d-none d-md-table-cell">${b.area_interna ? decimal(b.area_interna, 2) : "—"}</td>
            ${leitura() ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-retirar-box" data-box="${escapar(b.box)}" title="Retirar ${escapar(b.nome)}"><i class="fas fa-times"></i><span class="sr-only">Retirar</span></button></td>`}
        </tr>`).join("")}</tbody></table></div>`);
}

function adicionarBox() {
    // Busca de imóvel única do projeto (helpers/buscas/imovel.js): só os ativos
    buscarImovel({
        titulo: "Adicionar box",
        aoSelecionar: (r) => {
            // Código como veio da busca (com COD_HASHED ele não é um número); a API decodifica
            const box = r.codigo;
            if (boxes.some((b) => String(b.box) === String(box) || b.nome === r.identificacao)) return toastr["info"](`${r.identificacao} já está nesta locação.`);
            boxes.push({ box, nome: r.identificacao || `Box ${box}`, ativo: r.ativo, excluido: "N", proprietario_nome: r.proprietario_nome || "", area_interna: Number(r.area_interna) || 0 });
            boxes.sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR", { numeric: true }));
            desenharBoxes();
            marcarAlterado();
        },
    });
}

function escolherLocatario() {
    buscarCliente({
        titulo: "Locatário",
        aoSelecionar: (r) => {
            $("#locatario").val(r.codigo);
            $("#locatario_texto").val(textoCliente(r)).removeClass("is-invalid");
            $("#alerta_locatario").addClass("d-none");
            marcarAlterado();
        },
    });
}

function mostrarAvisos(r) {
    const avisos = [];
    if (r.vencida === "S") avisos.push(`O término (${dataBr(r.termino)}) já passou. A cobrança continua enquanto a locação estiver ativa.`);
    if (r.ativo === "N") avisos.push("Locação inativa: não entra nas ordens de faturamento. Para ativar, use Mais ações na lista de locações.");
    $("#avisos_locacao").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i> ${escapar(a)}</div>`).join(""));
    $("#alerta_locatario").toggleClass("d-none", r.locatario_ativo !== "N").text("Cliente inativo no cadastro.");
}

/** Preenche o formulário. Na cópia: sem empresa, com o início de hoje, e só o que continua válido (cliente e boxes ativos). */
function preencher(r, copia = false) {
    const clienteValido = !copia || r.locatario_ativo !== "N";
    if (clienteValido) {
        $("#locatario").val(r.locatario);
        $("#locatario_texto").val(`${r.locatario} - ${r.locatario_nome || `Cliente ${r.locatario}`}`);
    }
    $("#agrupar_boleto").prop("checked", r.agrupar_boleto === "S");
    $("#observacao").val(r.observacao || "");
    boxes = (r.boxes || []).filter((b) => !copia || (b.excluido !== "S" && b.ativo === "S")).map((b) => ({ ...b }));
    desenharBoxes();
    if (copia) {
        const futuro = r.termino && r.termino > hoje();
        $("#inicio").val(hoje());
        $("#termino").val(futuro ? r.termino : "");
        const fora = (r.boxes || []).length - boxes.length;
        $("#avisos_locacao").removeClass("d-none").html(`<i class="fas fa-copy mr-1"></i> Dados copiados da locação ${escapar(r.numero)} (${escapar(r.empresa_nome || `empresa ${r.filial}`)}). Escolha a empresa e confira o início.`
            + `${clienteValido ? "" : " O locatário está inativo e não foi copiado."}${fora ? ` ${fora} box(es) inativo(s) ou excluído(s) não foram copiados.` : ""}`);
        return;
    }
    registro = r;
    if (!$("#filial option").filter((_, o) => o.value === String(r.filial)).length) $("#filial").append(new Option(`${r.filial} - ${r.empresa_nome}`, r.filial));
    $("#filial").val(String(r.filial));
    $(".tela-cabecalho h1 small").text(`nº ${r.numero}`);
    $("#inicio").val(r.inicio || "");
    $("#termino").val(r.termino || "");
    $("#situacao_texto").html(r.ativo === "S" ? '<span class="badge badge-success">Ativa</span>' : '<span class="badge badge-secondary">Inativa</span>');
    $("#ordens_texto").text(r.ordens ? r.ordens : "Nenhuma");
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");
    mostrarAvisos(r);
    if (modo === "edit" && r.ordens) {
        $("#filial").prop("disabled", true);
        $("#ajuda_filial").text("A locação já está em ordem de faturamento e a empresa não pode mais ser trocada. Se precisar, inative esta locação e cadastre outra.");
    }
}

async function carregarEmpresas() {
    const r = await api_requisicao("GET", "/shp_locacao/opcoes");
    const dados = r.ok ? r.dados : { empresas: [], padrao: 0 };
    dados.empresas.forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return dados.padrao;
}

async function carregar(id, copia = false) {
    const resultado = await api_requisicao("GET", `/shp_locacao/${encodeURIComponent(id)}`);
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar a locação");
        if (!copia) location.href = `${urlBase()}/realty/shopping_leases`;
        return false;
    }
    preencher(resultado.dados, copia);
    return true;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const inicio = $("#inicio").val();
    const termino = $("#termino").val();
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#locatario").val()) pendentes.push({ campo: "#locatario_texto", texto: "Locatário" });
    // Locação antiga do desktop sem início gravado pode continuar assim
    if (!inicio && !(registro && !registro.inicio)) pendentes.push({ campo: "#inicio", texto: "Início" });
    if (inicio && termino && termino <= inicio) pendentes.push({ campo: "#termino", texto: "Término: deve ser depois do início (ou em branco)" });
    if (!boxes.length) pendentes.push({ campo: "#btn_adicionar_box", texto: "Ao menos um box" });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).filter("input, select").addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    if (registro && String(registro.locatario) !== String($("#locatario").val())) {
        const r = await Swal.fire({
            icon: "question", title: "Trocar o locatário?",
            html: `A locação passa a ser cobrada de <b>${escapar($("#locatario_texto").val())}</b>. Os títulos já lançados continuam com o locatário anterior, e a troca fica no histórico dos boxes.`,
            showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        filial: Number($("#filial").val()),
        locatario: $("#locatario").val(),
        inicio: $("#inicio").val(),
        termino: $("#termino").val(),
        agrupar_boleto: $("#agrupar_boleto").is(":checked") ? "S" : "N",
        observacao: $("#observacao").val().trim(),
        boxes: boxes.map((b) => b.box),
    };
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", `/shp_locacao/${encodeURIComponent($("#id").val())}`, dados)
        : await api_requisicao("POST", "/shp_locacao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a locação");
        return;
    }
    alterado = false;
    const d = resultado.dados;
    const titulo = `Locação ${d.numero} ${modo === "edit" ? "atualizada" : "cadastrada"}`;
    const voltar = () => { location.href = `${urlBase()}/realty/shopping_leases${modo === "edit" ? "" : `/view/${encodeURIComponent(d.codigo)}`}`; };
    if ((d.avisos || []).length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${d.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](titulo + ".", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        desenharBoxes();
        const padrao = await carregarEmpresas();
        if (modo === "create") {
            const copiar = $("#copiar").val();
            $("#inicio").val(hoje());
            if (copiar) await carregar(copiar, true);
            else if (padrao) $("#filial").val(String(padrao));
        } else {
            if (!(await carregar($("#id").val()))) return;
            iniciarHistorico({ tabela: "shp_locacoes", registroId: registro.numero });
        }
        if (leitura()) return;

        $("#btn_buscar_locatario, #locatario_texto").on("click", escolherLocatario);
        $("#btn_adicionar_box").on("click", adicionarBox);
        $("#lista_boxes").on("click", ".btn-retirar-box", function () {
            boxes = boxes.filter((b) => String(b.box) !== String($(this).data("box")));
            desenharBoxes();
            marcarAlterado();
        });
        $("#form-locacao").on("input change", marcarAlterado);
        $("#form-locacao").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" ? "#filial" : "#inicio").trigger("focus");
    });
}
