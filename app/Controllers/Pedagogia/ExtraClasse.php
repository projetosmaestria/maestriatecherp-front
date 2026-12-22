<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;

/**
 * Pedagogia > Atividade extra classe (463 do desktop): pauta de chamada em branco e certificados (PDF), como em
 * u_consultaextraclasse. As listagens e os formulários ficam em Cadastros (extra_classes e extra_matriculas).
 * API: GET /extra_classe/:id/pauta e GET /extra_classe_matricula/certificados/:ids (463.07).
 *
 * Rotas: pedagogia/extra_classe/pauta/:id e pedagogia/extra_classe/certificados/:ids (separados por hífen, até 10).
 */
class ExtraClasse extends BaseController
{
    protected $curl;

    private const LIMITE = 10;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission('463.07')) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao('463.07'));
        return redirect()->to(url_anterior() ?: base_url('modulos'));
    }

    /** GET na API; devolve [dados, null] ou [null, resposta de erro pronta]. */
    private function consultarApi(string $rota)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 200 && $dados !== null) {
            return [$dados, null];
        }
        $status = in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502;
        $texto = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório agora. Volte e tente novamente.'));
        return [null, $this->response->setStatusCode($status)->setBody($texto)];
    }

    private function rodape(string $titulo): string
    {
        return $titulo . ' · emitida em ' . date('d/m/Y H:i') . ' por ' . (session()->get('user_data')['nome'] ?? '');
    }

    /** Pauta em branco: matrículas ativas e as datas das aulas, para marcar a presença à mão. */
    public function pauta($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        [$dados, $erro] = $this->consultarApi('extra_classe/' . (int) $id . '/pauta');
        if ($erro) {
            return $erro;
        }
        $exportacao = new Exportacao($this->curl);
        $empresa = (int) ($dados->empresa->codigo ?? 0);
        $html = view('pedagogia/extra_classe/pdf_pauta', ['p' => $dados, 'logo' => $empresa ? $exportacao->logoDaEmpresa($empresa) : null]);
        return $exportacao->pdfHtml('pauta-atividade-' . (int) $id, $html, 'landscape', $this->rodape('Pauta de chamada'));
    }

    /** Certificados de participação, uma página por matrícula. */
    public function certificados($ids = '')
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $codigos = array_values(array_unique(array_filter(array_map('intval', explode('-', (string) $ids)))));
        if (!$codigos || count($codigos) > self::LIMITE) {
            return $this->response->setStatusCode(422)->setBody($codigos ? 'Até ' . self::LIMITE . ' certificados por vez. Volte, desmarque algumas matrículas e imprima em partes.' : 'Escolha a matrícula para emitir o certificado.');
        }
        [$dados, $erro] = $this->consultarApi('extra_classe_matricula/certificados/' . implode('-', $codigos));
        if ($erro) {
            return $erro;
        }
        $exportacao = new Exportacao($this->curl);
        $logos = [];
        foreach ($dados as $d) {
            $empresa = (int) ($d->empresa->codigo ?? 0);
            if ($empresa && !array_key_exists($empresa, $logos)) {
                $logos[$empresa] = $exportacao->logoDaEmpresa($empresa);
            }
        }
        $html = view('pedagogia/extra_classe/certificados', ['certificados' => $dados, 'logos' => $logos]);
        $nome = count($dados) === 1 ? 'certificado-matricula-' . $codigos[0] : 'certificados-' . date('Ymd-Hi');
        return $exportacao->pdfHtml($nome, $html, 'landscape', '', false);
    }
}
