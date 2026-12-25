<?php

/**
 * A versão nova espera a pessoa — 25/12/2026 (318).
 *
 * O worker assumia sozinho ao instalar e a página recarregava em seguida: no
 * primeiro acesso e a cada publicação, quem estava digitando perdia o texto.
 * Igual em todos os sistemas; onde há navegador de teste, o comportamento é
 * conferido em `tests/Browser/TrocaDeVersaoSemRecargaTest.php`.
 */
test('o service worker não assume sozinho ao instalar', function () {
    $codigo = $this->get('/sw.js')->assertOk()->getContent();
    $instalar = str($codigo)->after("addEventListener('install'")->before("addEventListener('activate'")->toString();

    expect($instalar)->toContain('addAll')->not->toContain('skipWaiting(')
        ->and($codigo)->toContain('assumir-agora');
});

test('a troca de worker só recarrega a aba que pediu', function () {
    $ouvinte = str(file_get_contents(resource_path('js/pwa.js')))->after("addEventListener('controllerchange'")->before('});')->toString();

    expect($ouvinte)->toContain('if (!pediuTroca) return;')
        ->and(strpos($ouvinte, 'pediuTroca'))->toBeLessThan(strpos($ouvinte, 'location.reload'));
});
