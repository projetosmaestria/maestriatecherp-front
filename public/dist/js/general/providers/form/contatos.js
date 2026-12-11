/*
 * Seção "Contatos" do cadastro de fornecedores: as pessoas de contato no fornecedor (tabela for_cont), que no Maestria ERP
 * desktop ficam na janela "Contatos" do menu de contexto da consulta. Gravadas junto com o fornecedor (campo
 * `contatos` do PUT/POST /fornecedor); só seguem para a API quando mudaram, e a API confere a permissão 002.06.
 * Sem a permissão os contatos aparecem e qualquer edição mostra o aviso (data-aviso-contatos na .tela).
 */

const CAMPOS = ["codigo", "nome", "setor", "telefone", "ramal", "celular", "fax", "email", "observacoes"];
const MASCARA_TELEFONE = ["(99) 9999-9999", "(99) 99999-9999"];

let contatos = [];
let originais = [];
let leitura = false;
let aoAlterar = () => {};

const escapar = (t) => $("<div>").text(t ?? "").html();
const digitos = (v) => String(v ?? "").replace(/\D/g, "");
// Telefones gravados só com a máscara vazia ou com zeros ("(00)0000-0000") aparecem em branco
const telefoneValido = (t) => (digitos(t) && !/^0+$/.test(digitos(t)) ? String(t).replace(/_/g, "").trim() : "");
const TELEFONES = ["telefone", "celular", "fax"];
const ROTULO = { telefone: "Telefone", celular: "Celular", fax: "Fax" };
// Na gravação o telefone sai formatado pelos dígitos (a máscara do campo pode deixar "_" no texto)
function telefoneGravado(t) {
    const d = digitos(t);
    if (!d || /^0+$/.test(d)) return "";
    if (d.length === 10) return d.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    if (d.length === 11) return d.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    return String(t).replace(/_/g, "").trim();
}

function aviso() {
    return $(".tela").first().attr("data-aviso-contatos") || "";
}

function permitido() {
    const texto = aviso();
    if (!texto) return true;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: texto, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return false;
}

function normalizar(c) {
    const item = {};
    CAMPOS.forEach((k) => { item[k] = k === "codigo" ? Number(c[k]) || 0 : String(c[k] ?? "").trim(); });
    TELEFONES.forEach((k) => { item[k] = telefoneGravado(item[k]); });
    return item;
}

function contador() {
    $("#contatos_qtd").text(contatos.length ? `(${contatos.length})` : "");
}

function desenhar() {
    contador();
    $("#contatos_vazio").toggleClass("d-none", contatos.length > 0);
    $("#lista_contatos").html(contatos.map((c, i) => {
        if (leitura) {
            const detalhes = [c.setor, telefoneValido(c.telefone) + (c.ramal ? ` r. ${c.ramal}` : ""), telefoneValido(c.celular), c.fax ? `fax ${c.fax}` : "", c.email]
                .filter((x) => x && String(x).trim());
            return `
                <div class="border rounded p-2 mb-2">
                    <div class="grid-titulo">${escapar(c.nome)}</div>
                    ${detalhes.length ? `<div class="grid-subtitulo">${escapar(detalhes.join(" · "))}</div>` : ""}
                    ${c.observacoes ? `<div class="small text-muted">${escapar(c.observacoes)}</div>` : ""}
                </div>`;
        }
        const campo = (nome, rotulo, classe, extra = "") => `
            <div class="${classe}">
                <div class="form-group mb-2">
                    <label class="small mb-0${nome === "nome" ? " obrigatorio" : ""}" for="ct_${nome}_${i}">${rotulo}</label>
                    <input type="${nome === "email" ? "email" : "text"}" class="form-control form-control-sm campo-contato${["telefone", "celular", "fax"].includes(nome) ? " campo-telefone-contato" : ""}"
                        id="ct_${nome}_${i}" data-indice="${i}" data-campo="${nome}" value="${escapar(c[nome])}" ${extra}>
                </div>
            </div>`;
        return `
            <div class="border rounded p-2 mb-2 item-contato">
                <div class="row">
                    ${campo("nome", "Nome", "col-12 col-md-4", 'maxlength="50"')}
                    ${campo("setor", "Setor", "col-6 col-md-2", 'maxlength="20"')}
                    ${campo("telefone", "Telefone", "col-6 col-md-3", 'maxlength="15" inputmode="tel"')}
                    ${campo("ramal", "Ramal", "col-4 col-md-1", 'maxlength="5" inputmode="numeric"')}
                    ${campo("celular", "Celular", "col-8 col-md-2", 'maxlength="15" inputmode="tel"')}
                    ${campo("fax", "Fax", "col-6 col-md-2", 'maxlength="15" inputmode="tel"')}
                    ${campo("email", "E-mail", "col-6 col-md-4", 'maxlength="50" autocomplete="off"')}
                    ${campo("observacoes", "Observações", "col-10 col-md-5", 'maxlength="255"')}
                    <div class="col-2 col-md-1 d-flex align-items-end justify-content-end">
                        <button type="button" class="btn btn-sm btn-outline-danger mb-2 btn-remover-contato" data-indice="${i}" title="Remover contato" aria-label="Remover contato ${i + 1}"><i class="fas fa-trash-alt"></i></button>
                    </div>
                </div>
            </div>`;
    }).join(""));
    $("#lista_contatos .campo-telefone-contato").inputmask({ mask: MASCARA_TELEFONE, keepStatic: true });
}

/** Liga os botões e campos da seção (chamado uma vez ao abrir o formulário). */
export function iniciarContatos({ somenteLeitura, alterou }) {
    leitura = !!somenteLeitura;
    if (typeof alterou === "function") aoAlterar = alterou;
    $("#btn_add_contato").toggleClass("d-none", leitura).on("click", () => {
        if (!permitido()) return;
        contatos.push(normalizar({}));
        desenhar();
        $("#secao_contatos").collapse("show");
        $(`.campo-contato[data-indice="${contatos.length - 1}"][data-campo="nome"]`).trigger("focus");
        aoAlterar();
    });
    $("#lista_contatos").on("input", ".campo-contato", function () {
        const i = Number($(this).data("indice"));
        const campo = $(this).data("campo");
        if (!permitido()) {
            $(this).val(contatos[i][campo]);
            return;
        }
        contatos[i][campo] = $(this).val();
    });
    $("#lista_contatos").on("click", ".btn-remover-contato", function () {
        if (!permitido()) return;
        contatos.splice(Number($(this).data("indice")), 1);
        desenhar();
        aoAlterar();
    });
    desenhar();
}

/** Contatos lidos do fornecedor (GET /fornecedor/:id). */
export function carregarContatos(lista) {
    originais = (Array.isArray(lista) ? lista : []).map(normalizar);
    contatos = originais.map((c) => ({ ...c }));
    desenhar();
    if (contatos.length && leitura) $("#secao_contatos").collapse("show");
}

// Valores lidos dos campos na hora de validar e gravar: a máscara dos telefones muda o texto depois do evento "input"
function sincronizar() {
    if (leitura) return;
    $("#lista_contatos .campo-contato").each(function () {
        const i = Number($(this).data("indice"));
        if (contatos[i]) contatos[i][$(this).data("campo")] = $(this).val();
    });
}

/** Pendências da validação do formulário: [{ campo, texto }]. */
export function pendenciasContatos() {
    sincronizar();
    const pendencias = [];
    contatos.forEach((c, i) => {
        if (!String(c.nome || "").trim()) pendencias.push({ campo: `#ct_nome_${i}`, texto: `Nome do contato ${i + 1}` });
        TELEFONES.forEach((k) => {
            const d = digitos(c[k]);
            if (d && !/^0+$/.test(d) && d.length !== 10 && d.length !== 11) pendencias.push({ campo: `#ct_${k}_${i}`, texto: `${ROTULO[k]} do contato ${i + 1} incompleto (DDD + número)` });
        });
        const email = String(c.email || "").trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) pendencias.push({ campo: `#ct_email_${i}`, texto: `E-mail do contato ${i + 1} em formato inválido` });
    });
    return pendencias;
}

/** Lista para o corpo da gravação, ou undefined quando nada mudou (a API mantém os contatos e não exige a 002.06). */
export function contatosParaGravar() {
    sincronizar();
    const lista = contatos.map(normalizar);
    const chave = (l) => JSON.stringify(l.map((c) => CAMPOS.map((k) => String(c[k]))));
    return chave(lista) === chave(originais) ? undefined : lista;
}
