import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { API, mesBr, mesIso, listaProblemas, quadroApuracao } from "./formato.js";

/*
 * Janela "Gerar arquivo" do SPED PIS/COFINS: empresa (uma por CNPJ), mês, original ou retificadora e as opções. "Conferir"
 * monta o arquivo sem gravar e mostra os bloqueios, os avisos, a apuração e as duas listas em que o usuário decide: a
 * natureza dos créditos de serviço, energia e transporte, e os fretes sem PIS/COFINS na nota que dão crédito. "Gerar"
 * confere de novo se algo mudou e chama POST /gerar (202): o arquivo é montado em segundo plano e o sino avisa.
 */

const COR = "#1e1d3f";
const CONTADOR = [
    ["nome", "Nome", "col-12 col-md-6", 100], ["cpf", "CPF", "col-6 col-md-3", 14], ["crc", "CRC", "col-6 col-md-3", 15],
    ["cnpj", "CNPJ do escritório", "col-12 col-md-4", 18], ["fone", "Telefone", "col-6 col-md-4", 20], ["email", "E-mail", "col-12 col-md-4", 255],
    ["cep", "CEP", "col-6 col-md-3", 9], ["endereco", "Endereço", "col-12 col-md-6", 60], ["numero", "Número", "col-6 col-md-3", 10],
    ["complemento", "Complemento", "col-12 col-md-4", 60], ["bairro", "Bairro", "col-12 col-md-4", 60], ["codMun", "Código IBGE do município", "col-12 col-md-4", 7],
];
const SEM_ESCOLHA = new Set(["09", "10", "11", "18"]); // têm lançamento próprio, não vêm de nota
const FRETE_SEM_CREDITO = new Set(["1", "3"]);
const POR_VEZ = 30;

let estado = null;
let tabelasFixas = null;

const opcao = (valor, texto, escolhido) => `<option value="${escapar(valor)}"${String(valor) === String(escolhido ?? "") ? " selected" : ""}>${escapar(texto)}</option>`;
const opcoesDe = (itens, escolhido) => itens.map((o) => opcao(o.valor, o.texto, escolhido)).join("");
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function htmlJanela() {
    return `
        <div class="modal fade" id="modal-gerar-sped" tabindex="-1" role="dialog" aria-labelledby="titulo_gerar_sped" aria-hidden="true" data-backdrop="static">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_gerar_sped">Gerar SPED PIS/COFINS</h5>
                        <div class="grid-subtitulo">Um arquivo por CNPJ, com todas as empresas dele</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="row">
                            <div class="col-12 col-md-6"><div class="form-group">
                                <label for="gs_filial" class="obrigatorio">Empresa</label>
                                <select id="gs_filial" class="form-control"></select>
                            </div></div>
                            <div class="col-12 col-sm-6 col-md-3"><div class="form-group">
                                <label for="gs_periodo" class="obrigatorio">Mês</label>
                                <input type="month" id="gs_periodo" class="form-control" min="2009-01" max="2099-12">
                            </div></div>
                            <div class="col-12 col-sm-6 col-md-3"><div class="form-group">
                                <label for="gs_finalidade" class="obrigatorio">Finalidade</label>
                                <select id="gs_finalidade" class="form-control"><option value="ORIGINAL">Original</option><option value="RETIFICADORA">Retificadora</option></select>
                            </div></div>
                        </div>
                        <div class="form-group d-none" id="gs_grupo_recibo">
                            <label for="gs_recibo" class="obrigatorio">Recibo do arquivo anterior</label>
                            <input type="text" id="gs_recibo" class="form-control" maxlength="60" autocomplete="off">
                            <div class="ajuda grid-subtitulo">São 41 letras e números, do recibo de entrega do arquivo que será trocado.</div>
                        </div>
                        <div id="gs_estado" aria-live="polite"></div>
                        <div id="gs_opcoes" class="secoes-recolhiveis"></div>
                        <div id="gs_resultado" aria-live="polite"></div>
                    </div>
                    <div class="modal-footer flex-wrap">
                        <button type="button" class="btn btn-outline-secondary mr-auto" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-outline-primary" id="gs_validar" disabled><i class="fas fa-clipboard-check mr-1"></i>Conferir</button>
                        <button type="button" class="btn btn-primary" id="gs_gerar" disabled><i class="fas fa-file-export mr-1"></i>Gerar</button>
                    </div>
                </div>
            </div>
        </div>`;
}

const secao = (id, titulo, corpo, aberta) => `<div class="card mb-2">
    <div class="card-header"><a data-toggle="collapse" href="#${id}" role="button" aria-expanded="${aberta}" aria-controls="${id}" class="${aberta ? "" : "collapsed"}"><span>${titulo}</span><i class="fas fa-angle-down"></i></a></div>
    <div id="${id}" class="collapse ${aberta ? "show" : ""}"><div class="card-body pb-2">${corpo}</div></div></div>`;

/* ------------------------------------------------------------------ mês e opções */

const pessoa = () => estado.pessoas.find((p) => p.filial === Number($("#gs_filial").val())) || {};

function desenharEstado(d) {
    const e = d.espelho || {};
    const partes = [];
    const alerta = (cor, icone, html) => partes.push(`<div class="alert alert-${cor} py-2 mb-2"><i class="fas ${icone} mr-1"></i>${html}</div>`);
    if (d.aviso_leiaute) alerta("danger", "fa-times-circle", escapar(d.aviso_leiaute));
    if (!e.sincronizado) {
        const aviso = avisoPermissao("espelho");
        const faltam = (e.pendentes || []).map((p) => `empresa ${p.filial}: ${[p.notas ? plural(p.notas, "nota", "notas") : "", p.ctes ? `${p.ctes} CT-e` : ""].filter(Boolean).join(" e ")}`).join("; ");
        alerta("warning", "fa-exclamation-triangle", `Faltam documentos no espelho fiscal (${escapar(faltam)}). <a ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/accounting/tax_mirror"`} class="alert-link">Abrir o espelho fiscal</a>`);
    }
    if (!d.contas_informadas) alerta("warning", "fa-exclamation-triangle", `Faltam as contas contábeis das receitas e despesas. <a href="${base()}/accounting/sped_contributions/settings" class="alert-link">Informar as contas</a>`);
    const info = [plural(e.notas || 0, "nota no espelho fiscal", "notas no espelho fiscal")];
    if (d.versao_leiaute) info.push(`leiaute ${escapar(d.versao_leiaute)}`);
    if (d.saldo_anterior && d.saldo_anterior.mes) info.push(`saldo de créditos de ${escapar(mesBr(d.saldo_anterior.mes))}: PIS ${moeda(d.saldo_anterior.pis)}, COFINS ${moeda(d.saldo_anterior.cofins)}`);
    if (d.transmitida) info.push("arquivo já transmitido: o mês só aceita retificadora");
    partes.push(`<p class="grid-subtitulo mb-3">${info.join(" · ")}</p>`);
    $("#gs_estado").html(partes.join(""));
}

function desenharOpcoes(d) {
    const s = d.sugestao || {};
    const padrao = { P: "cumulativo", R: "não cumulativo" }[pessoa().lucro];
    const c = d.contador || {};
    const outro = s.contador || null;
    const resumo = c.nome ? `${escapar(c.nome)}${c.crc ? ` · CRC ${escapar(c.crc)}` : ""}` : '<span class="text-warning">a empresa não tem contador no cadastro</span>';
    const apuracao = `<div class="row">
        <div class="col-12 col-md-6"><div class="form-group"><label for="gs_regime">Regime</label>
            <select id="gs_regime" class="form-control">${opcao("", padrao ? `Pelo cadastro da empresa: ${padrao}` : "Pelo cadastro da empresa", s.regime)}${opcoesDe(tabelasFixas.regimes, s.regime)}</select>
            <div class="ajuda grid-subtitulo">${escapar(pessoa().lucro_nome || "")}. Mude só se a empresa tiver receitas nos dois regimes.</div></div></div>
        <div class="col-12 col-md-6"><div class="form-group"><label for="gs_apropriacao">Créditos comuns a mais de um tipo de receita</label>
            <select id="gs_apropriacao" class="form-control">${opcao("2", "Rateio pela receita bruta", s.apropriacao)}${opcao("1", "Apropriação direta, pelo CST do item", s.apropriacao)}</select>
            <div class="ajuda grid-subtitulo">A escolha vale para o ano todo. Confirme com o contador.</div></div></div>
        <div class="col-12 col-md-6"><div class="form-group"><label for="gs_atividade">Atividade principal</label>
            <select id="gs_atividade" class="form-control">${opcao("", "Pelo CNAE da empresa", s.atividade)}${opcoesDe(tabelasFixas.atividades, s.atividade)}</select></div></div>
        <div class="col-12 col-md-6"><div class="form-group pt-md-4"><div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="gs_dispensa_ecd"${s.dispensaEcd ? " checked" : ""}>
            <label class="custom-control-label" for="gs_dispensa_ecd">Empresa dispensada da ECD</label></div><div class="ajuda grid-subtitulo">Só no lucro presumido sem escrituração contábil. O arquivo sai sem as contas.</div></div></div>
    </div>`;
    const contador = `<div class="mb-2"><span class="text-muted">Do cadastro da empresa:</span> ${resumo}</div>
        <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="gs_outro_contador"${outro ? " checked" : ""}><label class="custom-control-label" for="gs_outro_contador">Informar outro contador</label></div>
        <div class="form-row ${outro ? "" : "d-none"}" id="gs_contador_campos">${CONTADOR.map(([k, rotulo, col, max]) => `<div class="${col}"><div class="form-group"><label for="gs_contador_${k}">${rotulo}</label>
            <input type="text" id="gs_contador_${k}" class="form-control" data-contador="${k}" maxlength="${max}" autocomplete="off" value="${escapar((outro || c)[k] ?? "")}"></div></div>`).join("")}</div>`;
    $("#gs_opcoes").html(secao("gs_secao_apuracao", "Apuração", apuracao, false) + secao("gs_secao_contador", "Contador", contador, !c.nome && !outro));
}

function lerPedido() {
    const [ano, mes] = String($("#gs_periodo").val() || "").split("-").map(Number);
    const opcoes = {
        regime: $("#gs_regime").val() || null, apropriacao: $("#gs_apropriacao").val() || "2", atividade: $("#gs_atividade").val() || null, dispensaEcd: $("#gs_dispensa_ecd").is(":checked"),
        naturezas: estado.naturezas, fretes: estado.fretes,
    };
    if ($("#gs_outro_contador").is(":checked")) opcoes.contador = Object.fromEntries($("#gs_contador_campos [data-contador]").toArray().map((el) => [el.dataset.contador, el.value.trim()]));
    const finalidade = $("#gs_finalidade").val();
    return { filial: Number($("#gs_filial").val()) || null, ano: ano || null, mes: mes || null, finalidade, ...(finalidade === "RETIFICADORA" ? { recibo_anterior: $("#gs_recibo").val().trim() } : {}), opcoes };
}

const liberarBotoes = (sim) => $("#gs_validar, #gs_gerar").prop("disabled", !sim);
const mostrarRecibo = () => $("#gs_grupo_recibo").toggleClass("d-none", $("#gs_finalidade").val() !== "RETIFICADORA");

async function carregarMes(finalidade) {
    const vez = ++estado.vez;
    const p = lerPedido();
    estado.validado = null;
    estado.naturezas = {};
    estado.fretes = {};
    liberarBotoes(false);
    $("#gs_opcoes, #gs_resultado").html("");
    if (!pessoa().completa) {
        $("#gs_estado").html('<div class="alert alert-warning">O arquivo junta todas as empresas deste CNPJ, e você não tem todas liberadas. Peça a um supervisor em Colaboradores &gt; Liberação de filial.</div>');
        return;
    }
    if (!p.ano || !p.mes) { $("#gs_estado").html('<p class="text-muted">Informe o mês.</p>'); return; }
    $("#gs_estado").html('<div class="text-muted mb-3"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo o mês…</div>');
    if (!tabelasFixas) {
        const t = await api_requisicao("GET", `${API}/tabelas`);
        if (t.ok) tabelasFixas = t.dados;
    }
    const r = await api_requisicao("GET", `${API}/opcoes?${new URLSearchParams({ filial: p.filial, ano: p.ano, mes: p.mes })}`);
    if (!estado || vez !== estado.vez) return;
    if (!r.ok || !tabelasFixas) {
        $("#gs_estado").html(`<div class="alert alert-warning">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar as opções do mês.")}</div>`);
        return;
    }
    const d = r.dados;
    estado.naturezas = { ...(d.sugestao || {}).naturezas };
    estado.fretes = { ...(d.sugestao || {}).fretes };
    $("#gs_finalidade").val(d.transmitida ? "RETIFICADORA" : finalidade).find('option[value="ORIGINAL"]').prop("disabled", d.transmitida);
    $("#gs_recibo").val(d.recibo_transmitido || "");
    mostrarRecibo();
    desenharEstado(d);
    desenharOpcoes(d);
    liberarBotoes(!d.aviso_leiaute);
}

/* ------------------------------------------------------------------ conferência */

const chaveCredito = (c) => `${c.codigo}|${c.item}`;
const DOCUMENTOS = { A100: "Serviço", C500: "Energia, água ou gás", D100: "Transporte", D500: "Comunicação" };

function linhaCredito(c) {
    const naturezas = tabelasFixas.naturezas_credito.filter((x) => !SEM_ESCOLHA.has(x.valor) || x.valor === c.natureza);
    const id = `gs_nat_${c.codigo}_${c.item}`;
    return `<div class="border rounded p-2 mb-2"><div class="row align-items-center">
        <div class="col-12 col-lg-7 mb-2 mb-lg-0"><div class="grid-titulo">${escapar(c.participante || "Sem fornecedor")}</div>
            <div class="grid-subtitulo">${DOCUMENTOS[c.registro] || "Nota"} ${escapar(c.numero)}, item ${escapar(c.item)} · ${dataBr(c.data)} · ${moeda(c.valor)} · PIS ${moeda(c.pis)} · COFINS ${moeda(c.cofins)}</div></div>
        <div class="col-12 col-lg-5"><label for="${id}" class="sr-only">Natureza do crédito</label>
            <select id="${id}" class="form-control gs-natureza" data-chave="${escapar(chaveCredito(c))}">${c.natureza ? "" : opcao("", "Escolha a natureza", "")}${opcoesDe(naturezas, estado.naturezas[chaveCredito(c)] || c.natureza)}</select></div>
    </div></div>`;
}

function linhaFrete(f) {
    const marcado = estado.fretes[f.codigo];
    const id = `gs_frete_${f.codigo}`;
    const naturezas = tabelasFixas.naturezas_frete.filter((x) => !FRETE_SEM_CREDITO.has(x.valor));
    return `<div class="border rounded p-2 mb-2"><div class="row align-items-center">
        <div class="col-12 col-lg-7 mb-2 mb-lg-0"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input gs-frete" id="${id}" data-codigo="${escapar(f.codigo)}"${marcado ? " checked" : ""}>
            <label class="custom-control-label d-block" for="${id}"><span class="grid-titulo d-block">${escapar(f.participante || "Sem transportadora")}</span>
            <span class="grid-subtitulo d-block">CT-e ${escapar(f.numero)} · ${dataBr(f.data)} · ${moeda(f.total)} · ICMS ${moeda(f.icms)}</span></label></div></div>
        <div class="col-12 col-lg-5"><label for="${id}_nat" class="sr-only">Tipo do frete</label>
            <select id="${id}_nat" class="form-control gs-frete-natureza" data-codigo="${escapar(f.codigo)}"${marcado ? "" : " disabled"}>${opcoesDe(naturezas, marcado ? marcado.indNatFrt : "2")}</select></div>
    </div></div>`;
}

/** Lista longa em partes: desenha as próximas a cada "Mostrar mais". */
function preencherLista(id, itens, desenhar) {
    const $l = $(`#${id}`);
    let feitos = 0;
    const mais = () => {
        $l.find(".gs-mais").remove();
        $l.append(itens.slice(feitos, feitos + POR_VEZ).map(desenhar).join(""));
        feitos += POR_VEZ;
        if (feitos < itens.length) $l.append(`<button type="button" class="btn btn-outline-secondary btn-sm gs-mais mb-2">Mostrar mais (faltam ${(itens.length - feitos).toLocaleString("pt-BR")})</button>`);
    };
    $l.on("click", ".gs-mais", mais);
    mais();
}

function desenharResultado(v) {
    const { bloqueios = [], avisos = [], creditos = [], fretes = [], resumo = {} } = v;
    const partes = [];
    if (bloqueios.length) {
        partes.push(`<div class="alert alert-danger py-2 mb-2"><i class="fas fa-times-circle mr-1"></i>${bloqueios.length === 1 ? "Um problema impede" : `${bloqueios.length} problemas impedem`} gerar o arquivo. Corrija e confira de novo.</div>
            <div class="card mb-2"><div class="card-body pb-1">${listaProblemas(bloqueios, "danger")}</div></div>`);
    } else partes.push(`<div class="alert alert-success py-2 mb-2"><i class="fas fa-check-circle mr-1"></i>O arquivo pode ser gerado: ${plural(v.linhas, "linha", "linhas")}, ${plural(resumo.notas || 0, "nota", "notas")}.</div>`);
    partes.push(`<div class="card mb-2"><div class="card-header"><h4 class="card-title h6 mb-0">Apuração${bloqueios.length ? " (pode mudar depois das correções)" : ""}</h4></div><div class="card-body p-2">${quadroApuracao(resumo.apuracao)}</div></div>`);
    const recolhiveis = [];
    if (avisos.length) recolhiveis.push(secao("gs_avisos", `<span class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>${avisos.length === 1 ? "1 aviso: não impede" : `${avisos.length} avisos: não impedem`} gerar</span>`, listaProblemas(avisos, "warning"), !bloqueios.length));
    if (fretes.length) recolhiveis.push(secao("gs_fretes", `Fretes sem PIS/COFINS na nota (${fretes.length})`, '<p class="ajuda grid-subtitulo mt-0">Só entram no arquivo os fretes marcados. O crédito é a alíquota básica sobre o total sem o ICMS.</p><div id="gs_lista_fretes"></div>', !bloqueios.length));
    if (creditos.length) recolhiveis.push(secao("gs_creditos", `Natureza dos créditos de serviços, energia e transporte (${creditos.length})`, '<p class="ajuda grid-subtitulo mt-0">Confira o motivo de cada crédito e troque o que estiver errado. Nas mercadorias, a natureza sai do CFOP.</p><div id="gs_lista_creditos"></div>', false));
    if (recolhiveis.length) partes.push(`<div class="secoes-recolhiveis">${recolhiveis.join("")}</div>`);
    $("#gs_resultado").html(`<h3 class="h6 mt-3">Conferência</h3><div id="gs_mudou" class="alert alert-info py-2 mb-2 d-none"><i class="fas fa-info-circle mr-1"></i>Você mudou alguma escolha. Clique em Conferir para ver os valores novos.</div>${partes.join("")}`);
    if (fretes.length) preencherLista("gs_lista_fretes", fretes, linhaFrete);
    if (creditos.length) preencherLista("gs_lista_creditos", creditos, linhaCredito);
    document.getElementById("gs_resultado").scrollIntoView({ behavior: "smooth", block: "start" });
}

function conferirPedido(p) {
    const faltam = [["#gs_filial", !p.filial, "Empresa"], ["#gs_periodo", !p.ano || !p.mes, "Mês"],
        ["#gs_recibo", p.finalidade === "RETIFICADORA" && p.recibo_anterior.replace(/[^0-9a-z]/gi, "").length !== 41, "Recibo do arquivo anterior, com 41 letras e números"]].filter(([, falta]) => falta);
    $("#modal-gerar-sped .is-invalid").removeClass("is-invalid");
    if (!faltam.length) return true;
    faltam.forEach(([campo]) => $(campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltam.map((f) => `<li>${f[2]}</li>`).join("")}</ul>`, confirmButtonColor: COR }).then(() => $(faltam[0][0]).trigger("focus"));
    return false;
}

async function validar() {
    const p = lerPedido();
    if (!conferirPedido(p)) return null;
    liberarBotoes(false);
    const $b = $("#gs_validar").html('<span class="spinner-border spinner-border-sm mr-1"></span>Conferindo…');
    const vez = estado.vez;
    const r = await api_requisicao("POST", `${API}/validar`, p);
    if (!estado || vez !== estado.vez) return null;
    $b.html('<i class="fas fa-clipboard-check mr-1"></i>Conferir');
    liberarBotoes(true);
    if (!r.ok) { avisarErroApi(r, "Não foi possível conferir"); return null; }
    estado.validado = { pedido: JSON.stringify(p), resultado: r.dados };
    desenharResultado(r.dados);
    return r.dados;
}

async function gerar() {
    const p = lerPedido();
    if (!conferirPedido(p)) return;
    // Confere de novo se as escolhas mudaram depois da última conferência
    const v = estado.validado && estado.validado.pedido === JSON.stringify(p) ? estado.validado.resultado : await validar();
    if (!v) return;
    if (v.bloqueios.length) {
        Swal.fire({ icon: "error", title: "O arquivo não pode ser gerado", text: "Veja na janela o que impede a geração, corrija e confira de novo.", confirmButtonColor: COR });
        return;
    }
    const { PIS, COFINS } = v.resumo.apuracao;
    const avisos = v.avisos.length;
    const confirmar = await Swal.fire({
        icon: avisos ? "warning" : "question", title: `Gerar o SPED PIS/COFINS de ${mesBr(mesIso(p.ano, p.mes))}?`,
        html: `${escapar($("#gs_filial option:selected").text())}<br>PIS a pagar <b>${moeda(PIS.aPagar)}</b> · COFINS a pagar <b>${moeda(COFINS.aPagar)}</b>${avisos ? `<br><br>Há <b>${plural(avisos, "aviso", "avisos")}</b>: confira antes de transmitir.` : ""}<br><br>O sino avisa quando o arquivo estiver pronto.`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Cancelar", confirmButtonColor: COR,
    });
    if (!confirmar.isConfirmed) return;
    liberarBotoes(false);
    const r = await api_requisicao("POST", `${API}/gerar`, p);
    liberarBotoes(true);
    if (!r.ok) { avisarErroApi(r, "Não foi possível iniciar a geração"); return; }
    const { aoGerar } = estado;
    $("#modal-gerar-sped").modal("hide");
    toastr["success"](escapar(r.dados.message));
    if (aoGerar) aoGerar(r.dados.id, p);
}

/** Abre a janela. pessoas = opcoes.pessoas (todas; a incompleta explica o motivo); filial/ano/mes sugeridos; aoGerar(id, pedido) depois do 202. */
export function abrirGeracao({ pessoas, filial, ano, mes, finalidade = "ORIGINAL", aoGerar }) {
    if (!pessoas.length) {
        Swal.fire({ icon: "info", title: "Nenhuma empresa para gerar", text: "O arquivo é de empresas com CNPJ liberadas para você.", confirmButtonText: "Entendi", confirmButtonColor: COR });
        return;
    }
    $("#modal-gerar-sped").remove();
    $("body").append(htmlJanela());
    const $m = $("#modal-gerar-sped");
    estado = { pessoas, validado: null, aoGerar, naturezas: {}, fretes: {}, vez: 0 };
    $("#gs_filial").html(pessoas.map((p) => opcao(p.filial, `${p.filial} - ${p.nome}${p.total_empresas > 1 ? ` (${p.total_empresas} empresas)` : ""}`, filial)).join(""));
    if (!ano || !mes) {
        const hoje = new Date();
        const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        [ano, mes] = [anterior.getFullYear(), anterior.getMonth() + 1];
    }
    $("#gs_periodo").val(mesIso(ano, mes));
    $("#gs_finalidade").val(finalidade);

    const mudou = () => $("#gs_mudou").toggleClass("d-none", !estado.validado || estado.validado.pedido === JSON.stringify(lerPedido()));
    $m.on("change", "#gs_filial, #gs_periodo", () => carregarMes("ORIGINAL"));
    $m.on("change", "#gs_finalidade", mostrarRecibo);
    $m.on("change", "#gs_outro_contador", function () { $("#gs_contador_campos").toggleClass("d-none", !this.checked); });
    $m.on("change", ".gs-natureza", function () {
        const { chave } = this.dataset;
        const original = estado.validado.resultado.creditos.find((c) => chaveCredito(c) === chave);
        if (this.value && (this.value !== original.natureza || estado.naturezas[chave])) estado.naturezas[chave] = this.value;
    });
    $m.on("change", ".gs-frete, .gs-frete-natureza", function () {
        const { codigo } = this.dataset;
        const $natureza = $(`#gs_frete_${codigo}_nat`);
        const marcado = $(`#gs_frete_${codigo}`).is(":checked");
        $natureza.prop("disabled", !marcado);
        if (marcado) estado.fretes[codigo] = { indNatFrt: $natureza.val(), cst: (estado.fretes[codigo] || {}).cst || "50" };
        else delete estado.fretes[codigo];
    });
    $m.on("change input", "input, select", function () { $(this).removeClass("is-invalid"); mudou(); });
    $m.on("click", "#gs_validar", validar);
    $m.on("click", "#gs_gerar", gerar);
    $m.on("hidden.bs.modal", () => { $m.remove(); estado = null; });
    $m.modal("show");
    carregarMes(finalidade);
}
