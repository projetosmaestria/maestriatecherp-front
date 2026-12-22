<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Pedagogia > Pautas de chamada (1059 do Maestria ERP; desktop u_cadastropauta, u_cadastropautareposicao, relatórios de
 * pauta e de evasão): a tela da chamada de uma aula e os PDFs. A listagem das aulas fica em Cadastros (pautas).
 * API: /pauta (controllers/pedagogia/pauta_acoes.js).
 *
 * Rotas: pedagogia/pautas/chamada/:id (?alterar=1), pedagogia/pautas/relatorio/evasao, pedagogia/pautas/relatorio/pauta/:turma
 * e pedagogia/pautas/guia/:reposicao.
 */
class Pautas extends BaseController
{
    protected $curl;

    private const MARCAS = ['P' => 'Presente', 'F' => 'Falta', 'J' => 'Falta justificada', 'R' => 'Falta reposta'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    // Sem a permissão: aviso e volta para a listagem (se puder consultar) ou para a tela anterior
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== '1059.01' && has_permission('1059.01')) {
            return redirect()->to(base_url('pedagogia/cadastros/pautas'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'pedagogia/pautas') === false ? $anterior : base_url('modulos'));
    }

    /** Tela da chamada da aula: lançar (prevista), ver ou alterar (lançada). */
    public function chamada($id)
    {
        if ($negado = $this->semPermissao('1059.01')) {
            return $negado;
        }
        return view('pedagogia/pautas/chamada', [
            'pagetitle' => 'Chamada da aula',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'id' => (int) $id,
            'alterar' => $this->request->getGet('alterar') === '1',
            'styles' => ['/plugins/toastr/toastr.min.css', '/dist/css/pedagogia_chamada.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/pedagogia/pautas/chamada.js'],
        ]);
    }

    /** GET na API; devolve [dados, null] ou [null, resposta de erro pronta]. */
    private function consultarApi(string $rota, array $query = [])
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || $dados === null) {
            $status = in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502;
            return [null, $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório agora. Volte e tente novamente.')))];
        }
        return [$dados, null];
    }

    private static function data($valor): string
    {
        return $valor ? implode('/', array_reverse(explode('-', substr((string) $valor, 0, 10)))) : '';
    }

    private function periodo(): array
    {
        $q = [];
        $partes = [];
        foreach (['data_de' => 'De', 'data_ate' => 'Até'] as $campo => $rotulo) {
            $v = trim((string) $this->request->getGet($campo));
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) {
                $q[$campo] = $v;
                $partes[] = $rotulo . ' ' . self::data($v);
            }
        }
        return [$q, $partes];
    }

    /** Evasão por turma (PDF): frequentes aula a aula, perdas e ganhos e os alunos em evasão. */
    public function relatorioEvasao()
    {
        if ($negado = $this->semPermissao('1059.03')) {
            return $negado;
        }
        [$query, $partes] = $this->periodo();
        foreach (['empresa', 'curso', 'turma', 'disciplina', 'professor'] as $campo) {
            $v = (int) $this->request->getGet($campo);
            if ($v > 0) {
                $query[$campo] = $v;
            }
        }
        [$dados, $erro] = $this->consultarApi('pauta/relatorio/evasao', $query);
        if ($erro) {
            return $erro;
        }
        if (!empty($query['turma']) && !empty($dados->turmas[0])) {
            array_unshift($partes, 'Turma ' . $dados->turmas[0]->nome_turma);
        } elseif (count($query) > count($partes)) {
            $partes[] = 'filtros da listagem';
        }
        $corpo = view('pedagogia/pautas/pdf_evasao', ['turmas' => $dados->turmas ?? []]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('pedagogia-evasao-' . date('Ymd-Hi'), 'Evasão por turma', [], [], $partes ? implode(' · ', $partes) : 'Todas as turmas', 'portrait', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => $dados->total_aulas ?? 0,
        ]);
    }

    /** Pauta da turma (PDF deitado): alunos × aulas com P, F, J e R, e os conteúdos de cada aula. */
    public function relatorioPauta($turma)
    {
        if ($negado = $this->semPermissao('1059.03')) {
            return $negado;
        }
        [$query, $partes] = $this->periodo();
        $query['previstas'] = $this->request->getGet('previstas') === 'S' ? 'S' : 'N';
        if ((int) $this->request->getGet('disciplina') > 0) {
            $query['disciplina'] = (int) $this->request->getGet('disciplina');
        }
        [$dados, $erro] = $this->consultarApi('pauta/relatorio/pauta/' . (int) $turma, $query);
        if ($erro) {
            return $erro;
        }
        array_unshift($partes, 'Turma ' . $dados->turma->nome . ' (' . $dados->turma->curso . ')');
        if ($query['previstas'] === 'S') {
            $partes[] = 'com as aulas previstas';
        }
        // Até 18 aulas por página: as demais seguem em outras páginas com os mesmos alunos
        $blocos = array_chunk($dados->aulas ?? [], 18);
        $corpo = view('pedagogia/pautas/pdf_pauta', ['blocos' => $blocos ?: [[]], 'alunos' => $dados->alunos ?? [], 'aulas' => $dados->aulas ?? [], 'marcas' => self::MARCAS]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('pauta-' . preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT', $dados->turma->nome) ?: 'turma')) . '-' . date('Ymd'), 'Pauta da turma', [], [],
            implode(' · ', $partes), 'landscape', ['corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($dados->alunos ?? [])]);
    }

    /** Guia de reposição (PDF) para entregar ao aluno. */
    public function guiaReposicao($id)
    {
        // Guia de reposição: relatório das Pautas (1059.03), como o desktop
        if ($negado = $this->semPermissao('1059.03')) {
            return $negado;
        }
        [$r, $erro] = $this->consultarApi('pauta/reposicao/' . (int) $id);
        if ($erro) {
            return $erro;
        }
        $corpo = view('pedagogia/pautas/pdf_guia', ['r' => $r]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('guia-de-reposicao-' . (int) $r->codigo, 'Guia de reposição de aula', [], [], 'Reposição ' . (int) $r->codigo . ' · contrato ' . (int) $r->contrato, 'portrait', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => false,
        ]);
    }

    private const ESTILOS = '
        .pp-turma { margin: 10px 0 4px; font-size: 11px; font-weight: bold; }
        .pp-tab { width: 100%; border-collapse: collapse; font-size: 8px; margin-bottom: 8px; }
        .pp-tab th, .pp-tab td { border: 1px solid #c9ced6; padding: 2px 3px; }
        .pp-tab th { background: #eef1f4; }
        .pp-num { text-align: right; white-space: nowrap; }
        .pp-centro { text-align: center; }
        .pp-neg { color: #b03a2e; } .pp-pos { color: #1e7d4f; }
        .pp-F { color: #b03a2e; font-weight: bold; } .pp-J { color: #1f6fa8; } .pp-R { color: #9a6b00; }
        .pp-vert { font-size: 7px; }
        .pp-legenda { font-size: 8px; color: #555; margin-top: 4px; }
        .pp-guia td { font-size: 10px; padding: 4px 6px; vertical-align: top; }
        .pp-guia .rot { width: 28%; color: #555; }
        .pp-assina { margin-top: 40px; width: 100%; } .pp-assina td { width: 50%; text-align: center; font-size: 9px; padding-top: 4px; border-top: 1px solid #333; }
    ';
}
