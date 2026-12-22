<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;

/**
 * Pedagogia > Turmas > Transferências (1062 do Maestria ERP): "Termo aditivo de transferência ao contrato" (PDF), o mesmo
 * texto do desktop (frxRelTransferencia de u_dm_turma), com a empresa da turma de origem, o aluno, o contratante
 * (responsável financeiro do contrato ou, sem ele, o próprio aluno) e as turmas. Uma página por transferência, até 10
 * por vez (prévia, Mais ações, depois de transferir e as selecionadas na listagem). A listagem e o formulário ficam em
 * Cadastros (transferencias). API: GET /turma_transferencia/:id/termo (1062.05).
 *
 * Rota: pedagogia/transferencias/termo/:ids (códigos separados por hífen: a vírgula não passa na URL).
 */
class Transferencias extends BaseController
{
    protected $curl;

    private const LIMITE = 10;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function termo($ids = '')
    {
        if (!has_permission('1062.05')) {
            session()->setFlashdata('error_permissao', aviso_permissao('1062.05'));
            $anterior = url_anterior();
            return redirect()->to($anterior ?: base_url('pedagogia/cadastros/transferencias'));
        }
        $codigos = array_values(array_unique(array_filter(array_map('intval', preg_split('/[-,]/', (string) $ids)))));
        if (!$codigos) {
            return $this->response->setStatusCode(422)->setBody('Escolha a transferência para imprimir o termo.');
        }
        if (count($codigos) > self::LIMITE) {
            return $this->response->setStatusCode(422)->setBody('Até ' . self::LIMITE . ' termos por vez. Volte, desmarque algumas transferências e imprima em partes.');
        }
        $termos = [];
        foreach ($codigos as $codigo) {
            $resposta = $this->curl->request('GET', 'turma_transferencia/' . $codigo . '/termo', ['http_errors' => false]);
            $dados = json_decode((string) $resposta->getBody());
            if ($resposta->getStatusCode() !== 200 || $dados === null) {
                $status = in_array($resposta->getStatusCode(), [403, 404], true) ? $resposta->getStatusCode() : 502;
                return $this->response->setStatusCode($status)->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o termo agora. Volte e tente novamente.') . ' (transferência nº ' . $codigo . ')');
            }
            $termos[] = $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $logos = [];
        foreach ($termos as $t) {
            $empresa = (int) ($t->empresa->codigo ?? 0);
            if ($empresa && !array_key_exists($empresa, $logos)) {
                $logos[$empresa] = $exportacao->logoDaEmpresa($empresa);
            }
        }
        $html = view('pedagogia/transferencias/termo', ['termos' => $termos, 'logos' => $logos]);
        $nome = count($termos) === 1 ? 'termo-transferencia-contrato-' . (int) $termos[0]->contrato : 'termos-transferencia-' . date('Ymd-Hi');
        return $exportacao->pdfHtml($nome, $html, 'portrait', 'Termo aditivo de transferência · emitido em ' . date('d/m/Y H:i') . ' por ' . (session()->get('user_data')['nome'] ?? ''));
    }
}
