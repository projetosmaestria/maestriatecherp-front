<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\ArquivosGerados;
use App\Libraries\Exportacao;

/**
 * Imobiliária > Imposto de renda > Informe de rendimentos (SAX desktop: IMOBILIARIA/forms_relatorio/u_relInformeRendimentos.pas
 * e o relatório relatorioInformeRendimentos.fr3): página de filtros e o PDF do "Comprovante de rendimentos pagos e de
 * retenção de IRF - aluguéis", um informe por empresa + proprietário + locatário + imóvel + locação, com os dados de
 * GET /informe_rendimentos da API (o movimento gerado em Consulta imposto de renda).
 * Com muitos proprietários (acima de LIMITE_NA_HORA) o PDF é gerado em segundo plano e o sino avisa (agendar + processar).
 * Permissão: 462.01 (Aba Imobiliária > Imposto de Renda > 462 - Informe de Rendimentos).
 */
class Income_reports extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '462.01';
    private const TELA = 'realty/income_reports';
    public const LIMITE_NA_HORA = 50;

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Informe de rendimentos',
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

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/realty/income_reports/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['limite'] = self::LIMITE_NA_HORA;
        return view('realty/income_reports/index', $this->context);
    }

    /** PDF na hora. GET realty/income_reports/pdf?filial=&ano=&proprietario=&locatario=&imovel= */
    public function pdf()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $filtros = self::filtros($this->request->getGet());
        [$status, $dados] = $this->api($filtros);
        if ($status !== 200 || !isset($dados->informes)) {
            $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', (string) ($dados->message ?? '')));
            return $this->response->setStatusCode(in_array($status, [403, 404, 422], true) ? $status : 502)->setContentType('text/plain; charset=utf-8')
                ->setBody($mensagem !== '' ? $mensagem : 'Não foi possível gerar o informe de rendimentos agora. Volte e tente novamente.');
        }
        if (!$dados->informes) {
            return $this->response->setStatusCode(404)->setContentType('text/plain; charset=utf-8')
                ->setBody('Nenhum informe para os filtros: gere o movimento do ano em Imobiliária > Imposto de renda > Consulta imposto de renda.');
        }
        return $this->montarPdf($dados, new Exportacao($this->curl));
    }

    /** Agenda o PDF em segundo plano (notificação "P"). POST realty/income_reports/agendar { filtros, total } */
    public function agendar()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO)]);
        }
        $corpo = $this->request->getJSON(true) ?? [];
        $filtros = self::filtros((array) ($corpo['filtros'] ?? []));
        if (!$filtros['ano']) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Informe o ano-calendário.']);
        }
        $total = (int) ($corpo['total'] ?? 0);
        $resposta = $this->curl->request('POST', 'notificacao', ['http_errors' => false, 'json' => [
            'tipo'       => 'RELATORIO',
            'titulo'     => 'Gerando: Informe de rendimentos ' . $filtros['ano'],
            'mensagem'   => 'Gerando o PDF do informe de rendimentos' . ($total ? ' de ' . number_format($total, 0, ',', '.') . ' proprietários' : '') . '. Você será avisado aqui quando terminar.',
            'situacao'   => 'P',
            'link'       => self::TELA,
            'parametros' => ['tela' => 'informe_rendimentos', 'filtros' => $filtros],
        ]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 201 || empty($dados->id)) {
            return $this->response->setStatusCode(502)->setJSON(['message' => 'Não foi possível iniciar a geração em segundo plano agora. Tente novamente.']);
        }
        return $this->response->setJSON(['id' => (int) $dados->id]);
    }

    /**
     * Gera o PDF agendado e grava em ArquivosGerados (apagado em 2 dias); o resultado vai para a notificação.
     * POST realty/income_reports/processar/{id}
     */
    public function processar($id)
    {
        $id = (int) $id;
        session_write_close();
        ignore_user_abort(true);
        set_time_limit(0);
        ini_set('memory_limit', '2048M');

        $consulta = $this->curl->request('GET', 'notificacao/' . $id, ['http_errors' => false]);
        $n = json_decode((string) $consulta->getBody());
        if ($consulta->getStatusCode() !== 200 || ($n->situacao ?? '') !== 'P' || ($n->parametros->tela ?? '') !== 'informe_rendimentos') {
            return $this->response->setStatusCode(404)->setJSON(['message' => 'Informe não encontrado ou já processado.']);
        }
        // Uma geração por notificação, mesmo se a requisição for repetida
        $trava = fopen(ArquivosGerados::pasta() . $id . '.trava', 'c');
        if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) {
            return $this->response->setStatusCode(409)->setJSON(['message' => 'O informe já está sendo gerado.']);
        }
        $filtros = self::filtros((array) ($n->parametros->filtros ?? []));
        $nome = ArquivosGerados::novoNome('pdf');
        $caminho = ArquivosGerados::pasta() . $nome;
        $inicio = microtime(true);
        try {
            if (!has_permission(self::PERMISSAO)) {
                throw new \RuntimeException('Você não tem mais a permissão do informe de rendimentos (462.01).', 403);
            }
            [$status, $dados] = $this->api($filtros);
            if ($status !== 200 || !isset($dados->informes)) {
                throw new \RuntimeException(strip_tags((string) ($dados->message ?? 'A API não devolveu os dados do informe.')));
            }
            if (!$dados->informes) {
                throw new \RuntimeException('Nenhum informe para os filtros: gere o movimento do ano em Consulta imposto de renda.');
            }
            $this->montarPdf($dados, (new Exportacao($this->curl))->gravarEm($caminho));
            $this->curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao'     => 'C',
                'titulo'       => 'Informe de rendimentos pronto: ' . $filtros['ano'],
                'mensagem'     => 'PDF com ' . (int) $dados->qtd_informes . ' informe(s) de ' . (int) $dados->qtd_proprietarios . ' proprietário(s) gerado em '
                    . max(1, (int) round(microtime(true) - $inicio)) . ' s. Disponível para baixar por 2 dias.',
                'arquivo'      => $nome,
                'nome_arquivo' => 'informe-de-rendimentos-' . $filtros['ano'] . '-' . date('Ymd-Hi') . '.pdf',
            ]]);
            $resultado = ['ok' => true];
        } catch (\Throwable $e) {
            @unlink($caminho);
            log_message('error', 'Informe de rendimentos em segundo plano ({id}): {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
            $this->curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao' => 'E',
                'titulo'   => 'Informe de rendimentos não gerado: ' . $filtros['ano'],
                'mensagem' => $e instanceof \RuntimeException ? $e->getMessage() : 'Erro inesperado ao gerar o PDF. Tente novamente com menos proprietários.',
            ]]);
            $resultado = ['ok' => false];
        }
        flock($trava, LOCK_UN);
        fclose($trava);
        @unlink(ArquivosGerados::pasta() . $id . '.trava');
        return $this->response->setJSON($resultado);
    }

    /** Filtros aceitos (números inteiros; 0 = todos). */
    private static function filtros(array $q): array
    {
        $numero = fn($k) => max(0, (int) ($q[$k] ?? 0));
        return ['filial' => $numero('filial'), 'ano' => $numero('ano'), 'proprietario' => $numero('proprietario'), 'locatario' => $numero('locatario'), 'imovel' => $numero('imovel')];
    }

    private function api(array $filtros): array
    {
        $resposta = $this->curl->request('GET', 'informe_rendimentos/', ['http_errors' => false, 'timeout' => 600,
            'query' => array_filter($filtros, fn($v) => (int) $v > 0)]);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    /** PDF no layout do relatorioInformeRendimentos.fr3. */
    private function montarPdf($dados, Exportacao $exportacao)
    {
        $html = view('realty/income_reports/informe_pdf', ['d' => $dados, 'emissao' => date('d/m/Y H:i')]);
        $f = $dados->filtros;
        return $exportacao->pdfHtml('informe-de-rendimentos-' . (int) $f->ano, $html, 'portrait', 'Maestria ERP · Informe de rendimentos ' . (int) $f->ano . ' · emitido em ' . date('d/m/Y H:i'));
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }
}
