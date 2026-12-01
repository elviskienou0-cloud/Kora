/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
      colors: {
        admin: {
          ink: "#17191f", gold: "#d99b16", goldDark: "#bd8610", iconBg: "#fbf6e9",
          panel: "#ffffff", page: "#f7f7f6", border: "#e5e5e5",
          muted: "#858585", track: "#f0f0f0", grid: "#ececec",
          positive: "#16a34a", positiveBg: "#f0fbf3",
          positiveBorder: "#b9e7c5", deviceDark: "#20232b",
          deviceMuted: "#c9c1bb",
        },
      },
      spacing: {
        "admin-sidebar": "230px",
        "admin-content-x": "22px",
        "admin-content-y": "20px",
      },
      borderRadius: { "admin-card": "10px" },
      boxShadow: { "admin-card": "0 1px 2px rgb(0 0 0 / .025)" },
      fontSize: {
        "admin-title": ["29px", { lineHeight: "1.12", fontWeight: "700" }],
        "admin-metric": ["28px", { lineHeight: "32px", fontWeight: "700" }],
        "admin-panel": ["15px", { lineHeight: "20px", fontWeight: "700" }],
        "admin-body": ["12px", { lineHeight: "16px" }],
      },
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			gold: {
  				DEFAULT: 'hsl(var(--gold))',
  				light: 'hsl(var(--gold-light))',
  				dark: 'hsl(var(--gold-dark))'
  			},
  			chart: {
  				'1': 'hsl(var(--gold))',
  				'2': 'hsl(160 60% 45%)',
  				'3': 'hsl(197 37% 60%)',
  				'4': 'hsl(280 65% 60%)',
  				'5': 'hsl(340 75% 55%)'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)']
  		},
  		keyframes: {
  			'accordion-down': {
  				from: { height: '0' },
  				to: { height: 'var(--radix-accordion-content-height)' }
  			},
  			'accordion-up': {
  				from: { height: 'var(--radix-accordion-content-height)' },
  				to: { height: '0' }
  			},
  			'fade-in': {
  				from: { opacity: '0', transform: 'translateY(10px)' },
  				to: { opacity: '1', transform: 'translateY(0)' }
  			},
  			'fade-in-scale': {
  				from: { opacity: '0', transform: 'scale(0.95)' },
  				to: { opacity: '1', transform: 'scale(1)' }
  			},
  			'gold-shimmer': {
  				'0%': { backgroundPosition: '0% 50%' },
  				'100%': { backgroundPosition: '100% 50%' }
  			},
  			'pulse-gold': {
  				'0%, 100%': { boxShadow: '0 0 0 0 rgba(212,175,55,0.4)' },
  				'50%': { boxShadow: '0 0 0 8px rgba(212,175,55,0)' }
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'fade-in': 'fade-in 0.5s ease-out',
  			'fade-in-scale': 'fade-in-scale 0.4s ease-out',
  			'gold-shimmer': 'gold-shimmer 3s linear infinite',
  			'pulse-gold': 'pulse-gold 2s ease-in-out infinite'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
