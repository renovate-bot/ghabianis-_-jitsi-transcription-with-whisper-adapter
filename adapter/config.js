config.transcription = {
    enabled: true,
    // ...
};

// Transcription is processed by the Jitsi Videobridge exporter. Keep media
// routed through JVB in two-person meetings so the transcriber can receive it.
config.p2p = {
    ...config.p2p,
    enabled: false
};

// Use the Stahl logo for the in-meeting watermark.
config.defaultLogoUrl = 'images/stahl.png';

// The default in-meeting watermark is capped at 140x70px. Give the wider
// Stahl mark more room while keeping it smaller on narrow screens.
const stahlLogoStyles = document.createElement('style');
stahlLogoStyles.textContent = `
    .leftwatermark {
        width: 210px !important;
        height: 110px !important;
        max-width: 210px !important;
        max-height: 110px !important;
    }
    @media (max-width: 600px) {
        .leftwatermark {
            width: 160px !important;
            height: 84px !important;
            max-width: 160px !important;
            max-height: 84px !important;
        }
    }
`;
document.head.appendChild(stahlLogoStyles);
