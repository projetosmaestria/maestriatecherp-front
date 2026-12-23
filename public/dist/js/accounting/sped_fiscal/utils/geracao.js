import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { dataHora } from "./formato.js";

/*
 * Janela "Gerar arquivo" do SPED Fiscal: empresa e período, situação do espelho fiscal, finalidade (substituto só com
 * o original concluído ou transmitido), as opções da geração (catálogo opcoes_geracao de GET /contabil_sped_fiscal/
 * opcoes, por grupo, com a explicação, a dependência e o valor inicial) e o contador. "Validar" mostra os bloqueios
 * (impedem gerar) e os avisos (permitem, com confirmação); "Gerar" valida de novo se algo mudou e chama POST /gerar
 * (202): o arquivo é montado em segundo plano e o aviso chega pelo sino.
 */

const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];
const CONTADOR = [
    ["nome", "Nome", "col-12 col-md-6", 100], ["cpf", "CPF", "col-6 col-md-3", 14], ["crc", "CRC", "col-6 col-md-3", 15],
    ["cnpj", "CNPJ do escritório", "col-12 col-md-4", 18], ["fone", "Telefone", "col-6 col-md-4", 20], ["email", "E-mail", "col-12 col-md-4", 255],
    ["cep", "CEP", "col-6 col-md-3", 9], ["endereco", "Endereço", "col-12 col-md-6", 60], ["numero", "Número", "col-6 col-md-3", 10],
    ["complemento", "Complemento", "col-12 col-md-4", 60], ["bairro", "Bairro", "col-12 col-md-4", 60], ["codMun", "Código IBGE do município", "col-12 col-md-4", 7],
];
// Dispositivos do registro 1700 (código do dispositivo autorizado) [conferir no Guia Prático]
const DISPOSITIVOS = [
    ["00", "00 - Formulário de segurança (impressor autônomo)"], ["01", "01 - FS-DA (impressão de DANFE)"], ["02", "02 - Formulário de segurança (NF-e)"],
    ["03", "03 - Formulário contínuo"], ["04", "04 - Blocos"], ["05", "05 - Jogos soltos"],
];
// Grupos abertos ao abrir a janela; os demais ficam recolhidos
const GRUPOS_ABERTOS = new Set(["Arquivo", "Documentos"]);

let estado = null;

const mesBr = (ano, mes) => `${String(mes).padStart(2, "0")}/${ano}`;
const idCampo = (chave) => `gs_${chave}`;

function htmlJanela() {
    return `
        <div class="modal fade" id="modal-gerar-sped" tabindex="-1" role="dialog" aria-labelledby="titulo_gerar_sped" aria-hidden="true" data-backdrop="static">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_gerar_sped">Gerar SPED Fiscal</h5>
                        <div class="grid-subtitulo">EFD ICMS/IPI da empresa e do mês, a partir do espelho fiscal</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="row">
                            <div class="col-12 col-md-6"><div class="form-group">
                                <label for="gs_filial" class="obrigatorio">Empresa</label>
                                <select id="gs_filial" class="form-control"></select>
                            </div></div>
                            <div class="col-12 col-sm-6 col-md-3"><div class="form-group">
                                <label for="gs_periodo" class="obrigatorio">Período</label>
                                <input type="month" id="gs_periodo" class="form-control" min="2009-01" max="2099-12">
                            </div></div>
                            <div class="col-12 col-sm-6 col-md-3"><div class="form-group">
                                <label class="obrigatorio">Finalidade</label>
                                <div id="gs_finalidades" role="radiogroup" aria-label="Finalidade do arquivo"></div>
                            </div></div>
                        </div>
                        <div id="gs_estado" aria-live="polite"></div>
                        <div id="gs_opcoes" class="secoes-recolhiveis"></div>
                        <div id="gs_resultado" aria-live="polite"></div>
                    </div>
                    <div class="modal-footer flex-wrap">
                        <button type="button" class="btn btn-outline-secondary mr-auto" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-outline-primary" id="gs_validar"><i class="fas fa-clipboard-check mr-1"></i>Validar</button>
                        <button type="button" class="btn btn-primary" id="gs_gerar"><i class="fas fa-file-export mr-1"></i>Gerar</button>
                    </div>
                </div>
            </div>
        </div>`;
}

/* ------------------------------------------------------------------ campos das opções */

function linhaLista(tipo, chave, item = {}) {
    const v = (k) => escapar(item[k] ?? "");
    const remover = `<button type="button" class="btn btn-sm btn-light border gs-remover-linha" title="Remover"><i class="fas fa-trash-alt"></i></button>`;
    if (tipo === "ajustes_ipi") {
        return `<div class="form-row align-items-end gs-linha mb-2">
            <div class="col-6 col-md-2"><label class="small mb-0">Tipo</label><select class="form-control form-control-sm" data-campo="indAj">
                <option value="0" ${String(item.indAj) === "0" ? "selected" : ""}>Débito</option><option value="1" ${String(item.indAj) === "1" ? "selected" : ""}>Crédito</option></select></div>
            <div class="col-6 col-md-2"><label class="small mb-0">Código</label><input class="form-control form-control-sm grid-numero" data-campo="codigo" maxlength="3" inputmode="numeric" value="${v("codigo")}"></div>
            <div class="col-12 col-md-5"><label class="small mb-0">Descrição</label><input class="form-control form-control-sm" data-campo="descricao" maxlength="255" value="${v("descricao")}"></div>
            <div class="col-8 col-md-2"><label class="small mb-0">Valor</label><input class="form-control form-control-sm text-right" data-campo="valor" type="number" min="0" step="0.01" value="${v("valor")}"></div>
            <div class="col-4 col-md-1 text-right">${remover}</div></div>`;
    }
    if (tipo === "documentos_papel") {
        return `<div class="form-row align-items-end gs-linha mb-2">
            <div class="col-12 col-md-4"><label class="small mb-0">Dispositivo</label><select class="form-control form-control-sm" data-campo="codDisp">
                ${DISPOSITIVOS.map(([c, t]) => `<option value="${c}" ${String(item.codDisp) === c ? "selected" : ""}>${t}</option>`).join("")}</select></div>
            <div class="col-4 col-md-2"><label class="small mb-0">Modelo</label><input class="form-control form-control-sm" data-campo="modelo" maxlength="2" value="${v("modelo")}"></div>
            <div class="col-4 col-md-2"><label class="small mb-0">Série</label><input class="form-control form-control-sm" data-campo="serie" maxlength="4" value="${v("serie")}"></div>
            <div class="col-4 col-md-3"><label class="small mb-0">Nº da autorização</label><input class="form-control form-control-sm grid-numero" data-campo="numAut" maxlength="60" inputmode="numeric" value="${v("numAut")}"></div>
            <div class="col-12 col-md-1 text-right">${remover}</div></div>`;
    }
    // ajustes (E111, E115, E220, E311): código de 8 caracteres começando pela UF, descrição e valor
    return `<div class="form-row align-items-end gs-linha mb-2">
        <div class="col-6 col-md-3"><label class="small mb-0">Código</label><input class="form-control form-control-sm grid-numero gs-codigo" data-campo="codigo" maxlength="8" spellcheck="false" value="${v("codigo")}" placeholder="${chave === "ajustesSt" || chave === "ajustesDifal" ? "UF + código" : "Ex.: PR020211"}"></div>
        <div class="col-12 col-md-5 order-3 order-md-2"><label class="small mb-0">Descrição complementar</label><input class="form-control form-control-sm" data-campo="descricao" maxlength="255" value="${v("descricao")}"></div>
        <div class="col-6 col-md-3 order-2 order-md-3"><label class="small mb-0">Valor</label><input class="form-control form-control-sm text-right" data-campo="valor" type="number" min="0" step="0.01" value="${v("valor")}"></div>
        <div class="col-12 col-md-1 order-4 text-right">${remover}</div></div>`;
}

function campoOpcao(o, padroes, dados) {
    const id = idCampo(o.chave);
    const valor = padroes[o.chave];
    const ajuda = o.explicacao ? `<div class="ajuda">${escapar(o.explicacao)}</div>` : "";
    const depende = o.depende ? ` data-depende="${escapar([].concat(o.depende).join(" "))}"` : "";
    const abre = `<div class="gs-opcao col-12${["sn", "lista", "numero", "texto", "inventario"].includes(o.tipo) ? " col-lg-6" : ""}" data-chave="${escapar(o.chave)}" data-tipo="${escapar(o.tipo)}"${depende}><div class="form-group">`;
    const fecha = "</div></div>";
    switch (o.tipo) {
        case "sn":
            return `${abre}<div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="${id}" ${valor ? "checked" : ""}>
                <label class="custom-control-label" for="${id}">${escapar(o.rotulo)}</label></div>${ajuda}${fecha}`;
        case "lista":
            return `${abre}<label for="${id}">${escapar(o.rotulo)}</label><select id="${id}" class="form-control">
                ${(o.valores || []).map((x) => `<option value="${escapar(x.valor)}" ${String(x.valor) === String(valor ?? "") ? "selected" : ""}>${escapar(x.texto)}</option>`).join("")}</select>${ajuda}${fecha}`;
        case "numero":
            return `${abre}<label for="${id}">${escapar(o.rotulo)}</label><input type="number" id="${id}" class="form-control" min="0" step="${o.chave === "contaInventario" ? "1" : "0.01"}"
                value="${valor === null || valor === undefined ? "" : escapar(valor)}" placeholder="${o.chave === "saldoCredorAnterior" ? "Do arquivo do mês anterior" : ""}">${ajuda}${fecha}`;
        case "texto":
            return `${abre}<label for="${id}">${escapar(o.rotulo)}</label><input type="text" id="${id}" class="form-control" maxlength="4" value="${escapar(valor ?? "")}">${ajuda}${fecha}`;
        case "inventario": {
            const inventarios = Array.isArray(dados.inventarios) ? dados.inventarios : [];
            const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
            return `${abre}<label for="${id}">${escapar(o.rotulo)}</label><select id="${id}" class="form-control">
                <option value="">${escapar(o.vazio || "Não informar inventário (sem bloco H)")}</option>
                ${inventarios.map((i) => `<option value="${escapar(i.codigo)}" ${String(valor) === String(i.codigo) ? "selected" : ""}>Inventário ${escapar(i.codigo)} · até ${dataBr(i.data_final)} · ${Number(i.itens).toLocaleString("pt-BR")} itens · ${moeda(i.valor)}</option>`).join("")}
                </select>${inventarios.length ? "" : '<div class="ajuda">A empresa não tem inventário encerrado.</div>'}${ajuda}${fecha}`;
        }
        case "ufs":
            return `${abre}<label for="${id}">${escapar(o.rotulo)}</label><select id="${id}" class="form-control gs-ufs" multiple>
                ${UFS.map((uf) => `<option value="${uf}" ${(valor || []).includes(uf) ? "selected" : ""}>${uf}</option>`).join("")}</select>${ajuda}${fecha}`;
        case "ajustes":
        case "ajustes_ipi":
        case "documentos_papel":
            return `${abre}<label>${escapar(o.rotulo)}</label>${ajuda}<div class="gs-lista mt-2" id="${id}">${(valor || []).map((x) => linhaLista(o.tipo, o.chave, x)).join("")}</div>
                <button type="button" class="btn btn-sm btn-outline-secondary gs-incluir-linha" data-tipo="${escapar(o.tipo)}" data-chave="${escapar(o.chave)}"><i class="fas fa-plus mr-1"></i>Incluir</button>${fecha}`;
        case "contador": {
            const c = dados.contador || {};
            const resumo = c.nome ? `${escapar(c.nome)}${c.crc ? ` · CRC ${escapar(c.crc)}` : ""}${c.cpf ? ` · CPF ${escapar(c.cpf)}` : ""}` : '<span class="text-warning">A empresa não tem contador cadastrado.</span>';
            return `${abre}<div class="mb-2"><span class="text-muted">Contador do cadastro da empresa:</span> ${resumo}</div>
                <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="gs_outro_contador">
                <label class="custom-control-label" for="gs_outro_contador">Informar outro contador só neste arquivo</label></div>${ajuda}
                <div class="form-row d-none mt-2" id="gs_contador_campos">${CONTADOR.map(([k, rotulo, col, max]) => `<div class="${col}"><div class="form-group">
                    <label for="gs_contador_${k}" class="small mb-0">${rotulo}</label><input type="text" id="gs_contador_${k}" class="form-control form-control-sm" data-contador="${k}" maxlength="${max}" value="${escapar(c[k] ?? "")}"></div></div>`).join("")}
                </div>${fecha}`;
        }
        default:
            return "";
    }
}

function desenharOpcoes(dados) {
    const catalogo = Array.isArray(dados.opcoes_geracao) ? dados.opcoes_geracao : [];
    const padroes = dados.padroes || {};
    const grupos = [];
    catalogo.forEach((o) => {
        let g = grupos.find((x) => x.nome === o.grupo);
        if (!g) grupos.push((g = { nome: o.grupo, itens: [] }));
        g.itens.push(o);
    });
    $("#gs_opcoes").html(grupos.map((g, i) => {
        const aberto = GRUPOS_ABERTOS.has(g.nome);
        const id = `gs_grupo_${i}`;
        return `<div class="card mb-2">
            <div class="card-header"><a data-toggle="collapse" href="#${id}" role="button" aria-expanded="${aberto}" aria-controls="${id}" class="${aberto ? "" : "collapsed"}">
                <span>${escapar(g.nome)}</span><i class="fas fa-angle-down"></i></a></div>
            <div id="${id}" class="collapse ${aberto ? "show" : ""}"><div class="card-body pb-1"><div class="row">${g.itens.map((o) => campoOpcao(o, padroes, dados)).join("")}</div></div></div>
        </div>`;
    }).join(""));
    const $ufs = $("#gs_opcoes .gs-ufs");
    if ($.fn.select2 && $ufs.length) $ufs.select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Nenhuma UF", dropdownParent: $("#modal-gerar-sped") });
    aplicarDependencias();
}

/** Opção com `depende` só aparece quando uma das opções de que depende está marcada (sn) ou escolhida (inventário). */
function aplicarDependencias() {
    $("#gs_opcoes .gs-opcao[data-depende]").each(function () {
        const ativo = $(this).attr("data-depende").split(" ").some((chave) => {
            const pai = $(`#gs_opcoes .gs-opcao[data-chave="${chave}"]`);
            return pai.attr("data-tipo") === "sn" ? pai.find("input[type=checkbox]").is(":checked") : !!pai.find("select, input").first().val();
        });
        $(this).toggleClass("d-none", !ativo).attr("data-inativo", ativo ? null : "S");
    });
}

function lerLista($lista) {
    return $lista.find(".gs-linha").map(function () {
        const item = {};
        $(this).find("[data-campo]").each(function () {
            const campo = $(this).attr("data-campo");
            let v = String($(this).val() ?? "").trim();
            if (campo === "codigo") v = v.replace(/\s+/g, "").toUpperCase();
            item[campo] = campo === "valor" ? (v === "" ? "" : Number(v)) : v;
        });
        return Object.values(item).some((v) => v !== "" && v !== "0" && v !== "00") ? item : null;
    }).get().filter(Boolean);
}

/** Opções escolhidas, no formato aceito pela API (lerOpcoes do controller). */
function lerOpcoes() {
    const opcoes = {};
    $("#gs_opcoes .gs-opcao").each(function () {
        if ($(this).attr("data-inativo") === "S") return;
        const chave = $(this).attr("data-chave");
        const tipo = $(this).attr("data-tipo");
        const $campo = $(`#${idCampo(chave)}`);
        switch (tipo) {
            case "sn": opcoes[chave] = $campo.is(":checked"); break;
            case "lista": case "texto": if ($campo.val()) opcoes[chave] = String($campo.val()).trim(); break;
            case "numero": if ($campo.val() !== "") opcoes[chave] = Number($campo.val()); break;
            case "inventario": if ($campo.val()) opcoes[chave] = Number($campo.val()); break;
            case "ufs": opcoes[chave] = $campo.val() || []; break;
            case "ajustes": case "ajustes_ipi": case "documentos_papel": opcoes[chave] = lerLista($campo); break;
            case "contador":
                if ($("#gs_outro_contador").is(":checked")) {
                    opcoes.contador = {};
                    $("#gs_contador_campos [data-contador]").each(function () { opcoes.contador[$(this).attr("data-contador")] = String($(this).val()).trim(); });
                }
                break;
            default:
        }
    });
    return opcoes;
}

function lerPedido() {
    const [ano, mes] = String($("#gs_periodo").val() || "").split("-").map(Number);
    return { filial: Number($("#gs_filial").val()) || null, ano, mes, finalidade: $("input[name=gs_finalidade]:checked").val() ?? "", opcoes: lerOpcoes() };
}

/* ------------------------------------------------------------------ estado do período */

function desenharEstado(dados) {
    const e = dados.espelho || {};
    const partes = [];
    if (!e.sincronizado) {
        const aviso = avisoPermissao("espelho");
        const link = `<a ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${window.base_url || ""}/accounting/tax_mirror"`} class="alert-link">Abrir o espelho fiscal</a>`;
        partes.push(`<div class="alert alert-warning py-2"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(e.mensagem || "O espelho fiscal do período não está sincronizado.")} ${link}</div>`);
    } else if (e.mensagem) {
        partes.push(`<div class="alert alert-info py-2"><i class="fas fa-info-circle mr-1"></i>${escapar(e.mensagem)}</div>`);
    } else {
        partes.push(`<div class="alert alert-success py-2"><i class="fas fa-check-circle mr-1"></i>Espelho fiscal sincronizado: ${Number(e.notas_no_espelho || 0).toLocaleString("pt-BR")} nota(s) no período.</div>`);
    }
    if (dados.aviso_leiaute) partes.push(`<div class="alert alert-danger py-2">${escapar(dados.aviso_leiaute)}</div>`);
    const geracoes = Array.isArray(dados.geracoes_do_periodo) ? dados.geracoes_do_periodo : [];
    const info = [`Leiaute ${escapar(dados.versao_leiaute || "—")}`];
    if (geracoes.length) {
        const transmitida = geracoes.find((g) => g.situacao === "T");
        info.push(transmitida
            ? `original transmitida em ${escapar(dataHora(transmitida.data_transmissao, false))}: este período só aceita substituto`
            : `${geracoes.length} arquivo(s) já gerado(s) neste período`);
    }
    partes.push(`<p class="grid-subtitulo mb-3">${info.join(" · ")}</p>`);
    $("#gs_estado").html(partes.join(""));
}

function desenharFinalidades(dados, preferida) {
    const lista = Array.isArray(dados.finalidades) ? dados.finalidades : [];
    if (!lista.length) {
        $("#gs_finalidades").html('<div class="text-muted small">Nenhuma: aguarde o arquivo em processamento do período.</div>');
        return;
    }
    const escolhida = lista.some((f) => f.valor === preferida) ? preferida : lista[0].valor;
    $("#gs_finalidades").html(lista.map((f) => `<div class="custom-control custom-radio custom-control-inline">
        <input type="radio" class="custom-control-input" name="gs_finalidade" id="gs_finalidade_${escapar(f.valor)}" value="${escapar(f.valor)}" ${f.valor === escolhida ? "checked" : ""}>
        <label class="custom-control-label" for="gs_finalidade_${escapar(f.valor)}">${escapar(f.texto)}</label></div>`).join(""));
    if (preferida === "1" && escolhida !== "1") {
        $("#gs_finalidades").append('<div class="ajuda text-warning">Substituto só depois que o original do período estiver concluído ou transmitido.</div>');
    }
}

async function carregarPeriodo(preferida) {
    const p = lerPedido();
    if (!p.filial || !p.ano || !p.mes) return;
    $("#gs_estado").html('<div class="text-muted mb-3"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo o período…</div>');
    $("#gs_opcoes, #gs_resultado").html("");
    estado.validado = null;
    const r = await api_requisicao("GET", `/contabil_sped_fiscal/opcoes?${new URLSearchParams({ filial: p.filial, ano: p.ano, mes: p.mes })}`);
    if (!r.ok) {
        $("#gs_estado").html(`<div class="alert alert-warning">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar as opções do período.")}</div>`);
        return;
    }
    estado.dados = r.dados;
    desenharEstado(r.dados);
    desenharFinalidades(r.dados, preferida);
    desenharOpcoes(r.dados);
}

/* ------------------------------------------------------------------ validação e geração */

function listaResultado(itens, cor, icone) {
    return `<ul class="list-unstyled mb-0">${itens.map((b) => `
        <li class="border-left border-${cor} pl-2 mb-2">
            <div class="small text-muted"><i class="fas ${icone} mr-1 text-${cor}"></i>${escapar(b.grupo || "Arquivo")}${b.registro ? ` (${escapar(b.registro)})` : ""}${b.quantidade > 1 ? ` · ${Number(b.quantidade).toLocaleString("pt-BR")} ocorrências` : ""}</div>
            <div>${escapar(b.mensagem)}</div>
            ${(b.exemplos || []).length ? `<div class="small text-muted text-break">Ex.: ${escapar(b.exemplos.slice(0, 5).join("; "))}</div>` : ""}
        </li>`).join("")}</ul>`;
}

function desenharResultado(v) {
    const bloqueios = v.bloqueios || [];
    const avisos = v.avisos || [];
    const resumo = v.resumo || {};
    const partes = [];
    if (!bloqueios.length) {
        partes.push(`<div class="alert alert-success py-2 mb-2"><i class="fas fa-check-circle mr-1"></i>Pode gerar${resumo.linhas ? `: o arquivo terá ${Number(resumo.linhas).toLocaleString("pt-BR")} linhas (leiaute ${escapar(resumo.versao_leiaute || "")}, perfil ${escapar(resumo.perfil || "")})` : ""}${avisos.length ? `, com ${avisos.length} aviso(s) para conferir` : ""}.</div>`);
    } else {
        partes.push(`<div class="alert alert-danger py-2 mb-2"><i class="fas fa-times-circle mr-1"></i>${bloqueios.length} problema(s) impedem gerar o arquivo. Corrija e valide de novo.</div>`);
        partes.push(`<div class="card mb-2"><div class="card-body pb-1">${listaResultado(bloqueios, "danger", "fa-times-circle")}</div></div>`);
    }
    if (avisos.length) {
        partes.push(`<div class="card mb-2"><div class="card-header"><a data-toggle="collapse" href="#gs_avisos" role="button" aria-expanded="${!bloqueios.length}">
            <span class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>${avisos.length} aviso(s): não impedem gerar</span><i class="fas fa-angle-down"></i></a></div>
            <div id="gs_avisos" class="collapse ${bloqueios.length ? "" : "show"}"><div class="card-body pb-1">${listaResultado(avisos, "warning", "fa-exclamation-triangle")}</div></div></div>`);
    }
    $("#gs_resultado").html(`<h3 class="h6 mt-3">Validação</h3>${partes.join("")}`);
    const el = document.getElementById("gs_resultado");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function conferirPedido(p) {
    const faltam = [];
    if (!p.filial) faltam.push("Empresa");
    if (!p.ano || !p.mes) faltam.push("Período");
    if (p.finalidade === "") faltam.push("Finalidade");
    if (!faltam.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltam.map((f) => `<li>${f}</li>`).join("")}</ul>` });
    return false;
}

async function validar() {
    const p = lerPedido();
    if (!conferirPedido(p)) return null;
    const $b = $("#gs_validar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Validando…');
    const r = await api_requisicao("POST", "/contabil_sped_fiscal/validar", p);
    $b.prop("disabled", false).html('<i class="fas fa-clipboard-check mr-1"></i>Validar');
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível validar");
        return null;
    }
    estado.validado = { pedido: JSON.stringify(p), resultado: r.dados };
    desenharResultado(r.dados);
    return r.dados;
}

async function gerar() {
    const p = lerPedido();
    if (!conferirPedido(p)) return;
    // Valida de novo se as escolhas mudaram depois da última validação
    let v = estado.validado && estado.validado.pedido === JSON.stringify(p) ? estado.validado.resultado : await validar();
    if (!v) return;
    if ((v.bloqueios || []).length) {
        Swal.fire({ icon: "error", title: "O arquivo não pode ser gerado", text: `${v.bloqueios.length} problema(s) impedem a geração. Veja a lista na janela, corrija e valide de novo.`, confirmButtonColor: "#375265" });
        return;
    }
    const avisos = (v.avisos || []).length;
    const finalidade = p.finalidade === "1" ? "substituto" : "original";
    const confirmar = await Swal.fire({
        icon: avisos ? "warning" : "question",
        title: `Gerar o SPED Fiscal ${mesBr(p.ano, p.mes)}?`,
        html: `${escapar($("#gs_filial option:selected").text())} · arquivo ${finalidade}.${avisos ? `<br><br><b>${avisos} aviso(s)</b> não impedem a geração: confira se estão certos antes de transmitir.` : ""}<br><br>O arquivo é gerado em segundo plano e você recebe um aviso no sino quando estiver pronto.`,
        showCancelButton: true, confirmButtonText: avisos ? "Gerar mesmo assim" : "Gerar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirmar.isConfirmed) return;
    const r = await api_requisicao("POST", "/contabil_sped_fiscal/gerar", p);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível iniciar a geração");
        return;
    }
    estado.gerado = true;
    $("#modal-gerar-sped").modal("hide");
    toastr["success"](r.dados.message || "Geração iniciada. Você recebe um aviso no sino quando o arquivo estiver pronto.", "SPED Fiscal");
    if (estado.aoGerar) estado.aoGerar(r.dados.id, p);
}

/**
 * Abre a janela. empresas = [{ valor, texto }]; filial/ano/mes sugeridos (senão o mês anterior da primeira empresa);
 * finalidade "1" para o substituto; aoGerar(id, pedido) depois do 202.
 */
export async function abrirGeracao({ empresas, filial, ano, mes, finalidade = "0", aoGerar }) {
    $("#modal-gerar-sped").remove();
    $("body").append(htmlJanela());
    const $m = $("#modal-gerar-sped");
    estado = { dados: null, validado: null, aoGerar, gerado: false };
    $("#gs_filial").html((empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join(""));
    if (filial) $("#gs_filial").val(String(filial));
    if (!ano || !mes) {
        const hoje = new Date();
        const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        ano = anterior.getFullYear();
        mes = anterior.getMonth() + 1;
    }
    $("#gs_periodo").val(`${ano}-${String(mes).padStart(2, "0")}`);

    $m.on("change", "#gs_filial, #gs_periodo", () => carregarPeriodo($("input[name=gs_finalidade]:checked").val() || finalidade));
    $m.on("change", "#gs_opcoes input, #gs_opcoes select", aplicarDependencias);
    $m.on("change", "#gs_outro_contador", function () { $("#gs_contador_campos").toggleClass("d-none", !this.checked); });
    $m.on("click", ".gs-incluir-linha", function () {
        const $lista = $(`#${idCampo($(this).attr("data-chave"))}`);
        $lista.append(linhaLista($(this).attr("data-tipo"), $(this).attr("data-chave")));
        $lista.find(".gs-linha:last [data-campo]").first().trigger("focus");
    });
    $m.on("click", ".gs-remover-linha", function () { $(this).closest(".gs-linha").remove(); });
    $m.on("input", ".gs-codigo", function () { this.value = this.value.replace(/\s+/g, "").toUpperCase(); });
    $m.on("click", "#gs_validar", validar);
    $m.on("click", "#gs_gerar", gerar);
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");
    await carregarPeriodo(finalidade);
}
