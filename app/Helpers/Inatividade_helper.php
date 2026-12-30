<?php

/*
 * Sessão encerrada por inatividade (app/Common.php inclui este arquivo).
 *
 * Sem mexer no Maestria ERP por SESSAO_INATIVIDADE_MINUTOS (.env; padrão 30, 0 desliga), a sessão é encerrada na primeira
 * vez em que o usuário mexe de novo, com o aviso do motivo. Dois caminhos:
 *  - tela aberta: public/dist/js/helpers/inatividade.js cobre a tela e mostra o login dentro dela (auth?retomar=1, num
 *    iframe). Depois do login a cobertura sai e a tela está como ficou, com o que não foi salvo. A última atividade é
 *    dividida entre as abas (localStorage): mexer em uma mantém todas;
 *  - página aberta de novo (navegador fechado, F5, link): o AuthFilter encerra, guarda o endereço e volta a ele.
 * Só interação conta: as consultas automáticas da tela (sino, painéis) não mantêm a sessão. O navegador avisa a
 * atividade em POST auth/atividade, no máximo uma vez por minuto; o que ficou guardado para a volta é a 'retomada'.
 */

/** Diferença aceita ao abrir uma página: o navegador avisa a atividade só de minuto em minuto */
const INATIVIDADE_TOLERANCIA = 120;

/** Minutos sem uso até encerrar a sessão; 0 = desligado */
function inatividade_minutos(): int
{
    $valor = getenv('SESSAO_INATIVIDADE_MINUTOS');
    return is_string($valor) && ctype_digit(trim($valor)) ? (int) trim($valor) : 30;
}

/** O usuário logado passou do tempo sem mexer? Sessão de antes deste controle começa a contar agora. */
function sessao_inativa(int $tolerancia = 0): bool
{
    $minutos = inatividade_minutos();
    if ($minutos === 0 || !session()->has('logged_in')) {
        return false;
    }
    $ultima = (int) session()->get('atividade_em');
    if ($ultima <= 0) {
        sessao_registrar_atividade();
        return false;
    }
    return time() - $ultima >= $minutos * 60 + $tolerancia;
}

function sessao_registrar_atividade(): void
{
    session()->set('atividade_em', time());
}

/** Encerra o login, como o "Sair", mas mantém o jeito de entrar (conta MaestriaTech ou usuário e senha) e a empresa guardada */
function sessao_encerrar_por_inatividade(): void
{
    session()->remove(['logged_in', 'user_data', 'empresa', 'token', 'modulo', 'tamanho_fonte', 'atividade_em', \App\Libraries\PainelEscritorio::SESSAO]);
    troca_empresa_esquecer();
}

function sessao_aviso_inatividade(): string
{
    $minutos = inatividade_minutos();
    return 'Sua sessão foi encerrada por inatividade (' . $minutos . ' minuto' . ($minutos === 1 ? '' : 's')
        . ' sem uso). Entre novamente para continuar de onde parou.';
}

/** Quem está logado e em qual empresa: a tela só volta como estava para a mesma pessoa. '' sem login. */
function sessao_identidade(): string
{
    $usuario = session()->get('user_data');
    if (!session()->has('logged_in') || !is_array($usuario)) {
        return '';
    }
    // Acesso restrito: todos usam o colaborador 1; quem diferencia é o e-mail da equipe, no token
    $partes = explode('.', (string) session()->get('token'));
    $dados = json_decode((string) base64_decode(strtr($partes[1] ?? '', '-_', '+/')), true);
    return hash('sha256', json_encode([
        (string) ($usuario['id'] ?? ''),
        empresa_cnpj(),
        !empty($usuario['restrito']),
        mb_strtolower((string) ($dados['restrito_usuario'] ?? '')),
        $usuario['acessado_por'] ?? null,
    ]));
}

/** Guarda o endereço da página pedida, para abri-la depois do login (chamar antes de encerrar a sessão) */
function sessao_guardar_retorno(string $caminho, string $consulta = ''): void
{
    $caminho = trim($caminho, '/');
    if ($caminho === '' || preg_match('#^(auth|modulos|notificacoes)(/|$)#', $caminho)) {
        return;
    }
    session()->set('retomada', [
        'url' => $caminho . ($consulta !== '' ? '?' . $consulta : ''),
        'identidade' => sessao_identidade(),
        'modulo' => session()->get('modulo') ?? 'AUTO',
    ]);
}

/** Login dentro da tela coberta (auth?retomar=1&quem=&modulo=): não há endereço a abrir, só o módulo a repor */
function sessao_guardar_tela(string $identidade, string $modulo): void
{
    session()->set('retomada', [
        'url' => '',
        'identidade' => preg_match('/^[a-f0-9]{64}$/', $identidade) ? $identidade : 'desconhecida',
        'modulo' => preg_match('/^\d{1,4}$/', $modulo) ? (int) $modulo : ($modulo === 'AUTO' ? 'AUTO' : null),
    ]);
}
