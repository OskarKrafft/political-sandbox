import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: ["class"],
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    safelist: [
        // Explicitly list all party color classes
        'bg-party-spd', 'bg-party-cdu', 'bg-party-greens', 'bg-party-linke',
        'bg-party-afd', 'bg-party-bsw', 'bg-party-ssw', 'bg-party-fdp',
        'text-party-spd', 'text-party-cdu', 'text-party-greens', 'text-party-linke',
        'text-party-afd', 'text-party-bsw', 'text-party-ssw', 'text-party-fdp',
        'border-party-spd', 'border-party-cdu', 'border-party-greens', 'border-party-linke',
        'border-party-afd', 'border-party-bsw', 'border-party-ssw', 'border-party-fdp',
        'from-party-spd', 'from-party-cdu', 'from-party-greens', 'from-party-linke',
        'to-party-spd', 'to-party-cdu', 'to-party-greens', 'to-party-linke',
        // German colors
        'bg-german-gold', 'bg-german-dark', 'bg-german-red', 'bg-german-gold-muted',
        'text-german-gold', 'text-german-dark', 'text-german-red',
        'bg-german-gold/10', 'bg-german-gold/5', 'bg-german-dark/10', 'bg-german-dark/5',
        // Status colors
        'bg-primary', 'bg-success', 'bg-warning', 'bg-info', 'bg-destructive',
        'text-primary', 'text-success', 'text-warning', 'text-info',
        'bg-primary/10', 'bg-success/10', 'bg-warning/10', 'bg-info/10',
    ],
    prefix: "",
    theme: {
        container: {
            center: true,
            padding: "2rem",
            screens: {
                "2xl": "1400px",
            },
        },
        extend: {
            colors: {
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                primary: {
                    DEFAULT: "hsl(var(--primary))",
                    foreground: "hsl(var(--primary-foreground))",
                    glow: "hsl(var(--primary-glow))",
                },
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                success: {
                    DEFAULT: "hsl(var(--success))",
                    foreground: "hsl(var(--success-foreground))",
                },
                warning: {
                    DEFAULT: "hsl(var(--warning))",
                    foreground: "hsl(var(--warning-foreground))",
                },
                info: {
                    DEFAULT: "hsl(var(--info))",
                    foreground: "hsl(var(--info-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
                popover: {
                    DEFAULT: "hsl(var(--popover))",
                    foreground: "hsl(var(--popover-foreground))",
                },
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                    elevated: "hsl(var(--card-elevated))",
                },
                sidebar: {
                    DEFAULT: "hsl(var(--sidebar-background))",
                    foreground: "hsl(var(--sidebar-foreground))",
                    primary: "hsl(var(--sidebar-primary))",
                    "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
                    accent: "hsl(var(--sidebar-accent))",
                    "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
                    border: "hsl(var(--sidebar-border))",
                    ring: "hsl(var(--sidebar-ring))",
                },
                party: {
                    spd: "hsl(var(--party-spd))",
                    cdu: "hsl(var(--party-cdu))",
                    greens: "hsl(var(--party-greens))",
                    linke: "hsl(var(--party-linke))",
                    afd: "hsl(var(--party-afd))",
                    bsw: "hsl(var(--party-bsw))",
                    ssw: "hsl(var(--party-ssw))",
                    fdp: "hsl(var(--party-fdp))",
                },
                german: {
                    gold: "hsl(var(--german-gold))",
                    "gold-muted": "hsl(var(--german-gold-muted))",
                    red: "hsl(var(--german-red))",
                    dark: "hsl(var(--german-dark))",
                },
                chart: {
                    1: "hsl(var(--chart-1))",
                    2: "hsl(var(--chart-2))",
                    3: "hsl(var(--chart-3))",
                    4: "hsl(var(--chart-4))",
                    5: "hsl(var(--chart-5))",
                    6: "hsl(var(--chart-6))",
                    7: "hsl(var(--chart-7))",
                },
            },
            fontFamily: {
                display: ["Sora", "system-ui", "sans-serif"],
                sans: ["DM Sans", "system-ui", "sans-serif"],
                mono: ["JetBrains Mono", "monospace"],
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
            backgroundImage: {
                "gradient-hero": "var(--gradient-hero)",
                "gradient-card": "var(--gradient-card)",
                "gradient-glass": "var(--gradient-glass)",
            },
            boxShadow: {
                sm: "var(--shadow-sm)",
                md: "var(--shadow-md)",
                lg: "var(--shadow-lg)",
            },
            keyframes: {
                "accordion-down": {
                    from: { height: "0" },
                    to: { height: "var(--radix-accordion-content-height)" },
                },
                "accordion-up": {
                    from: { height: "var(--radix-accordion-content-height)" },
                    to: { height: "0" },
                },
                "slide-in-up": {
                    from: { opacity: "0", transform: "translateY(20px)" },
                    to: { opacity: "1", transform: "translateY(0)" },
                },
                "slide-in-left": {
                    from: { opacity: "0", transform: "translateX(-20px)" },
                    to: { opacity: "1", transform: "translateX(0)" },
                },
                "fade-in": {
                    from: { opacity: "0" },
                    to: { opacity: "1" },
                },
                "scale-in": {
                    from: { opacity: "0", transform: "scale(0.95)" },
                    to: { opacity: "1", transform: "scale(1)" },
                },
                ticker: {
                    "0%": { transform: "translateX(0)" },
                    "100%": { transform: "translateX(-50%)" },
                },
                float: {
                    "0%, 100%": { transform: "translateY(0px)" },
                    "50%": { transform: "translateY(-10px)" },
                },
            },
            animation: {
                "accordion-down": "accordion-down 0.2s ease-out",
                "accordion-up": "accordion-up 0.2s ease-out",
                "slide-in-up": "slide-in-up 0.6s ease-out forwards",
                "slide-in-left": "slide-in-left 0.5s ease-out forwards",
                "fade-in": "fade-in 0.4s ease-out forwards",
                "scale-in": "scale-in 0.3s ease-out forwards",
                ticker: "ticker 30s linear infinite",
                float: "float 3s ease-in-out infinite",
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
};
export default config;
