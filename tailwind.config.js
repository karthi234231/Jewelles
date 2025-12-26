/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx}",
        "./components/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: "#832729",          // Burgundy / luxury
                "background-light": "#e7e7e7",
                "background-dark": "#121212",
                "text-light": "#333333",
                "text-dark": "#E0E0E0",
                "accent-gold": "#C5A059",   // Gold for luxury touches
            },
            fontFamily: {
                display: ["'Playfair Display'", "serif"],
                body: ["'Lato'", "sans-serif"],
            },
            borderRadius: {
                DEFAULT: "8px",
            },
            boxShadow: {
                category: "0 4px 12px rgba(0,0,0,0.08)",
                luxury: "0 8px 20px rgba(0,0,0,0.15)",
            },
        },
    },
    plugins: [],
};
