<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\DocumentoPdf;

/**
 * Contábil e Escrita > Livro fiscal > Termos de abertura/encerramento (067.01). SAX desktop: CONTABIL/RelTermo.pas. O
 * texto é o modelo do tipo "Termo de abertura/encerramento do livro fiscal" em Parâmetros > Modelos de documentos; sem
 * modelo, a API usa o texto configurado no desktop (Configurar termo, 334) ou o texto padrão.
 */
class Fiscal_book_term extends BaseController
{
    private const PERMISSAO = '067.01';

    public function __construct()
    {
        helper(['url', 'Curl']);
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'accounting/fiscal_book_term') === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/fiscal_book_term/index', [
            'pagetitle' => 'Termo de abertura/encerramento',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/accounting/fiscal_book_term/index.js'],
        ]);
    }

    /**
     * O termo em PDF, aberto em outra aba.
     * GET accounting/fiscal_book_term/pdf?filial=&livro=E|S&tipo=A|E&numero=&folhas=&modelo=&data=&documento=
     */
    public function pdf()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], aviso_permissao(self::PERMISSAO))));
        }
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $query = array_filter([
            'filial' => $g('filial'),
            'livro' => $g('livro'),
            'tipo' => $g('tipo'),
            'numero' => $g('numero'),
            'folhas' => $g('folhas'),
            'modelo' => mb_substr($g('modelo'), 0, 20),
            'data' => $g('data'),
            'documento' => ctype_digit($g('documento')) ? $g('documento') : '',
        ], fn($v) => $v !== '');

        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'contabil_livro_fiscal/termo', ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $doc = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status !== 200 || empty($doc->html)) {
            $mensagem = in_array($status, [403, 404, 422], true) && !empty($doc->message)
                ? strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $doc->message))
                : 'Não foi possível gerar o termo agora. Volte e tente novamente.';
            return $this->response->setStatusCode(in_array($status, [403, 404, 422], true) ? $status : 502)->setBody($mensagem);
        }
        $nome = preg_replace('/[^a-z0-9-]+/', '-', strtolower((string) ($doc->nome_arquivo ?? 'termo-livro-fiscal')));
        return $this->response
            ->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $nome . '.pdf"')
            ->setBody(DocumentoPdf::gerar($doc->html, $doc->orientacao ?? 'retrato'));
    }
}
