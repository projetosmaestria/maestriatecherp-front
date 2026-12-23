import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarLocalidade, textoLocalidade } from "../../../helpers/buscas/localidade.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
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

// Listas digitadas para o mês (bloco 1): o grupo abre quando já vem preenchido do último arquivo do período
const LISTAS_DO_MES = new Set(["exportacoes", "valores_agregados"]);

const EXEMPLO_DUE = "Ex.: 26BR0001234567";

let estado = null;
let sequencia = 0;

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

const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const opcao = (valor, texto, escolhido) => `<option value="${escapar(valor)}" ${String(valor) === String(escolhido ?? "") ? "selected" : ""}>${escapar(texto)}</option>`;
const catalogoDe = (chave) => (estado.dados.opcoes_geracao || []).find((o) => o.chave === chave) || {};

/** Exportação averbada (1100) com as notas dela (1105). O registro de exportação (RE) só existe na DE. */
function linhaExportacao(item) {
    const n = ++sequencia;
    const o = catalogoDe("exportacoes");
    const documento = item.documento ?? "2";
    const escolhidas = new Set((item.notas || []).map(Number));
    const notas = estado.dados.notas_exportacao || [];
    const campo = (chave, rotulo, colunas, html, obrigatorio = true) => `<div class="${colunas} mb-2"><label class="small mb-0${obrigatorio ? " obrigatorio" : ""}" for="gs_exp_${n}_${chave}">${rotulo}</label>${html(`id="gs_exp_${n}_${chave}" data-campo="${chave}"`)}</div>`;
    const entrada = (chave, extra) => (attr) => `<input class="form-control form-control-sm" ${attr} ${extra} value="${escapar(item[chave] ?? "")}">`;
    const selecao = (opcoes) => (attr) => `<select class="form-control form-control-sm" ${attr}>${opcoes}</select>`;
    const re = documento === "0" ? "" : " d-none";
    return `<div class="gs-linha gs-exportacao border rounded p-2 mb-2"><div class="form-row">
        ${campo("documento", "Declaração", "col-12 col-lg-4", selecao((o.documentos || []).map((d) => opcao(d.valor, d.texto, documento)).join("")))}
        ${campo("numero", "Número da declaração", "col-12 col-sm-6 col-lg-3", entrada("numero", `maxlength="20" spellcheck="false" placeholder="${documento === "2" ? EXEMPLO_DUE : ""}"`))}
        ${campo("data", "Data da declaração", "col-6 col-sm-6 col-lg-2", entrada("data", 'type="date"'))}
        ${campo("natureza", "Exportação", "col-6 col-lg-3", selecao(opcao("0", "Direta", item.natureza ?? "0") + opcao("1", "Indireta", item.natureza)))}
        ${campo("numeroRe", "Registro de exportação (RE)", `col-6 col-lg-4 gs-re${re}`, entrada("numeroRe", 'maxlength="15" inputmode="numeric"'))}
        ${campo("dataRe", "Data do RE", `col-6 col-lg-3 gs-re${re}`, entrada("dataRe", 'type="date"'))}
        ${campo("dataAverbacao", "Data da averbação", "col-6 col-lg-3", entrada("dataAverbacao", 'type="date"'))}
        ${campo("tipoConhecimento", "Tipo do conhecimento", "col-6 col-lg-3", selecao(opcao("", "Selecione", item.tipoConhecimento) + (o.conhecimentos || []).map((c) => opcao(c.valor, c.texto, item.tipoConhecimento)).join("")))}
        ${campo("conhecimento", "Nº do conhecimento", "col-6 col-lg-3", entrada("conhecimento", 'maxlength="18"'), false)}
        ${campo("dataConhecimento", "Data do conhecimento", "col-6 col-lg-3", entrada("dataConhecimento", 'type="date"'), false)}
        ${campo("notas", "Notas de exportação", "col-12 col-lg-8", (attr) => `<select class="form-control form-control-sm gs-notas" multiple ${attr}>
            ${notas.map((x) => `<option value="${x.codigo}" data-pais="${escapar(x.pais)}" ${escolhidas.has(x.codigo) ? "selected" : ""}>${escapar(`NF ${x.numero}/${x.serie} · ${dataBr(x.emissao)} · ${x.cliente} · ${moeda(x.valor)}`)}</option>`).join("")}</select>`)}
        ${campo("pais", "País (SISCOMEX)", "col-6 col-lg-2", entrada("pais", 'maxlength="3" inputmode="numeric" placeholder="Ex.: 249" title="Código do país com 3 algarismos, na tabela do SISCOMEX"'))}
        <div class="col-6 col-lg-2 mb-2 d-flex align-items-end justify-content-end"><button type="button" class="btn btn-sm btn-light border gs-remover-linha" title="Remover a exportação"><i class="fas fa-trash-alt mr-1"></i>Remover</button></div>
    </div></div>`;
}

/** Valor agregado por município (1400): item da tabela do estado ou produto. */
function linhaValorAgregado(item) {
    const n = ++sequencia;
    const doProduto = item.origem === "PRODUTO";
    const busca = (tipo, campo, valor, texto, vazio) => `<div class="input-group input-group-sm">
        <button type="button" class="form-control form-control-sm h-auto text-left text-truncate gs-busca${valor ? "" : " text-muted"}" id="gs_va_${n}_${tipo}" data-busca="${tipo}" data-vazio="${vazio}">${escapar(texto || valor || vazio)}</button>
        <div class="input-group-append"><button type="button" class="btn btn-default gs-busca" data-busca="${tipo}" title="Buscar" aria-label="${vazio}"><i class="fa fa-search"></i></button></div></div>
        <input type="hidden" data-campo="${campo}" value="${escapar(valor ?? "")}"><input type="hidden" data-campo="${campo}Texto" value="${escapar(texto ?? "")}">`;
    // Santa Catarina só aceita o código da tabela do estado (Guia Prático, registro 1400)
    const origens = opcao("TABELA", "Tabela do estado", item.origem) + (estado.dados.uf !== "SC" || doProduto ? opcao("PRODUTO", "Produto", item.origem) : "");
    return `<div class="gs-linha gs-valor-agregado border rounded p-2 mb-2"><div class="form-row align-items-end">
        <div class="col-12 col-lg-2 mb-2"><label class="small mb-0" for="gs_va_${n}_origem">Origem do item</label><select class="form-control form-control-sm" id="gs_va_${n}_origem" data-campo="origem">${origens}</select></div>
        <div class="col-12 col-lg-4 mb-2"><label class="small mb-0 obrigatorio" for="gs_va_${n}_${doProduto ? "produto" : "codigo"}">Item</label>
            <div class="gs-item-tabela${doProduto ? " d-none" : ""}"><input class="form-control form-control-sm" id="gs_va_${n}_codigo" data-campo="itemTabela" maxlength="60" spellcheck="false" placeholder="Código da tabela do estado" value="${doProduto ? "" : escapar(item.item ?? "")}"></div>
            <div class="gs-item-produto${doProduto ? "" : " d-none"}">${busca("produto", "itemProduto", doProduto ? item.item : "", doProduto ? item.itemTexto : "", "Selecionar produto")}</div></div>
        <div class="col-12 col-lg-3 mb-2"><label class="small mb-0 obrigatorio" for="gs_va_${n}_municipio">Município</label>${busca("municipio", "municipio", item.municipio, item.municipioTexto, "Selecionar cidade")}</div>
        <div class="col-8 col-lg-2 mb-2"><label class="small mb-0 obrigatorio" for="gs_va_${n}_valor">Valor</label><input class="form-control form-control-sm text-right" id="gs_va_${n}_valor" data-campo="valor" type="number" min="0" step="0.01" value="${escapar(item.valor ?? "")}"></div>
        <div class="col-4 col-lg-1 mb-2 text-right"><button type="button" class="btn btn-sm btn-light border gs-remover-linha" title="Remover"><i class="fas fa-trash-alt"></i></button></div>
    </div></div>`;
}

function linhaLista(tipo, chave, item = {}) {
    if (tipo === "exportacoes") return linhaExportacao(item);
    if (tipo === "valores_agregados") return linhaValorAgregado(item);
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
        case "exportacoes":
        case "valores_agregados":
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
        const aberto = GRUPOS_ABERTOS.has(g.nome) || g.itens.some((o) => LISTAS_DO_MES.has(o.tipo) && (padroes[o.chave] || []).length);
        const id = `gs_grupo_${i}`;
        return `<div class="card mb-2">
            <div class="card-header"><a data-toggle="collapse" href="#${id}" role="button" aria-expanded="${aberto}" aria-controls="${id}" class="${aberto ? "" : "collapsed"}">
                <span>${escapar(g.nome)}</span><i class="fas fa-angle-down"></i></a></div>
            <div id="${id}" class="collapse ${aberto ? "show" : ""}"><div class="card-body pb-1"><div class="row">${g.itens.map((o) => campoOpcao(o, padroes, dados)).join("")}</div></div></div>
        </div>`;
    }).join(""));
    const $ufs = $("#gs_opcoes .gs-ufs");
    if ($.fn.select2 && $ufs.length) $ufs.select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Nenhuma UF", dropdownParent: $("#modal-gerar-sped") });
    prepararNotas($("#gs_opcoes"));
    aplicarDependencias();
}

function prepararNotas($escopo) {
    if (!$.fn.select2) return;
    const vazio = (estado.dados.notas_exportacao || []).length ? "Escolha as notas" : "Nenhuma nota de exportação nos últimos 12 meses";
    $escopo.find(".gs-notas").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: vazio, dropdownParent: $("#modal-gerar-sped") });
}

/** Busca do município (do estado da empresa) ou do produto numa linha do valor agregado. */
function buscarNaLinha($linha, tipo) {
    const campo = tipo === "produto" ? "itemProduto" : "municipio";
    const gravar = (valor, texto) => {
        const $botao = $linha.find(`button.form-control[data-busca="${tipo}"]`);
        $linha.find(`[data-campo="${campo}"]`).val(valor);
        $linha.find(`[data-campo="${campo}Texto"]`).val(texto);
        $botao.text(texto || $botao.attr("data-vazio")).toggleClass("text-muted", !texto);
    };
    const comum = { aoLimpar: () => gravar("", ""), temValor: () => !!$linha.find(`[data-campo="${campo}"]`).val() };
    if (tipo === "produto") buscarProduto({ ...comum, titulo: "Produto do valor agregado", params: {}, aoSelecionar: (p) => gravar(String(p.codigo), textoProduto(p)) });
    else buscarLocalidade({ ...comum, titulo: "Município do valor agregado", params: estado.dados.uf ? { uf: estado.dados.uf } : {}, aoSelecionar: (l) => gravar(String(l.ibge), textoLocalidade(l)) });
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

/** Declaração digitada; a linha que ficou só com as escolhas iniciais é ignorada. */
function lerExportacao(item, notas) {
    const { documento, natureza, ...digitados } = item;
    digitados.notas = (notas || []).map(Number);
    if (documento !== "0") digitados.numeroRe = digitados.dataRe = "";
    digitados.numero = digitados.numero.toUpperCase();
    return Object.values(digitados).some((v) => v.length) ? { documento, natureza, ...digitados } : null;
}

function lerValorAgregado({ origem, itemTabela, itemProduto, itemProdutoTexto, municipio, municipioTexto, valor }) {
    const doProduto = origem === "PRODUTO";
    const item = doProduto ? itemProduto : itemTabela.toUpperCase();
    return item || municipio || valor !== "" ? { origem, item, itemTexto: doProduto ? itemProdutoTexto : "", municipio, municipioTexto, valor } : null;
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
        if ($(this).hasClass("gs-exportacao")) return lerExportacao(item, $(this).find(".gs-notas").val());
        if ($(this).hasClass("gs-valor-agregado")) return lerValorAgregado(item);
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
            case "ajustes": case "ajustes_ipi": case "documentos_papel": case "exportacoes": case "valores_agregados": opcoes[chave] = lerLista($campo); break;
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
        const $nova = $lista.find(".gs-linha:last");
        prepararNotas($nova);
        $nova.find("[data-campo]").first().trigger("focus");
    });
    $m.on("change", ".gs-exportacao [data-campo=documento]", function () {
        const $linha = $(this).closest(".gs-linha");
        $linha.find(".gs-re").toggleClass("d-none", this.value !== "0");
        $linha.find("[data-campo=numero]").attr("placeholder", this.value === "2" ? EXEMPLO_DUE : "");
    });
    // O país vem do cadastro do cliente da primeira nota, quando ainda não foi digitado
    $m.on("change", ".gs-notas", function () {
        const $pais = $(this).closest(".gs-linha").find("[data-campo=pais]");
        if (!$pais.val()) $pais.val($(this).find("option:selected").first().attr("data-pais") || "");
    });
    $m.on("change", ".gs-valor-agregado [data-campo=origem]", function () {
        const $linha = $(this).closest(".gs-linha");
        $linha.find(".gs-item-produto").toggleClass("d-none", this.value !== "PRODUTO");
        $linha.find(".gs-item-tabela").toggleClass("d-none", this.value === "PRODUTO");
    });
    $m.on("click", ".gs-busca", function () { buscarNaLinha($(this).closest(".gs-linha"), $(this).attr("data-busca")); });
    $m.on("click", ".gs-remover-linha", function () { $(this).closest(".gs-linha").remove(); });
    $m.on("input", ".gs-codigo", function () { this.value = this.value.replace(/\s+/g, "").toUpperCase(); });
    $m.on("click", "#gs_validar", validar);
    $m.on("click", "#gs_gerar", gerar);
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");
    await carregarPeriodo(finalidade);
}
