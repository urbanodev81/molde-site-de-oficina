import { computed, reactive } from 'vue';

export const estadoPwa = reactive({

    convite: null,

    podeInstalar: false,

    temVersaoNova: false,

    aguardando: null,
});

/**
 * A caixa de instalar/atualizar está na tela? — 17/12/2026 (PENDENCIAS 300).
 *
 * No celular ela ocupa a largura toda acima do rodapé. Quem divide o canto com
 * ela lê daqui: o feedback de tela se recolhe e o `<main>` dos layouts ganha
 * folga extra, senão o fim da página (o botão Salvar) fica embaixo dela.
 */
export const caixaPwaVisivel = computed(() => estadoPwa.podeInstalar || estadoPwa.temVersaoNova);

const CHAVE_DISPENSA = 'oficina-pwa-dispensado';

const DIAS_DE_SILENCIO = 30;

function foiDispensadoRecentemente() {
    try {
        const quando = Number(localStorage.getItem(CHAVE_DISPENSA));
        if (!quando) return false;

        return Date.now() - quando < DIAS_DE_SILENCIO * 24 * 60 * 60 * 1000;
    } catch {

        return false;
    }
}

export function dispensarConvite() {
    estadoPwa.podeInstalar = false;
    try {
        localStorage.setItem(CHAVE_DISPENSA, String(Date.now()));
    } catch {

    }
}

export async function instalar() {
    if (!estadoPwa.convite) return false;

    estadoPwa.convite.prompt();
    const { outcome } = await estadoPwa.convite.userChoice;

    estadoPwa.convite = null;
    estadoPwa.podeInstalar = false;

    if (outcome === 'dismissed') {

        dispensarConvite();
    }

    return outcome === 'accepted';
}

/** Esta aba pediu a troca? Só ela recarrega: as outras podem ter texto digitado. */
let pediuTroca = false;

export function aplicarVersaoNova() {
    estadoPwa.temVersaoNova = false;

    if (estadoPwa.aguardando?.state === 'installed') {
        pediuTroca = true;
        estadoPwa.aguardando.postMessage('assumir-agora');
        return;
    }

    // Outra aba já fez a troca: aqui só falta carregar a versão nova.
    window.location.reload();
}

export function registrarPwa() {
    if (!('serviceWorker' in navigator)) return;

    if (!import.meta.env.PROD) return;

    window.addEventListener('beforeinstallprompt', (evento) => {

        evento.preventDefault();

        estadoPwa.convite = evento;
        estadoPwa.podeInstalar = !foiDispensadoRecentemente();
    });

    window.addEventListener('appinstalled', () => {
        estadoPwa.convite = null;
        estadoPwa.podeInstalar = false;
    });

    window.addEventListener('load', async () => {
        try {
            const registro = await navigator.serviceWorker.register('/sw.js', { scope: '/' });

            // Página recém-aberta já veio da rede na versão nova: o worker que
            // estava esperando pode assumir, sem aviso e sem recarregar.
            registro.waiting?.postMessage('assumir-agora');

            registro.addEventListener('updatefound', () => {
                const novo = registro.installing;
                if (!novo) return;

                novo.addEventListener('statechange', () => {

                    if (novo.state === 'installed' && navigator.serviceWorker.controller) {
                        // Achada logo ao abrir: a tela já é a nova (ver acima).
                        if (performance.now() < 30000) {
                            novo.postMessage('assumir-agora');
                            return;
                        }

                        estadoPwa.aguardando = novo;
                        estadoPwa.temVersaoNova = true;
                    }
                });
            });

            const procurarVersaoNova = () => registro.update().catch(() => {});

            setInterval(procurarVersaoNova, 30 * 60 * 1000);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') procurarVersaoNova();
            });
        } catch {

        }
    });

    // Trocar de worker não recarrega sozinho (25/12/2026). O evento dispara no
    // primeiro acesso (`clients.claim`) e nas outras abas quando uma atualiza, e
    // recarregar ali apagava o que a pessoa já tinha digitado.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!pediuTroca) return;
        pediuTroca = false;
        window.location.reload();
    });
}
