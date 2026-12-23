import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, janela, consultar, falhou, escapar } from "../../../helpers/acoes_registro.js";
import { verificarMercos } from "../../../helpers/mercos_vinculo.js";

/*
 * "Configuração de impressão de cobrança" do menu de contexto de Tipos de pagamento/recebimento (ConfigBoleto.pas do Maestria ERP
 * desktop): modelo da impressão e o texto do recibo do pagador, com a lista de variáveis e a prévia com dados de exemplo.
 * Os dados são os mesmos do desktop: o que se grava aqui vale nos dois.
 */

const ATRIBUTO = "acao-tipo-recebimento";
const FONTE = "font-family:SFMono-Regular,Menlo,Consolas,'Courier New',monospace;font-size:.8rem;line-height:1.35";
const DICAS = {
    RECEBIMENTO: "O texto sai no recibo do pagador do boleto, no Maestria ERP e no SAX desktop. Cada variável ocupa a largura dela: os espaços depois do código fazem parte da variável.",
    FATURAMENTO: "O texto sai no recibo do pagador com os dados da nota. O número entre colchetes é a largura: 000 traz o valor inteiro. Produtos, serviços e parcelas se repetem nas linhas depois de »PROD[1], »SERV[1] ou »PARC[1]; o número é a quantidade de linhas do modelo.",
    MATRICIAL: "O texto é o documento inteiro, impresso só pelo SAX desktop em impressora matricial. No Maestria ERP, use a duplicata em PDF (Recebimentos > Cobranças).",
};

/** Itens do "Mais ações" (linha da grid e barra da visualização). O da Mercos só aparece com a integração ligada. */
export function menuTipoRecebimento(r) {
    verificarMercos();
    return `${itensMenu([["Ações", [["impressao-cobranca", "fa-print", "Configuração de impressão de cobrança"]]]], { atributo: ATRIBUTO, codigo: r.codigo })}
        <a class="dropdown-item item-mercos" href="#" data-mercos-tipo="tipo_recebimento" data-codigo="${escapar(r.codigo)}" data-descricao="${escapar(r.nome)}"><i class="fas fa-handshake fa-fw mr-2 text-muted"></i>Mercos</a>`;
}

const opcoes = (lista, atual) => Object.entries(lista).map(([v, nome]) => `<option value="${escapar(v)}"${v === atual ? " selected" : ""}>${escapar(nome)}</option>`).join("");

function corpo(d) {
    const c = d.configuracao;
    const campo = (id, rotulo, lista, classe = "col-12 col-md-4") => `<div class="${classe}"><div class="form-group"><label for="${id}">${rotulo}</label><select id="${id}" class="form-control">${lista}</select></div></div>`;
    return `
        <div class="alert alert-info py-2 d-none" id="imp_aviso"></div>
        <div class="row">
            ${campo("imp_modelo", "Modelo da impressão", opcoes(d.modelos, c.modelo), "col-12 col-lg-6")}
            <div class="col-12 col-lg-6 imp-faturamento"><div class="form-group"><label for="imp_ordem_prod">Ordem dos produtos</label><select id="imp_ordem_prod" class="form-control">${opcoes(d.ordens, c.ordem_prod)}</select></div></div>
            <div class="col-12 col-lg-6 imp-matricial"><div class="form-group"><label for="imp_local_impressao" class="obrigatorio">Local de impressão</label><input type="text" id="imp_local_impressao" class="form-control" maxlength="255" autocomplete="off" placeholder="Ex.: LPT1" value="${escapar(c.local_impressao)}"></div></div>
        </div>
        <div class="row imp-matricial">
            ${campo("imp_sexto_oitavo", "Espaçamento das linhas", opcoes(d.tamanhos, c.sexto_oitavo))}
            ${campo("imp_condensado", "Letra condensada", opcoes({ N: "Não", S: "Sim" }, c.condensado))}
            ${campo("imp_negrito", "Letra em negrito", opcoes({ N: "Não", S: "Sim" }, c.negrito))}
        </div>
        <p class="ajuda" id="imp_dica"></p>
        <div class="row">
            <div class="col-12 col-lg-8">
                <div class="form-group">
                    <div class="d-flex justify-content-between align-items-end mb-1">
                        <label for="imp_texto" class="mb-0">Texto</label>
                        <button type="button" class="btn btn-sm btn-light border imp-boleto" id="imp_negritar" title="Deixar o trecho selecionado em negrito"><i class="fas fa-bold mr-1"></i>Negrito</button>
                    </div>
                    <textarea id="imp_texto" class="form-control" rows="13" wrap="off" spellcheck="false" style="${FONTE};height:auto" placeholder="Escreva o texto e clique nas variáveis ao lado para inserir"></textarea>
                </div>
            </div>
            <div class="col-12 col-lg-4">
                <div class="form-group">
                    <label for="imp_busca">Variáveis</label>
                    <div class="campo-busca-icone mb-2"><i class="fas fa-search" aria-hidden="true"></i><input type="search" id="imp_busca" class="form-control" autocomplete="off" placeholder="Buscar variável"></div>
                    <div id="imp_variaveis" class="border rounded" style="height:245px;overflow-y:auto"></div>
                </div>
            </div>
        </div>
        <div class="d-flex flex-wrap justify-content-between align-items-end mb-1" style="gap:.25rem"><strong>Prévia com dados de exemplo</strong><span class="grid-subtitulo" id="imp_limite"></span></div>
        <div id="imp_avisos_previa"></div>
        <div id="imp_previa" class="border rounded p-2 bg-white" tabindex="0" aria-label="Prévia do texto" style="${FONTE};white-space:pre;overflow:auto;max-height:300px;min-height:80px;color:#000"></div>`;
}

const semAcento = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function listaVariaveis(grupos, busca) {
    const termo = semAcento(busca.trim());
    const html = grupos.map((g) => {
        const achadas = g.variaveis.filter((v) => !termo || semAcento(`${v.codigo} ${v.rotulo} ${g.grupo}`).includes(termo));
        if (!achadas.length) return "";
        const bloco = g.bloco ? `<button type="button" class="dropdown-item text-wrap" data-inserir-bloco="${escapar(g.bloco)}" title="Repete as linhas seguintes para cada item"><i class="fas fa-redo fa-fw mr-1 text-muted"></i>Iniciar repetição <span class="grid-numero text-muted">${escapar(g.bloco)}</span></button>` : "";
        return `<h6 class="dropdown-header">${escapar(g.grupo)}</h6>${bloco}${achadas.map((v) => `
            <button type="button" class="dropdown-item text-wrap" data-inserir="${escapar(v.inserir)}" title="${v.web ? "Inserir no texto" : "Só o SAX desktop preenche esta variável; no boleto do Maestria ERP ela sai em branco"}">
                <span class="grid-numero text-muted mr-1">${escapar(v.codigo)}</span>${escapar(v.rotulo)}${v.web ? "" : ' <span class="badge badge-light border">só no desktop</span>'}
            </button>`).join("")}`;
    }).join("");
    return html || '<p class="text-muted p-3 mb-0">Nenhuma variável encontrada.</p>';
}

function inserir(area, texto) {
    const { selectionStart: inicio, selectionEnd: fim } = area;
    area.setRangeText(texto, inicio, fim, "end");
    area.focus();
    $(area).trigger("input");
}

/** Abre a janela do tipo de recebimento. aoSalvar() é chamado depois de gravar. */
export async function abrirImpressaoCobranca(codigo, { aoSalvar = null } = {}) {
    const url = `/tipo_recebimento/${codigo}/impressao`;
    const $m = janela("Configuração de impressão de cobrança", "", "modal-xl");
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }

    $m.find(".modal-header .grid-subtitulo").text(`${d.codigo} - ${d.nome}`);
    $m.find(".modal-body").html(corpo(d));
    $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="imp_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>');
    const area = $m.find("#imp_texto").val(d.configuracao.texto).get(0);
    const modelo = () => $m.find("#imp_modelo").val();
    const ler = () => ({
        modelo: modelo(), texto: area.value, ordem_prod: $m.find("#imp_ordem_prod").val(), local_impressao: $m.find("#imp_local_impressao").val().trim(),
        sexto_oitavo: $m.find("#imp_sexto_oitavo").val(), condensado: $m.find("#imp_condensado").val(), negrito: $m.find("#imp_negrito").val(),
    });
    const original = JSON.stringify(ler());
    let liberado = false;

    const variaveis = () => d.variaveis[modelo() === "FATURAMENTO" ? "FATURAMENTO" : "RECEBIMENTO"];
    const desenharVariaveis = () => $m.find("#imp_variaveis").html(listaVariaveis(variaveis(), $m.find("#imp_busca").val()));

    let pedido = 0;
    let temporizador = null;
    async function previa() {
        const atual = ++pedido;
        const r = await api_requisicao("POST", `${url}/previa`, { modelo: modelo(), texto: area.value }, { silencioso: true });
        if (atual !== pedido) return;
        const $p = $m.find("#imp_previa");
        const $avisos = $m.find("#imp_avisos_previa").empty();
        if (!r.ok) { $p.text(""); $avisos.html(`<div class="alert alert-warning py-2">${escapar(r.mensagem || "Não foi possível montar a prévia agora.")}</div>`); return; }
        const { linhas, cortadas, limite, so_desktop: soDesktop } = r.dados;
        const matricial = modelo() === "MATRICIAL";
        $m.find("#imp_limite").text(matricial ? "" : `${linhas.length} de ${limite.linhas} linhas, até ${limite.colunas} caracteres por linha`);
        if (cortadas) $avisos.append(`<div class="alert alert-warning py-2">O texto não cabe no recibo do boleto do Maestria ERP: ${cortadas} linha${cortadas > 1 ? "s ficam" : " fica"} de fora.</div>`);
        if (soDesktop.length && !matricial) $avisos.append(`<div class="alert alert-warning py-2">Só o SAX desktop preenche estas variáveis; no boleto do Maestria ERP elas saem em branco: ${soDesktop.map((v) => escapar(`${v.codigo} (${v.rotulo})`)).join(", ")}.</div>`);
        $p.html(linhas.length ? linhas.map((l) => l.map((x) => (x.b ? `<b>${escapar(x.t)}</b>` : escapar(x.t))).join("")).join("\n") : '<span class="text-muted">Sem texto: o boleto sai sem mensagem no recibo do pagador.</span>');
    }
    const agendarPrevia = () => { clearTimeout(temporizador); temporizador = setTimeout(previa, 400); };

    function ajustarModelo() {
        const m = modelo();
        $m.find(".imp-faturamento").toggleClass("d-none", m !== "FATURAMENTO");
        $m.find(".imp-matricial").toggleClass("d-none", m !== "MATRICIAL");
        $m.find(".imp-boleto").toggleClass("d-none", m === "MATRICIAL");
        $m.find("#imp_dica").text(DICAS[m]);
        const avisos = [];
        if (d.cobranca !== "S") avisos.push("Este tipo não está marcado como cobrança (boleto): a configuração só é usada quando a espécie Cobrança está marcada.");
        else if (d.configuracao.modelo === "MATRICIAL") avisos.push("Este tipo está como matricial, e assim o SAX desktop não imprime o boleto dele. Para usar boleto, escolha um dos modelos de boleto e salve.");
        $m.find("#imp_aviso").toggleClass("d-none", !avisos.length).text(avisos.join(" "));
        desenharVariaveis();
        agendarPrevia();
    }

    $m.on("change", "#imp_modelo", ajustarModelo);
    $m.on("input", "#imp_busca", desenharVariaveis);
    $m.on("input", "#imp_texto", agendarPrevia);
    $m.on("click", "[data-inserir]", function () { inserir(area, $(this).attr("data-inserir")); });
    $m.on("click", "[data-inserir-bloco]", function () {
        const inicioDaLinha = !area.selectionStart || area.value[area.selectionStart - 1] === "\n";
        inserir(area, `${inicioDaLinha ? "" : "\n"}${$(this).attr("data-inserir-bloco")}\n`);
    });
    $m.on("click", "#imp_negritar", () => {
        const trecho = area.value.slice(area.selectionStart, area.selectionEnd);
        const inicio = area.selectionStart + 3;
        inserir(area, `<b>${trecho}</b>`);
        area.setSelectionRange(inicio, inicio + trecho.length);
    });

    // Sair com alterações não salvas pede confirmação
    $m.on("hide.bs.modal", (e) => {
        if (e.target !== $m.get(0) || liberado || JSON.stringify(ler()) === original) return;
        e.preventDefault();
        Swal.fire({ icon: "question", title: "Descartar as alterações?", text: "O que você mudou na configuração ainda não foi salvo.", showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#1e1d3f" })
            .then((r) => { if (r.isConfirmed) { liberado = true; $m.modal("hide"); } });
    });

    $m.on("click", "#imp_salvar", async function () {
        const dados = ler();
        if (dados.modelo === "MATRICIAL" && !dados.local_impressao) {
            await Swal.fire({ icon: "warning", title: "Verifique os campos", text: "Informe o local de impressão da matricial.", confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
            $m.find("#imp_local_impressao").trigger("focus");
            return;
        }
        if (dados.modelo === "MATRICIAL" && d.configuracao.modelo !== "MATRICIAL") {
            const r = await Swal.fire({
                icon: "warning", title: "Mudar para matricial?", text: "O SAX desktop deixa de imprimir o boleto deste tipo de recebimento e passa a imprimir este texto na impressora matricial.",
                showCancelButton: true, confirmButtonText: "Mudar para matricial", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
            });
            if (!r.isConfirmed) return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("PUT", url, dados);
        $b.prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Não foi possível salvar"); return; }
        liberado = true;
        $m.modal("hide");
        toastr["success"]("Configuração de impressão de cobrança salva.", "Sucesso");
        if (aoSalvar) aoSalvar();
    });

    ajustarModelo();
    return $m;
}

/** Liga o clique dos itens do menu (na grid e na visualização). */
export function ligarAcoesTipoRecebimento(opcoesAcao = {}) {
    $(document).on("click", `[data-${ATRIBUTO}=impressao-cobranca]`, function (e) {
        e.preventDefault();
        abrirImpressaoCobranca($(this).attr("data-codigo"), opcoesAcao);
    });
}
