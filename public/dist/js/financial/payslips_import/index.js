import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { escapar, moeda, janela } from "../../helpers/acoes_registro.js";
import { showSpinner, hideSpinner } from "../../helpers/form.js";

/*
 * Importar holerites. A API (/holerite/importacao/previa) lê o arquivo e decide o que entra e o que fica de fora; a tela
 * mostra, deixa desmarcar funcionários e ligar o que não foi achado a um colaborador. Cada mudança refaz a prévia. A
 * gravação manda a "conferencia" da última prévia: se algo mudou no cadastro, a API responde 409. O arquivo fica só na
 * memória desta página e vai de novo a cada pedido.
 */

const COR = "#1e1d3f";
const FORMATOS = {
    dominio: { aceita: ".xls,.xlsx", ajuda: "Planilha do Domínio (XLS ou XLSX), com um mês em cada coluna." },
    pholha: { aceita: ".xls,.xlsx", ajuda: "Planilha do Pholha (XLS ou XLSX). A competência é a do arquivo." },
    questor: { aceita: ".fun,.txt,.csv", ajuda: "Arquivo de texto do Questor (.FUN), só com os totais. A competência é a do arquivo." },
};
const campo = (id) => $(`#ih_${id}`);
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const cpf = (v) => String(v || "").replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
const selo = (texto, cor) => `<span class="badge badge-${cor}">${texto}</span>`;
const entra = (p) => p.estado === "importa" || p.estado === "substitui";
const estado = { opcoes: null, arquivo: null, previa: null, tabela: null, desmarcados: new Set(), funcionarios: {}, pedidoAtual: 0, espera: null };

// ---------------------------------------------------------------- arquivo e opções

const layout = () => (estado.opcoes.sistemas.find((s) => String(s.codigo) === campo("sistema").val()) || {}).layout;

function mostrarFormato() {
    const f = FORMATOS[layout()];
    campo("arquivo").attr("accept", f ? f.aceita : ".xls,.xlsx,.fun,.txt,.csv");
    campo("ajuda_arquivo").text(f ? f.ajuda : "Escolha o sistema de folha para ver o formato do arquivo.");
}

function definirArquivo(arquivo) {
    estado.arquivo = arquivo;
    campo("arquivo").removeClass("is-invalid").next(".custom-file-label").text(arquivo ? arquivo.nome : "Escolha o arquivo…");
    if (!arquivo) campo("arquivo").val("");
}

/** Lê o arquivo escolhido em base64. */
function lerArquivo(file) {
    if (file.size > estado.opcoes.tamanho_maximo) {
        definirArquivo(null);
        Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "O arquivo passa de 10 MB. Confira se é mesmo o arquivo da folha.", confirmButtonColor: COR });
        return Promise.resolve();
    }
    return new Promise((resolver) => {
        const leitor = new FileReader();
        leitor.onload = () => { definirArquivo({ nome: file.name, conteudo: String(leitor.result).split(",")[1] || "" }); resolver(); };
        leitor.onerror = () => {
            definirArquivo(null);
            Swal.fire({ icon: "error", title: "Não foi possível ler o arquivo", text: "Escolha o arquivo de novo. Se ele estiver aberto em outro programa, feche antes.", confirmButtonColor: COR });
            resolver();
        };
        leitor.readAsDataURL(file);
    });
}

/** Dado do formulário alterado: a prévia não vale mais e precisa ser refeita. */
function descartarPrevia() {
    clearTimeout(estado.espera);
    estado.pedidoAtual += 1;
    estado.previa = null;
    estado.desmarcados.clear();
    estado.funcionarios = {};
    campo("previa").prop("hidden", true);
    atualizarBotoes();
}

/** Lista os pendentes numa mensagem só e leva o foco ao primeiro. */
function validar() {
    const problemas = [];
    const falta = (id, texto) => { problemas.push([id, texto]); campo(id).addClass("is-invalid"); };
    $("#ih_form .is-invalid").removeClass("is-invalid");
    if (!campo("sistema").val()) falta("sistema", "Escolha o sistema de folha");
    if (!estado.arquivo) falta("arquivo", "Escolha o arquivo da folha");
    if (!campo("competencia").val()) falta("competencia", "Informe a competência");
    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${problemas.map(([, t]) => `<li>${t}</li>`).join("")}</ul>`, confirmButtonText: "Entendi", confirmButtonColor: COR, returnFocus: false })
        .then(() => campo(problemas[0][0]).trigger("focus"));
    return false;
}

const corpo = () => ({
    sistema: Number(campo("sistema").val()), competencia: campo("competencia").val().split("-").reverse().join("/"), decimo: campo("decimo").is(":checked"),
    existentes: campo("existentes").val(), arquivo: estado.arquivo, desmarcados: [...estado.desmarcados],
    funcionarios: Object.fromEntries(Object.entries(estado.funcionarios).map(([n, c]) => [n, c.codigo])),
});

// ---------------------------------------------------------------- prévia

async function carregarPrevia({ silencioso = false } = {}) {
    const pedido = ++estado.pedidoAtual;
    atualizarBotoes(true);
    const r = await api_requisicao("POST", "/holerite/importacao/previa", corpo(), { silencioso });
    if (pedido !== estado.pedidoAtual) return;
    if (!r.ok) {
        avisarErro(r, "Não foi possível ler o arquivo");
        return descartarPrevia();
    }
    const primeira = !estado.previa;
    estado.previa = r.dados;
    if (primeira) campo("mostrar").val("");
    campo("previa").prop("hidden", false);
    desenharAvisos();
    desenharResumo();
    desenharGrid(!primeira);
    atualizarBotoes();
    if (primeira) campo("previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

/** O 422 pode trazer nomes do arquivo: cada linha vai como texto. */
function avisarErro(r, titulo) {
    if (r.status !== 422) return avisarErroApi(r, titulo);
    return Swal.fire({ icon: "warning", title: titulo, html: r.mensagem.split("<br>").map(escapar).join("<br>"), confirmButtonText: "Entendi", confirmButtonColor: COR });
}

function desenharAvisos() {
    const p = estado.previa;
    const sem = p.resumo.sem_funcionario;
    campo("avisos").html([
        ...p.avisos.map((a) => ["fa-exclamation-triangle", escapar(a)]),
        ...(sem ? [["fa-user-slash", `${sem === 1 ? "1 funcionário do arquivo não foi achado" : `${inteiro(sem)} funcionários do arquivo não foram achados`} no cadastro de colaboradores. Escolha o colaborador na grid ou siga sem ${sem === 1 ? "ele" : "eles"}.`]] : []),
    ].map(([icone, texto]) => `<div class="alert alert-warning mb-2"><i class="fas ${icone} mr-2"></i>${texto}</div>`).join(""));

    const linhas = p.codigos.map((c) => `<tr><td class="grid-numero">${escapar(c.codigo || "—")}</td><td>${escapar(c.descricao || "")}</td>
        <td>${c.problema === "tipo_diferente" ? `Na folha é ${c.tipo === "D" ? "desconto" : "vencimento"}, mas está ligado a <b>${escapar(c.evento)}</b>, que é ${c.tipo === "D" ? "vencimento" : "desconto"}` : "Sem ligação com um vencimento/desconto do Maestria ERP"}</td>
        <td class="text-right">${inteiro(c.funcionarios)}</td></tr>`).join("");
    campo("codigos").html(!p.codigos.length ? "" : `<div class="card border-${p.bloqueado ? "danger" : "warning"}">
        <div class="card-header"><h2 class="card-title"><i class="fas ${p.bloqueado ? "fa-ban text-danger" : "fa-exclamation-triangle text-warning"} mr-2"></i>${p.bloqueado ? "Corrija os códigos da folha antes de importar" : "Códigos da folha a corrigir"}</h2></div>
        <div class="card-body pb-2">
            <p class="mb-2">${p.bloqueado ? "" : "Só funcionários que ficam de fora usam estes códigos, então a importação pode seguir. "}Ligue cada código em <a href="${window.base_url || ""}/financial/payroll_items" target="_blank" rel="noopener">Financeiro &gt; Cadastros &gt; Vencimentos/descontos</a>, na seção Referências do vencimento ou desconto, escolhendo o sistema <b>${escapar(p.sistema.descricao)}</b>. Depois clique em "Conferir de novo".</p>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Código</th><th>Descrição na folha</th><th>O que corrigir</th><th class="text-right">Funcionários</th></tr></thead><tbody>${linhas}</tbody></table></div>
            <button type="button" class="btn btn-sm btn-outline-primary mb-2" id="ih_conferir"><i class="fas fa-sync-alt mr-1"></i> Conferir de novo</button>
        </div></div>`);
}

function desenharResumo() {
    const { resumo: r, competencia, decimo } = estado.previa;
    campo("titulo").text(`· ${decimo ? "13º salário, " : ""}${competencia}`);
    const item = (rotulo, valor) => `<div class="pd-indicador"><small>${rotulo}</small><strong>${valor}</strong></div>`;
    campo("resumo").html(item("Entram", `${inteiro(r.entram)} de ${inteiro(r.total)}`) + (r.substituem ? item("Substituem", inteiro(r.substituem)) : "")
        + item("Vencimentos", moeda(r.vencimentos)) + item("Descontos", moeda(r.descontos)) + item("Líquido", moeda(r.liquido)));
}

function celulaColaborador(p) {
    const trocar = `<button type="button" class="btn btn-sm btn-link p-0" data-escolher="${p.n}">`;
    if (p.funcionario) {
        return `<span class="grid-titulo">${escapar(p.funcionario.nome)}</span><div class="grid-subtitulo">Código ${p.funcionario.numero}${p.funcionario.ativo ? "" : " · inativo"}${p.escolhido ? ` · escolhido por você · ${trocar}Trocar</button>` : ""}</div>`;
    }
    const sugestoes = p.sugestoes.map((s, i) => `<button type="button" class="btn btn-sm btn-outline-secondary mb-1" data-sugestao="${p.n}" data-posicao="${i}" title="Usar este colaborador">É ${escapar(s.nome)}${s.ativo ? "" : " (inativo)"}?</button>`).join(" ");
    return `<div class="ih-sugestoes">${sugestoes}${sugestoes ? "<br>" : ""}${trocar}<i class="fas fa-search mr-1"></i>Escolher o colaborador</button></div>`;
}

function celulas(p) {
    const situacao = p.estado === "importa" ? selo("Importa", "success") : p.estado === "substitui" ? selo("Substitui", "info") : p.estado === "desmarcado" ? selo("Desmarcado", "secondary")
        : `${selo("Fica de fora", "warning")}<span class="ih-motivo">${escapar(p.motivo)}</span>${
            // No celular a coluna do colaborador fica atrás do "+"; a escolha precisa estar à vista
            p.falta_funcionario ? `<button type="button" class="btn btn-sm btn-link p-0 d-md-none" data-escolher="${p.n}">Escolher o colaborador</button>` : ""}`;
    const marca = p.estado === "fora" ? "" : `<input type="checkbox" data-marcar="${p.n}" aria-label="Importar ${escapar(p.nome)}" ${entra(p) ? "checked" : ""}>`;
    const documento = p.cpf ? `CPF ${cpf(p.cpf)}` : p.registro ? `Registro ${escapar(p.registro)}` : `Linha ${p.linha}`;
    return [marca, `<span class="grid-titulo">${escapar(p.nome || "Sem nome")}</span><div class="grid-subtitulo">${documento}${p.itens.length ? ` · <button type="button" class="btn btn-sm btn-link p-0" data-itens="${p.n}">${p.itens.length === 1 ? "1 item" : `${p.itens.length} itens`}</button>` : ""}</div>`,
        celulaColaborador(p), moeda(p.vencimentos), moeda(p.descontos), moeda(p.liquido), situacao];
}

const visiveis = () => {
    const mostrar = campo("mostrar").val();
    return estado.previa.pessoas.filter((p) => !mostrar || (mostrar === "entra") === entra(p));
};

function desenharGrid(manterPagina = false) {
    const t = manterPagina && estado.tabela;
    const pagina = t ? estado.tabela.page() : 0;
    const ordem = t ? estado.tabela.order() : [];
    const tamanho = estado.tabela ? estado.tabela.page.len() : 25;
    if (estado.tabela) estado.tabela.destroy();
    const pessoas = visiveis();
    const valor = (alvo, chave) => ({ targets: alvo, className: "text-right grid-numero", type: "num", render: (v, modo, linha) => (modo === "display" ? v : Number(linha.pessoa[chave]) || 0) });
    const nomeDe = (alvo, ler) => ({ targets: alvo, render: (v, modo, linha) => (modo === "sort" ? ler(linha.pessoa) : v) });
    campo("grid").html(`<table class="table grid-padrao" style="width:100%"><thead><tr><th class="ih-marca"><input type="checkbox" id="ih_todos" aria-label="Marcar todos"></th>${["Funcionário no arquivo", "Colaborador no Maestria ERP", "Vencimentos", "Descontos", "Líquido", "Situação"].map((x) => `<th>${x}</th>`).join("")}</tr></thead></table>`);
    estado.tabela = campo("grid").find("table").DataTable({
        data: pessoas.map((p) => Object.assign(celulas(p), { pessoa: p })),
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum funcionário com este filtro" },
        responsive: true,
        autoWidth: false, searching: false, pageLength: tamanho, lengthMenu: [25, 50, 100, 500], order: ordem,
        columnDefs: [
            { targets: 0, orderable: false, className: "ih-marca all", responsivePriority: 1 },
            { className: "ih-principal all", responsivePriority: 2, ...nomeDe(1, (p) => p.nome) },
            { className: "ih-quebra", responsivePriority: 5, ...nomeDe(2, (p) => (p.funcionario ? p.funcionario.nome : "")) },
            valor(3, "vencimentos"), valor(4, "descontos"), { ...valor(5, "liquido"), responsivePriority: 3 },
            { targets: 6, className: "ih-quebra", responsivePriority: 4 },
        ],
        // O clique na caixa e nos botões não abre os detalhes da linha (no celular o "+" fica na mesma coluna)
        createdRow: (tr, d) => $(tr).toggleClass("ih-fora", !entra(d.pessoa)).find("[data-marcar]").on("click", (e) => e.stopPropagation()),
        dom: "t<'d-flex flex-wrap align-items-center justify-content-between px-3 pt-2'lip>",
    });
    if (pagina) estado.tabela.page(Math.min(pagina, Math.max(estado.tabela.page.info().pages - 1, 0))).draw("page");
    const marcaveis = pessoas.filter((p) => p.estado !== "fora");
    const marcados = marcaveis.filter(entra).length;
    campo("todos").prop({ disabled: !marcaveis.length, checked: marcados > 0 && marcados === marcaveis.length, indeterminate: marcados > 0 && marcados < marcaveis.length });
}

/** Refaz a prévia depois de marcar ou de escolher um colaborador. */
function refazer() {
    atualizarBotoes(true);
    clearTimeout(estado.espera);
    estado.pedidoAtual += 1;
    estado.espera = setTimeout(() => carregarPrevia({ silencioso: true }), 400);
}

function marcar(numeros, ligado) {
    numeros.forEach((n) => (ligado ? estado.desmarcados.delete(n) : estado.desmarcados.add(n)));
    refazer();
}

const pessoaDe = (n) => estado.previa.pessoas.find((p) => p.n === Number(n));

function escolherColaborador(n) {
    const p = pessoaDe(n);
    abrirBusca({
        ...configBuscaColaborador({ titulo: `Colaborador de ${p.nome || `linha ${p.linha}`}` }),
        aoSelecionar: (r) => { estado.funcionarios[p.n] = { codigo: r.codigo, texto: textoColaborador(r) }; refazer(); },
        aoLimpar: () => { delete estado.funcionarios[p.n]; refazer(); },
        temValor: () => !!estado.funcionarios[p.n],
    });
}

function verItens(n) {
    const p = pessoaDe(n);
    const linhas = p.itens.map((i) => `<tr><td>${escapar([i.codigo, i.descricao].filter(Boolean).join(" - "))}</td><td>${i.evento ? escapar(`${i.evento} - ${i.evento_nome}`) : selo("Sem ligação", "danger")}</td>
        <td class="text-right">${i.vencimento ? moeda(i.vencimento) : ""}</td><td class="text-right">${i.desconto ? moeda(i.desconto) : ""}</td></tr>`).join("");
    janela(escapar(p.nome || `Linha ${p.linha}`), p.funcionario ? escapar(`${p.funcionario.numero} - ${p.funcionario.nome}`) : "", "modal-lg").find(".modal-body").html(
        `<div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Na folha</th><th>No Maestria ERP</th><th class="text-right">Vencimento</th><th class="text-right">Desconto</th></tr></thead><tbody>${linhas}</tbody>
            <tfoot><tr><th colspan="2">Líquido ${moeda(p.liquido)}</th><th class="text-right">${moeda(p.vencimentos)}</th><th class="text-right">${moeda(p.descontos)}</th></tr></tfoot></table></div>
            <p class="small text-muted mb-0">Salário base ${moeda(p.salario_base)}${p.base_irrf ? ` · Base do IRRF ${moeda(p.base_irrf)}` : ""}</p>`,
    );
}

function atualizarBotoes(carregando = false) {
    const p = estado.previa;
    const total = p ? p.resumo.entram : 0;
    $("#btn_previa").prop("hidden", !!p).prop("disabled", carregando && !p);
    $("#btn_importar").prop("hidden", !p).prop("disabled", carregando || !total || p.bloqueado)
        .find("span").text(carregando ? "Atualizando a prévia…" : `Importar ${inteiro(total)} ${total === 1 ? "holerite" : "holerites"}`);
    $("#btn_exportar").prop("disabled", !p || carregando).attr("title", p ? "" : "Faça a prévia para exportar");
}

// ---------------------------------------------------------------- gravação e exportação

async function importar() {
    const p = estado.previa;
    if (!p) return;
    const r = p.resumo;
    const confirmacao = await Swal.fire({
        icon: "question",
        title: `Importar ${inteiro(r.entram)} ${r.entram === 1 ? "holerite" : "holerites"}?`,
        html: `<div class="text-left">Competência <b>${escapar(p.competencia)}</b>${p.decimo ? " (13º salário)" : ""}<br>Líquido <b>${moeda(r.liquido)}</b>
            <ul class="mt-2 mb-2">${r.substituem ? `<li>${inteiro(r.substituem)} ${r.substituem === 1 ? "importado antes será excluído e substituído" : "importados antes serão excluídos e substituídos"}</li>` : ""}
            ${r.fora ? `<li>${inteiro(r.fora)} ${r.fora === 1 ? "funcionário fica" : "funcionários ficam"} de fora</li>` : ""}${r.desmarcados ? `<li>${inteiro(r.desmarcados)} ${r.desmarcados === 1 ? "desmarcado" : "desmarcados"} por você</li>` : ""}</ul>
            <p class="small text-muted mb-0">Para desfazer, use "Estornar a importação da planilha" num dos holerites, enquanto nenhum tiver gerado pagamento.</p></div>`,
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Cancelar", confirmButtonColor: COR,
    });
    if (!confirmacao.isConfirmed) return;
    const x = await api_requisicao("POST", "/holerite/importacao", { ...corpo(), conferencia: p.conferencia });
    if (x.ok) {
        const competencia = p.competencia.split("/").reverse().join("-");
        definirArquivo(null);
        descartarPrevia();
        const fim = await Swal.fire({ icon: "success", title: "Holerites importados", text: x.mensagem, showCancelButton: true, confirmButtonText: "Ver os holerites", cancelButtonText: "Fechar", confirmButtonColor: COR });
        if (fim.isConfirmed) {
            // A listagem abre com o filtro gravado: só a competência importada
            sessionStorage.setItem("holerites_filtros", JSON.stringify({ mes: competencia, situacao: "TODOS" }));
            sessionStorage.removeItem("holerites_filtro_avancado");
            location.href = `${window.base_url || ""}/financial/payslips`;
        }
        return;
    }
    if (x.status === 409) {
        const y = await Swal.fire({ icon: "warning", title: "A prévia mudou", text: x.mensagem, showCancelButton: true, confirmButtonText: "Refazer a prévia", cancelButtonText: "Fechar", confirmButtonColor: COR });
        if (y.isConfirmed) carregarPrevia();
        return;
    }
    avisarErro(x, "Não foi possível importar");
}

/** O arquivo da folha vai no corpo, por isso a exportação é um POST e o resultado é baixado daqui. */
async function exportar(formato) {
    showSpinner();
    try {
        const resposta = await fetch(`${window.base_url || ""}/financial/payslips_import/exportar/${formato}`, {
            method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" }, body: JSON.stringify(corpo()),
        });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            return avisarErro({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível exportar");
        }
        const link = document.createElement("a");
        link.href = URL.createObjectURL(await resposta.blob());
        link.download = `importar-holerites-${estado.previa.competencia.replace("/", "-")}.${formato}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch (e) {
        avisarErroApi({ ok: false, status: 0, dados: null, mensagem: "" }, "Não foi possível exportar");
    } finally {
        hideSpinner();
    }
}

// ---------------------------------------------------------------- início

function limpar() {
    const hoje = new Date();
    campo("sistema").val(estado.opcoes.sistemas.length === 1 ? estado.opcoes.sistemas[0].codigo : "");
    campo("competencia").val(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`);
    campo("existentes").val("pular").trigger("change");
    campo("decimo").prop("checked", false);
    $("#ih_form .is-invalid").removeClass("is-invalid");
    definirArquivo(null);
    mostrarFormato();
    descartarPrevia();
}

$(async function () {
    const r = await api_requisicao("GET", "/holerite/importacao/opcoes");
    if (!r.ok) {
        $("#btn_previa, #btn_limpar").prop("disabled", true);
        return avisarErroApi(r, "Não foi possível abrir a tela");
    }
    estado.opcoes = r.dados;
    r.dados.sistemas.forEach((s) => campo("sistema").append(new Option(s.descricao, s.codigo)));
    if (!r.dados.sistemas.length) {
        Swal.fire({ icon: "info", title: "Cadastre o sistema de folha", html: 'Nenhum sistema de folha com layout de importação. Cadastre <b>DOMINIO</b>, <b>PHOLHA</b> ou <b>QUESTOR</b>, sem acento, em Financeiro &gt; Cadastros &gt; Sistemas de folha.', confirmButtonColor: COR });
    }
    limpar();

    campo("sistema").on("change", function () { $(this).removeClass("is-invalid"); mostrarFormato(); descartarPrevia(); });
    campo("arquivo").on("change", async function () {
        descartarPrevia();
        if (this.files[0]) await lerArquivo(this.files[0]);
        else definirArquivo(null);
    });
    campo("competencia").on("change", function () { $(this).removeClass("is-invalid"); descartarPrevia(); });
    campo("decimo").on("change", descartarPrevia);
    campo("existentes").on("change", function () {
        // Substituir exclui holerites: sem a permissão o aviso aparece e a opção volta
        if (this.value === "substituir" && estado.opcoes.aviso_substituir) {
            Swal.fire({ icon: "warning", title: "Acesso Negado", html: estado.opcoes.aviso_substituir, confirmButtonColor: COR });
            return $(this).val("pular").trigger("change");
        }
        descartarPrevia();
    });
    $("#btn_previa").on("click", () => { if (validar()) carregarPrevia(); });
    $("#btn_importar").on("click", importar);
    $("#btn_limpar").on("click", limpar);
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); if (estado.previa) exportar($(this).data("formato")); });
    campo("codigos").on("click", "#ih_conferir", () => carregarPrevia());
    campo("mostrar").on("change", () => desenharGrid());
    campo("grid").on("change", "[data-marcar]", function () { marcar([Number(this.dataset.marcar)], this.checked); });
    campo("grid").on("change", "#ih_todos", function () { marcar(visiveis().filter((p) => p.estado !== "fora").map((p) => p.n), this.checked); });
    campo("grid").on("click", "[data-escolher]", function (e) { e.stopPropagation(); escolherColaborador(this.dataset.escolher); });
    campo("grid").on("click", "[data-itens]", function (e) { e.stopPropagation(); verItens(this.dataset.itens); });
    campo("grid").on("click", "[data-sugestao]", function (e) {
        e.stopPropagation();
        const s = pessoaDe(this.dataset.sugestao).sugestoes[Number(this.dataset.posicao)];
        estado.funcionarios[this.dataset.sugestao] = { codigo: s.codigo, texto: s.nome };
        refazer();
    });
    // Aviso ao sair com a prévia feita e não importada
    window.addEventListener("beforeunload", (e) => { if (estado.previa) { e.preventDefault(); e.returnValue = ""; } });
});
