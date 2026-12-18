module.exports = {
    content: ['./*.html', './items/*.html', './assets/js/*.js'],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                primary: '#2563eb',
                'primary-dark': '#1d4ed8',
                cyanAccent: '#06b6d4',
                darkBg: '#0b0f19',
                darkCard: '#131b2e'
            },
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', 'sans-serif'],
                heading: ['"Outfit"', 'sans-serif']
            }
        }
    }
};
