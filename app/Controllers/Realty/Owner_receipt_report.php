<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\ReciboProprietario;

/**
 * Imobiliária > Recibos > Relatório recibo do proprietário (SAX desktop: IMOBILIARIA/forms_relatorio/u_relRepasseAlugueis.pas,
 * TFRM_RelRepasseAlugueis, com relatorioReciboProprietario.fr3): o recibo de uma ordem de repasse, de um proprietário ou de
 * todos, em PDF ou por e-mail. Página única (não é listagem): a busca da ordem e os proprietários vêm da API
 * (/recibo_proprietario/ordens e /recibo_proprietario/ordem/:ordem/*), que confere a permissão e as empresas liberadas
 * (pela empresa da ordem). O PDF e o envio são os mesmos das Ordens de repasse (App\Libraries\ReciboProprietario).
 * Permissão única da tela: 457.01 (o desktop não conferia permissão nesta tela). "Gerar NF" fica desabilitado no desktop
 * e não existe aqui.
 */
class Owner_receipt_report extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Relatórios > 457 - Gerenciais
    private const PERMISSAO = '457.01';
    private const TELA = 'realty/owner_receipt_report';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Relatório recibo do proprietário',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    /** Página. Aceita ?ordem=&proprietario= para abrir já preenchida. */
    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/realty/owner_receipt_report/index.js';
        $this->context['ordem'] = max(0, (int) $this->request->getGet('ordem'));
        $this->context['proprietario'] = max(0, (int) $this->request->getGet('proprietario'));
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('realty/owner_receipt_report/index', $this->context);
    }

    /**
     * PDF dos recibos da ordem (um por proprietário do filtro); com a ordem faturada grava a emissão, como o desktop.
     * GET realty/owner_receipt_report/recibo/{ordem}?data_pagamento=AAAA-MM-DD&proprietario=&tipo_pessoa=0|1|2&data_faturamento=&referencia=
     */
    public function recibo($ordem)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return (new ReciboProprietario($this->curl, ReciboProprietario::rotasDoRelatorio((int) $ordem)))
            ->pdf(ReciboProprietario::parametros($this->request->getGet()));
    }

    /**
     * Envia o recibo por e-mail: um e-mail por proprietário do filtro, com o PDF dele anexo.
     * POST realty/owner_receipt_report/enviar/{ordem} (JSON): { proprietarios: [712] | vazio = todos, data_pagamento,
     *   tipo_pessoa, data_faturamento, referencia, modelo, mensagem, somente_montar }
     * Resposta: { enviados, falhas: [{ proprietario, nome, motivo }], resultados: [...], message }
     */
    public function enviar($ordem)
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO), 'permissao' => self::PERMISSAO]);
        }
        $corpo = $this->request->getJSON(true) ?: $this->request->getPost();
        [$status, $resposta] = (new ReciboProprietario($this->curl, ReciboProprietario::rotasDoRelatorio((int) $ordem)))->enviar((array) $corpo);
        return $this->response->setStatusCode($status)->setJSON($resposta);
    }
}
