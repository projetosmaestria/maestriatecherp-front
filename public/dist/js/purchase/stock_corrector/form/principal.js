import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarGrupoProduto, textoGrupo } from "../../../helpers/buscas/grupo.js";
import { menuAcoes, ligarAcoes, tabelaDiferencas, tabelaMovimentos, tabelaProdutosFiltro } from "../utils/acoes.js";
import { seloTipo, seloSituacao, qtd, dataBr } from "../utils/listagem.js";

/*
 * Compras > Estoque > Corretor de estoque: um módulo para os modos da tela (create e view; não há edição nem exclusão,
 * como no desktop).
 *
 * Nova correção (TFRM_CadastroCorretorEstoque): tipo (estoque atual, movimentação ou balanço, este só para supervisor),
 * setor (ativo, das empresas liberadas), observação e os produtos a corrigir (grupo, subgrupo, marca e produtos
 * escolhidos; no balanço valem os filtros do último balanço encerrado do setor). "Ver diferenças" mostra a prévia
 * (POST /corretor_estoque/previa) e só então "Efetuar correção" grava (POST /corretor_estoque), com a conferência da
 * prévia: se o estoque mudou nesse meio tempo, a API responde 409 e a prévia é refeita.
 * Visualizar: os dados gravados, as diferenças, o movimento gerado, os produtos do filtro e o histórico de alterações.
 */

let alterado = false;
let opcoes = { setores: [], marcas: [], subgrupos: [], supervisor: false, limite: 50000, limite_na_hora: 5000 };
let grupo = null;
let produtos = [];
let previa = null;

const AJUDA_TIPO = {
    E: "O estoque atual do setor está certo: o Maestria ERP grava um movimento de correção para a movimentação de cada produto chegar ao estoque atual. O saldo do setor não muda.",
    M: "A movimentação está certa: o estoque do setor passa a ser o saldo da movimentação de cada produto. Nenhum movimento é gravado.",
    B: "Usa o último balanço encerrado do setor: o estoque correto é o contado no balanço mais o que foi movimentado depois do encerramento. O saldo do setor é ajustado e um movimento de correção é gravado no dia anterior ao encerramento. Só para supervisor.",
};

const tipoAtual = () => $("#tipo").val() || "E";
const setorAtual = () => Number($("#setor").val()) || 0;

/* ------------------------------------------------------------------ filtros */

function desenharProdutos() {
    $("#lista_produtos").html(produtos.map((p) => `<span class="badge badge-light border p-2 d-inline-flex align-items-center" style="gap:.35rem">
        ${escapar(p.codigo)} - ${escapar(p.descricao)}
        <button type="button" class="close ml-1 btn-remover-produto" data-codigo="${escapar(p.codigo)}" aria-label="Remover ${escapar(p.descricao)}" style="font-size:1rem">&times;</button>
    </span>`).join(""));
}

function desenharGrupo() {
    $("#grupo_texto").html(grupo ? escapar(textoGrupo(grupo)) : '<span class="text-muted">Todos os grupos</span>');
    const $s = $("#subgrupo").empty().append(new Option("Todos os subgrupos", ""));
    const lista = grupo ? opcoes.subgrupos.filter((s) => Number(s.grupo) === Number(grupo.codigo)) : [];
    lista.forEach((s) => $s.append(new Option(`${s.codigo} - ${s.nome}`, s.codigo)));
    $s.prop("disabled", !grupo || !lista.length);
    $s.siblings(".ajuda").text(!grupo ? "Escolha antes o grupo." : lista.length ? "" : "O grupo não tem subgrupos.");
}

/** Qualquer mudança nos dados invalida a prévia: é preciso ver as diferenças de novo antes de efetuar. */
function invalidarPrevia() {
    alterado = true;
    if (!previa) return;
    previa = null;
    $("#card_previa").addClass("d-none");
    $("#btn_efetuar").prop("disabled", true).attr("title", "Veja as diferenças antes de confirmar").html('<i class="fas fa-check mr-1"></i> Efetuar correção');
}

async function trocarTipo() {
    const tipo = tipoAtual();
    if (tipo === "B" && !opcoes.supervisor) {
        await Swal.fire({ icon: "info", title: "Só para supervisor", text: "A correção pelo balanço altera o saldo do setor com a contagem do balanço e só pode ser feita por um supervisor, como no SAX desktop." });
        $("#tipo").val("E").trigger("change.segmentos");
        return trocarTipo();
    }
    $("#ajuda_tipo").text(AJUDA_TIPO[tipo] || "");
    $("#filtros_produtos").toggleClass("d-none", tipo === "B");
    $("#info_balanco").toggleClass("d-none", tipo !== "B");
    invalidarPrevia();
    if (tipo === "B") carregarBalanco();
}

async function carregarBalanco() {
    const $i = $("#info_balanco");
    if (!setorAtual()) {
        $i.html('<p class="text-muted mb-2">Escolha o setor para ver o último balanço encerrado dele.</p>');
        return;
    }
    $i.html('<div class="text-muted mb-2"><span class="spinner-border spinner-border-sm mr-2"></span>Procurando o balanço…</div>');
    const r = await api_requisicao("GET", `/corretor_estoque/balanco?setor=${setorAtual()}`);
    if (tipoAtual() !== "B") return;
    if (!r.ok) {
        $i.html(`<div class="campo-alerta mb-2">${escapar(r.mensagem || "Não foi possível consultar o balanço agora.")}</div>`);
        return;
    }
    const b = r.dados.balanco;
    if (!b) {
        $i.html('<div class="campo-alerta mb-2">O setor não tem balanço encerrado: escolha outro setor ou outro tipo de correção.</div>');
        return;
    }
    const filtros = [b.grupo ? `grupo ${b.grupo}` : "", b.subgrupo ? `subgrupo ${b.subgrupo}` : "", b.marca ? `marca ${b.marca}` : ""].filter(Boolean).join(", ");
    $i.html(`<div class="alert alert-light border mb-2"><i class="fas fa-clipboard-check mr-1"></i> Balanço <b>${escapar(b.codigo)}</b>, encerrado em <b>${dataBr(b.data_encerramento)} ${escapar(String(b.hora_encerramento || "").slice(0, 5))}</b>,
        com ${qtd(b.itens)} produto(s) contado(s)${filtros ? ` (${escapar(filtros)})` : ""}. Os produtos e os filtros da correção são os do balanço.</div>`);
}

function escolherProduto() {
    buscarProduto({
        titulo: "Produto a corrigir",
        params: {},
        aoSelecionar: (p) => {
            if (produtos.some((x) => Number(x.codigo) === Number(p.codigo))) {
                toastr["info"]("O produto já está na lista.");
                return;
            }
            produtos.push({ codigo: Number(p.codigo), descricao: String(p.descricao || "").trim() });
            desenharProdutos();
            invalidarPrevia();
        },
    });
}

/* ------------------------------------------------------------------ prévia e gravação */

function corpo() {
    const c = { tipo: tipoAtual(), setor: setorAtual() };
    if (c.tipo !== "B") {
        c.grupo = grupo ? Number(grupo.codigo) : 0;
        c.subgrupo = Number($("#subgrupo").val()) || 0;
        c.marca = Number($("#marca").val()) || 0;
        c.produtos = produtos.map((p) => p.codigo);
    }
    return c;
}

function validar() {
    const pendencias = [];
    let primeiro = null;
    if (!setorAtual()) { pendencias.push("Escolha o setor."); primeiro = "#setor"; }
    $("#setor_alerta").toggleClass("d-none", !!setorAtual()).text(setorAtual() ? "" : "Escolha o setor.");
    return { pendencias, primeiro };
}

function desenharPrevia(p) {
    const r = p.resumo;
    const acima = r.com_diferenca > p.limite;
    const avisos = [];
    if (p.bloqueio) avisos.push(`<div class="alert alert-warning mb-2"><i class="fas fa-lock mr-1"></i> ${escapar(p.bloqueio)}</div>`);
    if (acima) avisos.push(`<div class="alert alert-warning mb-2">São ${qtd(r.com_diferenca)} produtos com diferença, acima do limite de ${qtd(p.limite)} por correção. Restrinja os produtos (grupo, subgrupo, marca ou produtos escolhidos) e veja as diferenças de novo.</div>`);
    if (!acima && r.com_diferenca > p.limite_na_hora) avisos.push(`<div class="alert alert-info mb-2"><i class="fas fa-bell mr-1"></i> São ${qtd(r.com_diferenca)} produtos com diferença: ao efetuar, a correção vai para segundo plano. O sino avisa quando terminar e, enquanto isso, os movimentos de estoque esperam ela acabar.</div>`);
    if (r.com_lote && p.tipo !== "E") avisos.push(`<div class="alert alert-light border mb-2">${qtd(r.com_lote)} produto(s) controla(m) lote/série: o saldo do setor é corrigido, mas o saldo dos lotes não muda. Confira depois em Lotes e séries.</div>`);
    const resumo = `<div class="corretor-resumo">
        <span>Produtos verificados <b>${qtd(r.produtos)}</b></span>
        <span>Com diferença <b>${qtd(r.com_diferenca)}</b></span>
        ${p.tipo === "M"
            ? `<span class="text-success">Saldo aumenta <b>${qtd(r.saidas)}</b></span><span class="text-danger">Saldo diminui <b>${qtd(r.entradas)}</b></span>`
            : `<span class="text-success">Entradas <b>${qtd(r.entradas)}</b></span><span class="text-danger">Saídas <b>${qtd(r.saidas)}</b></span>`}
        ${r.mudam_saldo ? `<span>Saldos do setor ajustados <b>${qtd(r.mudam_saldo)}</b></span>` : ""}
        ${r.geram_movimento ? `<span>Movimentos gravados <b>${qtd(r.geram_movimento)}</b></span>` : ""}
    </div>`;
    const tabela = r.com_diferenca
        ? `<div class="corretor-tabela">${tabelaDiferencas(p.data, { tipo: p.tipo })}</div>${p.data.length < r.com_diferenca ? `<p class="ajuda mt-1">Mostrando ${qtd(p.data.length)} de ${qtd(r.com_diferenca)}.</p>` : ""}`
        : '<p class="text-muted mb-1">Nenhuma diferença: a movimentação e o estoque do setor já conferem. Se confirmar, a correção é registrada como "Sem diferenças", sem alterar nada.</p>';
    $("#previa_corretor").html(`${avisos.join("")}${resumo}${tabela}
        <p class="ajuda mt-2 mb-0">A correção não pode ser alterada, excluída nem estornada depois de efetuada. Quantidades na unidade do estoque do produto no setor.</p>`);
    $("#card_previa").removeClass("d-none");
    const bloqueada = !!p.bloqueio || acima;
    $("#btn_efetuar").prop("disabled", bloqueada)
        .attr("title", bloqueada ? "Resolva os avisos da prévia antes de efetuar" : "")
        .html(r.com_diferenca ? '<i class="fas fa-check mr-1"></i> Efetuar correção' : '<i class="fas fa-check mr-1"></i> Registrar sem diferenças');
}

async function verPrevia() {
    const { pendencias, primeiro } = validar();
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de continuar", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        if (primeiro) $(primeiro).trigger("focus");
        return;
    }
    $("#btn_previa").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Verificando…');
    const r = await api_requisicao("POST", "/corretor_estoque/previa", corpo());
    $("#btn_previa").prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Ver diferenças');
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível verificar as diferenças");
        return;
    }
    previa = r.dados;
    desenharPrevia(previa);
    document.getElementById("card_previa").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function efetuar() {
    if (!previa) return;
    const r = previa.resumo;
    const confirmacao = await Swal.fire({
        icon: r.com_diferenca ? "warning" : "question",
        title: r.com_diferenca ? `Corrigir ${qtd(r.com_diferenca)} produto(s)?` : "Registrar sem diferenças?",
        html: r.com_diferenca
            ? `${escapar(AJUDA_TIPO[previa.tipo])}<br><br>Setor <b>${escapar(previa.setor.codigo)} - ${escapar(previa.setor.nome)}</b>. Enquanto a correção é feita, os outros movimentos de estoque desses produtos esperam. Ela não pode ser desfeita.`
            : "Não há diferenças: a correção fica registrada, sem alterar o estoque.",
        showCancelButton: true,
        confirmButtonText: r.com_diferenca ? "Efetuar correção" : "Registrar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f",
    });
    if (!confirmacao.isConfirmed) return;
    $("#btn_efetuar, #btn_previa").prop("disabled", true);
    $("#btn_efetuar").html('<span class="spinner-border spinner-border-sm mr-1"></span> Corrigindo…');
    const res = await api_requisicao("POST", "/corretor_estoque", { ...corpo(), observacao: $("#observacao").val().trim(), conferencia: previa.conferencia });
    $("#btn_previa").prop("disabled", false);
    if (!res.ok) {
        if (res.status === 409) {
            await Swal.fire({ icon: "info", title: "O estoque mudou", text: `${res.mensagem || "O estoque mudou desde a prévia."} As diferenças foram verificadas de novo: confira antes de efetuar.` });
            await verPrevia();
            return;
        }
        desenharPrevia(previa);
        avisarErroApi(res, "Não foi possível efetuar a correção");
        return;
    }
    alterado = false;
    if (res.status === 202) {
        await Swal.fire({ icon: "info", title: "Correção em segundo plano", text: res.dados.message, confirmButtonColor: "#1e1d3f" });
        location.href = `${base()}/purchase/stock_corrector/view/${encodeURIComponent(res.dados.codigo)}`;
        return;
    }
    const extras = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({
        icon: "success",
        title: res.dados.tipo === "Z" ? "Registrado sem diferenças" : "Correção efetuada",
        html: `${escapar(res.dados.message)}${extras ? `<ul class="text-left small mt-2 mb-0">${extras}</ul>` : ""}`,
        confirmButtonColor: "#1e1d3f",
    });
    location.href = `${base()}/purchase/stock_corrector?abrir=${encodeURIComponent(res.dados.codigo)}`;
}

async function iniciarCriacao() {
    const agora = new Date();
    $("#data").val(`${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`);
    const r = await api_get("/corretor_estoque/opcoes").catch(() => null);
    if (r && Array.isArray(r.setores)) opcoes = { ...opcoes, ...r };
    opcoes.setores.forEach((s) => $("#setor").append(new Option(`${s.codigo} - ${s.nome}`, s.codigo)));
    opcoes.marcas.forEach((m) => $("#marca").append(new Option(m.nome, m.codigo)));
    if (!opcoes.setores.length) {
        $("#setor").siblings(".ajuda").after('<div class="campo-alerta">Nenhum setor ativo disponível para você: confira a Liberação de filial.</div>');
    } else if (opcoes.setores.length === 1) {
        $("#setor").val(opcoes.setores[0].codigo);
    }
    $("#ajuda_tipo").text(AJUDA_TIPO[tipoAtual()]);
    desenharGrupo();
    alterado = false;

    $("#tipo").on("change", trocarTipo);
    $("#setor").on("change", () => { invalidarPrevia(); $("#setor_alerta").addClass("d-none"); if (tipoAtual() === "B") carregarBalanco(); });
    $("#subgrupo, #marca").on("change", invalidarPrevia);
    $("#observacao").on("input", () => { alterado = true; });
    const escolherGrupo = () => buscarGrupoProduto({
        titulo: "Grupo dos produtos",
        aoSelecionar: (g) => { grupo = { codigo: Number(g.codigo), nome: String(g.nome || "").trim() }; desenharGrupo(); invalidarPrevia(); },
        aoLimpar: () => { grupo = null; desenharGrupo(); invalidarPrevia(); },
        temValor: !!grupo,
    });
    $("#btn_grupo, #grupo_texto").on("click", escolherGrupo);
    $("#grupo_texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherGrupo(); } });
    $("#btn_adicionar_produto").on("click", escolherProduto);
    $("#lista_produtos").on("click", ".btn-remover-produto", function () {
        produtos = produtos.filter((p) => String(p.codigo) !== String($(this).data("codigo")));
        desenharProdutos();
        invalidarPrevia();
    });
    $("#btn_previa").on("click", verPrevia);
    $("#btn_efetuar").on("click", efetuar);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#setor").trigger("focus");
}

/* ------------------------------------------------------------------ visualizar */

const campo = (rotulo, valor, classe = "col-12 col-sm-6 col-lg-3") => `<div class="${classe}"><div class="form-group"><label>${rotulo}</label><div>${valor || '<span class="text-muted">—</span>'}</div></div></div>`;

async function iniciarVisualizacao() {
    const codigo = $("#id").val();
    const r = await api_requisicao("GET", `/corretor_estoque/${codigo}`);
    if (!r.ok) {
        $("#dados_corretor").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a correção agora.")}</div>`);
        return;
    }
    const d = r.dados;
    $("#corretor_subtitulo").text(`${d.tipo_texto} · setor ${d.setor} - ${d.setor_nome}`);
    $("#selos_corretor").html(`<div class="d-flex flex-wrap align-items-center" style="gap:.25rem">${seloTipo(d.tipo)} ${seloSituacao(d.situacao)}</div>`);
    if (d.situacao !== "E") {
        $("#aviso_situacao").removeClass("d-none").html(d.situacao === "R"
            ? `<div class="text-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Esta correção não foi concluída: nada foi gravado no estoque. ${escapar(d.observacao || "")}</div>`
            : '<div class="text-warning"><i class="fas fa-hourglass-half mr-1"></i> Esta correção está em processamento: os movimentos de estoque do setor esperam ela terminar. O sino avisa quando terminar; esta página se atualiza sozinha.</div>');
        if (d.situacao === "A") setTimeout(() => location.reload(), 15000);
    }
    $("#dados_corretor").html(`<div class="row">
        ${campo("Nº da correção", `<span class="grid-numero">${escapar(d.codigo)}</span>`)}
        ${campo("Data", `${dataBr(d.data)} ${escapar(d.hora || "")}`)}
        ${campo("Encerramento", d.situacao === "E" ? `${dataBr(d.data_encerramento)} ${escapar(d.hora_encerramento || "")}` : "")}
        ${campo("Responsável", escapar(d.responsavel_nome || ""))}
        ${campo("Tipo de correção", seloTipo(d.tipo))}
        ${campo("Setor", `${escapar(d.setor)} - ${escapar(d.setor_nome)}`)}
        ${campo("Filtros", escapar(d.filtros_texto || "Todos os produtos do setor"), "col-12 col-lg-6")}
        ${campo("Produtos corrigidos", `<b>${qtd(d.produtos)}</b> <small class="text-muted">${d.tipo === "M" ? `(${qtd(d.entradas)} com o saldo diminuído, ${qtd(d.saidas)} aumentado)` : `(${qtd(d.entradas)} com entrada, ${qtd(d.saidas)} com saída)`}</small>`)}
        ${d.balanco_ligado ? campo("Balanço aberto com ela", escapar(d.balanco_ligado)) : ""}
        ${campo("Observação", d.observacao && d.situacao !== "R" ? `<span style="white-space:pre-wrap">${escapar(d.observacao)}</span>` : "", "col-12 col-lg-6")}
    </div>`);
    const difs = d.diferencas || [];
    const totalDifs = d.total_diferencas || difs.length;
    $("#qtd_diferencas").text(totalDifs ? `· ${qtd(totalDifs)}` : "");
    $("#diferencas_corretor").html(`<div class="corretor-tabela">${tabelaDiferencas(difs, { tipo: d.tipo, vazio: d.tipo === "Z" ? "A correção não encontrou diferenças." : "Nenhuma diferença registrada." })}</div>
        ${difs.length < totalDifs ? `<p class="ajuda mt-1 mb-0">Mostrando ${qtd(difs.length)} de ${qtd(totalDifs)}: o relatório em PDF traz as mesmas linhas; para ver um produto, filtre pelo código na Movimentação de estoque.</p>` : ""}
        ${d.sem_diferenca_registrados ? `<p class="ajuda mt-1 mb-0">O SAX desktop registrou também ${qtd(d.sem_diferenca_registrados)} produto(s) conferido(s) sem diferença.</p>` : ""}`);
    const movs = d.movimentos || [];
    const totalMovs = d.total_movimentos || movs.length;
    $("#qtd_movimentos").text(totalMovs ? `· ${qtd(totalMovs)}` : "");
    $("#movimentos_corretor").html(`${tabelaMovimentos(movs)}${movs.length < totalMovs ? `<p class="ajuda mt-1 mb-0">Mostrando ${qtd(movs.length)} de ${qtd(totalMovs)}.</p>` : ""}`);
    $("#qtd_produtos_filtro").text((d.produtos_filtro || []).length ? `· ${qtd(d.produtos_filtro.length)}` : "");
    $("#produtos_filtro_corretor").html(tabelaProdutosFiltro(d.produtos_filtro || []));
    $("#menu_mais_acoes").html(menuAcoes(d));
    ligarAcoes({ registro: () => d });
    iniciarHistorico({ tabela: "corretor_estoque", registroId: d.codigo });
}

export function iniciarFormulario(modo) {
    $(modo === "view" ? iniciarVisualizacao : iniciarCriacao);
}
