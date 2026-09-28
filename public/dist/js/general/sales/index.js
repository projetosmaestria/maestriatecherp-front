import { datatable_html_sales, datatable_sales } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { BoxShow, BoxStart } from "../../helpers/box.js";
import {
  datatable_html_status,
  datatable_status,
} from "../status/utils/datatable.js";

var dataTable;

function Box(id) {
  BoxShow();

  api_get("/pedido/" + id, {})
    .then((response) => {
      // Dados do pedido
      $("#box_codigo_pedido").text(response.codigo);

      let dataPreEntrega = moment(response.previsao_entrega).format(
        "DD/MM/YYYY"
      );
      $("#box_previsao_entrega").text(dataPreEntrega);

      let dataCadFormatada = moment(response.data_cadastro).format(
        "DD/MM/YYYY"
      );
      $("#box_data_cadastro").text(dataCadFormatada);

      $("#box_cliente").text(
        response.cliente
          ? response.cliente.codigo + " - " + response.cliente.nome
          : ""
      );
      $("#box_cliente_telefone").text(
        response.cliente ? response.cliente.telefone : ""
      );
      $("#box_tipo").text(
        response.cliente
          ? response.cliente.tipo === "J"
            ? "CNPJ: "
            : "CPF: "
          : ""
      );
      $("#box_doc").text(response.cliente ? response.cliente.doc : "");
      $("#box_vendedor").text(
        response.vendedor
          ? response.vendedor.codigo + " - " + response.vendedor.nome
          : ""
      );
      $("#box_tipo_receb").text(
        response.parcelas && response.parcelas.length > 0
          ? response.parcelas[0].tipo_receb.nome
          : ""
      );

      // Produtos
      if (response.produtos.length > 0) {
        let html = "";
        response.produtos.map((p) => {
          html += "<tr>";
          html += "   <td>" + p.codigo + "</td>";
          html += "   <td>" + p.produto.descricao + "</td>";
          html += "   <td>" + p.quantidade + "</td>";
          html += "   <td>" + p.unitario + "</td>";
          html += "   <td>" + p.total_liq + "</td>";
          html += "</tr>";
        });
        $("#box_itens_pedido").html(html);
      }

      // Parcelas
      if (response.parcelas.length > 0) {
        let html = "";
        response.parcelas.map((par) => {
          let vencimentoFormatado = par.vencimento
            .split("-")
            .reverse()
            .join("/");
          let faturadoFormatado = par.faturado === "S" ? "SIM" : "NÃO";
          let valorFormatado = new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(par.valor);

          html += "<tr>";
          html += "   <td>" + par.parcela + "</td>";
          html += "   <td>" + par.codigo + "</td>";
          html += "   <td>" + vencimentoFormatado + "</td>";
          html += "   <td>" + valorFormatado + "</td>";
          html += "   <td>" + faturadoFormatado + "</td>";
          html += "</tr>";
        });
        $("#box_parcelas").html(html);
      }

      $(".overlay").hide();
    })
    .catch((error) => {
      console.error(error);
      $(".overlay").hide();
    });
}

$(document).on("click", "[data-target='#modalStatus']", function () {
  let pedidoId = $(this).data("id");
  $("#modalStatus").data("pedido-id", pedidoId);

  api_get("/pedido/" + pedidoId, {})
    .then((response) => {
      $("#status_pedido").val(response.status ? response.status.codigo + " - " + response.status.descricao : "" );
    })
    .catch(() => {
      Swal.fire({
        title: "Atenção",
        text: "Erro ao buscar status do pedido.",
        icon: "warning",
      });
    });
});

$("#AlterarStatus").click(function () {
  let pedidoId = obterPedidoId();
  let novoStatusCodigo = obterCodigoStatus();

  if (!pedidoId || !novoStatusCodigo) {
    return;
  }

  AlteracaoStatus(pedidoId, novoStatusCodigo);
});

function obterPedidoId() {
  let pedidoId = $("#modalStatus").data("pedido-id");

  if (!pedidoId) {
    Swal.fire({
      title: "Atenção",
      text: "Pedido não encontrado! Atualize a página e verifique se o pedido ainda existe!",
      icon: "warning",
    });
    return null;
  }

  return pedidoId;
}

function obterCodigoStatus() {
  let novoStatusCompleto = $("input[name='status']").val();

  if (!novoStatusCompleto) {
    toastr["warning"]("Erro: Status não selecionado!", "Aviso");
    return null;
  }

  let novoStatusCodigo = novoStatusCompleto.split(" - ")[0];

  if (isNaN(novoStatusCodigo)) {
    toastr["danger"]("Código do status inválido!", "Erro");
    return null;
  }

  return parseInt(novoStatusCodigo);
}

function AlteracaoStatus(pedidoId, novoStatusCodigo) {
  const corpoRequisicao = JSON.stringify({
    codigo: pedidoId,
    status: novoStatusCodigo,
  });

  api_put(`/pedido/`, pedidoId, corpoRequisicao)
    .then(() => {
      toastr["success"](
        "Status do pedido #" + pedidoId + " atualizado.",
        "Sucesso"
      );
      $("#modalStatus").modal("hide");
      location.reload();
    })
    .catch((error) => {
      console.error("Erro ao alterar o status:", error);
      Swal.fire({
        title: "Erro ao alterar o status",
        text: "Entre em contato com o suporte!",
        icon: "warning",
      });
    });
}

$("#buscarStatus").click(function () {
  getStatus();
});

function getStatus() {
  $("#modal-dt-status").modal("show");

  if (!$.fn.DataTable.isDataTable("#datatable-status")) {
    var dt_status = datatable_status(true);
  } else {
    $("#datatable-status").DataTable().clear().destroy();
    var dt_status = datatable_status(true);
  }

  $("#modal-dt-status")
  .find("#datatable-status tbody")
  .on("click", "tr", function () {
    var rowData = dt_status.row(this).data();
    if (rowData && rowData.length > 0) {
      $("input[name='status_id']").val(rowData[0]);
      $("input[name='status']").val(rowData[0] + " - " + rowData[1]);
      $("#modal-dt-status").modal("hide");
    } else {
      console.error("No data available for selected row");
    }
  });
}

// --- Separação de Produtos e Gestão de Endereços ---
let produtosSeparacao = [];
let enderecosClienteSeparacao = [];
let enderecoSelecionadoSeparacao = null;
let clienteAtualSeparacao = null;
let movimentosSeparacao = [];
let exigeLiberacaoSeparacao = false;
let waitListSeparacao = [];

// Atualiza o aviso de liberação pendente no topo do modal de separação
function atualizarAvisoLiberacaoSales() {
    const aviso = $("#sep_aviso_liberacao");
    const avisoQtd = $("#sep_aviso_liberacao_qtd");
    if (exigeLiberacaoSeparacao && waitListSeparacao && waitListSeparacao.length > 0) {
        avisoQtd.text(waitListSeparacao.length);
        aviso.removeClass("d-none");
    } else {
        aviso.addClass("d-none");
    }
}

// Retorna se o contato informado corresponde ao endereço informado
function isMesmoContato(movContatoId, enderecoObj) {
    let isPadrao = (!enderecoObj || enderecoObj.id === "padrao" || enderecoObj.tipo === "PADRAO");
    let movCId = (movContatoId || "").toString().trim();
    if (isPadrao) {
        return movCId === "" || movCId === "CLIENTE" || movCId === "padrao" || movCId === "0";
    } else {
        let cId = String(enderecoObj.codigo || enderecoObj.sequencia || "");
        return movCId === cId;
    }
}

// Verifica se já existe algum registro em movimento_pro_orca para o endereço informado
function existeMovimentoParaEndereco(enderecoObj) {
    if (!movimentosSeparacao || movimentosSeparacao.length === 0) return false;
    return movimentosSeparacao.some(m => isMesmoContato(m.contato_id, enderecoObj));
}

// Retorna a quantidade separada em movimento_pro_orca para um item e um endereço específico
function obterQtdSeparadaEndereco(codigoItem, enderecoObj) {
    if (!movimentosSeparacao || movimentosSeparacao.length === 0) return 0;
    let mov = movimentosSeparacao.find(m => {
        let cItem = parseInt(codigoItem, 10);
        let mItem = parseInt(m.pro_orca_id, 10);
        let matchItem = (!isNaN(cItem) && !isNaN(mItem)) ? (cItem === mItem) : (String(m.pro_orca_id) === String(codigoItem));
        return matchItem && isMesmoContato(m.contato_id, enderecoObj);
    });
    return mov ? (parseFloat(mov.qtde_separada) || 0) : 0;
}

// Retorna a soma das quantidades separadas em OUTROS endereços diferentes do atual
function obterQtdSeparadaOutrosEnderecos(codigoItem, enderecoObj) {
    if (!movimentosSeparacao || movimentosSeparacao.length === 0) return 0;
    return movimentosSeparacao
        .filter(m => {
            let cItem = parseInt(codigoItem, 10);
            let mItem = parseInt(m.pro_orca_id, 10);
            let matchItem = (!isNaN(cItem) && !isNaN(mItem)) ? (cItem === mItem) : (String(m.pro_orca_id) === String(codigoItem));
            return matchItem && !isMesmoContato(m.contato_id, enderecoObj);
        })
        .reduce((sum, m) => sum + (parseFloat(m.qtde_separada) || 0), 0);
}

// Aplica as quantidades de separação do endereço selecionado aos produtos
function aplicarEnderecoNaSeparacao(enderecoObj) {
    if (!produtosSeparacao || produtosSeparacao.length === 0) return;

    let temMovimento = existeMovimentoParaEndereco(enderecoObj);

    produtosSeparacao.forEach(item => {
        let qtdOutros = obterQtdSeparadaOutrosEnderecos(item.codigo_item, enderecoObj);
        let maxDisponivel = Math.max(0, +(item.quantidade - item.qtd_faturada - qtdOutros).toFixed(4));
        item.qtd_outros_enderecos = qtdOutros;
        item.qtd_disponivel_endereco = maxDisponivel;

        if (temMovimento) {
            // Se já tem separação para este endereço, carrega o que estiver em movimento_pro_orca
            let qtdSalva = obterQtdSeparadaEndereco(item.codigo_item, enderecoObj);
            item.qtd_separada = Math.min(qtdSalva, maxDisponivel);
            item.qtd_separada_orig = item.qtd_separada;
        } else {
            // Se não tiver separação para este endereço, disponibiliza o restante para separar
            item.qtd_separada = 0;
            item.qtd_separada_orig = 0;
        }

        if (exigeLiberacaoSeparacao && waitListSeparacao && waitListSeparacao.length > 0) {
            let emEspera = waitListSeparacao
                .filter(w => {
                    let matchProd = parseInt(w.pro_orca_id, 10) === parseInt(item.codigo_item, 10);
                    let matchContato = isMesmoContato(w.contato_id, enderecoObj);
                    return matchProd && matchContato;
                })
                .reduce((acc, cur) => acc + parseFloat(cur.quantidade_separar || 0), 0);
            item.qtd_em_espera = emEspera;
        } else {
            item.qtd_em_espera = 0;
        }
    });

    atualizarAvisoLiberacaoSales();

    if (exigeLiberacaoSeparacao) {
        $("#btnSalvarSeparacao").hide();
        $(".sep-btn-group-header").hide();
    } else {
        $("#btnSalvarSeparacao").show();
        $(".sep-btn-group-header").show();
    }

    renderizarTabelaSeparacao();
}

$(document).on("click", "[data-target='#modalSepProdutos']", function () {
    let pedidoId = $(this).attr("data-id") || $(this).data("id");
    $("#sep_pedido_id").text("#" + pedidoId);
    $("#modalSepProdutos").data("pedido-id", pedidoId);
    $("#sep_loading").show();
    $("#sep_conteudo").hide();
    $("#btnSalvarSeparacao").prop("disabled", true);

    // Reseta estado dos endereços, movimentos e lista de espera
    enderecosClienteSeparacao = [];
    enderecoSelecionadoSeparacao = null;
    clienteAtualSeparacao = null;
    movimentosSeparacao = [];
    waitListSeparacao = [];
    exigeLiberacaoSeparacao = false;
    atualizarAvisoLiberacaoSales();
    $("#sep_select_endereco").html('<option value="padrao">Carregando endereços do cliente...</option>');
    $("#sep_box_endereco_detalhes").html('<div class="text-muted py-2"><i class="fas fa-spinner fa-spin mr-1 text-primary"></i> Carregando detalhes do endereço...</div>');

    api_get("/pedido/" + pedidoId, {})
        .then((response) => {
            let cliente = response.cliente || null;
            clienteAtualSeparacao = cliente;
            let clienteId = cliente ? (cliente.codigo || response.cliente_id) : response.cliente_id;
            $("#modalSepProdutos").data("cliente-id", clienteId);

            $("#sep_cliente").text(cliente ? (cliente.codigo + " - " + cliente.nome) : "N/D");
            $("#sep_data").text(response.data_cadastro ? moment(response.data_cadastro).format("DD/MM/YYYY") : "N/D");

            // Configura endereço padrão a partir do cadastro principal do cliente (cad_clie)
            let enderecoPadrao = {
                id: "padrao",
                tipo: "PADRAO",
                codigo: 0,
                sequencia: 0,
                titulo: "Endereço Principal (Cadastro do Cliente)",
                identificador: "Cadastro Principal",
                nome: cliente ? (cliente.nome || "") : "Cliente",
                endereco: cliente ? (cliente.endereco || "") : "",
                numero: cliente ? (cliente.numero || "") : "",
                complemento: cliente ? (cliente.complemento || "") : "",
                bairro: cliente ? (cliente.bairro || "") : "",
                cidade: cliente ? (cliente.cidade || "") : "",
                estado: cliente ? (cliente.estado || "") : "",
                cep: cliente ? (cliente.cep || "") : "",
                codigo_cidade_ibge: cliente ? (cliente.codigo_ibge || cliente.cod_cidade_ibge || "") : "",
                telefone: cliente ? (cliente.telefone || "") : "",
                email: cliente ? (cliente.email || "") : "",
                observacoes: ""
            };

            enderecosClienteSeparacao = [enderecoPadrao];
            enderecoSelecionadoSeparacao = enderecoPadrao;

            produtosSeparacao = [];
            if (response.produtos && response.produtos.length > 0) {
                response.produtos.forEach((p, idx) => {
                    let rawQtdTotal = p.quantidade !== undefined && p.quantidade !== null ? p.quantidade : (p.QUANTIDADE || 0);
                    let rawQtdFat = p.qtd_faturada !== undefined && p.qtd_faturada !== null ? p.qtd_faturada : 
                                    (p.QTDE_FATURADA !== undefined && p.QTDE_FATURADA !== null ? p.QTDE_FATURADA : 
                                    (p.qtde_faturada !== undefined && p.qtde_faturada !== null ? p.qtde_faturada : 
                                    (p.quantidade_faturada !== undefined && p.quantidade_faturada !== null ? p.quantidade_faturada : 0)));

                    let qtdTotal = parseFloat(rawQtdTotal) || 0;
                    let qtdFat = parseFloat(rawQtdFat) || 0;

                    produtosSeparacao.push({
                        index: idx,
                        codigo_item: p.codigo,
                        sequencia_pro_orca: p.sequencia || (idx + 1),
                        codigo_produto: (p.produto && p.produto.codigo) ? p.produto.codigo : p.codigo,
                        descricao: (p.produto && p.produto.descricao) ? p.produto.descricao : (p.descricao || "Produto sem descrição"),
                        quantidade: qtdTotal,
                        qtd_faturada: qtdFat,
                        qtd_separada_orig: 0,
                        qtd_separada: 0,
                        qtd_outros_enderecos: 0,
                        qtd_disponivel_endereco: Math.max(0, +(qtdTotal - qtdFat).toFixed(4))
                    });
                });
            }

            let filialId = response.filial_id || response.empresa_id || null;
            let paramsCampos = { modulo: "sales", campo: "solicitar_separacao" };
            if (filialId) paramsCampos.id_empresa = filialId;

            let promessas = [
                api_get("/movimento_pro_orca?orcamento_id=" + pedidoId, {}).catch(() => []),
                clienteId ? api_get("/cliente_contato", { cliente: clienteId, ativo: "S" }).catch(() => []) : Promise.resolve([]),
                api_get("/campos", paramsCampos).catch(() => null),
                api_get("/movimento_pro_orca/wait-list?orcamento_id=" + pedidoId, {}).catch(() => [])
            ];

            return Promise.all(promessas).then(([movimentos, contatosResp, camposResp, waitListResp]) => {
                let todosMovs = Array.isArray(movimentos) ? movimentos : [];

                let pSol = null;
                let listaCampos = [];
                if (camposResp && Array.isArray(camposResp.data)) {
                    listaCampos = camposResp.data;
                } else if (Array.isArray(camposResp)) {
                    listaCampos = camposResp;
                }

                if (filialId && listaCampos.length > 0) {
                    pSol = listaCampos.find(c => c.modulo === "sales" && c.campo === "solicitar_separacao" && String(c.id_empresa) === String(filialId));
                }
                if (!pSol && listaCampos.length > 0) {
                    pSol = listaCampos.find(c => c.modulo === "sales" && c.campo === "solicitar_separacao") || listaCampos[0];
                }

                exigeLiberacaoSeparacao = (pSol && pSol.ativo === "S");

                if (exigeLiberacaoSeparacao) {
                    // Quando exige liberação, valida o campo liberado: apenas 'S' é considerado liberado e 'N' fica em espera
                    movimentosSeparacao = todosMovs.filter(m => m.liberado === 'S');
                    waitListSeparacao = (Array.isArray(waitListResp) && waitListResp.length > 0) ? waitListResp : todosMovs.filter(m => m.liberado === 'N');
                } else {
                    // Quando não exige liberação, não valida o campo liberado: todos os movimentos contam direto para a separação
                    movimentosSeparacao = todosMovs;
                    waitListSeparacao = [];
                }

                let contatosLista = [];
                if (contatosResp && Array.isArray(contatosResp.data)) {
                    contatosLista = contatosResp.data;
                } else if (Array.isArray(contatosResp)) {
                    contatosLista = contatosResp;
                }

                if (contatosLista && contatosLista.length > 0) {
                    contatosLista.forEach((cont) => {
                        let titulo = "";
                        if (cont.identificador && cont.identificador.trim() !== "") {
                            titulo = cont.identificador;
                            if (cont.nome && cont.nome.trim() !== "") {
                                titulo += " (" + cont.nome + ")";
                            }
                        } else if (cont.nome && cont.nome.trim() !== "") {
                            titulo = cont.nome;
                        } else {
                            titulo = "Endereço Contato #" + (cont.sequencia || cont.codigo);
                        }

                        enderecosClienteSeparacao.push({
                            id: "contato_" + cont.codigo,
                            tipo: "CONTATO",
                            codigo: cont.codigo,
                            sequencia: cont.sequencia,
                            titulo: titulo,
                            identificador: cont.identificador || "",
                            nome: cont.nome || "",
                            endereco: cont.endereco || "",
                            numero: cont.numero || "",
                            complemento: cont.complemento || "",
                            bairro: cont.bairro || "",
                            cidade: cont.cidade || "",
                            estado: cont.estado || "",
                            cep: cont.cep || "",
                            codigo_cidade_ibge: cont.codigo_cidade_ibge || "",
                            telefone: cont.telefone || cont.celular || "",
                            email: cont.email_endereco || cont.email || "",
                            setor: cont.setor || "",
                            observacoes: cont.observacoes || ""
                        });
                    });
                }

                renderizarSelectEnderecos("padrao");
                aplicarEnderecoNaSeparacao(enderecoPadrao);

                $("#sep_loading").hide();
                $("#sep_conteudo").fadeIn(200);
                $("#btnSalvarSeparacao").prop("disabled", false);
            });
        })
        .catch((error) => {
            console.error("Erro ao carregar produtos para separação:", error);
            $("#sep_loading").hide();
            Swal.fire({
                title: "Atenção",
                text: "Erro ao buscar os produtos do pedido para separação.",
                icon: "warning",
            });
            $("#modalSepProdutos").modal("hide");
        });
});

// Função para buscar contatos/endereços na tabela cli_cont do cliente
function carregarEnderecosCliente(clienteId, enderecoPadrao, selecionarId = "padrao") {
    enderecosClienteSeparacao = [enderecoPadrao];

    api_get("/cliente_contato", { cliente: clienteId, ativo: "S" })
        .then((response) => {
            let lista = [];
            if (response && Array.isArray(response.data)) {
                lista = response.data;
            } else if (Array.isArray(response)) {
                lista = response;
            }

            if (lista && lista.length > 0) {
                lista.forEach((cont) => {
                    let titulo = "";
                    if (cont.identificador && cont.identificador.trim() !== "") {
                        titulo = cont.identificador;
                        if (cont.nome && cont.nome.trim() !== "") {
                            titulo += " (" + cont.nome + ")";
                        }
                    } else if (cont.nome && cont.nome.trim() !== "") {
                        titulo = cont.nome;
                    } else {
                        titulo = "Endereço Contato #" + (cont.sequencia || cont.codigo);
                    }

                    enderecosClienteSeparacao.push({
                        id: "contato_" + cont.codigo,
                        tipo: "CONTATO",
                        codigo: cont.codigo,
                        sequencia: cont.sequencia,
                        titulo: titulo,
                        identificador: cont.identificador || "",
                        nome: cont.nome || "",
                        endereco: cont.endereco || "",
                        numero: cont.numero || "",
                        complemento: cont.complemento || "",
                        bairro: cont.bairro || "",
                        cidade: cont.cidade || "",
                        estado: cont.estado || "",
                        cep: cont.cep || "",
                        codigo_cidade_ibge: cont.codigo_cidade_ibge || "",
                        telefone: cont.telefone || cont.celular || "",
                        email: cont.email_endereco || cont.email || "",
                        setor: cont.setor || "",
                        observacoes: cont.observacoes || ""
                    });
                });
            }

            renderizarSelectEnderecos(selecionarId);
        })
        .catch((err) => {
            console.warn("Não foi possível carregar endereços adicionais de cli_cont:", err);
            renderizarSelectEnderecos("padrao");
        });
}

// Renderiza as options do select de endereços
function renderizarSelectEnderecos(selecionarId = "padrao") {
    let select = $("#sep_select_endereco");
    select.empty();

    enderecosClienteSeparacao.forEach((item) => {
        let textoOption = "";
        if (item.tipo === "PADRAO") {
            let resumoLocal = item.cidade ? ` (${item.cidade}/${item.estado || ""})` : "";
            textoOption = `🏢 Endereço Principal (Cadastro do Cliente)${resumoLocal}`;
        } else {
            let localStr = item.cidade ? ` - ${item.cidade}/${item.estado || ""}` : "";
            textoOption = `📍 ${item.titulo}${localStr}`;
        }
        let option = $("<option></option>").val(item.id).text(textoOption);
        select.append(option);
    });

    if (selecionarId && enderecosClienteSeparacao.some(e => e.id === selecionarId)) {
        select.val(selecionarId);
    } else {
        select.val("padrao");
    }

    atualizarVisualizacaoEndereco();
    aplicarEnderecoNaSeparacao(enderecoSelecionadoSeparacao);
}

// Atualiza o painel visual com os dados detalhados do endereço selecionado
function atualizarVisualizacaoEndereco() {
    let idSelecionado = $("#sep_select_endereco").val();
    enderecoSelecionadoSeparacao = enderecosClienteSeparacao.find(e => e.id === idSelecionado) || enderecosClienteSeparacao[0];

    let container = $("#sep_box_endereco_detalhes");
    if (!enderecoSelecionadoSeparacao) {
        container.html('<div class="text-muted"><i class="fas fa-exclamation-circle mr-1 text-warning"></i> Nenhum endereço selecionado.</div>');
        return;
    }

    let end = enderecoSelecionadoSeparacao;
    let badgeTipo = end.tipo === "PADRAO"
        ? '<span class="badge badge-primary mr-1"><i class="fas fa-building mr-1"></i>Cadastro Principal</span>'
        : '<span class="badge badge-success mr-1"><i class="fas fa-map-marker-alt mr-1"></i>cli_cont</span>';

    let temEndereco = (end.endereco && end.endereco.trim() !== "");
    let logradouroStr = temEndereco
        ? `${end.endereco}, Nº ${end.numero || "S/N"}${end.complemento ? " (" + end.complemento + ")" : ""}`
        : '<span class="text-danger font-italic font-weight-normal"><i class="fas fa-exclamation-triangle mr-1"></i>Logradouro não informado no cadastro</span>';

    let localidadeStr = "";
    if (end.bairro || end.cidade || end.estado || end.cep) {
        let partes = [];
        if (end.bairro) partes.push(`<strong>Bairro:</strong> ${end.bairro}`);
        if (end.cidade || end.estado) partes.push(`<strong>Cidade:</strong> ${end.cidade || ""}-${end.estado || ""}`);
        if (end.cep) partes.push(`<strong>CEP:</strong> ${end.cep}`);
        localidadeStr = partes.join(" | ");
    }

    let contatoStr = "";
    let contatosPartes = [];
    if (end.telefone) contatosPartes.push(`<strong>Tel:</strong> ${end.telefone}`);
    if (end.email) contatosPartes.push(`<strong>Email:</strong> ${end.email}`);
    if (contatosPartes.length > 0) {
        contatoStr = contatosPartes.join(" | ");
    }

    let html = `
        <div class="d-flex align-items-start">
            <div class="mr-2 pt-1" style="font-size: 1.3rem;">
                <i class="fas ${end.tipo === "PADRAO" ? "fa-warehouse text-primary" : "fa-map-pin text-success"}"></i>
            </div>
            <div class="flex-grow-1">
                <div class="d-flex justify-content-between align-items-center flex-wrap mb-1">
                    <span class="font-weight-bold text-dark" style="font-size: 0.95rem;">${end.titulo}</span>
                    <div>${badgeTipo}</div>
                </div>
                <div class="text-secondary small">
                    <div><strong>Endereço:</strong> ${logradouroStr}</div>
                    ${localidadeStr ? `<div>${localidadeStr}</div>` : ""}
                    ${contatoStr ? `<div>${contatoStr}</div>` : ""}
                    ${end.observacoes ? `<div class="text-muted mt-1 font-italic"><i class="fas fa-comment-alt mr-1"></i>Obs: ${end.observacoes}</div>` : ""}
                </div>
            </div>
        </div>
    `;

    container.html(html);
}

// Troca de endereço no select: atualiza dados visuais e recarrega quantidades de movimento_pro_orca
$(document).on("change", "#sep_select_endereco", function () {
    let idSelecionado = $(this).val();
    enderecoSelecionadoSeparacao = enderecosClienteSeparacao.find(e => e.id === idSelecionado) || enderecosClienteSeparacao[0];
    atualizarVisualizacaoEndereco();
    aplicarEnderecoNaSeparacao(enderecoSelecionadoSeparacao);
});

function formatarQuantidade(valor) {
    if (valor === null || valor === undefined || isNaN(valor)) return "0";
    let num = Number(valor);
    return Number.isInteger(num) ? num.toString() : num.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 4 });
}

function renderizarTabelaSeparacao() {
    let tbody = $("#sep_produtos_tbody");
    let cardsContainer = $("#sep_produtos_cards");
    tbody.empty();
    cardsContainer.empty();

    if (produtosSeparacao.length === 0) {
        tbody.append('<tr><td colspan="6" class="text-center text-muted py-4">Nenhum produto encontrado neste pedido/orçamento.</td></tr>');
        cardsContainer.append('<div class="alert alert-light text-center text-muted py-4 my-2 border">Nenhum produto encontrado neste pedido/orçamento.</div>');
        $("#sep_resumo_itens").text("0 produtos");
        return;
    }

    let totalItens = produtosSeparacao.length;
    let totalCompletos = 0;
    let totalParciais = 0;
    let totalPendentes = 0;
    let totalFaturados = 0;

    produtosSeparacao.forEach((item, idx) => {
        let qtdTotal = item.quantidade;
        let qtdSep = item.qtd_separada;
        let qtdFat = item.qtd_faturada;
        let qtdOutros = item.qtd_outros_enderecos || 0;
        let qtdEspera = item.qtd_em_espera || 0;
        let isFaturado = qtdFat > 0;
        let maxDisponivel = item.qtd_disponivel_endereco !== undefined ? item.qtd_disponivel_endereco : Math.max(0, +(qtdTotal - qtdFat - qtdOutros).toFixed(4));
        let qtdRestante = isFaturado ? 0 : Math.max(0, +(maxDisponivel - qtdSep).toFixed(4));
        let percentual = qtdTotal > 0 ? Math.min(100, Math.round(((qtdSep + qtdOutros) / qtdTotal) * 100)) : 0;

        let badgeSep = "";
        let badgeFat = "";
        let rowClass = "";
        let cardClass = "";
        let progressBg = "bg-secondary";

        let acoesDesktopHtml = "";
        let acoesMobileHtml = "";

        if (isFaturado) {
            // PRODUTO COM QUANTIDADE FATURADA: NÃO PERMITE SEPARAÇÃO
            totalFaturados++;
            rowClass = "table-faturado";
            cardClass = "sep-status-faturado";
            progressBg = "bg-info";

            badgeFat = `<span class="badge badge-info px-2 py-1 font-weight-bold" style="font-size: 0.95rem;">
                            <i class="fas fa-file-invoice mr-1"></i>${formatarQuantidade(qtdFat)}
                        </span>`;

            badgeSep = `<span class="badge badge-secondary px-2 py-1">${formatarQuantidade(qtdSep)} de ${formatarQuantidade(qtdTotal)}</span>`;

            acoesDesktopHtml = `
                <div class="d-flex align-items-center justify-content-center">
                    <span class="badge badge-light border border-info text-info px-2 py-1 font-weight-bold" title="Produto com quantidade faturada não permite separação">
                        <i class="fas fa-ban mr-1"></i>Faturado (Bloqueado)
                    </span>
                </div>
            `;

            acoesMobileHtml = `
                <div class="d-flex justify-content-between align-items-center py-2 px-3 bg-light rounded border border-info">
                    <span class="text-info font-weight-bold small">
                        <i class="fas fa-lock mr-1"></i> Item Faturado
                    </span>
                    <span class="badge badge-info px-2 py-1">Qtd Faturada: ${formatarQuantidade(qtdFat)}</span>
                </div>
            `;
        } else if (maxDisponivel === 0 && qtdOutros > 0) {
            // ESGOTADO EM OUTROS ENDEREÇOS
            totalCompletos++;
            rowClass = "table-light";
            cardClass = "sep-status-complete";
            progressBg = "bg-info";
            badgeFat = `<span class="text-muted font-weight-bold">0</span>`;

            badgeSep = `
                <span class="badge badge-info px-2 py-1">
                    <i class="fas fa-check-double mr-1"></i>Distribuído em outros endereços (${formatarQuantidade(qtdOutros)})
                </span>
            `;

            acoesDesktopHtml = `
                <div class="d-flex align-items-center justify-content-center">
                    <span class="badge badge-light border border-info text-info px-2 py-1" title="Quantidade deste produto já foi totalmente distribuída em outros endereços">
                        <i class="fas fa-check mr-1"></i>Separado em Outro Endereço
                    </span>
                </div>
            `;

            acoesMobileHtml = `
                <div class="d-flex justify-content-between align-items-center py-2 px-3 bg-light rounded border border-info">
                    <span class="text-info font-weight-bold small">
                        <i class="fas fa-check-circle mr-1"></i> Distribuído em Outros Endereços
                    </span>
                    <span class="badge badge-info px-2 py-1">${formatarQuantidade(qtdOutros)} unid.</span>
                </div>
            `;
        } else if (exigeLiberacaoSeparacao) {
            // MODO SOLICITAR E LIBERAR SEPARAÇÃO (IDÊNTICO À EXPEDIÇÃO)
            badgeFat = `<span class="text-muted font-weight-bold">${formatarQuantidade(qtdFat)}</span>`;
            let badgeOutrosHtml = qtdOutros > 0 
                ? `<div class="small text-info mt-1"><i class="fas fa-truck-loading mr-1"></i>${formatarQuantidade(qtdOutros)} em outros endereços</div>`
                : "";

            let totalSeparadoComEspera = qtdSep + qtdEspera;
            let saldoRestanteSolicitar = Math.max(0, +(maxDisponivel - totalSeparadoComEspera).toFixed(4));
            qtdRestante = saldoRestanteSolicitar;

            if (qtdSep >= maxDisponivel && maxDisponivel > 0) {
                badgeSep = `<span class="badge badge-success px-2 py-1"><i class="fas fa-check-circle mr-1"></i>${formatarQuantidade(qtdSep)} (Total)</span>${badgeOutrosHtml}`;
                totalCompletos++;
                rowClass = "table-success";
                cardClass = "sep-status-complete";
                progressBg = "bg-success";
            } else if (qtdSep > 0) {
                badgeSep = `<span class="badge badge-warning px-2 py-1"><i class="fas fa-adjust mr-1"></i>${formatarQuantidade(qtdSep)} de ${formatarQuantidade(maxDisponivel)}</span>${badgeOutrosHtml}`;
                totalParciais++;
                cardClass = "sep-status-partial";
                progressBg = "bg-warning";
            } else {
                badgeSep = `<span class="badge badge-light border text-muted px-2 py-1">0 de ${formatarQuantidade(maxDisponivel)}</span>${badgeOutrosHtml}`;
                totalPendentes++;
                cardClass = "sep-status-pending";
                progressBg = "bg-secondary";
            }

            if (qtdEspera > 0) {
                badgeSep += `<div class="small text-info font-weight-bold mt-1"><i class="fas fa-hourglass-half mr-1"></i>(${formatarQuantidade(qtdEspera)} em espera)</div>`;
            }
            badgeSep += `<div class="small text-muted mt-1">Disponíveis: <strong>${formatarQuantidade(saldoRestanteSolicitar)}</strong></div>`;

            const hideSeparar = (saldoRestanteSolicitar <= 0) ? "d-none" : "";
            const colSepararClass = (saldoRestanteSolicitar <= 0) ? "d-none" : "col-6 pr-1";
            const colLiberarClass = (saldoRestanteSolicitar <= 0) ? "col-12" : "col-6 pl-1";

            acoesDesktopHtml = `
                <div class="d-flex align-items-center justify-content-center">
                    <button type="button" class="btn btn-warning btn-sm btn-separar-sales ${hideSeparar}" data-idx="${idx}" title="Solicitar Separação deste produto">
                        <i class="fas fa-edit mr-1"></i>Separar
                    </button>
                    <button type="button" class="btn btn-info btn-sm btn-liberar-sales ml-1" data-idx="${idx}" title="Liberar Separação pendente">
                        <i class="fas fa-check-circle mr-1"></i>Liberar
                    </button>
                </div>
            `;

            acoesMobileHtml = `
                <div class="row no-gutters align-items-center mt-2">
                    <div class="${colSepararClass}">
                        <button type="button" class="btn btn-warning btn-sm btn-separar-sales w-100 ${hideSeparar}" data-idx="${idx}">
                            <i class="fas fa-edit mr-1"></i>Separar
                        </button>
                    </div>
                    <div class="${colLiberarClass}">
                        <button type="button" class="btn btn-info btn-sm btn-liberar-sales w-100" data-idx="${idx}">
                            <i class="fas fa-check-circle mr-1"></i>Liberar
                        </button>
                    </div>
                </div>
            `;
        } else {
            // PRODUTO NÃO FATURADO: SEPARAÇÃO DIRETA (MODO PADRÃO SEM EXIGÊNCIA DE LIBERAÇÃO)
            badgeFat = `<span class="text-muted font-weight-bold">0</span>`;

            let badgeOutrosHtml = qtdOutros > 0 
                ? `<div class="small text-info mt-1"><i class="fas fa-truck-loading mr-1"></i>${formatarQuantidade(qtdOutros)} em outros endereços</div>`
                : "";

            if (qtdSep >= maxDisponivel && maxDisponivel > 0) {
                badgeSep = `<span class="badge badge-success px-2 py-1"><i class="fas fa-check-circle mr-1"></i>${formatarQuantidade(qtdSep)} (Total)</span>${badgeOutrosHtml}`;
                totalCompletos++;
                rowClass = "table-success";
                cardClass = "sep-status-complete";
                progressBg = "bg-success";
            } else if (qtdSep > 0) {
                badgeSep = `<span class="badge badge-warning px-2 py-1"><i class="fas fa-adjust mr-1"></i>${formatarQuantidade(qtdSep)} de ${formatarQuantidade(maxDisponivel)}</span>
                            <div class="small text-muted mt-1">Disponíveis: <strong>${formatarQuantidade(qtdRestante)}</strong></div>${badgeOutrosHtml}`;
                totalParciais++;
                cardClass = "sep-status-partial";
                progressBg = "bg-warning";
            } else {
                badgeSep = `<span class="badge badge-light border text-muted px-2 py-1">0 de ${formatarQuantidade(maxDisponivel)}</span>
                            <div class="small text-muted mt-1">Disponíveis: <strong>${formatarQuantidade(qtdRestante)}</strong></div>${badgeOutrosHtml}`;
                totalPendentes++;
                cardClass = "sep-status-pending";
                progressBg = "bg-secondary";
            }

            acoesDesktopHtml = `
                <div class="d-flex align-items-center justify-content-center">
                    <div class="input-group input-group-sm" style="max-width: 170px;">
                        <input type="number" class="form-control text-center font-weight-bold input-qtd-separar" 
                               min="0" max="${maxDisponivel}" step="any" inputmode="decimal" value="${item.qtd_separada}" 
                               data-idx="${idx}" placeholder="0">
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-success btn-sm btn-separar-tudo-item" data-idx="${idx}" title="Separar saldo total disponível (${formatarQuantidade(maxDisponivel)})">
                                Tudo
                            </button>
                        </div>
                    </div>
                    ${item.qtd_separada !== item.qtd_separada_orig ? `
                        <button type="button" class="btn btn-outline-secondary btn-sm ml-1 btn-desfazer-item" data-idx="${idx}" title="Restaurar valor original">
                            <i class="fas fa-undo"></i>
                        </button>
                    ` : ''}
                </div>
            `;

            acoesMobileHtml = `
                <div class="row no-gutters align-items-center">
                    <div class="col-12 mb-1">
                        <div class="input-group input-group-sm">
                            <div class="input-group-prepend">
                                <span class="input-group-text bg-light font-weight-bold" style="font-size: 0.8rem;">Qtd Separação</span>
                            </div>
                            <input type="number" class="form-control text-center font-weight-bold input-qtd-separar" 
                                   min="0" max="${maxDisponivel}" step="any" inputmode="decimal" value="${item.qtd_separada}" 
                                   data-idx="${idx}" placeholder="0">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-success btn-separar-tudo-item" data-idx="${idx}" title="Separar saldo total">
                                    Tudo
                                </button>
                            </div>
                        </div>
                    </div>
                    ${item.qtd_separada !== item.qtd_separada_orig ? `
                        <div class="col-12 text-right">
                            <button type="button" class="btn btn-outline-secondary btn-xs btn-desfazer-item" data-idx="${idx}">
                                <i class="fas fa-undo mr-1"></i>Restaurar inicial
                            </button>
                        </div>
                    ` : ''}
                </div>
            `;
        }

        // Linha para a Tabela Desktop
        let tr = `
            <tr class="${rowClass} sep-item-container" data-idx="${idx}">
                <td class="font-weight-bold text-center">${item.codigo_produto}</td>
                <td>
                    <div class="font-weight-bold">${item.descricao}</div>
                </td>
                <td class="text-center font-weight-bold">${formatarQuantidade(qtdTotal)}</td>
                <td class="text-center">${badgeSep}</td>
                <td class="text-center">${badgeFat}</td>
                <td class="text-center">${acoesDesktopHtml}</td>
            </tr>
        `;
        tbody.append(tr);

        // Card para Dispositivos Móveis
        let card = `
            <div class="sep-card-item ${cardClass} sep-item-container" data-idx="${idx}">
                <div class="sep-card-header">
                    <div class="font-weight-bold text-dark text-break" style="font-size: 0.95rem; line-height: 1.3;">
                        ${item.descricao}
                    </div>
                    <span class="badge badge-dark px-2 py-1 flex-shrink-0">Cód: ${item.codigo_produto}</span>
                </div>
                <div class="sep-card-body">
                    <div class="row no-gutters">
                        <div class="col-4 pr-1">
                            <div class="sep-metric-box">
                                <div class="sep-metric-title">Total</div>
                                <div class="sep-metric-value text-dark">${formatarQuantidade(qtdTotal)}</div>
                            </div>
                        </div>
                        <div class="col-4 px-1">
                            <div class="sep-metric-box">
                                <div class="sep-metric-title">Separado</div>
                                <div class="sep-metric-value ${isFaturado ? 'text-secondary' : (qtdSep >= maxDisponivel && maxDisponivel > 0 ? 'text-success' : (qtdSep > 0 ? 'text-warning' : 'text-secondary'))}">
                                    ${formatarQuantidade(qtdSep)}
                                </div>
                            </div>
                        </div>
                        <div class="col-4 pl-1">
                            <div class="sep-metric-box ${isFaturado ? 'border-info' : ''}">
                                <div class="sep-metric-title ${isFaturado ? 'text-info font-weight-bold' : ''}">Faturado</div>
                                <div class="sep-metric-value ${isFaturado ? 'text-info font-weight-bold' : 'text-muted'}">${formatarQuantidade(qtdFat)}</div>
                            </div>
                        </div>
                    </div>

                    <div class="sep-progress-wrapper mt-2 mb-1">
                        <div class="sep-progress-bar ${progressBg}" style="width: ${percentual}%;"></div>
                    </div>
                    <div class="d-flex justify-content-between small text-muted">
                        <span>Progresso Geral: <strong>${percentual}%</strong></span>
                        <span>${isFaturado ? '<strong class="text-info"><i class="fas fa-lock mr-1"></i>Faturado</strong>' : (qtdRestante > 0 ? 'Disponível: <strong class="text-primary">' + formatarQuantidade(qtdRestante) + '</strong>' : '<strong class="text-success">Concluído</strong>')}</span>
                    </div>

                    <div class="sep-card-actions">
                        ${acoesMobileHtml}
                    </div>
                </div>
            </div>
        `;
        cardsContainer.append(card);
    });

    let resumoHtml = `Total: <strong>${totalItens}</strong> produto(s)`;
    if (totalFaturados > 0) {
        resumoHtml += ` | <span class="text-info"><i class="fas fa-file-invoice mr-1"></i>Faturados: <strong>${totalFaturados}</strong></span>`;
    }
    resumoHtml += ` | <span class="text-success">Completo: <strong>${totalCompletos}</strong></span>`;
    resumoHtml += ` | <span class="text-warning">Parcial: <strong>${totalParciais}</strong></span>`;
    resumoHtml += ` | <span class="text-secondary">Pendente: <strong>${totalPendentes}</strong></span>`;
    $("#sep_resumo_itens").html(resumoHtml);
}

// Sincronização em tempo real ao digitar a quantidade a separar no input
$(document).on("input change keyup paste", ".input-qtd-separar", function () {
    let idx = parseInt($(this).attr("data-idx"));
    if (isNaN(idx)) return;
    let item = produtosSeparacao[idx];
    if (!item) return;

    let rawVal = $(this).val();
    let val = parseFloat(rawVal);
    if (isNaN(val) || val < 0) {
        val = 0;
    }

    let maxDisponivel = item.qtd_disponivel_endereco !== undefined ? item.qtd_disponivel_endereco : item.quantidade;
    if (val > maxDisponivel) {
        val = maxDisponivel;
        $(this).val(val);
    }

    item.qtd_separada = val;

    // Sincroniza inputs correspondentes (desktop e mobile)
    $(`.input-qtd-separar[data-idx="${idx}"]`).not(this).val(rawVal === "" ? "" : val);
});

// Suporte ao Enter no input de separação
$(document).on("keypress", ".input-qtd-separar", function (e) {
    if (e.which === 13) {
        $(this).blur();
    }
});

// Separar tudo de um item específico (respeitando o saldo disponível para o endereço)
$(document).on("click", ".btn-separar-tudo-item", function () {
    let idx = $(this).data("idx");
    let item = produtosSeparacao[idx];
    if (!item || item.qtd_faturada > 0) return;

    let maxDisponivel = item.qtd_disponivel_endereco !== undefined ? item.qtd_disponivel_endereco : item.quantidade;
    item.qtd_separada = maxDisponivel;
    $(`.input-qtd-separar[data-idx="${idx}"]`).val(maxDisponivel);
    renderizarTabelaSeparacao();
});

// Desfazer separação de um item específico para o valor original
$(document).on("click", ".btn-desfazer-item", function () {
    let idx = $(this).data("idx");
    let item = produtosSeparacao[idx];
    if (!item) return;

    item.qtd_separada = item.qtd_separada_orig;
    $(`.input-qtd-separar[data-idx="${idx}"]`).val(item.qtd_separada);
    renderizarTabelaSeparacao();
});

// Separar tudo (Geral) - Preenche todos com o saldo disponível para este endereço
$(document).on("click", "#btnSepTudoGeral", function () {
    if (produtosSeparacao.length === 0) return;

    let alterados = 0;
    let ignoradosFaturados = 0;

    produtosSeparacao.forEach((item) => {
        if (item.qtd_faturada > 0) {
            ignoradosFaturados++;
            return;
        }
        let maxDisponivel = item.qtd_disponivel_endereco !== undefined ? item.qtd_disponivel_endereco : item.quantidade;
        if (item.qtd_separada < maxDisponivel) {
            item.qtd_separada = maxDisponivel;
            alterados++;
        }
    });

    renderizarTabelaSeparacao();

    if (alterados > 0) {
        if (ignoradosFaturados > 0) {
            toastr["success"](`Produtos pendentes preenchidos com o saldo máximo (${ignoradosFaturados} faturado(s) mantidos).`, "Separar Todos");
        } else {
            toastr["success"]("Todos os produtos foram preenchidos com o saldo máximo disponível para este endereço.", "Separar Todos");
        }
    } else {
        if (ignoradosFaturados > 0) {
            toastr["info"]("Todos os produtos pendentes já estão faturados ou totalmente separados.", "Aviso");
        } else {
            toastr["info"]("Todos os produtos já estão totalmente preenchidos para este endereço.", "Aviso");
        }
    }
});

// Restaurar todos para o original
$(document).on("click", "#btnRestaurarOriginal", function () {
    if (produtosSeparacao.length === 0) return;

    produtosSeparacao.forEach((item) => {
        item.qtd_separada = item.qtd_separada_orig;
    });

    renderizarTabelaSeparacao();
    toastr["info"]("Todas as quantidades foram restauradas para os valores salvos deste endereço.", "Restaurado");
});

// Confirmar separação (gravação real em movimento_pro_orca e atualização de pro_orca)
$(document).on("click", "#btnSalvarSeparacao", function () {
    if (produtosSeparacao.length === 0) {
        Swal.fire({
            title: "Atenção",
            text: "Não há produtos no pedido para separar.",
            icon: "warning"
        });
        return;
    }

    let pedidoId = $("#modalSepProdutos").data("pedido-id");
    if (!pedidoId) {
        Swal.fire({
            title: "Erro",
            text: "Identificador do pedido não encontrado.",
            icon: "error"
        });
        return;
    }

    let e = enderecoSelecionadoSeparacao || enderecosClienteSeparacao[0];
    let isPadrao = (!e || e.id === "padrao" || e.tipo === "PADRAO");
    let contatoId = isPadrao ? "" : String(e.codigo || e.sequencia || "");

    // Captura com prioridade máxima o valor digitado diretamente em cada input visível no DOM
    let itensPayload = produtosSeparacao.map((p, idx) => {
        let qtdFinal = p.qtd_separada;

        let inputs = $(`.input-qtd-separar[data-idx="${idx}"]`);
        inputs.each(function () {
            let valStr = $(this).val();
            if (valStr !== "" && valStr !== null && valStr !== undefined) {
                let n = parseFloat(valStr);
                if (!isNaN(n)) {
                    // Dá preferência ao input visível ou que possua valor preenchido
                    if ($(this).is(":visible") || n > 0) {
                        qtdFinal = n;
                    }
                }
            }
        });

        let maxPermitido = p.qtd_disponivel_endereco !== undefined ? p.qtd_disponivel_endereco : p.quantidade;
        qtdFinal = Math.max(0, Math.min(maxPermitido, qtdFinal));
        p.qtd_separada = qtdFinal;

        return {
            pro_orca_id: p.codigo_item,
            sequencia_pro_orca: p.sequencia_pro_orca || (idx + 1),
            qtde_separada: qtdFinal
        };
    });

    let btn = $("#btnSalvarSeparacao");
    let textoOriginal = btn.html();
    btn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Gravando Separação...');

    let payload = {
        orcamento_id: pedidoId,
        contato_id: contatoId,
        itens: itensPayload
    };

    api_post("/movimento_pro_orca/separacao", JSON.stringify(payload))
        .then((resp) => {
            // Suprime qualquer toastr existente
            if (typeof toastr !== "undefined") {
                toastr.clear();
            }

            // Recarrega o grid principal da listagem de vendas se existir
            if (typeof table !== "undefined" && table.ajax) {
                table.ajax.reload(null, false);
            }

            let endTitulo = e ? e.titulo : "Endereço Principal";
            let $modal = $("#modalSepProdutos");

            function mostrarSucesso() {
                Swal.fire({
                    title: "Separação Confirmada!",
                    html: `
                        <p class="mb-2">Separação gravada com sucesso!</p>
                        <div class="text-left mt-3 p-2 bg-light rounded border">
                            <div>• <strong>Endereço:</strong> ${endTitulo}</div>
                            <div>• <strong>Sequência:</strong> ${resp.sequencia || 1}</div>
                            <div>• <strong>Itens gravados:</strong> ${itensPayload.length}</div>
                        </div>
                    `,
                    icon: "success",
                    confirmButtonText: "Ok"
                });
            }

            // Fecha o modal antes de exibir o alerta de sucesso
            if ($modal.hasClass("show")) {
                $modal.one("hidden.bs.modal", function () {
                    mostrarSucesso();
                });
                $modal.modal("hide");
            } else {
                $modal.modal("hide");
                mostrarSucesso();
            }
        })
        .catch((err) => {
            console.error("Erro ao salvar separação:", err);
            Swal.fire({
                title: "Erro ao Gravar Separação",
                text: err.message || "Ocorreu um erro ao salvar o movimento de separação no banco de dados.",
                icon: "error"
            });
        })
        .finally(() => {
            btn.prop("disabled", false).html(textoOriginal);
        });
});

// Recarrega todos os dados de separação e lista de espera do pedido
function recarregarDadosSeparacaoSales(pedidoId) {
    let e = enderecoSelecionadoSeparacao || enderecosClienteSeparacao[0];
    let promessas = [
        api_get("/pedido/" + pedidoId, {}).catch(() => null),
        api_get("/movimento_pro_orca?orcamento_id=" + pedidoId, {}).catch(() => []),
        api_get("/movimento_pro_orca/wait-list?orcamento_id=" + pedidoId, {}).catch(() => [])
    ];

    return Promise.all(promessas).then(([respPedido, movs, waitResp]) => {
        let todosMovs = Array.isArray(movs) ? movs : [];
        if (exigeLiberacaoSeparacao) {
            movimentosSeparacao = todosMovs.filter(m => m.liberado === 'S');
            waitListSeparacao = (Array.isArray(waitResp) && waitResp.length > 0) ? waitResp : todosMovs.filter(m => m.liberado === 'N');
        } else {
            movimentosSeparacao = todosMovs;
            waitListSeparacao = [];
        }

        if (respPedido && respPedido.produtos) {
            respPedido.produtos.forEach(p => {
                let found = produtosSeparacao.find(item => item.codigo_item === p.codigo);
                if (found) {
                    let rawQtdFat = p.qtd_faturada !== undefined && p.qtd_faturada !== null ? p.qtd_faturada : 
                                    (p.QTDE_FATURADA !== undefined && p.QTDE_FATURADA !== null ? p.QTDE_FATURADA : 0);
                    found.qtd_faturada = parseFloat(rawQtdFat) || 0;
                }
            });
        }

        aplicarEnderecoNaSeparacao(e);
        if (typeof table !== "undefined" && table.ajax) {
            table.ajax.reload(null, false);
        }
    });
}

// Botão "Separar" (quando exige liberação) - Abre o modal para informar a quantidade a solicitar
$(document).on("click", ".btn-separar-sales", function () {
    let idx = parseInt($(this).data("idx"), 10);
    let item = produtosSeparacao[idx];
    if (!item) return;

    let qtdSep = item.qtd_separada || 0;
    let qtdEspera = item.qtd_em_espera || 0;
    let maxDisponivel = item.qtd_disponivel_endereco !== undefined ? item.qtd_disponivel_endereco : item.quantidade;
    let saldoDisponivel = Math.max(0, +(maxDisponivel - qtdSep - qtdEspera).toFixed(4));

    if (saldoDisponivel <= 0) {
        Swal.fire({
            title: "Atenção",
            text: "Não há saldo disponível para solicitar separação deste produto.",
            icon: "warning"
        });
        return;
    }

    $("#modalSepIdx").val(idx);
    $("#modalSepProOrcaId").val(item.codigo_item);
    $("#modalSepProdutoId").val(item.codigo_produto);
    $("#modalSepSequenciaProOrca").val(item.sequencia_pro_orca || (idx + 1));
    $("#modalSepMaxQuantidade").val(saldoDisponivel);
    $("#modalSepDescricao").val(`${item.codigo_produto} - ${item.descricao}`);
    $("#modalSepQtdDisponivel").val(formatarQuantidade(saldoDisponivel));
    $("#modalSepQtdJaSeparada").val(formatarQuantidade(qtdSep));
    $("#modalSepQtdEmEspera").val(formatarQuantidade(qtdEspera));
    $("#modalSepQtdSolicitar").val(saldoDisponivel).attr("max", saldoDisponivel);

    $("#modalQuantidadeSepararSales").modal("show");
});

// Confirmar Solicitação de Separação (adiciona na wait-list)
$(document).on("click", "#btnConfirmarSolicitacaoSeparacao", function () {
    let pedidoId = $("#modalSepProdutos").data("pedido-id");
    let proOrcaId = $("#modalSepProOrcaId").val();
    let produtoId = $("#modalSepProdutoId").val();
    let seqProOrca = $("#modalSepSequenciaProOrca").val();
    let maxDisponivel = parseFloat($("#modalSepMaxQuantidade").val()) || 0;
    let qtdSolicitar = parseFloat($("#modalSepQtdSolicitar").val()) || 0;

    if (isNaN(qtdSolicitar) || qtdSolicitar <= 0) {
        Swal.fire({
            title: "Atenção",
            text: "Informe uma quantidade válida maior que zero.",
            icon: "warning"
        });
        return;
    }

    if (qtdSolicitar > maxDisponivel) {
        Swal.fire({
            title: "Atenção",
            text: `A quantidade solicitada (${qtdSolicitar}) não pode ser maior que o saldo disponível (${maxDisponivel}).`,
            icon: "warning"
        });
        return;
    }

    let e = enderecoSelecionadoSeparacao || enderecosClienteSeparacao[0];
    let isPadrao = (!e || e.id === "padrao" || e.tipo === "PADRAO");
    let contatoId = isPadrao ? "" : String(e.codigo || e.sequencia || "");

    let btn = $(this);
    let originalHtml = btn.html();
    btn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Enviando...');

    let payload = {
        orcamento_id: pedidoId,
        pro_orca_id: proOrcaId,
        sequencia_pro_orca: seqProOrca,
        produto_id: produtoId,
        contato_id: contatoId,
        quantidade_separar: qtdSolicitar
    };

    api_post("/movimento_pro_orca/wait-list", JSON.stringify(payload))
        .then(() => {
            $("#modalQuantidadeSepararSales").modal("hide");
            toastr["success"](`Solicitação de separação de ${formatarQuantidade(qtdSolicitar)} un. registrada! Aguardando liberação.`, "Sucesso");
            return recarregarDadosSeparacaoSales(pedidoId);
        })
        .catch((err) => {
            console.error("Erro ao solicitar separação:", err);
            Swal.fire({
                title: "Erro",
                text: err.message || "Erro ao registrar solicitação de separação.",
                icon: "error"
            });
        })
        .finally(() => {
            btn.prop("disabled", false).html(originalHtml);
        });
});

// Botão "Liberar" (quando exige liberação) - Lista separações pendentes e confirma liberação
$(document).on("click", ".btn-liberar-sales", function () {
    let idx = parseInt($(this).data("idx"), 10);
    let item = produtosSeparacao[idx];
    if (!item) return;

    let pedidoId = $("#modalSepProdutos").data("pedido-id");
    let e = enderecoSelecionadoSeparacao || enderecosClienteSeparacao[0];
    let isPadrao = (!e || e.id === "padrao" || e.tipo === "PADRAO");
    let contatoId = isPadrao ? "" : String(e.codigo || e.sequencia || "");

    let url = `/movimento_pro_orca/wait-list?orcamento_id=${pedidoId}&pro_orca_id=${item.codigo_item}`;
    if (contatoId) {
        url += `&contato_id=${contatoId}`;
    }

    api_get(url, {})
        .then((resp) => {
            if (!resp || !Array.isArray(resp) || resp.length === 0) {
                Swal.fire({
                    title: "Info",
                    text: "Não há separações pendentes de liberação para este produto.",
                    icon: "info"
                });
                return;
            }

            if (resp.length === 1) {
                let waitItem = resp[0];
                let nomeUsuario = (waitItem.usuario && waitItem.usuario.nome) ? waitItem.usuario.nome : "Desconhecido";
                let qtd = formatarQuantidade(waitItem.quantidade_separar);

                Swal.fire({
                    title: "Confirmar Liberação",
                    html: `Deseja liberar a separação de <b>${qtd}</b> unidades solicitada por <b>${nomeUsuario}</b>?`,
                    icon: "question",
                    showCancelButton: true,
                    confirmButtonText: "Sim, liberar!",
                    cancelButtonText: "Cancelar"
                }).then((res) => {
                    if (res.isConfirmed) {
                        executarLiberacaoSeparacaoSales([waitItem.id], pedidoId);
                    }
                });
            } else {
                let html = '<div class="text-left"><p>Selecione as separações que deseja liberar:</p>';
                resp.forEach(w => {
                    let nomeUsuario = (w.usuario && w.usuario.nome) ? w.usuario.nome : "Desconhecido";
                    let dataFmt = w.data_criacao ? moment(w.data_criacao).format("DD/MM/YYYY HH:mm") : "-";
                    let qtd = formatarQuantidade(w.quantidade_separar);
                    html += `
                        <div class="form-check mb-2">
                            <input class="form-check-input check-liberar-sales" type="checkbox" value="${w.id}" id="check_wait_${w.id}" checked>
                            <label class="form-check-label" for="check_wait_${w.id}">
                                <b>${qtd} un.</b> - ${nomeUsuario} (${dataFmt})
                            </label>
                        </div>
                    `;
                });
                html += '</div>';

                Swal.fire({
                    title: "Liberar Separações",
                    html: html,
                    icon: "info",
                    showCancelButton: true,
                    confirmButtonText: "Liberar Selecionados",
                    cancelButtonText: "Fechar",
                    preConfirm: () => {
                        const selected = [];
                        $(".check-liberar-sales:checked").each(function () {
                            selected.push(parseInt($(this).val(), 10));
                        });
                        if (selected.length === 0) {
                            Swal.showValidationMessage("Selecione ao menos um item para liberar");
                        }
                        return selected;
                    }
                }).then((res) => {
                    if (res.isConfirmed && res.value) {
                        executarLiberacaoSeparacaoSales(res.value, pedidoId);
                    }
                });
            }
        })
        .catch((err) => {
            console.error("Erro ao buscar itens para liberação:", err);
            Swal.fire({
                title: "Erro",
                text: "Não foi possível carregar as separações pendentes.",
                icon: "error"
            });
        });
});

function executarLiberacaoSeparacaoSales(ids, pedidoId) {
    Swal.fire({
        title: "Liberando...",
        text: "Gravando a liberação de separação...",
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    api_post("/movimento_pro_orca/release", JSON.stringify({ ids: ids, orcamento_id: pedidoId }))
        .then((res) => {
            Swal.fire({
                title: "Sucesso!",
                text: res.message || "Separação liberada com sucesso!",
                icon: "success"
            });
            return recarregarDadosSeparacaoSales(pedidoId);
        })
        .catch((err) => {
            console.error("Erro ao executar liberação:", err);
            Swal.fire({
                title: "Erro",
                text: err.message || "Erro ao processar liberação.",
                icon: "error"
            });
        });
}

// --- Modal de Cadastro de Novo Endereço (cli_cont) ---

// Abrir modal de novo endereço
$(document).on("click", "#btnNovoEnderecoSep", function () {
    let cliente = clienteAtualSeparacao;
    let clienteId = cliente ? (cliente.codigo || cliente.id) : $("#modalSepProdutos").data("cliente-id");

    if (!clienteId) {
        Swal.fire({
            title: "Atenção",
            text: "Não foi possível identificar o cliente do pedido.",
            icon: "warning"
        });
        return;
    }

    // Preenche informações do cliente no modal
    $("#cli_cont_cliente_id").val(clienteId);
    $("#cli_cont_cliente_nome_info").text(cliente ? `${cliente.codigo} - ${cliente.nome}` : `#${clienteId}`);

    // Limpa os campos do formulário
    let formEl = document.getElementById("formNovoEnderecoCliente");
    if (formEl) formEl.reset();

    $("#cli_cont_cliente_id").val(clienteId);
    $("#cli_cont_sequencia").val("0");
    $("#cli_cont_sincronizado").val("0");
    $("#cli_cont_pais").val("1058");
    $("#cli_cont_ativo").val("S");
    $("#cli_cont_cep_help").html("Digite o CEP para buscar o endereço automaticamente.");

    // Preenche telefone e celular com os dados vindos do cadastro do cliente
    let telCliente = (cliente && (cliente.telefone || cliente.TELEFONE_COM || cliente.telefone_com || "")) || "";
    let celCliente = (cliente && (cliente.celular || cliente.CELULAR || cliente.telefone || "")) || "";
    $("#cli_cont_telefone").val(telCliente);
    $("#cli_cont_celular").val(celCliente);

    // Remove classes de validação
    $("#formNovoEnderecoCliente .is-invalid").removeClass("is-invalid");

    // Aplica máscaras aos campos se inputmask estiver disponível
    try {
        if ($.fn.inputmask) {
            $("#cli_cont_cep").inputmask("99999-999");
            $("#cli_cont_telefone").inputmask({ mask: ["(99) 9999-9999", "(99) 99999-9999"] });
            $("#cli_cont_celular").inputmask({ mask: ["(99) 9999-9999", "(99) 99999-9999"] });
            $("#cli_cont_fax").inputmask({ mask: ["(99) 9999-9999", "(99) 99999-9999"] });
        }
    } catch (e) {
        console.warn("Inputmask no modal de novo endereço:", e);
    }

    // Fecha o modal de separação e abre o de novo endereço assim que a animação concluir
    $("#modalSepProdutos").one("hidden.bs.modal", function () {
        $("#modalNovoEnderecoCliente").modal("show");
    });
    $("#modalSepProdutos").modal("hide");
});

// Fechamento e reabertura do modal de separação ao cancelar/fechar
$(document).on("click", "#btnFecharNovoEnderecoHeader, #btnCancelarNovoEndereco", function () {
    $("#modalNovoEnderecoCliente").one("hidden.bs.modal", function () {
        $("#modalSepProdutos").modal("show");
    });
    $("#modalNovoEnderecoCliente").modal("hide");
});

// Busca de CEP automática
function buscarCepNovoEndereco(cep) {
    let cepLimpo = (cep || "").replace(/\D/g, "");
    if (cepLimpo.length !== 8) {
        return;
    }

    $("#iconBuscarCep").addClass("d-none");
    $("#iconBuscarCepLoading").removeClass("d-none");
    $("#cli_cont_cep_help").html('<i class="fas fa-spinner fa-spin mr-1 text-primary"></i> Consultando CEP no ViaCEP...');

    fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`)
        .then((res) => res.json())
        .then((data) => {
            if (data.erro) {
                $("#cli_cont_cep_help").html('<span class="text-danger"><i class="fas fa-times-circle mr-1"></i> CEP não encontrado. Preencha manualmente.</span>');
                toastr["warning"]("CEP não encontrado no ViaCEP. Por favor preencha os dados manualmente.", "Atenção");
                return;
            }

            $("#cli_cont_endereco").val(data.logradouro || "");
            $("#cli_cont_bairro").val(data.bairro || "");
            $("#cli_cont_cidade").val(data.localidade || "");
            $("#cli_cont_estado").val(data.uf || "");
            $("#cli_cont_codigo_cidade_ibge").val(data.ibge || "");

            if (data.complemento && !$("#cli_cont_complemento").val()) {
                $("#cli_cont_complemento").val(data.complemento);
            }

            $("#cli_cont_cep_help").html('<span class="text-success"><i class="fas fa-check-circle mr-1"></i> Endereço preenchido automaticamente!</span>');
            toastr["success"]("Endereço preenchido automaticamente a partir do CEP.", "CEP Encontrado");

            setTimeout(() => {
                $("#cli_cont_numero").focus();
            }, 100);
        })
        .catch((err) => {
            console.error("Erro ao consultar CEP:", err);
            $("#cli_cont_cep_help").html('<span class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i> Falha na consulta automática. Preencha os campos.</span>');
        })
        .finally(() => {
            $("#iconBuscarCep").removeClass("d-none");
            $("#iconBuscarCepLoading").addClass("d-none");
        });
}

$(document).on("blur", "#cli_cont_cep", function () {
    buscarCepNovoEndereco($(this).val());
});

$(document).on("click", "#btnBuscarCepManual", function () {
    buscarCepNovoEndereco($("#cli_cont_cep").val());
});

$(document).on("input", "#cli_cont_cep", function () {
    let limpo = $(this).val().replace(/\D/g, "");
    if (limpo.length === 8) {
        buscarCepNovoEndereco($(this).val());
    }
});

// Salvar novo endereço (cli_cont) via API
$(document).on("click", "#btnSalvarNovoEndereco", function () {
    let form = $("#formNovoEnderecoCliente");
    form.find(".is-invalid").removeClass("is-invalid");

    let clienteId = $("#cli_cont_cliente_id").val();
    let nome = $("#cli_cont_nome").val().trim();
    let identificador = $("#cli_cont_identificador").val().trim();
    let cep = $("#cli_cont_cep").val().trim();
    let endereco = $("#cli_cont_endereco").val().trim();
    let numero = $("#cli_cont_numero").val().trim();
    let bairro = $("#cli_cont_bairro").val().trim();
    let cidade = $("#cli_cont_cidade").val().trim();
    let estado = $("#cli_cont_estado").val().trim().toUpperCase();

    let erros = [];

    if (!nome) {
        $("#cli_cont_nome").addClass("is-invalid");
        erros.push("Nome do Contato");
    }
    if (!cep) {
        $("#cli_cont_cep").addClass("is-invalid");
        erros.push("CEP");
    }
    if (!endereco) {
        $("#cli_cont_endereco").addClass("is-invalid");
        erros.push("Logradouro / Endereço");
    }
    if (!numero) {
        $("#cli_cont_numero").addClass("is-invalid");
        erros.push("Número");
    }
    if (!bairro) {
        $("#cli_cont_bairro").addClass("is-invalid");
        erros.push("Bairro");
    }
    if (!cidade) {
        $("#cli_cont_cidade").addClass("is-invalid");
        erros.push("Cidade");
    }
    if (!estado) {
        $("#cli_cont_estado").addClass("is-invalid");
        erros.push("UF (Estado)");
    }

    if (erros.length > 0) {
        Swal.fire({
            title: "Campos Obrigatórios",
            html: `Por favor, preencha os campos obrigatórios:<br><strong>${erros.join(", ")}</strong>`,
            icon: "warning"
        });
        return;
    }

    let payload = {
        cliente_id: clienteId,
        sequencia: $("#cli_cont_sequencia").val() || 0,
        nome: nome,
        identificador: identificador,
        setor: ($("#cli_cont_setor").val() || "").trim(),
        data_nasc: "1899-12-30",
        telefone: $("#cli_cont_telefone").val().trim(),
        ramal: $("#cli_cont_ramal").val().trim(),
        fax: $("#cli_cont_fax").val().trim(),
        celular: $("#cli_cont_celular").val().trim(),
        email: $("#cli_cont_email").val().trim(),
        email_endereco: $("#cli_cont_email_endereco").val().trim(),
        comprador: "N",
        receber_catalogo: "N",
        ativo: $("#cli_cont_ativo").val() || "S",
        sincronizado: 0,
        cep: cep,
        endereco: endereco,
        numero: numero,
        complemento: $("#cli_cont_complemento").val().trim(),
        bairro: bairro,
        cidade: cidade,
        estado: estado,
        pais: $("#cli_cont_pais").val().trim() || "1058",
        codigo_cidade_ibge: $("#cli_cont_codigo_cidade_ibge").val().trim() || 0,
        cno: null,
        cno_destacar_nfe: "N",
        cni: null,
        cni_destacar_nfe: "N",
        observacoes: $("#cli_cont_observacoes").val().trim()
    };

    let btn = $("#btnSalvarNovoEndereco");
    btn.prop("disabled", true);
    $("#iconSalvarEndereco").addClass("d-none");
    $("#iconSalvarEnderecoLoading").removeClass("d-none");

    api_post("/cliente_contato", JSON.stringify(payload))
        .then((novoContato) => {
            // Fecha o modal de cadastro e reabre o modal de separação com o endereço recém-criado
            $("#modalNovoEnderecoCliente").one("hidden.bs.modal", function () {
                $("#modalSepProdutos").modal("show");

                let enderecoPadrao = enderecosClienteSeparacao.find(e => e.id === "padrao") || {
                    id: "padrao",
                    tipo: "PADRAO",
                    titulo: "Endereço Principal (Cadastro do Cliente)",
                    endereco: "",
                    bairro: "",
                    cidade: "",
                    estado: "",
                    cep: ""
                };

                let novoId = "contato_" + novoContato.codigo;
                carregarEnderecosCliente(clienteId, enderecoPadrao, novoId);
            });
            $("#modalNovoEnderecoCliente").modal("hide");

            toastr["success"]("Endereço salvo e selecionado para a separação.", "Sucesso");
        })
        .catch((error) => {
            console.error("Erro ao salvar novo endereço:", error);
            Swal.fire({
                title: "Erro ao Cadastrar",
                text: error.message || "Ocorreu um erro ao salvar o novo endereço no banco de dados.",
                icon: "error"
            });
        })
        .finally(() => {
            btn.prop("disabled", false);
            $("#iconSalvarEndereco").removeClass("d-none");
            $("#iconSalvarEnderecoLoading").addClass("d-none");
        });
});

// Função para detectar dispositivos móveis
function isMobileDevice() {
    return (typeof window.orientation !== "undefined") || 
           (navigator.userAgent.indexOf('IEMobile') !== -1) ||
           (window.innerWidth <= 768);
}

// Função para renderizar cards
function renderCards(data, total, currentPage, pageLength) {
    const container = $('#cards-container');
    container.empty();
    
    data.forEach(item => {
        const card = `
            <div class="col-12 mb-3">
                <div class="card">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center" 
                         style="cursor: pointer;" 
                         data-id="${item[1]}">
                        <span>Pedido: ${item[1]}</span>
                        <span class="badge ${getBadgeClass(item[10])}">
                            ${item[10].replace(/<[^>]*>/g, '')}
                        </span>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Data:</strong> ${item[3]}</p>
                                <p class="mb-1"><strong>Cliente:</strong> ${item[4]}</p>
                                <p class="mb-1"><strong>Vendedor:</strong> ${item[5]}</p>
                            </div>
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Total:</strong> ${item[9]}</p>
                                <p class="mb-1"><strong>Status:</strong> ${item[11] ? item[11] : 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                    <div class="card-footer">
                            <div class="col-12 d-flex justify-content-between">
                                <a href="${base_url}/sales/details_view/${item[1]}" class="btn btn-primary btn-sm">
                                    <i class="fas fa-eye"></i> Ver
                                </a>
                                <div class="btn-group">
                                    <button type="button" class="btn btn-default btn-sm dropdown-toggle" data-toggle="dropdown" data-boundary="window">
                                        <i class="fas fa-cog"></i> Opções
                                    </button>
                                    <div class="dropdown-menu dropdown-menu-right">
                                        ${item[13] == 1 ? `<a class="dropdown-item" href="${base_url}/sales/details/${item[1]}"><i class="fas fa-edit"></i> Editar</a>` : ''}
                                        <a class="dropdown-item" href="/sales/tag/${item[1]}" target="_blank">
                                            <i class="fas fa-tag"></i> Etiqueta
                                        </a>
                                        <a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-target="#printModal" data-id="${item[1]}">
                                            <i class="fas fa-print"></i> Imprimir
                                        </a>
                                        <a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-id="${item[1]}" data-target="#modalStatus">
                                            <i class="fas fa-exchange-alt"></i> Status
                                        </a>
                                        <a class="dropdown-item btn-sep-produtos" href="javascript:void(0);" data-toggle="modal" data-id="${item[1]}" data-target="#modalSepProdutos">
                                            <i class="fas fa-boxes"></i> Sep. Produtos
                                        </a>
                                    </div>
                                </div>
                            </div>
                    </div>
                </div>
            </div>
        `;
        container.append(card);
    });
    
    // Adicionar evento de clique para abrir o box
    container.find('.card-header').on('click', function() {
        const pedidoId = $(this).data('id');
        Box(pedidoId);
    });
    
    // Renderizar paginação
    renderCardsPagination(total, currentPage, pageLength);
}

// Função para extrair classes CSS do badge da versão desktop
function getBadgeClass(desktopBadgeHtml) {
    // Extrair classes do HTML do badge desktop
    const classMatch = desktopBadgeHtml.match(/class="([^"]*)"/);
    if (classMatch && classMatch[1]) {
        const classes = classMatch[1].split(' ');
        // Encontrar a classe badge-* (badge-primary, badge-success, etc)
        const badgeClass = classes.find(cls => cls.startsWith('badge-'));
        return badgeClass ? badgeClass : 'badge-light';
    }
    return 'badge-light';
}

// Função para renderizar a paginação dos cards
function renderCardsPagination(total, currentPage, pageLength) {
    const totalPages = Math.ceil(total / pageLength);
    
    // Se não houver páginas, não renderizar paginação
    if (totalPages <= 1) {
        $('#cards-pagination').html('');
        return;
    }
    
    let paginationHtml = `
        <div id="mobile-pagination">
            <a href="#" class="paginate_button previous ${currentPage === 0 ? 'disabled' : ''}" data-page="${currentPage - 1}">
                <i class="fas fa-chevron-left"></i>
            </a>
    `;
    
    // Sempre mostrar a primeira página
    if (totalPages > 0) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === 0 ? 'current' : ''}" data-page="0">1</a>
        `;
    }
    
    // Calcular o range de páginas para mostrar
    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);
    
    // Ajustar para garantir que mostramos 5 páginas quando possível
    if (endPage - startPage < 4 && totalPages > 5) {
        if (currentPage < 3) {
            endPage = Math.min(4, totalPages - 1);
        } else if (currentPage > totalPages - 4) {
            startPage = Math.max(totalPages - 5, 1);
        }
    }
    
    // Mostrar reticências após a primeira página se necessário
    if (startPage > 1) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }
    
    // Mostrar páginas do meio
    for (let i = startPage; i <= endPage; i++) {
        if (i > 0 && i < totalPages - 1) {
            paginationHtml += `
                <a href="#" class="paginate_button ${i === currentPage ? 'current' : ''}" data-page="${i}">${i + 1}</a>
            `;
        }
    }
    
    // Mostrar reticências antes da última página se necessário
    if (endPage < totalPages - 2) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }
    
    // Sempre mostrar a última página se houver mais de uma página
    if (totalPages > 1) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === totalPages - 1 ? 'current' : ''}" data-page="${totalPages - 1}">${totalPages}</a>
        `;
    }
    
    paginationHtml += `
            <a href="#" class="paginate_button next ${currentPage >= totalPages - 1 ? 'disabled' : ''}" data-page="${currentPage + 1}">
                <i class="fas fa-chevron-right"></i>
            </a>
        </div>
    `;
    
    $('#cards-pagination').html(paginationHtml);
}


// Gerenciar eventos de paginação dos cards
$(document).on('click', '#mobile-pagination a.paginate_button:not(.disabled)', function(e) {
    e.preventDefault();
    e.stopPropagation(); // Impedir propagação do evento
    
    const page = parseInt($(this).data('page'));
    if (!isNaN(page) && page >= 0) {
        // Mudar para a página selecionada no DataTable
        dataTable.page(page).draw('page');
        
        // Scroll suave para o topo dos cards
        $('html, body').animate({
            scrollTop: $('#cards-view').offset().top - 20
        }, 300);
    }
    
    return false;
});

$(document).ready(function () {
  // Verificar se é dispositivo móvel
    const mobileView = isMobileDevice();
    
    if (mobileView) {
        // Esconder a visualização de tabela e mostrar cards
        $("#datatable-list-sales").addClass('d-none');
        $("#cards-view").removeClass('d-none');
        
        // Inicializar DataTable mas não mostrar
        $("#datatable-list-sales").html(datatable_html_sales());
        dataTable = datatable_sales();
        
        // Customizar o callback para também renderizar cards
        dataTable.on('draw', function() {
            const data = dataTable.rows({search: 'applied'}).data();
            const info = dataTable.page.info();
            
            renderCards(
                Array.from(data), 
                info.recordsTotal, 
                info.page, 
                info.length
            );
        });
    } else {
        // Visualização normal para desktop
        $("#datatable-list-sales").html(datatable_html_sales());
        dataTable = datatable_sales();
    }
  filters(dataTable, "/pedido/");

  $("#datatable-sales tbody").on("click", "tr td:nth-child(5)", function () {
    let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
    Box(codigo);
  });

  BoxStart();
  $("#box_tabela").on("change", () => {
    BoxTabelas();
  });

  $(".content-wrapper").append(datatable_html_status(true));

});

// Gerenciar eventos de paginação dos cards
$(document).on('click', '#cards-pagination .page-link', function(e) {
    e.preventDefault();
    const page = $(this).data('page');
    dataTable.page(page).draw('page');
});

// Atualizar a visualização quando a janela for redimensionada
$(window).on('resize', function() {
    const isMobileNow = isMobileDevice();
    const currentlyMobile = !$("#cards-view").hasClass('d-none');
    
    if (isMobileNow !== currentlyMobile) {
        location.reload();
    }
});
