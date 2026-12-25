<?php

/**
 * Nem o primeiro acesso nem uma publicação recarregam a página aberta — 25/12/2026 (318).
 *
 * `window.__marca` some em qualquer recarga: é o que a pessoa teria digitado.
 */

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

const ESPERAR_WORKER = <<<'JS'
    () => new Promise((responder) => {
        const inicio = performance.now();
        const olhar = () => {
            if (navigator.serviceWorker.controller) return responder('assumiu');
            if (performance.now() - inicio > 10000) return responder('sem-service-worker');
            setTimeout(olhar, 50);
        };
        olhar();
    })
    JS;

/** O mesmo worker com outra versão: é o que uma publicação muda. */
function publicarVersaoNova(): void
{
    Route::get('/sw.js', fn () => response(
        str_replace('__VERSAO__', 'versao-2-do-teste', file_get_contents(resource_path('pwa/sw.js'))),
        200,
        ['Content-Type' => 'text/javascript; charset=UTF-8', 'Cache-Control' => 'no-cache'],
    ));
}

/** Procura versão nova como a página faz a cada 30 min; `$aberta` é há quanto tempo ela está aberta. */
function procurarVersao(int $aberta): string
{
    return "() => { const relogio = performance.now.bind(performance); performance.now = () => relogio() + {$aberta}; return navigator.serviceWorker.getRegistration()
        .then((r) => r.update()).then((r) => new Promise((ok) => setTimeout(() => ok(r.waiting ? 'esperando' : 'assumiu'), 2000))); }";
}

test('o primeiro acesso não recarrega a página', function () {
    $pagina = visit('/login');
    $pagina->script("() => { window.__marca = 'digitado'; }");

    expect($pagina->script(ESPERAR_WORKER))->toBe('assumiu');

    $pagina->wait(1.5)
        ->assertScript('window.__marca', 'digitado')
        ->assertScript("performance.getEntriesByType('navigation')[0].type", 'navigate');
});

test('publicar com a tela aberta não recarrega a página: a versão nova espera', function () {
    $pagina = visit('/login');
    expect($pagina->script(ESPERAR_WORKER))->toBe('assumiu');
    $pagina->wait(1)->script("() => { window.__marca = 'digitado'; }");

    publicarVersaoNova();

    expect($pagina->script(procurarVersao(600000)))->toBe('esperando');
    $pagina->assertScript('window.__marca', 'digitado');
});
