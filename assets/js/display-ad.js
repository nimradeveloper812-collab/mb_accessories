// One manual placement on informational pages only. Never request live ads in tests.
const placement = document.querySelector('.store-ad');
function adsAllowed() {
    try {
        return localStorage.getItem('mb-disable-ads') !== 'yes';
    } catch {
        return false;
    }
}
if (placement && location.hostname === 'www.mbaccessories.store' && adsAllowed()) {
    const unit = placement.querySelector('ins');
    const loader = document.createElement('script');
    loader.async = true;
    loader.crossOrigin = 'anonymous';
    loader.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + unit.dataset.adClient;
    loader.onload = () => {
        if (!adsAllowed()) return;
        placement.hidden = false;
        // Keep fixed contact and scroll buttons clear of the advertisement.
        new IntersectionObserver(([entry]) => {
            document.body.classList.toggle('ad-near-controls', entry.isIntersecting);
        }, { rootMargin: '96px 0px' }).observe(placement);
        (window.adsbygoogle = window.adsbygoogle || []).push({});
    };
    document.head.append(loader);
}
