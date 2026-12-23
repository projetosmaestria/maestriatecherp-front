import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { documentoFormatado, limparDocumento } from "../utils/pagamento.js";

/*
 * "Pagamento do frete" do cadastro de MDF-e (grupo infPag): vários pagamentos, cada um com a composição do valor e, a prazo,
 * as parcelas. Sem nenhum aqui, a transmissão usa o das parcelas do CT-e. As contas são em centavos. O que é da outra forma
 * de pagamento ou do outro recebimento fica na tela, escondido, e não é enviado. A API confere tudo de novo ao gravar.
 *
 *   const pagamentos = criarPagamentos({ opcoes, empresa: () => ({ nome, documento }) | null, sugerirEmpresa: () => bool, aoMudar })
 *   pagamentos.definir(lista) / itens() / quantidade() / validar() -> pendências (marca os campos) / empresaMudou()
 */

const LISTA = "#lista_pagamentos";
const MAX_PARCELAS = 999;

/** "1.234,56" ou "1234.56" em centavos: vazio = 0; NaN quando não é número. */
export function centavos(v) {
    const s = String(v ?? "").trim();
    if (!s) return 0;
    const milhar = /^\d{1,3}(\.\d{3})+$/.test(s);
    const n = Number(s.includes(",") || milhar ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
const valorBr = (cent) => (cent / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reais = (cent) => moeda(cent / 100);

/** Parcelas iguais, com os centavos que sobram na última. */
export function dividir(total, quantidade) {
    const parte = Math.floor(total / quantidade);
    return Array.from({ length: quantidade }, (_, i) => (i === quantidade - 1 ? total - parte * (quantidade - 1) : parte));
}

/** Mesmo dia nos meses seguintes; no mês mais curto, o último dia. */
export function vencimentoMensal(primeiro, meses) {
    const [ano, mes, dia] = primeiro.split("-").map(Number);
    const ultimo = new Date(Date.UTC(ano, mes + meses, 0)).getUTCDate();
    return new Date(Date.UTC(ano, mes - 1 + meses, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

function digitosConferem(doc, pesos) {
    return pesos.every((lista) => {
        const resto = lista.reduce((soma, peso, i) => soma + (doc.charCodeAt(i) - 48) * peso, 0) % 11;
        return Number(doc[lista.length]) === (resto < 2 ? 0 : 11 - resto);
    });
}
const PESOS_CPF = [[10, 9, 8, 7, 6, 5, 4, 3, 2], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]];
const PESOS_CNPJ = [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]];
const repetido = (d) => /^(.)\1+$/.test(d);
const cpfValido = (d) => /^\d{11}$/.test(d) && !repetido(d) && digitosConferem(d, PESOS_CPF);
const cnpjValido = (d) => /^[0-9A-Z]{12}\d{2}$/.test(d) && !repetido(d) && digitosConferem(d, PESOS_CNPJ);

/** Chave PIX como o MDF-e aceita: tira a pontuação do CPF/CNPJ e põe +55 no telefone digitado com o DDD entre parênteses. */
function chavePix(v) {
    const s = String(v ?? "").trim();
    if (/^(\d{3}\.\d{3}\.\d{3}-\d{2}|[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2})$/i.test(s)) return limparDocumento(s);
    if (/^(\+55\s?)?\(\d{2}\)\s?\d{4,5}[-\s]?\d{4}$/.test(s)) return `+55${s.replace(/^\+55/, "").replace(/\D/g, "")}`;
    return s;
}
const pixValido = (s) => s.length <= 60 && (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || /^\+55\d{10,11}$/.test(s) || cpfValido(s) || cnpjValido(s)
    || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s));

/** Banco e agência sem o dígito (756-0 é o banco 756). */
const semDigito = (v) => String(v ?? "").split("-")[0].replace(/\D/g, "");
const codigoBanco = (v) => (semDigito(v) ? semDigito(v).padStart(3, "0") : "");

export function criarPagamentos({ opcoes, empresa, sugerirEmpresa, aoMudar }) {
    let sequencia = 0;
    const $lista = $(LISTA);
    const opcoesHtml = (itens, primeiro) => (primeiro ? `<option value="">${primeiro}</option>` : "")
        + (itens || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.nome)}</option>`).join("");
    const campo = ($de, nome) => $de.find(`[data-campo="${nome}"]`);

    // ---------------------------------------------------------------- desenho
    function grupo(id, nome, rotulo, classes, { atributos = "", obrigatorio = false, ajuda = "", select = null, tipo = "text" } = {}) {
        const alvo = `pag_${id}_${nome}`;
        return `<div class="${classes}"><div class="form-group"><label for="${alvo}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
            ${select !== null ? `<select id="${alvo}" class="custom-select" data-campo="${nome}">${select}</select>` : `<input type="${tipo}" id="${alvo}" class="form-control" data-campo="${nome}" ${atributos}>`}
            ${ajuda ? `<small class="ajuda">${ajuda}</small>` : ""}</div></div>`;
    }
    const chave = (id, nome, rotulo) => `<div class="custom-control custom-switch mb-3"><input type="checkbox" class="custom-control-input" id="pag_${id}_${nome}" data-campo="${nome}">
        <label class="custom-control-label" for="pag_${id}_${nome}">${rotulo}</label></div>`;
    const DINHEIRO = 'inputmode="decimal" maxlength="18" data-dinheiro';
    const remover = (atributo, rotulo, classes = "col-2") => `<div class="${classes} col-md-1 order-md-last text-right"><button type="button" class="btn btn-link text-danger px-1" ${atributo} aria-label="${rotulo}"><i class="fas fa-trash-alt"></i></button></div>`;

    const componenteHtml = () => `<div class="form-row align-items-center mb-2" data-componente>
        <div class="col-12 col-md-4 mb-1 mb-md-0"><select class="custom-select" data-campo="tipo" aria-label="Tipo do componente">${opcoesHtml(opcoes.componentes)}</select></div>
        <div class="col-10 col-md-3 mb-1 mb-md-0"><input type="text" class="form-control" data-campo="valor" placeholder="Valor (R$)" aria-label="Valor do componente" ${DINHEIRO}></div>
        ${remover("data-remover-componente", "Remover o componente")}
        <div class="col-12 col-md-4"><input type="text" class="form-control" data-campo="descricao" maxlength="60" placeholder="Descrição" aria-label="Descrição do componente"></div>
    </div>`;
    const parcelaHtml = () => `<div class="form-row align-items-center mb-2" data-parcela>
        <div class="col-2 col-md-2"><input type="text" class="form-control px-2" data-campo="numero" inputmode="numeric" maxlength="3" placeholder="Nº" aria-label="Número da parcela"></div>
        <div class="col-5 col-md-4"><input type="date" class="form-control px-2" data-campo="vencimento" aria-label="Vencimento da parcela"></div>
        <div class="col-4 col-md-3"><input type="text" class="form-control px-2" data-campo="valor" placeholder="Valor" aria-label="Valor da parcela" ${DINHEIRO}></div>
        ${remover("data-remover-parcela", "Remover a parcela", "col-1 p-0")}
    </div>`;

    function pagamentoHtml(id) {
        return `<div class="border rounded p-3 mb-3" data-pagamento role="group" aria-labelledby="pag_${id}_titulo">
            <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="font-weight-bold" data-titulo id="pag_${id}_titulo"></span>
                <button type="button" class="btn btn-link btn-sm text-danger" data-remover-pagamento><i class="fas fa-trash-alt mr-1"></i>Remover</button>
            </div>
            <div class="row">
                ${grupo(id, "responsavel_nome", "Responsável pelo pagamento", "col-12 col-md-7 col-xl-5", { atributos: 'maxlength="60"' })}
                ${grupo(id, "responsavel_documento", "CPF/CNPJ do responsável", "col-12 col-md-5 col-xl-3", { atributos: 'maxlength="18"', obrigatorio: true })}
                <div class="col-12 col-xl-4 d-flex align-items-center"><button type="button" class="btn btn-outline-secondary btn-sm mb-3" data-usar-empresa><i class="fas fa-building mr-1"></i>Usar a empresa do MDF-e</button></div>
                ${grupo(id, "valor_contrato", "Valor do contrato (R$)", "col-12 col-md-4 col-xl-3", { atributos: DINHEIRO, obrigatorio: true })}
                ${grupo(id, "forma", "Forma de pagamento", "col-12 col-md-4 col-xl-3", { select: opcoesHtml(opcoes.formas), obrigatorio: true })}
                ${grupo(id, "recebimento", "Recebimento por", "col-12 col-md-4 col-xl-3", { select: opcoesHtml(opcoes.recebimentos, "Selecione"), obrigatorio: true })}
            </div>
            <div class="row" data-recebimento="CONTA_BANCARIA">
                ${grupo(id, "banco", "Banco", "col-6 col-md-4 col-xl-3", { atributos: 'inputmode="numeric" maxlength="7"', obrigatorio: true, ajuda: "Código, ex.: 001" })}
                ${grupo(id, "agencia", "Agência", "col-6 col-md-4 col-xl-3", { atributos: 'maxlength="12"', obrigatorio: true, ajuda: "Sem o dígito" })}
            </div>
            <div class="row" data-recebimento="PIX">
                ${grupo(id, "chave_pix", "Chave PIX", "col-12 col-xl-6", { atributos: 'maxlength="60" autocapitalize="none"', obrigatorio: true, ajuda: "E-mail, CPF/CNPJ, telefone com +55 e DDD, ou chave aleatória" })}
            </div>
            <div class="row" data-recebimento="INSTITUICAO_PAGAMENTO">
                ${grupo(id, "cnpj_instituicao", "CNPJ da instituição de pagamento", "col-12 col-md-6 col-xl-4", { atributos: 'maxlength="18"', obrigatorio: true })}
            </div>
            ${chave(id, "alto_desempenho", "Operação de transporte de alto desempenho")}
            <div class="font-weight-bold mb-2">Composição do valor</div>
            <div data-componentes></div>
            <div class="d-flex flex-wrap align-items-center mb-3" style="gap:.5rem">
                <button type="button" class="btn btn-outline-primary btn-sm" data-adicionar-componente><i class="fas fa-plus mr-1"></i>Adicionar componente</button>
                <small data-total-componentes></small>
            </div>
            <div data-prazo>
                <div class="font-weight-bold mb-2">Pagamento a prazo</div>
                <div class="row">
                    ${grupo(id, "valor_adiantamento", "Adiantamento (R$)", "col-12 col-md-4 col-xl-3", { atributos: DINHEIRO })}
                    ${grupo(id, "antecipacao_parcelas", "Antecipação das parcelas", "col-12 col-md-8 col-xl-4", { select: opcoesHtml(opcoes.antecipacoes, "Não informado") })}
                    <div class="col-12 col-xl-5 d-flex align-items-center">${chave(id, "antecipa_adiantamento", "Concorda em antecipar o adiantamento")}</div>
                </div>
                <div class="row align-items-end">
                    ${grupo(id, "gerar_quantidade", "Quantidade de parcelas", "col-6 col-md-3", { atributos: 'inputmode="numeric" maxlength="3"' })}
                    ${grupo(id, "gerar_vencimento", "Primeiro vencimento", "col-6 col-md-4", { tipo: "date" })}
                    <div class="col-12 col-md-5"><div class="form-group"><button type="button" class="btn btn-outline-secondary" data-gerar><i class="fas fa-calendar-alt mr-1"></i>Gerar parcelas mensais</button></div></div>
                </div>
                <div data-parcelas></div>
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-primary btn-sm" data-adicionar-parcela><i class="fas fa-plus mr-1"></i>Adicionar parcela</button>
                    <small data-total-parcelas></small>
                </div>
            </div>
        </div>`;
    }

    const blocos = () => $lista.children("[data-pagamento]").toArray().map((e) => $(e));
    const linhas = ($p, tipo) => $p.find(`[data-${tipo}]`).toArray().map((e) => $(e));
    const dinheiro = ($de, nome) => centavos(campo($de, nome).val());
    const soma = ($linhas) => $linhas.reduce((t, $l) => t + (dinheiro($l, "valor") || 0), 0);

    function numerar() {
        const lista = blocos();
        lista.forEach(($p, i) => $p.find("[data-titulo]").text(`Pagamento ${i + 1}`));
        if (!lista.length) $lista.html('<p class="text-muted small" data-vazio>Nenhum pagamento informado.</p>');
        else $lista.children("[data-vazio]").remove();
    }

    function conferencia($onde, rotulo, total, contrato) {
        const falta = contrato - total;
        const fecha = contrato > 0 && falta === 0;
        const situacao = fecha ? "fecha com o contrato" : (falta > 0 ? `faltam ${reais(falta)}` : (falta < 0 ? `passam ${reais(-falta)}` : ""));
        $onde.attr("class", fecha ? "text-success" : (falta ? "text-danger" : "text-muted")).text(`${rotulo}: ${reais(total)} de ${reais(contrato)}${situacao ? ` (${situacao})` : ""}`);
    }

    /** Campos da forma e do recebimento escolhidos, e os totais. */
    function atualizar($p) {
        const contrato = dinheiro($p, "valor_contrato") || 0;
        $p.find("[data-prazo]").toggleClass("d-none", campo($p, "forma").val() !== "A_PRAZO");
        const recebimento = campo($p, "recebimento").val();
        $p.find("[data-recebimento]").each(function () { $(this).toggleClass("d-none", $(this).attr("data-recebimento") !== recebimento); });
        conferencia($p.find("[data-total-componentes]"), "Componentes", soma(linhas($p, "componente")), contrato);
        conferencia($p.find("[data-total-parcelas]"), "Adiantamento e parcelas", (dinheiro($p, "valor_adiantamento") || 0) + soma(linhas($p, "parcela")), contrato);
    }

    // ---------------------------------------------------------------- preencher e ler
    const textoValor = (v) => (v === null || v === undefined || v === "" ? "" : valorBr(Math.round(Number(v) * 100)));

    function novaLinha($p, tipo, dados = {}) {
        const $l = $(tipo === "componente" ? componenteHtml() : parcelaHtml()).appendTo($p.find(`[data-${tipo}s]`));
        if (tipo === "componente") {
            if (dados.tipo) campo($l, "tipo").val(dados.tipo);
            campo($l, "descricao").val(dados.descricao || "");
        } else {
            campo($l, "numero").val(dados.numero ?? "");
            campo($l, "vencimento").val(dados.vencimento || "");
        }
        campo($l, "valor").val(textoValor(dados.valor));
        return $l;
    }

    function novoPagamento(dados = null) {
        const $p = $(pagamentoHtml(++sequencia)).appendTo($lista);
        const d = dados || { forma: "A_VISTA", componentes: [{ tipo: "FRETE" }] };
        ["responsavel_nome", "forma", "recebimento", "banco", "agencia", "chave_pix", "antecipacao_parcelas"].forEach((c) => campo($p, c).val(d[c] || ""));
        ["responsavel_documento", "cnpj_instituicao"].forEach((c) => campo($p, c).val(documentoFormatado(d[c])));
        ["valor_contrato", "valor_adiantamento"].forEach((c) => campo($p, c).val(textoValor(d[c])));
        ["antecipa_adiantamento", "alto_desempenho"].forEach((c) => campo($p, c).prop("checked", d[c] === true));
        (d.componentes || []).forEach((c) => novaLinha($p, "componente", c));
        (d.parcelas || []).forEach((x) => novaLinha($p, "parcela", x));
        numerar();
        atualizar($p);
        return $p;
    }

    /** Empresa do MDF-e como responsável; `data-sugerido` marca o que ainda não foi mudado pelo usuário. */
    function usarEmpresa($p) {
        const e = empresa();
        if (!e || !e.documento) return false;
        campo($p, "responsavel_nome").val(String(e.nome || "").slice(0, 60)).removeClass("is-invalid");
        campo($p, "responsavel_documento").val(documentoFormatado(e.documento)).removeClass("is-invalid");
        $p.attr("data-sugerido", "1");
        return true;
    }

    const texto = ($p, nome) => String(campo($p, nome).val() ?? "").trim();

    function ler($p) {
        const prazo = texto($p, "forma") === "A_PRAZO";
        const recebimento = texto($p, "recebimento");
        const se = (tipo, valor) => (recebimento === tipo ? valor : null);
        return {
            responsavel_nome: texto($p, "responsavel_nome"), responsavel_documento: limparDocumento(texto($p, "responsavel_documento")),
            valor_contrato: dinheiro($p, "valor_contrato") / 100, forma: texto($p, "forma"),
            valor_adiantamento: prazo && texto($p, "valor_adiantamento") ? dinheiro($p, "valor_adiantamento") / 100 : null,
            antecipa_adiantamento: prazo && campo($p, "antecipa_adiantamento").is(":checked"),
            antecipacao_parcelas: (prazo && texto($p, "antecipacao_parcelas")) || null,
            alto_desempenho: campo($p, "alto_desempenho").is(":checked"),
            recebimento, banco: se("CONTA_BANCARIA", codigoBanco(texto($p, "banco"))), agencia: se("CONTA_BANCARIA", semDigito(texto($p, "agencia"))),
            chave_pix: se("PIX", chavePix(texto($p, "chave_pix"))), cnpj_instituicao: se("INSTITUICAO_PAGAMENTO", limparDocumento(texto($p, "cnpj_instituicao"))),
            componentes: linhas($p, "componente").map(($l) => ({ tipo: texto($l, "tipo"), valor: dinheiro($l, "valor") / 100, descricao: texto($l, "descricao") || null })),
            parcelas: prazo ? linhas($p, "parcela").map(($l) => ({ numero: Number(texto($l, "numero")), vencimento: texto($l, "vencimento"), valor: dinheiro($l, "valor") / 100 })) : [],
        };
    }

    // ---------------------------------------------------------------- validar
    function validarUm($p, d, rotulo) {
        const pendencias = [];
        const exigir = (ok, $campo, mensagem) => {
            if (ok) return;
            if ($campo) $campo.addClass("is-invalid");
            pendencias.push(`${rotulo}: ${mensagem}`);
        };
        const contrato = dinheiro($p, "valor_contrato");
        exigir(cpfValido(d.responsavel_documento) || cnpjValido(d.responsavel_documento), campo($p, "responsavel_documento"), "CPF/CNPJ válido do responsável");
        exigir(contrato > 0, campo($p, "valor_contrato"), "valor do contrato");
        exigir(d.recebimento, campo($p, "recebimento"), "como o frete é recebido (conta, PIX ou instituição)");
        if (d.recebimento === "CONTA_BANCARIA") {
            exigir(/^\d{3,5}$/.test(d.banco) && Number(d.banco) > 0, campo($p, "banco"), "código do banco, com 3 a 5 números");
            exigir(/^\d{1,10}$/.test(d.agencia) && Number(d.agencia) > 0, campo($p, "agencia"), "agência sem o dígito, com até 10 números");
        }
        if (d.recebimento === "PIX") exigir(pixValido(d.chave_pix), campo($p, "chave_pix"), "chave PIX válida (e-mail, CPF/CNPJ, telefone com +55 e DDD, ou chave aleatória)");
        if (d.recebimento === "INSTITUICAO_PAGAMENTO") exigir(cnpjValido(d.cnpj_instituicao), campo($p, "cnpj_instituicao"), "CNPJ válido da instituição de pagamento");

        const componentes = linhas($p, "componente");
        exigir(componentes.length, null, "ao menos um componente do valor");
        componentes.forEach(($l, i) => {
            const { tipo, descricao } = d.componentes[i];
            exigir(dinheiro($l, "valor") > 0, campo($l, "valor"), `valor do componente ${i + 1}`);
            const tamanho = (descricao || "").length;
            exigir(tamanho >= 2 || (tipo !== "OUTROS" && !tamanho), campo($l, "descricao"), `descrição do componente ${i + 1}, com 2 a 60 caracteres`);
        });
        const somaComponentes = soma(componentes);
        if (componentes.length && contrato > 0) exigir(somaComponentes === contrato, null, `os componentes somam ${reais(somaComponentes)} e o contrato é ${reais(contrato)}`);
        if (d.forma !== "A_PRAZO") return pendencias;

        const parcelas = linhas($p, "parcela");
        const adiantamento = dinheiro($p, "valor_adiantamento");
        exigir(adiantamento >= 0, campo($p, "valor_adiantamento"), "valor do adiantamento");
        exigir(parcelas.length, null, "ao menos uma parcela no pagamento a prazo");
        const usados = new Set();
        parcelas.forEach(($l, i) => {
            const { numero, vencimento } = d.parcelas[i];
            exigir(Number.isInteger(numero) && numero >= 1 && numero <= MAX_PARCELAS && !usados.has(numero), campo($l, "numero"), `número da ${i + 1}ª parcela, de 1 a 999 e sem repetir`);
            usados.add(numero);
            exigir(/^\d{4}-\d{2}-\d{2}$/.test(vencimento), campo($l, "vencimento"), `vencimento da ${i + 1}ª parcela`);
            exigir(dinheiro($l, "valor") > 0, campo($l, "valor"), `valor da ${i + 1}ª parcela`);
        });
        const somaPrazo = (adiantamento || 0) + soma(parcelas);
        if (parcelas.length && contrato > 0) exigir(somaPrazo === contrato, null, `o adiantamento e as parcelas somam ${reais(somaPrazo)} e o contrato é ${reais(contrato)}`);
        return pendencias;
    }

    // ---------------------------------------------------------------- eventos
    async function gerarParcelas($p) {
        const quantidade = Number(texto($p, "gerar_quantidade"));
        const primeiro = texto($p, "gerar_vencimento");
        const total = dinheiro($p, "valor_contrato") - dinheiro($p, "valor_adiantamento");
        if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAX_PARCELAS) return toastr["warning"]("Informe a quantidade de parcelas, de 1 a 999.");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(primeiro)) return toastr["warning"]("Informe o primeiro vencimento.");
        if (!(total >= quantidade)) return toastr["warning"]("Informe o valor do contrato, maior que o adiantamento.");
        if (linhas($p, "parcela").length) {
            const r = await Swal.fire({ icon: "question", title: "Trocar as parcelas?", text: "As parcelas informadas serão substituídas.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar" });
            if (!r.isConfirmed) return;
        }
        $p.find("[data-parcelas]").empty();
        dividir(total, quantidade).forEach((valor, i) => novaLinha($p, "parcela", { numero: i + 1, vencimento: vencimentoMensal(primeiro, i), valor: valor / 100 }));
        atualizar($p);
        aoMudar();
    }

    const blocoDe = (e) => $(e).closest("[data-pagamento]");
    function depois($p) {
        if ($p.length && $p.parent().length) atualizar($p);
        aoMudar();
    }

    $("#btn_pagamento_adicionar").on("click", () => {
        const $p = novoPagamento();
        // Veículo de terceiro: a empresa costuma ser quem paga o frete; é só sugestão e pode ser trocada
        if (sugerirEmpresa()) usarEmpresa($p);
        aoMudar();
        campo($p, texto($p, "responsavel_documento") ? "valor_contrato" : "responsavel_nome")[0].focus();
    });
    $lista.on("click", "[data-remover-pagamento]", async function () {
        const $p = blocoDe(this);
        const r = await Swal.fire({ icon: "question", title: `Remover o ${$p.find("[data-titulo]").text().toLowerCase()}?`, showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
        if (!r.isConfirmed) return;
        $p.remove();
        numerar();
        aoMudar();
    });
    $lista.on("click", "[data-usar-empresa]", function () {
        if (!usarEmpresa(blocoDe(this))) return toastr["warning"]("Escolha a empresa do MDF-e primeiro.");
        aoMudar();
    });
    $lista.on("click", "[data-adicionar-componente]", function () {
        const $p = blocoDe(this);
        campo(novaLinha($p, "componente"), "tipo")[0].focus();
        depois($p);
    });
    $lista.on("click", "[data-adicionar-parcela]", function () {
        const $p = blocoDe(this);
        const maior = Math.max(0, ...linhas($p, "parcela").map(($l) => Number(texto($l, "numero")) || 0));
        campo(novaLinha($p, "parcela", { numero: maior < MAX_PARCELAS ? maior + 1 : "" }), "vencimento")[0].focus();
        depois($p);
    });
    $lista.on("click", "[data-remover-componente], [data-remover-parcela]", function () {
        const $p = blocoDe(this);
        $(this).closest("[data-componente], [data-parcela]").remove();
        depois($p);
    });
    $lista.on("click", "[data-gerar]", function () { gerarParcelas(blocoDe(this)); });
    $lista.on("input change", "[data-campo]", function () {
        const $p = blocoDe(this);
        if (/^responsavel_/.test($(this).attr("data-campo"))) $p.removeAttr("data-sugerido");
        atualizar($p);
    });
    $lista.on("blur", "[data-dinheiro]", function () {
        const v = centavos($(this).val());
        if ($(this).val().trim() && Number.isFinite(v)) $(this).val(valorBr(v));
    });
    const AO_SAIR = { responsavel_documento: documentoFormatado, cnpj_instituicao: documentoFormatado, chave_pix: chavePix, banco: codigoBanco, agencia: semDigito };
    $lista.on("blur", "[data-campo]", function () {
        const formatar = AO_SAIR[$(this).attr("data-campo")];
        if (formatar) $(this).val(formatar($(this).val()));
    });

    numerar();
    return {
        definir(lista) {
            $lista.empty();
            (lista || []).forEach((p) => novoPagamento(p));
            numerar();
        },
        itens: () => blocos().map(ler),
        quantidade: () => blocos().length,
        validar: () => blocos().flatMap(($p, i, todos) => validarUm($p, ler($p), todos.length > 1 ? `Pagamento ${i + 1}` : "Pagamento do frete")),
        /** Troca da empresa do MDF-e: atualiza só a sugestão que o usuário não mudou. */
        empresaMudou: () => blocos().filter(($p) => $p.attr("data-sugerido")).forEach(usarEmpresa),
    };
}
