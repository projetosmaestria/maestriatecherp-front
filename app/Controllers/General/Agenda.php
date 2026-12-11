<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\LinkPublico;

/**
 * Venda e Faturamento > Utilitários > Agenda (TfrmAgenda do desktop): o calendário dos compromissos por colaborador
 * ou departamento, com o cadastro do compromisso (envolvidos, lead, "relativo a" e lembrete). Os dados e as regras
 * ficam na API /agenda.
 *
 * Permissões (578 - Agenda - Vendas > Utilitários): 578.01 para a tela; 578.02 novo, 578.03 alterar, 578.04 excluir;
 * 578.05 ver a agenda de outros colaboradores; 578.06 o link de agendamento (configurar e responder os pedidos).
 *
 * O link de agendamento é configurado pela própria tela, direto na API (/agenda/link); aqui só se monta o endereço
 * público (agendar/<código opaco>, ver App\Controllers\AgendaPublica), que depende da chave LINK_PUBLICO_CHAVE do front.
 */
class Agenda extends BaseController
{
    private const PERMISSAO = '578.01';
    private const PERMISSAO_LINK = '578.06';

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/agenda/index', [
            'pagetitle' => 'Agenda',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', '/plugins/fullcalendar/main.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js', '/plugins/fullcalendar/main.min.js', '/plugins/fullcalendar/locales/pt-br.js'],
            'scripts_m' => ['/dist/js/general/agenda/index.js'],
        ]);
    }

    /** Endereço público do link de agendamento do usuário (o código vem da API, nunca do navegador). */
    public function linkEndereco()
    {
        foreach ([self::PERMISSAO, self::PERMISSAO_LINK] as $codigo) {
            if (!has_permission($codigo)) {
                return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao($codigo)]);
            }
        }
        if (!LinkPublico::configurado() || strlen((string) getenv('LINK_PUBLICO_CHAVE_FRONT')) < 32) {
            return $this->response->setStatusCode(503)->setJSON([
                'message' => 'O link de agendamento ainda não está configurado nesta instalação (LINK_PUBLICO_CHAVE e LINK_PUBLICO_CHAVE_FRONT no .env do Maestria ERP e da API). Fale com o suporte.',
            ]);
        }
        helper(['url', 'Curl']);
        $resposta = \Config\Services::curlrequest(curl_opts())->request('GET', 'agenda/link', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody(), true) ?: [];
        if ($resposta->getStatusCode() !== 200) {
            return $this->response->setStatusCode($resposta->getStatusCode() >= 400 ? $resposta->getStatusCode() : 502)
                ->setJSON(array_merge(['message' => 'Não foi possível consultar o link de agendamento.'], $dados));
        }
        if (empty($dados['codigo'])) {
            return $this->response->setJSON(['url' => '', 'ativo' => false]);
        }
        $codigo = LinkPublico::cifrar(empresa_cnpj(), (string) $dados['codigo'], null, LinkPublico::CONTEXTO_AGENDA);
        if ($codigo === null) {
            return $this->response->setStatusCode(500)->setJSON(['message' => 'Não foi possível montar o link (chave LINK_PUBLICO_CHAVE inválida).']);
        }
        return $this->response->setJSON(['url' => base_url('agendar/' . $codigo), 'ativo' => !empty($dados['ativo'])]);
    }
}
