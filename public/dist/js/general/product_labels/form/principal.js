import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { textoMedidas, seloFormato } from "../utils/listagem.js";
import { htmlUso } from "../utils/detalhe.js";
import { converter, desenharPontos } from "../utils/conversor.js";

/*
 * Etiqueta do produto (Nova, Alterar e Ver), como o TFRM_CadastroImagem do desktop: descrição, nome do arquivo e a
 * imagem. A imagem escolhida é convertida aqui para bitmap monocromático (contraste e inversão ajustáveis), com prévia
 * no tamanho real e ampliada; a API confere o formato de novo.
 */

const LIMITE_BYTES = 65535;
let alterado = false;
let registro = null;
let arquivoAtual = null;
let convertida = null;
const tela = () => $(".tela").first();
const url = (caminho) => `${base()}/general/product_labels/${caminho}`;

function mostrarPrevia(src, largura, altura) {
    const zoom = Math.max(1, Math.min(8, Math.floor(320 / Math.max(largura, altura))));
    $("#previa").html(`
        <figure><img src="${src}" class="real" width="${largura}" height="${altura}" alt="Tamanho real"><figcaption>Tamanho real</figcaption></figure>
        <figure><img src="${src}" class="ampliada" width="${largura * zoom}" height="${altura * zoom}" alt="Ampliada"><figcaption>Ampliada ${zoom}×</figcaption></figure>`);
}

/** Converte o arquivo com os ajustes da tela e atualiza a prévia. */
async function reconverter() {
    if (!arquivoAtual) return;
    try {
        convertida = await converter(arquivoAtual, { limiar: Number($("#limiar").val()), inverter: $("#inverter").is(":checked") });
    } catch (e) {
        convertida = null;
        $("#previa").html(`<p class="text-danger mb-0">${escapar(e.message)}</p>`);
        return;
    }
    const canvas = document.createElement("canvas");
    desenharPontos(canvas, convertida.pontos, convertida.largura, convertida.altura);
    mostrarPrevia(canvas.toDataURL("image/png"), convertida.largura, convertida.altura);
    const grande = convertida.bmp.length > LIMITE_BYTES;
    $("#medidas").html(`· ${convertida.largura} × ${convertida.altura} px · ${convertida.bmp.length.toLocaleString("pt-BR")} bytes${grande ? ' <span class="badge badge-danger">acima de 64 KB</span>' : ""}`);
    $("#ajuda_imagem").text(convertida.reduzida ? "A imagem foi reduzida para caber na etiqueta. Preto imprime, branco não." : "Como sai na impressora: preto imprime, branco não.");
}

async function escolherArquivo(arquivo) {
    if (!arquivo) return;
    arquivoAtual = arquivo;
    if (!$("#nome_arquivo").val()) $("#nome_arquivo").val(arquivo.name.replace(/\.[^.]+$/, ".bmp"));
    if (!$("#descricao").val()) $("#descricao").val(arquivo.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").toUpperCase());
    $("#ajustes").prop("hidden", false);
    await reconverter();
    alterado = true;
}

function preencher(d) {
    $("#descricao").val(d.descricao);
    $("#nome_arquivo").val(d.nome_arquivo);
    $("#cadastro").val(dataBr(d.cadastro));
    $("#titulo_codigo").text(`nº ${d.id}`);
    $("#selos_etiqueta").html(seloFormato(d.medidas));
    $("#medidas").text(`· ${textoMedidas(d.medidas)}`);
    if (d.imagem && d.medidas.largura) mostrarPrevia(d.imagem, d.medidas.largura, d.medidas.altura);
    else $("#previa").html('<p class="text-muted mb-0">Sem imagem.</p>');
    if (!d.medidas.monocromatica) $("#ajuda_imagem").html(`<span class="text-warning">${escapar(d.medidas.problema || "A imagem não é monocromática.")}</span> Envie a imagem de novo para converter.`);
    $("#uso_etiqueta").html(htmlUso(d));
}

function validar(modo, d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (modo === "create" && !convertida) p.push(["#area_arquivo", "Escolha a imagem da etiqueta."]);
    if (convertida && convertida.bmp.length > LIMITE_BYTES) p.push(["#area_arquivo", "A imagem passou de 64 KB: use uma imagem menor."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = { descricao: String($("#descricao").val() || "").trim().toUpperCase(), nome_arquivo: String($("#nome_arquivo").val() || "").trim() };
    if (!validar(modo, d)) return;
    if (convertida) d.imagem = `data:image/bmp;base64,${convertida.base64}`;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/etiqueta_produto/${tela().data("id")}`, d) : await api_requisicao("POST", "/etiqueta_produto/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409) $("#descricao").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar a etiqueta");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = url(`view/${r.dados.id}`)), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/etiqueta_produto/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Etiqueta não encontrada." }, "Etiqueta não disponível");
                location.href = url("");
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "imagem", registroId: registro.historico_id });
        } else {
            $("#cadastro").val(new Date().toLocaleDateString("pt-BR"));
        }
        if (modo === "view") {
            $("#menu_etiqueta").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = url(""); } });
            return;
        }
        const $area = $("#area_arquivo");
        $area.on("click keydown", (e) => { if (e.type === "click" || e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#arquivo").trigger("click"); } });
        $("#arquivo").on("change", function () { escolherArquivo(this.files[0]); this.value = ""; });
        $area.on("dragover", (e) => { e.preventDefault(); $area.addClass("arrastando"); })
            .on("dragleave drop", () => $area.removeClass("arrastando"))
            .on("drop", (e) => { e.preventDefault(); escolherArquivo(e.originalEvent.dataTransfer.files[0]); });
        $("#limiar").on("input", function () { $("#valor_limiar").text(`${Math.round((Number(this.value) / 255) * 100)}%`); reconverter(); });
        $("#inverter").on("change", reconverter);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input[type=text]", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $("#descricao").trigger("focus");
    });
}
