import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Geração do arquivo NOTFIS (694.01), como as telas do SAX desktop (lista dos arquivos gerados e geração):
 * escolhe a empresa, as notas (da transportadora num período ou de uma expedição), o layout PROCEDA (3.1 ou 5.0) e o
 * sequencial. Cada mudança refaz a prévia da API (POST /notfis/previa, sem gravar): as notas, os avisos e o nome do
 * arquivo. "Gerar e baixar" grava o histórico, avança o sequencial e baixa o arquivo (POST /notfis/gerar). No
 * histórico (GET /notfis) o arquivo pode ser baixado de novo, gerado de novo (com as mesmas notas de hoje) ou excluído.
 */

const POR_PAGINA = 25;
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const plural = (v, um, varios) => `${numero(v)} ${Number(v) === 1 ? um : varios}`;
const opcao = (v, t, sel) => `<option value="${escapar(v)}"${String(v) === String(sel) ? " selected" : ""}>${escapar(t)}</option>`;
const NOMES_FRETE = { C: "CIF", F: "FOB", T: "Terceiros", R: "Próprio remetente", D: "Próprio destinatário", S: "Sem frete" };

const estado = {
    previa: null, versao: 0, temporizador: null, historicoDisponivel: true,
    regerar: null, // registro do histórico sendo gerado de novo
    pagina: 0,
};

/* ---------- Formulário ---------- */

const origem = () => $("input[name=nf_origem]:checked").val();

/** Filtro no formato da API. */
function filtro() {
    const n = (id) => Number($(id).val()) || 0;
    const porExpedicao = origem() === "expedicao";
    return {
        id: estado.regerar ? estado.regerar.id : 0,
        empresa: n("#nf_empresa"),
        expedicao: porExpedicao ? n("#nf_expedicao") : 0,
        transportadora: porExpedicao ? 0 : n("#nf_transportadora"),
        data_inicial: porExpedicao ? "" : $("#nf_data_inicial").val(),
        data_final: porExpedicao ? "" : $("#nf_data_final").val(),
        versao: $("#nf_versao").val(),
        sequencia: n("#nf_sequencia"),
    };
}

/** O que falta para pedir a prévia (sem incomodar com aviso enquanto o usuário ainda preenche). */
function faltando(f) {
    if (!f.empresa) return "Escolha a empresa.";
    if (f.expedicao === 0 && origem() === "expedicao") return "Escolha a expedição.";
    if (origem() === "periodo") {
        if (!f.transportadora) return "Escolha a transportadora.";
        if (!f.data_inicial || !f.data_final) return "Informe o período de saída das notas.";
    }
    if (!f.sequencia) return "Informe o sequencial do arquivo.";
    return "";
}

function definirTransportadora(codigo, texto) {
    $("#nf_transportadora").val(codigo || "");
    $("#nf_transportadora_texto").val(codigo ? texto : "");
}

function mostrarOrigem() {
    const porExpedicao = origem() === "expedicao";
    $("#nf_grupo_expedicao").toggleClass("d-none", !porExpedicao);
    $("#nf_grupo_periodo").toggleClass("d-none", porExpedicao);
}

/* ---------- Opções ---------- */

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/notfis/opcoes");
    if (!r.ok) {
        $("#nf_empresa").html(opcao("", "—"));
        return avisarErroApi(r, "Não foi possível carregar as opções");
    }
    const o = r.dados;
    $("#nf_empresa").html(opcao("", "Selecione", o.padroes.empresa) + o.empresas.map((e) => opcao(e.codigo, e.nome, o.padroes.empresa)).join(""));
    $("#nf_f_empresa").html(opcao("", "Todas") + o.empresas.map((e) => opcao(e.codigo, e.nome)).join(""));
    $("#nf_versao").html(o.versoes.map((v) => opcao(v.codigo, v.nome, o.padroes.versao)).join(""));
    $("#nf_data_inicial").val(o.padroes.data_inicial);
    $("#nf_data_final").val(o.padroes.data_final);
    $("#nf_sequencia").val(o.padroes.sequencia);
    estado.historicoDisponivel = o.historico_disponivel;
    estado.padroes = o.padroes;
    $("#nf_sem_historico").toggleClass("d-none", o.historico_disponivel);
    if (o.padroes.empresa) await carregarExpedicoes();
}

async function carregarExpedicoes(codigo = "") {
    const empresa = $("#nf_empresa").val();
    const $s = $("#nf_expedicao");
    if (!empresa) return $s.html(opcao("", "Escolha a empresa"));
    const atual = codigo || $s.val();
    const r = await api_requisicao("GET", `/notfis/expedicoes?${new URLSearchParams({ empresa, texto: codigo })}`);
    if (!r.ok) {
        $s.html(opcao("", "—"));
        return avisarErroApi(r, "Não foi possível carregar as expedições");
    }
    const lista = r.dados.data;
    const texto = (e) => `${e.codigo} · ${dataBr(e.data)} · ${e.transportadora ? `${e.transportadora} - ${e.transportadora_nome}` : "sem transportadora"} · ${plural(e.notas, "nota", "notas")}`;
    $s.html(opcao("", lista.length ? "Selecione" : codigo ? "Expedição não encontrada nesta empresa" : "Nenhuma expedição com notas desta empresa", atual)
        + lista.map((e) => opcao(e.codigo, texto(e), atual)).join(""));
}

/* ---------- Prévia ---------- */

function contagens(itens) {
    return `<div class="nf-contagens">${itens.map(([t, v]) => `<div><small>${escapar(t)}</small><strong>${v}</strong></div>`).join("")}</div>`;
}

const aviso = (texto, tipo = "info") => `<div class="small text-${tipo === "info" ? "muted" : tipo} mb-1"><i class="fas fa-${tipo === "info" ? "info-circle" : "exclamation-triangle"} mr-1"></i>${texto}</div>`;

function tabelaNotas(notas) {
    if (!notas.length) return '<div class="alert alert-light border small mb-0">Nenhuma nota de saída para gerar o arquivo com este filtro.</div>';
    return `
        <div class="nf-tabela table-responsive">
            <table class="table table-sm grid-padrao mb-0 w-100">
                <thead><tr><th>Nota</th><th>Emissão</th><th>Saída</th><th>Destinatário</th><th>Cidade / UF</th><th>Frete</th>
                    <th class="text-right">Volumes</th><th class="text-right">Peso bruto</th><th class="text-right">Peso cubado</th><th class="text-right">Total da nota</th><th>Avisos</th></tr></thead>
                <tbody>${notas.map((x) => `
                    <tr class="${x.avisos.length ? "nf-nota-aviso" : ""}">
                        <td class="grid-numero text-nowrap">${escapar(x.serie ? `${x.serie} - ` : "")}${escapar(x.numero)}<div class="grid-subtitulo">Cód. ${escapar(x.codigo)}</div></td>
                        <td class="text-nowrap">${escapar(dataBr(x.emissao))}</td>
                        <td class="text-nowrap">${escapar(dataBr(x.saida))}</td>
                        <td class="nf-destino">${escapar(x.destinatario)}<div class="grid-subtitulo">${escapar(x.documento || "")}</div></td>
                        <td>${escapar(x.cidade || "—")}</td>
                        <td>${escapar(NOMES_FRETE[x.frete] || x.frete || "—")}</td>
                        <td class="text-right grid-numero">${escapar(numero(x.volumes))}</td>
                        <td class="text-right grid-numero">${escapar(qtd(x.peso_bruto))}</td>
                        <td class="text-right grid-numero">${escapar(qtd(x.peso_cubado))}</td>
                        <td class="text-right grid-numero">${escapar(moeda(x.total_nf))}</td>
                        <td>${x.avisos.map((a) => `<span class="badge badge-warning mr-1">${escapar(a)}</span>`).join("") || '<span class="text-muted">—</span>'}</td>
                    </tr>`).join("")}</tbody>
            </table>
        </div>`;
}

function desenharPrevia(p) {
    const t = p.transportadora;
    const e = p.expedicao;
    const periodo = `${dataBr(p.periodo.data_inicial)} a ${dataBr(p.periodo.data_final)}`;
    $("#nf_previa_info").html(`<i class="fas fa-file-alt text-muted mr-1"></i><span class="nf-nome-arquivo">${escapar(p.nome_arquivo)}</span>`
        + ` · ${escapar(t ? `${t.codigo} - ${t.razao}` : "sem transportadora")}`
        + (e ? ` · expedição ${escapar(e.codigo)}` : "") + ` · ${escapar(periodo)}`);
    const r = p.resumo;
    const avisos = [];
    if (e && !e.ativa) avisos.push(aviso("Esta expedição está cancelada.", "warning"));
    if (p.fora_da_empresa) avisos.push(aviso(`${plural(p.fora_da_empresa, "nota da expedição é", "notas da expedição são")} de outra empresa ou não ${p.fora_da_empresa === 1 ? "é" : "são"} de saída válida e ${p.fora_da_empresa === 1 ? "fica" : "ficam"} de fora.`, "warning"));
    if (r.com_aviso) avisos.push(aviso(`${plural(r.com_aviso, "nota tem", "notas têm")} dados incompletos (em amarelo): a transportadora pode recusar o arquivo.`, "warning"));
    if (!p.cubagem_configurada) avisos.push(aviso("O peso cubado vai zerado: a característica de cubagem dos produtos não está configurada nos parâmetros."));
    if (p.sequencial_usado.length) {
        avisos.push(aviso(`O sequencial ${escapar(p.sequencia)} já foi usado em ${p.sequencial_usado.map((s) => `${escapar(s.nome)} (${escapar(dataBr(s.data))})`).join(", ")}.`, "warning"));
    }
    $("#nf_previa").html(
        contagens([
            ["Notas", numero(r.notas)], ["Total das notas", moeda(r.total_nf)], ["Total dos produtos", moeda(r.total_produtos)],
            ["Volumes", numero(r.volumes)], ["Peso bruto", qtd(r.peso_bruto)], ["Layout", p.versao === "50" ? "PROCEDA 5.0" : "PROCEDA 3.1"],
        ])
        + avisos.join("")
        + tabelaNotas(p.notas));
    atualizarBotao();
}

function atualizarBotao() {
    const qtdNotas = estado.previa ? estado.previa.resumo.notas : 0;
    $("#nf_gerar").prop("disabled", !qtdNotas)
        .html(`<i class="fas fa-file-download mr-1"></i>${estado.regerar ? "Gerar de novo e baixar" : "Gerar e baixar"}${qtdNotas ? ` (${plural(qtdNotas, "nota", "notas")})` : ""}`);
}

function limparPrevia(texto) {
    estado.previa = null;
    $("#nf_previa").html("");
    $("#nf_previa_info").text(texto);
    atualizarBotao();
}

/** Espera o usuário parar de digitar antes de pedir a prévia. */
function agendarPrevia() {
    clearTimeout(estado.temporizador);
    estado.temporizador = setTimeout(atualizarPrevia, 350);
}

async function atualizarPrevia() {
    const f = filtro();
    const falta = faltando(f);
    const versao = ++estado.versao;
    if (falta) return limparPrevia(falta);
    const r = await api_requisicao("POST", "/notfis/previa", f);
    if (versao !== estado.versao) return; // outra mudança já pediu uma prévia mais nova
    if (!r.ok) {
        limparPrevia("Não foi possível montar a prévia.");
        if (r.status === 422) {
            const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [r.mensagem];
            return $("#nf_previa").html(`<div class="alert alert-warning py-2 small mb-0">${erros.map((x) => escapar(x)).join("<br>")}</div>`);
        }
        return avisarErroApi(r, "Não foi possível montar a prévia");
    }
    estado.previa = r.dados;
    desenharPrevia(r.dados);
}

/* ---------- Geração e download ---------- */

function baixarArquivo(nome, base64) {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "text/plain;charset=iso-8859-1" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: nome });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function gerar() {
    const p = estado.previa;
    if (!p) return;
    const confirma = await Swal.fire({
        icon: "question",
        title: estado.regerar ? "Gerar o arquivo de novo?" : "Gerar o arquivo NOTFIS?",
        html: `<span class="nf-nome-arquivo">${escapar(p.nome_arquivo)}</span> com ${plural(p.resumo.notas, "nota", "notas")} (${escapar(moeda(p.resumo.total_nf))}).`
            + (estado.regerar ? " O arquivo guardado no histórico é substituído pelo novo." : " O sequencial do sistema passa a ser este."),
        showCancelButton: true, confirmButtonText: "Gerar e baixar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!confirma.isConfirmed) return;
    const r = await api_requisicao("POST", "/notfis/gerar", filtro());
    if (!r.ok) return avisarErroApi(r, "Não foi possível gerar o arquivo");
    baixarArquivo(r.dados.nome, r.dados.conteudo);
    toastr[r.dados.historico_gravado ? "success" : "warning"](escapar(r.dados.message || "Arquivo gerado."));
    sairDoRegerar(false);
    $("#nf_sequencia").val((Number(r.dados.sequencia) % 999) + 1);
    atualizarPrevia();
    carregarHistorico();
}

/* ---------- Histórico ---------- */

function filtrosHistorico() {
    const f = { texto: $("#nf_f_texto").val().trim(), empresa: $("#nf_f_empresa").val(), data_inicial: $("#nf_f_data_inicial").val(), data_final: $("#nf_f_data_final").val() };
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v));
}

async function carregarHistorico() {
    if (!estado.historicoDisponivel) {
        $("#nf_historico").html("");
        return $("#nf_paginacao").html("");
    }
    const params = new URLSearchParams({ ...filtrosHistorico(), limit: POR_PAGINA, offset: estado.pagina * POR_PAGINA });
    const r = await api_requisicao("GET", `/notfis?${params}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível carregar os arquivos gerados");
    estado.historico = r.dados.data;
    desenharHistorico(r.dados);
}

function desenharHistorico({ total, data }) {
    if (!data.length) {
        $("#nf_historico").html('<div class="alert alert-light border small mb-0">Nenhum arquivo gerado com este filtro.</div>');
        return $("#nf_paginacao").html("");
    }
    $("#nf_historico").html(`
        <div class="nf-tabela table-responsive">
            <table class="table table-sm grid-padrao mb-0 w-100">
                <thead><tr><th>Arquivo</th><th>Gerado em</th><th>Transportadora</th><th>Notas de</th>
                    <th class="text-right">Notas</th><th class="text-right">Valor</th><th class="text-right">Ações</th></tr></thead>
                <tbody>${data.map((h) => `
                    <tr>
                        <td><span class="nf-nome-arquivo">${escapar(h.nome_arquivo || "—")}</span><div class="grid-subtitulo">Cód. ${escapar(h.id)} · PROCEDA ${escapar(h.versao === "50" ? "5.0" : "3.1")} · seq. ${escapar(h.sequencia)} · ${escapar(h.empresa_nome ? `${String(h.empresa).padStart(2, "0")} - ${h.empresa_nome}` : `empresa ${h.empresa}`)}</div></td>
                        <td class="text-nowrap">${escapar(dataBr(h.data_cadastro))}<div class="grid-subtitulo">${escapar(h.usuario_nome || (h.usuario ? `usuário ${h.usuario}` : ""))}</div></td>
                        <td class="grid-quebra">${escapar(h.transportadora ? `${h.transportadora} - ${h.transportadora_nome}` : "—")}</td>
                        <td class="text-nowrap">${h.expedicao ? `Expedição ${escapar(h.expedicao)}<div class="grid-subtitulo">` : "<div>"}${escapar(dataBr(h.data_inicial))} a ${escapar(dataBr(h.data_final))}</div></td>
                        <td class="text-right grid-numero">${h.notas === null ? "—" : escapar(numero(h.notas))}</td>
                        <td class="text-right grid-numero">${h.valor_total === null ? "—" : escapar(moeda(h.valor_total))}</td>
                        <td class="text-right text-nowrap nf-acoes">
                            <button type="button" class="btn btn-sm btn-outline-secondary nf-baixar" data-id="${escapar(h.id)}"${h.tem_arquivo ? "" : ' disabled title="Arquivo gerado pelo desktop: use Gerar de novo"'} aria-label="Baixar ${escapar(h.nome_arquivo)}"><i class="fas fa-download"></i></button>
                            <button type="button" class="btn btn-sm btn-outline-primary nf-regerar" data-id="${escapar(h.id)}" title="Gerar de novo" aria-label="Gerar de novo ${escapar(h.nome_arquivo)}"><i class="fas fa-redo"></i></button>
                            <button type="button" class="btn btn-sm btn-outline-danger nf-excluir" data-id="${escapar(h.id)}" title="Excluir do histórico" aria-label="Excluir ${escapar(h.nome_arquivo)}"><i class="fas fa-trash"></i></button>
                        </td>
                    </tr>`).join("")}</tbody>
            </table>
        </div>`);
    const ultima = Math.max(Math.ceil(total / POR_PAGINA) - 1, 0);
    $("#nf_paginacao").html(`
        <small class="text-muted">${plural(total, "arquivo", "arquivos")}${ultima ? ` · página ${estado.pagina + 1} de ${ultima + 1}` : ""}</small>
        ${ultima ? `<div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-secondary nf-pagina" data-pagina="${estado.pagina - 1}"${estado.pagina ? "" : " disabled"}>Anterior</button>
            <button type="button" class="btn btn-outline-secondary nf-pagina" data-pagina="${estado.pagina + 1}"${estado.pagina < ultima ? "" : " disabled"}>Próxima</button>
        </div>` : ""}`);
}

const doHistorico = (id) => (estado.historico || []).find((h) => String(h.id) === String(id));

async function baixarDoHistorico(id) {
    const r = await api_requisicao("GET", `/notfis/${encodeURIComponent(id)}/arquivo`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível baixar o arquivo");
    baixarArquivo(r.dados.nome, r.dados.conteudo);
}

/** Leva o registro para o formulário: a prévia mostra as notas de hoje com o mesmo filtro e sequencial. */
async function regerar(id) {
    const h = doHistorico(id);
    if (!h) return;
    estado.regerar = h;
    $("#nf_empresa").val(String(h.empresa));
    $("#nf_versao").val(h.versao === "50" ? "50" : "31");
    $("#nf_sequencia").val(h.sequencia);
    if (h.expedicao) {
        $("#nf_origem_expedicao").prop("checked", true);
        await carregarExpedicoes(String(h.expedicao));
        $("#nf_expedicao").val(String(h.expedicao));
    } else {
        $("#nf_origem_periodo").prop("checked", true);
        definirTransportadora(h.transportadora, `${h.transportadora} - ${h.transportadora_nome}`);
        $("#nf_data_inicial").val(h.data_inicial);
        $("#nf_data_final").val(h.data_final);
    }
    mostrarOrigem();
    $("#nf_regerando").removeClass("d-none").html(`Gerando de novo o arquivo <strong class="nf-nome-arquivo">${escapar(h.nome_arquivo)}</strong> (código ${escapar(h.id)}), com as notas de hoje.
        <button type="button" class="btn btn-link btn-sm p-0 ml-2 align-baseline" id="nf_cancelar_regerar">Cancelar e gerar um arquivo novo</button>`);
    window.scrollTo({ top: 0, behavior: "smooth" });
    atualizarPrevia();
}

function sairDoRegerar(refazer = true) {
    if (!estado.regerar) return;
    estado.regerar = null;
    $("#nf_regerando").addClass("d-none").html("");
    if (estado.padroes) $("#nf_sequencia").val(estado.padroes.sequencia);
    if (refazer) atualizarPrevia();
}

async function excluir(id) {
    const h = doHistorico(id);
    if (!h) return;
    const confirma = await Swal.fire({
        icon: "warning",
        title: "Excluir do histórico?",
        html: `O arquivo <span class="nf-nome-arquivo">${escapar(h.nome_arquivo)}</span> (código ${escapar(h.id)}) sai da lista e o conteúdo guardado é apagado.`
            + " O arquivo já enviado à transportadora não muda e o sequencial não volta.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!confirma.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/notfis/${encodeURIComponent(id)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o arquivo");
    toastr.success(escapar(r.dados.message || "Arquivo excluído."));
    if (estado.regerar && String(estado.regerar.id) === String(id)) sairDoRegerar();
    carregarHistorico();
}

/* ---------- Eventos ---------- */

$(async function () {
    $("input[name=nf_origem]").on("change", () => { mostrarOrigem(); atualizarPrevia(); });
    $("#nf_empresa").on("change", async () => { await carregarExpedicoes(); atualizarPrevia(); });
    $("#nf_expedicao, #nf_versao, #nf_data_inicial, #nf_data_final").on("change", atualizarPrevia);
    $("#nf_sequencia").on("input", agendarPrevia);
    $("#nf_expedicao_codigo").on("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        carregarExpedicoes(this.value.trim()).then(atualizarPrevia);
    }).on("change", function () { carregarExpedicoes(this.value.trim()).then(atualizarPrevia); });

    const abrirBusca = () => buscarFornecedor({
        titulo: "Transportadora (fornecedor)",
        temValor: !!$("#nf_transportadora").val(),
        aoSelecionar: (r) => { definirTransportadora(r.codigo, textoFornecedor(r)); atualizarPrevia(); },
        aoLimpar: () => { definirTransportadora(); atualizarPrevia(); },
    });
    $("#nf_buscar_transportadora, #nf_transportadora_texto").on("click", abrirBusca);

    $("#nf_gerar").on("click", gerar);
    $("#nf_regerando").on("click", "#nf_cancelar_regerar", () => sairDoRegerar());

    $("#nf_filtros").on("submit", () => { estado.pagina = 0; carregarHistorico(); });
    $("#nf_f_empresa, #nf_f_data_inicial, #nf_f_data_final").on("change", () => { estado.pagina = 0; carregarHistorico(); });
    $("#nf_paginacao").on("click", ".nf-pagina", function () { estado.pagina = Number($(this).data("pagina")) || 0; carregarHistorico(); });
    $("#nf_historico")
        .on("click", ".nf-baixar", function () { baixarDoHistorico($(this).data("id")); })
        .on("click", ".nf-regerar", function () { regerar($(this).data("id")); })
        .on("click", ".nf-excluir", function () { excluir($(this).data("id")); });

    mostrarOrigem();
    await carregarOpcoes();
    atualizarPrevia();
    carregarHistorico();
});
