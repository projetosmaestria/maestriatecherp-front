import { abrirBusca, escapar } from "../modal_busca.js";
import { api_requisicao, avisarErroApi } from "../api/requisicao.js";

/*
 * Busca de concorrente do CRM única do Maestria ERP (API /crm_concorrente, permissão 193). O concorrente não tem tela própria:
 * é cadastrado ("Novo concorrente", com o texto buscado como nome) e alterado (lápis do cartão) aqui mesmo, num
 * formulário em janela. Usada pela aba "Concorrentes" da oportunidade.
 *
 *   buscarConcorrente({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal; o concorrente recém-cadastrado já
 *                                                                     volta escolhido em aoSelecionar
 *   configBuscaConcorrente({ titulo })   só a configuração, para telas com "campo de busca" próprio
 *   abrirCadastroConcorrente({ codigo, nome })   formulário em janela; devolve uma promessa com o concorrente gravado
 *                                                (ou null se o usuário desistir)
 *   itemConcorrente(r)    cartão do resultado (nome, telefone, cidade/UF e as oportunidades em que aparece)
 *   textoConcorrente(r)   "código - nome", o texto gravado no campo da tela
 * As permissões (193.02 Inserir, 193.03 Alterar) são conferidas pela API, que responde com o caminho da liberação.
 */

export const textoConcorrente = (r) => (r && r.codigo ? `${r.codigo} - ${r.descricao || ""}` : "");

const local = (r) => [r.cidade, r.uf].filter(Boolean).join("/");

export function itemConcorrente(r) {
    const qtd = Number(r.qtd_oportunidades) || 0;
    return {
        codigo: r.codigo,
        titulo: r.descricao || `Concorrente ${r.codigo}`,
        subtitulo: "",
        detalhes: [
            { icone: "fa-phone", texto: r.telefone },
            { icone: "fa-map-marker-alt", texto: local(r) },
            { icone: "fa-bullseye", texto: qtd ? `${qtd} oportunidade(s)` : "" },
        ],
    };
}

/** Configuração do modal de busca de concorrente (lista pequena: ordem alfabética). */
export function configBuscaConcorrente({ titulo = "Selecionar concorrente" } = {}) {
    return {
        titulo,
        endpoint: "/crm_concorrente/",
        placeholder: "Nome, telefone, cidade ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemConcorrente,
    };
}

/** Abre o modal de busca de concorrente, com "Novo concorrente" e o lápis para alterar o cadastro. */
export function buscarConcorrente({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    const config = {
        ...configBuscaConcorrente({ titulo }),
        aoSelecionar,
        aoLimpar,
        temValor,
        acaoNova: {
            rotulo: "Novo concorrente",
            aoClicar: async (texto) => {
                const novo = await abrirCadastroConcorrente({ nome: texto });
                if (novo) aoSelecionar(novo);
                else abrirBusca(config);
            },
        },
        acaoItem: {
            icone: "fa-pen",
            titulo: "Alterar o cadastro do concorrente",
            aoClicar: async (registro) => {
                $("#modal-busca-padrao").modal("hide");
                await abrirCadastroConcorrente({ codigo: registro.codigo });
                abrirBusca(config);
            },
        },
    };
    return abrirBusca(config);
}

// ---------- Formulário em janela ----------

const ID = "modal-cadastro-concorrente";
const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO", "EX"];
const ESTRELA = '<span class="text-danger" aria-hidden="true"> *</span>';
const CAMPOS_ENDERECO = ["cep", "endereco", "numero", "bairro", "complemento", "cidade", "uf"];

function criarModal() {
    if (document.getElementById(ID)) return;
    const campo = (id, rotulo, extra = "", classe = "col-12") => `
        <div class="form-group ${classe}">
            <label for="${ID}-${id}">${rotulo}</label>
            <input type="text" class="form-control" id="${ID}-${id}" autocomplete="off" ${extra}>
        </div>`;
    document.body.insertAdjacentHTML("beforeend", `
<div class="modal fade" id="${ID}" tabindex="-1" role="dialog" aria-labelledby="${ID}-titulo" aria-hidden="true" data-backdrop="static">
  <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
    <form class="modal-content" novalidate>
      <div class="modal-header">
        <div>
          <h5 class="modal-title" id="${ID}-titulo">Novo concorrente</h5>
          <div class="text-muted small" id="${ID}-subtitulo"></div>
        </div>
        <button type="button" class="close" data-acao="cancelar" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
      </div>
      <div class="modal-body">
        <div class="row">
          <div class="form-group col-md-8">
            <label for="${ID}-descricao">Nome${ESTRELA}</label>
            <input type="text" class="form-control" id="${ID}-descricao" maxlength="100" autocomplete="off" required>
          </div>
          ${campo("telefone", "Telefone comercial", 'maxlength="20" inputmode="tel"', "col-md-4")}
          <div class="form-group col-12">
            <label for="${ID}-observacao">Observação</label>
            <textarea class="form-control" id="${ID}-observacao" rows="3" placeholder="Pontos fortes, condições que costuma oferecer, prazos..."></textarea>
            <small class="form-text text-muted" id="${ID}-rtf" hidden>A observação foi gravada com formatação no SAX desktop e aparece aqui como texto. Se você mudar o texto, a formatação deixa de existir.</small>
          </div>
        </div>
        <h6 class="mt-2 mb-1">Endereço <small class="text-muted">(opcional)</small></h6>
        <p class="small text-muted mb-2">Ao digitar o CEP, os campos vazios são preenchidos pela consulta dos Correios.</p>
        <div class="row">
          ${campo("cep", "CEP", 'maxlength="9" inputmode="numeric"', "col-6 col-md-3")}
          ${campo("endereco", "Endereço (rua, avenida...)", 'maxlength="100"', "col-md-7")}
          ${campo("numero", "Número", 'maxlength="5"', "col-6 col-md-2")}
          ${campo("bairro", "Bairro", 'maxlength="100"', "col-md-4")}
          ${campo("complemento", "Complemento", 'maxlength="100"', "col-md-3")}
          ${campo("cidade", "Cidade", 'maxlength="100"', "col-8 col-md-3")}
          <div class="form-group col-4 col-md-2">
            <label for="${ID}-uf">UF</label>
            <select class="form-control" id="${ID}-uf"><option value=""></option>${UFS.map((u) => `<option>${u}</option>`).join("")}</select>
          </div>
        </div>
        <input type="hidden" id="${ID}-ibge">
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline-secondary" data-acao="cancelar">Cancelar</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-save mr-1" aria-hidden="true"></i> Salvar</button>
      </div>
    </form>
  </div>
</div>`);
    const $m = $(`#${ID}`);
    // Máscaras sem depender do plugin (a janela abre em telas que não o carregam)
    $(`#${ID}-telefone`).on("input", function () { $(this).val(formatarTelefone($(this).val())); });
    $m.on("input change", "input, select, textarea", () => { estado.alterado = true; });
    $(`#${ID}-cep`).on("input", function () {
        const cep = String($(this).val() || "").replace(/\D/g, "").slice(0, 8);
        $(this).val(cep.length > 5 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep);
        if (cep.length === 8 && cep !== estado.ultimoCep) consultarCep(cep);
    });
    $m.on("click", "[data-acao=cancelar]", () => fechar(null));
    $m.on("submit", "form", (e) => { e.preventDefault(); salvar(); });
    $m.on("shown.bs.modal", () => $(`#${ID}-descricao`).trigger("focus"));
}

let estado = { codigo: null, resolver: null, alterado: false, ultimoCep: "", rtf: false, observacaoLida: "" };

/** (41) 3333-4444 ou (41) 99999-4444 enquanto digita; texto que não é só número (ex.: ramal) fica como está. */
function formatarTelefone(valor) {
    const texto = String(valor || "");
    if (/[^\d\s()\-]/.test(texto)) return texto;
    const d = texto.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d ? `(${d}` : "";
    const meio = d.length === 11 ? 5 : 4;
    return `(${d.slice(0, 2)}) ${d.slice(2, 2 + meio)}${d.length > 2 + meio ? `-${d.slice(2 + meio)}` : ""}`;
}

const val = (campo) => String($(`#${ID}-${campo}`).val() ?? "").trim();
const pos = (campo, valor) => $(`#${ID}-${campo}`).val(valor ?? "");

/** Consulta o CEP e preenche só os campos vazios (regra das consultas externas). */
function consultarCep(cep) {
    estado.ultimoCep = cep;
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (!r || r.erro) {
            if (window.toastr) toastr.warning("CEP não encontrado. Preencha o endereço manualmente.");
            return;
        }
        const preencher = (campo, valor) => { if (valor && !val(campo)) pos(campo, valor); };
        preencher("endereco", r.logradouro);
        preencher("bairro", r.bairro);
        preencher("cidade", r.localidade);
        preencher("uf", r.uf);
        if (r.ibge && !$(`#${ID}-ibge`).val()) $(`#${ID}-ibge`).val(r.ibge);
        if (!val("numero")) $(`#${ID}-numero`).trigger("focus");
    });
}

function preencherFormulario(r) {
    pos("descricao", r.descricao);
    pos("telefone", r.telefone);
    pos("observacao", r.observacao);
    const e = r.endereco || {};
    for (const c of CAMPOS_ENDERECO) pos(c, e[c] || "");
    $(`#${ID}-ibge`).val(e.ibge || "");
    estado.rtf = !!r.observacao_rtf;
    estado.observacaoLida = r.observacao || "";
    $(`#${ID}-rtf`).prop("hidden", !estado.rtf);
    estado.ultimoCep = String(e.cep || "").replace(/\D/g, "");
}

function coletar() {
    const endereco = {};
    for (const c of CAMPOS_ENDERECO) endereco[c] = val(c);
    endereco.ibge = $(`#${ID}-ibge`).val() || "";
    const temEndereco = CAMPOS_ENDERECO.some((c) => endereco[c]);
    // Telefone sem nenhum número fica vazio
    const telefone = val("telefone").replace(/[\s-]+$/, "").trim();
    return {
        descricao: val("descricao"),
        telefone: /\d/.test(telefone) ? telefone : "",
        observacao: $(`#${ID}-observacao`).val() ?? "",
        endereco: temEndereco ? endereco : null,
    };
}

/** Lista todos os campos pendentes numa única mensagem e foca o primeiro. */
function validar(dados) {
    const pendentes = [];
    if (!dados.descricao) pendentes.push(["descricao", "Nome"]);
    if (dados.endereco) {
        if (String(dados.endereco.cep).replace(/\D/g, "").length !== 8) pendentes.push(["cep", "CEP (8 números) do endereço"]);
        if (!dados.endereco.endereco) pendentes.push(["endereco", "Endereço (rua, avenida...)"]);
    }
    if (!pendentes.length) return true;
    Swal.fire({
        icon: "warning",
        title: "Preencha os campos obrigatórios",
        html: `<ul class="text-left mb-0">${pendentes.map(([, r]) => `<li>${escapar(r)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#1e1d3f",
    }).then(() => $(`#${ID}-${pendentes[0][0]}`).trigger("focus"));
    return false;
}

async function salvar() {
    const dados = coletar();
    if (!validar(dados)) return;
    const resultado = estado.codigo
        ? await api_requisicao("PUT", `/crm_concorrente/${estado.codigo}`, dados)
        : await api_requisicao("POST", "/crm_concorrente", dados);
    // Erro da API: os dados continuam na tela
    if (!resultado.ok) return avisarErroApi(resultado, estado.codigo ? "Não foi possível alterar o concorrente" : "Não foi possível cadastrar o concorrente");
    if (window.toastr) toastr.success(estado.codigo ? "Concorrente alterado." : "Concorrente cadastrado.");
    estado.alterado = false;
    fechar(resultado.dados);
}

async function fechar(registro) {
    if (registro === null && estado.alterado) {
        const r = await Swal.fire({
            icon: "question",
            title: "Descartar as alterações?",
            text: "O que você digitou neste concorrente ainda não foi salvo.",
            showCancelButton: true,
            confirmButtonText: "Descartar",
            cancelButtonText: "Continuar editando",
            confirmButtonColor: "#1e1d3f",
        });
        if (!r.isConfirmed) return;
    }
    const resolver = estado.resolver;
    estado.resolver = null;
    $(`#${ID}`).one("hidden.bs.modal", () => { if (resolver) resolver(registro); }).modal("hide");
}

/** Formulário do concorrente em janela: com codigo altera, sem codigo cadastra (nome: texto inicial do nome). */
export async function abrirCadastroConcorrente({ codigo = null, nome = "" } = {}) {
    criarModal();
    let registro = { descricao: nome, endereco: null };
    if (codigo) {
        const lido = await api_requisicao("GET", `/crm_concorrente/${codigo}`);
        if (!lido.ok) { await avisarErroApi(lido, "Não foi possível abrir o concorrente"); return null; }
        registro = lido.dados;
    }
    estado = { codigo, resolver: null, alterado: false, ultimoCep: "", rtf: false, observacaoLida: "" };
    preencherFormulario(registro);
    $(`#${ID}-titulo`).text(codigo ? "Alterar concorrente" : "Novo concorrente");
    $(`#${ID}-subtitulo`).text(codigo ? `Código ${codigo}` : "");
    return new Promise((resolve) => {
        estado.resolver = resolve;
        $(`#${ID}`).modal("show");
    });
}
