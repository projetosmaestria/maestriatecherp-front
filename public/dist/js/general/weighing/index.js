import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, itensMenu, botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { criarLeitorBalanca } from "./balanca.js";
import { imprimirTicket, formatoTicket, guardarFormato } from "./ticket.js";

/*
 * Pesagem (Balança) (GET/POST/PUT/DELETE /pesagem), como o TfrmPesagem do desktop: filtros (placa, entrada, situação
 * e os do relatório), a lista, a prévia e o cadastro da pesagem:
 * - nova: entrada, saída ou tara (veículo com tara de hoje vira a saída com a tara, como no desktop);
 * - em aberto: a próxima pesagem (a saída de quem entrou, a entrada de quem saiu, a tara de novo);
 * - finalizada: os dados e, com a 203.03, as datas e horas.
 * O peso vem da balança (lida pelo navegador no IP/porta dos parâmetros) ou é digitado (manual: com balança
 * configurada exige a 203.02). O ticket é impresso pelo navegador, na bobina de 80 mm ou em A5 (ticket.js).
 * Colunas da grid, filtro avançado e filtros salvos: catálogo em services/vendas/pesagem/catalogo.js da API.
 */

const CHAVE_FILTROS = "pesagem_filtros";
const CHAVE_EMPRESA = "pesagem_empresa";
const CHAVE_AVANCADO = "pesagem_filtro_avancado";
const TELA = "pesagem"; // em /grid_preferencia e /filtro_salvo
let ordenacao = {}; // índice da coluna na grid -> campo de ordenação da API
let colunasGrid = null;
let filtroAvancado = null;
let tela = null;
let tabela = null;
let previa = null;
let edicao = null; // { registro, etapa } do modal aberto
let leitor = null;
let modoPeso = "MANUAL";

const kg = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`;
const lerSalvo = (armazem, chave) => { try { return JSON.parse(armazem.getItem(chave) || "null"); } catch (e) { return null; } };
const guardarEm = (armazem, chave, valor) => { try { armazem.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } };
const situacoesMarcadas = () => $(".situacao-pesagem:checked").toArray().map((c) => c.value).join(",");
const selo = (r) => `<span class="selo-pesagem ${escapar(r.situacao)}">${escapar(r.situacao_nome)}</span>`;
const quando = (data, hora) => (data ? `${dataBr(data)}${hora ? ` ${escapar(hora)}` : ""}` : "");
const ROTULO_ETAPA = { ENTRADA: "entrada", SAIDA: "saída", TARA: "tara" };

function lerFiltrosRapidos() {
    const f = {
        texto: $("#filtro_texto").val().trim(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), situacoes: situacoesMarcadas(),
        saida_de: $("#filtro_saida_de").val(), saida_ate: $("#filtro_saida_ate").val(), produto: $("#filtro_produto").val(), cliente: $("#filtro_cliente").val(),
        contato: $("#filtro_contato").val(), operador: $("#filtro_operador").val(),
    };
    // As duas datas limpas = todo o período (parâmetro vazio não chega à API, que usaria os últimos 30 dias)
    if (!f.de && !f.ate) f.sem_periodo = "S";
    return f;
}
function lerFiltros() {
    const avancado = filtroAvancado && filtroAvancado.definicao();
    return { ...lerFiltrosRapidos(), ...(avancado ? { avancado: JSON.stringify(avancado) } : {}) };
}
const nomesFiltros = () => ({ produto: $("#filtro_produto_nome").val(), cliente: $("#filtro_cliente_nome").val(), operador: $("#filtro_operador_nome").val() });
function guardarFiltros() {
    guardarEm(sessionStorage, CHAVE_FILTROS, { ...lerFiltrosRapidos(), nomes: nomesFiltros() });
    guardarEm(sessionStorage, CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.de || f.ate) partes.push(`Entrada ${f.de ? `de ${dataBr(f.de)}` : ""} ${f.ate ? `até ${dataBr(f.ate)}` : ""}`.trim());
    if (f.saida_de || f.saida_ate) partes.push(`Saída ${f.saida_de ? `de ${dataBr(f.saida_de)}` : ""} ${f.saida_ate ? `até ${dataBr(f.saida_ate)}` : ""}`.trim());
    if ($(".situacao-pesagem:not(:checked)").length) partes.push(`Situações: ${$(".situacao-pesagem:checked").toArray().map((c) => $(c).next("label").text()).join(", ")}`);
    const n = nomesFiltros();
    if (f.produto) partes.push(`Produto ${n.produto}`);
    if (f.cliente) partes.push(`Cliente ${n.cliente}`);
    if (f.contato) partes.push(`Origem/destino ${$("#filtro_contato option:selected").text()}`);
    if (f.operador) partes.push(`Operador ${n.operador}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    if (f.avancado) partes.push(`Filtro avançado: ${filtroAvancado.descricao()}`);
    return partes.join(" · ") || "Todas as pesagens";
}

// ---------------------------------------------------------------- buscas (cliente, produto, fornecedor, operador, veículo, motorista)

function buscar(tipo, titulo, aoSelecionar, aoLimpar, temValor) {
    abrirBusca({
        titulo, endpoint: `/pesagem/buscas/${tipo}`, placeholder: tipo === "veiculo" ? "Placa, marca ou modelo" : "Nome ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.titulo || `Código ${r.codigo}`, subtitulo: r.subtitulo, detalhes: r.tara ? [{ icone: "fa-weight", texto: `Tara ${kg(r.tara)}` }] : [] }),
        aoSelecionar, aoLimpar, temValor,
    });
}

async function carregarContatos(cliente, $select, valor = "", vazio = "Sem origem/destino") {
    $select.html(`<option value="">${vazio}</option>`).prop("disabled", true);
    if (!cliente) return;
    const r = await consultarApi("/pesagem/contatos", { cliente });
    if (!r.ok) { avisarErroApi(r, "Contatos do cliente"); return; }
    $select.append(r.dados.data.map((c) => `<option value="${c.codigo}">${escapar(c.texto)}</option>`).join("")).prop("disabled", !r.dados.data.length);
    $select.val(String(valor || ""));
}

/** Campos "busca": texto somente leitura + código oculto + lupa (filtros e cadastro). */
function ligarCamposBusca() {
    $(document).on("click", ".campo-busca-grupo .btn-buscar", function () {
        const $g = $(this).closest(".campo-busca-grupo");
        const $nome = $g.find("input[type=text]");
        const $cod = $g.find("input[type=hidden]");
        const definir = (codigo, texto) => { $cod.val(codigo || ""); $nome.val(texto || ""); $cod.trigger("change"); };
        buscar($g.data("busca"), $g.data("titulo"), (r) => definir(r.codigo, `${r.codigo} - ${r.titulo}`), () => definir("", ""), () => Boolean($cod.val()));
    });
    $("#filtro_cliente").on("change", () => { carregarContatos($("#filtro_cliente").val(), $("#filtro_contato"), "", "Todos"); recarregar(); });
    $("#filtro_produto, #filtro_operador").on("change", recarregar);
    $("#p_cliente").on("change", () => carregarContatos($("#p_cliente").val(), $("#p_contato")));
}

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const tipoPeso = (t) => (t === "MANUAL" ? ' <small class="text-muted">(manual)</small>' : "");
const nome = (cod, txt) => (cod ? escapar(`${cod} - ${txt || ""}`) : "");

function botaoAcao(d) {
    if (d.proxima_etapa) return `<button type="button" class="btn btn-primary btn-pesar" data-id="${d.id}"><i class="fas fa-weight mr-1"></i>Pesar ${ROTULO_ETAPA[d.proxima_etapa]}</button>`;
    return `<button type="button" class="btn btn-primary btn-pesar" data-id="${d.id}"><i class="fas fa-pen mr-1"></i>Alterar</button>`;
}

function desenhar(d) {
    const tit = d.titulo_ticket;
    return {
        titulo: `Ticket ${String(d.id).padStart(7, "0")} ${selo(d)}`,
        subtitulo: escapar([d.placa, d.veiculo_nome].filter(Boolean).join(" · ") || "Sem placa"),
        corpo: [
            bloco("Pesos", [
                linha("Entrada", d.peso_1 || d.data_ent ? `<span class="peso-num">${kg(d.peso_1)}</span>${tipoPeso(d.tipo_peso_1)}` : ""),
                linha("Saída", d.peso_2 || d.data_sai ? `<span class="peso-num">${kg(d.peso_2)}</span>${tipoPeso(d.tipo_peso_2)}` : ""),
                linha("Tara/desconto", d.tara_desconto ? `<span class="peso-num">${kg(d.tara_desconto)}</span>` : ""),
                linha("Peso líquido", d.situacao === "ENTRADA_SAIDA" ? `<b class="peso-num">${kg(d.peso_liquido)}</b>` : '<span class="text-muted">falta pesar</span>'),
                linha("Peso da nota", d.peso_nota ? `<span class="peso-num">${kg(d.peso_nota)}</span>` : ""),
                linha("Diferença", d.peso_nota && d.situacao === "ENTRADA_SAIDA" ? `<span class="peso-num">${kg(d.diferenca)}</span>` : ""),
                linha("Volume", d.metro_cubico ? `${d.metro_cubico.toLocaleString("pt-BR")} m³` : ""),
            ].join("")),
            bloco("Pesagem", [
                linha("Entrada", quando(d.data_ent, d.hora_ent)), linha("Saída", quando(d.data_sai, d.hora_sai)),
                linha("Operador", nome(d.operador, d.operador_nome)), linha("Motorista", escapar(d.motorista_nome)), linha("Cavalo", escapar(d.placa_cavalo)),
            ].join("")),
            bloco("Carga", [
                linha("Cliente", nome(d.cliente, d.cliente_nome)), linha("Origem/destino", escapar(d.contato_nome)), linha("Produto", nome(d.produto, d.produto_nome)),
                linha("Fornecedor", nome(d.fornecedor, d.fornecedor_nome)), linha("Transportadora", nome(d.transportadora, d.transportadora_nome)),
                linha("Nota", escapar(d.nota)), linha("Nota fiscal", d.numero_nf ? escapar(d.numero_nf) : ""), linha("Revisão", escapar(d.revisao)), linha("Traço", escapar(d.traco)),
                linha("Temperatura", d.temperatura ? `${d.temperatura.toLocaleString("pt-BR")} °C` : ""),
            ].join("")),
            bloco("Ticket", [
                linha("Valor", d.valor_ticket ? moeda(d.valor_ticket) : ""),
                linha("Título a receber", tit ? `${tit.codigo}${tit.recebido ? ' <span class="selo-pesagem ENTRADA_SAIDA">Recebido</span>' : ""}` : ""),
            ].join("")),
            d.observacao ? bloco("Observação", `<div class="small" style="white-space:pre-line">${escapar(d.observacao)}</div>`) : "",
            d.bloqueios_exclusao.length ? `<div class="small text-muted mt-2">Não pode ser excluída: ${d.bloqueios_exclusao.map(escapar).join("; ")}.</div>` : "",
        ].join(""),
        rodape: `${botaoAcao(d)}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(d)}</div>
            </div>`,
    };
}

// ---------------------------------------------------------------- ticket

const empresaTicket = () => {
    const salva = Number(lerSalvo(localStorage, CHAVE_EMPRESA)) || 0;
    return tela.empresas.find((e) => e.codigo === salva) || tela.empresas[0] || { texto: "" };
};

async function reimprimir(id, formato) {
    const aviso = avisoPermissao("ticket");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso }); return; }
    const r = await consultarApi(`/pesagem/${id}`);
    if (!r.ok) { avisarErroApi(r, "Ticket"); return; }
    imprimirTicket(r.dados, { formato, empresa: empresaTicket().texto.replace(/^\d+ - /, ""), mostrarTipo: tela.parametros.mostrar_tipo_peso });
}

// ---------------------------------------------------------------- cadastro da pesagem

const val = (id) => $(`#${id}`).val();
const definir = (campo, codigo, texto) => { $(`#p_${campo}`).val(codigo || ""); $(`#p_${campo}_nome`).val(codigo ? `${codigo} - ${texto || ""}` : ""); };

function usarModo(modo) {
    modoPeso = modo;
    $("#modo_peso button").each(function () { $(this).toggleClass("active btn-secondary", this.dataset.modo === modo).toggleClass("btn-outline-secondary", this.dataset.modo !== modo); });
    $("#leitura_balanca").toggleClass("d-none", modo !== "AUTOMATICO");
    $("#leitura_manual").toggleClass("d-none", modo !== "MANUAL");
    if (modo === "AUTOMATICO") leitor && leitor.iniciar();
    else { leitor && leitor.parar(); setTimeout(() => $("#p_peso").trigger("focus"), 50); }
}

function configurarPeso() {
    const bal = tela.parametros.balanca;
    // Sem balança configurada, só manual (como o desktop); com balança, manual só com a 203.02
    $('#modo_peso button[data-modo="AUTOMATICO"]').prop("disabled", !bal).attr("title", bal ? `Balança ${bal.ip}:${bal.porta}` : "Sem balança configurada nos parâmetros");
    $('#modo_peso button[data-modo="MANUAL"]').prop("disabled", Boolean(bal) && !tela.pode.manual)
        .attr("title", bal && !tela.pode.manual ? "Sem a permissão 203.02 (Pesagem manual)" : "Digitar o peso");
    $("#p_peso").val("");
    usarModo(bal ? "AUTOMATICO" : "MANUAL");
}

function rotuloPeso() {
    const etapa = edicao.registro ? edicao.registro.proxima_etapa : $("#p_etapa").val();
    $("#rotulo_peso").text(`Peso da ${ROTULO_ETAPA[edicao.taraHoje && etapa !== "TARA" ? "SAIDA" : etapa] || "pesagem"}`);
}

/** Pesos já gravados (entrada de quem vai sair, saída de quem vai entrar, a tara de hoje). */
function desenharAnteriores() {
    const r = edicao.registro;
    const itens = [];
    if (r && (r.peso_1 || r.data_ent) && r.situacao !== "SAIDA") itens.push(["Peso de entrada", kg(r.peso_1), quando(r.data_ent, r.hora_ent)]);
    if (r && (r.peso_2 || r.data_sai)) itens.push(["Peso de saída", kg(r.peso_2), quando(r.data_sai, r.hora_sai)]);
    if (r && r.situacao === "ENTRADA_SAIDA") itens.push(["Peso líquido", kg(r.peso_liquido), ""]);
    if (!r && edicao.taraHoje) itens.push(["Tara de hoje (entrada)", kg(edicao.taraHoje.peso), `ticket ${edicao.taraHoje.id} às ${escapar(edicao.taraHoje.hora)}`]);
    $("#pesos_anteriores").html(itens.map(([t, v, s]) => `<div><small>${t}</small><strong>${v}</strong>${s ? `<small>${s}</small>` : ""}</div>`).join(""));
}

let pedidoVeiculo = 0;
async function conferirVeiculo() {
    const placa = val("p_placa").trim();
    const meu = ++pedidoVeiculo;
    if (!placa && !val("p_veiculo")) { $("#nome_veiculo").text(""); edicao.taraHoje = null; $("#aviso_veiculo").addClass("d-none"); desenharAnteriores(); rotuloPeso(); return; }
    const r = await consultarApi("/pesagem/veiculo", { placa, codigo: val("p_veiculo"), ignorar: edicao.registro ? edicao.registro.id : "" });
    if (meu !== pedidoVeiculo || !r.ok) return;
    const v = r.dados;
    $("#p_placa").val(v.placa);
    $("#p_veiculo").val(v.veiculo ? v.veiculo.codigo : "");
    $("#nome_veiculo").text(v.veiculo ? [v.veiculo.nome, v.veiculo.tara ? `tara ${kg(v.veiculo.tara)}` : ""].filter(Boolean).join(" · ") || "Veículo cadastrado" : (v.placa ? "Placa sem cadastro de veículo" : ""));
    const avisos = [];
    edicao.taraHoje = !edicao.registro && $("#p_etapa").val() !== "TARA" ? v.tara_hoje : null;
    if (edicao.taraHoje) avisos.push(`Este veículo tem tara pesada hoje (ticket ${v.tara_hoje.id}, ${kg(v.tara_hoje.peso)}): a pesagem será a <b>saída</b>, com a tara como entrada.`);
    if (!edicao.registro && v.aberta) {
        avisos.push(tela.parametros.multiplas_entradas
            ? `Esta placa já tem a pesagem ${v.aberta.id} em aberto (${escapar(v.aberta.situacao_nome.toLowerCase())}). Para completar aquela, feche aqui e use "Pesar" nela.`
            : `Esta placa tem a pesagem ${v.aberta.id} em aberto (${escapar(v.aberta.situacao_nome.toLowerCase())}): finalize-a antes de começar outra.`);
    }
    $("#aviso_veiculo").html(avisos.join("<br>")).toggleClass("d-none", !avisos.length).toggleClass("alert-warning", Boolean(v.aberta && !tela.parametros.multiplas_entradas)).toggleClass("alert-info", !(v.aberta && !tela.parametros.multiplas_entradas));
    $("#p_etapa").prop("disabled", Boolean(edicao.taraHoje));
    desenharAnteriores();
    rotuloPeso();
}

function preencher(r) {
    const c = r || {};
    $("#p_placa").val(c.placa || ""); $("#p_veiculo").val(c.veiculo || ""); $("#nome_veiculo").text(c.veiculo_nome || "");
    $("#p_placa_cavalo").val(c.placa_cavalo || ""); $("#p_cavalo").val(c.cavalo || "");
    $("#p_motorista").val(c.motorista || ""); $("#p_motorista_nome").val(c.motorista_nome || "").prop("readonly", Boolean(c.motorista));
    if (r) definir("operador", c.operador, c.operador_nome); else definir("operador", tela.usuario, tela.usuario_nome);
    definir("cliente", c.cliente, c.cliente_nome); definir("produto", c.produto, c.produto_nome);
    definir("fornecedor", c.fornecedor, c.fornecedor_nome); definir("transportadora", c.transportadora, c.transportadora_nome);
    carregarContatos(c.cliente, $("#p_contato"), c.contato);
    for (const k of ["nota", "revisao", "traco", "observacao"]) $(`#p_${k}`).val(c[k] || "");
    for (const k of ["peso_nota", "tara_desconto", "valor_ticket", "temperatura"]) $(`#p_${k}`).val(c[k] ? c[k] : "");
    $("#p_data_ent").val(c.data_ent || ""); $("#p_hora_ent").val(c.hora_ent || ""); $("#p_data_sai").val(c.data_sai || ""); $("#p_hora_sai").val(c.hora_sai || "");
}

function ajustarTicket() {
    const gera = tela.parametros.ticket_gera_recebimento;
    const tit = edicao.registro && edicao.registro.titulo_ticket;
    const precisaEmpresa = gera && !tit && Number(val("p_valor_ticket")) > 0 && tela.empresas.length > 1;
    $("#bloco_empresa").toggleClass("d-none", !precisaEmpresa);
    $("#ajuda_ticket").html(!gera ? "" : tit ? `O título a receber ${tit.codigo} do ticket já foi gerado: mudanças de valor ficam no financeiro.`
        : "Com valor e cliente, a gravação gera o título a receber do ticket (uma vez por pesagem).");
}

/** Histórico de alterações da pesagem aberta (a seção só existe com a 065.01); recomeça a cada pesagem. */
function prepararHistorico(registro) {
    const $s = $("#secao_historico");
    $("#bloco_historico").toggleClass("d-none", !registro || !$s.length);
    if (!registro || !$s.length) return;
    $s.off("show.bs.collapse").removeClass("show").find(".historico-lista").empty();
    $s.find(".historico-mais").off("click").addClass("d-none");
    $s.find(".historico-status").text("Carregando...").removeClass("d-none");
    $s.closest(".card").find(".historico-total").text("").end().find('[data-toggle="collapse"]').addClass("collapsed").attr("aria-expanded", "false");
    iniciarHistorico({ tabela: "cad_pesagem", registroId: registro.id });
}

/** Cadastra uma origem/destino do cliente sem sair da pesagem (001.06), como o botão do desktop. */
async function novaOrigemDestino() {
    const aviso = avisoPermissao("contatos");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso }); return; }
    const cliente = val("p_cliente");
    if (!cliente) { toastr["warning"]("Escolha o cliente antes de cadastrar a origem/destino."); return; }
    await Swal.fire({
        // Dentro do modal: fora dele, o Bootstrap devolve o foco ao modal e não deixa digitar
        target: document.getElementById("modal-pesagem"),
        title: "Nova origem/destino",
        html: `<p class="small text-muted mb-3">Fica nos contatos do cliente ${escapar(val("p_cliente_nome"))}.</p>
            <div class="text-left">
                <div class="form-group"><label for="nc_nome" class="obrigatorio">Nome</label><input type="text" id="nc_nome" class="form-control" maxlength="50" autocomplete="off" placeholder="Ex.: Pátio da obra"></div>
                <div class="form-group"><label for="nc_identificador">Identificador</label><input type="text" id="nc_identificador" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: Obra 12"></div>
                <div class="form-group mb-0"><label for="nc_telefone">Telefone</label><input type="tel" id="nc_telefone" class="form-control" maxlength="15" autocomplete="off"></div>
            </div>`,
        showCancelButton: true, confirmButtonText: "Cadastrar", cancelButtonText: "Cancelar", focusConfirm: false, showLoaderOnConfirm: true,
        didOpen: () => document.getElementById("nc_nome").focus(),
        preConfirm: async () => {
            const corpo = { cliente, nome: val("nc_nome").trim(), identificador: val("nc_identificador").trim(), telefone: val("nc_telefone").trim() };
            if (!corpo.nome) { Swal.showValidationMessage("Informe o nome."); return false; }
            const r = await api_requisicao("POST", "/pesagem/contatos", corpo);
            if (!r.ok) { Swal.showValidationMessage(r.mensagem || "Não foi possível cadastrar agora."); return false; }
            await carregarContatos(cliente, $("#p_contato"), r.dados.codigo);
            toastr["success"](r.dados.message);
            return true;
        },
    });
}

async function abrirPesagem(id = null) {
    let registro = null;
    if (id) {
        const r = await consultarApi(`/pesagem/${id}`);
        if (!r.ok) { avisarErroApi(r, "Pesagem"); return; }
        registro = r.dados;
    }
    edicao = { registro, taraHoje: null };
    const finalizada = registro && registro.situacao === "ENTRADA_SAIDA";
    $("#titulo_pesagem").text(!registro ? "Nova pesagem" : finalizada ? `Alterar pesagem ${registro.id}`
        : `Pesagem ${registro.id}: ${ROTULO_ETAPA[registro.proxima_etapa]}`);
    $("#bloco_etapa").toggleClass("d-none", Boolean(registro));
    $("#p_etapa").prop("disabled", false).val("ENTRADA");
    $("#bloco_pesar").toggleClass("d-none", Boolean(finalizada));
    $("#bloco_datas").toggleClass("d-none", !finalizada);
    $("#bloco_datas input").prop("disabled", !tela.pode.alterar_data);
    $("#ajuda_datas").text(tela.pode.alterar_data ? "" : "Para alterar a data e a hora é preciso a permissão 203.03 (Altera Data e/ou Hora).");
    $("#aviso_veiculo").addClass("d-none");
    $("#rotulo_tara").text(tela.parametros.tara_na_entrada ? "Tara na entrada (kg)" : "Tara/desconto (kg)");
    preencher(registro);
    $("#p_empresa").val(String(empresaTicket().codigo || ""));
    ajustarTicket();
    if (!finalizada) configurarPeso(); else leitor && leitor.parar();
    desenharAnteriores();
    rotuloPeso();
    $("#p_formato_ticket").val(formatoTicket());
    prepararHistorico(registro);
    $("#modal-pesagem").modal("show");
    if (!registro && val("p_placa")) conferirVeiculo();
}

function corpoGravacao() {
    const finalizada = edicao.registro && edicao.registro.situacao === "ENTRADA_SAIDA";
    const corpo = {
        placa: val("p_placa"), veiculo: val("p_veiculo"), placa_cavalo: val("p_placa_cavalo"), cavalo: val("p_cavalo"),
        motorista: val("p_motorista"), motorista_nome: val("p_motorista_nome"), operador: val("p_operador"),
        cliente: val("p_cliente"), contato: val("p_contato"), produto: val("p_produto"), fornecedor: val("p_fornecedor"), transportadora: val("p_transportadora"),
        nota: val("p_nota"), peso_nota: val("p_peso_nota"), tara_desconto: val("p_tara_desconto"), valor_ticket: val("p_valor_ticket"), empresa: val("p_empresa"),
        revisao: val("p_revisao"), traco: val("p_traco"), temperatura: val("p_temperatura"), observacao: val("p_observacao"),
    };
    if (finalizada) {
        if (tela.pode.alterar_data) Object.assign(corpo, { data_ent: val("p_data_ent"), hora_ent: val("p_hora_ent"), data_sai: val("p_data_sai"), hora_sai: val("p_hora_sai") });
        return { corpo };
    }
    if (!edicao.registro) corpo.etapa = val("p_etapa");
    if (modoPeso === "AUTOMATICO") {
        const l = leitor ? leitor.leitura() : null;
        if (!l || !l.peso) return { erro: "A balança não está mandando o peso. Confira a balança ou use a pesagem manual." };
        if (!l.estavel) return { erro: "O peso está oscilando. Aguarde estabilizar para gravar." };
        Object.assign(corpo, { peso: l.peso, tipo_peso: "AUTOMATICO" });
    } else {
        if (!(Number(val("p_peso")) > 0)) return { erro: "Digite o peso (maior que zero)." };
        Object.assign(corpo, { peso: val("p_peso"), tipo_peso: "MANUAL" });
    }
    return { corpo };
}

async function gravar() {
    const { corpo, erro } = corpoGravacao();
    if (erro) { Swal.fire({ icon: "warning", title: "Pesagem", text: erro }); return; }
    const $b = $("#btnGravar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando…');
    const r = edicao.registro ? await api_requisicao("PUT", `/pesagem/${edicao.registro.id}`, corpo) : await api_requisicao("POST", "/pesagem/", corpo);
    $b.prop("disabled", false).html('<i class="fas fa-check mr-1"></i> Gravar');
    if (!r.ok) { avisarErroApi(r, "Gravar a pesagem"); return; }
    if (corpo.empresa) guardarEm(localStorage, CHAVE_EMPRESA, Number(corpo.empresa));
    $("#modal-pesagem").modal("hide");
    const extra = r.dados.titulo && r.dados.titulo.novo ? ` Título a receber ${r.dados.titulo.codigo} gerado.` : "";
    toastr["success"](`${r.dados.message} Ticket ${String(r.dados.id).padStart(7, "0")}.${extra}`);
    // Impressão logo depois de gravar, como o desktop (a reimpressão pela lista é que exige a 203.06)
    if ($("#p_imprimir").is(":checked")) imprimirTicket(r.dados.pesagem, { formato: val("p_formato_ticket"), empresa: empresaTicket().texto.replace(/^\d+ - /, ""), mostrarTipo: tela.parametros.mostrar_tipo_peso });
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(r.dados.id);
}

async function excluir(id) {
    const aviso = avisoPermissao("excluir");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso }); return; }
    const r0 = await consultarApi(`/pesagem/${id}`);
    if (!r0.ok) { avisarErroApi(r0, "Pesagem"); return; }
    const tit = r0.dados.titulo_ticket;
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir pesagem",
        html: `Excluir a pesagem <b>${id}</b>${r0.dados.placa ? ` da placa <b>${escapar(r0.dados.placa)}</b>` : ""}?${tit ? `<br><small>O título a receber ${tit.codigo} do ticket continua no financeiro.</small>` : ""}`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/pesagem/${id}`);
    if (!r.ok) { avisarErroApi(r, "Excluir a pesagem"); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload(null, false);
}

/** Exclui as marcadas na grid: tudo ou nada (a API lista as ligadas a nota fiscal). */
async function excluirSelecionadas() {
    const aviso = avisoPermissao("excluir");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso }); return; }
    const ids = tabela.column(0).checkboxes.selected().toArray();
    if (!ids.length) return;
    if (ids.length === 1) { excluir(Number(ids[0])); return; }
    const ok = await Swal.fire({
        icon: "warning", title: `Excluir ${ids.length} pesagens`,
        html: "As pesagens marcadas serão excluídas.<br><small>Títulos a receber já gerados pelos tickets continuam no financeiro.</small>",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/pesagem/${ids.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Excluir pesagens"); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload(null, false);
}

function ligarModal() {
    $("#p_etapa").html(Object.entries(tela.etapas).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#p_empresa").html(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    for (const [campo, visivel] of Object.entries(tela.parametros.campos)) $(`.campo-opcional[data-parametro="${campo}"]`).toggleClass("d-none", !visivel);
    for (const [campo, obrigatorio] of Object.entries(tela.parametros.obrigatorios)) {
        const alvo = { placa: "p_placa", motorista: "p_motorista_nome", produto: "p_produto_nome", cliente: "p_cliente_nome" }[campo];
        if (obrigatorio) $(`label[for="${alvo}"]`).append(' <span class="text-danger" title="Obrigatório nos parâmetros">*</span>');
    }
    leitor = criarLeitorBalanca(tela.parametros.balanca, (l) => {
        if (!l) { $("#peso_lido").text("—"); $("#estado_balanca").removeClass("estavel oscilando").text(""); return; }
        if (l.erro) { $("#peso_lido").text("—"); $("#estado_balanca").removeClass("estavel").addClass("oscilando").text(l.erro); return; }
        $("#peso_lido").text((Number(l.peso) || 0).toLocaleString("pt-BR"));
        $("#estado_balanca").toggleClass("estavel", l.estavel).toggleClass("oscilando", !l.estavel).text(l.estavel ? "Estável" : "Oscilando");
    });
    $("#modo_peso").on("click", "button", function () { if (!this.disabled) usarModo(this.dataset.modo); });
    $("#modal-pesagem").on("hidden.bs.modal", () => leitor && leitor.parar());
    $("#p_etapa").on("change", () => { rotuloPeso(); if (val("p_placa")) conferirVeiculo(); });
    $("#p_placa").on("change", () => { $("#p_veiculo").val(""); conferirVeiculo(); });
    $("#p_placa_cavalo").on("change", () => $("#p_cavalo").val(""));
    $("#btnBuscarVeiculo").on("click", () => buscar("veiculo", "Selecionar veículo", (r) => { $("#p_placa").val(r.titulo); $("#p_veiculo").val(r.codigo); conferirVeiculo(); },
        () => { $("#p_placa").val(""); $("#p_veiculo").val(""); conferirVeiculo(); }, () => Boolean(val("p_placa"))));
    $("#btnBuscarCavalo").on("click", () => buscar("veiculo", "Selecionar cavalo", (r) => { $("#p_placa_cavalo").val(r.titulo); $("#p_cavalo").val(r.codigo); },
        () => { $("#p_placa_cavalo").val(""); $("#p_cavalo").val(""); }, () => Boolean(val("p_placa_cavalo"))));
    // Motorista cadastrado (código) ou só o nome digitado, como o desktop
    $("#btnBuscarMotorista").on("click", () => buscar("motorista", "Selecionar motorista", (r) => { $("#p_motorista").val(r.codigo); $("#p_motorista_nome").val(r.titulo).prop("readonly", true); },
        () => { $("#p_motorista").val(""); $("#p_motorista_nome").val("").prop("readonly", false); }, () => Boolean(val("p_motorista"))));
    $("#p_valor_ticket").on("input", ajustarTicket);
    $("#p_formato_ticket").on("change", function () { guardarFormato(this.value); });
    $("#btnNovoContato").on("click", novaOrigemDestino);
    $("#btnGravar").on("click", gravar);
}

// ---------------------------------------------------------------- lista

// Desenho das colunas próprias da tela (pelo tipo do catálogo da API); as demais usam formatarValor()
const VAZIO = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    ticket: (p) => `<b>${String(p.id).padStart(7, "0")}</b>`,
    periodo: (p) => `<div>${quando(p.data_ent, p.hora_ent) || VAZIO}</div>${p.data_sai ? `<div class="grid-subtitulo">saída ${quando(p.data_sai, p.hora_sai)}</div>` : ""}`,
    veiculo: (p) => `<div class="grid-titulo text-nowrap">${escapar(p.placa || "—")}</div><div class="grid-subtitulo">${escapar(p.motorista_nome || p.veiculo_nome || "")}</div>`,
    carga: (p) => `<div class="grid-titulo">${escapar(p.cliente_nome || p.fornecedor_nome || "")}</div><div class="grid-subtitulo">${escapar([p.produto_nome, p.contato_nome].filter(Boolean).join(" · "))}</div>`,
    situacao: (p) => selo(p),
    peso: (p, c) => (p[c.dado] ? `<span class="peso-num">${kg(p[c.dado])}</span>${p[`tipo_${c.dado}`] === "MANUAL" ? '<div class="grid-subtitulo">manual</div>' : ""}` : VAZIO),
    // Em aberto ainda não tem peso líquido
    peso_liquido: (p) => (p.situacao === "ENTRADA_SAIDA" ? `<b class="peso-num">${kg(p.peso_liquido)}</b>` : VAZIO),
    // Diferença só com peso da nota e as duas pesagens feitas
    diferenca: (p) => (p.situacao === "ENTRADA_SAIDA" && p.peso_nota ? `<span class="peso-num">${kg(p.diferenca)}</span>` : VAZIO),
    data_hora: (p, c) => quando(p[c.dado], p[c.dado === "data_ent" ? "hora_ent" : "hora_sai"]) || VAZIO,
};
const DIREITA = new Set(["ticket", "peso", "peso_liquido", "diferenca", "quantidade", "moeda"]);
// No celular a placa identifica a pesagem melhor do que o número do ticket
const PRIORIDADE = { placa: 1, codigo: 3, situacao: 4, peso: 5, periodo: 6 };
// Zero nestes campos é "não informado"
const celula = (c, p) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](p, c) : formatarValor(c, p[c.dado] || ""));

/** Menu "Mais ações" da linha e da prévia. */
function menuAcoes(p) {
    return itensMenu([
        ["Ticket", [["ticket80", "fa-receipt", "Imprimir na bobina de 80 mm", { permissao: "ticket" }], ["ticketA5", "fa-file-alt", "Imprimir em folha A5", { permissao: "ticket" }]]],
        ["Pesagem", [["excluir", "fa-trash-alt", "Excluir", { indisponivel: p.nota_id && p.numero_nf ? `A pesagem está ligada à nota fiscal ${p.numero_nf} e não pode ser excluída.` : "" }]]],
    ], { atributo: "acao-pesagem", codigo: p.id });
}

const rotuloPesar = (p) => (p.proxima_etapa ? `Pesar ${ROTULO_ETAPA[p.proxima_etapa]}` : "Alterar");
const colunaAcoes = (p) => `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border btn-pesar" data-id="${p.id}" aria-label="${rotuloPesar(p)}"><i class="fas ${p.proxima_etapa ? "fa-weight" : "fa-pen"} d-sm-none"></i><span class="d-none d-sm-inline">${rotuloPesar(p)}</span></button>${botaoMaisAcoes(menuAcoes(p))}</div>`;

function atualizarSelecao() {
    const n = tabela.column(0).checkboxes.selected().count();
    $("#btnExcluirSelecionadas").prop("disabled", !n).html(`<i class="fas fa-trash-alt mr-1"></i> Excluir ${n ? `(${n})` : "selecionadas"}`);
}

/** Grid com as colunas escolhidas pelo usuário (GET /grid_preferencia/pesagem); recriada quando ele as muda. */
function criarTabela() {
    if (tabela) tabela.destroy();
    const colunas = colunasEscolhidas(colunasGrid);
    $("#grid-lista").html(`<table id="datatable-pesagem" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    ordenacao = Object.fromEntries(colunas.map((c, i) => [i + 1, c.ordem || "codigo"]));
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1;
    let pedido = 0;
    tabela = $("#datatable-pesagem").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50, order: [[inicial, "desc"]],
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        select: { style: "multi", selector: "td:first-child" },
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: Boolean(c.ordem), responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["periodo", "situacao", "data_hora"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (o && ordenacao[o.column]) params.ordem = JSON.stringify([{ campo: ordenacao[o.column], ordem: o.dir }]);
            const meu = ++pedido;
            consultarApi("/pesagem/", params).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Pesagem"); return; }
                const d = r.dados;
                $("#resumo_filtros").text(`${d.total.toLocaleString("pt-BR")} pesage${d.total === 1 ? "m" : "ns"} · líquido das finalizadas ${kg(d.peso_liquido_finalizadas)}${params.avancado ? " · filtro avançado" : ""}`);
                callback({ draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total, data: d.data.map((p) => [p.id, ...colunas.map((c) => celula(c, p)), colunaAcoes(p)]) });
            });
        },
    });
    tabela.on("select deselect draw", atualizarSelecao);
}

function montarFiltros(salvo) {
    $("#filtro_situacoes").html(Object.entries(tela.situacoes).map(([v, t]) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input situacao-pesagem filtro-recarrega" id="sit_${v}" value="${v}" checked><label class="custom-control-label" for="sit_${v}">${escapar(t)}</label></div>`).join(""));
    const f = salvo || {};
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_de").val(f.de ?? tela.periodo.de);
    $("#filtro_ate").val(f.ate ?? "");
    if (f.sem_periodo === "S") { $("#filtro_de").val(""); $("#filtro_ate").val(""); }
    $("#filtro_saida_de").val(f.saida_de || ""); $("#filtro_saida_ate").val(f.saida_ate || "");
    const n = f.nomes || {};
    for (const k of ["produto", "cliente", "operador"]) { $(`#filtro_${k}`).val(f[k] || ""); $(`#filtro_${k}_nome`).val(f[k] ? n[k] || f[k] : ""); }
    if (f.cliente) carregarContatos(f.cliente, $("#filtro_contato"), f.contato, "Todos");
    if (f.situacoes) { const marcadas = f.situacoes.split(","); $(".situacao-pesagem").each(function () { this.checked = marcadas.includes(this.value); }); }
    if (f.saida_de || f.saida_ate || f.produto || f.cliente || f.operador) mostrarMaisFiltros(true);
}

function mostrarMaisFiltros(mostrar) {
    $(".mais-filtros").toggleClass("d-none", !mostrar);
    $("#btnMaisFiltros").attr("aria-expanded", String(mostrar)).find("span").text(mostrar ? "Menos filtros" : "Mais filtros");
}

function recarregar() {
    if (!tabela) return;
    if ($("#filtro_de").val() && $("#filtro_ate").val() && $("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
    if (!situacoesMarcadas()) { toastr["warning"]("Marque ao menos uma situação."); return; }
    guardarFiltros();
    // O filtro pode esconder pesagens marcadas: recomeça a seleção para nada ser excluído fora da vista
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload();
}

$(async function () {
    const op = await consultarApi("/pesagem/opcoes");
    if (!op.ok) { avisarErroApi(op, "Pesagem"); return; }
    tela = op.dados;
    montarFiltros(lerSalvo(sessionStorage, CHAVE_FILTROS));
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/pesagem/filtros", nomeSingular: "pesagem", nomePlural: "pesagens",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => consultarApi("/pesagem/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r.ok ? r.dados.total : null)),
        aoAplicar: recarregar,
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(sessionStorage, CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);
    criarTabela();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarTabela }));
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarSelecao));
    $("#btnExcluirSelecionadas").on("click", excluirSelecionadas);
    ligarCamposBusca();
    ligarModal();
    previa = criarPainelDetalhe({
        chave: "pesagem",
        carregar: async (id) => { const r = await consultarApi(`/pesagem/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-pesagem", tabela: () => tabela, abrir: (id) => abrirPesagem(Number(id)) });
    // Vindo do Log de usuário: general/weighing#<ticket>
    if (/^#\d+$/.test(location.hash)) previa.abrir(Number(location.hash.slice(1)));

    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnMaisFiltros").on("click", () => mostrarMaisFiltros($(".mais-filtros").first().hasClass("d-none")));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_ate, #filtro_saida_de, #filtro_saida_ate, #filtro_produto, #filtro_produto_nome, #filtro_cliente, #filtro_cliente_nome, #filtro_operador, #filtro_operador_nome").val("");
        $("#filtro_contato").html('<option value="">Todos</option>').prop("disabled", true);
        $("#filtro_de").val(tela.periodo.de);
        $(".situacao-pesagem").prop("checked", true);
        recarregar();
    });
    $("#btnNova").on("click", () => abrirPesagem());
    $(document).on("click", ".btn-pesar", function () { abrirPesagem(Number(this.dataset.id)); });
    $(document).on("click", "[data-acao-pesagem]", function (e) {
        e.preventDefault();
        const id = Number(this.dataset.codigo);
        const acao = this.dataset.acaoPesagem;
        if (acao === "excluir") excluir(id);
        else reimprimir(id, acao === "ticketA5" ? "A5" : "80");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        if (formato === "pdf" && avisoPermissao("relatorio")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("relatorio") }); return; }
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        // Planilha e CSV com as colunas e a ordem da grid, ou com todos os dados; o PDF tem o layout do relatório
        const params = new URLSearchParams({
            ...lerFiltros(), ordem: ordenacao[coluna] || "codigo", direcao, descricao_filtros: descreverFiltros(),
            colunas: this.dataset.completo ? "" : colunasGrid.atuais.join(","),
        });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        abrirExportacao({ url: `${base()}/general/weighing/exportar/${formato}?${params}`, formato, tabela, titulo: "Pesagens" });
    });
});
