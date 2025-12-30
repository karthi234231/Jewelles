const withPWA = require('next-pwa')({
    dest: 'public',
    register: true,
    skipWaiting: true,
});

module.exports = withPWA({
    reactStrictMode: true,
    pwa: {
        dest: "public",
        // disable: process.env.NODE_ENV === "development", // disables PWA in dev
    },
});


