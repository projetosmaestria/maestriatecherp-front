import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { etiquetasAoFaturar } from "../../helpers/etiquetas.js";

async function Transmitir(nota_id) {
  //var nota_id = ($('#nota_id').val()) ? $('#nota_id').val() : $(this).attr('id');

  $("#modal-transmitir").find('.overlay').removeClass('d-none');
  var body = {
      nota_fiscal_id: nota_id,
      xml: false,
      pdf: false,
      email: ($('#email_sim').prop('checked')) ? true : false,
  };
  api_requisicao("POST", "/faturamentos/transmitir", body)
      .then(async (resultado) => {
        // Sem a permissão 033.20 a API responde 403 com o caminho da liberação
        if (!resultado.ok) {
          $("#modal-transmitir").find('.overlay').addClass('d-none');
          $("#modal-transmitir").modal("hide");
          return avisarErroApi(resultado, "Não foi possível transmitir a NF-e");
        }
        const response = resultado.dados || {};
        if(response.erro) {
          toastr.error(response.mensagem);
        } else {
          toastr.success(`Nota de entrada #${nota_id} transmitida com sucesso!`, "Sucesso");
        }
        $("#modal-transmitir").find('.overlay').addClass('d-none');
        $("#transmitirButton").attr('disabled', true);
        const voltar = () => { window.location.href = `${base_url}/financial/billings`; };
        // "Imprimir etiquetas ao faturar" (Empresas > Parâmetros da empresa > Etiquetas): abre o PDF das etiquetas
        // da nota antes de voltar para a listagem (até a impressão direta na térmica, fase 2)
        if (!response.erro) {
          $("#modal-transmitir").modal("hide");
          const abriu = await etiquetasAoFaturar(nota_id, { aoFechar: voltar }).catch(() => false);
          if (abriu) return;
        }
        setTimeout(voltar, 2500);
  })
  .catch((error) => {
      toastr["error"]("Erro na comunicação com a API. Tente novamente.");
      $("#modal-transmitir").find('.overlay').addClass('d-none');
  });
};

export { Transmitir }
